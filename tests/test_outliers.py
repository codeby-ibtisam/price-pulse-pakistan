"""Phase 3 tests — outliers.py"""
from __future__ import annotations

import numpy as np
import pandas as pd
import pytest

from src.outliers import (
    IQR_K,
    MOD_ZSCORE_THRESHOLD,
    VALID_CLASSIFICATIONS,
    VALID_TREATMENTS,
    ZSCORE_THRESHOLD,
    classify_outlier,
    detect_all,
    detect_iqr,
    detect_modified_zscore,
    detect_zscore,
    median_replace_series,
    summary_report,
    treat_outliers,
    winsorize_series,
)
from src.data_loader import load_master_csv
from src.cleaner import clean

# ---------------------------------------------------------------------------
# Shared fixtures
# ---------------------------------------------------------------------------

KNOWN_OUTLIER_LIST = [1.0, 2.0, 3.0, 4.0, 5.0, 100.0]
KNOWN_SERIES = pd.Series(KNOWN_OUTLIER_LIST)
NORMAL_SERIES = pd.Series([10.0, 11.0, 10.5, 10.8, 11.2, 10.3, 10.9, 10.7,
                            11.0, 10.4, 10.6, 10.8, 11.1, 10.2, 10.9, 10.5])


@pytest.fixture(scope="module")
def cleaned_df() -> pd.DataFrame:
    return clean(load_master_csv())


@pytest.fixture(scope="module")
def detected_df(cleaned_df: pd.DataFrame) -> pd.DataFrame:
    return detect_all(cleaned_df)


@pytest.fixture(scope="module")
def treated_df(detected_df: pd.DataFrame) -> pd.DataFrame:
    return treat_outliers(detected_df)


# ---------------------------------------------------------------------------
# detect_iqr
# ---------------------------------------------------------------------------

class TestDetectIQR:
    def test_flags_known_outlier(self) -> None:
        flags = detect_iqr(KNOWN_SERIES)
        assert flags.iloc[-1], "100.0 must be flagged as IQR outlier"

    def test_does_not_flag_normal_values(self) -> None:
        flags = detect_iqr(KNOWN_SERIES)
        assert not flags.iloc[0], "1.0 should not be flagged"
        assert not flags.iloc[2], "3.0 should not be flagged"

    def test_near_normal_series_low_flag_rate(self) -> None:
        flags = detect_iqr(NORMAL_SERIES)
        assert flags.sum() == 0, "Normal-ish series should produce no IQR flags"

    def test_returns_boolean_series(self) -> None:
        flags = detect_iqr(KNOWN_SERIES)
        assert flags.dtype == bool

    def test_preserves_index(self) -> None:
        s = KNOWN_SERIES.rename(lambda i: i * 10)
        flags = detect_iqr(s)
        assert list(flags.index) == list(s.index)

    def test_degenerate_constant_series_no_flags(self) -> None:
        s = pd.Series([5.0] * 16)
        assert detect_iqr(s).sum() == 0

    def test_custom_k_stricter(self) -> None:
        # k=3.0 (far-outlier fence) should flag fewer than k=1.5
        s = pd.Series([1.0, 2.0, 3.0, 4.0, 5.0, 20.0])
        flags_default = detect_iqr(s, k=1.5)
        flags_strict = detect_iqr(s, k=3.0)
        assert flags_default.sum() >= flags_strict.sum()


# ---------------------------------------------------------------------------
# detect_zscore
# ---------------------------------------------------------------------------

class TestDetectZscore:
    def test_flags_known_outlier(self) -> None:
        # Use a 16-point series so the outlier isn't masked by its own inflation
        # of std.  With 15 values near 10 and one at 100, z(100) ≈ 3.7 > 3.0.
        s = pd.Series([10.0] * 15 + [100.0])
        flags = detect_zscore(s)
        assert flags.iloc[-1], "100.0 must be flagged by z-score"

    def test_near_normal_no_flags(self) -> None:
        flags = detect_zscore(NORMAL_SERIES)
        assert flags.sum() == 0

    def test_returns_boolean_series(self) -> None:
        assert detect_zscore(KNOWN_SERIES).dtype == bool

    def test_constant_series_no_flags(self) -> None:
        assert detect_zscore(pd.Series([5.0] * 16)).sum() == 0

    def test_custom_threshold(self) -> None:
        # Lowering threshold catches more
        flags_strict = detect_zscore(KNOWN_SERIES, threshold=1.0)
        flags_default = detect_zscore(KNOWN_SERIES, threshold=ZSCORE_THRESHOLD)
        assert flags_strict.sum() >= flags_default.sum()


# ---------------------------------------------------------------------------
# detect_modified_zscore
# ---------------------------------------------------------------------------

class TestDetectModifiedZscore:
    def test_works_on_n16_without_error(self) -> None:
        s = pd.Series(np.random.default_rng(42).normal(100, 5, 16))
        result = detect_modified_zscore(s)
        assert len(result) == 16

    def test_flags_known_outlier(self) -> None:
        flags = detect_modified_zscore(KNOWN_SERIES)
        assert flags.iloc[-1], "100.0 must be flagged by modified z-score"

    def test_near_normal_low_flags(self) -> None:
        flags = detect_modified_zscore(NORMAL_SERIES)
        assert flags.sum() == 0

    def test_returns_boolean_series(self) -> None:
        assert detect_modified_zscore(KNOWN_SERIES).dtype == bool

    def test_constant_series_no_flags(self) -> None:
        assert detect_modified_zscore(pd.Series([5.0] * 16)).sum() == 0

    def test_resistant_to_masking_effect(self) -> None:
        # [1,2,3,4,5,100]: the outlier inflates std so z(100)≈2.04 < 3.0 (masked).
        # Modified z-score uses MAD, which is resistant → it still flags 100.
        s = KNOWN_SERIES  # [1,2,3,4,5,100]
        assert not detect_zscore(s).iloc[-1], "z-score should miss masked outlier"
        assert detect_modified_zscore(s).iloc[-1], "modified z-score must catch it"


# ---------------------------------------------------------------------------
# detect_all (DataFrame-level)
# ---------------------------------------------------------------------------

class TestDetectAll:
    def test_adds_three_flag_columns(self, detected_df: pd.DataFrame) -> None:
        for col in ("outlier_iqr", "outlier_zscore", "outlier_modz"):
            assert col in detected_df.columns, f"Missing column: {col}"

    def test_flag_columns_are_bool(self, detected_df: pd.DataFrame) -> None:
        for col in ("outlier_iqr", "outlier_zscore", "outlier_modz"):
            assert detected_df[col].dtype == bool

    def test_shape_preserved(self, cleaned_df: pd.DataFrame, detected_df: pd.DataFrame) -> None:
        assert detected_df.shape[0] == cleaned_df.shape[0]

    def test_returns_copy(self, cleaned_df: pd.DataFrame) -> None:
        result = detect_all(cleaned_df)
        result.loc[result.index[0], "outlier_iqr"] = True
        # Re-running on same df should not carry over mutations
        result2 = detect_all(cleaned_df)
        # Both results are independent copies — no shared state
        assert "outlier_iqr" not in cleaned_df.columns

    def test_iqr_finds_real_outliers(self, detected_df: pd.DataFrame) -> None:
        # We know ≥ 22 commodities have IQR outliers in national_avg
        assert detected_df["outlier_iqr"].sum() > 0

    def test_modz_finds_outliers(self, detected_df: pd.DataFrame) -> None:
        assert detected_df["outlier_modz"].sum() > 0


# ---------------------------------------------------------------------------
# winsorize_series
# ---------------------------------------------------------------------------

class TestWinsorize:
    def test_caps_upper_outlier(self) -> None:
        result = winsorize_series(KNOWN_SERIES)
        q1, q3 = KNOWN_SERIES.quantile(0.25), KNOWN_SERIES.quantile(0.75)
        upper = q3 + IQR_K * (q3 - q1)
        assert result.max() <= upper + 1e-9

    def test_shape_preserved(self) -> None:
        result = winsorize_series(KNOWN_SERIES)
        assert len(result) == len(KNOWN_SERIES)

    def test_index_preserved(self) -> None:
        s = KNOWN_SERIES.rename(lambda i: i * 10)
        result = winsorize_series(s)
        assert list(result.index) == list(s.index)

    def test_non_outlier_values_unchanged(self) -> None:
        result = winsorize_series(KNOWN_SERIES)
        # Values 1–5 are within the fence; 100 gets capped
        for i in range(5):
            assert result.iloc[i] == pytest.approx(KNOWN_SERIES.iloc[i])

    def test_constant_series_unchanged(self) -> None:
        s = pd.Series([5.0] * 16)
        result = winsorize_series(s)
        pd.testing.assert_series_equal(result, s)

    def test_no_rows_removed(self) -> None:
        result = winsorize_series(KNOWN_SERIES)
        assert len(result) == len(KNOWN_SERIES)


# ---------------------------------------------------------------------------
# median_replace_series
# ---------------------------------------------------------------------------

class TestMedianReplace:
    def test_replaces_flagged_with_median(self) -> None:
        flags = detect_iqr(KNOWN_SERIES)
        result = median_replace_series(KNOWN_SERIES, flags)
        assert result.iloc[-1] == pytest.approx(KNOWN_SERIES.median())

    def test_unflagged_values_unchanged(self) -> None:
        flags = detect_iqr(KNOWN_SERIES)
        result = median_replace_series(KNOWN_SERIES, flags)
        for i in range(len(KNOWN_SERIES)):
            if not flags.iloc[i]:
                assert result.iloc[i] == pytest.approx(KNOWN_SERIES.iloc[i])

    def test_shape_preserved(self) -> None:
        flags = detect_iqr(KNOWN_SERIES)
        result = median_replace_series(KNOWN_SERIES, flags)
        assert len(result) == len(KNOWN_SERIES)


# ---------------------------------------------------------------------------
# classify_outlier
# ---------------------------------------------------------------------------

class TestClassifyOutlier:
    def test_returns_valid_string(self) -> None:
        for sl_no in [1, 16, 22, 47, 51]:
            result = classify_outlier(sl_no, deviation_pct=30.0)
            assert result in VALID_CLASSIFICATIONS, \
                f"classify_outlier({sl_no}) returned invalid '{result}'"

    def test_vegetable_returns_seasonal_spike(self) -> None:
        for sl_no in [16, 21, 22, 23]:
            assert classify_outlier(sl_no, 50.0) == "seasonal_spike"

    def test_fuel_returns_structural_break(self) -> None:
        for sl_no in [41, 43, 47, 48]:
            assert classify_outlier(sl_no, 20.0) == "structural_break"

    def test_tiny_deviation_returns_data_error(self) -> None:
        # |deviation| < 2 % for a non-special commodity → data_error
        result = classify_outlier(sl_no=1, deviation_pct=1.0)
        assert result == "data_error"

    def test_large_deviation_staple_returns_genuine_shock(self) -> None:
        result = classify_outlier(sl_no=1, deviation_pct=15.0)
        assert result == "genuine_shock"

    def test_all_four_categories_reachable(self) -> None:
        seen = {
            classify_outlier(22, 50.0),   # seasonal_spike
            classify_outlier(47, 20.0),   # structural_break
            classify_outlier(1, 1.0),     # data_error
            classify_outlier(1, 15.0),    # genuine_shock
        }
        assert seen == VALID_CLASSIFICATIONS


# ---------------------------------------------------------------------------
# treat_outliers
# ---------------------------------------------------------------------------

class TestTreatOutliers:
    def test_shape_preserved(self, cleaned_df: pd.DataFrame, treated_df: pd.DataFrame) -> None:
        assert treated_df.shape[0] == cleaned_df.shape[0]

    def test_treatment_column_present(self, treated_df: pd.DataFrame) -> None:
        assert "treatment" in treated_df.columns

    def test_classification_column_present(self, treated_df: pd.DataFrame) -> None:
        assert "outlier_classification" in treated_df.columns

    def test_treatment_values_valid(self, treated_df: pd.DataFrame) -> None:
        bad = set(treated_df["treatment"].unique()) - VALID_TREATMENTS
        assert not bad, f"Invalid treatment values: {bad}"

    def test_classification_values_valid(self, treated_df: pd.DataFrame) -> None:
        valid_with_none = VALID_CLASSIFICATIONS | {"none"}
        bad = set(treated_df["outlier_classification"].unique()) - valid_with_none
        assert not bad, f"Invalid classification values: {bad}"

    def test_genuine_shock_kept(self, treated_df: pd.DataFrame) -> None:
        kept = treated_df[treated_df["outlier_classification"] == "genuine_shock"]["treatment"]
        assert (kept == "keep").all()

    def test_seasonal_spike_kept(self, treated_df: pd.DataFrame) -> None:
        kept = treated_df[treated_df["outlier_classification"] == "seasonal_spike"]["treatment"]
        assert (kept == "keep").all()

    def test_structural_break_kept(self, treated_df: pd.DataFrame) -> None:
        kept = treated_df[treated_df["outlier_classification"] == "structural_break"]["treatment"]
        assert (kept == "keep").all()

    def test_data_errors_winsorized(self, treated_df: pd.DataFrame) -> None:
        # Any row classified data_error must have treatment == winsorize
        errs = treated_df[treated_df["outlier_classification"] == "data_error"]["treatment"]
        assert (errs == "winsorize").all()

    def test_returns_copy(self, detected_df: pd.DataFrame) -> None:
        result = treat_outliers(detected_df)
        assert "treatment" not in detected_df.columns


# ---------------------------------------------------------------------------
# summary_report
# ---------------------------------------------------------------------------

class TestSummaryReport:
    def test_one_row_per_commodity(self, cleaned_df: pd.DataFrame) -> None:
        report = summary_report(cleaned_df)
        assert len(report) == cleaned_df["sl_no"].nunique()

    def test_required_columns(self, cleaned_df: pd.DataFrame) -> None:
        report = summary_report(cleaned_df)
        for col in ("sl_no", "description", "iqr_count", "zscore_count",
                    "modz_count", "classification", "treatment"):
            assert col in report.columns

    def test_counts_are_non_negative(self, cleaned_df: pd.DataFrame) -> None:
        report = summary_report(cleaned_df)
        assert (report["iqr_count"] >= 0).all()
        assert (report["zscore_count"] >= 0).all()
        assert (report["modz_count"] >= 0).all()

    def test_classification_values_valid(self, cleaned_df: pd.DataFrame) -> None:
        report = summary_report(cleaned_df)
        valid = VALID_CLASSIFICATIONS | {"none"}
        bad = set(report["classification"].unique()) - valid
        assert not bad, f"Unexpected classification values: {bad}"
