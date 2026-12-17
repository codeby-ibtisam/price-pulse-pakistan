"""Generate dashboard/src/theme.css: dark-mode and colour-blind overrides.

Most chart colours switch in JavaScript (src/dv/theme.ts). This script covers
the colours written straight into class names (Tailwind arbitrary values such
as ``text-[#10241C]``) and SVG attributes (``fill="#55635D"``): it scans
src/ for every such class and writes an override for html.dark and html.cb.

Run after adding new hard-coded colours:  python scripts/gen_theme_css.py
"""
from __future__ import annotations

import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "src"
OUT = SRC / "theme.css"

# ---------------------------------------------------------------- dark mode
INK = "#E6EEEA"
INK2 = "#D5E0DA"
MUTED = "#AEBDB6"
FAINT = "#8FA199"
CARD = "#16231E"
CARD2 = "#1C2B25"
PAGE = "#0E1714"
LINE = "#2E3D36"
AXIS = "#4D5E57"

DARK_TEXT = {
    "#10241C": INK, "#1F2D27": INK, "#0B3D2E": INK, "#06261C": INK, "#191C1E": INK, "#000000": INK,
    "#2B3A34": INK2, "#33413B": INK2, "#1F2937": INK2,
    "#444444": MUTED, "#45464D": MUTED, "#55635D": MUTED,
    "#6B7A73": FAINT, "#7E8F88": FAINT, "#8A9A93": FAINT, "#7C7F85": FAINT, "#9AA0A6": FAINT,
    "#1E7B45": "#5CC98A", "#B42318": "#FF8A7A", "#9A6200": "#F2C14E", "#0B5D44": "#4CC38A",
    "#13795A": "#4CC38A", "#2F6DB5": "#6FA8E8", "#0F9D8A": "#3FB8AC",
}
DARK_BG = {
    "#FFFFFF": CARD, "#F7F9FB": PAGE, "#F3F6F4": PAGE,
    "#F3F4F6": CARD2, "#F3F7F4": CARD2, "#EEF3F0": CARD2, "#F7FBF9": CARD2, "#FAFCFB": CARD2,
    "#FAFBFA": CARD2, "#EEF0F2": CARD2, "#E3EAE6": CARD2, "#DCEDE5": CARD2, "#EEF5F1": "#22352D",
    "#E4EBE7": CARD2,
    "#E3F4EA": "#143A26", "#FDE4E1": "#45201C", "#FFF1CC": "#3D3110", "#FFF8EA": "#33290F", "#FFFBF0": "#2E2812",
}
DARK_BORDER = {
    "#D5E0DA": LINE, "#E4EBE7": LINE, "#E3EAE6": LINE, "#DCE5E0": LINE, "#C9D6CF": LINE, "#C3CFCA": LINE,
    "#9DBFAF": AXIS, "#D5DED9": LINE, "#B8C7BE": AXIS, "#9DB0A7": AXIS, "#F5D9A3": "#5A4A1E",
    "#FFFFFF": CARD,
}
# SVG attributes inside the page (not the sidebar): text fills and line strokes
DARK_SVG_FILL = {k: v for k, v in DARK_TEXT.items()} | {"#F3F7F4": CARD2, "#EEF3F0": CARD2, "#F4F4F2": "#2A3631"}
DARK_SVG_STROKE = DARK_BORDER | {"#FFFFFF": CARD, "#FFF": CARD}

# ---------------------------------------------------------------- colour-blind (red/green -> vermillion/blue)
CB_LIGHT = {
    "#1E7B45": "#005B8F", "#2E9E5B": "#0072B2", "#E3F4EA": "#DCEBF6", "#BFE3CB": "#BFDCEF",
    "#9AD5B1": "#8CC0E3", "#8FD1A8": "#8CC0E3", "#1B7F4B": "#005B8F", "#5DB37E": "#4F9BD0",
    "#9BE7B4": "#9CCBEE",
    "#B42318": "#A64500", "#D64545": "#C24E00", "#C8302A": "#C24E00", "#FDE4E1": "#FBE3D2",
    "#F4A094": "#F5B48A", "#F2998D": "#F5B48A", "#F7C3B8": "#F7CBAE", "#E06B5A": "#E3803D",
    "#A61B1B": "#A64500", "#FFB4A9": "#FFC59A",
    "#E0A100": "#E69F00",
}
CB_DARK = {
    "#1E7B45": "#6CB6E8", "#2E9E5B": "#3C8AD0", "#E3F4EA": "#12324A", "#BFE3CB": "#1C4566",
    "#9AD5B1": "#2F77AE", "#8FD1A8": "#2F77AE", "#1B7F4B": "#56A8E0", "#5DB37E": "#2F77AE",
    "#9BE7B4": "#9CCBEE",
    "#B42318": "#FF9A5C", "#D64545": "#CC4F14", "#C8302A": "#CC4F14", "#FDE4E1": "#4A2510",
    "#F4A094": "#6B3A1C", "#F2998D": "#7A3E14", "#F7C3B8": "#6B3A1C", "#E06B5A": "#B8571C",
    "#A61B1B": "#F08A3C", "#FFB4A9": "#FFC59A",
    "#E0A100": "#B39A00",
}

# Tailwind theme tokens (tailwind.config.js) used in the panels
DARK_TOKENS = {
    "text-on-surface": ("color", INK), "text-on-surface-variant": ("color", MUTED),
    "text-primary": ("color", INK), "text-secondary": ("color", "#3FB8AC"), "text-outline": ("color", FAINT),
    "text-black": ("color", INK), "text-error": ("color", "#FF8A7A"),
    "bg-white": ("background-color", CARD), "bg-surface-container-low": ("background-color", CARD2),
    "bg-surface-container-lowest": ("background-color", CARD), "bg-surface-container": ("background-color", "#22322B"),
    "bg-primary": ("background-color", INK),
    "text-on-primary": ("color", PAGE),
    "border-outline-variant": ("border-color", LINE), "border-black": ("border-color", MUTED),
    "border-white": ("border-color", LINE),
}

CLASS_RE = re.compile(
    r"(?<![\w\-\[])((?:hover|odd|even|focus|group-hover):)?"
    r"(text|bg|border|border-l|border-t|border-b|border-r|ring|fill|stroke)-\[(#[0-9A-Fa-f]{6})\](?:/(\d+))?"
)
TOKEN_RE = re.compile(r"(?<![\w\-])((?:hover|odd|even|focus):)?([a-z]+(?:-[a-z]+)*)(?:/(\d+))?(?![\w\-\[])")
PROP = {
    "text": "color", "bg": "background-color", "border": "border-color", "border-l": "border-left-color",
    "border-t": "border-top-color", "border-b": "border-bottom-color", "border-r": "border-right-color",
    "ring": "--tw-ring-color", "fill": "fill", "stroke": "stroke",
}
PSEUDO = {"hover": ":hover", "odd": ":nth-child(odd)", "even": ":nth-child(even)", "focus": ":focus", "group-hover": ""}


def esc(cls: str) -> str:
    """Escape a Tailwind class name for a CSS selector."""
    return re.sub(r"([\[\]#/:.])", r"\\\1", cls)


def rgba(hex_: str, alpha: str | None) -> str:
    if not alpha:
        return hex_
    r, g, b = (int(hex_[i:i + 2], 16) for i in (1, 3, 5))
    return f"rgba({r}, {g}, {b}, {int(alpha) / 100:g})"


def selector(prefix: str | None, cls: str) -> str:
    variant = (prefix or "").rstrip(":")
    sel = "." + esc(cls)
    return sel + PSEUDO.get(variant, "") if variant else sel


def dark_value(kind: str, hex_: str) -> str | None:
    if kind == "text":
        return DARK_TEXT.get(hex_)
    if kind == "bg":
        return DARK_BG.get(hex_)
    if kind.startswith("border") or kind == "ring":
        return DARK_BORDER.get(hex_)
    if kind == "fill":
        return DARK_SVG_FILL.get(hex_)
    if kind == "stroke":
        return DARK_SVG_STROKE.get(hex_)
    return None


def main() -> None:
    files = [p for p in SRC.rglob("*.tsx")] + [p for p in SRC.rglob("*.ts")]
    text = "\n".join(p.read_text(encoding="utf-8") for p in files)
    classes = sorted(set(CLASS_RE.findall(text)))
    dark, cb_light, cb_dark = [], [], []
    for prefix, kind, hex_raw, alpha in classes:
        hex_ = hex_raw.upper()
        cls = f"{prefix}{kind}-[{hex_raw}]" + (f"/{alpha}" if alpha else "")
        prop = PROP[kind]
        sel = selector(prefix, cls)
        dv = dark_value(kind, hex_)
        if dv:
            dark.append(f"html.dark {sel} {{ {prop}: {rgba(dv, alpha)}; }}")
        if hex_ in CB_LIGHT:
            cb_light.append(f"html.cb {sel} {{ {prop}: {rgba(CB_LIGHT[hex_], alpha)}; }}")
            cb_dark.append(f"html.dark.cb {sel} {{ {prop}: {rgba(CB_DARK[hex_], alpha)}; }}")
    tokens = sorted(set(TOKEN_RE.findall(text)))
    for prefix, name, alpha in tokens:
        if name in DARK_TOKENS:
            prop, val = DARK_TOKENS[name]
            cls = f"{prefix}{name}" + (f"/{alpha}" if alpha else "")
            dark.append(f"html.dark {selector(prefix, cls)} {{ {prop}: {rgba(val, alpha)}; }}")

    svg_dark = []
    for hex_, val in DARK_SVG_FILL.items():
        for h in {hex_, hex_.lower()}:
            svg_dark.append(f'html.dark main svg [fill="{h}"] {{ fill: {val}; }}')
    for hex_, val in DARK_SVG_STROKE.items():
        for h in {hex_, hex_.lower()}:
            svg_dark.append(f'html.dark main svg [stroke="{h}"] {{ stroke: {val}; }}')
    svg_cb = []
    for hex_ in CB_LIGHT:
        for h in {hex_, hex_.lower()}:
            for attr, prop in (("fill", "fill"), ("stroke", "stroke"), ("stop-color", "stop-color")):
                svg_cb.append(f'html.cb main svg [{attr}="{h}"] {{ {prop}: {CB_LIGHT[hex_]}; }}')
                svg_cb.append(f'html.dark.cb main svg [{attr}="{h}"] {{ {prop}: {CB_DARK[hex_]}; }}')

    header = "/* GENERATED by scripts/gen_theme_css.py: do not edit by hand. */\n"
    OUT.write_text(
        header
        + (ROOT / "scripts" / "theme_base.css").read_text(encoding="utf-8")
        + "\n/* ---- dark mode: hard-coded class colours ---- */\n" + "\n".join(dark)
        + "\n\n/* ---- dark mode: SVG attributes ---- */\n" + "\n".join(sorted(set(svg_dark)))
        + "\n\n/* ---- colour-blind palette: class colours ---- */\n" + "\n".join(cb_light + cb_dark)
        + "\n\n/* ---- colour-blind palette: SVG attributes ---- */\n" + "\n".join(sorted(set(svg_cb)))
        + "\n",
        encoding="utf-8",
    )
    print(f"{OUT.relative_to(ROOT)}: {len(dark)} dark, {len(cb_light)} colour-blind class rules")


if __name__ == "__main__":
    main()
