import { useState } from 'react'
import { FONT, GREY, STATUS, niceTicks } from './chartStyle'
import { useWidth } from './useWidth'

export interface BridgeStep {
  name: string
  /** Change in the monthly bill caused by this item, Rs. */
  value: number
  detail?: string
}

const ROW_H = 26
const LABEL_W = 170
const RIGHT = 70
const TOP = 8
const BOTTOM = 42
/** Items shown one by one; the rest are joined into one "other items" step. */
const SHOWN = 8

const rs = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}Rs ${Math.abs(Math.round(v)).toLocaleString('en-PK')}`

/**
 * Horizontal waterfall ("bridge"): starts at 0 = the bill in the earlier week,
 * each item moves it right (dearer, red ▲) or left (cheaper, green ▼), and the
 * last bar is the total change. Every step floats where the one above ended.
 */
export default function BillBridge({ steps, fromLabel, toLabel }: { steps: BridgeStep[]; fromLabel: string; toLabel: string }) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)
  const sorted = [...steps].sort((a, b) => Math.abs(b.value) - Math.abs(a.value))
  const shown = sorted.slice(0, SHOWN).sort((a, b) => b.value - a.value)
  const rest = sorted.slice(SHOWN)
  const rows: BridgeStep[] = [...shown]
  if (rest.length) rows.push({ name: `${rest.length} other items`, value: rest.reduce((s, r) => s + r.value, 0), detail: rest.map(r => r.name).join(', ') })
  let run = 0
  const bars = rows.map(r => {
    const from = run
    run += r.value
    return { ...r, from, to: run }
  })
  const total = run
  const all = [0, total, ...bars.flatMap(b => [b.from, b.to])]
  const lo = Math.min(...all)
  const hi = Math.max(...all)
  const ticks = niceTicks(lo, hi, 5)
  const dLo = Math.min(lo, ticks[0])
  const dHi = Math.max(hi, ticks[ticks.length - 1])
  const plotW = Math.max(1, width - LABEL_W - RIGHT)
  const x = (v: number) => LABEL_W + ((v - dLo) / (dHi - dLo || 1)) * plotW
  const nRows = bars.length + 2
  const height = TOP + nRows * ROW_H + BOTTOM
  const rowY = (i: number) => TOP + i * ROW_H
  const barH = ROW_H - 8
  return (
    <div ref={ref} className="relative w-full">
      <svg width={width} height={height} role="img" aria-label="Bridge from the earlier monthly bill to the bill now">
        {ticks.map(t => (
          <g key={t}>
            <line x1={x(t)} x2={x(t)} y1={TOP} y2={height - BOTTOM} stroke={t === 0 ? GREY.ink : GREY.grid} strokeWidth={t === 0 ? 1.2 : 0.6} />
            <text x={x(t)} y={height - BOTTOM + 16} fontSize={FONT.tick} textAnchor="middle" fill={GREY.secondaryText}>
              {t === 0 ? '0' : `${t > 0 ? '+' : '−'}${Math.abs(t).toLocaleString('en-PK')}`}
            </text>
          </g>
        ))}
        <text x={LABEL_W + plotW / 2} y={height - 6} fontSize={FONT.axisLabel} textAnchor="middle" fill={GREY.secondaryText}>
          Change in the monthly bill (Rs)
        </text>
        {/* start */}
        <text x={LABEL_W - 10} y={rowY(0) + ROW_H / 2 + 4} fontSize={12} textAnchor="end" fill={GREY.ink} fontWeight={700}>{fromLabel}</text>
        <circle cx={x(0)} cy={rowY(0) + ROW_H / 2} r={5} fill={GREY.ink} />
        {bars.map((b, i) => {
          const yTop = rowY(i + 1) + 4
          const left = Math.min(x(b.from), x(b.to))
          const w = Math.max(2, Math.abs(x(b.to) - x(b.from)))
          const up = b.value >= 0
          return (
            <g key={b.name} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
              <rect x={0} y={rowY(i + 1)} width={width} height={ROW_H} fill="transparent" />
              <line x1={x(b.from)} x2={x(b.from)} y1={yTop - 8} y2={yTop} stroke={GREY.axis} strokeDasharray="2 2" />
              <text x={LABEL_W - 10} y={yTop + barH / 2 + 4} fontSize={12} textAnchor="end" fill={GREY.ink}>
                {b.name.length > 22 ? `${b.name.slice(0, 21)}…` : b.name}
              </text>
              <rect className="dv-fade" style={{ animationDelay: `${i * 70}ms` }} x={left} y={yTop} width={w} height={barH} rx={3}
                fill={up ? STATUS.bad.solid : STATUS.good.bg} stroke={up ? STATUS.bad.solid : STATUS.good.solid} strokeWidth={1.2}
                opacity={hover === null || hover === i ? 1 : 0.55} />
              <text x={up ? left + w + 6 : left - 6} y={yTop + barH / 2 + 4} fontSize={11} textAnchor={up ? 'start' : 'end'} fill={GREY.ink} fontWeight={600}>
                {up ? '▲' : '▼'} {rs(b.value).replace(/^[+−]/, '')}
              </text>
            </g>
          )
        })}
        {/* total */}
        {(() => {
          const yTop = rowY(nRows - 1) + 4
          const left = Math.min(x(0), x(total))
          const w = Math.max(2, Math.abs(x(total) - x(0)))
          return (
            <g>
              <line x1={LABEL_W - 4} x2={width - 4} y1={rowY(nRows - 1)} y2={rowY(nRows - 1)} stroke={GREY.axis} />
              <text x={LABEL_W - 10} y={yTop + barH / 2 + 4} fontSize={12} textAnchor="end" fill={GREY.ink} fontWeight={700}>{toLabel}</text>
              <rect className="dv-fade" style={{ animationDelay: `${bars.length * 70}ms` }} x={left} y={yTop} width={w} height={barH} rx={3} fill={GREY.ink} />
              <text x={total >= 0 ? left + w + 6 : left - 6} y={yTop + barH / 2 + 4} fontSize={12} textAnchor={total >= 0 ? 'start' : 'end'} fill={GREY.ink} fontWeight={800}>
                {rs(total)}
              </text>
            </g>
          )
        })()}
      </svg>
      {hover !== null && (
        <div className="absolute pointer-events-none rounded-lg px-3 py-2 text-[12px] shadow-lg z-10 max-w-[280px]"
          style={{ left: LABEL_W, top: rowY(hover + 1) + ROW_H, background: GREY.white, border: `1px solid ${GREY.border}`, color: GREY.ink }}>
          <div className="font-semibold">{bars[hover].name}: {rs(bars[hover].value)} a month</div>
          {bars[hover].detail && <div>{bars[hover].detail}</div>}
          <div>Running total: {rs(bars[hover].to)}</div>
        </div>
      )}
    </div>
  )
}
