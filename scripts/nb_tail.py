import json, sys

with open("notebooks/spi_pipeline.ipynb", encoding="utf-8") as f:
    nb = json.load(f)

cells = nb["cells"]
print(f"Total cells: {len(cells)}")

for i, c in enumerate(cells[-6:]):
    idx = len(cells) - 6 + i
    ctype = c["cell_type"]
    src = "".join(c["source"])[:400]
    print(f"\n=== CELL {idx} ({ctype}) ===")
    print(src)
