/**
 * Chart forms used once each on the Analysis pages, so no two charts in the
 * dashboard share a form. All are plain SVG, sized to their box, coloured from
 * the theme (chartStyle) and readable without colour (labels, marks, texture).
 */
import { ReactNode, useState } from 'react'
import { COLOR, FONT, GREY, STATUS, niceTicks } from './chartStyle'
import { useWidth } from './useWidth'

function Tip({ x, y, width, children }: { x: number; y: number; width: number; children: ReactNode }) {
  const right = x > width / 2
  return (
    <div className="absolute pointer-events-none rounded-lg px-3 py-2 text-[12px] shadow-lg whitespace-nowrap z-10"
      style={{ left: right ? x - 10 : x + 10, top: y, transform: right ? 'translateX(-100%)' : undefined, background: GREY.white, border: `1px solid ${GREY.border}`, color: GREY.ink }}>
      {children}
    </div>
  )
}

function YAxis({ ticks, y, left, right, fmt, label, top, plotH }: {
  ticks: number[]; y: (v: number) => number; left: number; right: number; fmt: (v: number) => string; label: string; top: number; plotH: number
}) {
  return (
    <>
      {ticks.map(t => (
        <g key={t}>
          <line x1={left} x2={right} y1={y(t)} y2={y(t)} stroke={GREY.grid} strokeWidth={0.6} />
          <text x={left - 8} y={y(t) + 4} fontSize={FONT.tick} textAnchor="end" fill={GREY.secondaryText}>{fmt(t)}</text>
        </g>
      ))}
      <text transform={`translate(14, ${top + plotH / 2}) rotate(-90)`} fontSize={FONT.axisLabel} textAnchor="middle" fill={GREY.secondaryText}>{label}</text>
    </>
  )
}

// ------------------------------------------------------------------ step chart
/** Stepped line: a weekly price holds until the next release, so each week is a flat step. */
export function StepChart({ points, yLabel, fmt, height = 300 }: {
  points: { label: string; value: number }[]; yLabel: string; fmt: (v: number) => string; height?: number
}) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)
  const f = { left: 78, right: 16, top: 20, bottom: 40 }
  const vals = points.map(p => p.value)
  const ticks = niceTicks(Math.min(...vals), Math.max(...vals), 5)
  const lo = Math.min(ticks[0], ...vals)
  const hi = Math.max(ticks[ticks.length - 1], ...vals)
  const plotH = height - f.top - f.bottom
  const y = (v: number) => f.top + (1 - (v - lo) / (hi - lo || 1)) * plotH
  const band = (width - f.left - f.right) / Math.max(1, points.length)
  const x0 = (i: number) => f.left + band * i
  const d = points.map((p, i) => `${i ? `L ${x0(i)} ${y(points[i - 1].value)} L` : 'M'} ${x0(i)} ${y(p.value)} L ${x0(i + 1)} ${y(p.value)}`).join(' ')
  return (
    <div ref={ref} className="relative w-full">
      <svg width={width} height={height} role="img" aria-label={yLabel}>
        <YAxis ticks={ticks} y={y} left={f.left} right={width - f.right} fmt={fmt} label={yLabel} top={f.top} plotH={plotH} />
        <path className="dv-fade" d={d} fill="none" stroke={COLOR.primary} strokeWidth={2.5} strokeLinejoin="round" />
        {points.map((p, i) => (
          <g key={p.label} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
            <rect x={x0(i)} y={f.top} width={band} height={plotH} fill={hover === i ? GREY.grid : 'transparent'} fillOpacity={0.5} />
            <circle cx={x0(i)} cy={y(p.value)} r={4} fill={COLOR.primary} />
            <text x={x0(i) + band / 2} y={height - f.bottom + 18} fontSize={FONT.tick} textAnchor="middle" fill={GREY.secondaryText}>{p.label}</text>
            {(i === 0 || i === points.length - 1) && (
              <text x={x0(i) + band / 2} y={y(p.value) - 8} fontSize={11} textAnchor="middle" fill={GREY.ink} fontWeight={700}>{fmt(p.value)}</text>
            )}
          </g>
        ))}
        <text x={f.left + (width - f.left - f.right) / 2} y={height - 4} fontSize={FONT.axisLabel} textAnchor="middle" fill={GREY.secondaryText}>Test week (each step = one week's price)</text>
      </svg>
      {hover !== null && <Tip x={x0(hover) + band / 2} y={f.top} width={width}><b>{points[hover].label}</b>: {fmt(points[hover].value)}</Tip>}
    </div>
  )
}

// ------------------------------------------------------------------ histogram
/** Histogram: touching columns, one per bin, height = how many values fall in it. */
export function Histogram({ bins, xLabel, height = 280 }: {
  bins: { label: string; count: number; highlight?: boolean }[]; xLabel: string; height?: number
}) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)
  // Narrow bars: labels go on two staggered rows so they never touch
  const stagger = (width - 54) / Math.max(1, bins.length) < 64
  const f = { left: 46, right: 8, top: 22, bottom: stagger ? 60 : 46 }
  const hi = Math.max(1, ...bins.map(b => b.count))
  const ticks = niceTicks(0, hi, 4)
  const top = Math.max(hi, ticks[ticks.length - 1])
  const plotH = height - f.top - f.bottom
  const y = (v: number) => f.top + (1 - v / top) * plotH
  const band = (width - f.left - f.right) / bins.length
  return (
    <div ref={ref} className="relative w-full">
      <svg width={width} height={height} role="img" aria-label={xLabel}>
        <YAxis ticks={ticks} y={y} left={f.left} right={width - f.right} fmt={v => String(v)} label="Count" top={f.top} plotH={plotH} />
        {bins.map((b, i) => (
          <g key={b.label} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
            <rect className="dv-grow" style={{ animationDelay: `${i * 50}ms`, transformOrigin: `0 ${y(0)}px` }}
              x={f.left + band * i} y={y(b.count)} width={band} height={y(0) - y(b.count)}
              fill={b.highlight ? COLOR.primary : COLOR.primaryFill} fillOpacity={b.highlight ? 1 : 0.45} stroke={GREY.white} strokeWidth={1.5} />
            <text x={f.left + band * (i + 0.5)} y={y(b.count) - 5} fontSize={11} textAnchor="middle" fill={GREY.ink} fontWeight={600}>{b.count}</text>
            <text x={f.left + band * (i + 0.5)} y={height - f.bottom + 15 + (stagger && i % 2 ? 13 : 0)} fontSize={10.5} textAnchor="middle" fill={GREY.secondaryText}>{b.label}</text>
          </g>
        ))}
        <line x1={f.left} x2={width - f.right} y1={y(0)} y2={y(0)} stroke={GREY.ink} />
        <text x={f.left + (width - f.left - f.right) / 2} y={height - 8} fontSize={FONT.axisLabel} textAnchor="middle" fill={GREY.secondaryText}>{xLabel}</text>
      </svg>
      {hover !== null && <Tip x={f.left + band * (hover + 0.5)} y={f.top} width={width}><b>{bins[hover].label}</b>: {bins[hover].count}</Tip>}
    </div>
  )
}

// ------------------------------------------------------------------ lollipop
/** Diverging lollipop: a thin stem from 0 and a dot at the value; ▲ dearer (red) / ▼ cheaper (green). */
export function Lollipop({ rows, xLabel, selected, onPick }: {
  rows: { name: string; value: number; detail?: string }[]; xLabel: string; selected?: string; onPick?: (name: string) => void
}) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const rowH = 22
  const f = { left: 92, right: 56, top: 6, bottom: 38 }
  const sorted = [...rows].sort((a, b) => b.value - a.value)
  const lim = Math.max(1, ...rows.map(r => Math.abs(r.value)))
  // Extra room past the largest value so its ▲/▼ label never runs into the city names
  const dom = lim * 1.3
  const height = f.top + sorted.length * rowH + f.bottom
  const plotW = Math.max(1, width - f.left - f.right)
  const x = (v: number) => f.left + ((v + dom) / (2 * dom)) * plotW
  return (
    <div ref={ref} className="relative w-full">
      <svg width={width} height={height} role="img" aria-label={xLabel}>
        <line x1={x(0)} x2={x(0)} y1={f.top} y2={height - f.bottom} stroke={GREY.ink} />
        {sorted.map((r, i) => {
          const cy = f.top + i * rowH + rowH / 2
          const up = r.value >= 0
          const color = up ? STATUS.bad.solid : STATUS.good.solid
          const isSel = selected === r.name
          return (
            <g key={r.name} onClick={() => onPick?.(r.name)} style={{ cursor: onPick ? 'pointer' : undefined }}>
              <title>{`${r.name}: ${up ? '+' : '−'}${Math.abs(r.value).toFixed(1)}%${r.detail ? ` · ${r.detail}` : ''}`}</title>
              <rect x={0} y={cy - rowH / 2} width={width} height={rowH} fill={isSel ? GREY.grid : 'transparent'} />
              <text x={f.left - 8} y={cy + 4} fontSize={12} textAnchor="end" fill={GREY.ink} fontWeight={isSel ? 700 : 400}>{r.name}</text>
              <line className="dv-fade" x1={x(0)} x2={x(r.value)} y1={cy} y2={cy} stroke={color} strokeWidth={2} />
              <circle className="dv-fade" style={{ animationDelay: `${i * 30}ms` }} cx={x(r.value)} cy={cy} r={5.5} fill={color} stroke={GREY.white} strokeWidth={1.5} />
              <text x={up ? x(r.value) + 10 : x(r.value) - 10} y={cy + 4} fontSize={11} textAnchor={up ? 'start' : 'end'} fill={GREY.ink} fontWeight={600}>
                {up ? '▲' : '▼'}{Math.abs(r.value).toFixed(1)}%
              </text>
            </g>
          )
        })}
        {[-lim, 0, lim].map(t => (
          <text key={t} x={x(t)} y={height - f.bottom + 16} fontSize={FONT.tick} textAnchor="middle" fill={GREY.secondaryText}>
            {t === 0 ? '0%' : `${t > 0 ? '+' : '−'}${Math.abs(t).toFixed(0)}%`}
          </text>
        ))}
        <text x={f.left + plotW / 2} y={height - 6} fontSize={FONT.axisLabel} textAnchor="middle" fill={GREY.secondaryText}>{xLabel}</text>
      </svg>
    </div>
  )
}

// ------------------------------------------------------------------ correlogram
/** Correlogram: one stem per lag from 0; the shaded band is the 95% "no correlation" zone. */
export function Stems({ values, ci, height = 230 }: { values: number[]; ci: number; height?: number }) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const f = { left: 46, right: 10, top: 12, bottom: 40 }
  const lo = Math.min(-ci, ...values, 0) - 0.1
  const hi = Math.max(ci, ...values) + 0.1
  const plotH = height - f.top - f.bottom
  const y = (v: number) => f.top + (1 - (v - lo) / (hi - lo)) * plotH
  const band = (width - f.left - f.right) / values.length
  const ticks = niceTicks(lo, hi, 5)
  return (
    <div ref={ref} className="relative w-full">
      <svg width={width} height={height} role="img" aria-label="Correlogram">
        <YAxis ticks={ticks} y={y} left={f.left} right={width - f.right} fmt={v => v.toFixed(1)} label="Correlation" top={f.top} plotH={plotH} />
        <rect x={f.left} y={y(ci)} width={width - f.left - f.right} height={y(-ci) - y(ci)} fill={COLOR.primaryFill} fillOpacity={0.14} />
        <line x1={f.left} x2={width - f.right} y1={y(ci)} y2={y(ci)} stroke={COLOR.primary} strokeDasharray="4 3" />
        <line x1={f.left} x2={width - f.right} y1={y(-ci)} y2={y(-ci)} stroke={COLOR.primary} strokeDasharray="4 3" />
        <line x1={f.left} x2={width - f.right} y1={y(0)} y2={y(0)} stroke={GREY.ink} />
        {values.map((v, i) => {
          const cx = f.left + band * (i + 0.5)
          const sig = Math.abs(v) > ci
          return (
            <g key={i}>
              <title>{`Lag ${i + 1}: ${v.toFixed(3)}${sig ? ' (significant)' : ''}`}</title>
              <line x1={cx} x2={cx} y1={y(0)} y2={y(v)} stroke={sig ? GREY.ink : GREY.context} strokeWidth={2} />
              <circle className="dv-fade" style={{ animationDelay: `${i * 30}ms` }} cx={cx} cy={y(v)} r={4.5}
                fill={sig ? GREY.ink : GREY.white} stroke={sig ? GREY.ink : GREY.context} strokeWidth={1.5} />
              {(values.length <= 12 || i % 2 === 0) && <text x={cx} y={height - f.bottom + 16} fontSize={11} textAnchor="middle" fill={GREY.secondaryText}>{i + 1}</text>}
            </g>
          )
        })}
        <text x={f.left + (width - f.left - f.right) / 2} y={height - 6} fontSize={FONT.axisLabel} textAnchor="middle" fill={GREY.secondaryText}>Lag (weeks back)</text>
      </svg>
    </div>
  )
}

// ------------------------------------------------------------------ unit chart
/** Unit chart: every flagged week is one square, in a row per item, so the total can be counted. */
export function UnitRows({ rows }: { rows: { name: string; count: number; note: string }[] }) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const labelW = 130
  const cell = 18
  const gap = 4
  const rowH = 30
  const height = rows.length * rowH + 8
  return (
    <div ref={ref} className="relative w-full">
      <svg width={width} height={height} role="img" aria-label="One square per flagged item-week">
        {rows.map((r, ri) => {
          const cy = 4 + ri * rowH + rowH / 2
          return (
            <g key={r.name}>
              <text x={labelW - 10} y={cy + 4} fontSize={12} textAnchor="end" fill={GREY.ink} fontWeight={600}>{r.name}</text>
              {Array.from({ length: r.count }, (_, i) => (
                <rect key={i} className="dv-fade" style={{ animationDelay: `${ri * 80 + i * 25}ms` }}
                  x={labelW + i * (cell + gap)} y={cy - cell / 2} width={cell} height={cell} rx={4}
                  fill={COLOR.primaryFill} fillOpacity={0.85} stroke={COLOR.primary} />
              ))}
              <text x={labelW + r.count * (cell + gap) + 6} y={cy + 4} fontSize={12} fill={GREY.ink}>
                <tspan fontWeight={700}>{r.count}</tspan><tspan fill={GREY.secondaryText}> · {r.note}</tspan>
              </text>
            </g>
          )
        })}
      </svg>
    </div>
  )
}

// ------------------------------------------------------------------ bump chart
/** Bump chart: one column per metric, models placed by their rank (1 = best); a line follows each model. */
export function Bump({ metrics, colors, highlight }: {
  metrics: { label: string; rows: { model: string; value: number }[]; fmt: (v: number) => string }[]
  colors: Record<string, string>
  highlight: string
}) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const [hover, setHover] = useState<string | null>(null)
  const models = metrics[0]?.rows.map(r => r.model) ?? []
  const n = models.length
  const f = { left: 136, right: 110, top: 40, bottom: 16 }
  const rowH = 38
  const height = f.top + n * rowH + f.bottom
  const colW = (width - f.left - f.right) / Math.max(1, metrics.length - 1)
  const x = (c: number) => f.left + colW * c
  const y = (rank: number) => f.top + rank * rowH + rowH / 2
  const rankOf = (m: number, model: string) => metrics[m].rows.findIndex(r => r.model === model)
  const focus = hover ?? highlight
  return (
    <div ref={ref} className="relative w-full">
      <svg width={width} height={height} role="img" aria-label="Rank of each model on each measure">
        {metrics.map((m, c) => (
          <g key={m.label}>
            <text x={x(c)} y={16} fontSize={12} textAnchor="middle" fill={GREY.ink} fontWeight={700}>{m.label}</text>
            <line x1={x(c)} x2={x(c)} y1={f.top - 8} y2={height - f.bottom} stroke={GREY.grid} />
          </g>
        ))}
        {Array.from({ length: n }, (_, r) => (
          <text key={r} x={4} y={y(r) + 4} fontSize={11} textAnchor="start" fill={GREY.secondaryText}>#{r + 1}</text>
        ))}
        {models.map(model => {
          const on = model === focus
          const color = on ? (colors[model] ?? COLOR.primary) : GREY.context
          const pts = metrics.map((_, c) => [x(c), y(rankOf(c, model))] as const)
          return (
            <g key={model} onMouseEnter={() => setHover(model)} onMouseLeave={() => setHover(null)} style={{ cursor: 'default' }}>
              <path d={pts.map(([px, py], i) => `${i ? 'L' : 'M'} ${px} ${py}`).join(' ')} fill="none" stroke={color} strokeWidth={on ? 4 : 2} strokeOpacity={on ? 1 : 0.7} />
              {pts.map(([px, py], c) => (
                <g key={c}>
                  <circle cx={px} cy={py} r={on ? 13 : 10} fill={on ? color : GREY.white} stroke={color} strokeWidth={2} />
                  <text x={px} y={py + 4} fontSize={10} textAnchor="middle" fill={on ? GREY.white : GREY.ink} fontWeight={700}>
                    {metrics[c].fmt(metrics[c].rows[rankOf(c, model)].value)}
                  </text>
                </g>
              ))}
              <text x={x(0) - 18} y={pts[0][1] + 4} fontSize={12} textAnchor="end" fill={on ? GREY.ink : GREY.secondaryText} fontWeight={on ? 700 : 400}>{model}</text>
              <text x={x(metrics.length - 1) + 18} y={pts[pts.length - 1][1] + 4} fontSize={12} fill={on ? GREY.ink : GREY.secondaryText} fontWeight={on ? 700 : 400}>{model}</text>
            </g>
          )
        })}
      </svg>
    </div>
  )
}

// ------------------------------------------------------------------ 100% stacked area
/** 100% stacked area: the share of good / fair / poor forecasts in each test week. */
export function ShareArea({ weeks, height = 300 }: {
  weeks: { week: string; good: number; fair: number; poor: number }[]; height?: number
}) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)
  const f = { left: 50, right: 16, top: 10, bottom: 42 }
  const plotH = height - f.top - f.bottom
  const plotW = width - f.left - f.right
  const n = weeks.length
  const x = (i: number) => f.left + (n > 1 ? (i / (n - 1)) * plotW : plotW / 2)
  const y = (share: number) => f.top + (1 - share) * plotH
  const shares = weeks.map(w => {
    const t = w.good + w.fair + w.poor || 1
    return { good: w.good / t, fair: w.fair / t, poor: w.poor / t }
  })
  const layer = (lo: (s: typeof shares[number]) => number, hi: (s: typeof shares[number]) => number) =>
    `M ${shares.map((s, i) => `${x(i)} ${y(hi(s))}`).join(' L ')} L ${shares.map((s, i) => `${x(n - 1 - i)} ${y(lo(shares[n - 1 - i]))}`).join(' L ')} Z`
  const layers = [
    { key: 'good', name: 'Good (within ±1%)', color: STATUS.good.solid, lo: () => 0, hi: (s: typeof shares[number]) => s.good },
    { key: 'fair', name: 'Fair', color: STATUS.warn.solid, lo: (s: typeof shares[number]) => s.good, hi: (s: typeof shares[number]) => s.good + s.fair },
    { key: 'poor', name: 'Poor', color: STATUS.bad.solid, lo: (s: typeof shares[number]) => s.good + s.fair, hi: () => 1 },
  ]
  const mid = Math.floor(n / 2)
  return (
    <div ref={ref} className="relative w-full">
      <svg width={width} height={height} role="img" aria-label="Share of good, fair and poor forecasts per week">
        <YAxis ticks={[0, 0.25, 0.5, 0.75, 1]} y={y} left={f.left} right={width - f.right} fmt={v => `${Math.round(v * 100)}%`} label="Share of forecasts" top={f.top} plotH={plotH} />
        {layers.map(l => <path key={l.key} className="dv-fade" d={layer(l.lo, l.hi)} fill={l.color} fillOpacity={0.85} stroke={GREY.white} strokeWidth={1.5} />)}
        {layers.map(l => {
          const s = shares[mid]
          const yy = y((l.lo(s) + l.hi(s)) / 2)
          return l.hi(s) - l.lo(s) > 0.07 ? <text key={l.key} x={x(mid)} y={yy + 4} fontSize={12} textAnchor="middle" fill={GREY.white} fontWeight={700}>{l.name}</text> : null
        })}
        {weeks.map((w, i) => (
          <g key={w.week} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
            <rect x={x(i) - plotW / (2 * Math.max(1, n - 1))} y={f.top} width={plotW / Math.max(1, n - 1)} height={plotH} fill="transparent" />
            {hover === i && <line x1={x(i)} x2={x(i)} y1={f.top} y2={f.top + plotH} stroke={GREY.ink} strokeDasharray="3 3" />}
            <text x={x(i)} y={height - f.bottom + 16} fontSize={FONT.tick} textAnchor={i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'} fill={GREY.secondaryText}>{w.week}</text>
          </g>
        ))}
        <text x={f.left + plotW / 2} y={height - 6} fontSize={FONT.axisLabel} textAnchor="middle" fill={GREY.secondaryText}>Test week</text>
      </svg>
      {hover !== null && (
        <Tip x={x(hover)} y={f.top} width={width}>
          <div className="font-semibold">{weeks[hover].week}</div>
          <div>Good: {weeks[hover].good} · Fair: {weeks[hover].fair} · Poor: {weeks[hover].poor}</div>
        </Tip>
      )}
    </div>
  )
}

// ------------------------------------------------------------------ cumulative curve
/** Cumulative curve (ECDF): for each size of miss, the share of forecasts that missed by less. */
export function Ecdf({ misses, marks, height = 280 }: { misses: number[]; marks: number[]; height?: number }) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const f = { left: 50, right: 16, top: 12, bottom: 42 }
  const sorted = [...misses].sort((a, b) => a - b)
  const maxX = Math.max(1, Math.ceil(sorted[Math.floor(sorted.length * 0.98)] ?? 1))
  const plotH = height - f.top - f.bottom
  const plotW = width - f.left - f.right
  const x = (v: number) => f.left + (Math.min(v, maxX) / maxX) * plotW
  const y = (share: number) => f.top + (1 - share) * plotH
  const shareBelow = (v: number) => sorted.filter(m => m <= v).length / (sorted.length || 1)
  let d = `M ${x(0)} ${y(0)}`
  sorted.forEach((m, i) => { d += ` L ${x(m)} ${y(i / sorted.length)} L ${x(m)} ${y((i + 1) / sorted.length)}` })
  d += ` L ${x(maxX)} ${y(shareBelow(maxX))}`
  const xt = niceTicks(0, maxX, 5)
  return (
    <div ref={ref} className="relative w-full">
      <svg width={width} height={height} role="img" aria-label="Share of forecasts within each size of miss">
        <YAxis ticks={[0, 0.25, 0.5, 0.75, 1]} y={y} left={f.left} right={width - f.right} fmt={v => `${Math.round(v * 100)}%`} label="Forecasts within" top={f.top} plotH={plotH} />
        {xt.map(t => <text key={t} x={x(t)} y={height - f.bottom + 16} fontSize={FONT.tick} textAnchor="middle" fill={GREY.secondaryText}>{t}%</text>)}
        <path d={`${d} L ${x(maxX)} ${y(0)} Z`} fill={COLOR.primaryFill} fillOpacity={0.12} />
        <path className="dv-fade" d={d} fill="none" stroke={COLOR.primary} strokeWidth={2.5} />
        {marks.map(m => {
          const s = shareBelow(m)
          return (
            <g key={m}>
              <line x1={x(m)} x2={x(m)} y1={y(0)} y2={y(s)} stroke={GREY.ink} strokeDasharray="3 3" />
              <line x1={f.left} x2={x(m)} y1={y(s)} y2={y(s)} stroke={GREY.ink} strokeDasharray="3 3" />
              <circle cx={x(m)} cy={y(s)} r={5} fill={GREY.ink} />
              <text x={x(m) + 8} y={y(s) + 14} fontSize={12} fill={GREY.ink} fontWeight={700}>{Math.round(s * 100)}% within ±{m}%</text>
            </g>
          )
        })}
        <text x={f.left + plotW / 2} y={height - 6} fontSize={FONT.axisLabel} textAnchor="middle" fill={GREY.secondaryText}>Size of miss (% of the real price, up or down)</text>
      </svg>
    </div>
  )
}

// ------------------------------------------------------------------ bullet chart
/** Bullet chart: shaded bands for good / fair / poor and a dark bar for each item's average miss. */
export function Bullets({ rows, good, fair }: { rows: { name: string; value: number }[]; good: number; fair: number }) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const labelW = 190
  const rowH = 28
  const f = { right: 54, top: 26, bottom: 36 }
  const maxV = Math.max(fair * 1.6, ...rows.map(r => r.value)) * 1.05
  const height = f.top + rows.length * rowH + f.bottom
  const plotW = Math.max(1, width - labelW - f.right)
  const x = (v: number) => labelW + (v / maxV) * plotW
  const bands = [
    { from: 0, to: good, color: STATUS.good.bg, name: 'good' },
    { from: good, to: fair, color: STATUS.warn.bg, name: 'fair' },
    { from: fair, to: maxV, color: STATUS.bad.bg, name: 'poor' },
  ]
  return (
    <div ref={ref} className="relative w-full">
      <svg width={width} height={height} role="img" aria-label="Average miss per item against good, fair and poor bands">
        {bands.map(b => (
          <g key={b.name}>
            <rect x={x(b.from)} y={f.top - 4} width={x(b.to) - x(b.from)} height={rows.length * rowH + 4} fill={b.color} />
            <text x={(x(b.from) + x(b.to)) / 2} y={f.top - 10} fontSize={11} textAnchor="middle" fill={GREY.secondaryText} fontWeight={600}>{b.name}</text>
          </g>
        ))}
        {rows.map((r, i) => {
          const cy = f.top + i * rowH + rowH / 2
          return (
            <g key={r.name}>
              <text x={labelW - 10} y={cy + 4} fontSize={12} textAnchor="end" fill={GREY.ink}>{r.name.length > 26 ? `${r.name.slice(0, 25)}…` : r.name}</text>
              <rect className="dv-grow" style={{ animationDelay: `${i * 40}ms`, transformOrigin: `${labelW}px ${cy}px` }}
                x={labelW} y={cy - 5} width={x(r.value) - labelW} height={10} rx={2} fill={GREY.ink} />
              <text x={x(r.value) + 6} y={cy + 4} fontSize={11} fill={GREY.ink} fontWeight={700}>{r.value.toFixed(1)}%</text>
            </g>
          )
        })}
        {[0, good, fair].map(t => (
          <text key={t} x={x(t)} y={height - f.bottom + 16} fontSize={FONT.tick} textAnchor="middle" fill={GREY.secondaryText}>{t}%</text>
        ))}
        <text x={labelW + plotW / 2} y={height - 6} fontSize={FONT.axisLabel} textAnchor="middle" fill={GREY.secondaryText}>Average miss (% of the real price)</text>
      </svg>
    </div>
  )
}

// ------------------------------------------------------------------ dumbbell
/** Dumbbell: ○ train error to ● test error for each model; a long bar = a big jump on new data. */
export function Dumbbell({ rows, fmt }: { rows: { name: string; a: number; b: number; note: string }[]; fmt: (v: number) => string }) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const labelW = 110
  const rowH = 34
  const f = { right: 150, top: 26, bottom: 36 }
  const maxV = Math.max(...rows.flatMap(r => [r.a, r.b])) * 1.08
  const height = f.top + rows.length * rowH + f.bottom
  const plotW = Math.max(1, width - labelW - f.right)
  const x = (v: number) => labelW + (v / maxV) * plotW
  const ticks = niceTicks(0, maxV, 5)
  return (
    <div ref={ref} className="relative w-full">
      <svg width={width} height={height} role="img" aria-label="Train and test error for each model">
        <g fontSize={12} fill={GREY.ink}>
          <circle cx={labelW + 6} cy={10} r={5} fill={GREY.white} stroke={GREY.ink} strokeWidth={1.5} /><text x={labelW + 16} y={14}>Train error</text>
          <circle cx={labelW + 106} cy={10} r={5} fill={COLOR.primary} /><text x={labelW + 116} y={14}>Test error</text>
        </g>
        {ticks.map(t => (
          <g key={t}>
            <line x1={x(t)} x2={x(t)} y1={f.top} y2={height - f.bottom} stroke={GREY.grid} strokeWidth={0.6} />
            <text x={x(t)} y={height - f.bottom + 16} fontSize={FONT.tick} textAnchor="middle" fill={GREY.secondaryText}>{fmt(t)}</text>
          </g>
        ))}
        {rows.map((r, i) => {
          const cy = f.top + i * rowH + rowH / 2
          return (
            <g key={r.name}>
              <text x={labelW - 10} y={cy + 4} fontSize={12} textAnchor="end" fill={GREY.ink} fontWeight={600}>{r.name}</text>
              <line className="dv-fade" x1={x(r.a)} x2={x(r.b)} y1={cy} y2={cy} stroke={GREY.secondaryText} strokeWidth={3} />
              <circle cx={x(r.a)} cy={cy} r={6} fill={GREY.white} stroke={GREY.ink} strokeWidth={1.5} />
              <circle className="dv-fade" style={{ animationDelay: `${i * 60}ms` }} cx={x(r.b)} cy={cy} r={7} fill={COLOR.primary} />
              <text x={width - f.right + 10} y={cy + 4} fontSize={11} fill={GREY.ink}>{r.note}</text>
            </g>
          )
        })}
        <text x={labelW + plotW / 2} y={height - 6} fontSize={FONT.axisLabel} textAnchor="middle" fill={GREY.secondaryText}>Average miss, MAE (Rs)</text>
      </svg>
    </div>
  )
}

// ------------------------------------------------------------------ treemap
interface TreeBox { name: string; value: number; x: number; y: number; w: number; h: number }

/** Squarified layout: boxes keep close to square so their areas are easy to compare. */
function squarify(items: { name: string; value: number }[], x: number, y: number, w: number, h: number): TreeBox[] {
  const total = items.reduce((s, i) => s + i.value, 0) || 1
  const scale = (w * h) / total
  const rest = items.map(i => ({ ...i, area: i.value * scale }))
  const out: TreeBox[] = []
  let box = { x, y, w, h }
  while (rest.length) {
    const short = Math.min(box.w, box.h)
    const row: typeof rest = []
    let worst = Infinity
    while (rest.length) {
      const next = [...row, rest[0]]
      const sum = next.reduce((s, r) => s + r.area, 0)
      const side = sum / short
      const ratio = Math.max(...next.map(r => Math.max(side / (r.area / side), (r.area / side) / side)))
      if (row.length && ratio > worst) break
      worst = ratio
      row.push(rest.shift()!)
    }
    const sum = row.reduce((s, r) => s + r.area, 0)
    const side = sum / short
    let off = 0
    row.forEach(r => {
      const len = r.area / side
      if (box.w >= box.h) out.push({ name: r.name, value: r.value, x: box.x, y: box.y + off, w: side, h: len })
      else out.push({ name: r.name, value: r.value, x: box.x + off, y: box.y, w: len, h: side })
      off += len
    })
    box = box.w >= box.h ? { x: box.x + side, y: box.y, w: box.w - side, h: box.h } : { x: box.x, y: box.y + side, w: box.w, h: box.h - side }
  }
  return out
}

/** Treemap: each box's area is its share of the total (here: share of the model's decisions). */
export function Treemap({ items, height = 320, fmt }: { items: { name: string; value: number }[]; height?: number; fmt: (v: number) => string }) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const sorted = [...items].filter(i => i.value > 0).sort((a, b) => b.value - a.value)
  const boxes = width > 0 ? squarify(sorted, 0, 0, width, height) : []
  const top = sorted[0]?.value ?? 1
  return (
    <div ref={ref} className="relative w-full">
      <svg width={width} height={height} role="img" aria-label="Share of each input in the model's decisions">
        {boxes.map((b, i) => {
          const t = 0.35 + 0.65 * (b.value / top)
          const dark = t > 0.6
          const fits = b.w > 70 && b.h > 34
          return (
            <g key={b.name} className="dv-fade" style={{ animationDelay: `${i * 40}ms` }}>
              <title>{`${b.name}: ${fmt(b.value)}`}</title>
              <rect x={b.x + 1.5} y={b.y + 1.5} width={Math.max(0, b.w - 3)} height={Math.max(0, b.h - 3)} rx={6}
                fill={COLOR.primary} fillOpacity={t} />
              {fits && (
                <>
                  <text x={b.x + 10} y={b.y + 22} fontSize={b.w > 160 ? 14 : 12} fontWeight={700} fill={dark ? GREY.white : GREY.ink}>{b.name.length * 7 > b.w - 14 ? `${b.name.slice(0, Math.max(3, Math.floor((b.w - 14) / 7) - 1))}…` : b.name}</text>
                  <text x={b.x + 10} y={b.y + 40} fontSize={12} fill={dark ? GREY.white : GREY.ink}>{fmt(b.value)}</text>
                </>
              )}
            </g>
          )
        })}
      </svg>
    </div>
  )
}
