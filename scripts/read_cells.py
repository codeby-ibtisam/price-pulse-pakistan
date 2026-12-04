import json, sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")

with open("notebooks/spi_pipeline.ipynb", encoding="utf-8") as f:
    nb = json.load(f)

for idx in [138, 139, 147, 176]:
    c = nb["cells"][idx]
    print(f"\n{'='*60}")
    print(f"CELL {idx} ({c['cell_type']})")
    print('='*60)
    print("".join(c["source"]))
