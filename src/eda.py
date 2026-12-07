# Phase 4 — Exploratory Data Analysis
from __future__ import annotations

import os
from typing import Optional

import matplotlib.pyplot as plt
import matplotlib.dates as mdates
import numpy as np
import pandas as pd
import seaborn as sns
from scipy import stats
from statsmodels.tsa.seasonal import seasonal_decompose

from src.data_loader import CITY_COLUMNS, DATE_COL

# ---------------------------------------------------------------------------
# Constants
# ---------------------------------------------------------------------------
_BASE_COLS = ["sl_no", "description", DATE_COL, "national_avg",
              "weekly_pct_change", "yearly_pct_change"]

# Commodities highlighted throughout EDA (economically representative)
HIGHLIGHT_SL = [1, 16, 22, 23, 41, 48]   # Wheat Flour, Banana, Onion, Tomato, Electricity, Diesel

_STYLE = dict(style="whitegrid", palette="muted", font_scale=1.1)
sns.set_theme(**_STYLE)
plt.rcParams.update({"figure.dpi": 110})


def _savefig(fig: plt.Figure, save_path: Optional[str]) -> None:
    """Save figure if save_path is given; always call plt.show()."""
    if save_path:
        os.makedirs(os.path.dirname(save_path), exist_ok=True)
        fig.savefig(save_path, bbox_inches="tight")
        print(f"Saved -> {save_path}")
    plt.show()
    plt.close(fig)


def _base_df(df: pd.DataFrame) -> pd.DataFrame:
    """Return only the base commodity columns (drop outlier flag columns if present)."""
    keep = [c for c in df.columns if c in _BASE_COLS or c in CITY_COLUMNS]
    return df[keep].copy()


# ---------------------------------------------------------------------------
# 1. Descriptive statistics
# ---------------------------------------------------------------------------

def descriptive_stats(df: pd.DataFrame) -> pd.DataFrame:
    """Per-commodity extended descriptive statistics for national_avg.

    Returns DataFrame with columns: sl_no, description, mean, median,
    std, cv, min, max, skew, kurtosis — one row per commodity.

    Args:
        df: Cleaned / treated master DataFrame.

    Returns:
        Per-commodity stats DataFrame, sorted by cv descending.
    """
    df = _base_df(df)
    rows = []
    for sl_no, grp in df.groupby("sl_no"):
        s = grp["national_avg"]
        mean = s.mean()
        rows.append({
            "sl_no":       int(sl_no),
            "description": grp["description"].iloc[0],
            "mean":        round(mean, 2),
            "median":      round(s.median(), 2),
            "std":         round(s.std(ddof=1), 2),
            "cv":          round(s.std(ddof=1) / mean * 100, 2) if mean != 0 else np.nan,
            "min":         round(s.min(), 2),
            "max":         round(s.max(), 2),
            "skew":        round(float(s.skew()), 3),
            "kurtosis":    round(float(s.kurtosis()), 3),
        })
    return pd.DataFrame(rows).sort_values("cv", ascending=False).reset_index(drop=True)


# ---------------------------------------------------------------------------
# 2. Time series plot — national_avg for selected commodities
# ---------------------------------------------------------------------------

def plot_time_series(
    df: pd.DataFrame,
    sl_nos: Optional[list[int]] = None,
    save_path: Optional[str] = None,
) -> plt.Figure:
    """Line chart of national_avg over time for selected commodities.

    Args:
        df: Cleaned / treated master DataFrame.
        sl_nos: List of sl_no values to plot (default HIGHLIGHT_SL).
        save_path: Full path to save PNG.

    Returns:
        Matplotlib Figure.
    """
    df = _base_df(df)
    if sl_nos is None:
        sl_nos = HIGHLIGHT_SL

    fig, ax = plt.subplots(figsize=(14, 5))
    palette = sns.color_palette("tab10", len(sl_nos))

    for sl, color in zip(sl_nos, palette):
        sub = df[df["sl_no"] == sl].sort_values(DATE_COL)
        if sub.empty:
            continue
        label = sub["description"].iloc[0][:30]
        ax.plot(sub[DATE_COL], sub["national_avg"],
                "o-", color=color, linewidth=1.8, markersize=4, label=label)

    ax.xaxis.set_major_formatter(mdates.DateFormatter("%d-%b\n%Y"))
    ax.xaxis.set_major_locator(mdates.MonthLocator())
    ax.set_xlabel("Week ending")
    ax.set_ylabel("Price (PKR)")
    ax.set_title("National Average Price Over Time — Selected Commodities",
                 fontweight="bold")
    ax.legend(loc="upper left", fontsize=8, ncol=2)
    ax.yaxis.grid(True, linestyle="--", alpha=0.5)
    plt.tight_layout()
    _savefig(fig, save_path)
    return fig


# ---------------------------------------------------------------------------
# 3. Multi-commodity volatility overlay — top N by CV
# ---------------------------------------------------------------------------

def plot_volatility_overlay(
    df: pd.DataFrame,
    top_n: int = 5,
    save_path: Optional[str] = None,
) -> plt.Figure:
    """Overlay national_avg time series for the top-N most volatile commodities.

    Volatility measured by coefficient of variation (CV = std/mean × 100).

    Args:
        df: Cleaned / treated master DataFrame.
        top_n: Number of commodities to overlay.
        save_path: Full path to save PNG.

    Returns:
        Matplotlib Figure.
    """
    stats_df = descriptive_stats(df)
    top = stats_df.head(top_n)["sl_no"].tolist()
    return plot_time_series(df, sl_nos=top, save_path=save_path)


# ---------------------------------------------------------------------------
# 4. City heatmap — average price per commodity per city
# ---------------------------------------------------------------------------

def plot_city_heatmap(
    df: pd.DataFrame,
    top_n_commodities: int = 20,
    save_path: Optional[str] = None,
) -> plt.Figure:
    """Heatmap of mean price across cities for the top-N commodities by national_avg.

    Args:
        df: Cleaned / treated master DataFrame.
        top_n_commodities: Number of commodities to show (sorted by mean national_avg desc).
        save_path: Full path to save PNG.

    Returns:
        Matplotlib Figure.
    """
    df = _base_df(df)

    # Pick top-N commodities by mean national_avg
    means = df.groupby("sl_no")["national_avg"].mean()
    top_sl = means.nlargest(top_n_commodities).index.tolist()
    sub = df[df["sl_no"].isin(top_sl)].copy()

    # Build commodity × city mean-price matrix
    city_cols = [c for c in CITY_COLUMNS if c in df.columns]
    labels = sub.groupby("sl_no")["description"].first().str[:25]

    rows = {}
    for sl_no, grp in sub.groupby("sl_no"):
        rows[labels[sl_no]] = {col: grp[col].mean() for col in city_cols}

    heat_df = pd.DataFrame(rows).T   # shape: n_commodities × n_cities
    heat_df.columns = [c.replace("_avg", "") for c in heat_df.columns]

    fig, ax = plt.subplots(figsize=(18, max(7, top_n_commodities * 0.45)))
    sns.heatmap(heat_df, annot=True, fmt=".0f", cmap="YlOrRd", linewidths=0.3,
                linecolor="white", ax=ax, cbar_kws={"label": "Mean Price (PKR)"},
                annot_kws={"size": 7})
    ax.set_title(
        f"Mean City-Level Price — Top {top_n_commodities} Commodities by National Average",
        fontweight="bold", fontsize=12)
    ax.set_xlabel("City")
    ax.set_ylabel("Commodity")
    ax.tick_params(axis="x", rotation=45, labelsize=8)
    ax.tick_params(axis="y", labelsize=8)
    plt.tight_layout()
    _savefig(fig, save_path)
    return fig


# ---------------------------------------------------------------------------
# 5. Correlation matrix — between city columns
# ---------------------------------------------------------------------------

def plot_correlation_matrix(
    df: pd.DataFrame,
    save_path: Optional[str] = None,
) -> plt.Figure:
    """Pearson correlation matrix of national_avg across all cities.

    Correlations are computed at the row level (each row is a commodity-week),
    so a high correlation between two cities means they tend to report similar
    price levels for the same commodity in the same week.

    Args:
        df: Cleaned / treated master DataFrame.
        save_path: Full path to save PNG.

    Returns:
        Matplotlib Figure.
    """
    df = _base_df(df)
    city_cols = [c for c in CITY_COLUMNS if c in df.columns]
    corr = df[city_cols].corr()
    labels = [c.replace("_avg", "") for c in city_cols]

    mask = np.triu(np.ones_like(corr, dtype=bool), k=1)  # upper triangle
    fig, ax = plt.subplots(figsize=(14, 12))
    sns.heatmap(
        corr, mask=mask, annot=True, fmt=".2f", cmap="coolwarm",
        vmin=-1, vmax=1, center=0, square=True, linewidths=0.4,
        linecolor="white", xticklabels=labels, yticklabels=labels,
        ax=ax, cbar_kws={"label": "Pearson r", "shrink": 0.8},
        annot_kws={"size": 7}
    )
    ax.set_title("City Price Correlation Matrix (Pearson r, lower triangle)",
                 fontweight="bold", fontsize=12)
    ax.tick_params(axis="x", rotation=45, labelsize=8)
    ax.tick_params(axis="y", rotation=0, labelsize=8)
    plt.tight_layout()
    _savefig(fig, save_path)
    return fig


# ---------------------------------------------------------------------------
# 6. Distribution histograms — national_avg and weekly_pct_change
# ---------------------------------------------------------------------------

def plot_distributions(
    df: pd.DataFrame,
    save_path: Optional[str] = None,
) -> plt.Figure:
    """Histogram + KDE for national_avg and weekly_pct_change.

    Overlays a normal distribution curve for visual normality check.

    Args:
        df: Cleaned / treated master DataFrame.
        save_path: Full path to save PNG.

    Returns:
        Matplotlib Figure.
    """
    df = _base_df(df)
    fig, axes = plt.subplots(1, 2, figsize=(15, 5))

    for ax, col, xlabel, title in [
        (axes[0], "national_avg",       "Price (PKR)",
         "Distribution of national_avg\n(all 816 commodity-week observations)"),
        (axes[1], "weekly_pct_change",  "Weekly % Change",
         "Distribution of weekly_pct_change\n(week-on-week price movement)"),
    ]:
        data = df[col].dropna()
        ax.hist(data, bins=40, density=True, color="steelblue", edgecolor="white",
                alpha=0.7, label="Empirical")

        # KDE
        kde_x = np.linspace(data.min(), data.max(), 300)
        kde = stats.gaussian_kde(data)
        ax.plot(kde_x, kde(kde_x), color="navy", linewidth=2, label="KDE")

        # Normal overlay
        mu, sigma = data.mean(), data.std()
        ax.plot(kde_x, stats.norm.pdf(kde_x, mu, sigma),
                color="tomato", linewidth=1.8, linestyle="--", label=f"Normal(μ={mu:.1f}, σ={sigma:.1f})")

        ax.axvline(mu,     color="tomato",    linestyle="-",  linewidth=1.2, label=f"Mean {mu:.1f}")
        ax.axvline(data.median(), color="gold", linestyle="-.", linewidth=1.2,
                   label=f"Median {data.median():.1f}")

        skew_val  = float(data.skew())
        kurt_val  = float(data.kurtosis())
        ax.set_title(title, fontweight="bold")
        ax.set_xlabel(xlabel)
        ax.set_ylabel("Density")
        ax.legend(fontsize=8)
        ax.text(0.97, 0.95, f"skew={skew_val:.2f}\nkurt={kurt_val:.2f}",
                transform=ax.transAxes, va="top", ha="right", fontsize=9,
                bbox=dict(boxstyle="round,pad=0.3", facecolor="white", alpha=0.8))

    plt.tight_layout()
    _savefig(fig, save_path)
    return fig


# ---------------------------------------------------------------------------
# 7. Rolling statistics — rolling mean and std
# ---------------------------------------------------------------------------

def plot_rolling_statistics(
    df: pd.DataFrame,
    sl_nos: Optional[list[int]] = None,
    window: int = 4,
    save_path: Optional[str] = None,
) -> plt.Figure:
    """Rolling mean and rolling std (window weeks) for selected commodities.

    Args:
        df: Cleaned / treated master DataFrame.
        sl_nos: Commodity sl_no list (default: first 4 of HIGHLIGHT_SL).
        window: Rolling window in publication-order weeks (default 4).
        save_path: Full path to save PNG.

    Returns:
        Matplotlib Figure.
    """
    df = _base_df(df)
    if sl_nos is None:
        sl_nos = HIGHLIGHT_SL[:4]

    fig, axes = plt.subplots(len(sl_nos), 2, figsize=(16, 3.5 * len(sl_nos)), sharex=False)
    if len(sl_nos) == 1:
        axes = [axes]

    for i, sl in enumerate(sl_nos):
        sub = df[df["sl_no"] == sl].sort_values(DATE_COL).copy()
        s = sub["national_avg"]
        dates = sub[DATE_COL]
        label = sub["description"].iloc[0][:28]

        rmean = s.rolling(window, min_periods=1).mean()
        rstd  = s.rolling(window, min_periods=1).std()

        # Rolling mean
        axes[i][0].plot(dates, s,     "o-", color="steelblue", linewidth=1.5,
                        markersize=4, label="Actual", zorder=3)
        axes[i][0].plot(dates, rmean, "-",  color="tomato",    linewidth=2.2,
                        label=f"Rolling mean (w={window})")
        axes[i][0].fill_between(dates, rmean - rstd, rmean + rstd,
                                alpha=0.18, color="tomato", label="±1 rolling std")
        axes[i][0].set_title(f"{label} — Rolling Mean", fontsize=9, fontweight="bold")
        axes[i][0].set_ylabel("PKR")
        axes[i][0].legend(fontsize=7)
        axes[i][0].xaxis.set_major_formatter(mdates.DateFormatter("%b\n%Y"))
        axes[i][0].yaxis.grid(True, linestyle="--", alpha=0.4)

        # Rolling std
        axes[i][1].plot(dates, rstd, "s-", color="purple", linewidth=1.8,
                        markersize=4, label=f"Rolling std (w={window})")
        axes[i][1].set_title(f"{label} — Rolling Std (Volatility)", fontsize=9, fontweight="bold")
        axes[i][1].set_ylabel("PKR std")
        axes[i][1].legend(fontsize=7)
        axes[i][1].xaxis.set_major_formatter(mdates.DateFormatter("%b\n%Y"))
        axes[i][1].yaxis.grid(True, linestyle="--", alpha=0.4)

    fig.suptitle(f"Rolling Statistics (window = {window} weeks) — Selected Commodities",
                 fontweight="bold", fontsize=12)
    plt.tight_layout()
    _savefig(fig, save_path)
    return fig


# ---------------------------------------------------------------------------
# 8. Seasonal decomposition
# ---------------------------------------------------------------------------

def plot_seasonal_decomposition(
    df: pd.DataFrame,
    sl_nos: Optional[list[int]] = None,
    period: int = 4,
    save_path: Optional[str] = None,
) -> plt.Figure:
    """Additive seasonal decomposition (trend + seasonal + residual) per commodity.

    Uses statsmodels seasonal_decompose with period=4 (monthly proxy).
    Requires at least 2 × period observations; with 56 weeks and period=4 this holds.

    Args:
        df: Cleaned / treated master DataFrame.
        sl_nos: Commodity sl_no list to decompose (default [1, 22]).
        period: Seasonal period in publication-order weeks (default 4).
        save_path: Full path to save PNG.

    Returns:
        Matplotlib Figure.
    """
    df = _base_df(df)
    if sl_nos is None:
        sl_nos = [22, 1]   # Onion (most volatile), Wheat Flour (structural break)

    n_rows = len(sl_nos) * 4   # 4 components per commodity
    fig, axes = plt.subplots(n_rows, 1, figsize=(14, 3.2 * len(sl_nos) * 4 / 4))

    if n_rows == 4:
        axes = list(axes)

    row = 0
    palette = sns.color_palette("Set2", len(sl_nos))
    for sl, color in zip(sl_nos, palette):
        sub = df[df["sl_no"] == sl].sort_values(DATE_COL)
        s = pd.Series(sub["national_avg"].values,
                      index=pd.RangeIndex(len(sub)),
                      name=sub["description"].iloc[0])
        label = sub["description"].iloc[0][:28]

        try:
            result = seasonal_decompose(s, model="additive", period=period, extrapolate_trend="freq")
        except Exception:
            for j in range(4):
                axes[row + j].set_visible(False)
            row += 4
            continue

        components = [
            ("Observed",  result.observed,  color),
            ("Trend",     result.trend,     "steelblue"),
            ("Seasonal",  result.seasonal,  "darkorange"),
            ("Residual",  result.resid,     "grey"),
        ]
        for comp_name, comp_series, comp_color in components:
            ax = axes[row]
            ax.plot(sub[DATE_COL].values, comp_series.values,
                    "-o", color=comp_color, linewidth=1.6, markersize=3)
            ax.set_ylabel(comp_name, fontsize=8)
            ax.yaxis.grid(True, linestyle="--", alpha=0.4)
            ax.xaxis.set_major_formatter(mdates.DateFormatter("%b\n%Y"))
            if row == 0 or (row % 4 == 0):
                ax.set_title(f"Seasonal Decomposition — {label} (period={period})",
                             fontsize=10, fontweight="bold")
            row += 1

    fig.suptitle("Additive Seasonal Decomposition (period = 4 publication weeks)",
                 fontweight="bold", fontsize=12, y=1.002)
    plt.tight_layout()
    _savefig(fig, save_path)
    return fig


# ---------------------------------------------------------------------------
# 9. Year-over-year changes distribution
# ---------------------------------------------------------------------------

def plot_yoy_changes(
    df: pd.DataFrame,
    save_path: Optional[str] = None,
) -> plt.Figure:
    """Histogram + boxplot of yearly_pct_change across all observations.

    Args:
        df: Cleaned / treated master DataFrame.
        save_path: Full path to save PNG.

    Returns:
        Matplotlib Figure.
    """
    df = _base_df(df)
    data = df["yearly_pct_change"].dropna()

    fig, axes = plt.subplots(1, 2, figsize=(15, 5))

    # Histogram + KDE
    ax = axes[0]
    ax.hist(data, bins=35, density=True, color="steelblue", edgecolor="white",
            alpha=0.75, label="Empirical")
    kde_x = np.linspace(data.min(), data.max(), 300)
    kde = stats.gaussian_kde(data)
    ax.plot(kde_x, kde(kde_x), color="navy", linewidth=2, label="KDE")
    ax.axvline(0,             color="black", linewidth=1.2, linestyle="--", label="0 % (no change)")
    ax.axvline(data.mean(),   color="tomato", linewidth=1.4, linestyle="-",
               label=f"Mean {data.mean():.1f} %")
    ax.axvline(data.median(), color="gold",   linewidth=1.4, linestyle="-.",
               label=f"Median {data.median():.1f} %")
    ax.set_title("Distribution of Year-over-Year % Change\n(all commodity-week observations)",
                 fontweight="bold")
    ax.set_xlabel("Yearly % Change")
    ax.set_ylabel("Density")
    ax.legend(fontsize=8)
    skew_val = float(data.skew())
    ax.text(0.97, 0.95, f"skew={skew_val:.2f}", transform=ax.transAxes,
            va="top", ha="right", fontsize=9,
            bbox=dict(boxstyle="round,pad=0.3", facecolor="white", alpha=0.8))

    # Boxplot per commodity for top-20 by mean |yoy|
    ax2 = axes[1]
    top_sl = (df.groupby("sl_no")["yearly_pct_change"].apply(lambda s: s.abs().mean())
               .nlargest(15).index.tolist())
    sub = df[df["sl_no"].isin(top_sl)]
    order = (sub.groupby("sl_no")["yearly_pct_change"].median()
               .sort_values(ascending=False).index.tolist())
    labels = {sl: sub[sub["sl_no"]==sl]["description"].iloc[0][:20] for sl in order}

    plot_data = [sub[sub["sl_no"]==sl]["yearly_pct_change"].dropna().values for sl in order]
    ax2.boxplot(plot_data, vert=False, patch_artist=True,
                     medianprops={"color": "firebrick", "linewidth": 2},
                     boxprops={"facecolor": "steelblue", "alpha": 0.6})
    ax2.set_yticks(range(1, len(order)+1))
    ax2.set_yticklabels([labels[sl] for sl in order], fontsize=8)
    ax2.axvline(0, color="black", linewidth=1.2, linestyle="--")
    ax2.set_xlabel("Yearly % Change")
    ax2.set_title("Year-over-Year % Change — Top 15 Commodities\n(sorted by median YoY)",
                  fontweight="bold")
    ax2.xaxis.grid(True, linestyle="--", alpha=0.5)

    plt.tight_layout()
    _savefig(fig, save_path)
    return fig


# ---------------------------------------------------------------------------
# 10. Volatility ranking — CV per commodity
# ---------------------------------------------------------------------------

def compute_volatility_ranking(df: pd.DataFrame) -> pd.DataFrame:
    """Rank all commodities by coefficient of variation (CV = std/mean × 100).

    Args:
        df: Cleaned / treated master DataFrame.

    Returns:
        DataFrame with columns sl_no, description, mean, std, cv — sorted by cv desc.
    """
    return (descriptive_stats(df)[["sl_no", "description", "mean", "std", "cv"]]
            .sort_values("cv", ascending=False)
            .reset_index(drop=True))


def plot_volatility_ranking(
    df: pd.DataFrame,
    top_n: int = 20,
    save_path: Optional[str] = None,
) -> plt.Figure:
    """Horizontal bar chart of CV for top-N most and least volatile commodities.

    Args:
        df: Cleaned / treated master DataFrame.
        top_n: Number of commodities to show at each end.
        save_path: Full path to save PNG.

    Returns:
        Matplotlib Figure.
    """
    ranking = compute_volatility_ranking(df)
    top     = ranking.head(top_n).copy()
    bottom  = ranking.tail(top_n).copy()

    fig, axes = plt.subplots(1, 2, figsize=(16, max(6, top_n * 0.45)))

    for ax, sub, title, color in [
        (axes[0], top,    f"Top {top_n} Most Volatile (highest CV)",   "tomato"),
        (axes[1], bottom, f"Top {top_n} Least Volatile (lowest CV)",    "steelblue"),
    ]:
        sub = sub.sort_values("cv")
        bars = ax.barh(sub["description"].str[:28], sub["cv"],
                       color=color, edgecolor="white", alpha=0.82)
        for bar, cv in zip(bars, sub["cv"]):
            ax.text(bar.get_width() + 0.3, bar.get_y() + bar.get_height()/2,
                    f"{cv:.1f}%", va="center", fontsize=7)
        ax.set_xlabel("Coefficient of Variation (%)")
        ax.set_title(title, fontweight="bold", fontsize=10)
        ax.xaxis.grid(True, linestyle="--", alpha=0.4)

    fig.suptitle("Commodity Price Volatility Ranking — CV = std / mean × 100",
                 fontweight="bold", fontsize=12)
    plt.tight_layout()
    _savefig(fig, save_path)
    return fig
