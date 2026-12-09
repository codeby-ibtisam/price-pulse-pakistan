/**
 * Shared black-and-white chart style (DV_PLAN Task 4).
 * Every value here comes from docs/DV_DESIGN_GUIDE.md. Charts import from this
 * file instead of hard-coding colours, dash patterns or font sizes.
 */

/** Greys (design guide section 1). */
export const GREY = {
  ink: '#000000', // main data, text
  main: '#222222', // main data alternative
  secondaryText: '#444444',
  context: '#BBBBBB', // background bars, context series
  grid: '#DDDDDD', // gridlines
  white: '#FFFFFF',
} as const

/**
 * Colour as an extra channel (never the only one). Every pair used together
 * also differs in lightness, line style or label, so charts still read in
 * greyscale print and for colour-blind readers (orange/teal is CVD-safe).
 */
export const COLOR = {
  primary: '#0B5D44', // main series (deep Pakistan green)
  primaryFill: '#1F8A65',
  rise: '#E8772E', // price went up (orange, mid-dark)
  riseDark: '#9A3F0A',
  fallFill: '#B9E3DB', // price went down (light teal fill)
  fall: '#0F766E',
  accent: '#F2A93B', // amber highlight
} as const

/** Colours for the four item groups (small multiples also carry the name). */
export const GROUP_COLOR: Record<string, string> = {
  'energy and fuel': '#E8772E',
  food: '#0B5D44',
  'clothing and footwear': '#5B4B9A',
  'household items': '#0F766E',
}

/**
 * Heatmap ramp, ColorBrewer "YlOrBr": light = cheaper, dark = dearer.
 * Lightness falls steadily, so the ramp also works in greyscale.
 */
export const HEAT_RAMP = [
  '#FFF7BC', '#FEE391', '#FEC44F', '#FE9929', '#EC7014', '#CC4C02', '#8C2D04',
] as const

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
  stroke: GREY.ink,
  tick: { fill: GREY.ink, fontSize: FONT.tick },
  tickLine: { stroke: GREY.ink },
  axisLine: { stroke: GREY.ink },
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
    border: `1px solid ${GREY.ink}`,
    borderRadius: 0,
    fontSize: FONT.tick,
    color: GREY.ink,
  },
  itemStyle: { color: GREY.ink },
  labelStyle: { color: GREY.ink, fontWeight: 600 },
  cursor: { fill: 'rgba(0,0,0,0.06)' },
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
  const darkIndex = HEAT_RAMP.indexOf(fill as (typeof HEAT_RAMP)[number])
  return darkIndex >= 4 ? GREY.white : GREY.ink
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
