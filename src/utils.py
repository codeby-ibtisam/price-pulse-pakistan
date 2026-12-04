# Shared utilities used across phases
from __future__ import annotations

import os
from pathlib import Path

RANDOM_STATE = 42
FIGURES_DIR = Path("outputs/figures")
MODELS_DIR = Path("outputs/models")


def ensure_dir(path: str | Path) -> Path:
    """Create directory (and parents) if it does not exist.

    Args:
        path: Directory path to create.

    Returns:
        Resolved Path object.
    """
    p = Path(path)
    p.mkdir(parents=True, exist_ok=True)
    return p


def set_plot_style() -> None:
    """Apply project-wide matplotlib/seaborn style settings."""
    raise NotImplementedError
