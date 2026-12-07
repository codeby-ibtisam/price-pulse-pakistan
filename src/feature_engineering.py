"""Feature engineering for the PBS SPI DV project — Phase 7."""
from __future__ import annotations

import numpy as np
import pandas as pd

# ── Constants ────────────────────────────────────────────────────────────────
CITY_AVG_COLS: list[str] = [
    "Islamabad_avg", "Rawalpindi_avg", "Gujranwala_avg", "Sialkot_avg",
    "Lahore_avg", "Faisalabad_avg", "Sargodha_avg", "Multan_avg",
    "Bahawalpur_avg", "Karachi_avg", "Hyderabad_avg", "Sukkur_avg",
    "Larkana_avg", "Peshawar_avg", "Bannu_avg", "Quetta_avg", "Khuzdar_avg",
]
DEFAULT_LAGS: list[int] = [1, 2, 3]
DEFAULT_WINDOWS: list[int] = [3, 4]
# The last 8 weeks with a known next-week target (8 Oct - 26 Nov 2026, about two months) are the test set.
TEST_WEEKS: int = 8
DATE_COL: str = "week_ending"
DATE_FMT: str = "%d-%m-%Y"
GROUP_COL: str = "sl_no"
VALUE_COL: str = "national_avg"
TARGET_COL: str = "target"

# Full ordered list of engineered feature columns (subset present in any df
# is returned by get_feature_cols).
FEATURE_COLS: list[str] = [
    "national_avg_lag1",
    "national_avg_lag2",
    "national_avg_lag3",
    "national_avg_diff1",
    "rolling_mean_3",
    "rolling_std_3",
    "rolling_mean_4",
    "rolling_std_4",
    "weekly_pct_change",
    "city_price_mean",
    "city_price_std",
    "week_sin",
    "week_cos",
    "month",
    "quarter",
    "commodity_code",
]


def _parse_dates(df: pd.DataFrame, date_col: str = DATE_COL) -> pd.Series:
    """Return a datetime Series parsed from the raw string date column."""
    return pd.to_datetime(df[date_col], format=DATE_FMT)


def build_lag_features(
    df: pd.DataFrame,
    lags: list[int] = DEFAULT_LAGS,
    group_col: str = GROUP_COL,
) -> pd.DataFrame:
    """Append lag-N columns for national_avg, computed per commodity group.

    Rows are sorted chronologically within each group before shifting so that
    lag-1 always refers to the immediately preceding calendar week.

    Args:
        df: DataFrame containing GROUP_COL, DATE_COL, and VALUE_COL.
        lags: Positive integer offsets, e.g. [1, 2, 3].
        group_col: Column to group by (default: 'sl_no').

    Returns:
        Copy of df with added national_avg_lagN columns.
    """
    df = df.copy()
    df["_dt"] = _parse_dates(df)
    df = df.sort_values([group_col, "_dt"]).reset_index(drop=True)
    grp = df.groupby(group_col)[VALUE_COL]
    for lag in lags:
        df[f"{VALUE_COL}_lag{lag}"] = grp.shift(lag)
    df = df.drop(columns=["_dt"])
    return df


def build_rolling_features(
    df: pd.DataFrame,
    windows: list[int] = DEFAULT_WINDOWS,
    group_col: str = GROUP_COL,
) -> pd.DataFrame:
    """Append rolling mean and std for national_avg, per commodity group.

    Uses shift(1) before the rolling window so that the statistic at week t
    summarises weeks [t-w, …, t-1] — no future information is included.

    Args:
        df: DataFrame sorted chronologically within each group.
        windows: Rolling window sizes in weeks, e.g. [3, 4].
        group_col: Column to group by.

    Returns:
        Copy of df with added rolling_mean_N and rolling_std_N columns.
    """
    df = df.copy()
    df["_dt"] = _parse_dates(df)
    df = df.sort_values([group_col, "_dt"]).reset_index(drop=True)
    grp = df.groupby(group_col)[VALUE_COL]
    for w in windows:
        shifted = grp.shift(1)
        df[f"rolling_mean_{w}"] = shifted.transform(
            lambda x: x.rolling(w, min_periods=w).mean()  # noqa: B023
        )
        df[f"rolling_std_{w}"] = shifted.transform(
            lambda x: x.rolling(w, min_periods=w).std()  # noqa: B023
        )
    df = df.drop(columns=["_dt"])
    return df


def add_first_diff(
    df: pd.DataFrame,
    group_col: str = GROUP_COL,
) -> pd.DataFrame:
    """Append the week-over-week first difference of national_avg per group.

    Stationarises the price series as motivated by Phase 5 (ADF p=0.729).

    Args:
        df: DataFrame sorted chronologically within each group.
        group_col: Column to group by.

    Returns:
        Copy of df with added national_avg_diff1 column.
    """
    df = df.copy()
    df["_dt"] = _parse_dates(df)
    df = df.sort_values([group_col, "_dt"]).reset_index(drop=True)
    df[f"{VALUE_COL}_diff1"] = df.groupby(group_col)[VALUE_COL].diff(1)
    df = df.drop(columns=["_dt"])
    return df


def add_time_features(
    df: pd.DataFrame,
    date_col: str = DATE_COL,
) -> pd.DataFrame:
    """Append cyclic and calendar time features derived from the date column.

    Cyclic encoding uses sin/cos transforms so that week 1 and week 52 are
    adjacent in feature space, avoiding the artificial discontinuity in raw
    week numbers.

    Args:
        df: DataFrame containing date_col.
        date_col: Name of the raw date string column.

    Returns:
        Copy of df with added week_sin, week_cos, month, quarter columns.
    """
    df = df.copy()
    dti = pd.DatetimeIndex(_parse_dates(df, date_col))
    week_num = dti.isocalendar().week.to_numpy(dtype=int)
    df["week_sin"] = np.sin(2 * np.pi * week_num / 52)
    df["week_cos"] = np.cos(2 * np.pi * week_num / 52)
    df["month"] = dti.month  # ndarray — no index conflict
    df["quarter"] = dti.quarter
    return df


def add_city_aggregates(
    df: pd.DataFrame,
    city_cols: list[str] = CITY_AVG_COLS,
) -> pd.DataFrame:
    """Append cross-city mean and standard deviation per row.

    These capture the national dispersion of a commodity's price without
    introducing the multicollinearity risk of using all 17 city columns
    directly (pairwise r > 0.85 as found in Phase 4 EDA).

    Args:
        df: DataFrame containing city_cols.
        city_cols: City price columns to aggregate (default: all 17 cities).

    Returns:
        Copy of df with added city_price_mean and city_price_std columns.
    """
    df = df.copy()
    present = [c for c in city_cols if c in df.columns]
    df["city_price_mean"] = df[present].mean(axis=1)
    df["city_price_std"] = df[present].std(axis=1)
    return df


def encode_commodity(
    df: pd.DataFrame,
    group_col: str = GROUP_COL,
) -> pd.DataFrame:
    """Append a zero-indexed integer commodity code from sl_no.

    Args:
        df: DataFrame containing group_col (sl_no, integer 1–51).
        group_col: Source column for label encoding.

    Returns:
        Copy of df with added commodity_code column (0–50).
    """
    df = df.copy()
    df["commodity_code"] = df[group_col].astype(int) - 1
    return df


def build_target(
    df: pd.DataFrame,
    group_col: str = GROUP_COL,
) -> pd.DataFrame:
    """Append the one-step-ahead target: next week's national_avg per group.

    Rows at the chronologically last week within each group receive NaN and
    are dropped later by build_feature_matrix.

    Args:
        df: DataFrame sorted chronologically within each group.
        group_col: Column to group by.

    Returns:
        Copy of df with added 'target' column.
    """
    df = df.copy()
    df["_dt"] = _parse_dates(df)
    df = df.sort_values([group_col, "_dt"]).reset_index(drop=True)
    df[TARGET_COL] = df.groupby(group_col)[VALUE_COL].shift(-1)
    df = df.drop(columns=["_dt"])
    return df


def time_split(
    df: pd.DataFrame,
    test_weeks: int = TEST_WEEKS,
    date_col: str = DATE_COL,
) -> tuple[pd.DataFrame, pd.DataFrame]:
    """Chronological train/test split on unique calendar weeks — NO shuffling.

    The last `test_weeks` distinct calendar dates form the test set; all
    earlier dates form the training set.  Preserves all commodity rows that
    fall within each date partition.

    Args:
        df: DataFrame containing date_col (DD-MM-YYYY strings or datetime).
        test_weeks: Number of most-recent distinct weeks reserved for test.
        date_col: Date column used for splitting.

    Returns:
        Tuple (train_df, test_df) — both sorted chronologically.
    """
    dt = _parse_dates(df, date_col)
    sorted_dates = sorted(dt.unique())
    if test_weeks >= len(sorted_dates):
        raise ValueError(
            f"test_weeks={test_weeks} >= total unique dates={len(sorted_dates)}"
        )
    cutoff = sorted_dates[-test_weeks]
    mask = dt >= cutoff
    train_df = df[~mask].copy()
    test_df = df[mask].copy()
    return train_df, test_df


def get_feature_cols(df: pd.DataFrame) -> list[str]:
    """Return the subset of FEATURE_COLS that are present in df.

    Args:
        df: Engineered DataFrame.

    Returns:
        Ordered list of feature column names.
    """
    return [c for c in FEATURE_COLS if c in df.columns]


def build_feature_matrix(
    df: pd.DataFrame,
    lags: list[int] = DEFAULT_LAGS,
    windows: list[int] = DEFAULT_WINDOWS,
    test_weeks: int = TEST_WEEKS,
) -> dict:
    """Full feature-engineering pipeline returning train/test arrays.

    Pipeline order:
        1. Lag features (per commodity, chronologically sorted)
        2. Rolling mean / std (lagged by 1 to avoid leakage)
        3. First difference
        4. Time features (cyclic week, month, quarter)
        5. City cross-sectional aggregates
        6. Commodity label encoding
        7. One-step-ahead target
        8. Drop NaN rows (caused by lags, rolling, and final-week target)
        9. Chronological train/test split

    Args:
        df: Raw master CSV DataFrame (816 rows × 24 columns).
        lags: Lag offsets for national_avg.
        windows: Rolling window sizes.
        test_weeks: Number of most-recent distinct weeks for test set.

    Returns:
        Dict with keys:
            X_train, X_test  (np.ndarray, float64)
            y_train, y_test  (np.ndarray, float64)
            feature_cols     (list[str])
            train_df, test_df (pd.DataFrame, full engineered rows)
    """
    df = build_lag_features(df, lags)
    df = build_rolling_features(df, windows)
    df = add_first_diff(df)
    df = add_time_features(df)
    df = add_city_aggregates(df)
    df = encode_commodity(df)
    df = build_target(df)

    feat_cols = get_feature_cols(df)
    drop_cols = feat_cols + [TARGET_COL]
    df_clean = df.dropna(subset=drop_cols).copy()

    # Sanity: no infinite values
    X_check = df_clean[feat_cols].values
    if not np.isfinite(X_check).all():
        raise ValueError("Infinite values detected in feature matrix after engineering.")

    train_df, test_df = time_split(df_clean, test_weeks)

    X_train = train_df[feat_cols].to_numpy(dtype=np.float64)
    y_train = train_df[TARGET_COL].to_numpy(dtype=np.float64)
    X_test = test_df[feat_cols].to_numpy(dtype=np.float64)
    y_test = test_df[TARGET_COL].to_numpy(dtype=np.float64)

    return {
        "X_train": X_train,
        "X_test": X_test,
        "y_train": y_train,
        "y_test": y_test,
        "feature_cols": feat_cols,
        "train_df": train_df,
        "test_df": test_df,
    }
