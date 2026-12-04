# Phase 6 — Bias-Variance Tradeoff

## Goal
Explain the bias-variance tradeoff mathematically and visually. Connect it to model complexity and our model selection strategy. This is a conceptual + explanatory phase — no new src/ module needed.

---

## Step 6.1: Notebook Section — Bias-Variance Tradeoff
Write in the notebook:

- **Markdown: "6. Bias-Variance Tradeoff"**
  - Mathematical definition: Expected prediction error = Bias² + Variance + Irreducible Error
  - LaTeX formula: E[(y - ŷ)²] = [Bias(ŷ)]² + Var(ŷ) + σ²
  - What bias means: systematic error from wrong assumptions (underfitting). A linear model on non-linear data has high bias.
  - What variance means: sensitivity to training data fluctuations (overfitting). A complex model on 16 data points has high variance.
  - The tradeoff: reducing one increases the other. Goal is the sweet spot.

- **Markdown: Why it matters for OUR data**
  - We have only 16 time points — extremely small sample
  - High model complexity will overfit to 16 points (high variance)
  - Too simple a model will miss real patterns (high bias)
  - This is WHY we use regularized models (Ridge, XGBoost) — they explicitly control complexity
  - Cross-validation strategy must account for small n

- **Code: Visual demonstration**
  - Generate a simple polynomial fitting example on synthetic data
  - Show degree=1 (underfit/high bias), degree=5 (good), degree=15 (overfit/high variance)
  - Plot training error vs test error as model complexity increases

- **Markdown: Connection to our model choices**
  - Ridge: lambda parameter controls bias-variance (high lambda → more bias, less variance)
  - Random Forest: n_trees and max_depth control it (deep trees → low bias, high variance)
  - XGBoost: learning_rate, max_depth, n_estimators, regularization params
  - SVR: C parameter (high C → low bias, high variance), kernel choice

- **Markdown: Our strategy**
  - Given n=16, we lean toward higher bias / lower variance (simpler models, stronger regularization)
  - We will use time series cross-validation (expanding window) to estimate generalization error
  - We will plot learning curves to visualize where each model sits on the bias-variance spectrum

## Deliverables
- Notebook section 6 with mathematical explanation, visual demo, and model-specific analysis
- Synthetic bias-variance plot saved to outputs/figures/

## Exit Criteria
- Mathematical formula present and explained
- Visual demonstration renders correctly
- Each of our 4 candidate models analyzed through the bias-variance lens
- Connection made between small sample size (n=16) and modeling strategy
- **STOP. Do not proceed to Phase 7 without explicit permission.**
