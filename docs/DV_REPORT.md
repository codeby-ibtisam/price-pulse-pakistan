# Price Pulse Pakistan: Making the Weekly SPI Readable

**Data Visualization project report**
Ali Asghar (242861), Ibtisam Imtiaz (242868), Manaal Jawwad (242849), Air University, Islamabad

---

## 1. Introduction

The Pakistan Bureau of Statistics (PBS) publishes the Sensitive Price Indicator (SPI) every week. Each release
lists the average price of 51 essential items in 17 cities. These tables are accurate but hard to read: a single
release has 867 numbers in a grid. Price Pulse Pakistan turns 56 of these releases (23 Oct 2025 to 3 Dec 2026)
into an interactive dashboard, coloured on screen but fully readable in black and white, that answers three plain questions: which items got dearer, in which
cities, and when.

The full motivation, questions and tech stack are in the project proposal (`docs/DV_PROPOSAL.md`). This report
describes the data work, the design rules, the eight charts and what each one shows.

## 2. Data and preparation

| Item | Value |
| --- | --- |
| Source | PBS weekly SPI annexures |
| Releases used | 56, from 23 Oct 2025 to 3 Dec 2026; PBS published no release for 3 weeks in this period (4 Dec 2025, 28 May 2026, 25 Jun 2026) |
| Items | 51, in four groups: food (32), clothing and footwear (7), energy and fuel (6), household items (6) |
| Cities | 17 |
| City prices | 48,552, of which 168 are zero (IRRI rice is never sold in Gujranwala, Sialkot and Lahore) |
| Master file | `data/spi_master_commodities.csv`, 2,856 rows (51 items × 56 releases) |

**Collecting the data.** PBS publishes each release as an Excel file (`Annex_DD.MM.YYYY.xlsx`). The script
`scripts/fetch_pbs_annex.py` downloads every weekly file, reads the city table, checks that each release has the
same 51 items as before, and appends new releases to the master file. As a check, it re-read two releases that
were already in our file (23 Oct 2025 and 14 May 2026) and matched every price exactly. The only label difference
is gas: some releases call it "Gas Charges upto 3.3719 MMBTU" instead of "Gas Charges for Q1"; the price is the
same, so it is treated as the same item.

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
3. **Real dates.** Releases are usually a week apart, but holidays move the release day and three weeks are
   missing, so every time chart uses a real date axis and marks any gap longer than 10 days.

**Price level index.** The file `data/processed/spi_weekly_index.csv` averages raw rupee prices, so an LPG
cylinder (about PKR 3,000) outweighs a box of matches by a factor of hundreds. For the time charts we therefore
use an equal-weight index of price relatives:

$$I_t = \frac{100}{N}\sum_{i=1}^{N}\frac{p_{i,t}}{p_{i,0}}$$

where $p_{i,t}$ is the PBS national average price of item $i$ at release $t$ and $t=0$ is 23 Oct 2025. This is
our own summary, not the official SPI, which weights items by household spending.

**Tests.** `tests/test_item_groups.py` (5 tests) and `tests/test_dv_data.py` (12 tests) check shapes, that all 168
zero prices become `null`, that indices start at 100, and that rankings are sorted. All 17 pass.

## 3. Design rules

Every chart follows `docs/DV_DESIGN_GUIDE.md`:

- **Colour as an extra channel, never the only one.** Rises are orange and falls teal (a colour-blind-safe pair),
  the main series green, and the heatmap runs from light yellow (cheaper) to dark brown (dearer). Every pair also
  differs in lightness, line style or label, so the charts stay readable when printed in greyscale and for
  colour-blind readers.
- **One question per chart, and the title states the answer.** Titles are computed from the data, so they stay
  true when the user changes a filter (for example, "Hyderabad pays 37% more than Multan for wheat flour (20 kg)").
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
| About the data (footer on every page) | Data, method, limits, sources in short | — |

The earlier model-comparison panels are kept under a separate "Analysis" heading in the sidebar.
Run it with `npm install` and `npm run dev` inside `dashboard/`.

## 5. The eight charts and what they show

All figures below use the default filters (full period, all items, latest week ending 3 Dec 2026).

### V1. Which essentials became more expensive or cheaper?

![V1](../outputs/figures/dv/v1_risers_fallers.png)

*Diverging bar chart of the change in each item's national average price, 23 Oct 2025 to 3 Dec 2026.*

**Observation.** 39 of the 51 items became dearer, 9 became cheaper and 3 did not change (gas for low-use
households, gents sandal and phone calls). The biggest rise is the LPG cylinder (+80.9%), followed by electricity
for low-use households (+60.7%), wheat flour (+50.0%), live chicken (+42.1%), diesel (+23.5%) and petrol (+18.6%).
The biggest falls are tomatoes (−66.5%), sugar (−26.5%), potatoes (−24.3%), salt (−14.1%) and gur (−9.5%). Rising energy costs and falling vegetable prices pull in opposite
directions, which is why the overall level moves much less than individual items (Section V5).

### V4. Which prices jump around the most?

![V4](../outputs/figures/dv/v4_volatility.png)

*Average absolute week-on-week % change reported by PBS, all 56 releases.*

**Observation.** Volatility is concentrated in a few items. Tomatoes move by 18.6% a week on average (their
largest single move was 125%), onions by 7.8%, live chicken by 5.5%, diesel by 4.4% and LPG by 3.9%. In contrast,
39 of the 51 items move by less than 1% a week. Fresh vegetables are perishable and seasonal, while fuel prices change in steps when the
government revises them, so both show large single-week jumps (diesel's largest was 54.7%).

### V8. How wide is the city price gap per item?

![V8](../outputs/figures/dv/v8_city_gap.png)

*(Dearest city − cheapest city) ÷ cheapest city, %, week ending 3 Dec 2026.*

**Observation.** The same item can cost very different amounts across cities. Shirting is 2.8 times as expensive
in Faisalabad as in Quetta (gap 183%), bananas cost 2.6 times as much in Islamabad as in Larkana (160%), and
potatoes 2.5 times as much in Lahore as in Bannu (153%). The median gap across all items is 40%. Six items have no
gap at all: electricity, gas, phone calls and the three Bata shoe items, all of which have nationally fixed tariffs
or brand prices.

### V2. Is my city more expensive than others?

![V2](../outputs/figures/dv/v2_city_level.png)

*Average of each item's city price ÷ national average × 100, week ending 3 Dec 2026.*

**Observation.** Islamabad is the dearest city, 11% above the national level (111.1), followed by Rawalpindi
(108.0) and Karachi (104.5). Bannu is the cheapest, 8% below (92.0), followed by Sukkur (93.2) and Bahawalpur
(95.5). The spread between the dearest and cheapest city is about 19 index points. Because each item is first divided by its own national
average, a rupee-heavy item such as an LPG cylinder cannot dominate this comparison.

### V3. Where is a chosen item cheapest and dearest?

![V3](../outputs/figures/dv/v3_wheat_flour_by_city.png)

*Price of a 20 kg bag of wheat flour in each city, PKR, week ending 3 Dec 2026.*

**Observation.** Hyderabad pays PKR 3,730 for a 20 kg bag of flour, 37% more than Multan (PKR 2,731), against a
national average of PKR 3,271. The dearest cities for flour are Hyderabad, Bannu and Islamabad, and the cheapest
are Punjab's wheat-growing cities (Multan, Sargodha, Lahore). Flour is also one of the biggest risers over the
period (+50%, V1). For items that a
city does not sell, such as IRRI rice in Gujranwala, Sialkot and Lahore, the chart writes "not available" rather
than plotting a zero.

### V7. Do cities in a province move together?

![V7](../outputs/figures/dv/v7_province_heatmap.png)

*City price level (national = 100) for every release, cities grouped by province, columns at real release dates.*

**Observation.** City price levels are very stable over time: 6 of the 17 cities (Islamabad, Rawalpindi, Lahore,
Multan, Karachi and Peshawar) are above the national level in every one of the 56 releases, and 3 (Sukkur, Larkana
and Bannu) are below it in every release. Provinces do **not** move as a block. Sindh shows this
most clearly: Karachi is always dearer than average while Sukkur and Larkana are always cheaper, so Sindh cities are
above the national level in only 28% of city-weeks. A city's own size and market seem to matter more
than its province.

### V5. How has the overall price level moved?

![V5](../outputs/figures/dv/v5_price_level.png)

*Equal-weight price level, 23 Oct 2025 = 100, on a real date axis. Dotted grey segments mark weeks with no data.*

**Observation.** The price level first fell, to a low of 98.3 on 22 Jan 2026, then climbed in two steps: a
fuel-driven jump in March–April 2026 and a steady rise from July 2026 to a peak of 108.5 on 5 Nov 2026. It ended
at 107.1 on 3 Dec 2026, a rise of 7.1% over the period. The three biggest moves between releases were all driven by
fuel: +1.3% on 11 Mar (petrol +21%), +2.1% on 9 Apr (diesel +55%) and −1.5% on 16 Apr (diesel −26%). Three weeks
have no PBS release (4 Dec 2025, 28 May and 25 Jun 2026); the chart marks them with a dotted segment and we do not
describe what happened inside them.

### V6. Which groups drive the rise?

![V6](../outputs/figures/dv/v6_item_groups.png)

*Equal-weight price level per item group, 23 Oct 2025 = 100, same scale in every panel.*

**Observation.** Energy and fuel is the group with by far the largest rise: +32.9% over the period. It peaked at
146.1 on 9 Apr 2026, when diesel jumped, and stayed well above its starting level afterwards. Clothing and footwear
rose 7.2% and household items 5.3%. Food rose only 2.6%: it was below its starting level until mid-2026, because
cheaper tomatoes, potatoes and sugar offset dearer flour and chicken, and climbed back only in the second half of
2026. Showing the groups as small multiples on one scale makes the difference obvious at a glance: three
panels are almost flat and one climbs steeply.

## 6. User test

Three people who do not study data science will each do three tasks (find the cheapest city for flour, find the
biggest riser, compare Karachi with the national average). The test sheet is `docs/USER_TEST.md`. We confirmed
beforehand that all three answers can be read directly from the dashboard.

**Results:** *to be added after the test.*

## 7. Limitations

- 56 releases cover about 13.5 months, so each season appears only once; we do not separate seasonal patterns from
  trends.
- PBS published no release for 3 weeks (4 Dec 2025, 28 May 2026, 25 Jun 2026); the charts show these gaps but
  cannot fill them.
- The equal-weight index is our own summary and differs from the official, spending-weighted SPI.
- SPI covers 17 cities only, not rural areas.
- Electricity and gas are the charges for the lowest consumption group (Q1), not a typical household bill.

## 8. Conclusion

Over 23 Oct 2025 to 3 Dec 2026 the price level of the 51 SPI items rose by about 7%. This overall change hides
large opposite moves: energy and fuel rose by about a third, and LPG, electricity and wheat flour by half or more,
while tomatoes, sugar and potatoes became much cheaper. Where people live also matters: Islamabad is about 11%
dearer than the national level and Bannu 8% cheaper, and this ranking hardly changes from week to week. Clear charts, coloured on screen but readable in black and white, with titles that state
the finding make these patterns readable without any knowledge of the underlying tables.

## References

See `docs/DV_PROPOSAL.md`, Section 6. Main data source: Pakistan Bureau of Statistics, weekly SPI annexures,
https://www.pbs.gov.pk/price-statistics/
