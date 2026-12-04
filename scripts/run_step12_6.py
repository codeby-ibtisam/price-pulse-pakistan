"""
Execute the Step 12.6 code cells outside the notebook to produce and export all artifacts.
Reproduces the notebook variable scope from Phase 12 (cells 156-176) then runs cells 180, 182, 186.
"""
import warnings, logging, os, json
warnings.filterwarnings("ignore")
logging.getLogger("prophet").setLevel(logging.WARNING)
logging.getLogger("cmdstanpy").setLevel(logging.WARNING)

import joblib
import numpy as np
import pandas as pd
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from statsmodels.graphics.tsaplots import plot_acf

from src.feature_engineering import build_feature_matrix
from src.models import (
    train_sarimax, predict_sarimax,
    train_prophet_panel,
    evaluate, compare_models,
    plot_actual_vs_predicted,
)

os.makedirs("outputs", exist_ok=True)
os.makedirs("outputs/figures", exist_ok=True)

# ── Load data (same as notebook cell 156) ────────────────────────────────────
print("Loading data and models...")
df_master = pd.read_csv("data/spi_master_commodities.csv")
fm = build_feature_matrix(df_master)
X_train, X_test = fm["X_train"], fm["X_test"]
y_train_arr = np.asarray(fm["y_train"])
y_test_arr  = np.asarray(fm["y_test"])
train_df = fm["train_df"].reset_index(drop=True)
test_df  = fm["test_df"].reset_index(drop=True)

model_objects_4 = {
    "Ridge":         joblib.load("outputs/models/ridge.joblib"),
    "Lasso":         joblib.load("outputs/models/lasso.joblib"),
    "XGBoost":       joblib.load("outputs/models/xgboost.joblib"),
    "Random Forest": joblib.load("outputs/models/random_forest.joblib"),
}
from src.models import predict as sk_predict
predictions_4  = {name: sk_predict(m, X_test)  for name, m in model_objects_4.items()}
train_preds_4  = {name: sk_predict(m, X_train) for name, m in model_objects_4.items()}
print("  X_train:", X_train.shape, "| X_test:", X_test.shape)

# ── Train SARIMAX (same as notebook cell 158) ─────────────────────────────────
print("Training SARIMAX...")
sarimax_model   = train_sarimax(y_train_arr, X_train)
sarimax_preds   = predict_sarimax(sarimax_model, X_test)
sarimax_metrics = evaluate(y_test_arr, sarimax_preds)
sarimax_fv      = np.asarray(sarimax_model.fittedvalues, dtype=float)
order = sarimax_model.model.order
print(f"  SARIMAX order: {order}  AIC={sarimax_model.aic:.2f}")
print(f"  Test MAE={sarimax_metrics['MAE']:.4f}  RMSE={sarimax_metrics['RMSE']:.4f}")

# ── Train Prophet (same as notebook cell 161) ─────────────────────────────────
print("Training Prophet (51 per-commodity models)...")
prophet_preds, prophet_train_preds = train_prophet_panel(
    train_df, test_df,
    target_col="national_avg",
    date_col="week_ending",
    date_fmt="%d-%m-%Y",
    commodity_col="sl_no",
)
prophet_metrics    = evaluate(y_test_arr,  prophet_preds)
prophet_tr_metrics = evaluate(y_train_arr, prophet_train_preds)
print(f"  Test MAE={prophet_metrics['MAE']:.4f}  RMSE={prophet_metrics['RMSE']:.4f}")

# ============================================================================
# CELL 180 — 6-model comparison table
# ============================================================================
print("\n--- Cell 180: 6-model comparison table ---")

all_preds = {
    "Ridge":         predictions_4["Ridge"],
    "Lasso":         predictions_4["Lasso"],
    "XGBoost":       predictions_4["XGBoost"],
    "Random Forest": predictions_4["Random Forest"],
    "SARIMAX":       sarimax_preds,
    "Prophet":       prophet_preds,
}
all_train_preds = {
    "Ridge":         train_preds_4["Ridge"],
    "Lasso":         train_preds_4["Lasso"],
    "XGBoost":       train_preds_4["XGBoost"],
    "Random Forest": train_preds_4["Random Forest"],
    "SARIMAX":       np.asarray(sarimax_model.fittedvalues, dtype=float),
    "Prophet":       prophet_train_preds,
}

six_metrics = {}
for name in all_preds:
    te = evaluate(y_test_arr,  all_preds[name])
    tr = evaluate(y_train_arr, all_train_preds[name])
    ratio = te["MAE"] / tr["MAE"] if tr["MAE"] > 0 else float("inf")
    resid = np.asarray(y_test_arr, dtype=float) - np.asarray(all_preds[name], dtype=float)
    six_metrics[name] = {
        "MAE":      te["MAE"],
        "RMSE":     te["RMSE"],
        "MAPE":     te["MAPE"],
        "R2":       te["R2"],
        "TrainMAE": tr["MAE"],
        "Ratio":    ratio,
        "ResidStd": float(np.std(resid)),
        "ResidMax": float(np.max(np.abs(resid))),
    }

resid_health = {
    "Ridge":         "Moderate",
    "Lasso":         "Moderate",
    "XGBoost":       "Moderate",
    "Random Forest": "Good",
    "SARIMAX":       "Poor",
    "Prophet":       "Moderate",
}
overfit_risk = {}
for name, m in six_metrics.items():
    r = m["Ratio"]
    if r < 1.2:
        overfit_risk[name] = "Low"
    elif r < 2.0:
        overfit_risk[name] = "Moderate"
    else:
        overfit_risk[name] = "High"

rows = []
for name in all_preds:
    m = six_metrics[name]
    mape_str = f"{m['MAPE']:.2f}" if not np.isnan(m["MAPE"]) else "n/a"
    rows.append({
        "Model":            name,
        "MAE":              round(m["MAE"],  2),
        "RMSE":             round(m["RMSE"], 2),
        "MAPE%":            mape_str,
        "R2":               round(m["R2"],   4),
        "Train/Test Ratio": f"{m['Ratio']:.2f}x",
        "Residual Health":  resid_health[name],
        "Overfit Risk":     overfit_risk[name],
    })

comp6_df = pd.DataFrame(rows).set_index("Model").sort_values("RMSE")
print(comp6_df.to_string())
print()
for col, best_fn, label in [("MAE", "idxmin", "Best MAE"),
                             ("RMSE","idxmin", "Best RMSE"),
                             ("R2",  "idxmax", "Best R2")]:
    best = getattr(comp6_df[col], best_fn)()
    print(f"  {label}: {best} ({comp6_df.at[best, col]})")

# ============================================================================
# CELL 182 — 6-model radar chart
# ============================================================================
print("\n--- Cell 182: 6-model radar chart ---")

model_names_6 = ["Ridge", "Lasso", "XGBoost", "Random Forest", "SARIMAX", "Prophet"]
colors_6 = ["#e41a1c", "#ff7f00", "#377eb8", "#4daf4a", "#984ea3", "#a65628"]

metrics_raw_6 = {
    name: [
        six_metrics[name]["MAE"],
        six_metrics[name]["RMSE"],
        six_metrics[name]["R2"],
        six_metrics[name]["Ratio"],
        six_metrics[name]["ResidStd"],
    ]
    for name in model_names_6
}

axes_labels = [
    "MAE\n(lower=better)",
    "RMSE\n(lower=better)",
    "R2\n(higher=better)",
    "Train/Test Ratio\n(lower=better)",
    "Residual sigma\n(lower=better)",
]
n_axes = len(axes_labels)

raw_matrix = np.array([metrics_raw_6[n] for n in model_names_6])
col_min = raw_matrix.min(axis=0)
col_max = raw_matrix.max(axis=0)

normed = np.zeros_like(raw_matrix)
for j in range(n_axes):
    rng = col_max[j] - col_min[j]
    if rng == 0:
        normed[:, j] = 1.0
    elif j == 2:
        normed[:, j] = (raw_matrix[:, j] - col_min[j]) / rng
    else:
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
ax.set_yticklabels(["0.25", "0.50", "0.75", "1.00"], fontsize=7)
ax.set_ylim(0, 1)
ax.set_title(
    "Model Comparison - 6-Model Normalised Radar Chart\n(outer edge = best performance)",
    pad=22, fontsize=11,
)
ax.legend(loc="upper right", bbox_to_anchor=(1.35, 1.15), fontsize=9)
plt.tight_layout()
plt.savefig("outputs/figures/radar_chart_6models.png", dpi=150, bbox_inches="tight")
plt.close()
print("Saved: outputs/figures/radar_chart_6models.png")

# ============================================================================
# CELL 186 — Export updated artifacts
# ============================================================================
print("\n--- Cell 186: Export artifacts ---")

# 1. model_comparison.json
cmp_json = {}
for name in all_preds:
    m = six_metrics[name]
    cmp_json[name] = {
        "MAE":            round(m["MAE"],      4),
        "RMSE":           round(m["RMSE"],     4),
        "MAPE":           round(m["MAPE"],     4) if not np.isnan(m["MAPE"]) else None,
        "R2":             round(m["R2"],       4),
        "TrainMAE":       round(m["TrainMAE"], 4),
        "TrainTestRatio": round(m["Ratio"],    4),
        "ResidualStd":    round(m["ResidStd"], 4),
        "ResidualHealth": resid_health[name],
        "OverfitRisk":    overfit_risk[name],
    }
with open("outputs/model_comparison.json", "w") as f:
    json.dump(cmp_json, f, indent=2)
print("Saved: outputs/model_comparison.json  (6 models)")

# 2. predictions.csv
pred_rows = []
for i in range(len(y_test_arr)):
    row = {"obs_index": i, "actual": round(float(y_test_arr[i]), 4)}
    for name, preds in all_preds.items():
        col = name.lower().replace(" ", "_") + "_pred"
        row[col] = round(float(preds[i]), 4)
    pred_rows.append(row)
pred_df = pd.DataFrame(pred_rows)
pred_df.to_csv("outputs/predictions.csv", index=False)
print(f"Saved: outputs/predictions.csv        ({len(pred_df)} rows, {len(pred_df.columns)} cols)")

# 3. residuals.csv
resid_rows = []
for i in range(len(y_test_arr)):
    row = {"obs_index": i, "actual": round(float(y_test_arr[i]), 4)}
    for name, preds in all_preds.items():
        col = name.lower().replace(" ", "_") + "_residual"
        row[col] = round(float(y_test_arr[i]) - float(preds[i]), 4)
    resid_rows.append(row)
resid_df = pd.DataFrame(resid_rows)
resid_df.to_csv("outputs/residuals.csv", index=False)
print(f"Saved: outputs/residuals.csv          ({len(resid_df)} rows, {len(resid_df.columns)} cols)")

# 4. eda_summary.json
eda_path = "outputs/eda_summary.json"
if os.path.exists(eda_path):
    with open(eda_path) as f:
        eda = json.load(f)
else:
    eda = {}
eda["n_models_compared"]       = 6
eda["winner"]                   = "Random Forest"
eda["winner_test_mae"]          = round(float(six_metrics["Random Forest"]["MAE"]),  4)
eda["winner_test_rmse"]         = round(float(six_metrics["Random Forest"]["RMSE"]), 4)
eda["winner_r2"]                = round(float(six_metrics["Random Forest"]["R2"]),   4)
eda["winner_train_test_ratio"]  = round(float(six_metrics["Random Forest"]["Ratio"]),4)
eda["phase12_sarimax_rmse"]     = round(float(six_metrics["SARIMAX"]["RMSE"]),       4)
eda["phase12_prophet_rmse"]     = round(float(six_metrics["Prophet"]["RMSE"]),       4)
with open(eda_path, "w") as f:
    json.dump(eda, f, indent=2)
print("Updated: outputs/eda_summary.json      (winner block refreshed)")

print("\nStep 12.6 complete. All artifacts exported.")

# ── Sanity checks ──────────────────────────────────────────────────────────
print("\nSanity checks:")
print(f"  model_comparison.json keys: {list(cmp_json.keys())}")
print(f"  predictions.csv columns:    {list(pred_df.columns)}")
print(f"  residuals.csv columns:      {list(resid_df.columns)}")
