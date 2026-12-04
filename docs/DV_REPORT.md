# Price Pulse Pakistan: Making the Weekly SPI Readable

**Data Visualization project report**
Ali Asghar (242861), Ibtisam Imtiaz (242868), Manaal Jawwad (242849), Air University, Islamabad

---

## 1. Introduction

The Pakistan Bureau of Statistics (PBS) publishes the Sensitive Price Indicator (SPI) every week. Each release
lists the average price of 51 essential items in 17 cities. These tables are accurate but hard to read: a single
release has 867 numbers in a grid. Price Pulse Pakistan turns 16 of these releases (23 Oct 2025 to 14 May 2026)
into an interactive dashboard, coloured on screen but fully readable in black and white, that answers three plain questions: which items got dearer, in which
cities, and when.

The full motivation, questions and tech stack are in the project proposal (`docs/DV_PROPOSAL.md`). This report
describes the data work, the design rules, the eight charts and what each one shows.

## 2. Data and preparation

| Item | Value |
| --- | --- |
| Source | PBS weekly SPI annexures |
| Releases used | 16, from 23 Oct 2025 to 14 May 2026 (14 weekly releases in this period were not available to us) |
| Items | 51, in four groups: food (32), clothing and footwear (7), energy and fuel (6), household items (6) |
| Cities | 17 |
| City prices | 13,872, of which 48 are zero (item not sold in that city that week) |
| Master file | `data/spi_master_commodities.csv`, 816 rows (51 items × 16 releases) |

**Item groups and short names.** Each item was given a group and a short display name
(`data/processed/item_groups.csv`, built by `scripts/make_item_groups.py`). Ready-to-eat hotel items are food.
Energy and fuel covers electricity, gas, firewood, petrol, diesel and LPG. Because the plan allows four groups,
the remaining non-food items (soaps, match box, energy-saver bulb, cigarettes, phone calls) are household items.

**Chart data.** `src/dv_data.py` reads the master file and writes one small JSON file per chart into
`dashboard/public/data/dv/`. Three rules apply throughout:

1. **Zero prices are not prices.** A zero means the item was not sold; it becomes `null`, is shown as
   "not available", and is left out of every average.
2. **No raw rupees across items.** Items are sold in different units (a 20 kg bag, 1 kg, a litre, a packet).
   They are compared only by % change or by price relative to the national average.
3. **Real dates.** Releases are 1 to 6 weeks apart, so every time chart uses a real date axis and shows the gaps.

**Price level index.** The file `data/processed/spi_weekly_index.csv` averages raw rupee prices, so an LPG
cylinder (about PKR 3,000) outweighs a box of matches by a factor of hundreds. For the time charts we therefore
use an equal-weight index of price relatives:

$$I_t = \frac{100}{N}\sum_{i=1}^{N}\frac{p_{i,t}}{p_{i,0}}$$

where $p_{i,t}$ is the PBS national average price of item $i$ at release $t$ and $t=0$ is 23 Oct 2025. This is
our own summary, not the official SPI, which weights items by household spending.

**Tests.** `tests/test_item_groups.py` (5 tests) and `tests/test_dv_data.py` (12 tests) check shapes, that all 48
zero prices become `null`, that indices start at 100, and that rankings are sorted. All 17 pass.

## 3. Design rules

Every chart follows `docs/DV_DESIGN_GUIDE.md`:

- **Colour as an extra channel, never the only one.** Rises are orange and falls teal (a colour-blind-safe pair),
  the main series green, and the heatmap runs from light yellow (cheaper) to dark brown (dearer). Every pair also
  differs in lightness, line style or label, so the charts stay readable when printed in greyscale and for
  colour-blind readers.
- **One question per chart, and the title states the answer.** Titles are computed from the data, so they stay
  true when the user changes a filter (for example, "Peshawar pays 27% more than Sargodha for wheat flour (20 kg)").
- **Honest scales.** Bars start at zero; time axes use real dates; units are on every axis; every chart carries
  the line "Source: PBS weekly SPI annexures, our calculation".
- **No pie charts, 3-D, dual axes or decoration.**

A black-and-white check of every page is recorded in `docs/BW_CHECK.md`.

## 4. The dashboard

The dashboard (React 18, TypeScript, Vite, Tailwind CSS, Recharts) has five pages.

| Page | Contents | Filters |
| --- | --- | --- |
| Overview | Three summary cards (overall change, biggest riser, biggest faller) and a small price-level chart | City |
| Items | V1, V4, V8 | Week range, item group |
| Cities | V2, V3, V7 | Item, week |
| Big picture | V5, V6 | Item group |
| About the data | What SPI is, method, limits, sources | — |

The earlier model-comparison panels are kept under a separate "Analysis" heading in the sidebar.
Run it with `npm install` and `npm run dev` inside `dashboard/`.

## 5. The eight charts and what they show

All figures below use the default filters (full period, all items, latest week ending 14 May 2026).

### V1. Which essentials became more expensive or cheaper?

![V1](../outputs/figures/dv/v1_risers_fallers.png)

*Diverging bar chart of the change in each item's national average price, 23 Oct 2025 to 14 May 2026.*

**Observation.** 35 of the 51 items became dearer, 11 became cheaper and 5 did not change (gas for low-use
households, gents sandal, match box, phone calls and tea leaves). Four of the five biggest rises are fuel or energy:
petrol (+57.4%), LPG (+57.4%), electricity for low-use households (+53.2%) and diesel (+50.4%); bananas (+59.3%)
top the list. The biggest falls are all vegetables and staples: tomatoes (−80.7%), potatoes (−57.5%), onions
(−36.4%), eggs (−29.8%) and sugar (−21.2%). Rising energy costs and falling vegetable prices pull in opposite
directions, which is why the overall level moves much less than individual items (Section V5).

### V4. Which prices jump around the most?

![V4](../outputs/figures/dv/v4_volatility.png)

*Average absolute week-on-week % change reported by PBS, all 16 releases.*

**Observation.** Volatility is concentrated in a few items. Tomatoes move by 15.7% a week on average, onions by
9.1% and diesel by 8.1%, followed by live chicken (5.1%) and LPG (4.0%). In contrast, 39 of the 51 items move by
less than 1% a week. Fresh vegetables are perishable and seasonal, while fuel prices change in steps when the
government revises them, so both show large single-week jumps (diesel's largest was 54.7%).

### V8. How wide is the city price gap per item?

![V8](../outputs/figures/dv/v8_city_gap.png)

*(Dearest city − cheapest city) ÷ cheapest city, %, week ending 14 May 2026.*

**Observation.** The same item can cost very different amounts across cities. Shirting is 3.6 times as expensive
in Faisalabad as in Quetta (gap 261%), tomatoes cost 3.3 times as much in Islamabad as in Sukkur (229%), and
bananas 2.5 times as much in Islamabad as in Larkana (153%). The median gap across all items is 33%. Seven items
have no gap at all: electricity, gas, phone calls, tea leaves and the three Bata shoe items, all of which have
nationally fixed tariffs or brand prices.

### V2. Is my city more expensive than others?

![V2](../outputs/figures/dv/v2_city_level.png)

*Average of each item's city price ÷ national average × 100, week ending 14 May 2026.*

**Observation.** Islamabad is the dearest city, 12% above the national level (112.2), followed by Rawalpindi
(108.6) and Karachi (105.7). Sukkur is the cheapest, 8% below (91.8), followed by Bannu (95.9). The spread between
the dearest and cheapest city is about 20 index points. Because each item is first divided by its own national
average, a rupee-heavy item such as an LPG cylinder cannot dominate this comparison.

### V3. Where is a chosen item cheapest and dearest?

![V3](../outputs/figures/dv/v3_wheat_flour_by_city.png)

*Price of a 20 kg bag of wheat flour in each city, PKR, week ending 14 May 2026.*

**Observation.** Peshawar pays PKR 2,667 for a 20 kg bag of flour, 27% more than Sargodha (PKR 2,100), against a
national average of PKR 2,373. The dearest cities for flour are in Khyber Pakhtunkhwa and Balochistan (Peshawar,
Bannu, Quetta), and the cheapest are Punjab's wheat-growing cities (Sargodha, Lahore, Gujranwala). For items that a
city does not sell, such as IRRI rice in Gujranwala, Sialkot and Lahore, the chart writes "not available" rather
than plotting a zero.

### V7. Do cities in a province move together?

![V7](../outputs/figures/dv/v7_province_heatmap.png)

*City price level (national = 100) for every release, cities grouped by province, columns at real release dates.*

**Observation.** City price levels are very stable over time: 7 of the 17 cities (Islamabad, Rawalpindi,
Gujranwala, Lahore, Multan, Karachi and Peshawar) are above the national level in every release, and 4 (Hyderabad,
Sukkur, Larkana and Bannu) are below it in every release. Provinces do **not** move as a block. Sindh shows this
most clearly: Karachi is always dearer than average while Hyderabad, Sukkur and Larkana are always cheaper, so Sindh
cities are above the national level in only 25% of city-weeks. A city's own size and market seem to matter more
than its province.

### V5. How has the overall price level moved?

![V5](../outputs/figures/dv/v5_price_level.png)

*Equal-weight price level, 23 Oct 2025 = 100, on a real date axis. Dotted grey segments mark weeks with no data.*

**Observation.** The price level first fell slightly, to a low of 98.7 on 4 Feb 2026, then climbed from March to a
peak of 104.1 on 9 Apr 2026, and ended at 103.3 on 14 May 2026, a rise of 3.3% over the period. The three biggest
moves between releases were all driven by fuel: +1.6% on 11 Mar (petrol +24%), +2.1% on 9 Apr (diesel +55%) and
−1.5% on 16 Apr (diesel −26%). Because the file has gaps (for example, no data between 30 Oct and 11 Dec 2025), we
do not describe what happened inside those gaps.

### V6. Which groups drive the rise?

![V6](../outputs/figures/dv/v6_item_groups.png)

*Equal-weight price level per item group, 23 Oct 2025 = 100, same scale in every panel.*

**Observation.** Energy and fuel is the only group with a large rise: +37.7% over the period, with most of it
after March 2026. Clothing and footwear rose 5.6% and household items 1.2%, while food fell 3.3%, pulled down by
vegetables. Showing the groups as small multiples on one scale makes the difference obvious at a glance: three
panels are almost flat and one climbs steeply.

## 6. User test

Three people who do not study data science will each do three tasks (find the cheapest city for flour, find the
biggest riser, compare Karachi with the national average). The test sheet is `docs/USER_TEST.md`. We confirmed
beforehand that all three answers can be read directly from the dashboard.

**Results:** *to be added after the test.*

## 7. Limitations

- 16 releases over seven months is a short period; we make no claims about seasons or long-term trends.
- 14 weekly releases are missing; the charts show these gaps but cannot fill them.
- The equal-weight index is our own summary and differs from the official, spending-weighted SPI.
- SPI covers 17 cities only, not rural areas.
- Electricity and gas are the charges for the lowest consumption group (Q1), not a typical household bill.

## 8. Conclusion

Over 23 Oct 2025 to 14 May 2026 the price level of the 51 SPI items rose by about 3%. This modest overall change
hides large opposite moves: energy and fuel rose by more than a third, while vegetables such as tomatoes and potatoes
became much cheaper. Where people live also matters: Islamabad is about 12% dearer than the national level and
Sukkur 8% cheaper, and this ranking hardly changes from week to week. Clear charts, coloured on screen but readable in black and white, with titles that state
the finding make these patterns readable without any knowledge of the underlying tables.

## References

See `docs/DV_PROPOSAL.md`, Section 6. Main data source: Pakistan Bureau of Statistics, weekly SPI annexures,
https://www.pbs.gov.pk/price-statistics/
