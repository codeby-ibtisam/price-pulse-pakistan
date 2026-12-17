import { useId, useState } from 'react'
import {
  Bar, BarChart, CartesianGrid, Cell, LabelList, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import { BAR_GRADIENT, COLOR, FONT, GREY, STROKE, axisLabel, axisProps, gridProps, tooltipProps } from './chartStyle'

export interface RankedRow {
  name: string
  value: number
  /** Extra lines shown in the tooltip. */
  details?: string[]
}

interface RankedBarsProps {
  rows: RankedRow[]
  /** Axis label with unit, e.g. "% change". */
  xLabel: string
  /** Text shown at the end of each bar. */
  formatValue: (v: number) => string
  /**
   * Diverging: rises are red bars, falls are light green bars with a
   * green outline (they differ in lightness too). Otherwise every bar is green.
   */
  diverging?: boolean
  rowHeight?: number
  labelWidth?: number
  /** Rows shown before "Show all" (the biggest values; for diverging charts rises and falls). */
  preview?: number
  /** Colour each bar yourself: rise = red, fall = light green, neutral = green. */
  tone?: (row: RankedRow) => 'rise' | 'fall' | 'neutral'
  /** Dashed reference line, e.g. the national average. */
  reference?: { value: number; label: string }
  /** Extra room past the longest bar for long value labels (1.15 = 15%). */
  labelRoom?: number
}

const ROW_HEIGHT = 22
const PREVIEW_ROWS = 10
/** Share of the preview given to rises in a diverging chart. */
const RISE_SHARE = 0.6
const LABEL_WIDTH = 210
const CHART_PADDING = 60
const TARGET_TICKS = 6
/** Extra room past the longest bar for its value label. */
const LABEL_ROOM = 1.15

/** Round a raw step up to 1, 2, 2.5 or 5 x 10^k. */
export function niceStep(raw: number): number {
  if (!(raw > 0)) return 1
  const pow = 10 ** Math.floor(Math.log10(raw))
  const m = raw / pow
  const nice = m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10
  return nice * pow
}

/** Rows kept in the short view: the largest values, or for diverging charts the biggest rises and falls. */
function previewRows(rows: RankedRow[], n: number, diverging: boolean): RankedRow[] {
  const neg = rows.filter(r => r.value < 0).length
  if (!diverging || neg === 0) {
    const keep = new Set([...rows].sort((a, b) => Math.abs(b.value) - Math.abs(a.value)).slice(0, n))
    return rows.filter(r => keep.has(r))
  }
  const nFall = Math.min(neg, Math.max(1, n - Math.round(n * RISE_SHARE)))
  const byValue = [...rows].sort((a, b) => b.value - a.value)
  const keep = new Set([...byValue.slice(0, n - nFall), ...byValue.slice(-nFall)])
  return rows.filter(r => keep.has(r))
}

/**
 * Horizontal bar chart sorted by value, one row per item. Long lists open
 * short (the biggest values) with a button to show every row.
 */
export default function RankedBars(props: RankedBarsProps) {
  const { rows, preview = PREVIEW_ROWS, diverging = false } = props
  const [all, setAll] = useState(false)
  const long = rows.length > preview + 2
  const shown = long && !all ? previewRows(rows, preview, diverging) : rows
  return (
    <div>
      <Bars {...props} rows={shown} />
      {long && (
        <div className="flex flex-wrap items-center justify-between gap-2 mt-1">
          <p className="text-[12px] text-[#6B7A73]">
            {all ? `Showing all ${rows.length}` : diverging && rows.some(r => r.value < 0)
              ? `Biggest rises and falls: ${shown.length} of ${rows.length}`
              : `Top ${shown.length} of ${rows.length}`}
          </p>
          <button type="button" onClick={() => setAll(a => !a)}
            className="inline-flex items-center gap-1 rounded-full bg-[#EEF3F0] hover:bg-[#0B3D2E] hover:text-white text-[#0B3D2E] text-[12px] font-semibold px-3 py-1.5 transition-colors">
            {all ? 'Show fewer' : `Show all ${rows.length}`}
            <span className="material-symbols-outlined text-[16px]">{all ? 'expand_less' : 'expand_more'}</span>
          </button>
        </div>
      )}
    </div>
  )
}

function Bars({
  rows, xLabel, formatValue, diverging = false, rowHeight = ROW_HEIGHT, labelWidth = LABEL_WIDTH, tone, reference, labelRoom = LABEL_ROOM,
}: RankedBarsProps) {
  const uid = useId().replace(/:/g, '')
  const height = rows.length * rowHeight + CHART_PADDING
  const values = rows.map(r => r.value)
  const lo = Math.min(0, ...values)
  const hi = Math.max(0, ...values, reference?.value ?? 0)
  const step = niceStep((hi - lo) / TARGET_TICKS)
  const domainLo = lo < 0 ? Math.floor((lo * labelRoom) / step) * step : 0
  const domainHi = hi > 0 ? Math.ceil((hi * labelRoom) / step) * step : 0
  const domain: [number, number] = [domainLo, domainHi]
  const ticks: number[] = []
  for (let t = domainLo; t <= domainHi + step / 2; t += step) ticks.push(Math.round(t * 1000) / 1000)

  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} layout="vertical" margin={{ top: reference ? 22 : 4, right: 16, bottom: 24, left: 4 }} barCategoryGap={3}>
          <defs>
            {(['rise', 'fall', 'neutral'] as const).map(k => (
              <g key={k}>
                <linearGradient id={`${uid}-${k}-pos`} x1="0" x2="1" y1="0" y2="0">
                  <stop offset="0%" stopColor={BAR_GRADIENT[k][0]} />
                  <stop offset="100%" stopColor={BAR_GRADIENT[k][1]} />
                </linearGradient>
                <linearGradient id={`${uid}-${k}-neg`} x1="1" x2="0" y1="0" y2="0">
                  <stop offset="0%" stopColor={BAR_GRADIENT[k][0]} />
                  <stop offset="100%" stopColor={BAR_GRADIENT[k][1]} />
                </linearGradient>
              </g>
            ))}
          </defs>
          <CartesianGrid {...gridProps} horizontal={false} />
          <XAxis
            type="number"
            domain={domain}
            ticks={ticks}
            {...axisProps}
            tickFormatter={v => `${v}`}
            label={axisLabel(xLabel)}
          />
          <YAxis
            type="category"
            dataKey="name"
            width={labelWidth}
            interval={0}
            {...axisProps}
            tick={{ fill: GREY.ink, fontSize: FONT.tick }}
          />
          <Tooltip
            {...tooltipProps}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null
              const row = payload[0].payload as RankedRow
              return (
                <div style={tooltipProps.contentStyle} className="px-3 py-2">
                  <div className="font-semibold">{row.name}</div>
                  <div>{formatValue(row.value)}</div>
                  {row.details?.map(d => <div key={d} className="text-[#444444]">{d}</div>)}
                </div>
              )
            }}
          />
          <ReferenceLine x={0} stroke={GREY.ink} strokeWidth={STROKE.barOutline} />
          {reference && (
            <ReferenceLine x={reference.value} stroke={GREY.ink} strokeDasharray="5 4" strokeWidth={1.5} ifOverflow="extendDomain"
              label={{ value: reference.label, position: 'top', fill: GREY.ink, fontSize: FONT.tick }} />
          )}
          <Bar dataKey="value" animationDuration={900} animationEasing="ease-out" strokeWidth={STROKE.barOutline}>
            {rows.map(r => {
              const neg = r.value < 0
              const kind = tone ? tone(r) : !diverging ? 'neutral' : neg ? 'fall' : 'rise'
              const fall = kind === 'fall'
              const fill = `url(#${uid}-${kind}-${neg ? 'neg' : 'pos'})`
              // single-colour bars: a longer bar is also more opaque, so size reads twice
              const share = !diverging && hi > 0 ? r.value / hi : 1
              const radius = (neg ? [4, 0, 0, 4] : [0, 4, 4, 0]) as unknown as number
              return (
                <Cell key={r.name} fill={fill} fillOpacity={diverging || tone ? 1 : 0.5 + 0.5 * share}
                  stroke={fall ? COLOR.fall : 'none'} radius={radius} />
              )
            })}
            <LabelList
              dataKey="value"
              position="right"
              content={props => {
                const { x, y, width, height: h, value } = props as {
                  x: number; y: number; width: number; height: number; value: number
                }
                const end = x + width
                const neg = value < 0
                return (
                  <text
                    x={neg ? Math.min(x, end) - 4 : Math.max(x, end) + 4}
                    y={y + h / 2}
                    dy={4}
                    fontSize={FONT.label}
                    fill={GREY.ink}
                    textAnchor={neg ? 'end' : 'start'}
                  >
                    {formatValue(value)}
                  </text>
                )
              }}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
