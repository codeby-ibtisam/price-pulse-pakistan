# Tests for src/statistical_tests.py — Phase 5
from __future__ import annotations

import numpy as np
import pandas as pd
import pytest

from src.statistical_tests import (
    format_result,
    shapiro_wilk_test,
    dagostino_pearson_test,
    plot_qq,
    adf_test,
    kpss_test,
    plot_acf_pacf,
    ljung_box_test,
    run_normality_suite,
    run_stationarity_suite,
)

RNG = np.random.default_rng(42)

# ---------------------------------------------------------------------------
# Fixtures
# ---------------------------------------------------------------------------

@pytest.fixture()
def normal_series() -> pd.Series:
    """n=50 draw from N(0,1) — should pass normality tests."""
    return pd.Series(RNG.standard_normal(50))


@pytest.fixture()
def non_normal_series() -> pd.Series:
    """Heavily right-skewed exponential — should fail normality tests."""
    return pd.Series(RNG.exponential(scale=1.0, size=200))


@pytest.fixture()
def stationary_series() -> pd.Series:
    """White noise — stationary by construction."""
    return pd.Series(RNG.standard_normal(100))


@pytest.fixture()
def random_walk() -> pd.Series:
    """Cumulative sum of white noise — non-stationary unit root."""
    return pd.Series(np.cumsum(RNG.standard_normal(200)))


@pytest.fixture()
def short_series() -> pd.Series:
    """n=16 mimicking our actual PBS weekly data length."""
    return pd.Series(RNG.standard_normal(16))


# ---------------------------------------------------------------------------
# format_result
# ---------------------------------------------------------------------------

class TestFormatResult:
    REQUIRED_KEYS = {
        "test_name", "statistic", "p_value", "alpha",
        "reject_h0", "conclusion", "h0", "h1", "interpretation",
    }

    def test_returns_all_required_keys(self):
        res = format_result("DummyTest", 1.5, 0.03)
        assert self.REQUIRED_KEYS.issubset(res.keys())

    def test_rejects_when_p_below_alpha(self):
        res = format_result("T", 2.0, 0.01, alpha=0.05)
        assert res["reject_h0"] is True
        assert res["conclusion"] == "Reject H0"

    def test_fails_to_reject_when_p_above_alpha(self):
        res = format_result("T", 0.5, 0.80, alpha=0.05)
        assert res["reject_h0"] is False
        assert res["conclusion"] == "Fail to reject H0"

    def test_extra_keys_merged(self):
        res = format_result("T", 1.0, 0.5, extra={"cv": {"5%": -3.0}})
        assert "cv" in res

    def test_interpretation_contains_test_name(self):
        res = format_result("MyTest", 1.0, 0.5)
        assert "MyTest" in res["interpretation"]


# ---------------------------------------------------------------------------
# Shapiro-Wilk
# ---------------------------------------------------------------------------

class TestShapiroWilk:
    def test_normal_data_fails_to_reject(self, normal_series):
        res = shapiro_wilk_test(normal_series)
        # Normal data → p > 0.05 → fail to reject H0
        assert res["reject_h0"] is False

    def test_non_normal_rejects(self, non_normal_series):
        res = shapiro_wilk_test(non_normal_series)
        assert res["reject_h0"] is True

    def test_returns_required_keys(self, short_series):
        res = shapiro_wilk_test(short_series)
        assert {"statistic", "p_value", "reject_h0", "interpretation"}.issubset(res.keys())

    def test_handles_n16_without_error(self, short_series):
        res = shapiro_wilk_test(short_series)
        assert isinstance(res["statistic"], float)

    def test_statistic_in_unit_interval(self, normal_series):
        res = shapiro_wilk_test(normal_series)
        assert 0.0 <= res["statistic"] <= 1.0

    def test_drops_nans(self):
        s = pd.Series([1.0, np.nan, 2.0, np.nan, 3.0] * 6)
        res = shapiro_wilk_test(s)
        assert res["p_value"] >= 0.0


# ---------------------------------------------------------------------------
# D'Agostino-Pearson
# ---------------------------------------------------------------------------

class TestDAgostinoPearson:
    def test_normal_fails_to_reject(self, normal_series):
        res = dagostino_pearson_test(normal_series)
        assert res["reject_h0"] is False

    def test_non_normal_rejects(self, non_normal_series):
        res = dagostino_pearson_test(non_normal_series)
        assert res["reject_h0"] is True

    def test_returns_required_keys(self, short_series):
        res = dagostino_pearson_test(short_series)
        assert {"statistic", "p_value", "reject_h0"}.issubset(res.keys())

    def test_test_name_correct(self, normal_series):
        res = dagostino_pearson_test(normal_series)
        assert "D'Agostino" in res["test_name"]

    def test_handles_n16_without_error(self, short_series):
        # n=16 is below the recommended minimum; function should still run
        res = dagostino_pearson_test(short_series)
        assert isinstance(res["p_value"], float)


# ---------------------------------------------------------------------------
# Q-Q plot
# ---------------------------------------------------------------------------

class TestPlotQQ:
    def test_saves_file(self, tmp_path, normal_series):
        out = plot_qq(normal_series, save_path=tmp_path / "qq.png")
        assert out is not None and out.exists()

    def test_returns_none_when_no_save(self, normal_series):
        result = plot_qq(normal_series)
        assert result is None

    def test_handles_short_series(self, short_series, tmp_path):
        out = plot_qq(short_series, save_path=tmp_path / "qq_short.png")
        assert out.exists()


# ---------------------------------------------------------------------------
# ADF test
# ---------------------------------------------------------------------------

class TestADFTest:
    def test_stationary_rejects_unit_root(self, stationary_series):
        res = adf_test(stationary_series)
        assert res["reject_h0"] is True

    def test_random_walk_fails_to_reject(self, random_walk):
        res = adf_test(random_walk)
        assert res["reject_h0"] is False

    def test_returns_critical_values(self, stationary_series):
        res = adf_test(stationary_series)
        assert "critical_values" in res
        assert "5%" in res["critical_values"]

    def test_handles_n16_without_error(self, short_series):
        res = adf_test(short_series)
        assert isinstance(res["statistic"], float)

    def test_required_keys_present(self, stationary_series):
        res = adf_test(stationary_series)
        assert {"statistic", "p_value", "reject_h0", "conclusion"}.issubset(res.keys())


# ---------------------------------------------------------------------------
# KPSS test
# ---------------------------------------------------------------------------

class TestKPSSTest:
    def test_stationary_fails_to_reject_h0(self, stationary_series):
        # H0 of KPSS is stationarity; white noise should NOT reject
        res = kpss_test(stationary_series)
        assert not res["reject_h0"]

    def test_random_walk_rejects_h0(self, random_walk):
        res = kpss_test(random_walk)
        assert res["reject_h0"]

    def test_returns_critical_values(self, stationary_series):
        res = kpss_test(stationary_series)
        assert "critical_values" in res

    def test_handles_n16_without_error(self, short_series):
        res = kpss_test(short_series)
        assert isinstance(res["statistic"], float)

    def test_test_name_is_kpss(self, stationary_series):
        res = kpss_test(stationary_series)
        assert res["test_name"] == "KPSS"


# ---------------------------------------------------------------------------
# ACF / PACF plot
# ---------------------------------------------------------------------------

class TestPlotACFPACF:
    def test_saves_file(self, tmp_path, stationary_series):
        out = plot_acf_pacf(stationary_series, lags=8,
                            save_path=tmp_path / "acf_pacf.png")
        assert out is not None and out.exists()

    def test_returns_none_without_save(self, stationary_series):
        result = plot_acf_pacf(stationary_series, lags=8)
        assert result is None

    def test_handles_n16_small_lags(self, short_series, tmp_path):
        out = plot_acf_pacf(short_series, lags=6,
                            save_path=tmp_path / "acf_short.png")
        assert out.exists()


# ---------------------------------------------------------------------------
# Ljung-Box test
# ---------------------------------------------------------------------------

class TestLjungBoxTest:
    def test_returns_dataframe(self, stationary_series):
        lb = ljung_box_test(stationary_series)
        assert isinstance(lb, pd.DataFrame)

    def test_expected_columns_present(self, stationary_series):
        lb = ljung_box_test(stationary_series)
        assert {"lb_stat", "lb_pvalue", "reject_h0"}.issubset(lb.columns)

    def test_white_noise_mostly_fails_to_reject(self, stationary_series):
        lb = ljung_box_test(stationary_series, lags=[1, 2, 4])
        # White noise should not show significant autocorrelation at most lags
        assert lb["reject_h0"].sum() <= 2

    def test_autocorrelated_series_rejects(self):
        # AR(1) with high coefficient → strong autocorrelation
        n = 100
        y = np.zeros(n)
        rng = np.random.default_rng(0)
        for t in range(1, n):
            y[t] = 0.9 * y[t - 1] + rng.standard_normal()
        lb = ljung_box_test(pd.Series(y), lags=[1, 2, 4])
        assert lb["reject_h0"].any()

    def test_custom_lags_respected(self, stationary_series):
        lb = ljung_box_test(stationary_series, lags=[1, 3])
        assert len(lb) == 2

    def test_handles_n16_without_error(self, short_series):
        lb = ljung_box_test(short_series, lags=[1, 2])
        assert len(lb) == 2


# ---------------------------------------------------------------------------
# Convenience suites
# ---------------------------------------------------------------------------

class TestRunNormalitySuite:
    def test_returns_both_keys(self, normal_series):
        result = run_normality_suite(normal_series)
        assert "shapiro" in result and "dagostino" in result

    def test_each_is_format_result_dict(self, normal_series):
        result = run_normality_suite(normal_series)
        for key in ("shapiro", "dagostino"):
            assert "reject_h0" in result[key]


class TestRunStationaritySuite:
    def test_returns_adf_kpss_verdict(self, stationary_series):
        result = run_stationarity_suite(stationary_series)
        assert {"adf", "kpss", "verdict"}.issubset(result.keys())

    def test_stationary_verdict_for_white_noise(self, stationary_series):
        result = run_stationarity_suite(stationary_series)
        assert result["verdict"] == "stationary"

    def test_nonstationary_verdict_for_random_walk(self, random_walk):
        result = run_stationarity_suite(random_walk)
        assert result["verdict"] == "non-stationary"

    def test_verdict_is_valid_string(self, short_series):
        result = run_stationarity_suite(short_series)
        assert result["verdict"] in {"stationary", "non-stationary",
                                     "trend-stationary", "inconclusive"}
