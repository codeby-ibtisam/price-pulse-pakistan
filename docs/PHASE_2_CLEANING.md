# Phase 2 — Data Cleaning & Preprocessing

## Goal
Audit and clean the data: missing values, duplicates, data types, date gaps. Document every decision with justification.

---

## Step 2.1: Create src/cleaner.py
Build a module with functions to:
- **Audit missing values** — per-column count and percentage
- **Audit duplicates** — check (week_ending, sl_no) uniqueness
- **Audit data types** — verify each column matches expected type
- **Detect date gaps** — identify consecutive weeks separated by more than 14 days
- **Handle missing prices** — forward fill strategy (justify: most recent price is best proxy for time series; interpolation assumes linearity; median ignores time order)
- **Handle zero prices** — classify: zero in ALL weeks = genuine (not sold), zero in 1-2 weeks only = likely data error → treat as missing then forward fill
- **Standardize types** — city columns to float64, dates to datetime, sl_no to int
- **Generate cleaning report** — before/after comparison: rows, nulls, types changed

## Step 2.2: Write tests/test_cleaner.py
Tests to write:
- Injected NaN detected by audit
- Forward fill preserves row count (shape unchanged)
- Forward fill reduces null count
- Genuine zeros (all-weeks-zero) kept as-is
- Sporadic zeros (1-2 weeks) get replaced
- No duplicates after cleaning
- Known date gaps detected (the Nov-Dec 2025 gap)
- Cleaning report has required keys

**Gate: `pytest tests/test_cleaner.py -v` — ALL must pass before Step 2.3.**

## Step 2.3: Notebook Section — Data Cleaning
Write in the notebook:
- **Markdown: "2. Data Cleaning & Preprocessing"** — opening paragraph on why cleaning matters and our approach
- **Code: Missing values audit** — run audit, display summary table
- **Markdown: Missing values interpretation** — how many, which columns, WHY missing (city doesn't report, data collection gap), WHAT strategy chosen and WHY
- **Code: Handle missing + zeros** — apply cleaning functions
- **Code: Date gaps** — show the gaps between available weeks
- **Markdown: Date gaps interpretation** — list gaps, explain PBS publication history, note impact on modeling (irregular intervals)
- **Code: Before/after comparison** — show cleaning report numbers
- **Markdown: Cleaning summary** — final paragraph summarizing all steps and justifications

## Deliverables
- `src/cleaner.py` (tested)
- `tests/test_cleaner.py` (all green)
- Notebook section 2 with written justifications for every cleaning decision
- `cleaned_df` variable ready for Phase 3

## Exit Criteria
- All tests pass
- Null count reduced (documented how much)
- Zero values handled with documented logic
- Date gaps identified and explained in writing
- **STOP. Do not proceed to Phase 3 without explicit permission.**
