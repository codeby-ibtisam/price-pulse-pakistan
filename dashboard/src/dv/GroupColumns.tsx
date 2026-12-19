import { useState } from 'react'
import { COLOR, FONT, GREY, STATUS, fmtDate } from './chartStyle'
import { useWidth } from './useWidth'

export interface ColumnRow {
  name: string
  icon: string
  nItems: number
  /** What a Rs 1,000 basket of the group costs now. */
  now: number
}

const START_RS = 1000
const HEIGHT = 340
const TOP = 70 // room for the price + % pill above the tallest column
const BOTTOM = 64 // icon + group name under the columns
const LEFT = 76
const STEP_RS = 250
const COL_MAX_W = 96

const rs = (v: number) => `Rs ${Math.round(v).toLocaleString('en-US')}`

/**
 * Then/now columns: one wide column per item group, from Rs 0. The dark lower part = the Rs 1,000
 * the basket cost on the first release; the top part = the extra rupees it costs now (rise colour,
 * ▲) or, if it got cheaper, a dashed outline of what was saved (fall colour, ▼).
 */
export default function GroupColumns({ rows, startWeek }: { rows: ColumnRow[]; startWeek: string }) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)
  const maxRs = Math.ceil(Math.max(START_RS, ...rows.map(r => r.now)) / STEP_RS) * STEP_RS
  const plotH = HEIGHT - TOP - BOTTOM
  const y = (v: number) => TOP + plotH - (v / maxRs) * plotH
  const slot = Math.max(1, (width - LEFT) / Math.max(1, rows.length))
  const colW = Math.min(COL_MAX_W, slot * 0.5)
  const ticks: number[] = []
  for (let t = 0; t <= maxRs; t += STEP_RS) ticks.push(t)
  return (
    <div ref={ref} className="relative w-full">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] mb-1" style={{ color: GREY.secondaryText }}>
        <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded-[4px]" style={{ background: COLOR.base }} />Rs 1,000 on {fmtDate(startWeek)}</span>
        <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded-[4px]" style={{ background: COLOR.rise }} />▲ extra you pay now</span>
        <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded-[4px] border-2 border-dashed" style={{ borderColor: STATUS.good.solid }} />▼ saved now</span>
      </div>
      {width > 0 && (
        <svg width={width} height={HEIGHT} role="img" className="block"
          aria-label={rows.map(r => `${r.name}: Rs 1,000 now costs ${rs(r.now)}`).join('; ')}>
          {ticks.map(t => (
            <g key={t}>
              <line x1={LEFT} x2={width} y1={y(t)} y2={y(t)} stroke={t === 0 ? GREY.axis : GREY.grid} strokeDasharray={t === START_RS ? '5 4' : undefined} />
              <text x={LEFT - 10} y={y(t)} dy="0.35em" textAnchor="end" fontSize={FONT.tick} fill={GREY.secondaryText}
                fontWeight={t === START_RS ? 700 : 400}>{t === 0 ? 'Rs 0' : rs(t)}</text>
            </g>
          ))}
          {rows.map((r, i) => {
            const cx = LEFT + slot * i + slot / 2
            const x0 = cx - colW / 2
            const up = r.now >= START_RS
            const extra = r.now - START_RS
            const pct = (extra / START_RS) * 100
            const baseTop = y(Math.min(START_RS, r.now))
            const topY = y(Math.max(START_RS, r.now))
            const fg = up ? STATUS.bad.fg : STATUS.good.fg
            const dim = hover !== null && hover !== i
            const pill = `${up ? '▲' : '▼'} ${Math.abs(pct).toFixed(1)}%`
            const pillW = pill.length * 7.4 + 16
            return (
              <g key={r.name} className="hero-fact" style={{ animationDelay: `${i * 90}ms`, opacity: dim ? 0.5 : 1, transition: 'opacity 200ms' }}
                onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
                <rect x={cx - slot / 2} y={TOP - 60} width={slot} height={HEIGHT - TOP + 60} fill="transparent" />
                {/* Rs 1,000 (or less) part */}
                <rect x={x0} y={baseTop} width={colW} height={y(0) - baseTop} rx={up && extra > 1 ? 0 : 14} fill={COLOR.base} />
                <rect x={x0} y={y(0) - 14} width={colW} height={14} fill={COLOR.base} />
                {up ? (
                  extra > 0.5 && (
                    <>
                      <rect x={x0} y={topY} width={colW} height={Math.max(2, baseTop - topY)} rx={14} fill={COLOR.rise} />
                      {baseTop - topY > 14 && <rect x={x0} y={baseTop - 14} width={colW} height={14} fill={COLOR.rise} />}
                      <line x1={x0} x2={x0 + colW} y1={baseTop} y2={baseTop} stroke={GREY.white} strokeWidth={2} />
                      {baseTop - topY > 22 && (
                        <text x={cx} y={(topY + baseTop) / 2} dy="0.35em" textAnchor="middle" fontSize={12} fontWeight={700} fill={GREY.white}>
                          +{rs(extra)}
                        </text>
                      )}
                    </>
                  )
                ) : (
                  <rect x={x0 + 1} y={y(START_RS)} width={colW - 2} height={baseTop - y(START_RS)} rx={12}
                    fill="none" stroke={STATUS.good.solid} strokeWidth={2} strokeDasharray="5 4" />
                )}
                {/* price + % pill above */}
                <text x={cx} y={topY - 36} textAnchor="middle" fontSize={17} fontWeight={700} fill={GREY.ink}>{rs(r.now)}</text>
                <rect x={cx - pillW / 2} y={topY - 28} width={pillW} height={20} rx={10} fill={up ? STATUS.bad.bg : STATUS.good.bg} />
                <text x={cx} y={topY - 18} dy="0.35em" textAnchor="middle" fontSize={12} fontWeight={700} fill={fg}>{pill}</text>
                {/* icon + name under */}
                <foreignObject x={cx - slot / 2} y={y(0) + 8} width={slot} height={BOTTOM - 8}>
                  <div className="flex flex-col items-center text-center leading-tight">
                    <span className="material-symbols-outlined text-[20px]" style={{ color: GREY.secondaryText }}>{r.icon}</span>
                    <span className="text-[13px] font-semibold" style={{ color: GREY.ink }}>{r.name}</span>
                    <span className="text-[11px]" style={{ color: GREY.secondaryText }}>{r.nItems} items</span>
                  </div>
                </foreignObject>
              </g>
            )
          })}
        </svg>
      )}
      {hover !== null && (() => {
        const r = rows[hover]
        const cx = LEFT + slot * hover + slot / 2
        const up = r.now >= START_RS
        return (
          <div className="pointer-events-none absolute z-10 bg-surface-2 text-ink rounded-[13px] px-3 py-2.5 text-[13px] font-medium whitespace-nowrap"
            style={{ left: Math.min(Math.max(0, cx + colW / 2 + 8), Math.max(0, width - 260)), top: 70 }}>
            <b>{r.name}</b><br />
            Rs 1,000 on {fmtDate(startWeek)} → <b>{rs(r.now)}</b> now<br />
            {up ? 'You pay' : 'You save'} <b>{rs(Math.abs(r.now - START_RS))}</b> {up ? 'more' : ''} for the same things
          </div>
        )
      })()}
    </div>
  )
}
