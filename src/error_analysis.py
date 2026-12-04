# Phase 7 — Error analysis and model comparison
from __future__ import annotations

import numpy as np
import pandas as pd


def compute_metrics(y_true: np.ndarray, y_pred: np.ndarray) -> dict[str, float]:
    """Compute MAE, RMSE, MAPE, and R² for a set of predictions.

    Args:
        y_true: Ground-truth target values.
        y_pred: Model predictions.

    Returns:
        Dict with keys 'MAE', 'RMSE', 'MAPE', 'R2'.
    """
    raise NotImplementedError


def compare_models(results: dict[str, dict[str, float]]) -> pd.DataFrame:
    """Assemble a comparison table from per-model metric dicts.

    Args:
        results: Mapping of model_name -> metrics dict from compute_metrics.

    Returns:
        DataFrame with models as rows and metrics as columns.
    """
    raise NotImplementedError


def plot_residuals(y_true: np.ndarray, y_pred: np.ndarray,
                   model_name: str, output_dir: str) -> None:
    """Save residual plot and predicted-vs-actual scatter for one model.

    Args:
        y_true: Ground-truth target values.
        y_pred: Model predictions.
        model_name: Used for plot title and filename.
        output_dir: Directory under outputs/figures/.
    """
    raise NotImplementedError
