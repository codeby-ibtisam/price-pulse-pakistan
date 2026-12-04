# Phase 9 — Error Analysis

## Goal
Diagnose where and why each model fails. Residual analysis, error patterns, autocorrelation of errors.

---

## Step 9.1: Create src/error_analysis.py
Build a module with functions to:
- **Compute residuals** — actual - predicted for each model
- **Residual time plot** — residuals over time (should be random scatter around zero)
- **Residual distribution** — histogram + KDE of residuals (should be approximately normal for a good model)
- **Residual Q-Q plot** — visual normality check of errors
- **Residual autocorrelation** — ACF of residuals (significant lags = model missed temporal patterns)
- **Error by period** — break test set into segments, show which periods have highest error (e.g., does the model fail more during price spikes?)
- **Error by commodity** — which commodities are hardest to predict and why
- **Prediction interval plot** — actual vs predicted with ±1 std error band
- **Training vs Test error comparison** — per model, showing the gap (large gap = overfitting)

## Step 9.2: No formal tests (visual diagnostics)
Spot-check: all plots render, residuals computed correctly (sum ≈ 0 for unbiased model).

## Step 9.3: Notebook Section — Error Analysis
Write in the notebook:

- **Markdown: "9. Error Analysis"** — why residual analysis matters, what patterns to look for

- **For each of the 4 models:**
  - Code: Residual time plot → Markdown: paragraph interpreting (random or patterned? any systematic under/over-prediction?)
  - Code: Residual distribution → Markdown: are errors normally distributed? What does this mean?
  - Code: Residual ACF → Markdown: are residual autocorrelations significant? If yes, the model is missing temporal structure.

- **Code: Training error vs Test error bar chart** — per model
- **Markdown: Overfitting assessment** — which models have the largest train-test gap? This connects directly to Phase 6 (bias-variance). A large gap = high variance = overfitting. Name the models that overfit and why.

- **Code: Error by period** — heatmap or bar chart of error magnitude across test weeks
- **Markdown: When do models fail?** — paragraph identifying failure modes (price shocks? specific commodities? specific time periods?)

- **Markdown: "Error Analysis Summary"** — which model has the healthiest residual behavior (random, normal, no autocorrelation)? This informs final model selection.

## Deliverables
- `src/error_analysis.py`
- Notebook section 9 with residual diagnostics for all 4 models
- Training vs test error comparison
- Error pattern identification
- Written diagnosis per model

## Exit Criteria
- All plots render
- Every model has residual time plot + distribution + ACF
- Training vs test gap quantified per model
- Written interpretation connecting errors to bias-variance
- **STOP. Do not proceed to Phase 10 without explicit permission.**
