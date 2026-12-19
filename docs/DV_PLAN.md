# DV Plan — Visualizations and Dashboard Pages

This is the build plan for the Price Pulse Pakistan DV project. It follows `docs/DV_PROPOSAL.md` (Table 3).
Tasks 1–9 are implemented (Dec 2026); see the task list for status. Every chart must follow `docs/DV_DESIGN_GUIDE.md`.

Data source for every chart: `data/spi_master_commodities.csv` (2,958 rows: 51 items × 58 weeks, 17 city columns).
Each chart gets one small pre-computed JSON file in `dashboard/public/data/dv/`, made by a Python script.

---

## 1. The eight visualizations

| # | Question | Chart | Data it needs | Page | Status |
| --- | --- | --- | --- | --- | --- |
| V1 | Which essentials became more expensive or cheaper? | Diverging bar chart of % change between two chosen weeks, sorted | `national_avg` per item per week | Items | Done |
| V2 | Is my city more expensive than others? | Map of Pakistan with a dot per city: red = dearer, green = cheaper than the national average, darker = bigger gap, every dot labelled with ▲/▼ % | City prices ÷ national average, mean over items | Cities | Done |
| V3 | Where is a chosen item cheapest and dearest? | Sorted price bars (from zero) of one item across 17 cities, red above and green below the dashed national average, each labelled "PKR x ▲/▼ %" | City prices for one item, one week | Cities | Done |
| V4 | Which prices jump around the most? | Strip plot: one row per item, one dot per weekly % move (clipped at ±60% with ‹ ›), the jumpiest items on top, average move at the end of each row | `weekly_pct_change` per item | Items | Done |
| V5 | How has the overall price level moved? | Stacked month columns: change since the first release at each month end, split into what each item group added (colour + texture per group), dark tick = total; Overview shows month-end levels as columns | Equal-weight index of `national_avg` price relatives (see `src/dv_data.py`) | Big picture | Done |
| V6 | Which groups drive the rise? | Small multiples: one panel per item group (biggest rise first), all on one % scale, the other groups in grey behind | Item groups table + `national_avg` | Big picture | Done |
| V7 | Do cities in a province move together? | Tile heatmap: cities (grouped by province) × releases, 5 classes (much cheaper … much dearer, ±2% = about national), striped tiles = estimated weeks; every chart has a "Show as table" view | City price relative to national, per week | Cities | Done |
| V8 | How wide is the city price gap per item? | "Rs 100" bars per item: cheapest city scaled to Rs 100 (green), the extra paid in the dearest city (red), both cities named on the bar | City prices per item, latest week | Items | Done |

Two figures in the proposal already show what V3 and V5 will look like
(`docs/figures/proposal_fig2_wheat_flour_by_city.png`, `docs/figures/proposal_fig1_trend_and_movers.png`).

## 2. Dashboard pages

| Page | Charts | Filters | Who it is for |
| --- | --- | --- | --- |
| **Overview** (first screen) | Hero sentence with Rs 1,000 basket and dataset facts; 4 cards (overall change, latest week, biggest riser, biggest faller); mini V5; "Everything at a glance" grid (top risers/fallers, dearest/cheapest cities, item-group sparklines, swings and city gaps, forecast accuracy); link to My monthly bill | City | Everyone |
| **My monthly bill** | Area chart of the bill vs the first week (red above 0, green below); bridge (horizontal waterfall) from 0 to the total change, one step per item | City, two weeks, editable shopping list | Everyone |
| **Items** | V1, V4, V8 | Week range, item group | Everyday users |
| **Cities** | V2, V3, V7 | Item, week | Everyday users, decision makers |
| **Big picture** | V5, V6 | – | Decision makers |
| **About the data (footer on every page)** | Short data notes, method, limits, sources | — | Everyone |

Every chart has its own form, so no two charts on the dashboard look alike. Analysis pages
(`dashboard/src/dv/AnalysisCharts.tsx`): step chart and histogram (Data Overview), lollipop of city levels,
correlogram stems (ACF/PACF), unit squares of outlier weeks and a log box plot (Preprocessing), bump chart of model
ranks (Model Comparison), 100% stacked area, ECDF, bullet bars and dumbbell (Error Analysis), treemap of feature
importance (Final Model). Every chart has a "Show as table" view and a one-line note under it.

The existing dashboard shell (`dashboard/src/App.tsx`, sidebar navigation, Tailwind theme) is reused; the new pages
are added as new panels in `dashboard/src/panels/`.

## 3. Task list

- [x] **Task 1 — Item groups table.** Label each of the 51 items as food, energy and fuel, clothing and footwear, or
      household items. Save as `data/processed/item_groups.csv` (columns: `sl_no`, `description`, `group`, `short_name`).
- [x] **Task 2 — Short item names.** Fill `short_name` in the same table, e.g. "Electricity (low-use households)".
- [x] **Task 3 — Chart data script.** One Python script that reads the master CSV and writes one JSON per chart
      (V1–V8) into `dashboard/public/data/dv/`. Zero prices become `null`.
- [x] **Task 4 — Shared chart style.** One TypeScript file with the greys, line styles, font sizes and axis settings
      from `docs/DV_DESIGN_GUIDE.md`, used by every chart.
- [x] **Task 5 — Items page** (V1, V4, V8).
- [x] **Task 6 — Cities page** (V2, V3, V7).
- [x] **Task 7 — Big picture page** (V5, V6).
- [x] **Task 8 — Overview page and About the data page.**
- [x] **Task 9 — Black-and-white check.** Print every page in greyscale; fix anything that relies on colour.
- [ ] **Task 10 — User test.** Three people, three tasks each (proposal Section 5.3); note problems and fix them.
      Test sheet ready in `docs/USER_TEST.md`; the test itself still has to be run.
- [ ] **Task 11 — Deploy** to Vercel and put the link in `README.md`.
- [ ] **Task 12 — Report and presentation.** Report draft in `docs/DV_REPORT.md`; presentation to do.

## 4. Work division (suggested)

| Member | Tasks |
| --- | --- |
| Ali Asghar | Task 1, 2, Items page (Task 5) |
| Ibtisam Imtiaz | Task 3, 4, Overview and About pages (Task 8), deploy (Task 11) |
| Manaal Jawwad | Cities page (Task 6), Big picture page (Task 7) |
| All | Task 9, 10, 12 |

## 5. Definition of done (per chart)

- Answers exactly one question from the table above, and its title states the finding as a sentence
- Passes every rule in `docs/DV_DESIGN_GUIDE.md`
- Shows units on the axis and "Source: PBS weekly SPI" underneath
- Hover tooltip shows the exact value in PKR or %
- A written observation for it is added to the report
