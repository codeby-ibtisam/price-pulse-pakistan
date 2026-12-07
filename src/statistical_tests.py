# Phase 5 — Statistical tests: normality, stationarity, autocorrelation
from __future__ import annotations

from pathlib import Path

import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from scipy import stats
from scipy.stats import shapiro, normaltest
from statsmodels.tsa.stattools import adfuller, kpss
from statsmodels.stats.diagnostic import acorr_ljungbox
import statsmodels.graphics.tsaplots as tsaplots

ALPHA = 0.05
FIGURES_DIR = Path("outputs/figures")


# ---------------------------------------------------------------------------
# Result formatter
# ---------------------------------------------------------------------------

def format_result(
    test_name: str,
    statistic: float,
    p_value: float,
    alpha: float = ALPHA,
    h0: str = "",
    h1: str = "",
    extra: dict | None = None,
) -> dict:
    """Return a standardised result dict for any hypothesis test.

    Args:
        test_name: Human-readable name, e.g. 'Shapiro-Wilk'.
        statistic: Test statistic value.
        p_value: p-value from the test.
        alpha: Significance level (default 0.05).
        h0: Null hypothesis description.
        h1: Alternative hypothesis description.
        extra: Optional dict of additional fields (e.g. critical values).

    Returns:
        Dict with keys: test_name, statistic, p_value, alpha, reject_h0,
        conclusion, h0, h1, interpretation, and any extra keys.
    """
    reject = p_value < alpha
    conclusion = "Reject H0" if reject else "Fail to reject H0"
    interpretation = (
        f"{test_name}: statistic={statistic:.4f}, p={p_value:.4f}. "
        f"{conclusion} at α={alpha}. "
        + (f"{h1}." if reject else f"{h0}.")
    )
    result: dict = {
        "test_name": test_name,
        "statistic": statistic,
        "p_value": p_value,
        "alpha": alpha,
        "reject_h0": reject,
        "conclusion": conclusion,
        "h0": h0,
        "h1": h1,
        "interpretation": interpretation,
    }
    if extra:
        result.update(extra)
    return result


# ---------------------------------------------------------------------------
# Normality tests
# ---------------------------------------------------------------------------

def shapiro_wilk_test(series: pd.Series, alpha: float = ALPHA) -> dict:
    """Run Shapiro-Wilk normality test on a numeric series.

    Suitable for n < 50. H0: data is normally distributed.

    Args:
        series: Numeric series (NaNs dropped automatically).
        alpha: Significance level.

    Returns:
        Standardised result dict from format_result.
    """
    clean = series.dropna().values
    stat, p = shapiro(clean)
    return format_result(
        test_name="Shapiro-Wilk",
        statistic=float(stat),
        p_value=float(p),
        alpha=alpha,
        h0="Data is consistent with a normal distribution",
        h1="Data is NOT normally distributed",
    )


def dagostino_pearson_test(series: pd.Series, alpha: float = ALPHA) -> dict:
    """Run D'Agostino-Pearson omnibus normality test.

    Tests via combined skewness + kurtosis statistic (K²).
    H0: data is normally distributed.

    Args:
        series: Numeric series (NaNs dropped automatically).
        alpha: Significance level.

    Returns:
        Standardised result dict from format_result.
    """
    clean = series.dropna().values
    stat, p = normaltest(clean)
    return format_result(
        test_name="D'Agostino-Pearson",
        statistic=float(stat),
        p_value=float(p),
        alpha=alpha,
        h0="Data is consistent with a normal distribution",
        h1="Data is NOT normally distributed (excess skewness/kurtosis)",
    )


# ---------------------------------------------------------------------------
# Q-Q plot
# ---------------------------------------------------------------------------

def plot_qq(
    series: pd.Series,
    title: str = "Q-Q Plot",
    save_path: str | Path | None = None,
) -> Path | None:
    """Draw a Q-Q plot comparing series quantiles against theoretical normal.

    Points lying on the 45° diagonal indicate normality. Systematic
    deviations reveal skewness (tail curvature) or heavy tails (S-curve).

    Args:
        series: Numeric series to plot.
        title: Plot title.
        save_path: If provided, save figure to this path.

    Returns:
        Path where figure was saved, or None.
    """
    clean = series.dropna().values
    fig, ax = plt.subplots(figsize=(6, 5))
    (osm, osr), (slope, intercept, _) = stats.probplot(clean, dist="norm")
    ax.scatter(osm, osr, color="steelblue", alpha=0.8, s=50, label="Observed")
    fit_line = slope * np.array(osm) + intercept
    ax.plot(osm, fit_line, color="crimson", lw=1.5, label="Normal reference")
    ax.set_xlabel("Theoretical quantiles")
    ax.set_ylabel("Sample quantiles")
    ax.set_title(title)
    ax.legend()
    plt.tight_layout()
    out = None
    if save_path:
        out = Path(save_path)
        out.parent.mkdir(parents=True, exist_ok=True)
        fig.savefig(out, dpi=150)
    plt.close(fig)
    return out


# ---------------------------------------------------------------------------
# Stationarity tests
# ---------------------------------------------------------------------------

def adf_test(series: pd.Series, alpha: float = ALPHA) -> dict:
    """Run Augmented Dickey-Fuller unit-root test.

    H0: series has a unit root (is non-stationary).
    Rejecting H0 → series is stationary (suitable for direct modelling).

    Args:
        series: Time-indexed numeric series (NaNs dropped).
        alpha: Significance level.

    Returns:
        Standardised result dict including ADF critical values.
    """
    clean = series.dropna()
    result = adfuller(clean, autolag="AIC")
    stat, p, _, _, crit_vals, _ = result
    return format_result(
        test_name="ADF",
        statistic=float(stat),
        p_value=float(p),
        alpha=alpha,
        h0="Series has a unit root (non-stationary)",
        h1="Series is stationary (no unit root)",
        extra={"critical_values": crit_vals},
    )


def kpss_test(series: pd.Series, alpha: float = ALPHA) -> dict:
    """Run KPSS level-stationarity test.

    H0: series IS stationary (opposite of ADF).
    Rejecting H0 → evidence of non-stationarity.
    Running ADF + KPSS together avoids false conclusions.

    Args:
        series: Time-indexed numeric series (NaNs dropped).
        alpha: Significance level.

    Returns:
        Standardised result dict including KPSS critical values.
    """
    clean = series.dropna()
    stat, p, _, crit_vals = kpss(clean, regression="c", nlags="auto")
    # KPSS p is clipped at bounds by statsmodels; interpret carefully
    return format_result(
        test_name="KPSS",
        statistic=stat,
        p_value=p,
        alpha=alpha,
        h0="Series is stationary",
        h1="Series is non-stationary (unit root / trend present)",
        extra={"critical_values": crit_vals},
    )


# ---------------------------------------------------------------------------
# ACF / PACF plot
# ---------------------------------------------------------------------------

def plot_acf_pacf(
    series: pd.Series,
    lags: int = 10,
    title_prefix: str = "",
    save_path: str | Path | None = None,
) -> Path | None:
    """Plot ACF and PACF side-by-side for a time series.

    Significant ACF spikes indicate temporal dependence.
    PACF isolates direct lag effects, removing intermediate propagation.

    Args:
        series: Numeric series (NaNs dropped).
        lags: Number of lags to display (capped at n//2 - 1 internally).
        title_prefix: String prepended to subplot titles.
        save_path: If provided, save figure to this path.

    Returns:
        Path where figure was saved, or None.
    """
    clean = series.dropna()
    max_lags = min(lags, len(clean) // 2 - 1)
    fig, axes = plt.subplots(1, 2, figsize=(12, 4))
    tsaplots.plot_acf(clean, lags=max_lags, ax=axes[0], title=f"{title_prefix} ACF")
    tsaplots.plot_pacf(clean, lags=max_lags, ax=axes[1], title=f"{title_prefix} PACF",
                       method="ywm")
    plt.tight_layout()
    out = None
    if save_path:
        out = Path(save_path)
        out.parent.mkdir(parents=True, exist_ok=True)
        fig.savefig(out, dpi=150)
    plt.close(fig)
    return out


# ---------------------------------------------------------------------------
# Ljung-Box test
# ---------------------------------------------------------------------------

def ljung_box_test(
    series: pd.Series,
    lags: int | list[int] | None = None,
    alpha: float = ALPHA,
) -> pd.DataFrame:
    """Run Ljung-Box portmanteau test for autocorrelation.

    H0: residuals/series exhibits no autocorrelation up to lag k.
    Rejecting H0 → significant autocorrelation present.

    Args:
        series: Numeric series (NaNs dropped).
        lags: Lag(s) to test. Defaults to [1, 2, 4] for short series.
        alpha: Significance level for 'reject' column.

    Returns:
        DataFrame with columns: lag, lb_stat, lb_pvalue, reject_h0.
    """
    clean = series.dropna()
    if lags is None:
        # For a short series (56 weeks), keep lags small to maintain test validity
        lags = [1, 2, 4]
    lb = acorr_ljungbox(clean, lags=lags, return_df=True)
    lb = lb.reset_index().rename(columns={"index": "lag"})
    lb["reject_h0"] = lb["lb_pvalue"] < alpha
    return lb


# ---------------------------------------------------------------------------
# Convenience: run all normality tests together
# ---------------------------------------------------------------------------

def run_normality_suite(series: pd.Series, alpha: float = ALPHA) -> dict:
    """Run Shapiro-Wilk and D'Agostino-Pearson and return both results.

    Args:
        series: Numeric series to test.
        alpha: Significance level.

    Returns:
        Dict with keys 'shapiro' and 'dagostino', each a format_result dict.
    """
    return {
        "shapiro": shapiro_wilk_test(series, alpha=alpha),
        "dagostino": dagostino_pearson_test(series, alpha=alpha),
    }


# ---------------------------------------------------------------------------
# Convenience: run ADF + KPSS together
# ---------------------------------------------------------------------------

def run_stationarity_suite(series: pd.Series, alpha: float = ALPHA) -> dict:
    """Run ADF and KPSS and synthesise an overall stationarity verdict.

    Interpretation matrix:
      ADF reject + KPSS fail-to-reject → stationary
      ADF fail   + KPSS reject         → non-stationary
      Both reject                       → trend-stationary
      Both fail                         → inconclusive

    Args:
        series: Time-indexed numeric series.
        alpha: Significance level.

    Returns:
        Dict with 'adf', 'kpss', and 'verdict' keys.
    """
    adf_res = adf_test(series, alpha=alpha)
    kpss_res = kpss_test(series, alpha=alpha)

    adf_reject = adf_res["reject_h0"]
    kpss_reject = kpss_res["reject_h0"]

    if adf_reject and not kpss_reject:
        verdict = "stationary"
    elif not adf_reject and kpss_reject:
        verdict = "non-stationary"
    elif adf_reject and kpss_reject:
        verdict = "trend-stationary"
    else:
        verdict = "inconclusive"

    return {"adf": adf_res, "kpss": kpss_res, "verdict": verdict}
