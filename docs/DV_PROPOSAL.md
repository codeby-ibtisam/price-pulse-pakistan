# Price Pulse Pakistan — Data Visualization Project Proposal

**A dashboard that shows everyday people which essential items are getting more expensive, in which cities, and when**

**Air University, Islamabad** · Data Visualization · December 2026

| Group Member | Registration No. |
| --- | --- |
| Ali Asghar | 242861 |
| Ibtisam Imtiaz | 242868 |
| Manaal Jawwad | 242849 |

---

## 1. Selected Domain

Economics, focused on the cost of living: how the prices of everyday essentials such as flour, milk, vegetables,
cooking oil, fuel and electricity change from week to week, and how they differ between Pakistan's cities.

We look at three kinds of data. **Item prices** are the average retail prices of 51 essential goods and services.
**City prices** show what the same item costs in each of 17 cities. **Price changes** show how much each price moved
since the previous week and since the same week a year earlier.

This is a data visualization project, and it builds no prediction models. Its aim is to turn published price tables
into a dashboard that a person with no economics background can understand within a minute or two, and that people
who report on or plan for prices can use to see trends and compare cities fairly.

## 2. Selected Dataset

We use the weekly Sensitive Price Indicator (SPI) published by the Pakistan Bureau of Statistics (PBS), the
country's official statistics agency.

Every week, PBS collects the prices of 51 essential items from 50 markets in 17 cities and publishes the SPI with
base year 2015–16 = 100 [1]. The item basket, weights, cities and markets are approved by a technical committee of
experts [1]. Each weekly release contains an executive summary with week-on-week and year-on-year changes for five
household income groups (quintiles), and an annexure with the average price of every item in every city [2]. We have
already extracted, merged and cleaned the city annexures for 16 releases between 23 October 2025 and 14 May 2026.
This is the dataset we will visualize; no new data collection is needed.

**Table 1. The data we will use, all covering 23 October 2025 to 14 May 2026**

| Data | What it tells a non-expert | Time step | Status |
| --- | --- | --- | --- |
| **SPI city price annexures** (PBS, 16 releases) | The average price of each of 51 items in each of 17 cities, with the weekly and yearly % change. 816 rows (51 items × 16 weeks), 22 columns. | Weekly | Done: downloaded, merged and cleaned |
| **Weekly price level** (our calculation) | The mean national price of all 51 items in each release, one number per week, to show the overall trend. | Weekly | Done |
| **Chart-ready files** (our calculation) | Small JSON files with each item's price in each city, ready for the dashboard. | Weekly | Done |
| **Item groups** (our own labels) | Each item labelled as food, energy and fuel, clothing and footwear, or household items. | Fixed | To do (one short table) |

Files in this repository: `data/spi_master_commodities.csv`, `data/processed/spi_weekly_index.csv`,
`data/processed/spi_metadata.json`, `dashboard/public/data/*.json`.

### 2.1 Why we chose this dataset

- **It is official.** The prices are collected by PBS staff in real markets under a published method [1]. They are
  not survey opinions or simulations.
- **It is detailed.** With 51 items, 17 cities and 16 weeks, the dataset holds 13,872 city prices, enough to compare
  items, cities and weeks.
- **It is ready.** We collected and cleaned this data for an earlier course project, so our time goes into the
  visualizations, not into data collection.
- **It covers the whole country in one format.** All four provinces and the federal capital are reported with the
  same items and units, which makes fair comparisons between cities possible.
- **It is free and open.** Every release is on the PBS website, so our teacher and other students can check our work.
- **It is about things people buy every week.** Readers already know what a 20 kg bag of flour or an LPG cylinder
  costs, so the charts connect to their own lives.

### 2.2 Limits of the data, and how we handle them

**Table 2. Known limits of the data and our response**

| Limit | What we will do |
| --- | --- |
| Our file has gaps: 16 releases spread over 30 weeks, because some weekly releases were not available to us. | Use a real date axis so gaps show as gaps, and write the number of releases under every time chart. |
| Sixteen weeks is a short period. | Describe only what happened in these seven months, and make no claims about seasons or long-term trends. |
| A price of zero means the item was not sold in that city that week (48 of 13,872 city prices). | Show these as "not available", never as zero, and leave them out of averages. |
| Items are priced in different units: a 20 kg bag, 1 kg, one litre, one packet. | Compare items only through percentage change or a price relative to the national average, never in raw rupees. |
| SPI covers 17 cities only, not villages or small towns. | Say so in the chart notes, and never suggest that a chart shows rural prices. |
| Electricity and gas are listed as charges for the lowest-income group (Q1), not a typical bill. | Label these items in plain words, for example "electricity charge for low-use households". |
| The files describe the past. | Show patterns over past weeks and months only. |

## 3. Why This Domain? (Motivation)

Prices decide what a family can put on the table. In Pakistan, inflation reached a record high three years ago and
is rising again in 2026, and most household spending goes on the very items the SPI tracks. The data that could
explain these changes is public, but it is published as dense tables for experts.

### 3.1 Inflation is rising again

In May 2023, Pakistan's consumer price inflation reached 38% year on year, the highest on record, driven mainly by
food prices [3]. It then fell sharply, but it has climbed again in 2026: headline inflation was 5.8% in January [4]
and 11.1% in June [5]. The SPI tells the same story for essentials: in the week ending 19 November 2026, the
combined SPI was 10.41% higher than a year earlier [2].

### 3.2 Essentials take most of the household budget

According to the Household Integrated Economic Survey 2024–25, food takes 37% of total household spending in
Pakistan, and housing, electricity and gas take another 26% [6], [7]. Together that is almost two rupees in every
three. When the price of flour, cooking oil, fuel or power changes, families feel it immediately.

Our own data shows how uneven these changes are. Between October 2025 and May 2026, the average price of the 51
items rose by 8.7%, but the change was far from equal across items (Figure 1).

![Figure 1](figures/proposal_fig1_trend_and_movers.png)

**Figure 1.** What our data already shows. (A) Mean national price of the 51 SPI items for each release in our
file; the index is our own summary, not the official PBS index. (B) Items with the largest rise and fall in national
price over the same period. Petrol, LPG, electricity and diesel rose by more than 50%, while tomatoes fell by 81%.
Source: PBS weekly SPI annexures, our calculation.

### 3.3 Why everyday people need this knowledge

The same item can cost very different amounts in different cities. In the week ending 14 May 2026, a 20 kg bag of
wheat flour cost Rs 2,100 in Sargodha and Rs 2,667 in Peshawar (Figure 2). Across all 51 items, prices in Islamabad
were about 11% above the 17-city average, and prices in Sukkur about 9% below it.

Each weekly SPI release is a PDF table of about 51 × 17 = 867 prices. It answers no question directly: to see whether
a city is expensive, or whether a price jump is unusual, a reader must compare many tables by hand. News reports give
one headline number for the whole country. Our aim is to fill the gap between the two: plain answers to everyday
questions about prices, for people with no economics background.

![Figure 2](figures/proposal_fig2_wheat_flour_by_city.png)

**Figure 2.** Average price of a 20 kg wheat flour bag in each SPI city, week ending 14 May 2026. A gap like this is
invisible in a weekly table of 867 numbers, but obvious in one sorted chart. Source: PBS weekly SPI annexure, our
calculation.

## 4. Questions We Want to Answer

We design for two groups. **Everyday users**, such as households, students living away from home and small
shopkeepers, want to know what is getting more expensive and where. **Decision makers**, such as journalists,
district price-control committees, teachers and researchers, want trends over time and fair comparisons between
cities. Table 3 lists the eight questions the dashboard will answer, the decision each one supports and the chart
that answers it.

**Table 3. Our questions, the decisions they support and how the dashboard answers them**

| # | Question | Decision it supports | How the dashboard answers it |
| --- | --- | --- | --- |
| | **For everyday users** | | |
| 1 | Which essentials became more expensive, and which became cheaper, recently? | What to buy now, what to stock up on, and where to cut back in the monthly budget. | Diverging bar chart of the % change for every item between two chosen weeks, sorted from biggest rise to biggest fall. Length along one zero line is the easiest way to compare changes. |
| 2 | Is my city more expensive than others? | Whether a family or student budget is under more pressure than elsewhere; where to buy when travelling. | Dot plot ranking the 17 cities by their average price relative to the national level (national = 100). One axis, one dot per city, no colour needed. |
| 3 | Where is a chosen item cheapest and most expensive? | Where a shop or family should buy in bulk; whether a local price is fair. | Sorted dot plot of the chosen item's price in all 17 cities, with the cheapest and dearest cities labelled in rupees, as in Figure 2. |
| 4 | Which prices jump around the most? | Which purchases are worth timing, and which prices are stable. | Bar chart of the average size of each item's weekly price change, sorted from most to least jumpy. Items such as tomatoes and onions stand out at once. |
| | **For decision makers** | | |
| 5 | How has the overall price level moved, and when were the sharp jumps? | Linking jumps to events such as fuel price revisions or festivals, and judging whether relief measures worked. | Line chart on a true date axis with short notes at the largest weekly jumps. Missing weeks appear as gaps, not straight lines. |
| 6 | Which groups of items drive the rise: food, energy or others? | Where price relief would help most. | Small multiples: one line chart per group (food, energy and fuel, clothing, household items), indexed so that the first week equals 100. Shared scales make groups easy to compare. |
| 7 | Do cities in the same province move together? | Whether price problems are local or national, and which provinces need attention. | Heatmap with cities as rows (grouped by province) and weeks as columns, shaded from light grey (cheaper than average) to black (dearer). |
| 8 | How wide is the gap between the cheapest and the dearest city for each item? | Where supply chains or market controls may be failing. | Bar chart of the gap as a % of the cheapest city's price, one bar per item, sorted. Hovering shows which two cities set the gap. |

### 4.1 How a person would use it

Ayesha lives in Rawalpindi and manages her family's monthly budget. She opens the dashboard on her phone and picks
her city. The first screen tells her that Rawalpindi is one of the more expensive SPI cities, that LPG and petrol have
risen by more than half since October, and that tomatoes and potatoes are much cheaper than before. From that she can
decide which items to buy in bulk this month, and which costs to plan for in the next.

A journalist writing about a fuel price increase opens the "Big picture" tab instead, compares how fuel and food
prices moved against the overall level from October 2025 to May 2026, and takes a screenshot of the chart together
with its source line.

## 5. Chosen Tech Stack (Methods and Tools)

Most of the groundwork is already done. For an earlier course project we prepared this data in Python, kept it in a
GitHub repository, and set up a React dashboard that reads small data files. For this project we reuse the same data
and setup, and build new dashboard pages focused only on visualization. Figure 3 shows the path from the PBS files to
the reader's screen.

![Figure 3](figures/proposal_fig3_data_pipeline.png)

**Figure 3.** How data moves from the source to the reader's screen. The heavy work happens once, on our computers;
the website loads only small, pre-computed files, so it stays fast even on mobile data.

### 5.1 Tools

**Table 4. Tools and why we chose them**

| Layer | Tool | Why we chose it | Status |
| --- | --- | --- | --- |
| Data preparation | Python with pandas [8] | Cleans, checks and summarizes the 13,872 city prices; the same scripts produce the chart files. | Done |
| Data storage | Git and GitHub | Version history for data and code, so all three of us use exactly the same files. | Done |
| Website | React with TypeScript and Vite [9] | Already set up and working from our earlier dashboard; pages build quickly and work on a phone. | Done (setup) |
| Charts | Recharts [10] | Already used in our dashboard for line and bar charts; supports dashed lines, custom shapes and hover tooltips. The heatmap is a simple shaded grid. | To build |
| Interface | Tailwind CSS | Already set up; consistent spacing and type without relying on colour. | Done (setup) |
| Hosting | Vercel | Free hosting and a public link to share, set up with one command. | To do |

### 5.2 Visualization methods

**Table 5. Visualization methods and how we apply them**

| Method | How we apply it |
| --- | --- |
| Overview first, zoom and filter, then details on demand [11] | The first screen gives a short summary; drop-down filters choose the item, city and week; hovering shows exact rupee values. |
| What, why and how: data, task, then chart [12] | For each question we first name the data and the task (find, compare, track) and only then pick the chart, as listed in Table 3. |
| Accurate visual encodings [13] | Position and length (dots, lines and bars) for exact comparisons; shade only for patterns, as in the heatmap; no pie charts or 3-D effects. |
| Dashboard design and data-ink [14], [15] | One task per screen and no decoration. Each chart title states its finding as a sentence, for example "Peshawar pays 27% more than Sargodha for flour". |
| Black-and-white first [16] | Greys only, from light to black, for the heatmap (ColorBrewer "Greys"); solid and dashed lines to separate series; labels placed on the chart instead of colour legends. Every chart stays readable when printed, and for colour-blind readers. |
| Readable text and contrast [17] | Black text on white, text no smaller than 12 pixels, and units (PKR, %) on every axis. |
| Plain language | Short item names, for example "Electricity (low-use households)" instead of "Electricity Charges for Q1". |

### 5.3 Testing with real users

Before the final submission, three people who do not study data science will try the dashboard. Usability research
shows that even three users reveal about two-thirds of the problems in a design [18]. Each person gets three
short tasks, such as "find the city where a 20 kg bag of flour was cheapest last week". We will record whether they
succeed, how long they take and where they hesitate, and then fix what we see.

## 6. References

1. Pakistan Bureau of Statistics, "Price statistics: Brief introduction (key indicators)." [Online]. Available: https://www.pbs.gov.pk/price-statistics/ (accessed Dec. 3, 2026).
2. Pakistan Bureau of Statistics, "Sensitive Price Indicator (SPI) for the week ended 19 November 2026: Executive summary," Islamabad, Nov. 2026. [Online]. Available: https://www.pbs.gov.pk/wp-content/uploads/2020/07/Executive-Summary-SPI-Report_19.11.2026.pdf
3. Business Recorder, "Pakistan's headline inflation hits new record at 38% in May 2023," Jun. 2023. [Online]. Available: https://www.brecorder.com/news/40245453
4. ProPakistani, "Pakistan's inflation rises to 5.8% in January 2026," Feb. 2, 2026. [Online]. Available: https://propakistani.pk/2026/02/02/pakistans-inflation-rises-to-5-8-in-january-2026/
5. Profit by Pakistan Today, "Pakistan's inflation stands at 11.1% in June as higher food prices continue to weigh on consumers," Jul. 1, 2026. [Online]. Available: https://profit.pakistantoday.com.pk/2026/07/01/pakistans-inflation-stands-at-111percent-in-june-as-higher-food-prices-continue-to-weigh-on-consumers
6. Pakistan Bureau of Statistics, *Household Integrated Economic Survey (HIES) 2024–25*. Islamabad: PBS, 2026. [Online]. Available: https://www.pbs.gov.pk/wp-content/uploads/2020/07/HIES-2024-25-Report-Final-1.pdf
7. The Express Tribune, "Food, housing consume 63% of household spending in Pakistan," Apr. 2026. [Online]. Available: https://tribune.com.pk/story/2585126/food-housing-consume-63-of-household-spending-in-pakistan
8. W. McKinney, "Data structures for statistical computing in Python," in *Proc. 9th Python in Science Conference*, 2010, pp. 56–61.
9. Meta Open Source, "React documentation." [Online]. Available: https://react.dev/ (accessed Dec. 3, 2026).
10. Recharts, "Recharts: A composable charting library built on React components." [Online]. Available: https://recharts.org/ (accessed Dec. 3, 2026).
11. B. Shneiderman, "The eyes have it: A task by data type taxonomy for information visualizations," in *Proc. IEEE Symposium on Visual Languages*, 1996, pp. 336–343.
12. T. Munzner, *Visualization Analysis and Design*. Boca Raton, FL, USA: CRC Press, 2014.
13. W. S. Cleveland and R. McGill, "Graphical perception: Theory, experimentation, and application to the development of graphical methods," *Journal of the American Statistical Association*, vol. 79, no. 387, pp. 531–554, 1984.
14. S. Few, *Information Dashboard Design: Displaying Data for At-a-Glance Monitoring*, 2nd ed. Burlingame, CA, USA: Analytics Press, 2013.
15. E. R. Tufte, *The Visual Display of Quantitative Information*, 2nd ed. Cheshire, CT, USA: Graphics Press, 2001.
16. M. Harrower and C. A. Brewer, "ColorBrewer.org: An online tool for selecting colour schemes for maps," *The Cartographic Journal*, vol. 40, no. 1, pp. 27–37, 2003.
17. W3C, "Web Content Accessibility Guidelines (WCAG) 2.2," W3C Recommendation, Oct. 2023. [Online]. Available: https://www.w3.org/TR/WCAG22/
18. J. Nielsen, "Why you only need to test with 5 users," Nielsen Norman Group, Mar. 2000. [Online]. Available: https://www.nngroup.com/articles/why-you-only-need-to-test-with-5-users/
