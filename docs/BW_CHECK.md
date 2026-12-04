# Black-and-White Check (DV_PLAN Task 9)

Each dashboard page was exported in greyscale (`filter: grayscale(1)`) and in print mode, and checked against
`docs/DV_DESIGN_GUIDE.md` section 7. Date of check: 4 Dec 2026.

| Chart | Series told apart without colour? | Finding readable in 5 s? | Units, source, date range? | Notes |
| --- | --- | --- | --- | --- |
| V1 risers and fallers | Yes: black = up, white with outline = down, value label on every bar | Yes, title names top riser and faller | Yes | |
| V4 volatility | One series | Yes | Yes | |
| V8 city price gap | One series | Yes | Yes | |
| V2 city price level | One series, dashed reference at 100 | Yes | Yes | |
| V3 one item across cities | One series; not-sold cities say "not available" | Yes | Yes (PKR, unit) | |
| V7 province heatmap | One grey ramp with legend; blank columns = no release | Yes | Yes | |
| V5 price level | Solid vs dashed line, end labels, numbered notes | Yes | Yes | Dotted grey = weeks with no data |
| V6 item groups | Small multiples, same scale | Yes | Yes | |
| Overview mini V5 | Solid (Pakistan) vs dashed with open dots (city), end labels | Yes | Yes | |

## Fixes made during the check

- Code scan: every colour in `dashboard/src/dv/` and the five DV panels is one of the guide's greys.
- Sidebar active page changed from teal to black; three 11 px labels raised to 12 px.
- Small multiples (V6) now carry a y-axis unit label.
- Month ticks read "Nov 2025", not "Nov 25", so they are not mistaken for a day.
- Print stylesheet added (`dashboard/src/index.css`): greyscale, sidebar, header and filter controls hidden;
  each chart's subtitle still states the selected week and group.

Out of scope: the older Analysis panels (model comparison etc.) still use their original colour theme.

## Update: colour added (Dec 2026)

The dashboard now uses colour (green main series, orange = up, teal = down, yellow-to-brown heatmap; see
`docs/DV_DESIGN_GUIDE.md` section 1). All pages were checked again in greyscale: rising and falling bars still
differ in lightness (dark vs light), dots are read by their side of the dashed national line, the heatmap ramp gets
steadily darker, and lines still use solid/dashed styles with end labels. Print mode stays greyscale.
