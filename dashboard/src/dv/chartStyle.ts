/**
 * Shared black-and-white chart style (DV_PLAN Task 4).
 * Every value here comes from docs/DV_DESIGN_GUIDE.md. Charts import from this
 * file instead of hard-coding colours, dash patterns or font sizes.
 */

/** Greys (design guide section 1). */
export const GREY = {
  ink: '#1F2D27', // text and labels: deep green-black, softer than pure black
  main: '#2B3A34', // main data alternative
  secondaryText: '#55635D',
  context: '#C3CFCA', // background bars, context series (sage grey)
  grid: '#E4EBE7', // gridlines
  axis: '#9DB0A7', // axis lines and tick marks
  white: '#FFFFFF', // the card surface (dark in dark mode): hollow dots, rings, tooltips
  land: '#F3F7F4', // map land fill
  landStroke: '#B8C7BE', // map border
  border: '#D5E0DA', // tooltip and card borders
} as const

/**
 * Colour as an extra channel (never the only one). Meaning is fixed across the
 * dashboard so a non-expert can read it at a glance:
 *   red   = price went up / warning / bad
 *   amber = moderate / keep an eye on it
 *   green = price went down / good
 * Every pair also differs in lightness, marker (▲/▼) or label, so charts still
 * read in greyscale print and for colour-blind readers.
 */
export const COLOR = {
  primary: '#0B5D44', // main series (deep Pakistan green)
  primaryFill: '#1F8A65',
  rise: '#D64545', // price went up = bad (red)
  riseDark: '#B42318',
  fallFill: '#BFE3CB', // price went down = good (light green fill)
  fall: '#1E7B45',
  warn: '#E0A100', // moderate (amber)
  warnDark: '#9A6200',
  compare: '#2F6DB5', // a second series that is neither good nor bad (blue)
  accent: '#F2A93B', // amber highlight
} as const

/** Status colours: text (fg), soft background (bg) and solid mark (solid). */
export const STATUS = {
  good: { fg: '#1E7B45', bg: '#E3F4EA', solid: '#2E9E5B' },
  warn: { fg: '#9A6200', bg: '#FFF1CC', solid: '#E0A100' },
  bad: { fg: '#B42318', bg: '#FDE4E1', solid: '#D64545' },
  neutral: { fg: '#45464D', bg: '#EEF0F2', solid: '#9AA0A6' },
} as const
export type StatusKey = keyof typeof STATUS

/** Colour names used in chart text; colour-blind mode switches them (theme.ts) so the text matches the marks. */
export const WORD = { bad: 'red', warn: 'amber', good: 'green' }
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** Colours for the four item groups (small multiples also carry the name). */
export const GROUP_COLOR: Record<string, string> = {
  'energy and fuel': '#E8772E',
  food: '#0B5D44',
  'clothing and footwear': '#5B4B9A',
  'household items': '#7FB8E6',
}

/**
 * Heatmap ramp, diverging around the national level: green = cheaper,
 * near-white = about the same, red = dearer. Darker = further from national.
 */
export const HEAT_RAMP = [
  '#1B7F4B', '#5DB37E', '#BFE3CB', '#F4F4F2', '#F7C3B8', '#E06B5A', '#A61B1B',
] as const

/** Five tile classes for the city heatmap: much cheaper, cheaper, about the same, dearer, much dearer. */
export const HEAT5 = ['#1E7B45', '#8FD1A8', '#D9DFDC', '#F2998D', '#C8302A']

/**
 * Bar gradients: each bar fades from a lighter tint (at zero) to its full colour (at the bar end).
 * Rises stay dark red, falls stay light green, so they still differ in greyscale.
 */
export const BAR_GRADIENT = {
  rise: ['#F4A094', '#C8302A'],
  fall: ['#E3F4EA', '#9AD5B1'],
  neutral: ['#7FD0AC', '#0B5D44'],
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

/** Tooltip style: white box, black outline, no colour. */
export const tooltipProps = {
  contentStyle: {
    background: GREY.white,
    border: `1px solid ${GREY.border}`,
    borderRadius: 10,
    boxShadow: '0 8px 24px rgba(11, 61, 46, 0.14)',
    fontSize: FONT.tick,
    color: GREY.ink,
  },
  itemStyle: { color: GREY.ink },
  labelStyle: { color: GREY.ink, fontWeight: 600 },
  cursor: { fill: 'rgba(11,93,68,0.06)' },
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
