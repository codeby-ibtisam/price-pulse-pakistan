import { useState } from 'react'
import { COLOR, FONT, GREY, NOT_AVAILABLE, STROKE } from './chartStyle'
import { niceStep } from './RankedBars'
import { useWidth } from './useWidth'

export interface DotRow {
  name: string
  /** null = not available (item not sold in this city). */
  value: number | null
  /** Optional text written next to the dot (e.g. price at the ends). */
  label?: string
  /** Extra tooltip lines. */
  details?: string[]
  /** Smaller group label shown above this row (e.g. province). */
}

interface DotPlotProps {
  rows: DotRow[]
  xLabel: string
  formatValue: (v: number) => string
  /** Reference value drawn as a dashed vertical line (e.g. national = 100). */
  reference?: { value: number; label: string }
  rowHeight?: number
  labelWidth?: number
}

const ROW_HEIGHT = 26
const LABEL_WIDTH = 120
const MARGIN = { top: 26, right: 110, bottom: 44 }
const DOT_R = 5.5
const TARGET_TICKS = 6

/**
 * Cleveland dot plot: one row per category, a black dot at its value, a light
 * grey guide line, an optional dashed reference line. Rows without a value
 * say "not available" instead of being drawn at zero.
 */
export default function DotPlot({
  rows, xLabel, formatValue, reference, rowHeight = ROW_HEIGHT, labelWidth = LABEL_WIDTH,
}: DotPlotProps) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)

  const vals = rows.flatMap(r => (r.value === null ? [] : [r.value]))
  if (reference) vals.push(reference.value)
  const rawLo = Math.min(...vals)
  const rawHi = Math.max(...vals)
  const step = niceStep((rawHi - rawLo) / TARGET_TICKS || 1)
  const lo = Math.floor(rawLo / step) * step
  const hi = Math.ceil(rawHi / step) * step
  const ticks: number[] = []
  for (let t = lo; t <= hi + step / 2; t += step) ticks.push(Math.round(t * 1000) / 1000)

  const plotW = Math.max(200, width - labelWidth - MARGIN.right)
  const height = MARGIN.top + rows.length * rowHeight + MARGIN.bottom
  const x = (v: number) => labelWidth + ((v - lo) / (hi - lo || 1)) * plotW
  const y = (i: number) => MARGIN.top + i * rowHeight + rowHeight / 2
  const axisY = MARGIN.top + rows.length * rowHeight

  return (
    <div ref={ref} className="relative w-full">
      <svg width={width} height={height} role="img" aria-label={xLabel}>
        {/* gridlines and ticks */}
        {ticks.map(t => (
          <g key={t}>
            <line x1={x(t)} x2={x(t)} y1={MARGIN.top} y2={axisY} stroke={GREY.grid} strokeWidth={STROKE.grid} />
            <line x1={x(t)} x2={x(t)} y1={axisY} y2={axisY + 5} stroke={GREY.axis} />
            <text x={x(t)} y={axisY + 18} fontSize={FONT.tick} textAnchor="middle" fill={GREY.ink}>{t}</text>
          </g>
        ))}
        <line x1={labelWidth} x2={labelWidth + plotW} y1={axisY} y2={axisY} stroke={GREY.axis} />
        <text x={labelWidth + plotW / 2} y={axisY + 38} fontSize={FONT.axisLabel} textAnchor="middle" fill={GREY.secondaryText}>
          {xLabel}
        </text>

        {reference && (
          <g>
            <line
              x1={x(reference.value)} x2={x(reference.value)} y1={MARGIN.top - 6} y2={axisY}
              stroke={GREY.ink} strokeDasharray="6 3" strokeWidth={STROKE.thinLine}
            />
            <text x={x(reference.value)} y={MARGIN.top - 10} fontSize={FONT.label} textAnchor="middle" fill={GREY.ink}>
              {reference.label}
            </text>
          </g>
        )}

        {rows.map((r, i) => (
          <g
            key={r.name}
            onMouseEnter={() => setHover(i)}
            onMouseLeave={() => setHover(null)}
            style={{ cursor: 'default' }}
          >
            <rect x={0} y={y(i) - rowHeight / 2} width={width} height={rowHeight} fill={hover === i ? 'rgba(0,0,0,0.05)' : 'transparent'} />
            <text x={labelWidth - 10} y={y(i) + 4} fontSize={FONT.tick} textAnchor="end" fill={GREY.ink}>{r.name}</text>
            {r.value === null ? (
              <text x={labelWidth + 6} y={y(i) + 4} fontSize={FONT.tick} fill={GREY.secondaryText} fontStyle="italic">
                {NOT_AVAILABLE} (not sold here)
              </text>
            ) : (
              <>
                <line
                  className="dv-grow-x" style={{ animationDelay: `${Math.min(i, 20) * 30}ms` }}
                  x1={labelWidth} x2={x(r.value)} y1={y(i)} y2={y(i)}
                  stroke={GREY.context} strokeWidth={STROKE.grid * 2}
                />
                <circle
                  className="dv-pop" style={{ animationDelay: `${200 + Math.min(i, 20) * 30}ms` }}
                  cx={x(r.value)} cy={y(i)} r={DOT_R}
                  fill={!reference ? COLOR.primary : r.value > reference.value ? COLOR.rise : COLOR.fall}
                  stroke={GREY.white} strokeWidth={1}
                />
                {r.label && (
                  <text className="dv-fade-late" x={x(r.value) + 10} y={y(i) + 4} fontSize={FONT.label} fill={GREY.ink} fontWeight={600}>
                    {r.label}
                  </text>
                )}
              </>
            )}
          </g>
        ))}
      </svg>

      {reference && (
        <p className="flex flex-wrap items-center gap-4 text-[12px] text-[#444444] mt-1" style={{ paddingLeft: labelWidth }}>
          <span className="flex items-center gap-1">
            <span className="inline-block w-3 h-3 rounded-full" style={{ background: COLOR.rise }} /> right of the dashed line: dearer
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block w-3 h-3 rounded-full" style={{ background: COLOR.fall }} /> left of it: cheaper
          </span>
        </p>
      )}

      {hover !== null && (
        <div
          className="absolute pointer-events-none bg-white rounded-lg border border-[#D5E0DA] shadow-lg px-3 py-2 text-[12px] text-black"
          style={{ left: Math.min(width - 230, labelWidth + 16), top: y(hover) + 14 }}
        >
          <div className="font-semibold">{rows[hover].name}</div>
          <div>{rows[hover].value === null ? NOT_AVAILABLE : formatValue(rows[hover].value!)}</div>
          {rows[hover].details?.map(d => <div key={d} className="text-[#444444]">{d}</div>)}
        </div>
      )}
    </div>
  )
}
