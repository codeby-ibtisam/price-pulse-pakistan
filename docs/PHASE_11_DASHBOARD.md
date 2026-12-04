# Phase 11 — Interactive Dashboard (via Google Stitch MCP)

## Goal
Build a dynamic React dashboard using Google Stitch MCP to generate UI designs, then convert to production-ready React + Tailwind code. Stitch generates the visual design; Claude Code implements the logic, data binding, and interactivity.

---

## Pre-requisite: Stitch MCP Integration

### Your .mcp.json (already configured)
The Stitch MCP server is already registered in your project's `.mcp.json`:
```json
{
  "mcpServers": {
    "stitch": {
      "serverUrl": "https://stitch.googleapis.com/mcp",
      "headers": {
        "X-Goog-Api-Key": "<your-key>"
      }
    }
  }
}
```
This file lives in your project root. Antigravity reads it automatically.

### How Stitch MCP works in this workflow
1. **You prompt Stitch** (via Claude Code in Antigravity) to generate a UI screen
2. **Stitch returns** a high-fidelity HTML/CSS design + design tokens (colors, typography, spacing)
3. **Claude Code extracts** the design context (DESIGN.md) and converts to React + Tailwind
4. **You iterate** — regenerate screens, extract components, bind real data

### Stitch MCP tools available
| Tool | What it does |
|------|-------------|
| `generate_screen_from_text` | Generate a new UI screen from your text prompt |
| `fetch_screen_code` | Download the HTML/CSS code of a generated screen |
| `fetch_screen_image` | Get a screenshot of the generated screen |
| `extract_design_context` | Pull colors, typography, spacing, component patterns |
| `list_projects` | List your Stitch projects |
| `list_screens` | List all screens in a project |
| `create_project` | Create a new Stitch workspace |

---

## Step 11.1: Generate DESIGN.md from Stitch
**What to do:** Ask Claude Code (in Antigravity) to use Stitch MCP to create a project and extract the design system.

**Prompt pattern:**
> "Use the Stitch MCP to create a new project called 'SPI Dashboard'. Generate a dashboard overview screen with a dark sidebar, KPI cards, and line charts. Then extract the design context and generate a DESIGN.md file in my project root with the color palette, typography, spacing tokens, and component patterns."

**What you get:** A `DESIGN.md` file with hex codes, font stacks, spacing scale, and layout rules extracted from Stitch's generated design. This becomes the single source of truth for all dashboard panels.

---

## Step 11.2: Generate 6 Screen Designs in Stitch
Generate one Stitch screen per dashboard panel. Use these prompts (adapt to your design taste):

**Screen 1 — EDA Overview:**
> "Generate a dashboard screen: clean minimal dark theme. Top row: 6 KPI cards (total observations, date range, commodities count, cities count, latest SPI value, trend direction). Below: large time series line chart with brush slider for date range. Right sidebar: distribution histogram. Bottom: commodity heatmap across cities."

**Screen 2 — Data Preprocessing:**
> "Generate a dashboard panel: summary cards (missing values found, duplicates removed, outliers detected, data points before/after). Below: overlaid before/after line chart. Right: boxplot with IQR bounds marked. Bottom: expandable accordion sections for cleaning steps."

**Screen 3 — Statistical Tests:**
> "Generate a dashboard panel: test result cards with pass/fail badges (Shapiro-Wilk, ADF, KPSS, Ljung-Box). Below left: Q-Q plot. Below right: ACF and PACF bar charts side by side. Each card has an expandable 'Why this test?' section."

**Screen 4 — Model Comparison:**
> "Generate a dashboard panel: 4 model cards in a row (Ridge, Random Forest, XGBoost, SVR) each showing MAE, RMSE, MAPE, R². Below: combined line chart with actual vs all 4 predictions (toggleable lines). Bottom: radar chart comparing models across metrics."

**Screen 5 — Error Analysis:**
> "Generate a dashboard panel: residual scatter plot over time (top). Residual distribution histogram (middle left). Residual ACF bar chart (middle right). Training vs Testing error grouped bar chart (bottom). Model selector dropdown at top."

**Screen 6 — Final Model:**
> "Generate a dashboard panel: winning model card with crown/badge, large prediction vs actual chart with shaded error bands. Right: feature importance horizontal bar chart. Below: large KPI cards (MAE, RMSE, R²). Bottom: justification text block."

For each screen: use `fetch_screen_code` to get the HTML/CSS and `extract_design_context` to maintain consistency.

---

## Step 11.3: Convert Stitch Screens to React Components
**What to do:** For each Stitch screen, ask Claude Code to convert the fetched HTML/CSS into React + Tailwind components.

**Prompt pattern:**
> "Fetch the code for screen [name] from the SPI Dashboard Stitch project. Convert it to a React component using Tailwind CSS. Use the design tokens from DESIGN.md. Make the charts use Recharts with placeholder data. Save to dashboard/src/components/[PanelName].tsx."

**Key conversion rules:**
- Stitch HTML → React JSX
- Stitch CSS → Tailwind utility classes (use DESIGN.md tokens)
- Static charts → Recharts components with props for data
- Static text → Dynamic data from outputs/*.json files
- Hard-coded numbers → Props/state variables

---

## Step 11.4: Wire Real Data
**What to do:** Connect dashboard components to the actual pipeline artifacts exported in Phase 10.

**Data sources (from outputs/):**
| File | What it feeds |
|------|-------------|
| `outputs/model_comparison.json` | Model Comparison panel (metrics for all 4 models) |
| `outputs/predictions.csv` | Actual vs Predicted charts |
| `outputs/eda_summary.json` | EDA KPI cards, distribution data |
| `outputs/residuals.csv` | Error Analysis panel (residual plots) |
| `outputs/feature_importance.json` | Final Model panel (feature ranking) |
| `data/processed/spi_master_commodities.csv` | EDA panel (raw time series, heatmap) |
| `data/processed/spi_weekly_index.csv` | EDA panel (weekly trend line) |

**Loading strategy:** Read JSON files as static imports or fetch at build time. Parse CSVs with papaparse. No backend — everything is static data.

---

## Step 11.5: Add Interactivity
**What to do:** Layer interactive elements on top of the Stitch-generated designs.

**Global elements:**
- Sidebar or top tab navigation between 6 panels
- Global date range slider (filters all panels)
- Global commodity dropdown (51 items + "All")
- Global city dropdown (17 cities + "National Average")
- Dark/light mode toggle (use Stitch design tokens for both)
- All charts: tooltips on hover with exact values

**Per-panel interactions:**
- Panel 1 (EDA): brush slider on time series, commodity/city dropdowns update all charts
- Panel 2 (Preprocessing): toggle before/after overlay
- Panel 3 (Stats): dropdown to select which series to display tests for
- Panel 4 (Models): click model name to toggle prediction line visibility
- Panel 5 (Errors): model selector dropdown switches all plots
- Panel 6 (Final): toggle error bands, toggle feature importance

**State management:** React useState/useReducer. No Redux needed — 6 panels with shared filters is simple enough for context + hooks.

---

## Step 11.6: Validate Against DESIGN.md
**What to do:** Final pass to ensure all components match the Stitch design system.

**Checklist:**
- Colors match DESIGN.md hex codes
- Typography matches DESIGN.md font stack and sizes
- Spacing matches DESIGN.md scale
- Component patterns (cards, charts, buttons) match Stitch output
- Dark and light modes both work
- Responsive on desktop and tablet (test at 1280px and 768px)

---

## Deliverables
- `DESIGN.md` at project root (extracted from Stitch)
- `dashboard/` directory with full React + Tailwind app
- 6 panel components matching Stitch designs
- All panels wired to real pipeline data from outputs/
- Interactive filters, sliders, dropdowns working
- Dark/light mode functional

## Exit Criteria
- All 6 panels render without errors
- Data matches notebook results (same numbers in KPI cards as in the notebook)
- Filters update charts correctly
- Design matches Stitch-generated screens
- **STOP. Full project review before submission.**
