"""Phase 1 tests — data_loader.py structural validation."""
from __future__ import annotations

import pandas as pd
import pytest

from src.data_loader import (
    CITY_COLUMNS,
    EXPECTED_COMMODITIES,
    EXPECTED_WEEKS,
    REQUIRED_COLUMNS,
    filter_by_city,
    filter_by_commodity,
    get_city_columns,
    get_commodity_list,
    load_master_csv,
    load_metadata,
    load_weekly_index,
)

# ---------------------------------------------------------------------------
# Fixtures
# ---------------------------------------------------------------------------

@pytest.fixture(scope="module")
def master() -> pd.DataFrame:
    return load_master_csv()


@pytest.fixture(scope="module")
def weekly(master: pd.DataFrame) -> pd.DataFrame:
    return load_weekly_index(master_df=master, rebuild=True)


@pytest.fixture(scope="module")
def metadata(master: pd.DataFrame) -> dict:
    return load_metadata(master_df=master, rebuild=True)


# ---------------------------------------------------------------------------
# Master CSV tests
# ---------------------------------------------------------------------------

class TestMasterCSV:
    def test_row_count(self, master: pd.DataFrame) -> None:
        assert len(master) == EXPECTED_WEEKS * EXPECTED_COMMODITIES  # 816

    def test_column_count(self, master: pd.DataFrame) -> None:
        assert len(master.columns) == len(REQUIRED_COLUMNS)

    def test_required_columns_present(self, master: pd.DataFrame) -> None:
        missing = [c for c in REQUIRED_COLUMNS if c not in master.columns]
        assert missing == [], f"Missing columns: {missing}"

    def test_seventeen_city_columns(self, master: pd.DataFrame) -> None:
        city_cols_in_df = [c for c in master.columns if c.endswith("_avg") and c != "national_avg"]
        assert len(city_cols_in_df) == 17

    def test_dates_are_datetime(self, master: pd.DataFrame) -> None:
        assert pd.api.types.is_datetime64_any_dtype(master["week_ending"])

    def test_dates_sorted_ascending(self, master: pd.DataFrame) -> None:
        # Within each commodity the dates should be non-decreasing
        for _, grp in master.groupby("sl_no"):
            assert grp["week_ending"].is_monotonic_increasing

    def test_no_duplicate_week_commodity_pairs(self, master: pd.DataFrame) -> None:
        dupes = master.duplicated(["week_ending", "sl_no"]).sum()
        assert dupes == 0

    def test_unique_week_count(self, master: pd.DataFrame) -> None:
        assert master["week_ending"].nunique() == EXPECTED_WEEKS

    def test_unique_commodity_count(self, master: pd.DataFrame) -> None:
        assert master["sl_no"].nunique() == EXPECTED_COMMODITIES

    def test_sl_no_range(self, master: pd.DataFrame) -> None:
        assert master["sl_no"].min() == 1
        assert master["sl_no"].max() == EXPECTED_COMMODITIES

    def test_price_columns_are_float(self, master: pd.DataFrame) -> None:
        for col in CITY_COLUMNS + ["national_avg"]:
            assert pd.api.types.is_float_dtype(master[col]), f"{col} is not float"

    def test_returns_copy(self) -> None:
        df1 = load_master_csv()
        df2 = load_master_csv()
        df1.loc[0, "national_avg"] = -999.0
        assert df2.loc[0, "national_avg"] != -999.0


# ---------------------------------------------------------------------------
# Weekly index tests
# ---------------------------------------------------------------------------

class TestWeeklyIndex:
    def test_row_count(self, weekly: pd.DataFrame) -> None:
        assert len(weekly) == EXPECTED_WEEKS

    def test_columns(self, weekly: pd.DataFrame) -> None:
        assert "week_ending" in weekly.columns
        assert "spi_index" in weekly.columns

    def test_sorted_ascending(self, weekly: pd.DataFrame) -> None:
        assert weekly["week_ending"].is_monotonic_increasing

    def test_spi_index_positive(self, weekly: pd.DataFrame) -> None:
        assert (weekly["spi_index"] > 0).all()


# ---------------------------------------------------------------------------
# Metadata tests
# ---------------------------------------------------------------------------

class TestMetadata:
    def test_commodity_count(self, metadata: dict) -> None:
        assert len(metadata["commodities"]) == EXPECTED_COMMODITIES

    def test_city_count(self, metadata: dict) -> None:
        assert len(metadata["cities"]) == 17

    def test_week_count(self, metadata: dict) -> None:
        assert len(metadata["weeks"]) == EXPECTED_WEEKS

    def test_commodity_keys(self, metadata: dict) -> None:
        for item in metadata["commodities"]:
            assert "sl_no" in item
            assert "description" in item
            assert "unit" in item


# ---------------------------------------------------------------------------
# Helper accessor tests
# ---------------------------------------------------------------------------

class TestHelpers:
    def test_get_city_columns_length(self) -> None:
        assert len(get_city_columns()) == 17

    def test_get_city_columns_returns_copy(self) -> None:
        cols = get_city_columns()
        cols.append("FAKE")
        assert "FAKE" not in get_city_columns()

    def test_get_commodity_list_shape(self, master: pd.DataFrame) -> None:
        cdf = get_commodity_list(master)
        assert len(cdf) == EXPECTED_COMMODITIES
        assert list(cdf.columns) == ["sl_no", "description", "unit"]

    def test_filter_by_commodity_row_count(self, master: pd.DataFrame) -> None:
        for sl_no in [1, 25, 51]:
            result = filter_by_commodity(master, sl_no)
            assert len(result) == EXPECTED_WEEKS, f"sl_no={sl_no} returned {len(result)} rows"

    def test_filter_by_commodity_sorted(self, master: pd.DataFrame) -> None:
        result = filter_by_commodity(master, 1)
        assert result["week_ending"].is_monotonic_increasing

    def test_filter_by_commodity_invalid_raises(self, master: pd.DataFrame) -> None:
        with pytest.raises(ValueError, match="sl_no 999"):
            filter_by_commodity(master, 999)

    def test_filter_by_city_columns(self, master: pd.DataFrame) -> None:
        result = filter_by_city(master, "Karachi")
        assert "Karachi_avg" in result.columns
        assert "week_ending" in result.columns

    def test_filter_by_city_invalid_raises(self, master: pd.DataFrame) -> None:
        with pytest.raises(ValueError, match="InvalidCity_avg"):
            filter_by_city(master, "InvalidCity")

    def test_filter_returns_copy(self, master: pd.DataFrame) -> None:
        result = filter_by_commodity(master, 1)
        result.loc[result.index[0], "national_avg"] = -1.0
        original = filter_by_commodity(master, 1)
        assert (original["national_avg"] >= 0).all()
