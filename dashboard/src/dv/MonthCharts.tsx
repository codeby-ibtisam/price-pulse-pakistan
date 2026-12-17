import { useState } from 'react'
import { FONT, GREY, STATUS, niceTicks, toMs } from './chartStyle'
import { useWidth } from './useWidth'

/** Narrower columns than this (px) get value labels only on the key months. */
const MIN_LABEL_BAND = 40

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export interface MonthPoint {
  /** "Nov" */
  month: string
  year: number
  /** "Nov 2025" */
  label: string
  /** Index of the last real PBS release in the month (no estimated weeks). */
  idx: number
  /** Date of that release. */
  week: string
}

/** The last real release of every calendar month, in order. */
export function monthEnds(weeks: string[], values: (number | null)[]): MonthPoint[] {
  const out: MonthPoint[] = []
  weeks.forEach((w, i) => {
    if (values[i] === null) return
    const d = new Date(toMs(w))
    const m = d.getUTCMonth()
    const y = d.getUTCFullYear()
    const last = out[out.length - 1]
    const p = { month: MONTHS[m], year: y, label: `${MONTHS[m]} ${y}`, idx: i, week: w }
    if (last && last.month === p.month && last.year === y) out[out.length - 1] = p
    else out.push(p)
  })
  return out
}

const signed = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(1)}%`
const pctTick = (t: number) => signed(t).replace('−0.0%', '0%').replace('0.0%', '0%')
const tone = (v: number) => (v > 0 ? STATUS.bad.solid : STATUS.good.solid)

interface Frame { width: number; height: number; left: number; right: number; top: number; bottom: number }

/** Shared y scale, gridlines and month axis for the two month charts. */
function Axes({ f, lo, hi, n, labels, yLabel, tick = pctTick }: {
  f: Frame; lo: number; hi: number; n: number; labels: { text: string; year?: number }[]; yLabel: string; tick?: (v: number) => string
}) {
  const plotH = f.height - f.top - f.bottom
  const y = (v: number) => f.top + (1 - (v - lo) / (hi - lo || 1)) * plotH
  const band = (f.width - f.left - f.right) / n
  return (
    <>
      {niceTicks(lo, hi, 5).map(t => (
        <g key={t}>
          <line x1={f.left} x2={f.width - f.right} y1={y(t)} y2={y(t)} stroke={t === 0 ? GREY.ink : GREY.grid} strokeWidth={t === 0 ? 1.2 : 0.6} />
          <text x={f.left - 8} y={y(t) + 4} fontSize={FONT.tick} textAnchor="end" fill={GREY.secondaryText}>{tick(t)}</text>
        </g>
      ))}
      <text transform={`translate(14, ${f.top + plotH / 2}) rotate(-90)`} fontSize={FONT.axisLabel} textAnchor="middle" fill={GREY.secondaryText}>{yLabel}</text>
      {labels.map((l, i) => (
        <g key={i}>
          <text x={f.left + band * (i + 0.5)} y={f.height - f.bottom + 18} fontSize={FONT.tick} textAnchor="middle" fill={GREY.ink} fontWeight={l.year ? 600 : 400}>{l.text}</text>
          {l.year && <text x={f.left + band * (i + 0.5)} y={f.height - f.bottom + 32} fontSize={FONT.tick} textAnchor="middle" fill={GREY.secondaryText}>{l.year}</text>}
        </g>
      ))}
    </>
  )
}

function Tip({ x, y, children, width }: { x: number; y: number; width: number; children: React.ReactNode }) {
  return (
    <div className="absolute pointer-events-none rounded-lg px-3 py-2 text-[12px] shadow-lg whitespace-nowrap z-10"
      style={{ left: x > width / 2 ? x - 12 : x + 12, top: y, transform: x > width / 2 ? 'translateX(-100%)' : undefined, background: GREY.white, border: `1px solid ${GREY.border}`, color: GREY.ink }}>
      {children}
    </div>
  )
}

/**
 * Columns, one per month: how far above (red, ▲) or below (green, ▼) the
 * starting date prices were at the end of that month. An optional second
 * value per month (e.g. Pakistan when a city is shown) is drawn as a dark tick.
 */
export function MonthColumns({
  months, values, marker, markerName, valueName, height = 300,
  yLabel = 'Change since start (%)', tick = pctTick, short = (v: number) => Math.abs(v).toFixed(1), full = signed,
}: {
  months: MonthPoint[]
  values: number[]
  marker?: number[]
  markerName?: string
  valueName: string
  height?: number
  yLabel?: string
  /** Y-axis tick text. */
  tick?: (v: number) => string
  /** Short text on top of each column, after ▲/▼ (no sign). */
  short?: (v: number) => string
  /** Full signed value in the tooltip. */
  full?: (v: number) => string
}) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)
  const f: Frame = { width, height, left: 72, right: 12, top: 22, bottom: 42 }
  const all = [0, ...values, ...(marker ?? [])]
  const pad = (Math.max(...all) - Math.min(...all)) * 0.12 || 1
  const lo = Math.min(...all) < 0 ? Math.min(...all) - pad : 0
  const hi = Math.max(...all) + pad
  const plotH = height - f.top - f.bottom
  const y = (v: number) => f.top + (1 - (v - lo) / (hi - lo || 1)) * plotH
  const band = (width - f.left - f.right) / months.length
  const barW = Math.min(46, band * 0.62)
  const labels = months.map((m, i) => ({ text: m.month, year: i === 0 || m.month === 'Jan' ? m.year : undefined }))
  // Narrow columns: label only the highest, the lowest and the latest (the rest are in the tooltip and table).
  const labelAll = band >= MIN_LABEL_BAND
  const lastCol = values.length - 1
  // the latest month always keeps its label; a neighbour of it would collide, so it gives way
  const keyCols = new Set([values.indexOf(Math.max(...values)), values.indexOf(Math.min(...values))].filter(i => Math.abs(i - lastCol) !== 1))
  keyCols.add(lastCol)
  return (
    <div ref={ref} className="relative w-full">
      <svg width={width} height={height} role="img" aria-label={`${valueName}, end of each month`}>
        <Axes f={f} lo={lo} hi={hi} n={months.length} labels={labels} yLabel={yLabel} tick={tick} />
        {values.map((v, i) => {
          const cx = f.left + band * (i + 0.5)
          const top = Math.min(y(v), y(0))
          const h = Math.max(1, Math.abs(y(v) - y(0)))
          return (
            <g key={i} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
              <rect x={cx - band / 2} y={f.top} width={band} height={plotH} fill="transparent" />
              <rect className="dv-grow" style={{ animationDelay: `${i * 45}ms`, transformOrigin: `${cx}px ${y(0)}px` }}
                x={cx - barW / 2} y={top} width={barW} height={h} rx={4} fill={tone(v)} opacity={hover === null || hover === i ? 1 : 0.55} />
              {(labelAll || keyCols.has(i)) && (
                <text x={cx} y={v >= 0 ? top - 6 : top + h + 14} fontSize={11} textAnchor="middle" fill={GREY.ink} fontWeight={600}>
                  {v > 0 ? '▲' : v < 0 ? '▼' : ''}{short(v)}
                </text>
              )}
              {marker && <line x1={cx - barW / 2 - 4} x2={cx + barW / 2 + 4} y1={y(marker[i])} y2={y(marker[i])} stroke={GREY.ink} strokeWidth={2.5} />}
            </g>
          )
        })}
      </svg>
      {hover !== null && (
        <Tip x={f.left + band * (hover + 0.5)} y={f.top} width={width}>
          <div className="font-semibold">End of {months[hover].label}</div>
          <div>{valueName}: {full(values[hover])}</div>
          {marker && <div>{markerName}: {full(marker[hover])}</div>}
        </Tip>
      )}
    </div>
  )
}

/**
 * Waterfall: each month's step up (red) or down (green) in the price level,
 * floating from where the previous month ended, then the total so far.
 */
export function MonthWaterfall({ months, levels, totalLabel, height = 340 }: {
  months: MonthPoint[]
  /** Change since the start at the end of each month, %. */
  levels: number[]
  totalLabel: string
  height?: number
}) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)
  const steps = levels.map((v, i) => ({ from: i === 0 ? 0 : levels[i - 1], to: v }))
  const total = levels[levels.length - 1] ?? 0
  const n = steps.length + 1
  const f: Frame = { width, height, left: 72, right: 12, top: 24, bottom: 42 }
  const all = [0, ...levels]
  const pad = (Math.max(...all) - Math.min(...all)) * 0.12 || 1
  const lo = Math.min(...all) < 0 ? Math.min(...all) - pad : 0
  const hi = Math.max(...all) + pad
  const plotH = height - f.top - f.bottom
  const y = (v: number) => f.top + (1 - (v - lo) / (hi - lo || 1)) * plotH
  const band = (width - f.left - f.right) / n
  const barW = Math.min(44, band * 0.66)
  const labels = [
    ...months.map((m, i) => ({ text: m.month, year: i === 0 || m.month === 'Jan' ? m.year : undefined })),
    { text: 'Now' },
  ]
  return (
    <div ref={ref} className="relative w-full">
      <svg width={width} height={height} role="img" aria-label="Monthly steps in the price level and the total">
        <Axes f={f} lo={lo} hi={hi} n={n} labels={labels} yLabel="Change since start (%)" />
        {steps.map((s, i) => {
          const cx = f.left + band * (i + 0.5)
          const d = s.to - s.from
          const top = Math.min(y(s.to), y(s.from))
          const h = Math.max(1.5, Math.abs(y(s.to) - y(s.from)))
          return (
            <g key={i} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
              <rect x={cx - band / 2} y={f.top} width={band} height={plotH} fill="transparent" />
              {i < steps.length && (
                <line x1={cx + barW / 2} x2={cx + band - barW / 2} y1={y(s.to)} y2={y(s.to)} stroke={GREY.axis} strokeDasharray="3 3" />
              )}
              <rect className="dv-fade" style={{ animationDelay: `${i * 60}ms` }}
                x={cx - barW / 2} y={top} width={barW} height={h} rx={3} fill={tone(d)} opacity={hover === null || hover === i ? 1 : 0.55} />
              <text x={cx} y={d >= 0 ? top - 6 : top + h + 14} fontSize={11} textAnchor="middle" fill={GREY.ink} fontWeight={600}>
                {d > 0 ? '▲' : d < 0 ? '▼' : ''}{Math.abs(d).toFixed(1)}
              </text>
            </g>
          )
        })}
        {(() => {
          const cx = f.left + band * (n - 0.5)
          const top = Math.min(y(total), y(0))
          const h = Math.max(1.5, Math.abs(y(total) - y(0)))
          return (
            <g onMouseEnter={() => setHover(steps.length)} onMouseLeave={() => setHover(null)}>
              <rect className="dv-fade" style={{ animationDelay: `${steps.length * 60}ms` }}
                x={cx - barW / 2} y={top} width={barW} height={h} rx={3} fill={GREY.ink} />
              <text x={cx} y={total >= 0 ? top - 6 : top + h + 14} fontSize={12} textAnchor="middle" fill={GREY.ink} fontWeight={700}>{signed(total)}</text>
            </g>
          )
        })()}
      </svg>
      {hover !== null && (
        <Tip x={f.left + band * (hover + 0.5)} y={f.top} width={width}>
          {hover < steps.length ? (
            <>
              <div className="font-semibold">{months[hover].label}</div>
              <div>Change in the month: {signed(steps[hover].to - steps[hover].from)} points</div>
              <div>Level at month end: {signed(steps[hover].to)}</div>
            </>
          ) : (
            <><div className="font-semibold">{totalLabel}</div><div>{signed(total)} since the start</div></>
          )}
        </Tip>
      )}
    </div>
  )
}
