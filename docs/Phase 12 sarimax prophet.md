# Phase 12 — SARIMAX & Prophet Models

## Goal
Add two time series-native models (SARIMAX and Prophet) to the existing pipeline, following the same procedure as Ridge, Random Forest, XGBoost, and SVR. Train, evaluate, compare all 6 models, select the overall best.

---

## Step 12.1: Mathematical Justification — Notebook Section

### SARIMAX
Add to the notebook:
- **Full name:** Seasonal Auto-Regressive Integrated Moving Average with eXogenous variables
- **Formulation:** ARIMA(p,d,q) × (P,D,Q,s) where:
  - p = autoregressive order, d = differencing order, q = moving average order
  - P,D,Q = seasonal counterparts, s = seasonal period
  - LaTeX: φ(B)Φ(Bˢ)(1-B)ᵈ(1-Bˢ)ᴰ yₜ = θ(B)Θ(Bˢ)εₜ
- **Why it suits our data:** Purpose-built for time series with trend and seasonality. Unlike tree-based models that treat each row independently, SARIMAX explicitly models temporal dependencies, autocorrelation, and seasonal patterns — exactly what SPI data has.
- **Assumptions:** Residuals should be white noise (no autocorrelation), series should be stationary after differencing (we tested this in Phase 5 with ADF/KPSS)
- **Connection to Phase 5:** The ADF and KPSS results determine the differencing order (d). The ACF/PACF plots from Phase 5 guide p and q selection.
- **Hyperparameters:** (p,d,q), (P,D,Q,s), use AIC/BIC for order selection or auto_arima

### Prophet
Add to the notebook:
- **Full name:** Facebook/Meta Prophet — additive decomposition model
- **Formulation:** y(t) = g(t) + s(t) + h(t) + εₜ where:
  - g(t) = trend (piecewise linear or logistic growth)
  - s(t) = seasonality (Fourier series)
  - h(t) = holiday/event effects
  - LaTeX: y(t) = g(t) + Σₙ[aₙcos(2πnt/P) + bₙsin(2πnt/P)] + εₜ
- **Why it suits our data:** Handles irregular time intervals natively (our 14 missing weeks are not a problem — Prophet was built for gaps). Robust to outliers. Decomposes trend and seasonality automatically. No manual order selection like SARIMAX.
- **Assumptions:** Additive components, piecewise linear trend. Weaker assumptions than SARIMAX.
- **Hyperparameters:** changepoint_prior_scale (trend flexibility), seasonality_prior_scale, seasonality_mode (additive vs multiplicative)
- **Why both:** SARIMAX is the classical statistical approach (sir will appreciate the mathematical rigor). Prophet is the modern robust approach (handles our messy irregular data). Comparing them tests classical vs modern.

---

## Step 12.2: Update src/models.py
Add to the existing models module:
- **train_sarimax()** — fit SARIMAX using statsmodels. Use auto order selection (pmdarima auto_arima or manual grid over AIC). Handle the irregular date spacing.
- **train_prophet()** — fit Prophet. Input format: DataFrame with columns `ds` (datetime) and `y` (value). Prophet handles irregular intervals natively.
- **predict_sarimax()** — forecast on test period
- **predict_prophet()** — forecast on test period, return yhat
- Both must return predictions in the same format as existing models (array of predicted values aligned to test dates)

---

## Step 12.3: Update tests/test_models.py
Add tests:
- SARIMAX fits without error on training data
- SARIMAX predictions have correct length (same as test set)
- Prophet fits without error on training data
- Prophet predictions have correct length
- Both models' predictions are finite (no NaN, no inf)
- Updated model comparison table now has 6 rows

**Gate: `pytest tests/test_models.py -v` — ALL pass before Step 12.4.**

---

## Step 12.4: Train and Evaluate — Notebook Section
Add to notebook:
- Train SARIMAX on training set, predict on test set
- Train Prophet on training set, predict on test set
- Compute MAE, RMSE, MAPE, R² for both
- Generate Actual vs Predicted plots for both (same style as existing 4 models)
- Add both to the combined overlay chart (now 6 prediction lines + actual)

---

## Step 12.5: Error Analysis for New Models
Add to notebook (same procedure as Phase 9):
- Residual time plot for SARIMAX and Prophet
- Residual distribution histogram for both
- Residual ACF for both
- Training vs Test error comparison (now 6 models in the bar chart)
- Written interpretation: do SARIMAX/Prophet residuals show patterns? How do they compare to the tree-based models?

---

## Step 12.6: Updated Final Comparison — All 6 Models
Update the notebook's final comparison:
- **Updated comparison table** — now 6 rows:
  ```
  | Model         | MAE  | RMSE | MAPE% | R²   | Residuals | Overfit Risk |
  |---------------|------|------|-------|------|-----------|--------------|
  | Ridge         | ...  | ...  | ...   | ...  | ...       | ...          |
  | Random Forest | ...  | ...  | ...   | ...  | ...       | ...          |
  | XGBoost       | ...  | ...  | ...   | ...  | ...       | ...          |
  | SVR           | ...  | ...  | ...   | ...  | ...       | ...          |
  | SARIMAX       | ...  | ...  | ...   | ...  | ...       | ...          |
  | Prophet       | ...  | ...  | ...   | ...  | ...       | ...          |
  ```
- **Updated radar chart** — 6 models instead of 4
- **Re-evaluate best model** — the winner may change. Write a new justification paragraph if it does. If the original winner still holds, explain why SARIMAX/Prophet didn't beat it.
- **Export updated artifacts** — overwrite outputs/model_comparison.json, outputs/predictions.csv, outputs/residuals.csv with all 6 models

---

## Step 12.7: Update Dashboard
Update these dashboard panels to include the 2 new models:

**Panel 4 (Model Comparison):**
- Add 2 new model cards (SARIMAX, Prophet) — now 6 cards
- Combined prediction chart now has 6 toggleable lines
- Radar chart updated to 6 models
- Bar chart updated to 6 models

**Panel 5 (Error Analysis):**
- Model selector dropdown now includes SARIMAX and Prophet
- Training vs Test error bar chart now has 6 grouped bars
- Residual plots switch to selected model (including the 2 new ones)

**Panel 6 (Final Model):**
- If the winning model changed, update the highlighted model
- If unchanged, keep as-is but mention in the justification text that 6 models were compared

**Data source:** Dashboard reads from the updated outputs/*.json and outputs/*.csv files exported in Step 12.6.

---

## Deliverables
- Updated `src/models.py` with SARIMAX and Prophet
- Updated `tests/test_models.py` with new tests (all green)
- Notebook sections updated: model math, training, error analysis, final comparison
- Updated exports in outputs/ (all 6 models)
- Dashboard panels 4, 5, 6 updated to show 6 models
- New best model selected (or original confirmed) with written justification

## Exit Criteria
- All tests pass (including new SARIMAX/Prophet tests)
- All 6 models trained, evaluated, compared in one table
- Residual analysis done for all 6
- Dashboard shows all 6 models with working toggles/dropdowns
- Best model justified with numbers across all 6
- **STOP. Full review before submission.**