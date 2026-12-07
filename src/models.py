# Phase 8 — Model training, tuning, evaluation, and persistence
from __future__ import annotations

from pathlib import Path
from typing import Any

import joblib
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestRegressor
from sklearn.linear_model import Lasso, Ridge
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.model_selection import GridSearchCV, TimeSeriesSplit
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.svm import SVR
from xgboost import XGBRegressor

RANDOM_STATE = 42
N_CV_SPLITS = 5
OUTPUTS_MODELS = Path("outputs/models")

# SARIMAX auto_arima search bounds (conservative for n≤400 panels)
SARIMAX_MAX_P = 3
SARIMAX_MAX_Q = 3

# Prophet trend flexibility — small value → less aggressive changepoints
PROPHET_CHANGEPOINT_PRIOR = 0.05

# ---------------------------------------------------------------------------
# Evaluation
# ---------------------------------------------------------------------------

def evaluate(y_true: np.ndarray, y_pred: np.ndarray) -> dict[str, float]:
    """Compute MAE, RMSE, MAPE, and R² for a set of predictions.

    MAPE excludes rows where y_true == 0 to avoid division by zero.
    """
    y_true = np.asarray(y_true, dtype=float)
    y_pred = np.asarray(y_pred, dtype=float)

    mae = mean_absolute_error(y_true, y_pred)
    rmse = float(np.sqrt(mean_squared_error(y_true, y_pred)))
    r2 = r2_score(y_true, y_pred)

    mask = y_true != 0
    if mask.sum() == 0:
        mape = float("nan")
    else:
        mape = float(np.mean(np.abs((y_true[mask] - y_pred[mask]) / y_true[mask])) * 100)

    return {"MAE": mae, "RMSE": rmse, "MAPE": mape, "R2": r2}


# ---------------------------------------------------------------------------
# Time-series cross-validation helper
# ---------------------------------------------------------------------------

def time_series_cv(
    model: Any,
    X: pd.DataFrame | np.ndarray,
    y: pd.Series | np.ndarray,
    n_splits: int = N_CV_SPLITS,
) -> list[dict[str, float]]:
    """Expanding-window time-series cross-validation.

    Returns a list of metric dicts (one per fold), in chronological order.
    The TimeSeriesSplit guarantees: max(train_index) < min(test_index) for
    every fold — no future leakage.
    """
    tscv = TimeSeriesSplit(n_splits=n_splits)
    X_arr = np.asarray(X)
    y_arr = np.asarray(y)

    fold_metrics: list[dict[str, float]] = []
    for train_idx, test_idx in tscv.split(X_arr):
        m = _clone_estimator(model)
        m.fit(X_arr[train_idx], y_arr[train_idx])
        preds = m.predict(X_arr[test_idx])
        fold_metrics.append(evaluate(y_arr[test_idx], preds))

    return fold_metrics


def _clone_estimator(model: Any) -> Any:
    """Return an unfitted copy of a sklearn-compatible estimator."""
    from sklearn.base import clone
    return clone(model)


# ---------------------------------------------------------------------------
# Hyperparameter grids (small — a short weekly panel means large grids overfit CV folds)
# ---------------------------------------------------------------------------

def _ridge_pipeline() -> Pipeline:
    return Pipeline([("scaler", StandardScaler()), ("ridge", Ridge())])


def _lasso_pipeline() -> Pipeline:
    return Pipeline([("scaler", StandardScaler()), ("lasso", Lasso(max_iter=10_000))])


def _svr_pipeline() -> Pipeline:
    return Pipeline([("scaler", StandardScaler()), ("svr", SVR(kernel="rbf"))])


# Ridge: extended to stronger alphas — original grid picked α=0.01 (near-zero
# regularization), producing a 2.12× train/test MAE gap.
RIDGE_GRID = {"ridge__alpha": [1.0, 10.0, 100.0, 500.0, 1000.0]}

RF_GRID = {
    "max_depth": [2, 3, 4],
    "n_estimators": [200, 300],
    "min_samples_leaf": [2, 4],
}

# XGBoost: original grid selected max_depth=3, lr=0.2, λ=1, γ=0 →
# train MAE=0.85 vs test MAE=29.20 (ratio 34×, R²_train=1.000) — severe overfit.
# Fix: cap depth at 2, slow lr, force strong L2 (λ), minimum-gain pruning (γ),
# high min_child_weight, and stochastic subsampling to break memorisation.
XGB_GRID = {
    "max_depth": [2, 3],
    "learning_rate": [0.01, 0.05],
    "reg_lambda": [10, 50, 100],
    "gamma": [3, 5],
    "min_child_weight": [5, 10],
    "subsample": [0.7],
    "colsample_bytree": [0.7],
}

# Lasso: replaces SVR which underfitted training (train MAE=126) and had a
# 2.18× generalization gap. Lasso's L1 penalty induces sparsity, eliminating
# redundant lag/rolling features automatically — appropriate for n≪p settings.
LASSO_GRID = {"lasso__alpha": [0.1, 1.0, 10.0, 100.0, 500.0]}

SVR_GRID = {
    "svr__C": [0.1, 1.0, 10.0, 100.0],
    "svr__epsilon": [0.01, 0.1, 0.5, 1.0],
}


def tune_hyperparameters(
    base_estimator: Any,
    param_grid: dict,
    X_train: pd.DataFrame | np.ndarray,
    y_train: pd.Series | np.ndarray,
    n_splits: int = N_CV_SPLITS,
) -> tuple[Any, dict]:
    """GridSearchCV with TimeSeriesSplit; returns (best_estimator, best_params)."""
    tscv = TimeSeriesSplit(n_splits=n_splits)
    gs = GridSearchCV(
        base_estimator,
        param_grid,
        cv=tscv,
        scoring="neg_mean_absolute_error",
        refit=True,
        n_jobs=-1,
    )
    gs.fit(np.asarray(X_train), np.asarray(y_train))
    return gs.best_estimator_, gs.best_params_


# ---------------------------------------------------------------------------
# Model trainers
# ---------------------------------------------------------------------------

def train_ridge(
    X_train: pd.DataFrame | np.ndarray,
    y_train: pd.Series | np.ndarray,
) -> tuple[Any, dict]:
    """Train Ridge + StandardScaler pipeline with CV alpha selection.

    Alpha grid starts at 1.0 (not 0.01) — the original grid's near-zero alpha
    produced a 2.12× train/test MAE gap indicating insufficient regularization.
    Returns (fitted_pipeline, best_params).
    """
    pipe = _ridge_pipeline()
    best_model, best_params = tune_hyperparameters(pipe, RIDGE_GRID, X_train, y_train)
    return best_model, best_params


def train_lasso(
    X_train: pd.DataFrame | np.ndarray,
    y_train: pd.Series | np.ndarray,
) -> tuple[Any, dict]:
    """Train Lasso + StandardScaler pipeline with CV alpha selection.

    Lasso replaces SVR, which exhibited train MAE=126 (underfitting) and a
    2.18× train/test generalization gap. Lasso's L1 penalty induces coefficient
    sparsity, performing implicit feature selection — useful when lag and rolling
    features are correlated and only a subset drive the target.

    Mathematical objective:
        β̂ = argmin_β  ‖y − Xβ‖₂² + α‖β‖₁

    Returns (fitted_pipeline, best_params).
    """
    pipe = _lasso_pipeline()
    best_model, best_params = tune_hyperparameters(pipe, LASSO_GRID, X_train, y_train)
    return best_model, best_params


def train_random_forest(
    X_train: pd.DataFrame | np.ndarray,
    y_train: pd.Series | np.ndarray,
) -> tuple[Any, dict]:
    """Train RandomForestRegressor with GridSearchCV tuning (no scaling needed).

    Returns (fitted_model, best_params).
    """
    base = RandomForestRegressor(random_state=RANDOM_STATE)
    best_model, best_params = tune_hyperparameters(base, RF_GRID, X_train, y_train)
    return best_model, best_params


def train_xgboost(
    X_train: pd.DataFrame | np.ndarray,
    y_train: pd.Series | np.ndarray,
) -> tuple[Any, dict]:
    """Train XGBRegressor with heavily regularized GridSearchCV tuning.

    Original grid selected max_depth=3, lr=0.2, λ=1, γ=0 → train R²=1.000,
    train/test MAE ratio=34×: the model memorised the 357-row training set.
    Remediation: cap depth at 2–3, slow the learning rate, enforce strong L2
    leaf-weight penalty (λ∈{10,50,100}), minimum-gain pruning (γ∈{3,5}),
    high minimum child weight (min_child_weight∈{5,10}), and stochastic row/
    column subsampling (subsample=colsample_bytree=0.7) to break memorisation.
    Returns (fitted_model, best_params).
    """
    base = XGBRegressor(
        random_state=RANDOM_STATE,
        n_estimators=200,
        verbosity=0,
        eval_metric="mae",
    )
    best_model, best_params = tune_hyperparameters(base, XGB_GRID, X_train, y_train)
    return best_model, best_params


def train_svr(
    X_train: pd.DataFrame | np.ndarray,
    y_train: pd.Series | np.ndarray,
) -> tuple[Any, dict]:
    """Train SVR (RBF kernel) + StandardScaler pipeline with GridSearchCV tuning.

    Returns (fitted_pipeline, best_params).
    """
    pipe = _svr_pipeline()
    best_model, best_params = tune_hyperparameters(pipe, SVR_GRID, X_train, y_train)
    return best_model, best_params


# ---------------------------------------------------------------------------
# Prediction & comparison
# ---------------------------------------------------------------------------

def predict(model: Any, X: pd.DataFrame | np.ndarray) -> np.ndarray:
    """Generate predictions from a fitted sklearn-compatible model."""
    return model.predict(np.asarray(X))


def evaluate_train_test_gap(
    models: dict[str, Any],
    X_train: pd.DataFrame | np.ndarray,
    y_train: np.ndarray,
    X_test: pd.DataFrame | np.ndarray,
    y_test: np.ndarray,
) -> pd.DataFrame:
    """Compute train and test MAE/R² for each model; flag overfit/underfit.

    Ratio = test_MAE / train_MAE.
    - Ratio > 2.0  → overfitting (model memorised training set)
    - train_MAE high AND ratio > 1.5 → underfitting
    Returns a DataFrame with columns:
        TrainMAE, TestMAE, Ratio, TrainR2, TestR2, Verdict
    """
    rows = []
    for name, model in models.items():
        tr = evaluate(np.asarray(y_train), predict(model, X_train))
        te = evaluate(np.asarray(y_test),  predict(model, X_test))
        ratio = te["MAE"] / tr["MAE"] if tr["MAE"] > 0 else float("inf")
        if ratio > 3.0:
            verdict = "OVERFIT (severe)"
        elif ratio > 2.0:
            verdict = "OVERFIT (mild)"
        elif tr["MAE"] > 50 and ratio > 1.5:
            verdict = "UNDERFIT"
        else:
            verdict = "OK"
        rows.append({
            "Model": name,
            "TrainMAE": round(tr["MAE"], 3),
            "TestMAE":  round(te["MAE"], 3),
            "Ratio":    round(ratio, 2),
            "TrainR2":  round(tr["R2"], 4),
            "TestR2":   round(te["R2"], 4),
            "Verdict":  verdict,
        })
    return pd.DataFrame(rows).set_index("Model")


def compare_models(
    results: dict[str, dict[str, float]],
) -> pd.DataFrame:
    """Build a comparison DataFrame: model names as index, metrics as columns.

    Args:
        results: {model_name: {MAE, RMSE, MAPE, R2}} dict from evaluate().

    Returns:
        DataFrame with shape (n_models, 4), sorted by MAE ascending.
    """
    rows = []
    for name, metrics in results.items():
        rows.append(
            {
                "Model": name,
                "MAE": round(metrics["MAE"], 4),
                "RMSE": round(metrics["RMSE"], 4),
                "MAPE (%)": round(metrics["MAPE"], 4),
                "R²": round(metrics["R2"], 4),
            }
        )
    df = pd.DataFrame(rows).set_index("Model")
    return df.sort_values("MAE")


# ---------------------------------------------------------------------------
# SARIMAX (Phase 12)
# ---------------------------------------------------------------------------

def train_sarimax(
    y_train: pd.Series | np.ndarray,
    X_train: pd.DataFrame | np.ndarray | None = None,
    dates_train: pd.DatetimeIndex | None = None,
) -> Any:
    """Fit SARIMAX using pmdarima auto_arima for order selection.

    auto_arima selects (p,d,q) via AIC stepwise search; the result is passed
    to statsmodels SARIMAX so the fitted object exposes the standard
    .forecast() interface used by predict_sarimax().

    Args:
        y_train: Target time series (national_avg values, chronological order).
        X_train: Optional exogenous feature matrix aligned row-wise to y_train.
        dates_train: Optional DatetimeIndex; sets the time index on the model.

    Returns:
        Fitted statsmodels SARIMAXResults object.
    """
    from pmdarima import auto_arima
    from statsmodels.tsa.statespace.sarimax import SARIMAX

    y = np.asarray(y_train, dtype=float)
    exog = np.asarray(X_train, dtype=float) if X_train is not None else None

    auto = auto_arima(
        y,
        exogenous=exog,
        seasonal=False,
        max_p=SARIMAX_MAX_P,
        max_q=SARIMAX_MAX_Q,
        information_criterion="aic",
        stepwise=True,
        error_action="ignore",
        suppress_warnings=True,
    )
    order = auto.order  # (p, d, q)

    if dates_train is not None:
        y_indexed = pd.Series(y, index=pd.DatetimeIndex(dates_train))
        sm_model = SARIMAX(
            y_indexed, exog=exog, order=order,
            enforce_stationarity=False, enforce_invertibility=False,
        )
    else:
        sm_model = SARIMAX(
            y, exog=exog, order=order,
            enforce_stationarity=False, enforce_invertibility=False,
        )

    return sm_model.fit(disp=False)


def predict_sarimax(
    model: Any,
    X_test: pd.DataFrame | np.ndarray | None = None,
    n_periods: int | None = None,
) -> np.ndarray:
    """Generate SARIMAX out-of-sample forecasts.

    Args:
        model: Fitted SARIMAXResults from train_sarimax().
        X_test: Exogenous features for the forecast horizon (n_periods × n_features).
        n_periods: Steps to forecast; inferred from X_test when omitted.

    Returns:
        1-D numpy array of length n_periods.
    """
    exog = np.asarray(X_test, dtype=float) if X_test is not None else None
    if n_periods is None:
        n_periods = len(exog) if exog is not None else 1
    preds = model.forecast(steps=n_periods, exog=exog)
    return np.asarray(preds, dtype=float)


# ---------------------------------------------------------------------------
# Prophet (Phase 12)
# ---------------------------------------------------------------------------

def train_prophet(
    y_train: pd.Series | np.ndarray,
    dates_train: pd.DatetimeIndex | list,
) -> Any:
    """Fit a Prophet model on a ds/y DataFrame.

    All built-in seasonalities are disabled — the training span is too short
    (≤16 weeks) for reliable Fourier estimation of annual or weekly cycles.

    Args:
        y_train: Target values aligned to dates_train.
        dates_train: Sequence of datetime-like values (becomes the ds column).

    Returns:
        Fitted Prophet model.
    """
    import logging

    import cmdstanpy  # noqa: F401 — imported to suppress its startup log
    logging.getLogger("prophet").setLevel(logging.WARNING)
    logging.getLogger("cmdstanpy").setLevel(logging.WARNING)

    from prophet import Prophet

    df = pd.DataFrame({
        "ds": pd.to_datetime(dates_train),
        "y": np.asarray(y_train, dtype=float),
    })
    m = Prophet(
        yearly_seasonality=False,
        weekly_seasonality=False,
        daily_seasonality=False,
        changepoint_prior_scale=PROPHET_CHANGEPOINT_PRIOR,
    )
    m.fit(df)
    return m


def predict_prophet(
    model: Any,
    dates_test: pd.DatetimeIndex | list,
) -> np.ndarray:
    """Generate Prophet forecasts for the given test dates.

    Args:
        model: Fitted Prophet model from train_prophet().
        dates_test: Datetime-like sequence to forecast; must not overlap train dates.

    Returns:
        1-D numpy array of yhat values, length == len(dates_test).
    """
    future = pd.DataFrame({"ds": pd.to_datetime(dates_test)})
    forecast = model.predict(future)
    return forecast["yhat"].to_numpy()


def train_prophet_panel(
    train_df: pd.DataFrame,
    test_df: pd.DataFrame,
    target_col: str = "national_avg",
    date_col: str = "week_ending",
    date_fmt: str = "%d-%m-%Y",
    commodity_col: str = "sl_no",
) -> tuple[np.ndarray, np.ndarray]:
    """Fit one Prophet model per commodity; return full-panel predictions.

    Prophet is a univariate model. For panel data (51 commodities × n weeks)
    a separate Prophet is fitted on each commodity's time series so that
    commodity-specific price levels and trends are captured individually.
    The returned arrays are aligned to the row order of the input DataFrames
    (which must already have integer RangeIndex, i.e. reset_index(drop=True)).

    Args:
        train_df: Training panel; must contain target_col, date_col, commodity_col.
        test_df:  Test panel; same schema. Row index must start at 0.
        target_col: Target column name.
        date_col: Date column name (string values, parsed with date_fmt).
        date_fmt: strptime format for date_col values.
        commodity_col: Column that identifies each commodity.

    Returns:
        (test_preds, train_preds): 1-D float arrays aligned row-wise to
        test_df and train_df respectively.
    """
    import logging
    logging.getLogger("prophet").setLevel(logging.WARNING)
    logging.getLogger("cmdstanpy").setLevel(logging.WARNING)

    train_df = train_df.reset_index(drop=True)
    test_df  = test_df.reset_index(drop=True)
    parse    = lambda s: pd.to_datetime(s, format=date_fmt)

    test_preds  = np.zeros(len(test_df))
    train_preds = np.zeros(len(train_df))

    for commodity_id in sorted(train_df[commodity_col].unique()):
        tr_mask = train_df[commodity_col] == commodity_id
        te_mask = test_df[commodity_col]  == commodity_id

        tr = (train_df[tr_mask]
              .assign(**{date_col: lambda d: d[date_col].apply(parse)})
              .sort_values(date_col).reset_index(drop=True))
        te = (test_df[te_mask]
              .assign(**{date_col: lambda d: d[date_col].apply(parse)})
              .sort_values(date_col).reset_index(drop=True))

        m = train_prophet(tr[target_col].values, tr[date_col].values)

        te_preds_sorted  = predict_prophet(m, te[date_col].values)
        te_date_map      = dict(zip(te[date_col].values, te_preds_sorted))
        for pos in test_df.index[te_mask]:
            test_preds[pos] = te_date_map[pd.Timestamp(parse(test_df.at[pos, date_col]))]

        tr_preds_sorted  = predict_prophet(m, tr[date_col].values)
        tr_date_map      = dict(zip(tr[date_col].values, tr_preds_sorted))
        for pos in train_df.index[tr_mask]:
            train_preds[pos] = tr_date_map[pd.Timestamp(parse(train_df.at[pos, date_col]))]

    return test_preds, train_preds


# ---------------------------------------------------------------------------
# Persistence
# ---------------------------------------------------------------------------

def save_model(model: Any, path: str | Path) -> None:
    """Persist a fitted model to disk with joblib."""
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(model, path)


def load_model(path: str | Path) -> Any:
    """Load a joblib-persisted model from disk."""
    return joblib.load(path)


# ---------------------------------------------------------------------------
# Plotting
# ---------------------------------------------------------------------------

def plot_actual_vs_predicted(
    y_true: np.ndarray,
    y_pred: np.ndarray,
    model_name: str,
    save_path: str | Path | None = None,
    ax: plt.Axes | None = None,
) -> plt.Axes:
    """Overlay actual and predicted values on a time-indexed chart.

    Args:
        y_true: Ground-truth target values (test set, chronological order).
        y_pred: Model predictions (same order).
        model_name: Used for title and legend.
        save_path: If given, saves figure to this path.
        ax: Optional existing Axes to draw on.

    Returns:
        The matplotlib Axes object.
    """
    standalone = ax is None
    if standalone:
        fig, ax = plt.subplots(figsize=(10, 4))

    x = np.arange(len(y_true))
    ax.plot(x, y_true, label="Actual", color="black", linewidth=2)
    ax.plot(x, y_pred, label=f"{model_name} (pred)", linestyle="--", linewidth=1.5)
    ax.set_title(f"{model_name} — Actual vs Predicted")
    ax.set_xlabel("Test observation index")
    ax.set_ylabel("National Average Price (PKR)")
    ax.legend()
    ax.grid(True, alpha=0.3)

    if standalone and save_path is not None:
        save_path = Path(save_path)
        save_path.parent.mkdir(parents=True, exist_ok=True)
        plt.tight_layout()
        plt.savefig(save_path, dpi=150)
        plt.close()

    return ax


def plot_combined_overlay(
    y_true: np.ndarray,
    predictions: dict[str, np.ndarray],
    save_path: str | Path | None = None,
) -> plt.Figure:
    """All 4 model predictions + actual on one chart.

    Args:
        y_true: Ground-truth target values.
        predictions: {model_name: y_pred} dict.
        save_path: If given, saves figure to this path.

    Returns:
        The matplotlib Figure object.
    """
    fig, ax = plt.subplots(figsize=(12, 5))
    x = np.arange(len(y_true))
    ax.plot(x, y_true, label="Actual", color="black", linewidth=2.5)

    colors = ["#e41a1c", "#377eb8", "#4daf4a", "#984ea3"]
    for (name, preds), color in zip(predictions.items(), colors):
        ax.plot(x, preds, label=name, linestyle="--", linewidth=1.5, color=color)

    ax.set_title("All Models — Actual vs Predicted (Test Set)")
    ax.set_xlabel("Test observation index")
    ax.set_ylabel("National Average Price (PKR)")
    ax.legend(loc="best")
    ax.grid(True, alpha=0.3)

    if save_path is not None:
        save_path = Path(save_path)
        save_path.parent.mkdir(parents=True, exist_ok=True)
        plt.tight_layout()
        plt.savefig(save_path, dpi=150)
        plt.close()

    return fig
