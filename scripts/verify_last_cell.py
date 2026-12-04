import json, sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")

with open("notebooks/spi_pipeline.ipynb", encoding="utf-8") as f:
    nb = json.load(f)

last = nb["cells"][-1]
print(f"Last cell index: {len(nb['cells']) - 1}")
print(f"Cell type: {last['cell_type']}")
src = "".join(last["source"])
print(f"First 300 chars:\n{src[:300]}")
print(f"...\nLast 200 chars:\n{src[-200:]}")
