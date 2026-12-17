import { useState } from 'react'
import { COLOR, FONT, GREY, STATUS } from './chartStyle'
import { useWidth } from './useWidth'

export interface RangeStats {
  min: number
  q1: number
  median: number
  mean: number
  q3: number
  max: number
}

const HEIGHT = 206
const MARGIN = { left: 16, right: 16 }
const BOX_TOP = 74
const BOX_H = 34
/** Log-scale ticks, Rs. */
const TICKS = [1, 10, 100, 1000, 10000]

const rs = (v: number) => `Rs ${Math.round(v).toLocaleString('en-PK')}`

/**
 * Horizontal box plot on a log scale: whiskers from the cheapest to the dearest
 * price, a box for the middle half, a thick median line and a ◆ for the mean.
 * Every part carries its own label, so it reads without colour.
 */
export default function RangeBox({ stats }: { stats: RangeStats }) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const [hover, setHover] = useState(false)
  const lo = Math.log10(TICKS[0])
  const hi = Math.log10(TICKS[TICKS.length - 1])
  const plotW = Math.max(1, width - MARGIN.left - MARGIN.right)
  const x = (v: number) => MARGIN.left + ((Math.log10(Math.max(v, TICKS[0])) - lo) / (hi - lo)) * plotW
  const mid = BOX_TOP + BOX_H / 2
  const label = (v: number, name: string, y: number, anchor: 'start' | 'middle' | 'end') => (
    <text x={x(v)} y={y} fontSize={11} textAnchor={anchor} fill={GREY.ink}>
      <tspan fill={GREY.secondaryText}>{name} </tspan>
      <tspan fontWeight={700}>{rs(v)}</tspan>
    </text>
  )
  return (
    <div ref={ref} className="relative w-full" onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}>
      <svg width={width} height={HEIGHT} role="img" aria-label="Box plot of national average prices">
        {TICKS.map(t => (
          <g key={t}>
            <line x1={x(t)} x2={x(t)} y1={30} y2={BOX_TOP + BOX_H + 30} stroke={GREY.grid} strokeWidth={0.6} />
            <text x={x(t)} y={HEIGHT - 26} fontSize={FONT.tick} textAnchor={t === TICKS[0] ? 'start' : t === TICKS[TICKS.length - 1] ? 'end' : 'middle'} fill={GREY.secondaryText}>
              {t >= 1000 ? `${t / 1000}k` : t}
            </text>
          </g>
        ))}
        <text x={MARGIN.left + plotW / 2} y={HEIGHT - 6} fontSize={FONT.axisLabel} textAnchor="middle" fill={GREY.secondaryText}>
          Price (Rs, log scale; k = thousand)
        </text>
        {/* whiskers */}
        <line x1={x(stats.min)} x2={x(stats.max)} y1={mid} y2={mid} stroke={GREY.ink} strokeWidth={1.5} />
        {[stats.min, stats.max].map(v => (
          <line key={v} x1={x(v)} x2={x(v)} y1={mid - 9} y2={mid + 9} stroke={GREY.ink} strokeWidth={1.5} />
        ))}
        {/* middle half */}
        <rect className="dv-fade" x={x(stats.q1)} y={BOX_TOP} width={Math.max(1, x(stats.q3) - x(stats.q1))} height={BOX_H} rx={4}
          fill={COLOR.primaryFill} fillOpacity={hover ? 0.4 : 0.28} stroke={COLOR.primary} strokeWidth={1.5} />
        <line x1={x(stats.median)} x2={x(stats.median)} y1={BOX_TOP} y2={BOX_TOP + BOX_H} stroke={GREY.ink} strokeWidth={3} />
        {/* mean */}
        <path d={`M ${x(stats.mean)} ${mid - 7} l 7 7 l -7 7 l -7 -7 z`} fill={STATUS.warn.solid} stroke={GREY.ink} strokeWidth={1} />
        <line x1={x(stats.mean)} x2={x(stats.mean)} y1={BOX_TOP - 4} y2={30} stroke={GREY.secondaryText} strokeDasharray="2 2" />
        {label(stats.mean, '◆ Mean', 24, 'middle')}
        {label(stats.min, 'Min', BOX_TOP - 10, 'start')}
        {label(stats.median, 'Median', BOX_TOP - 10, 'end')}
        {label(stats.max, 'Max', BOX_TOP + BOX_H + 34, 'end')}
        {label(stats.q1, 'Q1', BOX_TOP + BOX_H + 16, 'end')}
        {label(stats.q3, 'Q3', BOX_TOP + BOX_H + 16, 'start')}
      </svg>
    </div>
  )
}
