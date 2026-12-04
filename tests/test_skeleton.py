"""Smoke tests confirming all src modules import without error."""
import importlib
import pytest

MODULES = [
    "src.data_loader",
    "src.cleaner",
    "src.outliers",
    "src.eda",
    "src.statistical_tests",
    "src.feature_engineering",
    "src.models",
    "src.error_analysis",
    "src.utils",
]


@pytest.mark.parametrize("module", MODULES)
def test_module_importable(module: str) -> None:
    importlib.import_module(module)
