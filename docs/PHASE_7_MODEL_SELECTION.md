# Phase 7 — Model Selection & Mathematical Justification

## Goal
Choose 3-4 forecasting models with full mathematical justification for each. Explain the math behind each model, its assumptions, loss function, why it suits our data.

---

## Step 7.1: Create src/feature_engineering.py
Before modeling, we need features. Build a module with functions to:
- **Lag features** — create lag-1, lag-2, lag-3 of national_avg (previous weeks' prices)
- **Rolling statistics** — rolling mean, rolling std (window=3 or 4)
- **Percentage changes** — week-over-week and cumulative
- **Commodity encoding** — one-hot or label encoding for sl_no / description
- **City aggregates** — mean/std across all cities per commodity per week
- **Time features** — week number, month, quarter (encoded cyclically if needed)
- **Target variable** — next week's national_avg (shifted forward by 1)
- **Train-test split** — time-respecting split: first 12 weeks for train, last 4 for test. NO shuffling.

## Step 7.2: Write tests for feature engineering
- Lag features have correct NaN pattern (first rows NaN)
- Rolling stats window produces expected number of valid values
- Train-test split is chronologically ordered (max train date < min test date)
- No data leakage: test set features don't use future information
- Feature matrix has no infinite values

**Gate: tests pass before Step 7.3.**

## Step 7.3: Notebook Section — Model Selection
Write in the notebook:

- **Markdown: "7. Model Selection"**

- **Markdown: "7a. Ridge Regression"**
  - Mathematical formulation: minimize ||y - Xw||² + α||w||²
  - Loss function: MSE + L2 penalty
  - Why it suits our data: handles multicollinearity between city prices (they move together), regularization prevents overfitting on n=16, closed-form solution (fast)
  - Assumptions: linear relationship between features and target
  - Hyperparameter: α (regularization strength)

- **Markdown: "7b. Random Forest"**
  - Mathematical formulation: ensemble of B decision trees, each trained on bootstrap sample. Prediction = average of all trees.
  - Loss function: MSE for regression trees (minimize variance within leaf nodes)
  - Why it suits our data: captures non-linear relationships, provides feature importance rankings, robust to outliers, no normality assumption
  - Assumptions: none strong (non-parametric)
  - Hyperparameters: n_estimators, max_depth, min_samples_split

- **Markdown: "7c. XGBoost"**
  - Mathematical formulation: sequential ensemble where each tree corrects the residuals of the previous. Objective = Σl(yᵢ, ŷᵢ) + ΣΩ(fₖ) where Ω is regularization
  - Loss function: MSE + L1/L2 regularization on tree complexity
  - Why it suits our data: handles mixed feature types, built-in regularization (crucial for n=16), handles missing values natively, typically best-performing for tabular data
  - Assumptions: none strong
  - Hyperparameters: learning_rate, max_depth, n_estimators, reg_alpha, reg_lambda

- **Markdown: "7d. Support Vector Regression (SVR)"**
  - Mathematical formulation: find f(x) = w·x + b such that deviations from y are at most ε. Minimize ½||w||² + CΣ(ξ + ξ*)
  - Loss function: ε-insensitive loss (errors within ε tube = zero cost)
  - Why it suits our data: works well with small datasets, kernel trick captures non-linearity, the ε-tube provides natural noise tolerance
  - Assumptions: features should be scaled (we'll use StandardScaler)
  - Hyperparameters: C, ε, kernel (rbf/linear/poly)

- **Markdown: "Why these 4 and not others"** — paragraph justifying the selection: linear + non-linear coverage, regularized options for small sample, ensemble + non-ensemble diversity, all are classical models (sir's requirement)

## Deliverables
- `src/feature_engineering.py` (tested)
- Tests for feature engineering (all green)
- Notebook section 7 with mathematical formulation of all 4 models
- Feature matrix and train/test sets ready for Phase 8

## Exit Criteria
- Feature engineering tests pass
- Each model has LaTeX formula, loss function, justification paragraph
- Train-test split verified (no data leakage, time-ordered)
- **STOP. Do not proceed to Phase 8 without explicit permission.**
