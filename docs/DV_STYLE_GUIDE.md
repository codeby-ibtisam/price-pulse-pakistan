# DV style guide

A design guide for our data-visualization (DV) projects built with Claude Code. Use it to give every project the same look: same font, same rounded cards, same blue accent, the same blurred pop-up, in dark and light theme, plus shared rules for charts, tables, filters and states.

Where a value is a default we chose and not a fixed rule, the guide says "default".

## 1. Rules first

1. One font everywhere: Google Sans Flex, fully rounded.
2. One accent colour: Apple system blue. Every other colour is a neutral grey, except the meaning colours (good, avoid, info).
3. Big rounded cards on a flat background. No borders on cards, no shadows anywhere.
4. Numbers are big and bold. Labels are small and grey.
5. Pop-ups sit on a blurred background, and keep the same corner rounding as the cards.
6. Dark and light theme use the same tokens. Only the token values change.
7. Motion is short and soft (250 to 400 ms, ease-out), and fully off when the user asks for reduced motion.
8. Charts show the data first: no 3D, no gradients, no decoration, every chart has a title, units and a readable axis.
9. Never colour alone: every coloured mark also has a label, a pattern or an icon.

## 2. Font

Load it from Google Fonts, with the rounded axis:

```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Google+Sans+Flex:opsz,wght,ROND@6..144,100..1000,0..100&display=swap" rel="stylesheet">
```

```css
:root {
  --font: 'Google Sans Flex', system-ui, -apple-system, 'Segoe UI', sans-serif;
}
body {
  font-family: var(--font);
  font-variation-settings: 'ROND' 100;   /* fully rounded letter ends: this is our look */
  -webkit-font-smoothing: antialiased;
}
button, input, select { font-family: inherit; font-variation-settings: inherit; }
```

Only three weights are used: 500 (body, labels), 600 (buttons, card titles), 700 (big numbers, page title).

Numbers in tables and charts use tabular figures so columns line up:

```css
.num { font-variant-numeric: tabular-nums; }
```

### Type scale

| Use | Size | Weight | Line height | Letter spacing |
|---|---|---|---|---|
| Page title | 40px | 700 | 1.05 | -0.03em |
| Big KPI number | 36px | 700 | 1 | -0.03em |
| Section number, smaller KPI | 28px to 34px | 700 | 1.05 | -0.03em |
| Card title, chart title | 18px | 600 | 1.1 | -0.01em |
| Body, buttons, chips | 15px to 16px | 500 or 600 | 1.3 | -0.01em |
| Labels, sub-lines, chart legend | 13px to 14px | 500 | 1.3 | normal |
| Axis labels, tiny notes, source line | 11px to 12px | 500 | 1.2 | normal |

## 3. Colour tokens

```css
:root[data-theme="dark"] {
  --bg:            #0B0B0D;  /* page */
  --surface:       #1C1C1E;  /* cards */
  --surface-2:     #2C2C2E;  /* chips, toggles, inner rows */
  --surface-3:     #3A3A3C;  /* hover on surface-2 */
  --line:          rgba(255, 255, 255, 0.10);   /* gridlines, table row dividers */
  --text:          #F5F5F7;
  --text-2:        #A1A1A6;  /* labels, sub-lines, axis text */
  --text-3:        #636366;  /* disabled, faint notes */
  --accent:        #0A84FF;  /* selected chip, active tab, links, main data series */
  --accent-hover:  #409CFF;
  --accent-soft:   rgba(10, 132, 255, 0.16);  /* highlight band */
  --on-accent:     #FFFFFF;
  --good:          #8FE3BF;  /* strong: #4FD1A5 */
  --good-ink:      #0B0B0D;
  --avoid:         #F4927C;  /* strong: #F47A60 */
  --avoid-ink:     #0B0B0D;
  --info:          #9ADCFF;  /* strong: #64D2FF */
  --scrim:         rgba(11, 11, 13, 0.72);    /* behind pop-ups */
}

:root[data-theme="light"] {
  --bg:            #F5F5F7;
  --surface:       #FFFFFF;
  --surface-2:     #EDEDF0;
  --surface-3:     #E3E3E8;
  --line:          rgba(0, 0, 0, 0.08);
  --text:          #1D1D1F;
  --text-2:        #6E6E73;
  --text-3:        #AEAEB2;
  --accent:        #007AFF;
  --accent-hover:  #0A6CDB;
  --accent-soft:   rgba(0, 122, 255, 0.12);
  --on-accent:     #FFFFFF;
  --good:          #8FE3BF;
  --good-ink:      #0B0B0D;
  --avoid:         #F4927C;
  --avoid-ink:     #0B0B0D;
  --info:          #9ADCFF;
  --scrim:         rgba(245, 245, 247, 0.55);
}
```

Colour rules:
- A colour keeps one meaning on every page. Blue = selected or main series, green = good, coral = avoid, grey = normal or other.
- Never colour alone: every coloured mark also has a word or an icon.
- No gradients, no neon, no rainbow scales.

## 4. Rounding

| Element | Radius |
|---|---|
| Big cards (KPI cards, chart card) | 26px |
| Medium cards, pop-up window | 22px |
| Inner panels (result box inside a card, table wrapper) | 20px |
| Chips, toggles, buttons (pill look) | 18px, or height / 2 for a full pill |
| Rows inside a list, table or pop-up | 13px to 14px |
| Small tags and badges | 10px, or full pill |
| Chart bars (top corners only) | 4px 4px 0 0 |
| Strip cells, heatmap cells, tiny marks | 3px |
| Icon circles | 50% |

Rounding goes down as the element gets smaller, so an inner element never looks rounder than its card.

## 5. Spacing and sizes

- Spacing steps: 2, 6, 8, 10, 12, 14, 16, 20, 24px. Gaps between cards: 16px. Gaps inside a card: 10 to 12px.
- Card padding: 22px 24px 20px for big cards, 18px 18px 20px 20px for KPI cards.
- Control heights: 44px (main buttons, chips), 40px (toggles, inputs), 36px (small chips, list rows), 32px (icon buttons).
- Sidebar on the left on desktop. Under 768px it becomes a tab bar at the bottom, and KPI cards go 2 by 2.

## 6. Components

### Card
```css
.card {
  background: var(--surface);
  border-radius: 26px;
  padding: 22px 24px 20px;
  border: none;
  box-shadow: none;
}
```

### KPI card
Title row (icon in a 40px circle, title 18px/600, optional round button on the right), then the big number (36px/700), then a pill tag (change vs before, for example "+12%"), then a grey sub-line. Coloured KPI cards use `--good` or `--avoid` as background with dark ink, whatever the theme.

### Chip (filter, category)
```css
.chip {
  height: 44px;
  padding: 0 14px;
  border-radius: 18px;
  background: var(--surface-2);
  color: var(--text);
  font-weight: 600;
  display: inline-flex; align-items: center; gap: 8px;
  cursor: pointer;
}
.chip:hover, .chip:focus-visible { background: var(--surface-3); }
.chip[aria-pressed="true"] { background: var(--accent); color: var(--on-accent); }
.chip .meta { color: var(--text-2); font-weight: 500; }
.chip[aria-pressed="true"] .meta { color: rgba(255, 255, 255, 0.75); }
```

### Segmented toggle (for example Daily | Weekly | Monthly)
A pill track in `--surface-2` with 3px padding. The selected segment is a blue pill inside it. Hover on the other segments uses `--surface-3`.

### Sidebar item
Height 44px, radius 22px, icon plus label. Active: blue pill with white text. Hover: `--surface-2`.

### "+" add button
Same size and shape as a chip, with a plus icon only. It opens the pop-up in section 7.

## 7. Pop-up with blurred background

The page behind it goes soft and dim, the window itself stays solid.

```css
.scrim {
  position: fixed; inset: 0;
  background: var(--scrim);
  backdrop-filter: blur(16px) saturate(120%);
  -webkit-backdrop-filter: blur(16px) saturate(120%);
  display: grid; place-items: center;
  z-index: 50;
}
.dialog {
  width: min(420px, calc(100vw - 32px));
  background: var(--surface);
  border-radius: 22px;
  padding: 20px;
}
.dialog-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px; }
.dialog-title { font-size: 18px; font-weight: 600; }
.dialog-close {
  width: 32px; height: 32px; border-radius: 50%;
  background: var(--surface-2); border: none; cursor: pointer;
}
.dialog-row {
  height: 48px; padding: 0 16px;
  border-radius: 13px;
  background: var(--surface-2);
  display: flex; align-items: center; gap: 10px;
  cursor: pointer;
}
.dialog-row + .dialog-row { margin-top: 6px; }
.dialog-row:hover, .dialog-row:focus-visible { background: var(--surface-3); }
.dialog-row .meta { margin-left: auto; color: var(--text-2); }
```

Behaviour: closes on the X, on Escape and on a click on the blurred area. Focus moves into the window when it opens and back to the "+" button when it closes. Use `role="dialog"` and `aria-modal="true"`.

## 8. Data visualization

### 8.1 Chart palette

Series colours (default). Use them in this order and stop at six series; beyond that, group the rest as "Other" in grey.

```css
:root[data-theme="dark"] {
  --series-1: #0A84FF;  /* main series = accent */
  --series-2: #64D2FF;
  --series-3: #8FE3BF;
  --series-4: #F4927C;
  --series-5: #BF9BFF;
  --series-6: #FFD479;
  --series-other: #636366;
}
:root[data-theme="light"] {
  --series-1: #007AFF;
  --series-2: #32ADE6;
  --series-3: #34C98F;
  --series-4: #F26B4F;
  --series-5: #8E5BE8;
  --series-6: #E8A317;
  --series-other: #AEAEB2;
}
```

Rules:
- One series: use `--series-1` only. Do not give every bar a different colour.
- Highlight one value by keeping the rest `--surface-3` and colouring that one `--accent`.
- Good vs bad: use `--good` and `--avoid` only for that meaning, never as plain series colours.
- Sequential scale (heatmap, map): one hue from `--accent-soft` to `--accent`. Diverging scale: `--avoid` to grey to `--accent`. No rainbow.
- Check colours also work for colour-blind users: add direct labels, markers or dash patterns.

### 8.2 Chart card

A chart sits in a normal card (26px radius, no border). Structure:

1. Title (18px/600) and a one-line sub-title in `--text-2` that says what is measured and the unit ("Daily active users, thousands").
2. Controls on the right: a segmented toggle or chips for range and metric.
3. The chart, at least 240px high, no inner frame.
4. Footer in 12px `--text-3`: source and last update date.

### 8.3 Axes, grid and labels

- Gridlines: horizontal only, 1px `--line`. No vertical gridlines and no chart border.
- Axis text: 11px to 12px, 500, `--text-2`. Show 3 to 6 ticks, never rotate labels; shorten them instead.
- Bars start at zero. Lines may use a tight range, but then say so.
- Put the unit in the sub-title or axis end ("12k", "35%"), not on every tick.
- Label the last point of a line, or the biggest bars, directly. A legend is only for 3 or more series, placed above the chart, with a 10px round colour dot and the series name.
- Format: thousands separator, same decimals on one axis, dates short ("12 Oct").
- Bars: top corners 4px, gap between bars about 35% of bar width. Lines: 2.5px, round caps and joins, dots only on hover and on the last point. Areas: `--accent-soft` fill under the line, no gradient.

### 8.4 Tooltip

```css
.tooltip {
  background: var(--surface-2);
  color: var(--text);
  border-radius: 13px;
  padding: 10px 12px;
  font-size: 13px; font-weight: 500;
  pointer-events: none;
  box-shadow: none;
}
.tooltip .label { color: var(--text-2); }
.tooltip .value { font-weight: 700; font-variant-numeric: tabular-nums; }
```

Shows the x value as a title, then one row per series: colour dot, name, value. It appears on hover and on keyboard focus of a mark. On touch, a tap shows it and a tap outside hides it.

### 8.5 Table

```css
.table-wrap { background: var(--surface); border-radius: 20px; padding: 6px 0; overflow: hidden; }
.table { width: 100%; border-collapse: collapse; font-size: 14px; }
.table th { text-align: left; color: var(--text-2); font-weight: 500; font-size: 13px; padding: 12px 16px; }
.table td { padding: 0 16px; height: 48px; border-top: 1px solid var(--line); font-variant-numeric: tabular-nums; }
.table tbody tr:hover { background: var(--surface-2); }
.table td.num, .table th.num { text-align: right; }
```

Numbers right-aligned, text left-aligned. Sortable header shows an arrow and has `aria-sort`. Sticky header on scroll. Under 768px the table scrolls sideways inside its card, with the first column fixed.

### 8.6 Filters and controls

- A filter bar sits above the charts: chips for categories, segmented toggle for range, one search input (40px, 18px radius, `--surface-2`).
- Selected filters show as pressed chips. A "Clear" text button appears when any filter is on.
- A filter change updates all charts at once and keeps the scroll position.

### 8.7 States

Every chart and table card has all four states, in the same card size so the page does not jump:

| State | What to show |
|---|---|
| Loading | Grey skeleton blocks in `--surface-2` with the same radius as the real content. No spinner over the chart. |
| Empty | Small icon in a 40px circle, one line "No data for this range", one chip to change the filter. |
| Error | Same layout as empty, text says what failed, a "Try again" chip. Never show raw error text. |
| Partial | Normal chart plus a 13px `--text-2` note ("Data up to 12 Oct"). |

### 8.8 Chart accessibility

- Each chart has a text title and a `role="img"` with an `aria-label` that states the main takeaway.
- A "View as table" chip under the chart shows the same numbers in the table style.
- Marks that can be hovered can also be reached with the keyboard (Tab or arrow keys).
- Contrast: text on `--surface` at least 4.5:1, chart marks against the card at least 3:1.

### 8.9 Chart libraries

Use one library per project and style it only through the tokens above (read them with `getComputedStyle` so the theme switch recolours the chart). Default: plain SVG or Chart.js for simple charts, D3 for custom ones. Turn off the library's own animation when `prefers-reduced-motion` is set, and never animate numbers counting up.

## 9. Dashboard page pattern (app shell)

Use this layout for a full dashboard screen (admin, sales, reporting). It is a layout pattern only: keep our tokens (blue accent, no card borders, no shadows). If a project needs another brand colour (for example dark green), change only `--accent`, `--accent-hover`, `--accent-soft` and `--series-1` in the token file; nothing else changes.

### 9.1 Page frame

- The whole app sits in one big rounded panel (radius 26px) on the page background `--bg`, with 24px of space around it on desktop. On phones the panel fills the screen with no outer space.
- Inside the panel: sidebar on the left (240px wide), then a main column with a top bar, then the page content.
- The panel and the sidebar are `--surface`. Content cards inside the panel use `--surface-2` as the card colour if they would otherwise blend into the panel, or stay `--surface` when the panel itself is `--bg`. Pick one and use it on every page.
- Content area padding: 24px. Gap between cards: 16px.

### 9.2 Sidebar

1. Logo block at the top: round 40px mark plus the product name (18px/700). Use the project's own logo, never another brand's.
2. Group labels ("MENU", "GENERAL"): 11px, 600, uppercase, `--text-3`, letter spacing 0.06em, 8px below the label.
3. Nav items: 44px high, radius 22px, 20px outline icon, label 15px/500, and a small chevron on the right when the item opens sub-pages. Active item: filled `--accent` pill with `--on-accent` text. Hover: `--surface-2`.
4. Profile card pinned to the bottom: radius 20px, filled with `--accent`, small label ("Head office"), name (16px/700), role (13px, 75% white), and one pill button ("View profile").
5. Under 768px the sidebar becomes a bottom tab bar with the 4 most used items, and the rest go into a "More" pop-up (section 7).

### 9.3 Top bar

- Height 72px, a 1px `--line` divider under it (the only border in the layout).
- Left: search field (40px, full pill, `--surface-2`, search icon, placeholder "Search…", and a small keyboard hint chip like `⌘ F` on the right). Then two round 40px icon buttons (mail, notifications) in `--surface-2`; a notification dot is 8px `--accent` with a 2px ring of `--surface`.
- Right: avatar (40px circle) with name (14px/600) and e-mail or role (12px, `--text-2`).
- The search focus ring is 2px `--accent`; `⌘ K` or `/` focuses it.

### 9.4 Page header

- Left: page title (40px/700 for the main page, 28px on small screens) and a one-line description in `--text-2` (14px).
- Right: one filled primary button ("Add report", pill, 44px, `--accent`) and one outline secondary button ("Import data", pill, 44px, `--surface-2`, no border).
- Only one primary button per page header.

### 9.5 KPI row

Four cards in one row, 2 by 2 under 768px. Each card: label (13px, `--text-2`), a round 36px arrow button on the top right (`--surface-2`), the value (28px to 36px/700), and a full-width pill tag at the bottom with the change ("+5% than last month", "On hold").

- Make the first (most important) KPI card a filled `--accent` card with `--on-accent` text; the others use `--surface`. Never fill more than one.
- Tag colours: up and good = `--good` soft background with `--good-ink`, down and bad = `--avoid` soft background with `--avoid-ink`, neutral = `--surface-2` with `--text-2`. Every tag has an arrow icon or a word, not just colour.
- The arrow button opens the detail page for that metric.

### 9.6 Content grid

Desktop grid, 12 columns, 16px gap. Default arrangement (use this unless the data needs another):

| Row | Left (7 columns) | Right (5 columns) |
|---|---|---|
| 1 | Chart card (summary over time) | Task or report list card |
| 2 | Table card (latest records) | Calendar or date card |

Under 1024px the grid becomes one column and the order stays the same: KPI row, chart, list, table, calendar.

### 9.7 Chart card with range switch and highlighted bar

- Title row: card title and value on the left (for example "Sales summary" and the total in `--text-2`), the range segmented toggle on the right (1 Day, 1 Week, 1 Month, 1 Year). Selected segment is `--accent`.
- Bars: top corners 4px (up to 12px for wide bars, but keep one value in one project), one colour `--series-1`, with the weekday or category label under each bar.
- Highlight one bar (the max, or the hovered bar): fill it with a diagonal hatch pattern in `--accent` on `--surface` and put a small pill tooltip above it with the value ("74%"). The hatch means the label is not only colour.
- Range labels under the chart (for example "September, 2024" and "October, 2024") in 13px `--text-2`, left and right.

```css
.bar--hi {
  background: repeating-linear-gradient(135deg, var(--accent) 0 3px, var(--surface) 3px 6px);
  outline: 2px solid var(--accent);
}
.bar-badge {
  background: var(--accent); color: var(--on-accent);
  border-radius: 10px; padding: 2px 8px; font-size: 12px; font-weight: 600;
}
```

(This is the one place a repeating pattern is allowed. It is a pattern, not a gradient between colours.)

### 9.8 Task / report list card

- Card title (18px/600) and a "+ New" small chip on the right.
- Each item is a 64px row, radius 14px, with a 4px left bar in the item's category colour, a tinted background (the category colour at 14% on `--surface`), the title (15px/600), the due date (13px, `--text-2`), and a round 36px arrow button on the right.
- Category colours come from `--series-1` to `--series-6` only. Max 4 categories per list; the category name is also shown as a small label or by the group, so it is not only colour.
- The arrow button opens the item.

### 9.9 Table with status badges

Use the table from 8.5 and add:

- A round 32px avatar or letter circle (`--accent-soft` background, `--accent` letter) as the first column.
- A header row with a `--surface-2` background pill (radius 13px) instead of a plain line.
- Status badge: full pill, 12px/600, 24px high, padding 0 10px:

| Status | Background | Text |
|---|---|---|
| Completed | `--good` at 25% | `--text` |
| In progress | `--avoid` at 25% (or a warm yellow `--series-6` at 25%) | `--text` |
| Pending | `--surface-2` | `--text-2` |
| Failed | `--avoid` | `--avoid-ink` |

- A "+ Filter" small chip on the card title row. The status always shows as words in the badge.

### 9.10 Calendar / date card

- Title block: label ("Net sales MTD"), big number (28px/700) and month in `--text-2`.
- Small info box on the right (radius 13px, `--surface-2`): date and amount rows.
- Month grid: 7 columns, weekday names 13px `--text-2`, day numbers 15px/500, cell height 40px. Days of other months in `--text-3`. Selected day: `--accent` rounded square (radius 13px) with `--on-accent` text. Days with data may show a 4px `--accent` dot under the number.
- Arrow keys move between days; Enter selects. The grid has `role="grid"`.

### 9.11 Build order (what Claude Code should do, in order)

1. Token file (section 3, 4, 8.1) with theme toggle on the root.
2. App shell: frame, sidebar, top bar, page header (9.1 to 9.4), responsive tab bar.
3. Shared components: card, chip, segmented toggle, buttons, badge, avatar, icon button, dialog.
4. KPI row (9.5).
5. Chart card, list card, table card, calendar card (9.7 to 9.10), each with loading, empty and error states (8.7).
6. Wire the filters and range toggle so they update every card together.
7. Accessibility pass (8.8), reduced motion, keyboard order, focus rings.
8. Screenshots in dark and light, at 1440px and at 390px wide.

## 10. Motion

```css
:root {
  --dur-fast: 250ms;
  --dur:      320ms;
  --dur-slow: 400ms;
  --ease:     cubic-bezier(0.2, 0.8, 0.2, 1);   /* ease-out, no bounce */
  --stagger:  40ms;
}
.motion-on .chip, .motion-on .seg, .motion-on .nav-item { transition: background var(--dur-fast) var(--ease), color var(--dur-fast) var(--ease); }
.motion-on .card.kpi { transition: transform var(--dur-fast) var(--ease); }
.motion-on .card.kpi:hover { transform: translateY(-2px); }   /* lift only, no shadow */
.motion-on .page { animation: page-in var(--dur) var(--ease) both; }
@keyframes page-in { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
.motion-on .scrim { animation: fade var(--dur-fast) var(--ease) both; }
.motion-on .dialog { animation: page-in var(--dur) var(--ease) both; }
@keyframes fade { from { opacity: 0; } to { opacity: 1; } }

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation: none !important; transition: none !important; }
}
```

Chart draw-in (bars grow, lines draw) uses `--dur-slow` and `--ease`, with `--stagger` between bars. Never animate a number counting up. Numbers show their final value at once.

## 11. Do and don't

| Do | Don't |
|---|---|
| Big rounded cards on a flat page | Borders around every card |
| One blue accent | Several bright accents or gradients |
| Bold numbers, small grey labels | Everything the same size |
| Blur behind pop-ups | Blur on cards or on the page itself |
| Pills for chips and toggles | Square buttons next to round cards |
| Same tokens for dark and light | Separate hand-picked colours per theme |
| Short ease-out motion | Bounce, spin, long or looping animations |
| Bars from zero, horizontal gridlines only | Truncated bar axes, 3D, pie charts with many slices |
| Direct labels and a "View as table" option | Legends that need colour matching on 6+ series |
| Loading, empty and error states in every card | A blank card or a raw error message |

## 12. Prompt for Claude Code in a new project

```
Read DV_STYLE_GUIDE.md in this repo and follow it exactly for every screen: the Google Sans Flex font with 'ROND' 100, the type scale, the colour tokens for both dark and light theme (a theme toggle that switches data-theme on the root), the radius table, the spacing and control heights, the card, chip, toggle and sidebar components, the blurred pop-up for any "add" or "+" action, the dashboard page pattern in section 9 (sidebar, top bar, page header, KPI row, content grid, list, table with status badges, calendar) with the build order in 9.11, the chart rules in section 8 (palette, axes, tooltip, table, filters, loading/empty/error states, accessibility), and the motion rules with prefers-reduced-motion. Put the tokens in one CSS file and use only the tokens, never raw colour values in components. No shadows, no gradients, no borders on cards. Before you finish, show me one screenshot in dark and one in light theme.
```
