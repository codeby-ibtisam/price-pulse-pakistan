"""Phase 2 tests — cleaner.py."""
from __future__ import annotations

import numpy as np
import pandas as pd
import pytest

from src.cleaner import (
    DATE_GAP_THRESHOLD_DAYS,
    MAX_SPORADIC_ZEROS,
    audit_duplicates,
    audit_dtypes,
    audit_missing,
    clean,
    detect_date_gaps,
    generate_cleaning_report,
    handle_missing_prices,
    handle_zero_prices,
    standardize_types,
)
from src.data_loader import CITY_COLUMNS, DATE_COL, load_master_csv


# ---------------------------------------------------------------------------
# Fixtures
# ---------------------------------------------------------------------------

@pytest.fixture(scope="module")
def master() -> pd.DataFrame:
    return load_master_csv()


@pytest.fixture(scope="module")
def cleaned(master: pd.DataFrame) -> pd.DataFrame:
    return clean(master)


@pytest.fixture
def dirty_nulls(master: pd.DataFrame) -> pd.DataFrame:
    """Master copy with three injected NaNs across different columns."""
    df = master.copy()
    # Inject NaN at different (sl_no, week) positions for two city columns
    df.loc[df.index[0], "Islamabad_avg"] = np.nan
    df.loc[df.index[10], "Karachi_avg"] = np.nan
    df.loc[df.index[50], "national_avg"] = np.nan
    return df


@pytest.fixture
def sporadic_zeros(master: pd.DataFrame) -> pd.DataFrame:
    """Master copy with 1 injected zero for sl_no=1 in Rawalpindi_avg.

    sl_no=1 (Wheat Flour) has non-zero Rawalpindi prices in the real data,
    so a single injected zero is unambiguously sporadic.
    """
    df = master.copy()
    first_row = df[df["sl_no"] == 1].index[0]
    df.loc[first_row, "Rawalpindi_avg"] = 0.0
    return df


# ---------------------------------------------------------------------------
# audit_missing
# ---------------------------------------------------------------------------

class TestAuditMissing:
    def test_no_nulls_returns_empty(self, master: pd.DataFrame) -> None:
        result = audit_missing(master)
        assert result.empty, "Real data should have zero nulls"

    def test_injected_nulls_detected(self, dirty_nulls: pd.DataFrame) -> None:
        result = audit_missing(dirty_nulls)
        assert len(result) > 0

    def test_columns_in_report(self, dirty_nulls: pd.DataFrame) -> None:
        result = audit_missing(dirty_nulls)
        assert "null_count" in result.columns
        assert "null_pct" in result.columns

    def test_null_count_correct(self, dirty_nulls: pd.DataFrame) -> None:
        result = audit_missing(dirty_nulls)
        # We injected 1 null each into Islamabad_avg, Karachi_avg, national_avg
        assert result["null_count"].sum() == 3

    def test_pct_between_0_and_100(self, dirty_nulls: pd.DataFrame) -> None:
        result = audit_missing(dirty_nulls)
        assert (result["null_pct"] > 0).all()
        assert (result["null_pct"] <= 100).all()


# ---------------------------------------------------------------------------
# audit_duplicates
# ---------------------------------------------------------------------------

class TestAuditDuplicates:
    def test_no_duplicates_in_real_data(self, master: pd.DataFrame) -> None:
        assert audit_duplicates(master) == 0

    def test_detects_injected_duplicate(self, master: pd.DataFrame) -> None:
        df = master.copy()
        df = pd.concat([df, df.iloc[[0]]], ignore_index=True)
        assert audit_duplicates(df) == 1


# ---------------------------------------------------------------------------
# audit_dtypes
# ---------------------------------------------------------------------------

class TestAuditDtypes:
    def test_clean_data_no_mismatches(self, master: pd.DataFrame) -> None:
        result = audit_dtypes(master)
        assert result.empty, f"Unexpected type mismatches: {result}"

    def test_detects_string_price_column(self, master: pd.DataFrame) -> None:
        df = master.copy()
        df["Islamabad_avg"] = df["Islamabad_avg"].astype(str)
        result = audit_dtypes(df)
        assert "Islamabad_avg" in result["column"].values


# ---------------------------------------------------------------------------
# detect_date_gaps
# ---------------------------------------------------------------------------

class TestDetectDateGaps:
    def test_returns_list(self, master: pd.DataFrame) -> None:
        gaps = detect_date_gaps(master)
        assert isinstance(gaps, list)

    def test_finds_known_large_gaps(self, master: pd.DataFrame) -> None:
        gaps = detect_date_gaps(master)
        # PBS did not publish 4 Dec 2025, 28 May 2026 and 25 Jun 2026
        assert len(gaps) == 3

    def test_gap_days_exceed_threshold(self, master: pd.DataFrame) -> None:
        gaps = detect_date_gaps(master)
        for g in gaps:
            assert g["gap_days"] > DATE_GAP_THRESHOLD_DAYS

    def test_gap_dict_keys(self, master: pd.DataFrame) -> None:
        gaps = detect_date_gaps(master)
        for g in gaps:
            assert "from_date" in g
            assert "to_date" in g
            assert "gap_days" in g

    def test_dec_2025_gap_present(self, master: pd.DataFrame) -> None:
        gaps = detect_date_gaps(master)
        from_dates = [g["from_date"] for g in gaps]
        # 2025-11-27 → 2025-12-11 = 14 days (4 Dec not published)
        assert pd.Timestamp("2025-11-27") in from_dates

    def test_jun_2026_gap_present(self, master: pd.DataFrame) -> None:
        gaps = detect_date_gaps(master)
        from_dates = [g["from_date"] for g in gaps]
        # 2026-06-18 → 2026-07-02 = 14 days (25 Jun not published)
        assert pd.Timestamp("2026-06-18") in from_dates

    def test_custom_threshold(self, master: pd.DataFrame) -> None:
        # With threshold=6, 7-day regular gaps should also appear
        gaps_strict = detect_date_gaps(master, threshold_days=6)
        gaps_default = detect_date_gaps(master)
        assert len(gaps_strict) > len(gaps_default)


# ---------------------------------------------------------------------------
# handle_missing_prices
# ---------------------------------------------------------------------------

class TestHandleMissingPrices:
    def test_shape_preserved(self, dirty_nulls: pd.DataFrame) -> None:
        result = handle_missing_prices(dirty_nulls)
        assert result.shape == dirty_nulls.shape

    def test_null_count_reduced(self, dirty_nulls: pd.DataFrame) -> None:
        result = handle_missing_prices(dirty_nulls)
        assert result.isnull().sum().sum() < dirty_nulls.isnull().sum().sum()

    def test_no_nulls_remain_for_mid_series(self, master: pd.DataFrame) -> None:
        df = master.copy()
        # Inject NaN in the middle of sl_no=1's Islamabad series
        mid_idx = df[df["sl_no"] == 1].index[8]
        df.loc[mid_idx, "Islamabad_avg"] = np.nan
        result = handle_missing_prices(df)
        assert result.loc[mid_idx, "Islamabad_avg"] != np.nan
        assert not pd.isnull(result.loc[mid_idx, "Islamabad_avg"])

    def test_returns_copy(self, dirty_nulls: pd.DataFrame) -> None:
        result = handle_missing_prices(dirty_nulls)
        # Original should still have NaNs
        assert dirty_nulls.isnull().sum().sum() > 0
        # Result should have fewer
        assert result.isnull().sum().sum() < dirty_nulls.isnull().sum().sum()


# ---------------------------------------------------------------------------
# handle_zero_prices
# ---------------------------------------------------------------------------

class TestHandleZeroPrices:
    def test_genuine_zeros_preserved(self, master: pd.DataFrame) -> None:
        """sl_no=3 has all 16 weeks zero in Gujranwala/Sialkot/Lahore."""
        result = handle_zero_prices(master)
        for col in ["Gujranwala_avg", "Sialkot_avg", "Lahore_avg"]:
            sl3 = result[result["sl_no"] == 3][col]
            assert (sl3 == 0).all(), f"Genuine zeros in {col} were altered"

    def test_sporadic_zero_replaced(self, sporadic_zeros: pd.DataFrame) -> None:
        first_row = sporadic_zeros[sporadic_zeros["sl_no"] == 1].index[0]
        assert sporadic_zeros.loc[first_row, "Rawalpindi_avg"] == 0.0
        result = handle_zero_prices(sporadic_zeros)
        assert result.loc[first_row, "Rawalpindi_avg"] != 0.0

    def test_sporadic_zero_filled_not_nan(self, sporadic_zeros: pd.DataFrame) -> None:
        result = handle_zero_prices(sporadic_zeros)
        first_row = sporadic_zeros[sporadic_zeros["sl_no"] == 1].index[0]
        assert not pd.isnull(result.loc[first_row, "Rawalpindi_avg"])

    def test_shape_preserved(self, master: pd.DataFrame) -> None:
        result = handle_zero_prices(master)
        assert result.shape == master.shape

    def test_returns_copy(self, master: pd.DataFrame) -> None:
        result = handle_zero_prices(master)
        result.loc[result.index[0], "Islamabad_avg"] = -1.0
        original = handle_zero_prices(master)
        assert (original["Islamabad_avg"] >= 0).all()


# ---------------------------------------------------------------------------
# standardize_types
# ---------------------------------------------------------------------------

class TestStandardizeTypes:
    def test_price_cols_are_float64(self, master: pd.DataFrame) -> None:
        result = standardize_types(master)
        for col in CITY_COLUMNS + ["national_avg"]:
            assert result[col].dtype == np.float64, f"{col} not float64"

    def test_sl_no_is_int64(self, master: pd.DataFrame) -> None:
        result = standardize_types(master)
        assert result["sl_no"].dtype == np.int64

    def test_date_col_is_datetime(self, master: pd.DataFrame) -> None:
        result = standardize_types(master)
        assert pd.api.types.is_datetime64_any_dtype(result[DATE_COL])


# ---------------------------------------------------------------------------
# generate_cleaning_report
# ---------------------------------------------------------------------------

class TestGenerateCleaningReport:
    REQUIRED_KEYS = {
        "rows_before", "rows_after", "nulls_before", "nulls_after",
        "zeros_before", "zeros_after", "types_changed", "date_gaps",
    }

    def test_required_keys_present(self, master: pd.DataFrame, cleaned: pd.DataFrame) -> None:
        report = generate_cleaning_report(master, cleaned)
        missing = self.REQUIRED_KEYS - report.keys()
        assert not missing, f"Missing keys: {missing}"

    def test_rows_unchanged(self, master: pd.DataFrame, cleaned: pd.DataFrame) -> None:
        report = generate_cleaning_report(master, cleaned)
        assert report["rows_before"] == report["rows_after"] == len(master)

    def test_nulls_after_le_nulls_before(self, master: pd.DataFrame, cleaned: pd.DataFrame) -> None:
        report = generate_cleaning_report(master, cleaned)
        assert report["nulls_after"] <= report["nulls_before"]

    def test_date_gaps_is_list(self, master: pd.DataFrame, cleaned: pd.DataFrame) -> None:
        report = generate_cleaning_report(master, cleaned)
        assert isinstance(report["date_gaps"], list)

    def test_types_changed_is_list(self, master: pd.DataFrame, cleaned: pd.DataFrame) -> None:
        report = generate_cleaning_report(master, cleaned)
        assert isinstance(report["types_changed"], list)


# ---------------------------------------------------------------------------
# clean (full pipeline)
# ---------------------------------------------------------------------------

class TestCleanPipeline:
    def test_shape_preserved(self, master: pd.DataFrame, cleaned: pd.DataFrame) -> None:
        assert cleaned.shape == master.shape

    def test_no_duplicates(self, cleaned: pd.DataFrame) -> None:
        assert audit_duplicates(cleaned) == 0

    def test_dtypes_correct(self, cleaned: pd.DataFrame) -> None:
        mismatches = audit_dtypes(cleaned)
        assert mismatches.empty, f"Type mismatches after clean(): {mismatches}"

    def test_genuine_zeros_intact(self, cleaned: pd.DataFrame) -> None:
        for col in ["Gujranwala_avg", "Sialkot_avg", "Lahore_avg"]:
            sl3 = cleaned[cleaned["sl_no"] == 3][col]
            assert (sl3 == 0).all()

    def test_returns_copy(self, master: pd.DataFrame) -> None:
        result = clean(master)
        result.loc[result.index[0], "national_avg"] = -999.0
        result2 = clean(master)
        assert result2.loc[result2.index[0], "national_avg"] != -999.0
