"""Export every DV chart as a PNG for the report. Usage: python export_figs.py <out_dir>"""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright
out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
pages = {
    "dashboard Overview": ["v5_overview_mini"],
    "shopping_basket Items": ["v1_risers_fallers", "v4_volatility", "v8_city_gap"],
    "location_city Cities": ["v2_city_level", "v3_wheat_flour_by_city", "v7_province_heatmap"],
    "show_chart Big picture": ["v5_price_level", "v6_item_groups"],
}
with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome")
    pg = b.new_page(viewport={"width": 1280, "height": 900}, device_scale_factor=2)
    pg.goto("http://localhost:4173/", wait_until="networkidle")
    for nav, names in pages.items():
        pg.get_by_role("button", name=nav).click(); pg.wait_for_timeout(700)
        pg.mouse.move(0, 0)
        pg.add_style_tag(content=".dv-controls{display:none!important} header{position:static!important}")
        figs = pg.locator("figure")
        for i, n in enumerate(names):
            figs.nth(i).screenshot(path=str(out / f"{n}.png"))
            print("saved", n)
    b.close()
