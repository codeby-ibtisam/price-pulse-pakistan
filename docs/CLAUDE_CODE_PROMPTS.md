# Claude Code Prompts — SPI DV Project

> **Usage:** Copy-paste one prompt at a time into Claude Code.
> Each references the docs/ files — Claude Code reads CLAUDE.md automatically.
> Build → Test → Notebook section → STOP pattern.

---

## PROMPT 0: Project Bootstrap
```
Read CLAUDE.md. Create the directory structure defined there: src/ (with __init__.py and empty module files for data_loader, cleaner, outliers, eda, statistical_tests, feature_engineering, models, error_analysis, utils), tests/, notebooks/, outputs/figures/, outputs/models/. Do NOT create dashboard/ or report/ yet. Install dependencies: pandas, numpy, matplotlib, seaborn, scikit-learn, scipy, statsmodels, xgboost, jupyter, nbformat, pytest, openpyxl, rich. Do not write any logic yet — just the skeleton.
```

## PROMPT 1: Phase 1 — Data Loader
```
Read docs/PHASE_1_DATA_UNDERSTANDING.md. Build src/data_loader.py and tests/test_data_loader.py as described. The CSVs are in data/processed/. Run pytest tests/test_data_loader.py -v. Fix any failures. Show me test results.
```

## PROMPT 2: Phase 1 — Notebook Intro
```
Read docs/PHASE_1_DATA_UNDERSTANDING.md Step 1.3. Create notebooks/spi_pipeline.ipynb. Write Section 1: Introduction & Background (markdown paragraphs about SPI, PBS, base year) and Data Description (load data, show shape/info/describe, write interpretation paragraphs). Every code cell must have a preceding markdown cell explaining what and why. Show me the notebook structure.
```

## PROMPT 3: Phase 2 — Cleaner
```
Read docs/PHASE_2_CLEANING.md. Build src/cleaner.py and tests/test_cleaner.py as described. Run pytest tests/test_cleaner.py -v. Fix any failures. Show me test results.
```

## PROMPT 4: Phase 2 — Notebook Cleaning
```
Read docs/PHASE_2_CLEANING.md Step 2.3. Add Section 2 to the notebook: Data Cleaning & Preprocessing. Include missing values audit, forward fill with justification, zero handling with justification, date gaps analysis, before/after comparison, cleaning summary paragraph. Every decision must have a written WHY.
```

## PROMPT 5: Phase 3 — Outliers
```
Read docs/PHASE_3_OUTLIERS.md. Build src/outliers.py and tests/test_outliers.py as described. Run pytest tests/test_outliers.py -v. Fix any failures. Show me test results.
```

## PROMPT 6: Phase 3 — Notebook Outliers
```
Read docs/PHASE_3_OUTLIERS.md Step 3.3. Add Section 3 to the notebook: Outlier Detection & Treatment. Include IQR/Z-score/Modified-Z formulas in LaTeX, boxplots, per-outlier classification and treatment justification, before/after visualization. Save plots to outputs/figures/.
```

## PROMPT 7: Phase 4 — EDA
```
Read docs/PHASE_4_EDA.md. Build src/eda.py with all plot functions. Add Section 4 to the notebook with ALL 9 plot-paragraph pairs described in the doc. Every plot must have a written interpretation paragraph after it. Save all figures to outputs/figures/.
```

## PROMPT 8: Phase 5 — Statistical Tests
```
Read docs/PHASE_5_STATISTICAL_TESTS.md. Build src/statistical_tests.py and tests/test_statistical_tests.py. Run pytest. Then add Section 5 to the notebook: run all tests (Shapiro-Wilk, D'Agostino, Q-Q, ADF, KPSS, ACF/PACF, Ljung-Box), interpret each in a paragraph, end with summary table + summary paragraph connecting results to modeling strategy.
```

## PROMPT 9: Phase 6 — Bias-Variance
```
Read docs/PHASE_6_BIAS_VARIANCE.md. Add Section 6 to the notebook. This is conceptual: LaTeX formula for bias-variance decomposition, synthetic polynomial demo plot, analysis of each of our 4 models through the bias-variance lens, strategy paragraph for n=16 dataset. Save the demo plot.
```

## PROMPT 10: Phase 7 — Feature Engineering + Model Math
```
Read docs/PHASE_7_MODEL_SELECTION.md. Build src/feature_engineering.py with lag features, rolling stats, train-test split (first 12 weeks train, last 4 test, time-ordered). Write tests verifying no data leakage and correct shapes. Then add Section 7 to notebook: mathematical formulation of Ridge, Random Forest, XGBoost, SVR with LaTeX, loss functions, justification paragraphs, and "why these 4" summary.
```

## PROMPT 11: Phase 8 — Training
```
Read docs/PHASE_8_TRAINING.md. Build src/models.py and tests/test_models.py. Run pytest. Then add Section 8 to notebook: train all 4 models with small hyperparameter grids + TimeSeriesSplit CV, generate comparison table (MAE/RMSE/MAPE/R²), actual vs predicted plots per model + combined overlay. Write interpretation paragraph. Save models to outputs/models/.
```

## PROMPT 12: Phase 9 — Error Analysis
```
Read docs/PHASE_9_ERROR_ANALYSIS.md. Build src/error_analysis.py. Add Section 9 to notebook: for each model show residual time plot, residual distribution, residual ACF. Then training vs test error comparison bar chart. Write interpretation per model + overfitting assessment + failure mode identification.
```

## PROMPT 13: Phase 10 — Final Model + Conclusion
```
Read docs/PHASE_10_FINAL_MODEL.md. Add Sections 10 and 11 to notebook: final comparison table with qualitative scores, radar chart, winning model justification (2-3 paragraphs with numbers), final predictions plot with error bands, feature importance, limitations paragraph, conclusion (3-4 paragraphs). Export all artifacts to outputs/ as JSON/CSV for dashboard.
```

## PROMPT 14: Phase 11 — Dashboard
```
Read docs/PHASE_11_DASHBOARD.md and UI/DESIGN.md. Build the React dashboard in dashboard/ using the design system from DESIGN.md. Use Tailwind + shadcn/ui + Recharts. Read data from outputs/*.json and outputs/*.csv. Build all 6 panels with the interactive elements described. Test that all panels render and filters work.
```

---

## Recovery Prompts

**If a test fails:**
```
The test [test_name] in tests/[file] is failing with this error: [paste traceback]. Fix only the failing function in src/[module].py. Do not rewrite the entire file. Re-run the failing test only.
```

**If notebook cell errors:**
```
Cell [N] in the notebook throws: [paste error]. The issue is in src/[module].py function [name]. Fix it, then re-run only that cell.
```

**If you need to re-run a single phase:**
```
Re-run only Phase [N]. Read docs/PHASE_[N]_[NAME].md. The src/ module and tests already exist — just fix what's broken and update the notebook section.
```
