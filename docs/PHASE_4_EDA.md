# Phase 4 — Exploratory Data Analysis (EDA)

## Goal
Deep visual and statistical exploration of the cleaned data. Every plot must be followed by a written paragraph of findings.

---

## Step 4.1: Create src/eda.py
Build a module with functions to:
- **Descriptive statistics** — extended describe (mean, median, std, skew, kurtosis) per commodity and per city
- **Time series plot** — national_avg over time for selected commodities
- **Multi-commodity overlay** — top 5 most volatile commodities on one chart
- **City comparison heatmap** — average prices across cities for a given week
- **Correlation matrix** — between city prices (are cities co-moving?)
- **Distribution analysis** — histogram + KDE for national_avg, weekly_pct_change
- **Rolling statistics** — rolling mean and rolling std (window=4 weeks)
- **Seasonal decomposition** — trend + seasonal + residual (using statsmodels, if enough data points)
- **Year-over-year comparison** — yearly_pct_change distribution
- **Volatility ranking** — rank commodities by coefficient of variation (std/mean)
- All plot functions must accept a save_path parameter and save to outputs/figures/

## Step 4.2: No formal tests for EDA (visual outputs)
Instead, a **visual spot-check**: generate all plots, manually verify they render correctly and tell a coherent story. If any plot is empty or nonsensical, fix before proceeding.

## Step 4.3: Notebook Section — Full EDA
Write in the notebook:
- **Markdown: "4. Exploratory Data Analysis"** — what EDA is and our approach
- **Code + Markdown pairs for each analysis:**
  1. Descriptive stats table → paragraph interpreting (which commodities most expensive, most variable)
  2. Time series line chart → paragraph on trend direction, any visible jumps
  3. Multi-commodity volatility overlay → paragraph on which items drive SPI movement
  4. City heatmap → paragraph on price variation across cities (Karachi vs Quetta vs Islamabad)
  5. Correlation matrix → paragraph on which cities move together and why (geography, supply chains)
  6. Distribution histograms → paragraph on skewness, whether prices are normally distributed (spoiler: likely right-skewed)
  7. Rolling mean/std → paragraph on whether volatility is increasing or stable
  8. Year-over-year changes → paragraph on inflation trends
  9. Volatility ranking → paragraph on top 5 most/least volatile commodities and why

## Deliverables
- `src/eda.py` (functions for all plots)
- Notebook section 4 with 9+ plot-paragraph pairs
- All figures saved to outputs/figures/
- Written EDA findings — paragraphs, not bullet points

## Exit Criteria
- All plots render without error
- Every plot has a written interpretation paragraph
- Figures saved to disk
- **STOP. Do not proceed to Phase 5 without explicit permission.**
