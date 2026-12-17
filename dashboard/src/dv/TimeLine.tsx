import { ESTIMATED_TEXT, GAP_DAYS, fillValues, planGaps } from './fillGaps'
import { useId, useState } from 'react'
import { COLOR, FONT, GREY, STROKE, fmtDate, toMs } from './chartStyle'
import { niceStep } from './RankedBars'
import { useWidth } from './useWidth'

export interface TimeSeries {
  name: string
  values: (number | null)[]
  /** SVG dash pattern; undefined = solid. */
  dash?: string
  /** Draw thinner and in context grey. */
  muted?: boolean
  /** Line colour (defaults to the primary green). Always paired with dash or label. */
  color?: string
}

export interface TimeNote {
  week: string
  text: string
}

interface TimeLineProps {
  series: TimeSeries[]
  /** ISO dates of the releases, one per value. */
  weeks: string[]
  yLabel: string
  formatValue: (v: number) => string
  height?: number
  /** Fixed y-domain (used to keep small multiples on one scale). */
  yDomain?: [number, number]
  /** Horizontal reference line, e.g. 100 = first release. */
  reference?: { value: number; label: string }
  notes?: TimeNote[]
  /** Write the series name at the end of each line instead of a legend. */
  endLabels?: boolean
  /** Add each line's last value after its end label (e.g. "Food +2.1%"). */
  endValues?: boolean
  /** Text for the y-axis ticks (default: the plain number). */
  tickFormat?: (v: number) => string
  /** Draw a dot on every release (default); off for busy multi-line charts, which keep only the end dot. */
  dots?: boolean
  compact?: boolean
}

export { GAP_DAYS }
const DAY_MS = 86_400_000
const DOT_R = 3.5
const TARGET_TICKS = 5
/** Minimum horizontal room (px) per month label, so labels never overlap. */
const MIN_TICK_PX = 64
/** Allowed spacings between labelled months. */
const MONTH_STEPS = [1, 2, 3, 4, 6, 12]
const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/**
 * Line chart on a real date axis. Each PBS release is a dot; consecutive
 * releases up to GAP_DAYS apart are joined by the series line, longer gaps by
 * a thin dotted grey segment so the missing weeks are visible.
 */
export default function TimeLine({
  series: rawSeries, weeks: rawWeeks, yLabel, formatValue, height = 340, yDomain, reference, notes = [], endLabels = true, endValues = false, tickFormat, dots = true, compact = false,
}: TimeLineProps) {
  // preprocessing: missing PBS weeks become estimated weeks (interpolated, drawn hollow + dashed)
  const plan = planGaps(rawWeeks)
  const weeks = plan.weeks
  const est = plan.estimated
  const series = rawSeries.map(s => ({ ...s, values: fillValues(s.values, plan) }))
  const [ref, width] = useWidth<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)
  // Lines are revealed left to right; the key replays it when the shown series change
  const clipId = `tl-reveal-${useId().replace(/:/g, '')}`
  const revealKey = series.map(s => s.name).join('|')

  const margin = compact
    ? { top: 12, right: endLabels ? (endValues ? 150 : 90) : 14, bottom: 40, left: 58 }
    : { top: 28, right: endLabels ? (endValues ? 200 : 130) : 20, bottom: 58, left: 60 }
  const ms = weeks.map(toMs)
  const t0 = ms[0]
  const t1 = ms[ms.length - 1]
  const plotW = Math.max(120, width - margin.left - margin.right)
  const plotH = height - margin.top - margin.bottom

  const all = series.flatMap(s => s.values.filter((v): v is number => v !== null))
  if (reference) all.push(reference.value)
  const [rawLo, rawHi] = yDomain ?? [Math.min(...all), Math.max(...all)]
  const step = niceStep((rawHi - rawLo) / TARGET_TICKS || 1)
  const lo = yDomain ? yDomain[0] : Math.floor(rawLo / step) * step
  const hi = yDomain ? yDomain[1] : Math.ceil(rawHi / step) * step
  const yTicks: number[] = []
  for (let t = Math.ceil(lo / step) * step; t <= hi + step / 2; t += step) yTicks.push(Math.round(t * 1000) / 1000)

  const x = (t: number) => margin.left + ((t - t0) / (t1 - t0 || 1)) * plotW
  const y = (v: number) => margin.top + (1 - (v - lo) / (hi - lo || 1)) * plotH

  // month ticks: month name on one line, year underneath (first tick and wherever the year changes)
  const months: number[] = []
  const d0 = new Date(t0)
  let m = Date.UTC(d0.getUTCFullYear(), d0.getUTCMonth() + 1, 1)
  while (m <= t1) {
    months.push(m)
    const md = new Date(m)
    m = Date.UTC(md.getUTCFullYear(), md.getUTCMonth() + 1, 1)
  }
  const pxPerMonth = plotW / Math.max(1, months.length)
  const monthEvery = MONTH_STEPS.find(k => pxPerMonth * k >= MIN_TICK_PX) ?? MONTH_STEPS[MONTH_STEPS.length - 1]
  const shownMonths = months.filter((_, i) => i % monthEvery === 0)

  const isGap = (i: number) => (ms[i + 1] - ms[i]) / DAY_MS > GAP_DAYS

  const onMove = (e: React.MouseEvent<SVGRectElement>) => {
    const box = (e.currentTarget as SVGRectElement).getBoundingClientRect()
    const px = e.clientX - box.left + margin.left
    let best = 0
    ms.forEach((t, i) => {
      if (Math.abs(x(t) - px) < Math.abs(x(ms[best]) - px)) best = i
    })
    setHover(best)
  }

  // end labels: avoid overlap by nudging apart
  const ends = series
    .map((s, si) => {
      const lastIdx = s.values.map((v, i) => (v === null ? -1 : i)).filter(i => i >= 0).pop()
      return lastIdx === undefined ? null : { si, y: y(s.values[lastIdx]!), x: x(ms[lastIdx]), v: s.values[lastIdx]! }
    })
    .filter((e): e is { si: number; y: number; x: number; v: number } => e !== null)
    .sort((a, b) => a.y - b.y)
  const MIN_GAP = 15
  for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < MIN_GAP) ends[i].y = ends[i - 1].y + MIN_GAP

  return (
    <div ref={ref} className="relative w-full">
      <svg width={width} height={height} role="img" aria-label={yLabel}>
        {/* y grid + ticks */}
        {yTicks.map(t => (
          <g key={t}>
            <line x1={margin.left} x2={margin.left + plotW} y1={y(t)} y2={y(t)} stroke={GREY.grid} strokeWidth={STROKE.grid} />
            <text x={margin.left - 8} y={y(t) + 4} fontSize={FONT.tick} textAnchor="end" fill={GREY.ink}>{tickFormat ? tickFormat(t) : t}</text>
          </g>
        ))}
        {(
          <text
            transform={`translate(14, ${margin.top + plotH / 2}) rotate(-90)`}
            fontSize={FONT.axisLabel} textAnchor="middle" fill={GREY.secondaryText}
          >
            {yLabel}
          </text>
        )}

        {/* x axis */}
        <line x1={margin.left} x2={margin.left + plotW} y1={margin.top + plotH} y2={margin.top + plotH} stroke={GREY.axis} />
        {shownMonths.map((t, i) => {
          const d = new Date(t)
          const showYear = i === 0 || new Date(shownMonths[i - 1]).getUTCFullYear() !== d.getUTCFullYear()
          return (
            <g key={t}>
              <line x1={x(t)} x2={x(t)} y1={margin.top + plotH} y2={margin.top + plotH + 5} stroke={GREY.axis} />
              <text x={x(t)} y={margin.top + plotH + 19} fontSize={FONT.tick} textAnchor="middle" fill={GREY.ink}>
                {MONTH_NAMES[d.getUTCMonth()]}
              </text>
              {showYear && (
                <text x={x(t)} y={margin.top + plotH + 33} fontSize={FONT.tick} textAnchor="middle" fill={GREY.secondaryText} fontWeight={600}>
                  {d.getUTCFullYear()}
                </text>
              )}
            </g>
          )
        })}
        {!compact && (
          <text x={margin.left + plotW / 2} y={height - 6} fontSize={FONT.axisLabel} textAnchor="middle" fill={GREY.secondaryText}>
            Release date (each dot is one PBS release; hollow dot on a dashed line = estimated week, PBS published no data)
          </text>
        )}

        {reference && (
          <g>
            <line
              x1={margin.left} x2={margin.left + plotW} y1={y(reference.value)} y2={y(reference.value)}
              stroke={GREY.secondaryText} strokeWidth={STROKE.thinLine}
            />
            {!compact && (
              <text x={margin.left + plotW - 4} y={y(reference.value) + 16} fontSize={FONT.tick} textAnchor="end" fill={GREY.secondaryText}>
                {reference.label}
              </text>
            )}
          </g>
        )}

        <defs>
          <clipPath id={clipId}>
            <rect key={revealKey} className="dv-reveal" x={margin.left - 10} y={0} width={plotW + 20 + margin.right} height={height} />
          </clipPath>
        </defs>

        {/* series */}
        <g clipPath={`url(#${clipId})`}>
        {/* soft fade under the one highlighted line (stops at missing weeks, so gaps stay visible) */}
        {(() => {
          const main = series.filter(s => !s.muted && !s.dash)
          if (main.length !== 1) return null
          const s = main[0]
          const color = s.color ?? COLOR.primary
          const base = reference ? y(reference.value) : margin.top + plotH  // shade towards the baseline
          const runs: number[][] = []
          let run: number[] = []
          s.values.forEach((v, i) => {
            if (v === null) { if (run.length) runs.push(run); run = []; return }
            run.push(i)
            if (i < s.values.length - 1 && isGap(i)) { runs.push(run); run = [] }
          })
          if (run.length) runs.push(run)
          return (
            <g>
              <defs>
                <linearGradient id={`${clipId}-area`} x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor={color} stopOpacity={0.22} />
                  <stop offset="100%" stopColor={color} stopOpacity={0} />
                </linearGradient>
              </defs>
              {runs.filter(r => r.length > 1).map(r => (
                <path key={r[0]} fill={`url(#${clipId}-area)`}
                  d={`M${x(ms[r[0]])},${base} ` + r.map(i => `L${x(ms[i])},${y(s.values[i]!)}`).join(' ') + ` L${x(ms[r[r.length - 1]])},${base} Z`} />
              ))}
            </g>
          )
        })()}
        {series.map(s => {
          const color = s.muted ? GREY.context : s.color ?? COLOR.primary
          const w = s.muted ? STROKE.thinLine : STROKE.line
          return (
            <g key={s.name}>
              {s.values.slice(0, -1).map((v, i) => {
                const nxt = s.values[i + 1]
                if (v === null || nxt === null) return null
                const gap = isGap(i)
                const guess = est[i] || est[i + 1]
                return (
                  <line
                    key={i}
                    x1={x(ms[i])} y1={y(v)} x2={x(ms[i + 1])} y2={y(nxt)}
                    stroke={gap ? GREY.context : color}
                    strokeWidth={gap ? STROKE.thinLine : guess ? Math.max(1.5, w - 0.5) : w}
                    strokeDasharray={gap ? '2 4' : guess ? '4 3' : s.dash}
                  />
                )
              })}
              {s.values.map((v, i) =>
                v === null || (!dots && i !== s.values.length - 1 && !(est[i] && !s.muted)) ? null : (
                  <circle
                    key={i} cx={x(ms[i])} cy={y(v)} r={compact ? DOT_R - 1 : DOT_R}
                    fill={s.dash || est[i] ? GREY.white : color} stroke={color} strokeWidth={1.5}
                  >
                    {est[i] && <title>{`${fmtDate(weeks[i])}: ${ESTIMATED_TEXT}`}</title>}
                  </circle>
                ),
              )}
            </g>
          )
        })}
        </g>

        <g key={revealKey} className="dv-fade-late">
        {endLabels &&
          ends.map(e => (
            <text key={e.si} x={e.x + 8} y={e.y + 4} fontSize={FONT.label} fill={GREY.ink} fontWeight={600}>
              {series[e.si].name}
              {endValues && <tspan fontWeight={700}> {formatValue(e.v)}</tspan>}
            </text>
          ))}

        {/* notes */}
        {/* numbered note markers; the note text is listed under the chart */}
        {notes.map((n, i) => {
          const wi = weeks.indexOf(n.week)
          const v = series[0]?.values[wi]
          if (wi < 0 || v === null || v === undefined) return null
          const prev = series[0].values[wi - 1]
          const below = prev !== null && prev !== undefined && v < prev
          const cy = below ? Math.min(margin.top + plotH - 10, y(v) + 20) : Math.max(margin.top + 10, y(v) - 20)
          return (
            <g key={n.week}>
              <circle cx={x(ms[wi])} cy={cy} r={9} fill={GREY.white} stroke={GREY.ink} />
              <text x={x(ms[wi])} y={cy + 4} fontSize={FONT.label} textAnchor="middle" fill={GREY.ink} fontWeight={600}>
                {i + 1}
              </text>
            </g>
          )
        })}
        </g>

        {hover !== null && (
          <line
            x1={x(ms[hover])} x2={x(ms[hover])} y1={margin.top} y2={margin.top + plotH}
            stroke={GREY.ink} strokeWidth={0.6} strokeDasharray="3 3"
          />
        )}
        <rect
          x={margin.left} y={margin.top} width={plotW} height={plotH} fill="transparent"
          onMouseMove={onMove} onMouseLeave={() => setHover(null)}
        />
      </svg>

      {hover !== null && (
        <div
          className="absolute pointer-events-none bg-white rounded-lg border border-[#D5E0DA] shadow-lg px-3 py-2 text-[12px] text-black whitespace-nowrap"
          style={{
            left: x(ms[hover]) > width / 2 ? x(ms[hover]) - 12 : x(ms[hover]) + 12,
            top: margin.top,
            transform: x(ms[hover]) > width / 2 ? 'translateX(-100%)' : undefined,
          }}
        >
          <div className="font-semibold">{fmtDate(weeks[hover])}{est[hover] && <span className="font-normal text-[#9A6200]"> · estimated</span>}</div>
          {est[hover] && <div className="text-[11px] text-[#6B7A73] mb-0.5">PBS published no data; filled between the weeks before and after</div>}
          {series.map(s => (
            <div key={s.name}>
              {s.name}: {s.values[hover] === null ? 'not available' : formatValue(s.values[hover]!)}
            </div>
          ))}
        </div>
      )}

      {notes.length > 0 && (
        <ol className="mt-2 flex flex-col gap-1 text-[13px] text-black">
          {notes.map((n, i) => (
            <li key={n.week} className="flex gap-2">
              <span className="inline-flex items-center justify-center w-5 h-5 shrink-0 rounded-full border border-black text-[12px] font-semibold">
                {i + 1}
              </span>
              <span>
                <b>{fmtDate(n.week)}:</b> {n.text}
              </span>
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}
