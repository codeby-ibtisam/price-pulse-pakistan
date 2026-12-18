import { FONT, GREY, STATUS, fmtDate } from './chartStyle'
import { useWidth } from './useWidth'

export interface ArrowRow {
  name: string
  nItems: number
  /** Rupees the group's Rs 1,000 basket costs now, at its lowest and at its highest. */
  now: number
  low: number
  lowWeek: string
  high: number
  highWeek: string
}

const START_RS = 1000
const ROW_H = 86
const PAD_X = 12
const TOP = 6
const AXIS_H = 30
const TRACK_H = 14
const STEP_RS = 100

const rs = (v: number) => `Rs ${Math.round(v).toLocaleString('en-US')}`
const monthYear = (iso: string) => `${fmtDate(iso, false).replace(/^\d+\s/, '')} ${iso.slice(0, 4)}`

/**
 * Arrow chart: for each item group, an arrow from Rs 1,000 (what a basket of that group cost on
 * the first release) to what the same basket costs now. The pale band behind it = the cheapest
 * and the dearest it got on the way. Arrow colour and ▲/▼ say up or down.
 */
export default function GroupArrows({ rows, startWeek }: { rows: ArrowRow[]; startWeek: string }) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const lo = Math.floor(Math.min(START_RS, ...rows.map(r => r.low)) / STEP_RS) * STEP_RS - STEP_RS / 2
  const hi = Math.ceil(Math.max(START_RS, ...rows.map(r => r.high)) / STEP_RS) * STEP_RS + STEP_RS / 2
  const plotW = Math.max(1, width - 2 * PAD_X)
  const x = (v: number) => PAD_X + ((v - lo) / (hi - lo)) * plotW
  const height = TOP + rows.length * ROW_H + AXIS_H
  const ticks: number[] = []
  const tickStep = hi - lo > 8 * STEP_RS ? 2 * STEP_RS : STEP_RS
  for (let t = Math.ceil(lo / tickStep) * tickStep; t <= hi; t += tickStep) ticks.push(t)
  return (
    <div ref={ref} className="w-full">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] mb-2" style={{ color: GREY.secondaryText }}>
        <span className="inline-flex items-center gap-1.5">
          <svg width="30" height="10" aria-hidden><circle cx="5" cy="5" r="4" fill={GREY.white} stroke={GREY.ink} strokeWidth="2" /><line x1="9" x2="22" y1="5" y2="5" stroke={STATUS.bad.solid} strokeWidth="3" /><path d="M21 1 L29 5 L21 9 Z" fill={STATUS.bad.solid} /></svg>
          Rs 1,000 on {fmtDate(startWeek)} → cost now
        </span>
        <span className="inline-flex items-center gap-1.5"><span className="w-7 h-3 rounded-full" style={{ background: GREY.border }} />cheapest → dearest it got</span>
      </div>
      {width > 0 && (
        <svg width={width} height={height} role="img" className="block"
          aria-label={rows.map(r => `${r.name}: Rs 1,000 became ${rs(r.now)}`).join('; ')}>
          {/* Rs 1,000 start line */}
          <line x1={x(START_RS)} x2={x(START_RS)} y1={TOP} y2={height - AXIS_H + 4} stroke={GREY.axis} strokeDasharray="4 4" />
          {rows.map((r, i) => {
            const top = TOP + i * ROW_H
            const ty = top + 40
            const up = r.now >= START_RS
            const col = up ? STATUS.bad.solid : STATUS.good.solid
            const pct = ((r.now - START_RS) / START_RS) * 100
            const x0 = x(START_RS)
            const x1 = x(r.now)
            const dir = x1 >= x0 ? 1 : -1
            const head = Math.abs(x1 - x0) > 10 ? 9 : 0
            return (
              <g key={r.name} className="hero-fact" style={{ animationDelay: `${i * 80}ms` }}>
                <text x={PAD_X} y={top + 18} fontSize={14} fontWeight={600} fill={GREY.ink}>
                  {r.name} <tspan fontSize={FONT.tick} fontWeight={500} fill={GREY.secondaryText}>· {r.nItems} items</tspan>
                </text>
                <text x={width - PAD_X} y={top + 18} textAnchor="end" fontSize={15} fontWeight={700} fill={GREY.ink}>
                  {rs(r.now)} <tspan fill={up ? STATUS.bad.fg : STATUS.good.fg}>{up ? '▲' : '▼'} {Math.abs(pct).toFixed(1)}%</tspan>
                </text>
                <rect x={x(r.low)} y={ty - TRACK_H / 2} width={Math.max(4, x(r.high) - x(r.low))} height={TRACK_H} rx={TRACK_H / 2} fill={GREY.border} />
                <line x1={x0} x2={x1 - dir * head} y1={ty} y2={ty} stroke={col} strokeWidth={4} strokeLinecap="round" />
                {head > 0 && <path d={`M${x1 - dir * head} ${ty - 7} L${x1} ${ty} L${x1 - dir * head} ${ty + 7} Z`} fill={col} />}
                <circle cx={x0} cy={ty} r={5} fill={GREY.white} stroke={GREY.ink} strokeWidth={2} />
                {x(r.high) - x(r.low) > 300 ? (
                  <>
                    <text x={x(r.low)} y={ty + 26} fontSize={FONT.tick} fill={GREY.secondaryText}>low {rs(r.low)} · {monthYear(r.lowWeek)}</text>
                    <text x={x(r.high)} y={ty + 26} textAnchor="end" fontSize={FONT.tick} fill={GREY.secondaryText}>high {rs(r.high)} · {monthYear(r.highWeek)}</text>
                  </>
                ) : (
                  <text x={Math.min(x(r.low), width - PAD_X - 330)} y={ty + 26} fontSize={FONT.tick} fill={GREY.secondaryText}>
                    low {rs(r.low)} · {monthYear(r.lowWeek)} — high {rs(r.high)} · {monthYear(r.highWeek)}
                  </text>
                )}
              </g>
            )
          })}
          {ticks.map(t => (
            <text key={t} x={x(t)} y={height - 8} textAnchor="middle" fontSize={FONT.tick} fill={GREY.secondaryText}
              fontWeight={t === START_RS ? 700 : 400}>{rs(t)}</text>
          ))}
        </svg>
      )}
    </div>
  )
}
