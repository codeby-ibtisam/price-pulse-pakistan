import {
  Bar, BarChart, CartesianGrid, Cell, LabelList, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import { COLOR, FONT, GREY, STROKE, axisLabel, axisProps, gridProps, tooltipProps } from './chartStyle'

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
   * Diverging: rises are dark orange bars, falls are light teal bars with a
   * teal outline (they differ in lightness too). Otherwise every bar is green.
   */
  diverging?: boolean
  rowHeight?: number
  labelWidth?: number
}

const ROW_HEIGHT = 22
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

/**
 * Horizontal bar chart sorted by value, one row per item.
 * Bars start at zero; values are labelled at the bar end.
 */
export default function RankedBars({
  rows, xLabel, formatValue, diverging = false, rowHeight = ROW_HEIGHT, labelWidth = LABEL_WIDTH,
}: RankedBarsProps) {
  const height = rows.length * rowHeight + CHART_PADDING
  const values = rows.map(r => r.value)
  const lo = Math.min(0, ...values)
  const hi = Math.max(0, ...values)
  const step = niceStep((hi - lo) / TARGET_TICKS)
  const domainLo = lo < 0 ? Math.floor((lo * LABEL_ROOM) / step) * step : 0
  const domainHi = hi > 0 ? Math.ceil((hi * LABEL_ROOM) / step) * step : 0
  const domain: [number, number] = [domainLo, domainHi]
  const ticks: number[] = []
  for (let t = domainLo; t <= domainHi + step / 2; t += step) ticks.push(Math.round(t * 1000) / 1000)

  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} layout="vertical" margin={{ top: 4, right: 16, bottom: 24, left: 4 }} barCategoryGap={3}>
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
          <Bar dataKey="value" animationDuration={900} animationEasing="ease-out" strokeWidth={STROKE.barOutline} radius={2}>
            {rows.map(r => {
              const fall = diverging && r.value < 0
              const fill = !diverging ? COLOR.primaryFill : fall ? COLOR.fallFill : COLOR.rise
              const stroke = !diverging ? COLOR.primary : fall ? COLOR.fall : COLOR.riseDark
              return <Cell key={r.name} fill={fill} stroke={stroke} />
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
