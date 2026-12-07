# Session State — PBS SPI DV Project

## Current Focus — Data Visualization Project

- **Project:** Price Pulse Pakistan, a Data Visualization (DV) project on the PBS Weekly SPI.
- **Group:** Ali Asghar (242861), Ibtisam Imtiaz (242868), Manaal Jawwad (242849).
- **Proposal:** written — see `docs/DV_PROPOSAL.md`.
- **Plan:** 8 visualizations and dashboard pages listed in `docs/DV_PLAN.md`. **Tasks 1–9 done (4 Dec 2026)**:
  all 8 charts on 5 pages (Overview, Items, Cities, Big picture, About the data), black-and-white check in
  `docs/BW_CHECK.md`, report draft in `docs/DV_REPORT.md`, chart PNGs in `outputs/figures/dv/`.
- **Design rules:** black-and-white chart rules in `docs/DV_DESIGN_GUIDE.md`.
- **Data extended (7 Dec 2026):** 56 releases, 23 Oct 2025 – 3 Dec 2026 (2,856 rows), fetched with
  `scripts/fetch_pbs_annex.py`. Notebook re-run end to end; test set = last 8 weeks (8 Oct – 26 Nov 2026).
  **New winner: Lasso** (MAE 11.70, RMSE 70.33, MAPE 2.15%, R² 0.9958), Ridge second; Random Forest is last of
  the four Phase 8 models because 167 of 408 test rows are above the training range. Dashboard data is
  exported with `scripts/export_dashboard_data.py`. The older notes below describe the 16-week version.

### What is already in place

- Data: 16 PBS releases (Oct 2025 – May 2026) merged and cleaned — `data/spi_master_commodities.csv`
- Chart-ready files: `dashboard/public/data/*.json`
- Analysis notebook with EDA charts and statistical tests — `notebooks/spi_pipeline.ipynb`
- Dashboard setup: React + TypeScript + Vite + Tailwind + Recharts — `dashboard/`
- Tests: 274 pytest tests (all passing at the last recorded run)

### Exact Next Step on Resume

1. Run the user test with 3 people (`docs/USER_TEST.md`), fix what they trip on, add results to the report.
2. Deploy `dashboard/` on Vercel (steps in `README.md`) and put the live link in `README.md`.
3. Turn `docs/DV_REPORT.md` into Word/PDF and make the presentation.

Chart data: `python scripts/make_item_groups.py` then `python -m src.dv_data`. Chart PNGs for the report:
serve the built dashboard on port 4173 (`npx vite preview --port 4173`) and run
`python scripts/export_dv_figures.py outputs/figures/dv`.

---

# Earlier Work Log (analysis groundwork)


## Session Info

- **Date / Time:** 2026-06-02 (session end)
- **Last completed phase/step:** Phase 12, Step 12.7 — Dashboard updated for all 6 models. Panel 4 (Model Comparison): 6 model cards (3-col grid), line chart, radar chart, and metrics table all updated to include SARIMAX and Prophet. Panel 5 (Error Analysis): model selector dropdown now includes SARIMAX/Prophet, train/test bar chart shows 6 grouped bars, status card shows FIT_LABEL for all 6 models. Panel 6 (Final Model): subtitle updated, justification accordion now has 5 entries (RF vs XGBoost, RF vs SARIMAX/Prophet, RF vs Lasso, RF vs Ridge, Feature Importance). Conclusion paragraph updated to state 6 models were compared. TypeScript: 0 errors (tsc --noEmit clean). Tests: 274/274 green (unchanged).
- **Dev server:** `http://localhost:5173` (run `npm run dev` in `dashboard/`)

---

## What Was Accomplished This Session

### Phase 12, Step 12.2 — `src/models.py` Implementation

Added four new functions and two new panel helpers:

- **`train_sarimax(y_train, X_train, dates_train=None)`** — runs `pmdarima.auto_arima` (stepwise AIC, max_p/q=3, seasonal=False) then fits `statsmodels.SARIMAX` with exogenous matrix. Returns fitted `SARIMAXResults`.
- **`predict_sarimax(model, X_test, n_periods=None)`** — calls `model.forecast(steps, exog)`, returns 1-D numpy array.
- **`train_prophet(y_train, dates_train)`** — builds ds/y DataFrame, silences cmdstanpy logs, fits Prophet (all built-in seasonalities disabled, `changepoint_prior_scale=0.05`). Returns fitted Prophet model.
- **`predict_prophet(model, dates_test)`** — builds future DataFrame, returns `yhat` as numpy array.
- **`train_prophet_panel(train_df, test_df, ...)`** — fits 51 independent Prophet models (one per commodity) and returns `(test_preds, train_preds)` arrays aligned to DataFrame row order. Used because Prophet cannot handle repeated calendar dates in a panel.
- **Constants added:** `SARIMAX_MAX_P=3`, `SARIMAX_MAX_Q=3`, `PROPHET_CHANGEPOINT_PRIOR=0.05`

### Phase 12, Step 12.3 — `tests/test_models.py`

Added 13 new tests in 3 new classes:
- **`TestSARIMAX`** (5 tests): fits without error, correct prediction length, no NaN/inf, returns numpy, works without exog.
- **`TestProphet`** (4 tests): fits without error, correct prediction length, no NaN/inf, returns numpy.
- **`TestCompareModelsSixRows`** (4 tests): 6-model table has shape (6,4), SARIMAX in index, Prophet in index, sorted by MAE.

### Phase 12, Steps 12.4–12.5 — Notebook Cells (155–177)

**Step 12.4 — Training & Evaluation (cells 155–167):**
- Cell 155: Data prep — explains SARIMAX panel+exog vs Prophet per-commodity strategy
- Cell 156: Load FM, load existing 4 saved models, setup
- Cell 157: SARIMAX mathematical framing (auto_arima AIC formula, Phase 5 connection)
- Cell 158: Train SARIMAX → ARIMA(3,0,2), AIC=3456.80, BIC=3541.92; test MAE=28.81, RMSE=145.78, MAPE=16.65%, R²=0.976, ratio=1.81×
- Cell 159: SARIMAX interpretation (d=0 explained by exog features, RMSE elevation from outliers, MAPE inflation from PBS-zero prices)
- Cell 160: Prophet mathematical framing (per-commodity justification, 51 models, hyperparameter choices)
- Cell 161: Train Prophet panel (51 models) → test MAE=29.86, RMSE=127.56, MAPE=4.12%, R²=0.982, ratio=2.64×
- Cell 162: Prophet interpretation (MAPE advantage, ratio=2.64× overfit from 7-point linear extrapolation)
- Cell 163: Individual Actual vs Predicted plots (WHAT/WHY header)
- Cell 164: Code — saves `actual_vs_pred_sarimax.png`, `actual_vs_pred_prophet.png`
- Cell 165: 6-model combined overlay header (WHAT/WHY)
- Cell 166: Code — saves `combined_overlay_all6.png` (6 dashed lines + actual)
- Cell 167: Combined overlay observation (convergence in mid-range, divergence at high-value commodities)

**Step 12.5 — Error Analysis (cells 168–177):**
- Cell 168: Error analysis section header (WHAT/WHY, mirrors Phase 8 Section 8d)
- Cell 169: Residual time plots → saves `residuals_time_sarimax_prophet.png`; SARIMAX mean=-13.34, std=145.16, max|r|=1438; Prophet mean=-17.90, std=126.30, max|r|=1232
- Cell 170: Residual time observation (heteroscedastic pattern, SARIMAX lag-7 commodity-block artefact)
- Cell 171: Residual distribution histograms with scipy normal overlay → saves `residual_dist_sarimax_prophet.png`
- Cell 172: Distribution observation (leptokurtic, centred near zero, RMSE vs MAE gap explained)
- Cell 173: Residual ACF plots (lags=30) → saves `residual_acf_sarimax_prophet.png`
- Cell 174: ACF observation (SARIMAX lag-7 spike = commodity block artefact; Prophet near white noise)
- Cell 175: 6-model train/test bar chart header (WHAT/WHY)
- Cell 176: Code — 6-model bar chart with ratio labels → saves `train_test_error_all6.png`; prints summary table
- Cell 177: Comprehensive interpretation — SARIMAX residual behaviour, Prophet overfit analysis, confirmation that Random Forest remains best

---

## What Is Incomplete / Known Issues

- **Phase 12, Step 12.6** — COMPLETE
- **Phase 12, Step 12.7** — COMPLETE
- **Phase 12 report (Word/PDF)** — not started
- **SARIMAX/Prophet methodology improvements** (documented in notebook cell 178, Section 12A):
  - Per-commodity SARIMAX with ARIMA(1,0,0) and single lag1 exogenous — not yet implemented
  - Prophet with n_changepoints=0 and add_regressor(lag1, city_price_mean) — not yet implemented
  - User has been informed; awaiting decision on whether to implement before Step 12.7

---

## Next Step Recorded at That Time

**Phase 12 is now FULLY COMPLETE (Steps 12.1–12.7 all done).**

Next: Phase 12 report (Word/PDF) — not yet started. STOP. Full review before submission (per exit criteria in PHASE_12_SARIMAX_PROPHET.md).

---

## 6-Model Final Metrics (confirmed from notebook cell 176 output)

| Model         | Train MAE | Test MAE | RMSE   | MAPE%  | R²     | Ratio  |
|---------------|-----------|----------|--------|--------|--------|--------|
| Lasso         | 17.95     | 25.70    | 102.70 | —      | 0.9881 | 1.43×  |
| XGBoost       | 16.50     | 26.20    | 79.48  | —      | 0.9929 | 1.59×  |
| SARIMAX       | 15.91     | 28.81    | 145.78 | 16.65  | 0.9761 | 1.81×  |
| Prophet       | 11.29     | 29.86    | 127.56 | 4.12   | 0.9817 | 2.64×  |
| Random Forest | 31.73     | 30.86    | 63.73  | —      | 0.9954 | 0.97×  |
| Ridge         | 20.82     | 37.62    | 114.87 | —      | 0.9851 | 1.81×  |

*Random Forest retains lowest RMSE (63.73) and best generalisation ratio (0.97×). SARIMAX and Prophet competitive on MAE but higher RMSE due to outlier spikes.*

---

## Test Suite Status

| File                                | Tests   | Status                    |
| ----------------------------------- | ------- | ------------------------- |
| `tests/test_skeleton.py`            | 9       | All passing               |
| `tests/test_data_loader.py`         | 29      | All passing               |
| `tests/test_cleaner.py`             | 38      | All passing               |
| `tests/test_outliers.py`            | 53      | All passing               |
| `tests/test_statistical_tests.py`   | 44      | All passing               |
| `tests/test_feature_engineering.py` | 45      | All passing               |
| `tests/test_models.py`              | 56      | All passing               |
| **Total**                           | **274** | **274/274 — all passing** |

20 warnings (KPSS interpolation warnings — benign, unchanged from prior sessions).

---

## Files Created or Modified This Session

### Created (new)

```text
scripts/add_section12_steps4_5.py    One-shot notebook cell injection script (Steps 12.4–12.5)
scripts/inject_methodology_note.py   Injects cell 178 (methodology review note)
scripts/inject_step12_6.py           Injects cells 179–186 (Step 12.6 table, radar, justification, export)
scripts/run_step12_6.py              Standalone runner that executes Step 12.6 code and writes artifacts
```

### Modified (existing)

```text
src/models.py                        Added train_sarimax, predict_sarimax, train_prophet,
                                     predict_prophet, train_prophet_panel + 3 constants
tests/test_models.py                 Added imports for 5 new functions; added TestSARIMAX (5),
                                     TestProphet (4), TestCompareModelsSixRows (4), ts_data fixture
notebooks/spi_pipeline.ipynb        Appended 32 new cells (155–186): Steps 12.4–12.6 complete
SESSION_STATE.md                     This file
```

### Output figures generated (new)

```text
outputs/figures/actual_vs_pred_sarimax.png
outputs/figures/actual_vs_pred_prophet.png
outputs/figures/combined_overlay_all6.png
outputs/figures/residuals_time_sarimax_prophet.png
outputs/figures/residual_dist_sarimax_prophet.png
outputs/figures/residual_acf_sarimax_prophet.png
outputs/figures/train_test_error_all6.png
outputs/figures/radar_chart_6models.png
```

### Outputs updated (overwritten)

```text
outputs/model_comparison.json        Now contains all 6 models with qualitative scores
outputs/predictions.csv              Now 204 rows × 8 cols (6 model prediction columns)
outputs/residuals.csv                Now 204 rows × 8 cols (6 model residual columns)
outputs/eda_summary.json             Winner block refreshed; n_models_compared=6
```

---

## Key Data Facts (do not re-discover)

- Master CSV: `data/spi_master_commodities.csv` — 816 rows × 24 columns
- 16 weeks, 51 commodities, 17 cities; zero nulls; 0 duplicates
- Date column: `week_ending`, format `DD-MM-YYYY`; parse with `format='%d-%m-%Y'`
- X_train: (357, 16) — 7 weeks × 51 commodities (Feb 4 – Apr 9, 2026)
- X_test: (204, 16) — 4 weeks × 51 commodities (Apr 16 – May 7, 2026)
- Test dates: Apr 16, Apr 23, Apr 30, May 7, 2026 (4 consecutive weeks)
- 16 features: national_avg_lag1/2/3, national_avg_diff1, rolling_mean_3/4, rolling_std_3/4, weekly_pct_change, city_price_mean, city_price_std, week_sin, week_cos, month, quarter, commodity_code
- predictions.json row ordering: obs_index 0–3 = commodity 1 (4 test weeks), 4–7 = commodity 2, etc.
- RF top features: city_price_mean (22.5%), lag3 (18.6%), rolling_mean_4 (17.4%)
- ADF p=0.729, KPSS p=0.024 — non-stationary → SARIMAX d=1 expected (auto_arima selected d=0 because lag/rolling exog features absorb trend)
- Ljung-Box Q(1) p=0.0004 — strong autocorrelation → MA term needed; auto_arima confirmed MA(2)
- SARIMAX order: (3, 0, 2) — AIC=3456.80, BIC=3541.92
- Prophet: 51 per-commodity models; `changepoint_prior_scale=0.05`; all seasonalities disabled
- train_df / test_df accessible via `fm['train_df']` and `fm['test_df']` from `build_feature_matrix`
