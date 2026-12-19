/**
 * Shared black-and-white chart style (DV_PLAN Task 4).
 * Every value here comes from docs/DV_DESIGN_GUIDE.md. Charts import from this
 * file instead of hard-coding colours, dash patterns or font sizes.
 */

/**
 * Chart colours, light theme (docs/DV_STYLE_GUIDE.md sections 3 and 8.1). Dark and
 * colour-blind values live in theme.ts and overwrite these objects in place.
 * The same values are the CSS tokens in index.css; charts are SVG, so they read hex here.
 */
export const GREY = {
  ink: '#14261C', // --text: labels and values
  main: '#2E4337',
  secondaryText: '#5F6F65', // --text-2: axis text, sub-lines
  context: '#CBD5CE', // context series and "other" marks
  grid: '#E7ECE8', // horizontal gridlines (--line on the card)
  axis: '#C2CDC5', // axis base line
  white: '#FFFFFF', // --surface: the card; hollow dots, rings, gaps between fills
  land: '#EEF2EF', // --surface-2: map land, inner rows
  landStroke: '#C2CDC5',
  border: '#E3E9E4', // --surface-3
  tip: '#EEF2EF', // --surface-2: tooltip box
} as const

/**
 * Colour is an extra channel (never the only one). Meaning is fixed across the
 * dashboard (style guide 8.1):
 *   blue  (accent) = selected / the main series
 *   coral (avoid)  = price went up / bad
 *   amber          = moderate / keep an eye on it
 *   green (good)   = price went down / good
 * Every pair also carries ▲/▼, a label or a texture, so charts still read in greyscale.
 */
export const COLOR = {
  primary: '#1F5136', // --accent / --series-1
  primaryFill: '#1F5136',
  base: '#1F5136', // 'what it cost at the start' part of a then/now column
  rise: '#E8613C', // --avoid
  riseDark: '#B4421F', // --avoid-fg (text)
  fallFill: '#CDEBD7', // light good fill: differs from rise in lightness too
  fall: '#1E6B41', // --good-fg (text, outlines)
  warn: '#E0A21B',
  warnDark: '#8A5A00',
  compare: '#93BE2F', // --series-5: a second series that is neither good nor bad
  accent: '#1F5136',
} as const

/** Status colours: text (fg), soft tag background (bg) and solid mark (solid). */
export const STATUS = {
  good: { fg: '#1E6B41', bg: '#DDF3E4', solid: '#2F9E62' },
  warn: { fg: '#8A5A00', bg: '#FBEFCF', solid: '#E0A21B' },
  bad: { fg: '#B4421F', bg: '#FCE3D9', solid: '#E8613C' },
  neutral: { fg: '#5F6F65', bg: '#EEF2EF', solid: '#A3B0A7' },
} as const
export type StatusKey = keyof typeof STATUS

/** Colour names used in chart text; colour-blind mode switches them (theme.ts) so the text matches the marks. */
export const WORD = { bad: 'red', warn: 'amber', good: 'green' }
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** Series colours in fixed order (style guide 8.1); a 7th series folds into "Other". */
export const SERIES = ['#2F7D4F', '#E0A21B', '#2B8CBE', '#E8613C', '#8C6BD1', '#93BE2F']
export const SERIES_OTHER = '#A3B0A7'

/** Fixed colour per forecast model (the entity keeps its colour on every chart). Read at render time. */
const MODEL_SLOT: Record<string, number> = { Lasso: 0, XGBoost: 1, Ridge: 2, Prophet: 3, 'Random Forest': 4, SARIMAX: 5 }
export const MODEL_COLORS: Record<string, string> = new Proxy({} as Record<string, string>, {
  get: (_, k) => (typeof k === 'string' && k in MODEL_SLOT ? SERIES[MODEL_SLOT[k]] : GREY.secondaryText),
})

/** Colours for the four item groups (validated: blue, amber, purple, cyan; charts also carry the name). */
export const GROUP_COLOR: Record<string, string> = {
  'energy and fuel': '#2F7D4F',
  'clothing and footwear': '#E0A21B',
  'household items': '#C2417E',
  food: '#2B8CBE',
}

/** Diverging ramp around the national level: green = cheaper, grey = about the same, coral = dearer. */
export const HEAT_RAMP = [
  '#1E7A47', '#5DB884', '#CBEBD6', '#EEF2EF', '#FBCDBD', '#EF8A66', '#C9461F',
] as const

/** Five tile classes for the city heatmap: much cheaper, cheaper, about the same, dearer, much dearer. */
export const HEAT5 = ['#1E7A47', '#A5DDB9', '#E3E9E4', '#F7B9A3', '#DC5530']

/**
 * Bar fills. The style guide allows no gradients, so both stops are the same colour
 * (flat fill); rises are a strong coral, falls a light green, so they differ in greyscale.
 */
export const BAR_GRADIENT = {
  rise: ['#E8613C', '#E8613C'],
  fall: ['#CDEBD7', '#CDEBD7'],
  neutral: ['#1F5136', '#1F5136'],
} as const

/** Mix two hex colours: t = 0 gives a, t = 1 gives b. */
export function mixHex(a: string, b: string, t: number): string {
  const p = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16))
  const [ca, cb] = [p(a), p(b)]
  const k = Math.min(1, Math.max(0, t))
  return '#' + ca.map((v, i) => Math.round(v + (cb[i] - v) * k).toString(16).padStart(2, '0')).join('')
}

/** Line styles (section 2): at most three per chart. */
export const DASH = {
  solid: undefined,
  dashed: '6 3',
  dotted: '2 2',
} as const
export const LINE_STYLES = [DASH.solid, DASH.dashed, DASH.dotted] as const

/** Font sizes in px (section 4: nothing under 12 px). */
export const FONT = {
  tick: 12,
  axisLabel: 12,
  label: 12,
  title: 18,
  subtitle: 14,
} as const

export const STROKE = {
  line: 2,
  thinLine: 1.25,
  grid: 0.6,
  barOutline: 1,
} as const

export const SOURCE_TEXT = 'Source: PBS weekly SPI annexures, our calculation'
export const NOT_AVAILABLE = 'not available'

/** Recharts <CartesianGrid> props. */
export const gridProps = {
  stroke: GREY.grid,
  strokeWidth: STROKE.grid,
} as const

/** Recharts axis props shared by XAxis / YAxis. */
export const axisProps = {
  stroke: GREY.axis,
  tick: { fill: GREY.ink, fontSize: FONT.tick },
  tickLine: { stroke: GREY.axis },
  axisLine: { stroke: GREY.axis },
} as const

/** Axis label (unit) style for Recharts `label` prop. */
export function axisLabel(value: string, position: 'insideBottom' | 'insideLeft' | 'insideBottomRight' = 'insideBottom', angle = 0) {
  return {
    value,
    position,
    angle,
    offset: -4,
    style: { fill: GREY.secondaryText, fontSize: FONT.axisLabel, textAnchor: 'middle' as const },
  }
}

/** Tooltip (style guide 8.4): surface-2 box, 13px radius, no border, no shadow. */
export const tooltipProps = {
  contentStyle: {
    background: GREY.tip,
    border: 'none',
    borderRadius: 13,
    boxShadow: 'none',
    padding: '10px 12px',
    fontSize: 13,
    fontWeight: 500,
    color: GREY.ink,
  },
  itemStyle: { color: GREY.ink },
  labelStyle: { color: GREY.ink, fontWeight: 600 },
  cursor: { fill: 'rgba(0,122,255,0.08)' },
  // tooltip follows the mouse at once (chart marks animate, the tooltip does not)
  isAnimationActive: false,
} as const

/** Pick a grey from HEAT_RAMP for value v in [min, max]. */
export function heatGrey(v: number | null, min: number, max: number): string {
  if (v === null || !Number.isFinite(v)) return GREY.white
  const t = max === min ? 0.5 : (v - min) / (max - min)
  const i = Math.min(HEAT_RAMP.length - 1, Math.max(0, Math.floor(t * HEAT_RAMP.length)))
  return HEAT_RAMP[i]
}

/** Text colour that stays readable on a heatmap cell. */
export function heatText(fill: string): string {
  const i = HEAT_RAMP.indexOf(fill as (typeof HEAT_RAMP)[number])
  return i === 0 || i >= HEAT_RAMP.length - 2 ? GREY.white : GREY.ink
}

// ---------------------------------------------------------------- formatting

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** "2026-05-14" -> "14 May 2026". */
export function fmtDate(iso: string, withYear = true): string {
  const [y, m, d] = iso.split('-').map(Number)
  return `${d} ${MONTHS[m - 1]}${withYear ? ` ${y}` : ''}`
}

/** Timestamp (ms) -> "Mar 2026" style axis tick. */
export function fmtDateTick(ms: number): string {
  const dt = new Date(ms)
  return `${MONTHS[dt.getUTCMonth()]} ${dt.getUTCFullYear()}`
}

export function toMs(iso: string): number {
  return Date.parse(`${iso}T00:00:00Z`)
}

export function fmtPct(v: number | null | undefined, digits = 1, sign = true): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return NOT_AVAILABLE
  const s = v.toFixed(digits)
  return `${sign && v > 0 ? '+' : ''}${s}%`
}

export function fmtPkr(v: number | null | undefined, digits = 0): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return NOT_AVAILABLE
  return `PKR ${v.toLocaleString('en-PK', { minimumFractionDigits: digits, maximumFractionDigits: digits })}`
}

/** PBS unit -> "per 1 kg", "per litre", "each", "per pair". */
export function perUnit(unit: string): string {
  const u = unit.trim()
  if (/^each$/i.test(u)) return 'each'
  if (/^per /i.test(u)) return u.toLowerCase()
  return `per ${u.replace(/\bKg\b/, 'kg').replace(/\bLtr\b/, 'litre').replace(/\bmtr\b/, 'metre').replace(/\b(Pair|Dozen)\b/, s => s.toLowerCase())}`
}

/** % change from a to b, or null if either is missing. */
export function pctChange(a: number | null, b: number | null): number | null {
  if (a === null || b === null || a === 0) return null
  return ((b - a) / a) * 100
}

/** Index values (first release = 100) -> % change since the first release; gaps stay null. */
export function indexToChange(values: (number | null)[]): (number | null)[] {
  return values.map(v => (v === null ? null : v - 100))
}

/** Axis tick for a % change: 5 -> "+5%", 0 -> "0%". */
export function tickPct(v: number): string {
  return `${v > 0 ? '+' : ''}${Number.isInteger(v) ? v : v.toFixed(1)}%`
}

/** About n round tick values from lo to hi (steps of 1, 2, 2.5 or 5 × 10^k). */
export function niceTicks(lo: number, hi: number, n = 5): number[] {
  const raw = (hi - lo) / n || 1
  const pow = 10 ** Math.floor(Math.log10(raw))
  const m = raw / pow
  const step = (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * pow
  const out: number[] = []
  for (let t = Math.ceil(lo / step) * step; t <= hi + step / 1e6; t += step) out.push(Math.round(t * 1000) / 1000)
  return out
}
