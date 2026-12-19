# Phase 1 — Data loading, validation, and helper accessors
from __future__ import annotations

import json
from pathlib import Path

import pandas as pd

# ---------------------------------------------------------------------------
# Path constants (relative to project root)
# ---------------------------------------------------------------------------
MASTER_CSV = Path("data/spi_master_commodities.csv")
WEEKLY_INDEX_CSV = Path("data/processed/spi_weekly_index.csv")
METADATA_JSON = Path("data/processed/spi_metadata.json")

# ---------------------------------------------------------------------------
# Structural constants derived from PBS data facts (CLAUDE.md)
# ---------------------------------------------------------------------------
EXPECTED_WEEKS = 58  # 23 Oct 2025 - 17 Dec 2026; see scripts/fetch_pbs_annex.py
EXPECTED_COMMODITIES = 51
DATE_COL = "week_ending"
CITY_COLUMNS: list[str] = [
    "Islamabad_avg", "Rawalpindi_avg", "Gujranwala_avg", "Sialkot_avg",
    "Lahore_avg", "Faisalabad_avg", "Sargodha_avg", "Multan_avg",
    "Bahawalpur_avg", "Karachi_avg", "Hyderabad_avg", "Sukkur_avg",
    "Larkana_avg", "Peshawar_avg", "Bannu_avg", "Quetta_avg", "Khuzdar_avg",
]
REQUIRED_COLUMNS: list[str] = (
    [DATE_COL, "sl_no", "description", "unit"]
    + CITY_COLUMNS
    + ["national_avg", "weekly_pct_change", "yearly_pct_change"]
)


def _parse_dates(df: pd.DataFrame) -> pd.DataFrame:
    """Convert week_ending strings (DD-MM-YYYY) to datetime64."""
    df[DATE_COL] = pd.to_datetime(df[DATE_COL], dayfirst=True)
    return df


def _validate_master(df: pd.DataFrame) -> None:
    """Raise ValueError if the master DataFrame violates known invariants."""
    missing = [c for c in REQUIRED_COLUMNS if c not in df.columns]
    if missing:
        raise ValueError(f"Master CSV missing columns: {missing}")

    n_weeks = df[DATE_COL].nunique()
    if n_weeks != EXPECTED_WEEKS:
        raise ValueError(
            f"Expected {EXPECTED_WEEKS} unique weeks, found {n_weeks}"
        )

    n_items = df["sl_no"].nunique()
    if n_items != EXPECTED_COMMODITIES:
        raise ValueError(
            f"Expected {EXPECTED_COMMODITIES} unique commodities, found {n_items}"
        )

    dupes = df.duplicated([DATE_COL, "sl_no"]).sum()
    if dupes:
        raise ValueError(f"Found {dupes} duplicate (week_ending, sl_no) pairs")


# ---------------------------------------------------------------------------
# Public loaders
# ---------------------------------------------------------------------------

def load_master_csv(path: str | Path = MASTER_CSV) -> pd.DataFrame:
    """Load the PBS SPI master commodity CSV with date parsing and validation.

    Dates (DD-MM-YYYY strings) are parsed to datetime64 and the DataFrame is
    sorted chronologically then by sl_no.  Zero prices are preserved — they
    represent commodities not sold in that city (genuine PBS data).

    Args:
        path: Path to spi_master_commodities.csv (default: data/).

    Returns:
        Validated, sorted DataFrame (~816 rows × 24 columns).

    Raises:
        ValueError: If structural invariants (weeks, commodities, dupes) fail.
        FileNotFoundError: If the CSV does not exist at *path*.
    """
    df = pd.read_csv(path, dtype={"sl_no": int, "description": str, "unit": str})
    df = _parse_dates(df)

    # Enforce numeric dtypes on price / change columns
    float_cols = CITY_COLUMNS + ["national_avg", "weekly_pct_change", "yearly_pct_change"]
    df[float_cols] = df[float_cols].astype(float)

    df = df.sort_values([DATE_COL, "sl_no"]).reset_index(drop=True)
    _validate_master(df)
    return df.copy()


def load_weekly_index(
    master_df: pd.DataFrame | None = None,
    path: str | Path = WEEKLY_INDEX_CSV,
    *,
    rebuild: bool = False,
) -> pd.DataFrame:
    """Load (or derive and cache) the 16-row weekly SPI index.

    The weekly index aggregates the national_avg across all 51 commodities
    for each week, giving a single SPI value per week.  It is saved to
    data/processed/spi_weekly_index.csv on first derivation.

    Args:
        master_df: Already-loaded master DataFrame.  Loaded from disk if None.
        path: Where to read/write the cached weekly index CSV.
        rebuild: Force re-derivation even if the cached file exists.

    Returns:
        DataFrame with columns [week_ending, spi_index] sorted ascending
        (16 rows).
    """
    path = Path(path)
    if path.exists() and not rebuild:
        df = pd.read_csv(path)
        df[DATE_COL] = pd.to_datetime(df[DATE_COL])
        return df.sort_values(DATE_COL).reset_index(drop=True).copy()

    if master_df is None:
        master_df = load_master_csv()

    weekly = (
        master_df.groupby(DATE_COL, as_index=False)[["national_avg"]]
        .mean()
        .rename(columns={"national_avg": "spi_index"})
        .sort_values(DATE_COL)
        .reset_index(drop=True)
    )

    path.parent.mkdir(parents=True, exist_ok=True)
    weekly.to_csv(path, index=False)
    return weekly.copy()


def load_metadata(
    master_df: pd.DataFrame | None = None,
    path: str | Path = METADATA_JSON,
    *,
    rebuild: bool = False,
) -> dict:
    """Load (or derive and cache) commodity metadata as a dict.

    Metadata contains the ordered list of commodities (sl_no, description,
    unit) and the 17 city names.  Saved to data/processed/spi_metadata.json
    on first derivation.

    Args:
        master_df: Already-loaded master DataFrame.  Loaded from disk if None.
        path: Where to read/write the cached JSON file.
        rebuild: Force re-derivation even if the cached file exists.

    Returns:
        Dict with keys 'commodities' (list of dicts) and 'cities' (list of str).
    """
    path = Path(path)
    if path.exists() and not rebuild:
        with open(path, encoding="utf-8") as fh:
            return json.load(fh)

    if master_df is None:
        master_df = load_master_csv()

    commodities = (
        master_df[["sl_no", "description", "unit"]]
        .drop_duplicates("sl_no")
        .sort_values("sl_no")
        .to_dict(orient="records")
    )
    metadata = {
        "commodities": commodities,
        "cities": [c.replace("_avg", "") for c in CITY_COLUMNS],
        "weeks": sorted(master_df[DATE_COL].astype(str).unique().tolist()),
    }

    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, "w", encoding="utf-8") as fh:
        json.dump(metadata, fh, indent=2, ensure_ascii=False)
    return metadata


# ---------------------------------------------------------------------------
# Helper accessors (return copies to prevent accidental mutation)
# ---------------------------------------------------------------------------

def get_city_columns() -> list[str]:
    """Return the list of 17 city average column names.

    Returns:
        List of strings like ['Islamabad_avg', ...].
    """
    return CITY_COLUMNS.copy()


def get_commodity_list(df: pd.DataFrame) -> pd.DataFrame:
    """Return a deduplicated table of all 51 commodities.

    Args:
        df: Master DataFrame from load_master_csv().

    Returns:
        DataFrame with columns [sl_no, description, unit] sorted by sl_no.
    """
    return (
        df[["sl_no", "description", "unit"]]
        .drop_duplicates("sl_no")
        .sort_values("sl_no")
        .reset_index(drop=True)
        .copy()
    )


def filter_by_commodity(df: pd.DataFrame, sl_no: int) -> pd.DataFrame:
    """Return all rows for a single commodity, sorted chronologically.

    Args:
        df: Master DataFrame from load_master_csv().
        sl_no: Integer commodity serial number (1–51).

    Returns:
        Filtered DataFrame with EXPECTED_WEEKS rows.

    Raises:
        ValueError: If sl_no is not found in df.
    """
    if sl_no not in df["sl_no"].values:
        raise ValueError(f"sl_no {sl_no} not found in DataFrame")
    return (
        df[df["sl_no"] == sl_no]
        .sort_values(DATE_COL)
        .reset_index(drop=True)
        .copy()
    )


def filter_by_city(df: pd.DataFrame, city: str) -> pd.DataFrame:
    """Return week_ending + one city's average column for all commodities.

    Args:
        df: Master DataFrame from load_master_csv().
        city: City name without '_avg' suffix, e.g. 'Karachi'.

    Returns:
        DataFrame with columns [week_ending, sl_no, description, <city>_avg].

    Raises:
        ValueError: If the city column is not present in df.
    """
    col = f"{city}_avg"
    if col not in df.columns:
        raise ValueError(f"Column '{col}' not found. Valid cities: {get_city_columns()}")
    return df[[DATE_COL, "sl_no", "description", col]].copy()
