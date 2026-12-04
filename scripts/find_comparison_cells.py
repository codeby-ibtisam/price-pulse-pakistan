import json, sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")

with open("notebooks/spi_pipeline.ipynb", encoding="utf-8") as f:
    nb = json.load(f)

keywords = ["radar", "compare_models", "model_comparison", "best model",
            "final comparison", "predictions.csv", "residuals.csv",
            "model_comparison.json", "Final Model", "12.6", "12.7", "12.8"]

for i, c in enumerate(nb["cells"]):
    src = "".join(c["source"])
    if any(k.lower() in src.lower() for k in keywords):
        ctype = c["cell_type"]
        print(f"\n=== CELL {i} ({ctype}) ===")
        print(src[:600])
