"""Tests for the item groups table (DV_PLAN Tasks 1 and 2)."""

from pathlib import Path

import pandas as pd
import pytest

ROOT = Path(__file__).resolve().parents[1]
GROUPS_CSV = ROOT / "data" / "processed" / "item_groups.csv"
MASTER_CSV = ROOT / "data" / "spi_master_commodities.csv"
ALLOWED = {"food", "energy and fuel", "clothing and footwear", "household items"}
N_ITEMS = 51
MAX_SHORT_NAME_LEN = 32


@pytest.fixture(scope="module")
def groups() -> pd.DataFrame:
    return pd.read_csv(GROUPS_CSV)


def test_columns(groups: pd.DataFrame) -> None:
    assert list(groups.columns) == ["sl_no", "description", "group", "short_name"]


def test_one_row_per_item(groups: pd.DataFrame) -> None:
    assert groups.shape == (N_ITEMS, 4)
    assert groups["sl_no"].is_unique


def test_matches_master(groups: pd.DataFrame) -> None:
    master = pd.read_csv(MASTER_CSV)[["sl_no", "description"]].drop_duplicates()
    merged = groups.merge(master, on="sl_no", suffixes=("", "_m"))
    assert len(merged) == N_ITEMS
    assert (merged["description"] == merged["description_m"]).all()


def test_only_allowed_groups(groups: pd.DataFrame) -> None:
    assert set(groups["group"]) == ALLOWED


def test_short_names(groups: pd.DataFrame) -> None:
    names = groups["short_name"]
    assert names.notna().all()
    assert (names.str.strip().str.len() > 0).all()
    assert (names.str.len() <= MAX_SHORT_NAME_LEN).all()
    assert names.is_unique
