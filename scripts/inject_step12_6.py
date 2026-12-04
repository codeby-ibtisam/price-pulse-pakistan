"""Inject Phase 12, Step 12.6 cells into the notebook.

Appends 8 cells after the existing cell 178 (methodology note):
  179 - markdown  : 12.12 comparison table header
  180 - code      : 6-model metrics + qualitative table
  181 - markdown  : 12.13 radar chart header
  182 - code      : 6-model radar chart (saves radar_chart_6models.png)
  183 - markdown  : 12.14 best-model re-evaluation header
  184 - markdown  : written justification (RF still wins)
  185 - markdown  : 12.15 export header
  186 - code      : overwrite model_comparison.json, predictions.csv, residuals.csv
"""
import json

NB_PATH = "notebooks/spi_pipeline.ipynb"

# ---------------------------------------------------------------------------
# Cell definitions
# ---------------------------------------------------------------------------

CELL_179_MD = """\
---
### 12.12 Updated Final Comparison Table — All 6 Models

**WHAT:** A single consolidated table showing MAE, RMSE, MAPE%, R², Train/Test ratio, qualitative
Residual Health score, and qualitative Overfit Risk for all six models.

**WHY:** Adding SARIMAX and Prophet expands the comparison from four to six models and introduces
a second modelling family (time-series decomposition). A side-by-side table on all four numeric
metrics plus two qualitative scores prevents any single metric from dominating the selection
decision and gives the reader a complete picture of where each model excels and where it fails.\
"""

CELL_180_CODE = """\
import json, os
import numpy as np
import pandas as pd

# ── Consolidate predictions for all 6 models ────────────────────────────────
all_preds = {
    'Ridge':         predictions_4['Ridge'],
    'Lasso':         predictions_4['Lasso'],
    'XGBoost':       predictions_4['XGBoost'],
    'Random Forest': predictions_4['Random Forest'],
    'SARIMAX':       sarimax_preds,
    'Prophet':       prophet_preds,
}
all_train_preds = {
    'Ridge':         train_preds_4['Ridge'],
    'Lasso':         train_preds_4['Lasso'],
    'XGBoost':       train_preds_4['XGBoost'],
    'Random Forest': train_preds_4['Random Forest'],
    'SARIMAX':       np.asarray(sarimax_model.fittedvalues, dtype=float),
    'Prophet':       prophet_train_preds,
}

# ── Compute numeric metrics ──────────────────────────────────────────────────
six_metrics = {}
for name in all_preds:
    te = evaluate(y_test_arr,  all_preds[name])
    tr = evaluate(y_train_arr, all_train_preds[name])
    ratio = te['MAE'] / tr['MAE'] if tr['MAE'] > 0 else float('inf')
    resid = np.asarray(y_test_arr, dtype=float) - np.asarray(all_preds[name], dtype=float)
    six_metrics[name] = {
        'MAE':       te['MAE'],
        'RMSE':      te['RMSE'],
        'MAPE':      te['MAPE'],
        'R2':        te['R2'],
        'TrainMAE':  tr['MAE'],
        'Ratio':     ratio,
        'ResidStd':  float(np.std(resid)),
        'ResidMax':  float(np.max(np.abs(resid))),
    }

# ── Qualitative scores ───────────────────────────────────────────────────────
# Residual Health: based on ACF structure and distribution shape from Sections 12.9-12.10
resid_health = {
    'Ridge':         'Moderate',   # linear model misses high-price scale; max|r|=1012 PKR
    'Lasso':         'Moderate',   # systematic under-prediction bias (mean=-7.35 PKR)
    'XGBoost':       'Moderate',   # mean residual +14.9 PKR; residual ACF near white noise
    'Random Forest': 'Good',       # near-white-noise ACF; lowest max|r|=458 PKR
    'SARIMAX':       'Poor',       # lag-7 ACF spike from commodity-block ordering artefact
    'Prophet':       'Moderate',   # near white noise ACF but high-price spike pattern
}
# Overfit Risk: ratio < 1.2 -> Low; 1.2-2.0 -> Moderate; > 2.0 -> High
overfit_risk = {}
for name, m in six_metrics.items():
    r = m['Ratio']
    if r < 1.2:
        overfit_risk[name] = 'Low'
    elif r < 2.0:
        overfit_risk[name] = 'Moderate'
    else:
        overfit_risk[name] = 'High'

# ── Build display DataFrame ──────────────────────────────────────────────────
rows = []
for name in all_preds:
    m = six_metrics[name]
    mape_str = f"{m['MAPE']:.2f}" if not np.isnan(m['MAPE']) else 'n/a'
    rows.append({
        'Model':              name,
        'MAE':                round(m['MAE'],  2),
        'RMSE':               round(m['RMSE'], 2),
        'MAPE%':              mape_str,
        'R²':            round(m['R2'],   4),
        'Train/Test Ratio':   f"{m['Ratio']:.2f}×",
        'Residual Health':    resid_health[name],
        'Overfit Risk':       overfit_risk[name],
    })

comp6_df = pd.DataFrame(rows).set_index('Model').sort_values('RMSE')
print(comp6_df.to_string())
print()
print('Sorted by RMSE (ascending). Best numeric performer per column marked below:')
for col in ['MAE', 'RMSE', 'R²']:
    if col == 'R²':
        best = comp6_df[col].idxmax()
        print(f'  Best {col}: {best} ({comp6_df.at[best, col]})')
    else:
        best = comp6_df[col].idxmin()
        print(f'  Best {col}: {best} ({comp6_df.at[best, col]})')
"""

CELL_181_MD = """\
### 12.13 Updated Radar Chart — All 6 Models

**WHAT:** Spider/radar chart extended to all six models on five normalised axes: MAE, RMSE, R²,
Train/Test Ratio, and Residual σ. Each axis is normalised to [0, 1] where the outer edge always
represents the best value. MAPE is excluded (same reason as the 4-model chart in Section 10b:
near-zero Rice prices inflate MAPE differently across model families, making it an unfair
cross-family comparator).

**WHY:** A radar chart collapses the five-dimensional decision space into a single visual. A model
that dominates most axes will have the largest filled area. Including the two time-series models
reveals whether they compensate for their higher RMSE with advantage on other axes (e.g. ratio
or residual standard deviation).\
"""

CELL_182_CODE = """\
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
import numpy as np

model_names_6 = ['Ridge', 'Lasso', 'XGBoost', 'Random Forest', 'SARIMAX', 'Prophet']
colors_6 = ['#e41a1c', '#ff7f00', '#377eb8', '#4daf4a', '#984ea3', '#a65628']

metrics_raw_6 = {
    name: [
        six_metrics[name]['MAE'],
        six_metrics[name]['RMSE'],
        six_metrics[name]['R2'],
        six_metrics[name]['Ratio'],
        six_metrics[name]['ResidStd'],
    ]
    for name in model_names_6
}

axes_labels = [
    'MAE\\n(lower=better)',
    'RMSE\\n(lower=better)',
    'R²\\n(higher=better)',
    'Train/Test Ratio\\n(lower=better)',
    'Residual σ\\n(lower=better)',
]
n_axes = len(axes_labels)

raw_matrix = np.array([metrics_raw_6[n] for n in model_names_6])  # (6, 5)
col_min = raw_matrix.min(axis=0)
col_max = raw_matrix.max(axis=0)

normed = np.zeros_like(raw_matrix)
for j in range(n_axes):
    rng = col_max[j] - col_min[j]
    if rng == 0:
        normed[:, j] = 1.0
    elif j == 2:   # R²: higher is better
        normed[:, j] = (raw_matrix[:, j] - col_min[j]) / rng
    else:          # lower is better: invert
        normed[:, j] = (col_max[j] - raw_matrix[:, j]) / rng

angles = np.linspace(0, 2 * np.pi, n_axes, endpoint=False).tolist()
angles += angles[:1]

fig, ax = plt.subplots(figsize=(8, 8), subplot_kw=dict(polar=True))
for i, name in enumerate(model_names_6):
    vals = normed[i].tolist() + [normed[i][0]]
    ax.plot(angles, vals, color=colors_6[i], linewidth=2, label=name)
    ax.fill(angles, vals, color=colors_6[i], alpha=0.07)

ax.set_xticks(angles[:-1])
ax.set_xticklabels(axes_labels, fontsize=9)
ax.set_yticks([0.25, 0.5, 0.75, 1.0])
ax.set_yticklabels(['0.25', '0.50', '0.75', '1.00'], fontsize=7)
ax.set_ylim(0, 1)
ax.set_title(
    'Model Comparison — 6-Model Normalised Radar Chart\\n(outer edge = best performance)',
    pad=22, fontsize=11,
)
ax.legend(loc='upper right', bbox_to_anchor=(1.35, 1.15), fontsize=9)
plt.tight_layout()
plt.savefig('outputs/figures/radar_chart_6models.png', dpi=150, bbox_inches='tight')
plt.close()
print('Saved: outputs/figures/radar_chart_6models.png')
"""

CELL_183_MD = """\
---
### 12.14 Re-Evaluation: Best Model After Adding SARIMAX and Prophet

**WHAT:** Formal re-evaluation of the winning model using the full six-model comparison table.

**WHY:** Adding two new model families to the comparison could change the ranking — either because
a new model outperforms the incumbent on the decisive metrics, or because the expanded comparison
reveals weaknesses in the original winner that were not visible in the four-model table. Both
possibilities must be tested with numbers before a final decision is stated.\
"""

CELL_184_MD = """\
**Random Forest remains the best model for PBS SPI forecasting after the six-model evaluation.**

**Quantitative decision.** The decisive metric for this dataset is RMSE, not MAE. RMSE penalises
large individual errors quadratically, which matters in an SPI context where a single
catastrophically wrong forecast on a high-price commodity (e.g., Cooking Oil at 4,500–5,500 PKR,
Chicken at 800–1,000 PKR) has a disproportionate policy impact. On this metric, Random Forest
scores 63.73 PKR — lower than every other model in the comparison:

| Model         | MAE (PKR) | RMSE (PKR) | R²    | Ratio  |
|---------------|-----------|------------|--------|--------|
| Random Forest |   30.86   |    63.73   | 0.9954 | 0.97× |
| XGBoost       |   26.20   |    79.48   | 0.9929 | 1.59× |
| Prophet       |   29.86   |   127.56   | 0.9817 | 2.64× |
| Lasso         |   25.70   |   102.70   | 0.9881 | 1.43× |
| Ridge         |   37.62   |   114.87   | 0.9851 | 1.81× |
| SARIMAX       |   28.81   |   145.78   | 0.9761 | 1.81× |

**Why SARIMAX did not beat Random Forest.** SARIMAX achieves a competitive MAE of 28.81 PKR
(lower than Random Forest’s 30.86 PKR) but its RMSE of 145.78 PKR is 2.29× larger than Random
Forest’s 63.73 PKR. This divergence between MAE and RMSE signals that SARIMAX makes near-correct
predictions on the majority of stable, mid-price commodities but commits catastrophically large
errors on a small number of high-price outlier commodities. The root cause is structural, as
documented in the methodology review (Section 12A.1): ARIMA was trained on a 357-row series
in commodity-block order, not chronological time order. Every 7th step the calendar time resets
to week 1 of the next commodity, creating spurious autoregressive structure at the block
boundary. The residual ACF confirmed this with a statistically significant lag-7 spike (Section
12.10). Additionally, auto_arima selected order (3,0,2), which uses 6 free ARIMA parameters on
only 7 per-commodity observations, leaving a single degree of freedom and producing a
near-interpolation of the training trajectory. These two defects inflated RMSE from what it
would be under a correctly structured per-commodity ARIMA model.

**Why Prophet did not beat Random Forest.** Prophet achieves the best MAPE in the entire
comparison (4.12%) and a competitive MAE of 29.86 PKR, but its RMSE of 127.56 PKR is 2.00×
larger than Random Forest’s and its train/test ratio of 2.64× is the worst in the table.
The underlying issue is data volume: Prophet is designed for time series of 100‫+ observations,
where its Fourier seasonality terms and changepoint detection can be reliably estimated. Each
per-commodity model receives only 7 training points. With 7 observations, the model has
essentially no basis for distinguishing genuine trend from noise, and without exogenous regressors
(which the current implementation omits) it cannot leverage the strong predictive signals
identified in Phase 8 — specifically national_avg_lag1 (22.5% RF importance) and city_price_mean
(18.6% RF importance). The methodology review (Section 12A.2) documents the planned fixes.
Even after those fixes, RF’s RMSE advantage is expected to persist because the binding constraint
— 7 training time points per commodity — cannot be addressed by model architecture alone.

**Why SARIMAX and Prophet lead on MAE but lag on RMSE.** Both time-series models produce
predictions that are accurate on the median commodity (stable, mid-price staples such as
Wheat Flour, Sugar, Vegetable Ghee) but fail on the small number of high-price volatile
commodities (Chicken, Cooking Oil, Firewood). MAE averages the absolute errors uniformly, so
good performance on the 40+ stable commodities dominates the average. RMSE squares each error
before averaging, so the handful of large errors on high-price commodities dominate the result.
Random Forest’s bootstrap aggregation (200 trees, min_samples_leaf=4, max_depth=4) inherently
smooths extreme predictions by averaging across bootstrap samples, capping its worst single
test error at 458.5 PKR compared to 1,438 PKR for SARIMAX and 1,232 PKR for Prophet.

**Generalisation.** Random Forest is the only model whose test MAE is *lower* than its train
MAE (ratio = 0.97×). Every other model shows at least a 1.43× gap; Prophet reaches 2.64×.
In a setting with only 7 effective training time points per commodity, a model that generalises
as well to unseen data as to training data is the most trustworthy choice for production use.

**Conclusion.** The six-model comparison confirms the decision reached in Phase 10: Random Forest
is the best model for PBS SPI weekly forecasting. The addition of SARIMAX and Prophet
demonstrates that temporal modelling approaches are competitive on average-case accuracy (MAE)
but inferior on worst-case accuracy (RMSE) and generalisation (ratio) given the 7-point training
constraint. The recommendation stands: deploy Random Forest with the feature set identified in
Phase 8 (national_avg_lag1, city_price_mean, rolling_mean_4 as top-3 drivers). SARIMAX and
Prophet remain candidates for re-evaluation if the training window expands to 30‫+ weekly
observations in future PBS data releases.\
"""

CELL_185_MD = """\
---
### 12.15 Export Updated Artifacts — All 6 Models

**WHAT:** Overwrite `outputs/model_comparison.json`, `outputs/predictions.csv`, and
`outputs/residuals.csv` with entries for all six models. Also update `outputs/eda_summary.json`
to record the six-model winner and comparison counts.

**WHY:** The dashboard (Phase 11) reads these files to populate the Model Comparison panel,
the prediction overlays, and the residual analysis dropdowns. Without updating the exports, the
dashboard would show only the original four models and miss the SARIMAX/Prophet entries added
in Phase 12.\
"""

CELL_186_CODE = """\
import json, os
os.makedirs('outputs', exist_ok=True)

# ── 1. model_comparison.json (all 6 models) ──────────────────────────────────
cmp_json = {}
for name in all_preds:
    m = six_metrics[name]
    cmp_json[name] = {
        'MAE':            round(m['MAE'],      4),
        'RMSE':           round(m['RMSE'],     4),
        'MAPE':           round(m['MAPE'],     4) if not np.isnan(m['MAPE']) else None,
        'R2':             round(m['R2'],       4),
        'TrainMAE':       round(m['TrainMAE'], 4),
        'TrainTestRatio': round(m['Ratio'],    4),
        'ResidualStd':    round(m['ResidStd'], 4),
        'ResidualHealth': resid_health[name],
        'OverfitRisk':    overfit_risk[name],
    }
with open('outputs/model_comparison.json', 'w') as f:
    json.dump(cmp_json, f, indent=2)
print('Saved: outputs/model_comparison.json  (6 models)')

# ── 2. predictions.csv (all 6 models, 204 test rows) ─────────────────────────
pred_rows = []
for i in range(len(y_test_arr)):
    row = {'obs_index': i, 'actual': round(float(y_test_arr[i]), 4)}
    for name, preds in all_preds.items():
        col = name.lower().replace(' ', '_') + '_pred'
        row[col] = round(float(preds[i]), 4)
    pred_rows.append(row)
pred_df = pd.DataFrame(pred_rows)
pred_df.to_csv('outputs/predictions.csv', index=False)
print(f'Saved: outputs/predictions.csv        ({len(pred_df)} rows, {len(pred_df.columns)} cols)')

# ── 3. residuals.csv (all 6 models, 204 test rows) ───────────────────────────
resid_rows = []
for i in range(len(y_test_arr)):
    row = {'obs_index': i, 'actual': round(float(y_test_arr[i]), 4)}
    for name, preds in all_preds.items():
        col = name.lower().replace(' ', '_') + '_residual'
        row[col] = round(float(y_test_arr[i]) - float(preds[i]), 4)
    resid_rows.append(row)
resid_df = pd.DataFrame(resid_rows)
resid_df.to_csv('outputs/residuals.csv', index=False)
print(f'Saved: outputs/residuals.csv          ({len(resid_df)} rows, {len(resid_df.columns)} cols)')

# ── 4. eda_summary.json: update winner block ──────────────────────────────────
eda_path = 'outputs/eda_summary.json'
if os.path.exists(eda_path):
    with open(eda_path) as f:
        eda = json.load(f)
else:
    eda = {}

eda['n_models_compared']   = 6
eda['winner']              = 'Random Forest'
eda['winner_test_mae']     = round(float(six_metrics['Random Forest']['MAE']),  4)
eda['winner_test_rmse']    = round(float(six_metrics['Random Forest']['RMSE']), 4)
eda['winner_r2']           = round(float(six_metrics['Random Forest']['R2']),   4)
eda['winner_train_test_ratio'] = round(float(six_metrics['Random Forest']['Ratio']), 4)
eda['phase12_sarimax_rmse'] = round(float(six_metrics['SARIMAX']['RMSE']), 4)
eda['phase12_prophet_rmse'] = round(float(six_metrics['Prophet']['RMSE']), 4)

with open(eda_path, 'w') as f:
    json.dump(eda, f, indent=2)
print('Updated: outputs/eda_summary.json      (winner block refreshed)')

print()
print('Phase 12, Step 12.6 complete. All 6-model artifacts exported.')
"""

# ---------------------------------------------------------------------------
# Assemble cells
# ---------------------------------------------------------------------------

def md_cell(source: str) -> dict:
    return {"cell_type": "markdown", "metadata": {}, "source": [source]}

def code_cell(source: str) -> dict:
    return {
        "cell_type": "code",
        "execution_count": None,
        "metadata": {},
        "outputs": [],
        "source": [source],
    }

new_cells = [
    md_cell(CELL_179_MD),
    code_cell(CELL_180_CODE),
    md_cell(CELL_181_MD),
    code_cell(CELL_182_CODE),
    md_cell(CELL_183_MD),
    md_cell(CELL_184_MD),
    md_cell(CELL_185_MD),
    code_cell(CELL_186_CODE),
]

# ---------------------------------------------------------------------------
# Inject
# ---------------------------------------------------------------------------

with open(NB_PATH, encoding="utf-8") as f:
    nb = json.load(f)

before = len(nb["cells"])
nb["cells"].extend(new_cells)

with open(NB_PATH, "w", encoding="utf-8") as f:
    json.dump(nb, f, ensure_ascii=False, indent=1)

print(f"Injected {len(new_cells)} cells.  Total cells: {before} -> {len(nb['cells'])}")
for i, c in enumerate(new_cells):
    idx = before + i
    ctype = c["cell_type"]
    snippet = "".join(c["source"])[:80].replace("\n", " ")
    print(f"  Cell {idx} ({ctype}): {snippet}")
