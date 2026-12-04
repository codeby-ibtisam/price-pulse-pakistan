# DV Design Guide — Black-and-White Chart Rules

Every chart in the Price Pulse Pakistan project, in the dashboard, notebook and report, follows these rules.
They make each chart readable when printed in black and white, and for colour-blind readers.

## 1. Colour: greys only

| Use | Value |
| --- | --- |
| Main data (lines, rising bars, dots) | `#000000` black or `#222222` |
| Second series / falling bars | White fill with a black outline |
| Background bars or context | `#BBBBBB` |
| Gridlines | `#DDDDDD`, thin (0.6 px) |
| Text | `#000000`; secondary text `#444444` |
| Heatmap | One grey ramp, light (`#F7F7F7`) = cheaper, dark (`#252525`) = dearer (ColorBrewer "Greys") |

Never use colour as the only way to tell two things apart.

## 2. Telling series apart without colour

- Lines: solid, dashed (`6 3`) and dotted (`2 2`), no more than three per chart
- Bars: solid black vs white with black outline
- Label each line or bar directly at its end, instead of a legend
- More than three series → use small multiples (one small chart each, same scales)

## 3. Honest scales

- Bar charts start at zero
- Time axes use real dates: missing PBS weeks show as gaps, and dots mark each real release
- Line charts may start above zero, but the axis must be labelled
- Compare items by % change or by price relative to the national average, never raw rupees across different units
- Zero prices (item not sold) are shown as "not available", never plotted as 0

## 4. Text

- Title = the finding as a sentence, e.g. "Peshawar pays 27% more than Sargodha for flour"
- Subtitle = what is measured, the unit and the date range
- Units on every axis (PKR, %)
- Source line under every chart: "Source: PBS weekly SPI annexures, our calculation"
- No text smaller than 12 px on screen (8 pt in print)
- Short item names (see `short_name` in the item groups table)

## 5. What not to use

- Pie or donut charts
- 3-D effects, shadows, gradients
- Dual y-axes
- Decorative icons inside charts

## 6. Fonts

- Dashboard: the existing Geist font (already loaded in `dashboard/index.html`)
- Report and printouts: a serif body font with a sans-serif for chart text, as in the proposal

## 7. Black-and-white check (before a chart is "done")

1. Print or export the chart in greyscale
2. Can every series still be told apart?
3. Can the main finding be read in five seconds?
4. Are units, source and date range visible?
