"""Build data/processed/item_groups.csv (DV_PLAN Tasks 1 and 2).

Each of the 51 SPI items gets one of four groups and a short display name
used on chart axes and labels (see docs/DV_DESIGN_GUIDE.md section 4).

Grouping choices:
- Ready-to-eat hotel items (cooked beef, cooked daal, prepared tea) are food.
- Energy and fuel = electricity, gas, firewood, petrol, diesel and LPG: the
  items whose price is set by fuel or utility tariffs.
- The plan allows only four groups, so the remaining non-food items
  (soaps, match box, energy-saver bulb, cigarettes, phone calls) go to
  "household items".

Run from the project root:  python scripts/make_item_groups.py
"""

from __future__ import annotations

from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
MASTER_CSV = ROOT / "data" / "spi_master_commodities.csv"
OUT_CSV = ROOT / "data" / "processed" / "item_groups.csv"

FOOD = "food"
ENERGY = "energy and fuel"
CLOTHING = "clothing and footwear"
HOUSEHOLD = "household items"
ALLOWED_GROUPS = (FOOD, ENERGY, CLOTHING, HOUSEHOLD)
MAX_SHORT_NAME_LEN = 32

# sl_no -> (group, short_name)
ITEMS: dict[int, tuple[str, str]] = {
    1: (FOOD, "Wheat flour (20 kg)"),
    2: (FOOD, "Basmati rice (broken)"),
    3: (FOOD, "IRRI rice"),
    4: (FOOD, "Bread (small)"),
    5: (FOOD, "Beef"),
    6: (FOOD, "Mutton"),
    7: (FOOD, "Chicken (live)"),
    8: (FOOD, "Fresh milk"),
    9: (FOOD, "Curd (dahi)"),
    10: (FOOD, "Powdered milk (Nido 390 g)"),
    11: (FOOD, "Eggs (dozen)"),
    12: (FOOD, "Mustard oil"),
    13: (FOOD, "Cooking oil (5 L tin)"),
    14: (FOOD, "Ghee (2.5 kg tin)"),
    15: (FOOD, "Ghee (1 kg pouch)"),
    16: (FOOD, "Bananas (dozen)"),
    17: (FOOD, "Masoor daal"),
    18: (FOOD, "Moong daal"),
    19: (FOOD, "Mash daal"),
    20: (FOOD, "Gram daal"),
    21: (FOOD, "Potatoes"),
    22: (FOOD, "Onions"),
    23: (FOOD, "Tomatoes"),
    24: (FOOD, "Sugar"),
    25: (FOOD, "Gur"),
    26: (FOOD, "Salt (800 g)"),
    27: (FOOD, "Chilli powder (200 g)"),
    28: (FOOD, "Garlic"),
    29: (FOOD, "Tea leaves (190 g)"),
    30: (FOOD, "Cooked beef (hotel plate)"),
    31: (FOOD, "Cooked daal (hotel plate)"),
    32: (FOOD, "Tea (cup)"),
    33: (HOUSEHOLD, "Cigarettes (20 pack)"),
    34: (CLOTHING, "Long cloth (metre)"),
    35: (CLOTHING, "Shirting (metre)"),
    36: (CLOTHING, "Printed lawn (metre)"),
    37: (CLOTHING, "Georgette (metre)"),
    38: (CLOTHING, "Gents sandal"),
    39: (CLOTHING, "Gents chappal"),
    40: (CLOTHING, "Ladies sandal"),
    41: (ENERGY, "Electricity (low-use households)"),
    42: (ENERGY, "Gas (low-use households)"),
    43: (ENERGY, "Firewood (40 kg)"),
    44: (HOUSEHOLD, "Energy-saver bulb"),
    45: (HOUSEHOLD, "Washing soap"),
    46: (HOUSEHOLD, "Match box"),
    47: (ENERGY, "Petrol (litre)"),
    48: (ENERGY, "Diesel (litre)"),
    49: (ENERGY, "LPG cylinder (11.67 kg)"),
    50: (HOUSEHOLD, "Phone call (minute)"),
    51: (HOUSEHOLD, "Toilet soap"),
}


def build_item_groups(master_csv: Path = MASTER_CSV) -> pd.DataFrame:
    """Return the item groups table (sl_no, description, group, short_name).

    Args:
        master_csv: Path to the SPI master CSV holding all 51 items.

    Returns:
        DataFrame with one row per item, sorted by sl_no.

    Raises:
        ValueError: If the master CSV items do not match ITEMS exactly.
    """
    master = pd.read_csv(master_csv)
    items = (
        master[["sl_no", "description"]]
        .drop_duplicates()
        .sort_values("sl_no")
        .reset_index(drop=True)
    )
    if set(items["sl_no"]) != set(ITEMS):
        raise ValueError("Items in the master CSV do not match the ITEMS mapping")
    items["group"] = items["sl_no"].map(lambda n: ITEMS[n][0])
    items["short_name"] = items["sl_no"].map(lambda n: ITEMS[n][1])
    return items


def main() -> None:
    """Write the item groups CSV and print a per-group count."""
    table = build_item_groups()
    OUT_CSV.parent.mkdir(parents=True, exist_ok=True)
    table.to_csv(OUT_CSV, index=False)
    print(f"Wrote {OUT_CSV.relative_to(ROOT)}  shape={table.shape}")
    print(table["group"].value_counts().to_string())


if __name__ == "__main__":
    main()
