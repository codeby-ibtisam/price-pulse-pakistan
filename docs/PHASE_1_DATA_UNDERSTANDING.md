# Phase 1 — Data Understanding & Loading

## Goal
Load the processed CSVs, verify structure, and write the Introduction + Data Description sections of the notebook.

---

## Step 1.1: Create src/data_loader.py
Build a module with functions to:
- Load `spi_master_commodities.csv` with proper date parsing and type enforcement
- Load `spi_weekly_index.csv` with chronological sorting
- Load `spi_metadata.json`
- Helper filters: by commodity (sl_no), by city, get commodity list, get city column names
- All functions return copies (prevent accidental mutation downstream)
- Validate on load: assert 16 unique weeks, 51 unique commodities

## Step 1.2: Write tests/test_data_loader.py
Tests to write:
- Shape validation (~816 rows for master, 16 rows for weekly index)
- All expected columns present (17 city columns, national_avg, % changes)
- Dates parse correctly and sort ascending
- No duplicate (week_ending, sl_no) pairs
- 51 unique sl_no values
- Filter-by-commodity returns exactly 16 rows

**Gate: `pytest tests/test_data_loader.py -v` — ALL must pass before Step 1.3.**

## Step 1.3: Notebook Section — Introduction & Background
Write in the notebook:
- **Markdown: "1. Introduction & Background"** — 2-3 paragraphs on what SPI is, who publishes it (PBS), base year (2015-16), why it matters for Pakistan's economy
- **Code: Load data** — import from src/data_loader, load all three files
- **Code: Basic inspection** — df.shape, df.info(), df.head(), df.describe()
- **Markdown: "Data Description"** — paragraph explaining what each row/column represents, the time range, why only 16 weeks (the PBS gaps), data granularity

## Deliverables
- `src/data_loader.py` (tested)
- `tests/test_data_loader.py` (all green)
- Notebook sections 1a (Introduction) and 1b (Data Description) with written paragraphs

## Exit Criteria
- All tests pass
- Data loads without error
- Written explanations present (not just code output)
- **STOP. Do not proceed to Phase 2 without explicit permission.**
