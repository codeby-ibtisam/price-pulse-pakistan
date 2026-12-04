# Phase 8 — Training & Evaluation

## Goal
Train all 4 models, evaluate on the test set, compare metrics side by side.

---

## Step 8.1: Create src/models.py
Build a module with functions to:
- **Train model** — generic function accepting model object + train data, returns fitted model
- **Predict** — generate predictions on test set
- **Evaluate** — compute MAE, RMSE, MAPE, R² for a set of predictions
- **Time series cross-validation** — expanding window CV (start with 6 weeks, add 1 each fold, predict next). Important: standard k-fold CANNOT be used on time series — it leaks future data.
- **Hyperparameter tuning** — GridSearchCV or manual grid with TimeSeriesSplit for each model. Keep grids small (n=16 means large grids will overfit to CV folds).
- **Model comparison table** — generate a DataFrame with model names as rows, metrics as columns
- **Save model** — pickle/joblib to outputs/models/
- **Actual vs Predicted plot** — per model, overlay actual and predicted on test set timeline

## Step 8.2: Write tests/test_models.py
Tests to write:
- Evaluate function returns all 4 metrics (MAE, RMSE, MAPE, R²)
- MAE and RMSE are non-negative
- R² is between -inf and 1 (can be negative for bad models)
- MAPE handles zero actual values gracefully (no division by zero)
- Time series CV produces correct number of folds
- Time series CV respects chronological order (train max < test min in every fold)
- Model comparison table has correct shape (4 rows × 4 columns)

**Gate: `pytest tests/test_models.py -v` — ALL pass before Step 8.3.**

## Step 8.3: Notebook Section — Training & Results
Write in the notebook:

- **Markdown: "8. Model Training & Evaluation"** — training approach, why time series CV, metrics definitions in LaTeX

- **Code: Train each model** — fit Ridge, Random Forest, XGBoost, SVR on training data
- **Code: Hyperparameter tuning** — small grids, TimeSeriesSplit, print best params per model
- **Code: Predict on test set** — generate predictions for all 4 models
- **Code: Evaluation metrics** — compute all 4 metrics for all 4 models

- **Code: Comparison table**
  ```
  | Model         | MAE    | RMSE   | MAPE(%) | R²     |
  |---------------|--------|--------|---------|--------|
  | Ridge         |  ...   |  ...   |  ...    |  ...   |
  | Random Forest |  ...   |  ...   |  ...    |  ...   |
  | XGBoost       |  ...   |  ...   |  ...    |  ...   |
  | SVR           |  ...   |  ...   |  ...    |  ...   |
  ```

- **Code: Actual vs Predicted plots** — one per model, all on same time axis
- **Code: Combined overlay** — all 4 predictions + actual on one chart

- **Markdown: Results interpretation** — paragraph analyzing: which model has lowest MAE? Lowest RMSE? Best R²? Do the metrics agree or disagree? Why might one model outperform others? Any surprises?

## Deliverables
- `src/models.py` (tested)
- `tests/test_models.py` (all green)
- Notebook section 8 with comparison table, plots, and interpretation
- Trained models saved to outputs/models/
- Comparison metrics saved for dashboard consumption

## Exit Criteria
- Tests pass
- All 4 models trained and evaluated
- Comparison table present with all metrics
- Actual vs Predicted plots rendered
- Written interpretation of results
- **STOP. Do not proceed to Phase 9 without explicit permission.**
