# Phase 10 — Final Model Selection & Conclusion

## Goal
Select the best model based on metrics + error analysis, justify the choice, write conclusion.

---

## Step 10.1: Notebook Section — Final Model Selection
Write in the notebook:

- **Markdown: "10. Final Model Selection"**

- **Code: Final comparison table** — all 4 models, all 4 metrics, plus qualitative scores (residual health, overfitting risk)
  ```
  | Model         | MAE  | RMSE | MAPE% | R²   | Residuals | Overfit Risk |
  |---------------|------|------|-------|------|-----------|--------------|
  | Ridge         | ...  | ...  | ...   | ...  | Good/Fair | Low/Med/High |
  | Random Forest | ...  | ...  | ...   | ...  | ...       | ...          |
  | XGBoost       | ...  | ...  | ...   | ...  | ...       | ...          |
  | SVR           | ...  | ...  | ...   | ...  | ...       | ...          |
  ```

- **Code: Radar/spider chart** — visual comparison of all 4 models across all 4 metrics (normalized)

- **Markdown: "Why [Winner] is the best model"** — 2-3 paragraphs:
  - Which model has the best metrics overall (not just one metric — consider all 4)
  - Which model has the healthiest residuals (from Phase 9)
  - Which model has the lowest overfitting risk (from Phase 9 train-test gap)
  - Which model aligns best with our bias-variance analysis (from Phase 6)
  - If metrics disagree (e.g., Model A has lowest MAE but Model B has best R²), explain how you broke the tie and why

- **Code: Final model predictions plot** — the winning model's predictions vs actual, with error bands, on the full timeline (train + test)

- **Code: Feature importance** — if the winning model supports it (RF, XGBoost), show top features driving predictions. What matters most for SPI forecasting?

- **Markdown: "Limitations"** — honest paragraph about:
  - Small sample size (16 weeks)
  - Irregular time intervals (14 missing weeks)
  - PBS data quality (manual collection, potential reporting lag)
  - Models not tested on truly out-of-sample future data

## Step 10.2: Notebook Section — Conclusion
Write in the notebook:

- **Markdown: "11. Conclusion"** — 3-4 paragraphs:
  1. What we did: end-to-end pipeline from raw PBS data to trained models
  2. What we found: key EDA insights (price trends, volatility, city differences), statistical properties of SPI (normality, stationarity)
  3. Which model won and why (1-sentence summary with numbers)
  4. Practical implications: what this means for price monitoring in Pakistan
  5. Future work: more data, deep learning with more samples, real-time dashboard integration

## Step 10.3: Export notebook artifacts for dashboard
Save to outputs/ for Phase 11 dashboard consumption:
- `outputs/models/final_model.pkl` — the winning model
- `outputs/model_comparison.json` — metrics for all 4 models
- `outputs/predictions.csv` — actual vs predicted for all models on test set
- `outputs/eda_summary.json` — key EDA statistics
- `outputs/residuals.csv` — residuals for all models
- `outputs/feature_importance.json` — if available

## Deliverables
- Notebook sections 10 (Final Selection) and 11 (Conclusion)
- Final comparison table with qualitative assessment
- Winning model highlighted with justification
- Limitation and future work paragraphs
- Exported artifacts for dashboard

## Exit Criteria
- Final model selected with multi-criteria justification (not just "lowest MAE")
- Conclusion connects all phases into a coherent story
- All artifacts exported for dashboard consumption
- **STOP. Do not proceed to Phase 11 without explicit permission.**
