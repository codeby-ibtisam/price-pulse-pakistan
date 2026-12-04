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

**What the data already shows (Oct 2025 – May 2026):**

- The average price of the 51 items rose by **8.7%** in seven months
- Petrol, LPG, electricity and diesel rose by **more than 50%**; tomatoes fell by **81%**
- A 20 kg bag of wheat flour cost **Rs 2,667 in Peshawar** but **Rs 2,100 in Sargodha** (27% more)

## Documents

| File | Contents |
| --- | --- |
| [`docs/DV_PROPOSAL.md`](docs/DV_PROPOSAL.md) | Full project proposal |
| [`docs/DV_PLAN.md`](docs/DV_PLAN.md) | The 8 planned visualizations, dashboard pages and task list |
| [`docs/DV_DESIGN_GUIDE.md`](docs/DV_DESIGN_GUIDE.md) | Black-and-white chart rules |
| [`CLAUDE.md`](CLAUDE.md) | Project rules and data facts |

## Data

| File | Contents |
| --- | --- |
| `data/spi_master_commodities.csv` | 816 rows: 51 items × 16 weekly releases, prices in 17 cities (PKR) |
| `data/processed/spi_weekly_index.csv` | Mean national price of the 51 items for each release |
| `data/processed/spi_metadata.json` | Item names and units |
| `dashboard/public/data/*.json` | Chart-ready files for the dashboard |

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

## Status

| Part | Status |
| --- | --- |
| Data collection and cleaning | Done |
| Analysis notebook (EDA, statistical tests) | Done |
| Dashboard setup | Done |
| Proposal | Done |
| DV pages and charts from `docs/DV_PLAN.md` | Planned |
| Black-and-white check and user testing | Planned |
| Report and presentation | Planned |
