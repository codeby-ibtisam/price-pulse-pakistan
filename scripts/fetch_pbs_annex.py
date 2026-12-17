"""Download PBS weekly SPI city-price tables and add new weeks to the master CSV.

PBS publishes each weekly release as ``Annex_DD.MM.YYYY.xlsx`` (from
10 Dec 2026: ``SPI-Annexture_DD.MM.YYYY.xlsx``). Sheet
``Appendix-A`` holds three blocks of 51 items: (1) Islamabad to Sargodha,
(2) Multan to Peshawar, (3) Bannu, Quetta, Khuzdar, the national average and
the % change over the previous and the corresponding week.

This script:
1. tries every Thursday from START to END (and a few days either side, since
   holiday releases move) and caches the files in data/raw/annex/;
2. reads the AVG column of each city and the national figures;
3. checks that each week has the same 51 items (sl_no, description, unit) as
   the master CSV;
4. appends weeks that are not already in data/spi_master_commodities.csv.

Weeks that PBS did not publish are skipped: they stay as gaps, which the
charts show on a real date axis.

Run from the project root:
    python scripts/fetch_pbs_annex.py --start 2026-05-21 --end 2026-12-03
"""

from __future__ import annotations

import argparse
import datetime as dt
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

import openpyxl
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
MASTER_CSV = ROOT / "data" / "spi_master_commodities.csv"
RAW_DIR = ROOT / "data" / "raw" / "annex"

URL_BASE = "https://www.pbs.gov.pk/wp-content/uploads/2020/07/"
# PBS renamed the file from 10 Dec 2026 on; try the newest name first, then the old one
FILE_PREFIXES = ("SPI-Annexture_", "Annex_")
USER_AGENT = "Mozilla/5.0"  # the PBS server drops requests without a browser-like agent
RETRIES = 3
RETRY_WAIT_S = 5
TIMEOUT_S = 60
DAY_OFFSETS = (0, -1, 1, -2, 2, -3, 3)  # release day can move around holidays
WEEK = dt.timedelta(days=7)
SHEET = "Appendix-A"
N_ITEMS = 51
DATE_FMT_FILE = "%d.%m.%Y"
DATE_FMT_CSV = "%d-%m-%Y"

CITIES = [
    "Islamabad", "Rawalpindi", "Gujranwala", "Sialkot", "Lahore", "Faisalabad",
    "Sargodha", "Multan", "Bahawalpur", "Karachi", "Hyderabad", "Sukkur",
    "Larkana", "Peshawar", "Bannu", "Quetta", "Khuzdar",
]
MASTER_COLUMNS = (
    ["week_ending", "sl_no", "description", "unit"]
    + [f"{c}_avg" for c in CITIES]
    + ["national_avg", "weekly_pct_change", "yearly_pct_change"]
)
# Same item, different label in some PBS weeks (same price, same unit):
# "Q1" is the lowest gas slab, i.e. up to 3.3719 MMBTU.
DESCRIPTION_ALIASES = {"gas charges upto 3.3719 mmbtu": "gas charges for q1"}
EXCEL_MAGIC = b"PK"  # .xlsx files are zip archives


def download(date: dt.date) -> Path | None:
    """Return the cached Annex file for *date*, downloading it if needed.

    Args:
        date: Release date to try (DD.MM.YYYY in the PBS file name).

    Returns:
        Path to the file, or None if PBS has no file for that date.
    """
    name = f"Annex_{date.strftime(DATE_FMT_FILE)}.xlsx"
    path = RAW_DIR / name
    if path.exists():
        return path
    for prefix in FILE_PREFIXES:
        body = _fetch(f"{URL_BASE}{prefix}{date.strftime(DATE_FMT_FILE)}.xlsx")
        if body.startswith(EXCEL_MAGIC):  # PBS serves an HTML 404 page otherwise
            RAW_DIR.mkdir(parents=True, exist_ok=True)
            path.write_bytes(body)  # cached under the old name so every week is stored alike
            return path
    return None


def _fetch(url: str) -> bytes:
    """Download *url*; return b"" when PBS has no such file (HTTP error)."""
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    for attempt in range(RETRIES):
        try:
            with urllib.request.urlopen(req, timeout=TIMEOUT_S) as resp:
                return resp.read()
        except urllib.error.HTTPError:  # 404: no release on that date
            return b""
        except (urllib.error.URLError, ConnectionError, TimeoutError):
            if attempt == RETRIES - 1:
                raise
            time.sleep(RETRY_WAIT_S)
    return b""


def find_week(thursday: dt.date) -> Path | None:
    """Try the Thursday and nearby days; return the first Annex file found."""
    for off in DAY_OFFSETS:
        path = download(thursday + dt.timedelta(days=off))
        if path is not None:
            return path
    return None


def _num(value: object) -> float:
    """PBS cells -> float; blanks and 'N.A.' count as 0 (not sold)."""
    if isinstance(value, (int, float)):
        return float(value)
    return 0.0


def parse_annex(path: Path) -> pd.DataFrame:
    """Read one Annex file into master-CSV rows (51 rows, one per item).

    Column positions are found from the header row text, not fixed numbers,
    so a moved column raises an error instead of reading the wrong prices.

    Args:
        path: Annex_DD.MM.YYYY.xlsx file.

    Returns:
        DataFrame with MASTER_COLUMNS.

    Raises:
        ValueError: If a city, the national columns or an item is missing.
    """
    ws = openpyxl.load_workbook(path, data_only=True, read_only=True)[SHEET]
    rows = [list(r) for r in ws.iter_rows(values_only=True)]

    week = None
    for r in rows:
        for c in r:
            if isinstance(c, str) and c.startswith("PRICES ON "):
                week = dt.datetime.strptime(c.split()[-1], DATE_FMT_CSV).date()
                break
        if week:
            break
    if week is None:
        raise ValueError(f"{path.name}: no 'PRICES ON' date found")

    items: dict[int, dict] = {}
    i = 0
    while i < len(rows):
        header = rows[i]
        if header and header[0] == "SL.":
            labels = [str(c).strip() if c is not None else "" for c in header]
            cols: dict[str, int] = {}
            for j, lab in enumerate(labels):
                for city in CITIES:
                    if lab.startswith(city + " ("):
                        cols[f"{city}_avg"] = j + 1  # MIN, AVG, MAX -> AVG
                if lab == "National Average":
                    cols["national_avg"] = j + 1
                if lab == "% Change over":
                    cols["weekly_pct_change"] = j
                    cols["yearly_pct_change"] = j + 1
            i += 1
            while i < len(rows) and not (rows[i] and rows[i][0] == "SL."):
                r = rows[i]
                if isinstance(r[0], int) and isinstance(r[1], str) and r[1].strip():
                    sl = r[0]
                    rec = items.setdefault(
                        sl, {"sl_no": sl, "description": r[1].strip(), "unit": str(r[2]).strip()}
                    )
                    for key, j in cols.items():
                        rec[key] = _num(r[j])
                i += 1
            continue
        i += 1

    df = pd.DataFrame(sorted(items.values(), key=lambda d: d["sl_no"]))
    missing = [c for c in MASTER_COLUMNS[1:] if c not in df.columns]
    if missing:
        raise ValueError(f"{path.name}: columns not found: {missing}")
    if len(df) != N_ITEMS or df[MASTER_COLUMNS[1:]].isna().any().any():
        raise ValueError(f"{path.name}: expected {N_ITEMS} complete items, got {len(df)}")
    df.insert(0, "week_ending", week.strftime(DATE_FMT_CSV))
    return df[MASTER_COLUMNS]


def check_items(new: pd.DataFrame, master: pd.DataFrame) -> list[str]:
    """List items whose description or unit differs from the master CSV."""
    ref = master.drop_duplicates("sl_no").set_index("sl_no")[["description", "unit"]]
    out = []
    for _, r in new.iterrows():
        d, u = ref.loc[r.sl_no, "description"], ref.loc[r.sl_no, "unit"]
        desc = DESCRIPTION_ALIASES.get(r.description.lower(), r.description.lower())
        if (d.lower(), u.lower()) != (desc, r.unit.lower()):
            out.append(f"sl_no {r.sl_no}: '{d}' ({u}) vs '{r.description}' ({r.unit})")
    return out


def main() -> int:
    """Download, parse, check and append; print a summary."""
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--start", required=True, help="first Thursday, YYYY-MM-DD")
    ap.add_argument("--end", required=True, help="last Thursday, YYYY-MM-DD")
    ap.add_argument("--dry-run", action="store_true", help="parse and check only")
    args = ap.parse_args()

    master = pd.read_csv(MASTER_CSV, dtype={"week_ending": str})
    have = set(master["week_ending"])

    frames, gaps = [], []
    day = dt.date.fromisoformat(args.start)
    end = dt.date.fromisoformat(args.end)
    while day <= end:
        path = find_week(day)
        if path is None:
            gaps.append(day.isoformat())
        else:
            df = parse_annex(path)
            wk = df["week_ending"].iloc[0]
            diffs = check_items(df, master)
            if diffs:
                print(f"ITEM MISMATCH {wk}:\n  " + "\n  ".join(diffs))
                return 1
            if wk in have:
                print(f"skip {wk} (already in master)")
            else:
                frames.append(df)
                print(f"ok   {wk}  {path.name}")
        day += WEEK

    print(f"\nnew weeks: {len(frames)}   not published: {len(gaps)} {gaps}")
    if not frames or args.dry_run:
        return 0

    # keep the master's own spelling of descriptions and units
    ref = master.drop_duplicates("sl_no").set_index("sl_no")
    new = pd.concat(frames, ignore_index=True)
    new["description"] = new["sl_no"].map(ref["description"])
    new["unit"] = new["sl_no"].map(ref["unit"])

    out = pd.concat([master, new], ignore_index=True)
    order = pd.to_datetime(out["week_ending"], format=DATE_FMT_CSV)
    out = out.assign(_d=order).sort_values(["_d", "sl_no"]).drop(columns="_d")
    out.to_csv(MASTER_CSV, index=False)
    print(f"master CSV: {len(master)} -> {len(out)} rows")
    return 0


if __name__ == "__main__":
    sys.exit(main())
