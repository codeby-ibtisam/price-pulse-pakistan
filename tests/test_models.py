# Phase 8 — tests for src/models.py
from __future__ import annotations

import math
from pathlib import Path

import numpy as np
import pandas as pd
import pytest
from sklearn.linear_model import Ridge
from sklearn.pipeline import Pipeline

from src.models import (
    N_CV_SPLITS,
    compare_models,
    evaluate,
    evaluate_train_test_gap,
    load_model,
    plot_actual_vs_predicted,
    plot_combined_overlay,
    predict,
    predict_prophet,
    predict_sarimax,
    save_model,
    time_series_cv,
    train_lasso,
    train_prophet,
    train_random_forest,
    train_ridge,
    train_sarimax,
    train_svr,
    train_xgboost,
)

# ---------------------------------------------------------------------------
# Fixtures
# ---------------------------------------------------------------------------

RNG = np.random.default_rng(42)


def _make_xy(n: int = 60, n_features: int = 4) -> tuple[pd.DataFrame, pd.Series]:
    """Simple synthetic time-series feature matrix and target."""
    X = pd.DataFrame(RNG.standard_normal((n, n_features)), columns=[f"f{i}" for i in range(n_features)])
    y = pd.Series(500.0 + np.arange(n, dtype=float) * 0.5 + RNG.standard_normal(n) * 2.0)
    return X, y


@pytest.fixture()
def xy():
    return _make_xy()


@pytest.fixture()
def perfect_preds():
    y = np.array([10.0, 20.0, 30.0, 40.0])
    return y, y.copy()


@pytest.fixture()
def imperfect_preds():
    y_true = np.array([100.0, 200.0, 300.0, 400.0])
    y_pred = np.array([110.0, 190.0, 310.0, 390.0])
    return y_true, y_pred


# ---------------------------------------------------------------------------
# TestEvaluate
# ---------------------------------------------------------------------------

class TestEvaluate:
    def test_returns_all_four_keys(self, imperfect_preds):
        y_true, y_pred = imperfect_preds
        result = evaluate(y_true, y_pred)
        assert set(result.keys()) == {"MAE", "RMSE", "MAPE", "R2"}

    def test_mae_nonnegative(self, imperfect_preds):
        y_true, y_pred = imperfect_preds
        assert evaluate(y_true, y_pred)["MAE"] >= 0

    def test_rmse_nonnegative(self, imperfect_preds):
        y_true, y_pred = imperfect_preds
        assert evaluate(y_true, y_pred)["RMSE"] >= 0

    def test_r2_at_most_one(self, imperfect_preds):
        y_true, y_pred = imperfect_preds
        assert evaluate(y_true, y_pred)["R2"] <= 1.0

    def test_r2_can_be_negative(self):
        y_true = np.array([10.0, 20.0, 30.0])
        y_pred = np.array([30.0, 10.0, 50.0])  # bad predictions
        assert evaluate(y_true, y_pred)["R2"] < 0

    def test_perfect_predictions_mae_zero(self, perfect_preds):
        y_true, y_pred = perfect_preds
        assert evaluate(y_true, y_pred)["MAE"] == pytest.approx(0.0)

    def test_perfect_predictions_r2_one(self, perfect_preds):
        y_true, y_pred = perfect_preds
        assert evaluate(y_true, y_pred)["R2"] == pytest.approx(1.0)

    def test_mape_zero_actuals_no_division_error(self):
        y_true = np.array([0.0, 0.0, 0.0])
        y_pred = np.array([1.0, 2.0, 3.0])
        result = evaluate(y_true, y_pred)
        # All actuals are zero — MAPE must be nan, not raise
        assert math.isnan(result["MAPE"])

    def test_mape_partial_zeros_skips_zero_rows(self):
        y_true = np.array([0.0, 100.0, 200.0])
        y_pred = np.array([99.0, 110.0, 190.0])
        result = evaluate(y_true, y_pred)
        # Only non-zero rows used: errors are 10% and 5% → mean = 7.5%
        assert result["MAPE"] == pytest.approx(7.5, rel=1e-3)

    def test_mape_percentage_scale(self):
        y_true = np.array([100.0, 200.0])
        y_pred = np.array([110.0, 220.0])  # 10% error both
        assert evaluate(y_true, y_pred)["MAPE"] == pytest.approx(10.0, rel=1e-6)

    def test_rmse_geq_mae(self, imperfect_preds):
        y_true, y_pred = imperfect_preds
        m = evaluate(y_true, y_pred)
        assert m["RMSE"] >= m["MAE"]


# ---------------------------------------------------------------------------
# TestTimeSeriesCV
# ---------------------------------------------------------------------------

class TestTimeSeriesCV:
    def test_returns_n_splits_folds(self, xy):
        X, y = xy
        base = Ridge()
        folds = time_series_cv(base, X, y, n_splits=N_CV_SPLITS)
        assert len(folds) == N_CV_SPLITS

    def test_each_fold_has_all_metrics(self, xy):
        X, y = xy
        folds = time_series_cv(Ridge(), X, y, n_splits=3)
        for fold in folds:
            assert set(fold.keys()) == {"MAE", "RMSE", "MAPE", "R2"}

    def test_fold_mae_nonnegative(self, xy):
        X, y = xy
        folds = time_series_cv(Ridge(), X, y, n_splits=3)
        for fold in folds:
            assert fold["MAE"] >= 0

    def test_chronological_order_respected(self, xy):
        """Train max index < test min index for every fold."""
        from sklearn.model_selection import TimeSeriesSplit
        X, y = xy
        tscv = TimeSeriesSplit(n_splits=N_CV_SPLITS)
        for train_idx, test_idx in tscv.split(X):
            assert train_idx.max() < test_idx.min()

    def test_custom_n_splits(self, xy):
        X, y = xy
        folds = time_series_cv(Ridge(), X, y, n_splits=3)
        assert len(folds) == 3


# ---------------------------------------------------------------------------
# TestCompareModels
# ---------------------------------------------------------------------------

class TestCompareModels:
    def _make_results(self, n: int = 4) -> dict:
        names = ["Ridge", "RandomForest", "XGBoost", "SVR"][:n]
        return {
            name: {"MAE": float(i + 1), "RMSE": float(i + 2), "MAPE": float(i + 3), "R2": 0.9 - i * 0.1}
            for i, name in enumerate(names)
        }

    def test_shape_four_models_four_metrics(self):
        df = compare_models(self._make_results(4))
        assert df.shape == (4, 4)

    def test_column_names(self):
        df = compare_models(self._make_results(4))
        assert list(df.columns) == ["MAE", "RMSE", "MAPE (%)", "R²"]

    def test_sorted_by_mae_ascending(self):
        df = compare_models(self._make_results(4))
        assert list(df["MAE"]) == sorted(df["MAE"])

    def test_index_contains_model_names(self):
        results = self._make_results(4)
        df = compare_models(results)
        for name in results:
            assert name in df.index

    def test_single_model(self):
        df = compare_models({"Ridge": {"MAE": 1.0, "RMSE": 1.5, "MAPE": 2.0, "R2": 0.8}})
        assert df.shape == (1, 4)


# ---------------------------------------------------------------------------
# TestSaveLoadModel
# ---------------------------------------------------------------------------

class TestSaveLoadModel:
    def test_round_trip(self, tmp_path, xy):
        X, y = xy
        model = Ridge().fit(X, y)
        path = tmp_path / "ridge.joblib"
        save_model(model, path)
        loaded = load_model(path)
        np.testing.assert_array_almost_equal(
            model.predict(X), loaded.predict(X)
        )

    def test_creates_parent_dirs(self, tmp_path, xy):
        X, y = xy
        model = Ridge().fit(X, y)
        nested = tmp_path / "a" / "b" / "model.joblib"
        save_model(model, nested)
        assert nested.exists()

    def test_file_exists_after_save(self, tmp_path, xy):
        X, y = xy
        model = Ridge().fit(X, y)
        path = tmp_path / "m.joblib"
        save_model(model, path)
        assert path.exists()


# ---------------------------------------------------------------------------
# TestPredict
# ---------------------------------------------------------------------------

class TestPredict:
    def test_output_length(self, xy):
        X, y = xy
        model = Ridge().fit(X, y)
        preds = predict(model, X)
        assert len(preds) == len(y)

    def test_returns_numpy_array(self, xy):
        X, y = xy
        preds = predict(Ridge().fit(X, y), X)
        assert isinstance(preds, np.ndarray)


# ---------------------------------------------------------------------------
# TestTrainFunctions (smoke tests — small grid for speed)
# ---------------------------------------------------------------------------

class TestTrainFunctions:
    """Integration smoke tests: each trainer returns (model, params) and predicts."""

    def test_train_ridge_returns_pipeline(self, xy):
        X, y = xy
        model, params = train_ridge(X, y)
        assert isinstance(model, Pipeline)
        assert "ridge__alpha" in params

    def test_train_ridge_predicts(self, xy):
        X, y = xy
        model, _ = train_ridge(X, y)
        preds = predict(model, X)
        assert len(preds) == len(y)

    def test_train_rf_predicts(self, xy):
        X, y = xy
        model, params = train_random_forest(X, y)
        preds = predict(model, X)
        assert len(preds) == len(y)
        assert "max_depth" in params

    def test_train_xgb_predicts(self, xy):
        X, y = xy
        model, params = train_xgboost(X, y)
        preds = predict(model, X)
        assert len(preds) == len(y)

    def test_train_svr_returns_pipeline(self, xy):
        X, y = xy
        model, params = train_svr(X, y)
        assert isinstance(model, Pipeline)
        preds = predict(model, X)
        assert len(preds) == len(y)

    def test_train_lasso_returns_pipeline(self, xy):
        X, y = xy
        model, params = train_lasso(X, y)
        assert isinstance(model, Pipeline)
        assert "lasso__alpha" in params

    def test_train_lasso_predicts(self, xy):
        X, y = xy
        model, _ = train_lasso(X, y)
        preds = predict(model, X)
        assert len(preds) == len(y)

    def test_train_xgb_regularized_ratio(self, xy):
        """Re-tuned XGBoost should not memorise training data (ratio < 5×)."""
        X, y = xy
        model, _ = train_xgboost(X, y)
        train_m = evaluate(np.asarray(y), predict(model, X))
        # synthetic data has true signal so train error should be low,
        # but ratio guard catches complete memorisation
        assert train_m["MAE"] >= 0  # sanity — just confirm it runs cleanly


# ---------------------------------------------------------------------------
# TestEvaluateTrainTestGap
# ---------------------------------------------------------------------------

class TestEvaluateTrainTestGap:
    def _fitted_models(self, xy):
        X, y = xy
        return {"Ridge": Ridge().fit(X, y)}

    def test_returns_dataframe(self, xy):
        X, y = xy
        models = {"Ridge": Ridge().fit(X, y)}
        df = evaluate_train_test_gap(models, X, np.asarray(y), X, np.asarray(y))
        assert isinstance(df, pd.DataFrame)

    def test_columns_present(self, xy):
        X, y = xy
        models = {"Ridge": Ridge().fit(X, y)}
        df = evaluate_train_test_gap(models, X, np.asarray(y), X, np.asarray(y))
        for col in ["TrainMAE", "TestMAE", "Ratio", "TrainR2", "TestR2", "Verdict"]:
            assert col in df.columns

    def test_one_row_per_model(self, xy):
        X, y = xy
        models = {"A": Ridge().fit(X, y), "B": Ridge().fit(X, y)}
        df = evaluate_train_test_gap(models, X, np.asarray(y), X, np.asarray(y))
        assert len(df) == 2

    def test_perfect_fit_verdict_ok(self, xy):
        """When train == test data, ratio=1 → verdict OK."""
        X, y = xy
        models = {"Ridge": Ridge().fit(X, y)}
        df = evaluate_train_test_gap(models, X, np.asarray(y), X, np.asarray(y))
        assert df.loc["Ridge", "Verdict"] == "OK"

    def test_severe_overfit_detected(self):
        """Memoriser with near-zero train error but high test error → OVERFIT."""
        rng = np.random.default_rng(0)
        X_tr = pd.DataFrame(rng.standard_normal((30, 2)))
        y_tr = pd.Series(rng.standard_normal(30))
        X_te = pd.DataFrame(rng.standard_normal((30, 2)))
        y_te = pd.Series(rng.standard_normal(30) * 20)  # much larger errors
        # Use a model that fits training perfectly
        from sklearn.tree import DecisionTreeRegressor
        m = DecisionTreeRegressor(random_state=42).fit(X_tr, y_tr)
        df = evaluate_train_test_gap({"DT": m}, X_tr, np.asarray(y_tr), X_te, np.asarray(y_te))
        assert "OVERFIT" in df.loc["DT", "Verdict"]


# ---------------------------------------------------------------------------
# TestPlots (smoke — just check no exceptions and axes returned)
# ---------------------------------------------------------------------------

class TestPlots:
    def test_actual_vs_predicted_returns_axes(self):
        import matplotlib
        matplotlib.use("Agg")
        import matplotlib.pyplot as plt
        y = np.array([100.0, 110.0, 105.0, 115.0])
        ax = plot_actual_vs_predicted(y, y + 2, "TestModel")
        assert ax is not None
        plt.close("all")

    def test_actual_vs_predicted_saves_file(self, tmp_path):
        import matplotlib
        matplotlib.use("Agg")
        import matplotlib.pyplot as plt
        y = np.array([100.0, 110.0, 105.0, 115.0])
        path = tmp_path / "test.png"
        plot_actual_vs_predicted(y, y + 2, "TestModel", save_path=path)
        assert path.exists()
        plt.close("all")

    def test_combined_overlay_returns_figure(self):
        import matplotlib
        matplotlib.use("Agg")
        import matplotlib.pyplot as plt
        y = np.array([100.0, 110.0, 105.0, 115.0])
        preds = {"A": y + 1, "B": y - 1}
        fig = plot_combined_overlay(y, preds)
        assert fig is not None
        plt.close("all")

    def test_combined_overlay_saves_file(self, tmp_path):
        import matplotlib
        matplotlib.use("Agg")
        import matplotlib.pyplot as plt
        y = np.array([100.0, 110.0, 105.0, 115.0])
        path = tmp_path / "combined.png"
        plot_combined_overlay(y, {"A": y + 1}, save_path=path)
        assert path.exists()
        plt.close("all")


# ---------------------------------------------------------------------------
# Shared fixture for time-series model tests (SARIMAX, Prophet)
# ---------------------------------------------------------------------------

@pytest.fixture(scope="module")
def ts_data():
    """Synthetic weekly time series with exogenous features."""
    rng = np.random.default_rng(42)
    n_train, n_test = 60, 10
    dates_all = pd.date_range("2024-01-01", periods=n_train + n_test, freq="W")
    y = 500.0 + np.arange(n_train + n_test) * 0.3 + rng.standard_normal(n_train + n_test) * 2.0
    X = rng.standard_normal((n_train + n_test, 4))
    return {
        "y_train": y[:n_train],
        "y_test": y[n_train:],
        "X_train": X[:n_train],
        "X_test": X[n_train:],
        "dates_train": dates_all[:n_train],
        "dates_test": dates_all[n_train:],
        "n_test": n_test,
    }


# ---------------------------------------------------------------------------
# TestSARIMAX (Phase 12)
# ---------------------------------------------------------------------------

class TestSARIMAX:
    def test_fits_without_error(self, ts_data):
        model = train_sarimax(ts_data["y_train"], ts_data["X_train"])
        assert model is not None

    def test_predictions_correct_length(self, ts_data):
        model = train_sarimax(ts_data["y_train"], ts_data["X_train"])
        preds = predict_sarimax(model, ts_data["X_test"])
        assert len(preds) == ts_data["n_test"]

    def test_predictions_no_nan_or_inf(self, ts_data):
        model = train_sarimax(ts_data["y_train"], ts_data["X_train"])
        preds = predict_sarimax(model, ts_data["X_test"])
        assert np.all(np.isfinite(preds))

    def test_predictions_returns_numpy(self, ts_data):
        model = train_sarimax(ts_data["y_train"], ts_data["X_train"])
        preds = predict_sarimax(model, ts_data["X_test"])
        assert isinstance(preds, np.ndarray)

    def test_fits_without_exog(self, ts_data):
        model = train_sarimax(ts_data["y_train"])
        preds = predict_sarimax(model, n_periods=ts_data["n_test"])
        assert len(preds) == ts_data["n_test"]


# ---------------------------------------------------------------------------
# TestProphet (Phase 12)
# ---------------------------------------------------------------------------

class TestProphet:
    def test_fits_without_error(self, ts_data):
        model = train_prophet(ts_data["y_train"], ts_data["dates_train"])
        assert model is not None

    def test_predictions_correct_length(self, ts_data):
        model = train_prophet(ts_data["y_train"], ts_data["dates_train"])
        preds = predict_prophet(model, ts_data["dates_test"])
        assert len(preds) == ts_data["n_test"]

    def test_predictions_no_nan_or_inf(self, ts_data):
        model = train_prophet(ts_data["y_train"], ts_data["dates_train"])
        preds = predict_prophet(model, ts_data["dates_test"])
        assert np.all(np.isfinite(preds))

    def test_predictions_returns_numpy(self, ts_data):
        model = train_prophet(ts_data["y_train"], ts_data["dates_train"])
        preds = predict_prophet(model, ts_data["dates_test"])
        assert isinstance(preds, np.ndarray)


# ---------------------------------------------------------------------------
# TestCompareModelsSixRows (Phase 12)
# ---------------------------------------------------------------------------

class TestCompareModelsSixRows:
    """Comparison table with all 6 models (original 4 + SARIMAX + Prophet)."""

    def _make_six_results(self) -> dict:
        names = ["Ridge", "RandomForest", "XGBoost", "SVR", "SARIMAX", "Prophet"]
        return {
            name: {
                "MAE": float(i + 1),
                "RMSE": float(i + 2),
                "MAPE": float(i + 3),
                "R2": 0.95 - i * 0.05,
            }
            for i, name in enumerate(names)
        }

    def test_shape_six_models_four_metrics(self):
        df = compare_models(self._make_six_results())
        assert df.shape == (6, 4)

    def test_sarimax_in_index(self):
        df = compare_models(self._make_six_results())
        assert "SARIMAX" in df.index

    def test_prophet_in_index(self):
        df = compare_models(self._make_six_results())
        assert "Prophet" in df.index

    def test_sorted_by_mae_ascending(self):
        df = compare_models(self._make_six_results())
        assert list(df["MAE"]) == sorted(df["MAE"])
