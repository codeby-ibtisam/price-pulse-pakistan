# DV Design Guide — Colour With a Black-and-White Backup

Every chart in the Price Pulse Pakistan project, in the dashboard, notebook and report, follows these rules.
They make each chart readable on screen in colour, and still readable when printed in black and white and for
colour-blind readers. (Changed Dec 2026: the dashboard now uses colour; before that it was greys only.)

## 1. Colour: an extra channel, never the only one

| Use | Value |
| --- | --- |
| Main data (lines, single-series bars, dots) | Deep green `#0B5D44` (bar fill `#1F8A65`) |
| Price went up / warning / bad (rising bars, dearer dots, poor fit) | Red `#D64545`, outline/text `#B42318` |
| Price went down / good (falling bars, cheaper dots, good fit) | Light green fill `#BFE3CB`, outline/dot `#1E7B45` |
| Moderate / keep an eye on it | Amber `#E0A100`, text `#9A6200` |
| A second series that is neither good nor bad (comparison city, forecast line) | Blue `#2F6DB5` |
| Item groups (small multiples) | Energy `#E8772E`, food `#0B5D44`, clothing `#5B4B9A`, household `#0F766E` |
| Background / context / no-data segments | Sage grey `#C3CFCA` |
| Gridlines | `#E4EBE7`, thin (0.6 px); axis lines and ticks `#9DB0A7` |
| Text | Deep green-black `#1F2D27`; secondary text `#55635D` |
| Bars | Each bar fades from a light tint at zero to its full colour at the end (rise `#F4A094`→`#C8302A`, fall `#E3F4EA`→`#9AD5B1` with green outline, single-colour `#7FD0AC`→`#0B5D44`, longer bars more opaque); rounded outer end |
| Single highlighted line | Soft fade of its colour underneath (22% → 0%), broken at missing weeks |
| Model comparison | Lasso `#0B5D44`, Ridge `#E8772E`, XGBoost `#0F9D8A`, Random Forest `#7B5CC4`, SARIMAX `#2F6DB5`, Prophet `#C2417A`, actual `#9AA8A2` |
| Tooltip | White, rounded (10 px), soft green shadow |
| Heatmap | Diverging around the national level: dark green `#1B7F4B` = much cheaper, near-white `#F4F4F2` = about the same, dark red `#A61B1B` = much dearer |
| App chrome | Sidebar dark green `#0B3D2E`, accent amber `#F2A93B` |

Rules for colour:

- Fixed meaning on every page (shown in the colour guide under each page title): red = up / warning,
  amber = moderate, green = down / good. Status labels also carry an icon (✓, !, ⚠) so they do not rely on colour.
- Red and green also differ in lightness and always come with ▲/▼, +/− labels or words, for colour-blind readers.
- Every colour pair used together also differs in **lightness**, line style, position or label, so a greyscale
  print still separates them (rising bars are dark, falling bars are light).
- Colour never carries meaning alone: rise/fall is also shown by bar direction and the +/− value label;
  dearer/cheaper by position relative to the dashed national line; groups by their panel title.
- Printing (`@media print`) turns every page greyscale.

## 2. Telling series apart without colour

- Lines: solid, dashed (`6 3`) and dotted (`2 2`), no more than three per chart
- Bars: dark (red) vs light (green) fill, plus direction and value labels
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
