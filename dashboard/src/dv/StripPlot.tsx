import { useState } from 'react'
import { FONT, GREY, STATUS, fmtDate } from './chartStyle'
import { useWidth } from './useWidth'

export interface StripRow {
  name: string
  /** One week-on-week % change per pair of releases next to each other. */
  moves: { week: string; pct: number }[]
  /** Average size of a weekly move, % (written at the end of the row). */
  meanAbs: number
  kind: 'jumpy' | 'steady'
}

const ROW_H = 34
const LABEL_W = 150
const RIGHT_W = 64
const TOP = 26
const BOTTOM = 40
const DOT_R = 4.5
/** Moves bigger than this are drawn at the edge with an arrow, so one spike does not squash the rest. */
const CLIP_PCT = 60

const signed = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(1)}%`

/**
 * Strip plot: one row per item, one dot per week-on-week price move. A wide
 * spread of dots = a price that jumps around; a tight cluster at 0 = steady.
 */
export default function StripPlot({ rows }: { rows: StripRow[] }) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const [hover, setHover] = useState<{ r: number; i: number } | null>(null)
  const maxMove = Math.min(CLIP_PCT, Math.max(5, ...rows.flatMap(r => r.moves.map(m => Math.abs(m.pct)))))
  const lim = Math.ceil(maxMove / 10) * 10
  const height = TOP + rows.length * ROW_H + BOTTOM
  const plotW = Math.max(1, width - LABEL_W - RIGHT_W)
  const x = (v: number) => LABEL_W + ((Math.max(-lim, Math.min(lim, v)) + lim) / (2 * lim)) * plotW
  const ticks = [-lim, -lim / 2, 0, lim / 2, lim]
  const h = hover ? { row: rows[hover.r], move: rows[hover.r].moves[hover.i] } : null
  return (
    <div ref={ref} className="relative w-full">
      <svg width={width} height={height} role="img" aria-label="Week-on-week price moves per item">
        {ticks.map(t => (
          <g key={t}>
            <line x1={x(t)} x2={x(t)} y1={TOP - 6} y2={height - BOTTOM} stroke={t === 0 ? GREY.ink : GREY.grid} strokeWidth={t === 0 ? 1.2 : 0.6} />
            <text x={x(t)} y={height - BOTTOM + 16} fontSize={FONT.tick} textAnchor="middle" fill={GREY.secondaryText}>{t === 0 ? '0%' : signed(t).replace('.0', '')}</text>
          </g>
        ))}
        <text x={LABEL_W + plotW / 2} y={height - 6} fontSize={FONT.axisLabel} textAnchor="middle" fill={GREY.secondaryText}>
          Price change from one release to the next (%; ▼ cheaper · dearer ▲)
        </text>
        <text x={width - RIGHT_W + 8} y={TOP - 10} fontSize={11} fill={GREY.secondaryText}>avg move</text>
        {rows.map((r, ri) => {
          const cy = TOP + ri * ROW_H + ROW_H / 2
          const color = r.kind === 'jumpy' ? STATUS.warn.solid : GREY.secondaryText
          return (
            <g key={r.name}>
              {ri > 0 && rows[ri - 1].kind !== r.kind && (
                <line x1={8} x2={width - 8} y1={cy - ROW_H / 2} y2={cy - ROW_H / 2} stroke={GREY.axis} strokeDasharray="4 4" />
              )}
              <rect x={LABEL_W} y={cy - ROW_H / 2 + 4} width={plotW} height={ROW_H - 8} rx={6} fill={GREY.grid} fillOpacity={ri % 2 ? 0 : 0.35} />
              <text x={LABEL_W - 10} y={cy + 4} fontSize={12} textAnchor="end" fill={GREY.ink} fontWeight={600}>
                {r.name.length > 20 ? `${r.name.slice(0, 19)}…` : r.name}
              </text>
              {r.moves.map((m, i) => {
                const clipped = Math.abs(m.pct) > lim
                return (
                  <g key={m.week} onMouseEnter={() => setHover({ r: ri, i })} onMouseLeave={() => setHover(null)}>
                    <circle className="dv-fade" style={{ animationDelay: `${ri * 60 + i * 6}ms` }}
                      cx={x(m.pct)} cy={cy} r={DOT_R} fill={color} fillOpacity={0.5}
                      stroke={hover && hover.r === ri && hover.i === i ? GREY.ink : color} strokeWidth={hover && hover.r === ri && hover.i === i ? 2 : 1} />
                    {clipped && <text x={x(m.pct) + (m.pct > 0 ? 7 : -7)} y={cy + 4} fontSize={10} textAnchor="middle" fill={GREY.ink}>{m.pct > 0 ? '›' : '‹'}</text>}
                  </g>
                )
              })}
              <text x={width - RIGHT_W + 8} y={cy + 4} fontSize={12} fill={GREY.ink} fontWeight={700}>±{r.meanAbs.toFixed(1)}%</text>
            </g>
          )
        })}
      </svg>
      {h && (
        <div className="absolute pointer-events-none rounded-lg px-3 py-2 text-[12px] shadow-lg whitespace-nowrap z-10"
          style={{ left: Math.min(width - 190, Math.max(0, x(h.move.pct) - 90)), top: TOP + hover!.r * ROW_H - 34, background: GREY.white, border: `1px solid ${GREY.border}`, color: GREY.ink }}>
          <b>{h.row.name}</b> · {fmtDate(h.move.week)}: {signed(h.move.pct)}
        </div>
      )}
    </div>
  )
}
