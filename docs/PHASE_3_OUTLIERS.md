# Phase 3 — Outlier Detection & Treatment

## Goal
Detect outliers using multiple statistical methods, classify each as genuine economic event or data error, treat with per-case justification.

---

## Step 3.1: Create src/outliers.py
Build a module with functions to:
- **IQR detection** — flag values outside [Q1 - 1.5×IQR, Q3 + 1.5×IQR]. Non-parametric, no normality assumption.
- **Z-score detection** — flag |z| > 3. Parametric, assumes approximate normality.
- **Modified Z-score** — using median and MAD instead of mean/std. More robust for small samples (n=16).
- **Classify outlier** — for each flagged point, determine: genuine_shock (Ramadan/fuel/policy), seasonal_spike (Eid/winter), data_error, or structural_break. Use commodity type + date + deviation magnitude.
- **Treat outliers** — per classification: keep (genuine shocks — the signal IS the outlier), winsorize (cap at IQR bounds — retain direction, limit magnitude), median_replace (rolling median), remove (last resort, loses temporal data).
- **Summary report** — table showing per-commodity outlier count by each method, classification, and treatment applied.

## Step 3.2: Write tests/test_outliers.py
Tests to write:
- Known outlier ([1,2,3,4,5,100]) flagged by IQR
- Normal-ish series produces zero or near-zero flags
- Z-score flags the same known outlier
- Modified Z-score works on n=16 without error
- Winsorize caps value but doesn't remove rows (shape preserved)
- Classification returns one of the 4 valid strings

**Gate: `pytest tests/test_outliers.py -v` — ALL pass before Step 3.3.**

## Step 3.3: Notebook Section — Outlier Analysis
Write in the notebook:
- **Markdown: "3. Outlier Detection & Treatment"** — what outliers are, why multiple methods, mathematical formula for IQR/Z-score/Modified-Z in LaTeX, why NOT blindly remove in economic time series
- **Code: Boxplots** — per-commodity boxplots for national_avg showing distribution across 16 weeks
- **Code: Run all 3 detection methods** — on national_avg and key city columns
- **Markdown: Which points flagged and WHY they exist** — e.g., "Wheat Flour shows a spike in May 2026 — this corresponds to the reported 57% yearly increase due to policy changes"
- **Code: Classification + Treatment** — apply classify and treat functions
- **Markdown: Treatment justification** — per commodity or per outlier: what we did and why. "We kept the Wheat Flour spike because it represents a genuine structural price shift, not a measurement error"
- **Code: Before/after visualization** — overlay original vs treated data
- **Markdown: Outlier summary** — paragraph summarizing total flagged, how many kept vs treated vs removed, overall impact on dataset

## Deliverables
- `src/outliers.py` (tested)
- `tests/test_outliers.py` (all green)
- Notebook section 3 with per-outlier justifications
- `treated_df` ready for Phase 4

## Exit Criteria
- Tests pass
- Every outlier classified and treatment justified in writing
- Boxplots and before/after plots saved to outputs/figures/
- **STOP. Do not proceed to Phase 4 without explicit permission.**
