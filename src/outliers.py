# Phase 3 — Outlier detection, classification, and per-case justified treatment
from __future__ import annotations

import pandas as pd

# ---------------------------------------------------------------------------
# Detection constants
# ---------------------------------------------------------------------------
IQR_K: float = 1.5          # Tukey fence multiplier
ZSCORE_THRESHOLD: float = 3.0
MOD_ZSCORE_THRESHOLD: float = 3.5  # Iglewicz & Hoaglin (1993) recommended value
MOD_ZSCORE_CONSISTENCY: float = 0.6745  # 1 / Φ^{-1}(0.75) — consistency constant

# ---------------------------------------------------------------------------
# Classification constants
# ---------------------------------------------------------------------------
VALID_CLASSIFICATIONS: frozenset[str] = frozenset(
    {"genuine_shock", "seasonal_spike", "structural_break", "data_error"}
)
VALID_TREATMENTS: frozenset[str] = frozenset(
    {"keep", "winsorize", "median_replace", "remove"}
)

# Commodity sets by economic type — used for rule-based classification
_VEGETABLE_SL: frozenset[int] = frozenset({16, 21, 22, 23})   # banana, potato, onion, tomato
_FUEL_SL: frozenset[int] = frozenset({41, 43, 47, 48})         # electricity, firewood, petrol, diesel


# ---------------------------------------------------------------------------
# Single-series detection (operate on pd.Series, return boolean mask)
# ---------------------------------------------------------------------------

def detect_iqr(series: pd.Series, k: float = IQR_K) -> pd.Series:
    """Flag values outside the Tukey fence [Q1 − k×IQR, Q3 + k×IQR].

    Non-parametric: makes no distributional assumption.  Appropriate for
    commodity price series where normality cannot be assumed.

    Args:
        series: Numeric price series (any length ≥ 4).
        k: Fence multiplier (default 1.5; 3.0 gives "far outlier" fence).

    Returns:
        Boolean Series aligned to *series* index; True = outside fence.
    """
    q1 = series.quantile(0.25)
    q3 = series.quantile(0.75)
    iqr = q3 - q1
    if iqr == 0:
        # Degenerate case: all values identical — flag nothing to avoid noise
        return pd.Series(False, index=series.index)
    lower = q1 - k * iqr
    upper = q3 + k * iqr
    return (series < lower) | (series > upper)


def detect_zscore(series: pd.Series, threshold: float = ZSCORE_THRESHOLD) -> pd.Series:
    """Flag values whose z-score magnitude exceeds *threshold*.

    Parametric method; assumes approximate normality.  Best used as a
    secondary check alongside IQR, not the sole criterion, because small
    samples (56 weeks per item) produce inflated standard deviations that mask outliers.

    Args:
        series: Numeric price series.
        threshold: z-score cutoff (default 3.0, i.e. ~99.7% interval).

    Returns:
        Boolean Series; True = |z| > threshold.
    """
    std = series.std(ddof=1)
    if std == 0:
        return pd.Series(False, index=series.index)
    z = (series - series.mean()) / std
    return z.abs() > threshold


def detect_modified_zscore(
    series: pd.Series, threshold: float = MOD_ZSCORE_THRESHOLD
) -> pd.Series:
    """Flag values using the MAD-based modified z-score (Iglewicz & Hoaglin 1993).

    Formula: M_i = 0.6745 × |x_i − median| / MAD

    More robust than classical z-score for small samples (56 weeks per item) because it
    uses the median and MAD instead of mean and std — both of which are
    heavily distorted by the very outliers we are trying to detect.

    Args:
        series: Numeric price series (n ≥ 4 recommended).
        threshold: Modified z-score cutoff (default 3.5 per Iglewicz & Hoaglin).

    Returns:
        Boolean Series; True = M_i > threshold.
    """
    median = series.median()
    mad = (series - median).abs().median()
    if mad == 0:
        return pd.Series(False, index=series.index)
    mz = MOD_ZSCORE_CONSISTENCY * (series - median).abs() / mad
    return mz > threshold


# ---------------------------------------------------------------------------
# DataFrame-level detection (adds flag columns)
# ---------------------------------------------------------------------------

def detect_all(df: pd.DataFrame, col: str = "national_avg") -> pd.DataFrame:
    """Apply all three detection methods per commodity and append flag columns.

    Operates within each commodity's time series independently (groupby sl_no)
    so that the fence / threshold is calibrated to each commodity's own price
    range rather than the cross-commodity distribution.

    Args:
        df: Cleaned master DataFrame with *col* and 'sl_no' columns.
        col: Price column to analyse (default 'national_avg').

    Returns:
        Copy of *df* with three added boolean columns:
          - outlier_iqr
          - outlier_zscore
          - outlier_modz
    """
    df = df.copy()
    df["outlier_iqr"] = False
    df["outlier_zscore"] = False
    df["outlier_modz"] = False

    for sl_no, grp in df.groupby("sl_no"):
        idx = grp.index
        s = grp[col]
        df.loc[idx, "outlier_iqr"] = detect_iqr(s).values
        df.loc[idx, "outlier_zscore"] = detect_zscore(s).values
        df.loc[idx, "outlier_modz"] = detect_modified_zscore(s).values

    return df


# ---------------------------------------------------------------------------
# Classification
# ---------------------------------------------------------------------------

def classify_outlier(
    sl_no: int,
    deviation_pct: float,
) -> str:
    """Classify a flagged data point as one of four economic categories.

    Rule hierarchy (ordered from most specific to least):
    1. Vegetables (sl 16, 21–23): high-amplitude seasonal supply swings →
       *seasonal_spike*
    2. Fuel / energy (sl 41, 43, 47, 48): government-announced price changes
       that are permanent and abrupt → *structural_break*
    3. Any commodity with |deviation| < 2 %: deviation is within normal
       rounding / reporting variance → *data_error*
    4. Otherwise: genuine economic shock (policy, import disruption, etc.) →
       *genuine_shock*

    Args:
        sl_no: Commodity serial number (1–51).
        deviation_pct: Percentage deviation from the commodity median
                       ((value - median) / median × 100).

    Returns:
        One of: 'genuine_shock', 'seasonal_spike', 'structural_break',
        'data_error'.
    """
    if sl_no in _VEGETABLE_SL:
        return "seasonal_spike"
    if sl_no in _FUEL_SL:
        return "structural_break"
    if abs(deviation_pct) < 2.0:
        return "data_error"
    return "genuine_shock"


# ---------------------------------------------------------------------------
# Treatment helpers
# ---------------------------------------------------------------------------

def winsorize_series(series: pd.Series, k: float = IQR_K) -> pd.Series:
    """Cap values at the Tukey fence boundaries; preserve row count and index.

    Winsorizing retains the *direction* of a price movement but limits its
    *magnitude* to the fence boundary.  This is preferred over mean-replacement
    (which ignores direction) or deletion (which loses temporal continuity).

    Args:
        series: Numeric price series.
        k: IQR multiplier for fence (default 1.5).

    Returns:
        Series with values clipped to [Q1 − k×IQR, Q3 + k×IQR]; same index.
    """
    q1 = series.quantile(0.25)
    q3 = series.quantile(0.75)
    iqr = q3 - q1
    if iqr == 0:
        return series.copy()
    lower = q1 - k * iqr
    upper = q3 + k * iqr
    return series.clip(lower=lower, upper=upper)


def median_replace_series(series: pd.Series, mask: pd.Series) -> pd.Series:
    """Replace flagged positions with the series median.

    Args:
        series: Numeric price series.
        mask: Boolean Series (True = replace).

    Returns:
        Series with flagged values replaced by median; same index.
    """
    result = series.copy()
    result[mask] = series.median()
    return result


# ---------------------------------------------------------------------------
# Full treatment pipeline
# ---------------------------------------------------------------------------

def treat_outliers(
    df: pd.DataFrame,
    col: str = "national_avg",
) -> pd.DataFrame:
    """Classify each IQR-flagged point and apply the appropriate treatment.

    Treatment decision per classification:
    - genuine_shock    → keep  (the price shift IS the economic signal)
    - seasonal_spike   → keep  (seasonal variation is real and expected)
    - structural_break → keep  (permanent policy change; must not be smoothed)
    - data_error       → winsorize  (cap magnitude, preserve direction)

    Operates column *col* only.  City-level columns are not treated here
    because national_avg is the modelling target; city-level deviations are
    informative input variance.

    Args:
        df: DataFrame with outlier flag columns from detect_all().
            If flag columns are absent, detect_all() is called first.
        col: Price column to treat.

    Returns:
        Copy of *df* with *col* values treated and a 'treatment' column
        added recording the decision for each row.
    """
    if "outlier_iqr" not in df.columns:
        df = detect_all(df, col=col)

    df = df.copy()
    df["outlier_classification"] = "none"
    df["treatment"] = "keep"

    for sl_no, grp in df.groupby("sl_no"):
        idx = grp.index
        flagged_idx = grp.index[grp["outlier_iqr"]]
        if len(flagged_idx) == 0:
            continue

        s = grp[col]
        median_val = s.median()
        if median_val == 0:
            continue

        # Classify and record treatment for each flagged row
        winsorize_this = False
        for row_idx in flagged_idx:
            dev_pct = (df.loc[row_idx, col] - median_val) / median_val * 100.0
            label = classify_outlier(int(sl_no), dev_pct)  # type: ignore[arg-type]
            df.loc[row_idx, "outlier_classification"] = label
            if label == "data_error":
                df.loc[row_idx, "treatment"] = "winsorize"
                winsorize_this = True
            else:
                df.loc[row_idx, "treatment"] = "keep"

        # Apply winsorize to the whole commodity series if any point was data_error
        # (keeps the series continuous — gaps are more harmful than capping)
        if winsorize_this:
            df.loc[idx, col] = winsorize_series(s).values

    return df


# ---------------------------------------------------------------------------
# Summary report
# ---------------------------------------------------------------------------

def summary_report(
    df: pd.DataFrame,
    col: str = "national_avg",
) -> pd.DataFrame:
    """Build a per-commodity outlier summary table.

    If outlier flag columns are absent, detect_all() and treat_outliers()
    are called automatically.

    Args:
        df: Master DataFrame (cleaned).
        col: Price column to summarise.

    Returns:
        DataFrame with one row per commodity and columns:
          sl_no, description, iqr_count, zscore_count, modz_count,
          classification (most common non-'none' label), treatment.
    """
    if "outlier_iqr" not in df.columns:
        df = detect_all(df, col=col)
    if "treatment" not in df.columns:
        df = treat_outliers(df, col=col)

    rows = []
    for sl_no, grp in df.groupby("sl_no"):
        desc = grp["description"].iloc[0]
        iqr_n = int(grp["outlier_iqr"].sum())
        z_n = int(grp["outlier_zscore"].sum())
        mz_n = int(grp["outlier_modz"].sum())
        classifications = grp.loc[grp["outlier_classification"] != "none", "outlier_classification"]
        top_class = classifications.mode().iloc[0] if len(classifications) else "none"
        treatments = grp.loc[grp["treatment"] != "keep", "treatment"]
        top_treatment = treatments.mode().iloc[0] if len(treatments) else "keep"
        rows.append(
            {
                "sl_no": sl_no,
                "description": desc,
                "iqr_count": iqr_n,
                "zscore_count": z_n,
                "modz_count": mz_n,
                "classification": top_class,
                "treatment": top_treatment,
            }
        )
    return pd.DataFrame(rows)
