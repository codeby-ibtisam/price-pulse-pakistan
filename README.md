# Price Pulse Pakistan — PBS SPI Data Visualization Project

**A dashboard that shows everyday people which essential items are getting more expensive, in which cities, and when.**

Data Visualization (DV) project, Air University Islamabad, December 2026.

| Group Member | Registration No. |
| --- | --- |
| Ali Asghar | 242861 |
| Ibtisam Imtiaz | 242868 |
| Manaal Jawwad | 242849 |

## What this project is about

The Pakistan Bureau of Statistics (PBS) publishes the weekly Sensitive Price Indicator (SPI): the prices of 51
essential items, such as flour, milk, eggs, cooking oil, petrol, LPG and electricity, in 17 cities. Each release is a
PDF table of about 867 numbers that is hard for ordinary people to read.

This project turns that data into clear, black-and-white charts and an interactive dashboard that answer simple
questions: what got more expensive, where, and when.

**What the data shows (23 Oct 2025 – 17 Dec 2026, 58 weekly releases):**

- The price level of the 51 items rose by **7.0%** (each item weighted equally); energy and fuel rose **33.4%** while food rose only **2.1%**
- LPG rose **84%**, electricity **61%** and wheat flour **52%**; tomatoes fell by **71%**
- In the latest release a 20 kg bag of wheat flour cost **Rs 3,833 in Bannu** but **Rs 2,731 in Multan** (40% more)

## Documents

| File | Contents |
| --- | --- |
| [`docs/DV_PROPOSAL.md`](docs/DV_PROPOSAL.md) | Full project proposal |
| [`docs/DV_PLAN.md`](docs/DV_PLAN.md) | The 8 planned visualizations, dashboard pages and task list |
| [`docs/DV_DESIGN_GUIDE.md`](docs/DV_DESIGN_GUIDE.md) | Black-and-white chart rules |
| [`docs/DV_STYLE_GUIDE.md`](docs/DV_STYLE_GUIDE.md) | Font, colour tokens, cards and layout of the dashboard |
| [`docs/DV_REPORT.md`](docs/DV_REPORT.md) | Project report draft: the 8 charts with written observations |
| [`docs/BW_CHECK.md`](docs/BW_CHECK.md) | Black-and-white check of every chart |
| [`docs/USER_TEST.md`](docs/USER_TEST.md) | User test sheet (3 participants) |
| [`CLAUDE.md`](CLAUDE.md) | Project rules and data facts |

## Data

| File | Contents |
| --- | --- |
| `data/spi_master_commodities.csv` | 2,958 rows: 51 items × 58 weekly releases, prices in 17 cities (PKR) |
| `data/raw/annex/` | PBS weekly Excel files (`Annex_DD.MM.YYYY.xlsx`), downloaded by `scripts/fetch_pbs_annex.py` |
| `data/processed/spi_weekly_index.csv` | Mean national price of the 51 items for each release |
| `data/processed/spi_metadata.json` | Item names and units |
| `data/processed/item_groups.csv` | Group and short display name for each of the 51 items |
| `dashboard/public/data/dv/*.json` | Chart files for the DV pages, made by `python -m src.dv_data` |
| `dashboard/public/data/*.json` | Chart files for the model-analysis panels |

Source: [Pakistan Bureau of Statistics, weekly SPI](https://www.pbs.gov.pk/price-statistics/).
Zero prices mean the item was not sold in that city that week.

## Repository layout

```
├── data/                 SPI data (raw merged CSV + processed files)
├── docs/                 DV proposal, DV plan, design guide, phase notes, figures
├── src/                  Python modules for each analysis phase
├── tests/                pytest tests
├── notebooks/            Analysis notebook (cleaning, EDA, statistical tests, charts)
├── dashboard/            React DV dashboard (Vite + TypeScript + Tailwind + Recharts)
├── outputs/              Saved figures and chart data
└── UI/                   Dashboard design mock-ups
```

## Run the dashboard

```bash
cd dashboard
npm install
npm run dev
```

Then open http://localhost:5173.

To rebuild the chart data after changing the CSV:

```bash
python scripts/make_item_groups.py
python -m src.dv_data
python -m pytest tests/test_item_groups.py tests/test_dv_data.py
```

## Automatic weekly update

PBS publishes one SPI release a week (usually Thursday or Friday); there is no live feed.
`scripts/update_week.py` brings the project up to the newest release with no manual steps:
it downloads any new PBS file, updates the week counts in code, tests and docs, rebuilds the
chart files, runs pytest (and puts everything back if a test fails), then commits and pushes.

```powershell
powershell -ExecutionPolicy Bypass -File scripts\install_auto_update.ps1   # once
```

This adds the Windows task `PricePulse-WeeklyUpdate`, which runs the script every day at 19:00
and 5 minutes after logon; on days without a new release it changes nothing. An open dashboard
checks for new data every 10 minutes and loads the new week by itself. Log: `logs/update_week.log`.
Charts and headline numbers update with each week; the model-analysis panels keep the results
of the last model run until the notebook is run again.

## Deploy (Vercel)

1. Sign in at https://vercel.com with GitHub and choose **Add New → Project**.
2. Import `codeby-ibtisam/price-pulse-pakistan`.
3. Set **Root Directory** to `dashboard`. Vercel detects Vite; keep the build command `npm run build` and the
   output directory `dist`.
4. Click **Deploy**. Every push to `main` then redeploys automatically.

Live link: **https://price-pulse-pakistan.vercel.app**

The weekly auto-update (`scripts/update_week.py`) redeploys the live site with the Vercel CLI after every push,
so a new PBS release shows up online without any manual step.

## Status

| Part | Status |
| --- | --- |
| Data collection and cleaning | Done |
| Analysis notebook (EDA, statistical tests) | Done |
| Dashboard setup | Done |
| Proposal | Done |
| DV pages and charts from `docs/DV_PLAN.md` (V1–V8, 5 pages) | Done |
| Black-and-white check | Done (`docs/BW_CHECK.md`) |
| User test with 3 people | Sheet ready; test to be run |
| Deploy to Vercel | Done: https://price-pulse-pakistan.vercel.app (redeployed by the weekly update) |
| Report | Draft in `docs/DV_REPORT.md` |
| Presentation | To do |
