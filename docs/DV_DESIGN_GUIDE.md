# DV Design Guide — Colour With a Black-and-White Backup

Every chart in the Price Pulse Pakistan project, in the dashboard, notebook and report, follows these rules.
They make each chart readable on screen in colour, and still readable when printed in black and white and for
colour-blind readers. (Changed Dec 2026: the dashboard now uses colour; before that it was greys only.)

## 1. Colour: an extra channel, never the only one

| Use | Value |
| --- | --- |
| Main data (lines, single-series bars, dots) | Deep green `#0B5D44` (bar fill `#1F8A65`) |
| Price went up (rising bars, dearer-than-national dots) | Orange `#E8772E`, outline `#9A3F0A` |
| Price went down (falling bars, cheaper-than-national dots) | Light teal fill `#B9E3DB`, outline/dot `#0F766E` |
| Item groups (small multiples) | Energy `#E8772E`, food `#0B5D44`, clothing `#5B4B9A`, household `#0F766E` |
| Background / context / no-data segments | `#BBBBBB` |
| Gridlines | `#DDDDDD`, thin (0.6 px) |
| Text | `#000000`; secondary text `#444444` |
| Heatmap | ColorBrewer "YlOrBr", light yellow `#FFF7BC` = cheaper, dark brown `#8C2D04` = dearer |
| App chrome | Sidebar dark green `#0B3D2E`, accent amber `#F2A93B` |

Rules for colour:

- Orange vs teal is safe for the common kinds of colour blindness.
- Every colour pair used together also differs in **lightness**, line style, position or label, so a greyscale
  print still separates them (rising bars are dark, falling bars are light).
- Colour never carries meaning alone: rise/fall is also shown by bar direction and the +/− value label;
  dearer/cheaper by position relative to the dashed national line; groups by their panel title.
- Printing (`@media print`) turns every page greyscale.

## 2. Telling series apart without colour

- Lines: solid, dashed (`6 3`) and dotted (`2 2`), no more than three per chart
- Bars: dark (orange) vs light (teal) fill, plus direction and value labels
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
