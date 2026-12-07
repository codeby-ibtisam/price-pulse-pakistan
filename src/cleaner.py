# Phase 2 — Data cleaning, auditing, and preprocessing
from __future__ import annotations

import numpy as np
import pandas as pd

from src.data_loader import CITY_COLUMNS, DATE_COL

# Columns whose dtype must be float64
FLOAT_COLS: list[str] = CITY_COLUMNS + [
    "national_avg",
    "weekly_pct_change",
    "yearly_pct_change",
]

# Columns whose dtype must be int64
INT_COLS: list[str] = ["sl_no"]

# Columns whose dtype must be datetime64
DATE_COLS: list[str] = [DATE_COL]

# Gap threshold: consecutive releases more than this many days apart are
# flagged. Releases are normally 6-8 days apart (holidays move the release
# day); one missing week makes a 14-day gap.
DATE_GAP_THRESHOLD_DAYS: int = 10

# Zeros appearing in at most this many weeks (per commodity × city) are
# treated as data errors; more than this → genuine "not sold" signal.
MAX_SPORADIC_ZEROS: int = 2


# ---------------------------------------------------------------------------
# Audit helpers
# ---------------------------------------------------------------------------

def audit_missing(df: pd.DataFrame) -> pd.DataFrame:
    """Count and percentage of null values per column.

    Args:
        df: DataFrame to audit.

    Returns:
        DataFrame indexed by column name with columns
        ['null_count', 'null_pct'].  Only columns with at least one null
        are returned; empty DataFrame if none found.
    """
    counts = df.isnull().sum()
    pcts = counts / len(df) * 100
    report = pd.DataFrame({"null_count": counts, "null_pct": pcts.round(2)})
    return report[report["null_count"] > 0].copy()


def audit_duplicates(df: pd.DataFrame) -> int:
    """Return the number of duplicate (week_ending, sl_no) pairs.

    Args:
        df: DataFrame to audit.

    Returns:
        Count of duplicated rows on the (week_ending, sl_no) key.
    """
    return int(df.duplicated([DATE_COL, "sl_no"]).sum())


def audit_dtypes(df: pd.DataFrame) -> pd.DataFrame:
    """Report columns whose actual dtype differs from the expected dtype.

    Args:
        df: DataFrame to audit.

    Returns:
        DataFrame with columns ['column', 'expected', 'actual'] for any
        mismatches.  Empty DataFrame if all types are correct.
    """
    expected: dict[str, str] = {}
    for c in FLOAT_COLS:
        if c in df.columns:
            expected[c] = "float64"
    for c in INT_COLS:
        if c in df.columns:
            expected[c] = "int64"
    for c in DATE_COLS:
        if c in df.columns:
            expected[c] = "datetime64"

    rows = []
    for col, exp in expected.items():
        actual = str(df[col].dtype)
        # datetime64 may have ns/us suffix — just check prefix
        match = actual.startswith(exp) if exp == "datetime64" else actual == exp
        if not match:
            rows.append({"column": col, "expected": exp, "actual": actual})
    return pd.DataFrame(rows)


def detect_date_gaps(
    df: pd.DataFrame,
    threshold_days: int = DATE_GAP_THRESHOLD_DAYS,
) -> list[dict]:
    """Identify consecutive weeks separated by more than *threshold_days*.

    Irregular PBS publication schedules leave multi-week gaps that affect
    time-series modelling.  Gaps longer than DATE_GAP_THRESHOLD_DAYS (10) are flagged.

    Args:
        df: DataFrame containing a parsed week_ending column.
        threshold_days: Minimum gap size (exclusive) to flag.

    Returns:
        List of dicts with keys ['from_date', 'to_date', 'gap_days'],
        sorted chronologically.  Empty list if no gaps exceed threshold.
    """
    weeks = sorted(df[DATE_COL].unique())
    gaps = []
    for i in range(1, len(weeks)):
        gap = int((weeks[i] - weeks[i - 1]) / np.timedelta64(1, "D"))
        if gap > threshold_days:
            gaps.append(
                {
                    "from_date": pd.Timestamp(weeks[i - 1]),
                    "to_date": pd.Timestamp(weeks[i]),
                    "gap_days": gap,
                }
            )
    return gaps


# ---------------------------------------------------------------------------
# Cleaning transformations
# ---------------------------------------------------------------------------

def handle_missing_prices(df: pd.DataFrame) -> pd.DataFrame:
    """Forward-fill then backward-fill NaN prices within each commodity.

    Justification: for a weekly time series with 16 observations, the
    most recent available price is the best proxy for a missing week.
    Interpolation assumes linearity (untrue for commodity prices under
    supply shocks); mean/median ignores chronological order entirely.
    Backward-fill handles the edge case where the first week is missing.

    Shape is preserved; only NaN values in price columns are affected.

    Args:
        df: DataFrame (may contain NaN in city / national_avg columns).

    Returns:
        Copy with NaN prices filled; row count unchanged.
    """
    df = df.copy()
    price_cols = CITY_COLUMNS + ["national_avg", "weekly_pct_change", "yearly_pct_change"]
    df = df.sort_values([DATE_COL, "sl_no"]).reset_index(drop=True)

    for col in price_cols:
        if col not in df.columns:
            continue
        df[col] = (
            df.groupby("sl_no")[col]
            .transform(lambda s: s.ffill().bfill())
        )
    return df


def handle_zero_prices(
    df: pd.DataFrame,
    max_sporadic: int = MAX_SPORADIC_ZEROS,
) -> pd.DataFrame:
    """Replace sporadic zeros with NaN then forward-fill; keep genuine zeros.

    Decision rule per (commodity, city) pair:
    - zeros in ALL weeks → genuine "not sold" signal → keep as-is
    - zeros in 1–*max_sporadic* weeks → data collection error → replace
      with NaN, then forward-fill (falls back to backward-fill if leading)
    - zeros in more than *max_sporadic* but fewer than all weeks → treated
      as genuine (conservative; edge case not present in PBS data)

    Args:
        df: Cleaned DataFrame (post handle_missing_prices or raw).
        max_sporadic: Maximum number of isolated zeros treated as errors.

    Returns:
        Copy with sporadic zeros replaced and filled.
    """
    df = df.copy()
    df = df.sort_values([DATE_COL, "sl_no"]).reset_index(drop=True)

    for col in CITY_COLUMNS:
        if col not in df.columns:
            continue

        def _fix_zeros(s: pd.Series) -> pd.Series:
            zero_count = int((s == 0).sum())
            if 1 <= zero_count <= max_sporadic:
                s = s.replace(0, np.nan).ffill().bfill()
            return s

        df[col] = df.groupby("sl_no")[col].transform(_fix_zeros)

    return df


def standardize_types(df: pd.DataFrame) -> pd.DataFrame:
    """Enforce correct dtypes: float64 for prices, int64 for sl_no, datetime for dates.

    Args:
        df: DataFrame to coerce.

    Returns:
        Copy with enforced dtypes.
    """
    df = df.copy()
    for col in FLOAT_COLS:
        if col in df.columns:
            df[col] = df[col].astype("float64")
    for col in INT_COLS:
        if col in df.columns:
            df[col] = df[col].astype("int64")
    if DATE_COL in df.columns and not pd.api.types.is_datetime64_any_dtype(df[DATE_COL]):
        df[DATE_COL] = pd.to_datetime(df[DATE_COL], dayfirst=True)
    return df


# ---------------------------------------------------------------------------
# Cleaning report
# ---------------------------------------------------------------------------

def generate_cleaning_report(
    before: pd.DataFrame,
    after: pd.DataFrame,
) -> dict:
    """Produce a before/after summary of key cleaning metrics.

    Args:
        before: DataFrame prior to any cleaning steps.
        after: DataFrame after all cleaning steps.

    Returns:
        Dict with keys:
          rows_before, rows_after,
          nulls_before, nulls_after,
          zeros_before, zeros_after   (across all city price columns),
          types_changed               (list of column names),
          date_gaps                   (list of gap dicts from detect_date_gaps).
    """
    price_cols = CITY_COLUMNS + ["national_avg"]

    zeros_before = int((before[price_cols] == 0).sum().sum())
    zeros_after = int((after[price_cols] == 0).sum().sum())

    types_changed = []
    for col in FLOAT_COLS + INT_COLS:
        if col in before.columns and col in after.columns:
            if str(before[col].dtype) != str(after[col].dtype):
                types_changed.append(col)

    return {
        "rows_before": len(before),
        "rows_after": len(after),
        "nulls_before": int(before.isnull().sum().sum()),
        "nulls_after": int(after.isnull().sum().sum()),
        "zeros_before": zeros_before,
        "zeros_after": zeros_after,
        "types_changed": types_changed,
        "date_gaps": detect_date_gaps(after),
    }


# ---------------------------------------------------------------------------
# Pipeline entry point
# ---------------------------------------------------------------------------

def clean(df: pd.DataFrame) -> pd.DataFrame:
    """Apply the full cleaning pipeline to the raw master DataFrame.

    Steps (in order):
    1. standardize_types  — enforce float64 / int64 / datetime
    2. handle_zero_prices — replace sporadic zeros with NaN
    3. handle_missing_prices — forward-fill then backward-fill NaN

    Zero prices that are genuine (all 16 weeks zero for a commodity-city
    pair) are left intact throughout.

    Args:
        df: Raw DataFrame from data_loader.load_master_csv().

    Returns:
        Cleaned copy; shape identical to input.
    """
    df = standardize_types(df)
    df = handle_zero_prices(df)
    df = handle_missing_prices(df)
    return df
