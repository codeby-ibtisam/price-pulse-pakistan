# CLAUDE.md — PBS SPI Data Visualization Project

## Identity

**Price Pulse Pakistan** — a Data Visualization (DV) project on Pakistan's Weekly SPI (Sensitive Price Indicator).
It turns PBS weekly price tables into clear charts (colour on screen, readable in black and white) and an interactive dashboard that show
which essential items are getting more expensive, in which cities, and when.

57 weekly releases of PBS Annexure data (23 Oct 2025 – 10 Dec 2026), 51 commodities, 17 cities.

Group: Ali Asghar (242861), Ibtisam Imtiaz (242868), Manaal Jawwad (242849) — Air University, Islamabad.

## Deliverables

1. Project proposal — `docs/DV_PROPOSAL.md`
2. Interactive DV dashboard (React) — filters, sliders, KPI cards, model comparison charts; new DV pages planned in `docs/DV_PLAN.md`
3. Analysis notebook — `notebooks/spi_pipeline.ipynb`: 10-phase pipeline, code + explanations + justifications
4. Project report document (Word/PDF) and presentation

## Key Documents (read these first)

| File | What it holds |
| --- | --- |
| `README.md` | Project overview and how to run the dashboard |
| `docs/DV_PROPOSAL.md` | Full proposal: domain, dataset, motivation, questions, tech stack, references |
| `docs/DV_PLAN.md` | The 8 planned visualizations, their data, dashboard pages, and status |
| `docs/DV_DESIGN_GUIDE.md` | Black-and-white chart rules every visual must follow |
| `docs/DV_STYLE_GUIDE.md` | Look of every screen: Google Sans Flex (ROND 100), colour tokens, radii, cards, pop-ups, dashboard layout |
| `docs/PHASE_*.md` | Step-by-step workflow notes for the analysis phases |

## Directory Structure

```
project-root/
├── CLAUDE.md
├── README.md
├── data/                           # SPI master CSV + processed weekly index
├── UI/                             # Dashboard design mock-ups
├── docs/                           # DV proposal, DV plan, design guide, phase notes
├── src/                            # Python modules, one per analysis phase
├── tests/                          # pytest test files
├── notebooks/spi_pipeline.ipynb    # Analysis notebook
├── dashboard/                      # React DV dashboard
├── scripts/                        # Helper scripts that add notebook sections
├── outputs/figures/                # Saved charts
├── outputs/models/                 # Saved model files from the earlier analysis
└── outputs/                        # Chart-ready CSV/JSON files
```

## Data Facts (DO NOT RE-DISCOVER)

- 57 releases available; PBS published none for 3 weeks (4 Dec 2025, 28 May 2026, 25 Jun 2026)
- New weeks: `python scripts/fetch_pbs_annex.py --start YYYY-MM-DD --end YYYY-MM-DD` (downloads `SPI-Annexture_DD.MM.YYYY.xlsx`,
  called `Annex_DD.MM.YYYY.xlsx` before 10 Dec 2026, from pbs.gov.pk, checks the 51 items, appends to the master CSV); then update `EXPECTED_WEEKS` in `src/data_loader.py`
  and `N_WEEKS` in `tests/test_dv_data.py`, and run `python -m src.dv_data` to rebuild the dashboard chart files
- All of the above is automatic: `scripts/update_week.py` (Windows task `PricePulse-WeeklyUpdate`, daily 19:00 + at logon,
  set up by `scripts/install_auto_update.ps1`) fetches, updates counts and docs, rebuilds, tests, commits as codeby-ibtisam and pushes
- Zero prices are REAL (commodity not sold in that city) — show as "not available", never as 0
- Release days move around holidays (6–8 days apart) and 3 weeks are missing — always use a real date axis; a gap > 10 days is a missing week
- Dashboard time charts fill missing weeks by time-weighted linear interpolation (`dashboard/src/dv/fillGaps.ts`) and mark them as estimated (hollow dot + dashed line, striped heatmap cell); models do not use these estimates
- Master CSV: 2,907 rows (51 items × 57 weeks)
- City columns: {city}_avg for 17 cities
- Computed: national_avg, weekly_pct_change, yearly_pct_change
- 49,419 city prices in total; 171 of them are zero (IRRI rice is never sold in Gujranwala, Sialkot, Lahore)

## DV Rules (NON-NEGOTIABLE)

- Colour is an extra channel only: every chart must still read in greyscale (lightness, dashed/solid lines, labels); see `docs/DV_DESIGN_GUIDE.md`
- Look follows `docs/DV_STYLE_GUIDE.md`: Google Sans Flex, "Harvest" theme (forest-green sidebar, lime highlight, green = cheaper, coral = dearer, amber), flat 26px cards with no border or shadow, blurred pop-ups. Colours are CSS tokens in `dashboard/src/index.css` (light `:root`, dark `html.dark`, colour-blind `html.cb` = vermillion/bluish green); chart colours come from `chartStyle` / `theme.ts`, never hard-coded. Run `python dashboard/scripts/gen_theme_css.py` after editing components: it fails if a raw colour slipped in
- One question per chart; the chart title states the finding as a sentence
- Honest scales: bars start at zero; time axes use real dates so missing weeks show as gaps
- Compare items through % change or price relative to the national average, never raw rupees across units
- Units (PKR, %) on every axis; source line ("PBS weekly SPI") under every chart
- No pie charts, no 3-D effects, no decoration
- Written observation after every chart in the notebook and report

## Dashboard Stack (already set up)

React 18 + TypeScript + Vite, Tailwind CSS, Recharts, PapaParse. Data files live in `dashboard/public/data/`.
Run with `npm install` then `npm run dev` inside `dashboard/`.

## Analysis and Model Comparison (already in the project)

The notebook and dashboard also contain a forecast model comparison, shown through charts
(Model Comparison, Error Analysis and Final Model panels).

### Sir's Requirements (NON-NEGOTIABLE)

- Classical models ONLY — no deep learning
- Mathematical justification for every decision
- Statistical tests interpreted in writing, not just p-values
- Bias-variance tradeoff explained with math
- 3-4 models compared, best chosen by metrics
- Time-respecting train-test split (NO random shuffle)
- Written paragraphs for findings, not just code output
- Outlier treatment justified per case

### Models to Consider

1. Ridge Regression — L2 regularized
2. Random Forest — ensemble, feature importance
3. XGBoost — gradient boosting, regularized
4. SVR — kernel-based, good for small datasets

### Metrics

MAE, RMSE, MAPE, R² — all four reported for every model.

## Code Standards

- Type hints + docstrings on all public functions
- No magic numbers — constants at module top
- Modular: one src/ module per phase, imported by notebook
- pytest tests before proceeding to the next phase
- random_state=42 everywhere
- Plots saved to outputs/figures/

## Notebook Rules

- Each phase = markdown header section
- Every code cell preceded by markdown: WHAT and WHY
- Every statistical test followed by interpretation paragraph
- Every chart followed by a written observation
- Math in LaTeX where relevant

## Guard Rails

- NEVER join missing weeks with a straight line without marking the gap
- NEVER plot zero prices as real prices
- NEVER use colour as the only way to tell series apart
- NEVER claim a trend without the chart and numbers to back it
- NEVER skip a phase or proceed with failing tests
- NEVER random shuffle time series data
- NEVER remove outliers without justification
- NEVER claim "best model" without metric comparison
- NEVER model before completing EDA + statistical tests
- ALWAYS verify df.shape after transformations
- ALWAYS write an observation after every chart
- ALWAYS write interpretation after every analysis step

## Token Optimization

- Read `docs/DV_PLAN.md` before building any visualization
- Read PHASE_XX.md before starting work on an analysis phase
- Build one module → test → notebook section → next
- Build one chart → check it in black and white → add to dashboard → next
- Surgical edits only — never rewrite whole files for small bugs
- Reference docs/ instead of re-explaining
