"""Chart data for the DV dashboard (DV_PLAN Task 3).

Reads the SPI master CSV and the item groups table and writes one small JSON
file per visualization (V1-V8) plus ``meta.json`` into
``dashboard/public/data/dv/``.

Conventions used in every file:
- Weeks are the 16 real PBS release dates (ISO strings) listed in meta.json;
  every per-week array follows that order.
- A zero city price means the item is not sold there. It is written as
  ``null`` and is left out of every average.
- Items are never compared in raw rupees. Comparisons use % change or a price
  relative, where 100 = national average (cities) or 100 = first release
  (price level over time).

The price-level index used by V5, V6 and the overview is the equal-weight
mean of item price relatives:

    I_t = 100 / N * sum_i ( p_{i,t} / p_{i,0} )

``data/processed/spi_weekly_index.csv`` is not used for this, because it
averages raw rupee prices of items sold in different units, so expensive
items (e.g. an LPG cylinder) would dominate.

Run from the project root:  python -m src.dv_data
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
MASTER_CSV = ROOT / "data" / "spi_master_commodities.csv"
GROUPS_CSV = ROOT / "data" / "processed" / "item_groups.csv"
OUT_DIR = ROOT / "dashboard" / "public" / "data" / "dv"

DATE_FORMAT = "%d-%m-%Y"
CITY_SUFFIX = "_avg"
NATIONAL_COL = "national_avg"
WEEKLY_PCT_COL = "weekly_pct_change"
BASE = 100.0
DECIMALS = 2
N_ANNOTATIONS = 3
SOURCE = "Source: PBS weekly SPI annexures, our calculation"

# City -> province, in the order used for the V7 heatmap rows.
CITY_PROVINCE: dict[str, str] = {
    "Islamabad": "Islamabad",
    "Rawalpindi": "Punjab",
    "Gujranwala": "Punjab",
    "Sialkot": "Punjab",
    "Lahore": "Punjab",
    "Faisalabad": "Punjab",
    "Sargodha": "Punjab",
    "Multan": "Punjab",
    "Bahawalpur": "Punjab",
    "Karachi": "Sindh",
    "Hyderabad": "Sindh",
    "Sukkur": "Sindh",
    "Larkana": "Sindh",
    "Peshawar": "Khyber Pakhtunkhwa",
    "Bannu": "Khyber Pakhtunkhwa",
    "Quetta": "Balochistan",
    "Khuzdar": "Balochistan",
}
CITIES: list[str] = list(CITY_PROVINCE)


# --------------------------------------------------------------------------- #
# Loading
# --------------------------------------------------------------------------- #
def load_data(
    master_csv: Path = MASTER_CSV, groups_csv: Path = GROUPS_CSV
) -> tuple[pd.DataFrame, pd.DataFrame]:
    """Load the master CSV (zeros -> NaN) and the item groups table.

    Args:
        master_csv: SPI master CSV (51 items x 16 weeks).
        groups_csv: Item groups table from scripts/make_item_groups.py.

    Returns:
        (master, groups). ``master`` has a parsed ``date`` column, is sorted by
        sl_no then date, and has city zeros replaced by NaN.
    """
    master = pd.read_csv(master_csv)
    master["date"] = pd.to_datetime(master["week_ending"], format=DATE_FORMAT)
    city_cols = [f"{c}{CITY_SUFFIX}" for c in CITIES]
    master[city_cols] = master[city_cols].replace(0, np.nan)
    master = master.sort_values(["sl_no", "date"]).reset_index(drop=True)
    groups = pd.read_csv(groups_csv)
    return master, groups


def _round(value: float) -> float | None:
    """Round a number for JSON; NaN/inf become None (JSON null)."""
    if value is None or not np.isfinite(value):
        return None
    return round(float(value), DECIMALS)


def _round_list(values: Any) -> list[float | None]:
    return [_round(v) for v in values]


def _weeks(master: pd.DataFrame) -> list[pd.Timestamp]:
    return sorted(master["date"].unique())


def _wide(master: pd.DataFrame, column: str) -> pd.DataFrame:
    """Pivot one column to an items x weeks table (rows sl_no, cols date)."""
    return master.pivot(index="sl_no", columns="date", values=column)


def _city_relative(master: pd.DataFrame) -> pd.DataFrame:
    """City price / national average x 100, one row per item-week."""
    rel = master[["sl_no", "date"]].copy()
    for city in CITIES:
        rel[city] = master[f"{city}{CITY_SUFFIX}"] / master[NATIONAL_COL] * BASE
    return rel


# --------------------------------------------------------------------------- #
# One builder per file
# --------------------------------------------------------------------------- #
def build_meta(master: pd.DataFrame, groups: pd.DataFrame) -> dict[str, Any]:
    """Weeks, items (with group, short name, unit) and cities with provinces."""
    units = master[["sl_no", "unit"]].drop_duplicates().set_index("sl_no")["unit"]
    items = [
        {
            "sl_no": int(r.sl_no),
            "description": r.description,
            "short_name": r.short_name,
            "group": r.group,
            "unit": units[r.sl_no],
        }
        for r in groups.itertuples(index=False)
    ]
    return {
        "weeks": [d.strftime("%Y-%m-%d") for d in _weeks(master)],
        "items": items,
        "cities": [{"city": c, "province": p} for c, p in CITY_PROVINCE.items()],
        "groups": sorted(groups["group"].unique().tolist()),
        "source": SOURCE,
    }


def build_v1(master: pd.DataFrame) -> dict[str, Any]:
    """V1: national average price (PKR) per item per week.

    The browser computes % change between any two weeks the user picks.
    """
    wide = _wide(master, NATIONAL_COL)
    return {
        "items": [
            {"sl_no": int(sl), "national_avg": _round_list(row.values)}
            for sl, row in wide.iterrows()
        ]
    }


def city_level_by_week(master: pd.DataFrame) -> pd.DataFrame:
    """Mean over items of city price relative to national (=100), per week.

    Returns:
        DataFrame indexed by date with one column per city.
    """
    rel = _city_relative(master)
    return rel.groupby("date")[CITIES].mean()


def build_v2(master: pd.DataFrame) -> dict[str, Any]:
    """V2: each city's price level relative to national = 100, per week."""
    level = city_level_by_week(master)
    return {
        "cities": [
            {
                "city": c,
                "province": CITY_PROVINCE[c],
                "relative": _round_list(level[c].values),
            }
            for c in CITIES
        ]
    }


def build_v3(master: pd.DataFrame) -> dict[str, Any]:
    """V3: city prices (PKR) for every item and week; null = not sold.

    ``prices[w][c]`` is week index w (meta.weeks) and city index c (CITIES).
    """
    city_cols = [f"{c}{CITY_SUFFIX}" for c in CITIES]
    items = []
    for sl, block in master.groupby("sl_no", sort=True):
        block = block.sort_values("date")
        items.append(
            {
                "sl_no": int(sl),
                "prices": [_round_list(row) for row in block[city_cols].values],
                "national_avg": _round_list(block[NATIONAL_COL].values),
            }
        )
    return {"cities": CITIES, "items": items}


def build_v4(master: pd.DataFrame) -> dict[str, Any]:
    """V4: average absolute weekly % change per item (PBS week-on-week)."""
    stats = master.groupby("sl_no")[WEEKLY_PCT_COL].agg(
        mean_abs=lambda s: s.abs().mean(), max_abs=lambda s: s.abs().max()
    )
    stats = stats.sort_values("mean_abs", ascending=False)
    return {
        "items": [
            {
                "sl_no": int(sl),
                "mean_abs_weekly_pct": _round(r.mean_abs),
                "max_abs_weekly_pct": _round(r.max_abs),
            }
            for sl, r in stats.iterrows()
        ]
    }


def price_index(master: pd.DataFrame, price_col: str = NATIONAL_COL) -> pd.DataFrame:
    """Item price relatives to the first release (=100), items x weeks.

    Items with a missing first-week price use their first available price.
    """
    wide = _wide(master, price_col)
    first = wide.bfill(axis=1).iloc[:, 0]
    return wide.div(first, axis=0) * BASE


def build_v5(master: pd.DataFrame, groups: pd.DataFrame) -> dict[str, Any]:
    """V5: equal-weight price level (first release = 100), national and per city.

    Also lists the biggest jumps between consecutive releases, each with the
    item that moved most, for chart notes.
    """
    weeks = _weeks(master)
    national = price_index(master).mean(axis=0)
    by_city = {
        c: _round_list(price_index(master, f"{c}{CITY_SUFFIX}").mean(axis=0).values)
        for c in CITIES
    }

    names = groups.set_index("sl_no")["short_name"]
    item_pct = _wide(master, NATIONAL_COL).pct_change(axis=1) * BASE
    jumps = national.pct_change() * BASE
    top = jumps.abs().sort_values(ascending=False).head(N_ANNOTATIONS).index
    notes = []
    for date in sorted(top):
        col = item_pct[date]
        mover = col.abs().idxmax()
        notes.append(
            {
                "week": date.strftime("%Y-%m-%d"),
                "change_pct": _round(jumps[date]),
                "top_item": int(mover),
                "top_item_name": names[mover],
                "top_item_change_pct": _round(col[mover]),
            }
        )
    return {
        "national": _round_list(national.values),
        "cities": by_city,
        "notes": notes,
        "n_weeks": len(weeks),
    }


def build_v6(master: pd.DataFrame, groups: pd.DataFrame) -> dict[str, Any]:
    """V6: equal-weight price level per item group (first release = 100)."""
    idx = price_index(master)
    group_of = groups.set_index("sl_no")["group"]
    by_group = idx.groupby(group_of).mean()
    counts = group_of.value_counts()
    return {
        "groups": [
            {
                "group": g,
                "n_items": int(counts[g]),
                "index": _round_list(by_group.loc[g].values),
            }
            for g in sorted(by_group.index)
        ]
    }


def build_v7(master: pd.DataFrame) -> dict[str, Any]:
    """V7: heatmap matrix, cities (grouped by province) x weeks, national = 100."""
    level = city_level_by_week(master)
    return {
        "rows": [
            {
                "city": c,
                "province": CITY_PROVINCE[c],
                "relative": _round_list(level[c].values),
            }
            for c in CITIES
        ],
        "min": _round(np.nanmin(level.values)),
        "max": _round(np.nanmax(level.values)),
    }


def build_v8(master: pd.DataFrame) -> dict[str, Any]:
    """V8: city price gap per item in the latest week, (max - min) / min, %."""
    latest = master[master["date"] == master["date"].max()]
    city_cols = [f"{c}{CITY_SUFFIX}" for c in CITIES]
    rows = []
    for r in latest.itertuples(index=False):
        prices = pd.Series([getattr(r, col) for col in city_cols], index=CITIES)
        prices = prices.dropna()
        lo, hi = prices.min(), prices.max()
        rows.append(
            {
                "sl_no": int(r.sl_no),
                "gap_pct": _round((hi - lo) / lo * BASE),
                "cheapest_city": prices.idxmin(),
                "cheapest_price": _round(lo),
                "dearest_city": prices.idxmax(),
                "dearest_price": _round(hi),
                "n_cities": int(prices.size),
            }
        )
    rows.sort(key=lambda d: d["gap_pct"] or 0, reverse=True)
    return {"week": master["date"].max().strftime("%Y-%m-%d"), "items": rows}


# --------------------------------------------------------------------------- #
# Writer
# --------------------------------------------------------------------------- #
def build_all(master: pd.DataFrame, groups: pd.DataFrame) -> dict[str, dict[str, Any]]:
    """Build every chart file, keyed by file name (without .json)."""
    return {
        "meta": build_meta(master, groups),
        "v1": build_v1(master),
        "v2": build_v2(master),
        "v3": build_v3(master),
        "v4": build_v4(master),
        "v5": build_v5(master, groups),
        "v6": build_v6(master, groups),
        "v7": build_v7(master),
        "v8": build_v8(master),
    }


def write_all(out_dir: Path = OUT_DIR) -> dict[str, Path]:
    """Build and write all JSON files; return the written paths."""
    master, groups = load_data()
    out_dir.mkdir(parents=True, exist_ok=True)
    written = {}
    for name, payload in build_all(master, groups).items():
        path = out_dir / f"{name}.json"
        path.write_text(json.dumps(payload, ensure_ascii=False, allow_nan=False))
        written[name] = path
    return written


def main() -> None:
    """Write the chart files and print their sizes."""
    for name, path in write_all().items():
        print(f"{name:5s} {path.stat().st_size / 1024:7.1f} KB  {path.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
