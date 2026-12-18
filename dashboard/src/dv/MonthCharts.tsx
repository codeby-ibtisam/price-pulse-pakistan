import { useId, useState } from 'react'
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
 * Area chart over month ends: the filled area between the line and zero is
 * red (▲) above zero and green (▼) below it. Values in rupees or %.
 */
export function MonthArea({ months, values, valueName, yLabel, tick, short, full, height = 300 }: {
  months: MonthPoint[]
  values: number[]
  valueName: string
  yLabel: string
  tick: (v: number) => string
  short: (v: number) => string
  full: (v: number) => string
  height?: number
}) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)
  const uid = useId().replace(/:/g, '')
  const f: Frame = { width, height, left: 72, right: 16, top: 24, bottom: 42 }
  const all = [0, ...values]
  const pad = (Math.max(...all) - Math.min(...all)) * 0.14 || 1
  const lo = Math.min(...all) < 0 ? Math.min(...all) - pad : 0
  const hi = Math.max(...all) + pad
  const plotH = height - f.top - f.bottom
  const y = (v: number) => f.top + (1 - (v - lo) / (hi - lo || 1)) * plotH
  const band = (width - f.left - f.right) / months.length
  const cx = (i: number) => f.left + band * (i + 0.5)
  const line = values.map((v, i) => `${i ? 'L' : 'M'} ${cx(i)} ${y(v)}`).join(' ')
  const area = `${line} L ${cx(values.length - 1)} ${y(0)} L ${cx(0)} ${y(0)} Z`
  const labels = months.map((m, i) => ({ text: m.month, year: i === 0 || m.month === 'Jan' ? m.year : undefined }))
  const last = values.length - 1
  const keys = new Set([values.indexOf(Math.max(...values)), values.indexOf(Math.min(...values))].filter(i => Math.abs(i - last) > 1))
  keys.add(last)
  return (
    <div ref={ref} className="relative w-full">
      <svg width={width} height={height} role="img" aria-label={`${valueName}, end of each month`}>
        <defs>
          <clipPath id={`${uid}-up`}><rect x={0} y={0} width={width} height={y(0)} /></clipPath>
          <clipPath id={`${uid}-down`}><rect x={0} y={y(0)} width={width} height={height} /></clipPath>
        </defs>
        <Axes f={f} lo={lo} hi={hi} n={months.length} labels={labels} yLabel={yLabel} tick={tick} />
        <g className="dv-fade">
          <path d={area} fill={STATUS.bad.solid} fillOpacity={0.28} clipPath={`url(#${uid}-up)`} />
          <path d={area} fill={STATUS.good.solid} fillOpacity={0.28} clipPath={`url(#${uid}-down)`} />
          <path d={line} fill="none" stroke={GREY.ink} strokeWidth={2} strokeLinejoin="round" />
        </g>
        {values.map((v, i) => (
          <g key={i} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
            <rect x={cx(i) - band / 2} y={f.top} width={band} height={plotH} fill="transparent" />
            {hover === i && <line x1={cx(i)} x2={cx(i)} y1={f.top} y2={f.top + plotH} stroke={GREY.axis} strokeDasharray="3 3" />}
            <circle cx={cx(i)} cy={y(v)} r={hover === i ? 6 : 4} fill={v > 0 ? STATUS.bad.solid : v < 0 ? STATUS.good.solid : GREY.white} stroke={GREY.white} strokeWidth={1.5} />
            {keys.has(i) && (
              <text x={cx(i)} y={v >= 0 ? y(v) - 10 : y(v) + 18} fontSize={11} textAnchor="middle" fill={GREY.ink} fontWeight={700}>
                {v > 0 ? '▲' : v < 0 ? '▼' : ''}{short(v)}
              </text>
            )}
          </g>
        ))}
      </svg>
      {hover !== null && (
        <Tip x={cx(hover)} y={f.top} width={width}>
          <div className="font-semibold">End of {months[hover].label}</div>
          <div>{valueName}: {full(values[hover])}</div>
        </Tip>
      )}
    </div>
  )
}

export interface StackPart {
  name: string
  color: string
  /** SVG pattern drawn over the colour, so parts differ without colour too. */
  texture: 'none' | 'diagonal' | 'dots' | 'cross'
  values: number[]
}

/**
 * Stacked columns, one per month: each part's share of the change since the
 * start (rises stack up from zero, falls stack down); a dark tick and the
 * label on top give the total.
 */
export function MonthStack({ months, parts, height = 340 }: { months: MonthPoint[]; parts: StackPart[]; height?: number }) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)
  const uid = useId().replace(/:/g, '')
  const f: Frame = { width, height, left: 72, right: 12, top: 26, bottom: 42 }
  const n = months.length
  const totals = months.map((_, i) => parts.reduce((s, p) => s + p.values[i], 0))
  const ups = months.map((_, i) => parts.reduce((s, p) => s + Math.max(0, p.values[i]), 0))
  const downs = months.map((_, i) => parts.reduce((s, p) => s + Math.min(0, p.values[i]), 0))
  const pad = (Math.max(0, ...ups) - Math.min(0, ...downs)) * 0.12 || 1
  const lo = Math.min(0, ...downs) - (Math.min(0, ...downs) < 0 ? pad : 0)
  const hi = Math.max(0, ...ups) + pad
  const plotH = height - f.top - f.bottom
  const y = (v: number) => f.top + (1 - (v - lo) / (hi - lo || 1)) * plotH
  const band = (width - f.left - f.right) / n
  const barW = Math.min(44, band * 0.62)
  const labels = months.map((m, i) => ({ text: m.month, year: i === 0 || m.month === 'Jan' ? m.year : undefined }))
  const showAll = band >= 40
  return (
    <div ref={ref} className="relative w-full">
      <div className="flex flex-wrap gap-x-4 gap-y-1 mb-1 pl-2 text-[12px]" style={{ color: GREY.ink }}>
        {parts.map(p => (
          <span key={p.name} className="inline-flex items-center gap-1.5">
            <svg width={14} height={14} aria-hidden><rect width={14} height={14} rx={3} fill={p.color} /><rect width={14} height={14} rx={3} fill={`url(#${uid}-${p.texture})`} /></svg>
            {p.name}
          </span>
        ))}
        <span className="inline-flex items-center gap-1.5"><svg width={16} height={6} aria-hidden><rect width={16} height={3} y={1.5} fill={GREY.ink} /></svg>Total</span>
      </div>
      <svg width={width} height={height} role="img" aria-label="Change since the start by item group, end of each month">
        <defs>
          <pattern id={`${uid}-none`} width={6} height={6} patternUnits="userSpaceOnUse" />
          <pattern id={`${uid}-diagonal`} width={6} height={6} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1={0} y1={0} x2={0} y2={6} stroke={GREY.white} strokeWidth={1.6} strokeOpacity={0.75} />
          </pattern>
          <pattern id={`${uid}-dots`} width={5} height={5} patternUnits="userSpaceOnUse">
            <circle cx={2.5} cy={2.5} r={1.1} fill={GREY.white} fillOpacity={0.8} />
          </pattern>
          <pattern id={`${uid}-cross`} width={6} height={6} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <path d="M 3 0 V 6 M 0 3 H 6" stroke={GREY.white} strokeWidth={1.1} strokeOpacity={0.75} />
          </pattern>
        </defs>
        <Axes f={f} lo={lo} hi={hi} n={n} labels={labels} yLabel="Change since start (% points)" />
        {months.map((_, i) => {
          const cx = f.left + band * (i + 0.5)
          let up = 0
          let down = 0
          return (
            <g key={i} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} opacity={hover === null || hover === i ? 1 : 0.55}>
              <rect x={cx - band / 2} y={f.top} width={band} height={plotH} fill="transparent" />
              {parts.map(p => {
                const v = p.values[i]
                const from = v >= 0 ? up : down
                const to = from + v
                if (v >= 0) up = to
                else down = to
                const top = Math.min(y(from), y(to))
                const h = Math.abs(y(to) - y(from))
                if (h < 0.5) return null
                return (
                  <g key={p.name} className="dv-fade" style={{ animationDelay: `${i * 45}ms` }}>
                    <rect x={cx - barW / 2} y={top} width={barW} height={h} fill={p.color} stroke={GREY.white} strokeWidth={1} />
                    <rect x={cx - barW / 2} y={top} width={barW} height={h} fill={`url(#${uid}-${p.texture})`} />
                  </g>
                )
              })}
              <line x1={cx - barW / 2 - 4} x2={cx + barW / 2 + 4} y1={y(totals[i])} y2={y(totals[i])} stroke={GREY.ink} strokeWidth={3} />
              {(showAll || i === n - 1) && (
                <text x={cx} y={Math.min(y(ups[i]), y(totals[i])) - 7} fontSize={11} textAnchor="middle" fill={GREY.ink} fontWeight={700}>
                  {totals[i] > 0 ? '▲' : totals[i] < 0 ? '▼' : ''}{Math.abs(totals[i]).toFixed(1)}
                </text>
              )}
            </g>
          )
        })}
      </svg>
      {hover !== null && (
        <Tip x={f.left + band * (hover + 0.5)} y={f.top + 24} width={width}>
          <div className="font-semibold">End of {months[hover].label}: {signed(totals[hover])}</div>
          {parts.map(p => <div key={p.name}>{p.name}: {signed(p.values[hover])} pts</div>)}
        </Tip>
      )}
    </div>
  )
}
