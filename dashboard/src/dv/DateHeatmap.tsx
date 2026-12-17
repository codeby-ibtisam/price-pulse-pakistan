import { useId, useState } from 'react'
import { FONT, GREY, HEAT_RAMP, NOT_AVAILABLE, fmtDate, fmtDateTick, heatGrey, toMs } from './chartStyle'
import { useWidth } from './useWidth'
import { fillValues, planGaps } from './fillGaps'

export interface HeatRow {
  name: string
  group: string
  values: (number | null)[]
}

interface DateHeatmapProps {
  rows: HeatRow[]
  /** ISO dates, one per value column. */
  weeks: string[]
  min: number
  max: number
  /** Neutral value (e.g. national = 100): colours spread evenly either side of it. */
  center?: number
  formatValue: (v: number) => string
  legendLabel: string
}

const LABEL_WIDTH = 190
const ROW_HEIGHT = 24
const GROUP_GAP = 10
const TOP = 8
const AXIS_H = 34
const LEGEND_H = 56
const RIGHT = 16
const DAY_MS = 86_400_000
const CELL_DAYS = 7
/** Minimum horizontal room per month label ("Nov 2025"), px. */
const MONTH_LABEL_PX = 84

/**
 * Grey heatmap on a real date axis: each release is a column placed at its
 * date, one week wide, so the missing PBS weeks appear as blank gaps.
 * Rows are grouped (e.g. by province) with a small gap between groups.
 */
export default function DateHeatmap({ rows: rawRows, weeks: rawWeeks, min: dataMin, max: dataMax, center, formatValue, legendLabel }: DateHeatmapProps) {
  // With a center, use a range symmetric around it so the middle colour means "about the same"
  const half = center === undefined ? 0 : Math.max(center - dataMin, dataMax - center)
  const min = center === undefined ? dataMin : center - half
  const max = center === undefined ? dataMax : center + half
  // preprocessing: missing PBS weeks become estimated (interpolated) columns, drawn hatched
  const plan = planGaps(rawWeeks)
  const weeks = plan.weeks
  const est = plan.estimated
  const rows = rawRows.map(r => ({ ...r, values: fillValues(r.values, plan) }))
  const [ref, width] = useWidth<HTMLDivElement>()
  const [hover, setHover] = useState<{ r: number; w: number } | null>(null)
  const hatchId = `hatch-${useId().replace(/:/g, '')}`

  const t0 = toMs(weeks[0]) - CELL_DAYS * DAY_MS
  const t1 = toMs(weeks[weeks.length - 1])
  const plotW = Math.max(300, width - LABEL_WIDTH - RIGHT)
  const x = (ms: number) => LABEL_WIDTH + ((ms - t0) / (t1 - t0)) * plotW
  const cellW = Math.max(3, x(t0 + CELL_DAYS * DAY_MS) - x(t0) - 1)

  // y positions with group gaps
  const ys: number[] = []
  let yy = TOP
  rows.forEach((r, i) => {
    if (i > 0 && rows[i - 1].group !== r.group) yy += GROUP_GAP
    ys.push(yy)
    yy += ROW_HEIGHT
  })
  const gridBottom = yy
  const height = gridBottom + AXIS_H + LEGEND_H

  // month ticks, thinned (every 2nd, 3rd ... month) so labels never overlap
  const allMonths: number[] = []
  const d = new Date(t0)
  let m = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1)
  while (m <= t1) {
    allMonths.push(m)
    const md = new Date(m)
    m = Date.UTC(md.getUTCFullYear(), md.getUTCMonth() + 1, 1)
  }
  const monthStep = Math.max(1, Math.ceil((allMonths.length * MONTH_LABEL_PX) / plotW))
  const months = allMonths.filter((_, i) => i % monthStep === 0)

  const groupStarts = rows.map((r, i) => (i === 0 || rows[i - 1].group !== r.group ? i : -1)).filter(i => i >= 0)
  const binW = 46
  const binEdges = HEAT_RAMP.map((_, i) => min + ((max - min) * i) / HEAT_RAMP.length)

  return (
    <div ref={ref} className="relative w-full">
      <svg width={width} height={height} role="img" aria-label={legendLabel}>
        <defs>
          <pattern id={hatchId} width={5} height={5} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1={0} y1={0} x2={0} y2={5} stroke="#FFFFFF" strokeWidth={2} strokeOpacity={0.85} />
          </pattern>
        </defs>
        {groupStarts.map(i => (
          <text key={`g${i}`} x={0} y={ys[i] + 16} fontSize={FONT.tick} fontWeight={600} fill={GREY.ink}>
            {rows[i].group}
          </text>
        ))}
        {rows.map((r, ri) => (
          <g key={r.name}>
            <text x={LABEL_WIDTH - 8} y={ys[ri] + 16} fontSize={FONT.tick} textAnchor="end" fill={GREY.ink}>{r.name}</text>
            {r.values.map((v, wi) => {
              const left = x(toMs(weeks[wi]) - CELL_DAYS * DAY_MS) + 0.5
              return (
                <rect
                  key={wi}
                  className="dv-cell"
                  style={{ animationDelay: `${wi * 12 + ri * 20}ms` }}
                  x={left}
                  y={ys[ri] + 1}
                  width={cellW}
                  height={ROW_HEIGHT - 2}
                  fill={heatGrey(v, min, max)}
                  stroke={hover && hover.r === ri && hover.w === wi ? GREY.ink : GREY.grid}
                  strokeWidth={hover && hover.r === ri && hover.w === wi ? 2 : 0.5}
                  onMouseEnter={() => setHover({ r: ri, w: wi })}
                  onMouseLeave={() => setHover(null)}
                />
              )
            })}
            {r.values.map((v, wi) => {
              if (!est[wi] || v === null) return null
              const left = x(toMs(weeks[wi]) - CELL_DAYS * DAY_MS) + 0.5
              return <rect key={`e${wi}`} x={left} y={ys[ri] + 1} width={cellW} height={ROW_HEIGHT - 2}
                fill={`url(#${hatchId})`} pointerEvents="none" />
            })}
          </g>
        ))}

        {/* date axis */}
        <line x1={LABEL_WIDTH} x2={LABEL_WIDTH + plotW} y1={gridBottom + 4} y2={gridBottom + 4} stroke={GREY.axis} />
        {months.map(ms => (
          <g key={ms}>
            <line x1={x(ms)} x2={x(ms)} y1={gridBottom + 4} y2={gridBottom + 9} stroke={GREY.axis} />
            <text x={x(ms)} y={gridBottom + 23} fontSize={FONT.tick} textAnchor="middle" fill={GREY.ink}>{fmtDateTick(ms)}</text>
          </g>
        ))}

        {/* legend */}
        <g transform={`translate(${LABEL_WIDTH}, ${gridBottom + AXIS_H + 6})`}>
          <text x={0} y={10} fontSize={FONT.tick} fill={GREY.secondaryText}>{legendLabel}</text>
          {HEAT_RAMP.map((c, i) => (
            <g key={c} transform={`translate(${i * binW}, 18)`}>
              <rect width={binW - 2} height={14} fill={c} stroke={GREY.grid} />
              <text x={0} y={30} fontSize={FONT.tick} fill={GREY.ink}>{Math.round(binEdges[i])}</text>
            </g>
          ))}
          <text x={HEAT_RAMP.length * binW + 6} y={30} fontSize={FONT.tick} fill={GREY.secondaryText}>
            green = cheaper, red = dearer, darker = bigger gap; striped = estimated week
          </text>
        </g>
      </svg>

      {hover && (
        <div
          className="absolute pointer-events-none bg-white rounded-lg border border-[#D5E0DA] shadow-lg px-3 py-2 text-[12px] text-black"
          style={{
            left: Math.min(width - 200, x(toMs(weeks[hover.w])) + 8),
            top: ys[hover.r] + ROW_HEIGHT + 4,
          }}
        >
          <div className="font-semibold">{rows[hover.r].name}</div>
          <div>{fmtDate(weeks[hover.w])}{est[hover.w] && <span className="text-[#9A6200]"> · estimated</span>}</div>
          <div>
            {rows[hover.r].values[hover.w] === null ? NOT_AVAILABLE : formatValue(rows[hover.r].values[hover.w]!)}
          </div>
        </div>
      )}
    </div>
  )
}
