"""Tests for src/feature_engineering.py — Phase 7."""
from __future__ import annotations

import numpy as np
import pandas as pd
import pytest

from src.feature_engineering import (
    DATE_FMT,
    FEATURE_COLS,
    GROUP_COL,
    TARGET_COL,
    TEST_WEEKS,
    VALUE_COL,
    add_city_aggregates,
    add_first_diff,
    add_time_features,
    build_feature_matrix,
    build_lag_features,
    build_rolling_features,
    build_target,
    encode_commodity,
    get_feature_cols,
    time_split,
)

# ── Shared fixtures ───────────────────────────────────────────────────────────

N_COMMODITIES = 4
N_WEEKS = 10
PRICES = [100, 102, 105, 103, 108, 110, 107, 112, 115, 118]


def _make_df(
    n_commodities: int = N_COMMODITIES,
    prices: list[float] | None = None,
) -> pd.DataFrame:
    """Minimal DataFrame: n_commodities × 10 weeks, chronological dates."""
    weeks = pd.date_range("2025-10-23", periods=N_WEEKS, freq="7D")
    date_strs = [w.strftime(DATE_FMT) for w in weeks]
    rows = []
    for sl in range(1, n_commodities + 1):
        for i, d in enumerate(date_strs):
            price = (prices[i] if prices else 100.0 + i) * sl
            rows.append(
                {
                    "week_ending": d,
                    "sl_no": sl,
                    "description": f"Item {sl}",
                    "unit": "kg",
                    "national_avg": float(price),
                    "weekly_pct_change": float(i * 0.5),
                    "yearly_pct_change": float(i * 1.2),
                    # Minimal city columns (3 cities) for aggregate tests
                    "Islamabad_avg": float(price * 1.01),
                    "Rawalpindi_avg": float(price * 0.99),
                    "Lahore_avg": float(price * 1.00),
                }
            )
    return pd.DataFrame(rows)


@pytest.fixture
def raw_df() -> pd.DataFrame:
    return _make_df()


@pytest.fixture
def real_df() -> pd.DataFrame:
    return pd.read_csv("data/spi_master_commodities.csv")


# ── TestBuildLagFeatures ──────────────────────────────────────────────────────


class TestBuildLagFeatures:
    def test_lag_columns_created(self, raw_df):
        out = build_lag_features(raw_df, lags=[1, 2, 3])
        assert "national_avg_lag1" in out.columns
        assert "national_avg_lag2" in out.columns
        assert "national_avg_lag3" in out.columns

    def test_first_row_per_group_is_nan_for_lag1(self, raw_df):
        out = build_lag_features(raw_df, lags=[1])
        for sl in raw_df["sl_no"].unique():
            grp = out[out["sl_no"] == sl].sort_values(
                "week_ending",
                key=lambda s: pd.to_datetime(s, format=DATE_FMT),
            )
            assert pd.isna(grp["national_avg_lag1"].iloc[0])

    def test_first_three_rows_per_group_nan_for_lag3(self, raw_df):
        out = build_lag_features(raw_df, lags=[3])
        for sl in raw_df["sl_no"].unique():
            grp = out[out["sl_no"] == sl].sort_values(
                "week_ending",
                key=lambda s: pd.to_datetime(s, format=DATE_FMT),
            )
            assert grp["national_avg_lag3"].iloc[:3].isna().all()
            assert pd.notna(grp["national_avg_lag3"].iloc[3])

    def test_lag1_value_equals_preceding_week(self, raw_df):
        out = build_lag_features(raw_df, lags=[1])
        for sl in raw_df["sl_no"].unique():
            grp = out[out["sl_no"] == sl].sort_values(
                "week_ending",
                key=lambda s: pd.to_datetime(s, format=DATE_FMT),
            ).reset_index(drop=True)
            for i in range(1, len(grp)):
                assert grp.loc[i, "national_avg_lag1"] == pytest.approx(
                    grp.loc[i - 1, VALUE_COL]
                )

    def test_preserves_row_count(self, raw_df):
        out = build_lag_features(raw_df, lags=[1, 2, 3])
        assert len(out) == len(raw_df)

    def test_custom_lag_list(self, raw_df):
        out = build_lag_features(raw_df, lags=[2, 5])
        assert "national_avg_lag2" in out.columns
        assert "national_avg_lag5" in out.columns
        assert "national_avg_lag1" not in out.columns


# ── TestBuildRollingFeatures ─────────────────────────────────────────────────


class TestBuildRollingFeatures:
    def test_rolling_columns_created(self, raw_df):
        out = build_rolling_features(raw_df, windows=[3, 4])
        for col in ["rolling_mean_3", "rolling_std_3", "rolling_mean_4", "rolling_std_4"]:
            assert col in out.columns

    def test_nan_pattern_window3(self, raw_df):
        """rolling_mean_3 requires 3 preceding values → NaN at positions 0-2."""
        out = build_rolling_features(raw_df, windows=[3])
        for sl in raw_df["sl_no"].unique():
            grp = out[out["sl_no"] == sl].sort_values(
                "week_ending",
                key=lambda s: pd.to_datetime(s, format=DATE_FMT),
            ).reset_index(drop=True)
            assert grp["rolling_mean_3"].iloc[:3].isna().all()
            assert pd.notna(grp["rolling_mean_3"].iloc[3])

    def test_rolling_mean3_value_correct(self):
        """At index 3, rolling_mean_3 = mean of positions 0, 1, 2."""
        df = _make_df(n_commodities=1, prices=PRICES)
        out = build_rolling_features(df, windows=[3])
        grp = out.sort_values(
            "week_ending", key=lambda s: pd.to_datetime(s, format=DATE_FMT)
        ).reset_index(drop=True)
        expected = np.mean(PRICES[:3])
        assert grp.loc[3, "rolling_mean_3"] == pytest.approx(expected, rel=1e-6)

    def test_rolling_uses_only_past_values(self, raw_df):
        """rolling_mean_3 at index i must equal mean of positions i-3 to i-1, not i."""
        out = build_rolling_features(raw_df, windows=[3])
        for sl in raw_df["sl_no"].unique():
            grp = out[out["sl_no"] == sl].sort_values(
                "week_ending",
                key=lambda s: pd.to_datetime(s, format=DATE_FMT),
            ).reset_index(drop=True)
            for i in range(4, len(grp)):
                expected = grp.loc[i - 3 : i - 1, VALUE_COL].mean()
                assert grp.loc[i, "rolling_mean_3"] == pytest.approx(expected, rel=1e-6)

    def test_preserves_row_count(self, raw_df):
        out = build_rolling_features(raw_df, windows=[3])
        assert len(out) == len(raw_df)


# ── TestAddFirstDiff ─────────────────────────────────────────────────────────


class TestAddFirstDiff:
    def test_diff_column_created(self, raw_df):
        out = add_first_diff(raw_df)
        assert "national_avg_diff1" in out.columns

    def test_first_row_per_group_nan(self, raw_df):
        out = add_first_diff(raw_df)
        for sl in raw_df["sl_no"].unique():
            grp = out[out["sl_no"] == sl].sort_values(
                "week_ending",
                key=lambda s: pd.to_datetime(s, format=DATE_FMT),
            )
            assert pd.isna(grp["national_avg_diff1"].iloc[0])

    def test_diff_value_correct(self):
        df = _make_df(n_commodities=1, prices=PRICES)
        out = add_first_diff(df).sort_values(
            "week_ending", key=lambda s: pd.to_datetime(s, format=DATE_FMT)
        ).reset_index(drop=True)
        for i in range(1, len(out)):
            expected = out.loc[i, VALUE_COL] - out.loc[i - 1, VALUE_COL]
            assert out.loc[i, "national_avg_diff1"] == pytest.approx(expected, rel=1e-6)


# ── TestAddTimeFeatures ──────────────────────────────────────────────────────


class TestAddTimeFeatures:
    def test_time_columns_created(self, raw_df):
        out = add_time_features(raw_df)
        for col in ["week_sin", "week_cos", "month", "quarter"]:
            assert col in out.columns

    def test_cyclic_encoding_bounded(self, raw_df):
        out = add_time_features(raw_df)
        assert out["week_sin"].between(-1.0, 1.0).all()
        assert out["week_cos"].between(-1.0, 1.0).all()

    def test_month_range(self, raw_df):
        out = add_time_features(raw_df)
        assert out["month"].between(1, 12).all()

    def test_quarter_range(self, raw_df):
        out = add_time_features(raw_df)
        assert out["quarter"].between(1, 4).all()


# ── TestAddCityAggregates ────────────────────────────────────────────────────


class TestAddCityAggregates:
    def test_columns_created(self, raw_df):
        out = add_city_aggregates(raw_df, city_cols=["Islamabad_avg", "Rawalpindi_avg", "Lahore_avg"])
        assert "city_price_mean" in out.columns
        assert "city_price_std" in out.columns

    def test_mean_value_correct(self, raw_df):
        city_cols = ["Islamabad_avg", "Rawalpindi_avg", "Lahore_avg"]
        out = add_city_aggregates(raw_df, city_cols=city_cols)
        expected = raw_df[city_cols].mean(axis=1)
        pd.testing.assert_series_equal(
            out["city_price_mean"].reset_index(drop=True),
            expected.reset_index(drop=True),
            check_names=False,
        )


# ── TestEncodeCommodity ──────────────────────────────────────────────────────


class TestEncodeCommodity:
    def test_commodity_code_created(self, raw_df):
        out = encode_commodity(raw_df)
        assert "commodity_code" in out.columns

    def test_zero_indexed(self, raw_df):
        out = encode_commodity(raw_df)
        assert out["commodity_code"].min() == 0
        assert out["commodity_code"].max() == raw_df["sl_no"].max() - 1


# ── TestBuildTarget ──────────────────────────────────────────────────────────


class TestBuildTarget:
    def test_target_column_created(self, raw_df):
        out = build_target(raw_df)
        assert TARGET_COL in out.columns

    def test_last_week_per_group_is_nan(self, raw_df):
        out = build_target(raw_df)
        for sl in raw_df["sl_no"].unique():
            grp = out[out["sl_no"] == sl].sort_values(
                "week_ending",
                key=lambda s: pd.to_datetime(s, format=DATE_FMT),
            )
            assert pd.isna(grp[TARGET_COL].iloc[-1])

    def test_target_is_next_week_price(self):
        df = _make_df(n_commodities=1, prices=PRICES)
        out = build_target(df).sort_values(
            "week_ending", key=lambda s: pd.to_datetime(s, format=DATE_FMT)
        ).reset_index(drop=True)
        for i in range(len(out) - 1):
            assert out.loc[i, TARGET_COL] == pytest.approx(
                out.loc[i + 1, VALUE_COL], rel=1e-6
            )


# ── TestTimeSplit ─────────────────────────────────────────────────────────────


class TestTimeSplit:
    def test_default_test_size(self, raw_df):
        train, test = time_split(raw_df)
        test_dates = pd.to_datetime(test["week_ending"], format=DATE_FMT).unique()
        assert len(test_dates) == TEST_WEEKS

    def test_train_size(self, raw_df):
        train, test = time_split(raw_df, test_weeks=4)
        train_dates = pd.to_datetime(train["week_ending"], format=DATE_FMT).unique()
        assert len(train_dates) == N_WEEKS - 4

    def test_chronological_order_no_leakage(self, raw_df):
        """Max train date must be strictly before min test date."""
        train, test = time_split(raw_df, test_weeks=4)
        max_train = pd.to_datetime(train["week_ending"], format=DATE_FMT).max()
        min_test = pd.to_datetime(test["week_ending"], format=DATE_FMT).min()
        assert max_train < min_test

    def test_no_date_overlap(self, raw_df):
        train, test = time_split(raw_df, test_weeks=4)
        train_dates = set(train["week_ending"])
        test_dates = set(test["week_ending"])
        assert train_dates.isdisjoint(test_dates)

    def test_all_rows_covered(self, raw_df):
        train, test = time_split(raw_df, test_weeks=4)
        assert len(train) + len(test) == len(raw_df)

    def test_raises_if_test_weeks_too_large(self, raw_df):
        with pytest.raises(ValueError, match="test_weeks"):
            time_split(raw_df, test_weeks=N_WEEKS + 1)


# ── TestNoDataLeakage ────────────────────────────────────────────────────────


class TestNoDataLeakage:
    def test_train_dates_strictly_before_test_dates(self, real_df):
        from src.feature_engineering import build_feature_matrix
        result = build_feature_matrix(real_df)
        train_df, test_df = result["train_df"], result["test_df"]
        max_train = pd.to_datetime(train_df["week_ending"], format=DATE_FMT).max()
        min_test = pd.to_datetime(test_df["week_ending"], format=DATE_FMT).min()
        assert max_train < min_test

    def test_lag_features_reference_past_only(self, real_df):
        """Lag-1 at week t == national_avg at week t-1 for each commodity."""
        out = build_lag_features(real_df, lags=[1])
        for sl in real_df["sl_no"].unique():
            grp = out[out["sl_no"] == sl].sort_values(
                "week_ending",
                key=lambda s: pd.to_datetime(s, format=DATE_FMT),
            ).reset_index(drop=True)
            for i in range(1, len(grp)):
                assert grp.loc[i, "national_avg_lag1"] == pytest.approx(
                    grp.loc[i - 1, VALUE_COL]
                )

    def test_target_column_not_in_feature_cols(self, real_df):
        result = build_feature_matrix(real_df)
        assert TARGET_COL not in result["feature_cols"]

    def test_rolling_mean_excludes_current_week(self):
        """Verify rolling mean at position i does NOT include value at position i."""
        df = _make_df(n_commodities=1, prices=PRICES)
        out = build_rolling_features(df, windows=[3])
        grp = out.sort_values(
            "week_ending", key=lambda s: pd.to_datetime(s, format=DATE_FMT)
        ).reset_index(drop=True)
        # At index 4: rolling_mean_3 = mean(PRICES[1], PRICES[2], PRICES[3])
        # NOT mean(PRICES[2], PRICES[3], PRICES[4])
        expected_with_current = np.mean(PRICES[2:5])
        expected_without_current = np.mean(PRICES[1:4])
        actual = grp.loc[4, "rolling_mean_3"]
        assert actual == pytest.approx(expected_without_current, rel=1e-6)
        assert actual != pytest.approx(expected_with_current, rel=1e-6)


# ── TestBuildFeatureMatrix ───────────────────────────────────────────────────


class TestBuildFeatureMatrix:
    def test_returns_expected_keys(self, real_df):
        result = build_feature_matrix(real_df)
        for key in ["X_train", "X_test", "y_train", "y_test", "feature_cols", "train_df", "test_df"]:
            assert key in result

    def test_no_nan_in_X_train(self, real_df):
        result = build_feature_matrix(real_df)
        assert not np.isnan(result["X_train"]).any()

    def test_no_nan_in_X_test(self, real_df):
        result = build_feature_matrix(real_df)
        assert not np.isnan(result["X_test"]).any()

    def test_no_inf_in_X(self, real_df):
        result = build_feature_matrix(real_df)
        assert np.isfinite(result["X_train"]).all()
        assert np.isfinite(result["X_test"]).all()

    def test_shapes_consistent(self, real_df):
        result = build_feature_matrix(real_df)
        assert result["X_train"].shape[0] == result["y_train"].shape[0]
        assert result["X_test"].shape[0] == result["y_test"].shape[0]

    def test_feature_column_count(self, real_df):
        result = build_feature_matrix(real_df)
        assert result["X_train"].shape[1] == len(result["feature_cols"])
        assert result["X_test"].shape[1] == len(result["feature_cols"])

    def test_test_has_test_weeks_distinct_weeks(self, real_df):
        result = build_feature_matrix(real_df)
        test_dates = pd.to_datetime(
            result["test_df"]["week_ending"], format=DATE_FMT
        ).unique()
        assert len(test_dates) == TEST_WEEKS

    def test_y_values_are_finite(self, real_df):
        result = build_feature_matrix(real_df)
        assert np.isfinite(result["y_train"]).all()
        assert np.isfinite(result["y_test"]).all()

    def test_commodity_code_in_feature_cols(self, real_df):
        result = build_feature_matrix(real_df)
        assert "commodity_code" in result["feature_cols"]

    def test_all_16_feature_cols_present(self, real_df):
        result = build_feature_matrix(real_df)
        assert len(result["feature_cols"]) == 16
