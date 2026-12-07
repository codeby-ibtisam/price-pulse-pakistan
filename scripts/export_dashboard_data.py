"""Copy the notebook's model outputs into the JSON files the dashboard reads.

The notebook (Phases 8-12) writes CSV/JSON files to ``outputs/``. The model
panels of the dashboard read ``dashboard/public/data/*.json``. This script
turns one into the other and adds the commodity of each test row:

- predictions.json / residuals.json: one record per test row, plus
  commodity_code, commodity_name and week_in_test (1 = first test week).
  Rows are in the same order as ``build_feature_matrix(...)["test_df"]``.
- model_comparison.json, feature_importance.json, eda_summary.json: copied.
- commodities.json: code and name of each of the 51 items.
- city_data.json: mean price of each item in each city over all releases
  (PKR). Zero prices (item not sold) stay 0 so the panel can skip them.

Run from the project root after the notebook:
    python scripts/export_dashboard_data.py
"""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path

import pandas as pd
from scipy.stats import probplot
from statsmodels.tsa.stattools import acf, pacf

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from src.cleaner import clean, detect_date_gaps  # noqa: E402
from src.data_loader import DATE_COL, load_master_csv  # noqa: E402
from src.feature_engineering import DATE_FMT, build_feature_matrix  # noqa: E402
from src.outliers import detect_all, summary_report, treat_outliers  # noqa: E402
from src.statistical_tests import (  # noqa: E402
    adf_test, dagostino_pearson_test, kpss_test, ljung_box_test, shapiro_wilk_test,
)

ACF_LAGS = 10
LB_LAGS = [1, 2, 4]

OUTPUTS = ROOT / "outputs"
DASH = ROOT / "dashboard" / "public" / "data"
MASTER_CSV = ROOT / "data" / "spi_master_commodities.csv"
COPY_AS_IS = ["model_comparison.json", "feature_importance.json", "eda_summary.json"]
DECIMALS = 2


def _with_commodity(csv_path: Path, test_df: pd.DataFrame) -> list[dict]:
    """Read a per-test-row CSV and add the commodity and test-week columns."""
    df = pd.read_csv(csv_path)
    if len(df) != len(test_df):
        raise ValueError(f"{csv_path.name}: {len(df)} rows, test set has {len(test_df)}")
    weeks = pd.to_datetime(test_df["week_ending"], format=DATE_FMT)
    week_rank = {w: i + 1 for i, w in enumerate(sorted(weeks.unique()))}
    df["commodity_code"] = test_df["sl_no"].to_numpy()
    df["commodity_name"] = test_df["description"].to_numpy()
    df["week_in_test"] = [week_rank[w] for w in weeks]
    return df.to_dict(orient="records")


def _round(x: float, n: int = 4) -> float:
    return round(float(x), n)


def build_stats(master: pd.DataFrame, fm: dict) -> dict:
    """Statistical tests and preprocessing facts, computed like the notebook.

    Same steps as notebook Sections 2-5: clean -> outlier treatment -> weekly
    basket mean of national_avg -> normality, stationarity and Ljung-Box tests.
    """
    loaded = load_master_csv(MASTER_CSV)
    cleaned = clean(loaded)
    flagged = detect_all(cleaned, col="national_avg")
    treated = treat_outliers(flagged, col="national_avg")
    series = treated.groupby(DATE_COL)["national_avg"].mean().sort_index()

    sw = shapiro_wilk_test(series)
    da = dagostino_pearson_test(series)
    adf = adf_test(series)
    kp = kpss_test(series)
    lb = ljung_box_test(series, lags=LB_LAGS)
    n_lags = min(ACF_LAGS, len(series) // 2 - 1)
    acf_vals = acf(series, nlags=n_lags)[1:]
    pacf_vals = pacf(series, nlags=n_lags)[1:]
    z = (series - series.mean()) / series.std()
    (theo, samp), _ = probplot(z, dist="norm")

    gaps = detect_date_gaps(loaded)
    missing_weeks = sum(round(g["gap_days"] / 7) - 1 for g in gaps)
    city_cols = [c for c in loaded.columns if c.endswith("_avg") and c != "national_avg"]
    q = loaded["national_avg"].quantile([0, 0.25, 0.5, 0.75, 1])
    out_cols = ["outlier_iqr", "outlier_zscore", "outlier_modz"]

    train_dates = sorted(pd.to_datetime(fm["train_df"][DATE_COL], format=DATE_FMT).unique())
    test_dates = sorted(pd.to_datetime(fm["test_df"][DATE_COL], format=DATE_FMT).unique())
    iso = lambda d: pd.Timestamp(d).date().isoformat()  # noqa: E731

    return {
        "series_length": int(len(series)),
        "ci95": _round(1.96 / math.sqrt(len(series))),
        "shapiro": {"statistic": _round(sw["statistic"]), "p_value": _round(sw["p_value"])},
        "dagostino": {"statistic": _round(da["statistic"]), "p_value": _round(da["p_value"])},
        "adf": {
            "statistic": _round(adf["statistic"]), "p_value": _round(adf["p_value"]),
            "critical_values": {k: _round(v) for k, v in adf["critical_values"].items()},
        },
        "kpss": {
            "statistic": _round(kp["statistic"]), "p_value": _round(kp["p_value"]),
            "critical_values": {k: _round(v) for k, v in kp["critical_values"].items()},
        },
        "ljung_box": [
            {"lag": int(r.lag), "statistic": _round(r.lb_stat), "p_value": _round(r.lb_pvalue, 6)}
            for r in lb.itertuples()
        ],
        "acf": [_round(v) for v in acf_vals],
        "pacf": [_round(v) for v in pacf_vals],
        "qq": [{"theoretical": _round(t), "sample": _round(s)} for t, s in zip(theo, samp)],
        "preprocessing": {
            "n_weeks": int(loaded[DATE_COL].nunique()),
            "first_week": iso(loaded[DATE_COL].min()),
            "last_week": iso(loaded[DATE_COL].max()),
            "missing_weeks": int(missing_weeks),
            "gaps": [{"from": iso(g["from_date"]), "to": iso(g["to_date"]), "days": int(g["gap_days"])}
                     for g in gaps],
            "zero_prices": int((loaded[city_cols] == 0).sum().sum()),
            "null_cells": int(loaded.isna().sum().sum()),
            "final_records": int(len(treated)),
            "outliers_any_method": int(flagged[out_cols].any(axis=1).sum()),
            "outliers_all_methods": int(flagged[out_cols].all(axis=1).sum()),
            "outlier_items": [
                {"sl_no": int(r.sl_no), "description": r.description, "iqr_count": int(r.iqr_count),
                 "classification": r.classification, "treatment": r.treatment}
                for r in summary_report(cleaned).query("iqr_count > 0").itertuples()
            ],
            "outlier_treatment": {
                str(k): int(v)
                for k, v in treated.loc[treated["outlier_iqr"], "treatment"].value_counts().items()
            },
            "basket": [
                {"week": iso(w), "raw": _round(r, 2), "treated": _round(t, 2)}
                for (w, r), t in zip(
                    loaded.groupby(DATE_COL)["national_avg"].mean().sort_index().items(),
                    series.to_numpy(),
                )
            ],
            "national_avg": {
                "min": _round(q.iloc[0], 2), "q1": _round(q.iloc[1], 2), "median": _round(q.iloc[2], 2),
                "mean": _round(loaded["national_avg"].mean(), 2), "q3": _round(q.iloc[3], 2),
                "max": _round(q.iloc[4], 2),
            },
        },
        "split": {
            "train_first": iso(train_dates[0]), "train_last": iso(train_dates[-1]),
            "train_weeks": len(train_dates),
            "test_first": iso(test_dates[0]), "test_last": iso(test_dates[-1]),
            "test_weeks": len(test_dates),
            "train_rows": int(len(fm["train_df"])), "test_rows": int(len(fm["test_df"])),
        },
    }


def main() -> None:
    """Write every dashboard model file and print a one-line summary for each."""
    master = pd.read_csv(MASTER_CSV)
    fm = build_feature_matrix(master)
    test_df = fm["test_df"].reset_index(drop=True)

    files: dict[str, object] = {
        "predictions.json": _with_commodity(OUTPUTS / "predictions.csv", test_df),
        "residuals.json": _with_commodity(OUTPUTS / "residuals.csv", test_df),
    }
    for name in COPY_AS_IS:
        files[name] = json.loads((OUTPUTS / name).read_text(encoding="utf-8"))

    items = master.drop_duplicates("sl_no").sort_values("sl_no")
    files["commodities.json"] = [
        {"code": int(r.sl_no), "name": r.description} for r in items.itertuples()
    ]
    city_cols = [c for c in master.columns if c.endswith("_avg") and c != "national_avg"]
    means = master.groupby("sl_no")[city_cols].mean().round(DECIMALS)
    files["city_data.json"] = {
        str(sl): {c.removesuffix("_avg"): float(v) for c, v in row.items()}
        for sl, row in means.iterrows()
    }
    files["stats.json"] = build_stats(master, fm)

    DASH.mkdir(parents=True, exist_ok=True)
    for name, payload in files.items():
        (DASH / name).write_text(json.dumps(payload, indent=2, allow_nan=False), encoding="utf-8")
        size = len(payload) if isinstance(payload, (list, dict)) else 1
        print(f"wrote {name:<24} {size} entries")


if __name__ == "__main__":
    main()
