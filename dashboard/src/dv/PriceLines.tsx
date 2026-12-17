import { Num } from './loadDv'

/** How much amber is mixed into a 'jumpy' card's background. */
const CARD_TINT = 0.06
import { STATUS, GREY, fmtPkr, mixHex } from './chartStyle'

export interface PriceLineCard {
  name: string
  /** National average price per release (null = no release that week). */
  prices: Num[]
  /** Text under the name, e.g. "moves ±18.5% a week". */
  note: string
  unit: string
  /** 'jumpy' cards are amber, 'steady' cards grey: the contrast tells the story. */
  kind: 'jumpy' | 'steady'
}

const W = 240
const H = 64
const PAD = 4

/** One small price line: each card has its own rupee scale, labelled with its lowest and highest price. */
function MiniLine({ prices, color }: { prices: Num[]; color: string }) {
  const nums = prices.filter((v): v is number => v !== null)
  const lo = Math.min(...nums)
  const hi = Math.max(...nums)
  const x = (i: number) => PAD + (i / Math.max(1, prices.length - 1)) * (W - 2 * PAD)
  const y = (v: number) => H - PAD - ((v - lo) / (hi - lo || 1)) * (H - 2 * PAD)
  let d = ''
  let pen = false
  prices.forEach((v, i) => {
    if (v === null) { pen = false; return }
    d += `${pen ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`
    pen = true
  })
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-16" preserveAspectRatio="none" aria-hidden="true">
      <line x1={0} x2={W} y1={H - PAD} y2={H - PAD} stroke={GREY.grid} />
      <path d={d} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" vectorEffect="non-scaling-stroke"
        pathLength={1} className="spark-draw" />
    </svg>
  )
}

/**
 * Small multiples of real price lines: the jumpiest items next to the
 * steadiest ones, so "prices jump around" is something the reader sees.
 */
export default function PriceLines({ cards }: { cards: PriceLineCard[] }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      {cards.map(c => {
        const nums = c.prices.filter((v): v is number => v !== null)
        const color = c.kind === 'jumpy' ? STATUS.warn.solid : GREY.secondaryText
        return (
          <div key={c.name} className="rounded-xl border border-[#E4EBE7] p-3 min-w-0"
            style={{ background: c.kind === 'jumpy' ? mixHex(GREY.white, STATUS.warn.solid, CARD_TINT) : GREY.white, borderColor: GREY.border }}>
            <div className="flex items-start justify-between gap-2">
              <p className="text-[13px] font-semibold truncate" style={{ color: GREY.ink }} title={c.name}>{c.name}</p>
              <span className="text-[11px] font-semibold rounded-full px-2 py-0.5 shrink-0"
                style={c.kind === 'jumpy'
                  ? { background: STATUS.warn.bg, color: STATUS.warn.fg }
                  : { background: GREY.grid, color: GREY.secondaryText }}>
                {c.kind === 'jumpy' ? '⚡ jumpy' : '— steady'}
              </span>
            </div>
            <p className="text-[12px] text-[#55635D]">{c.note}</p>
            <MiniLine prices={c.prices} color={color} />
            <div className="flex justify-between text-[11px] text-[#6B7A73] tabular-nums">
              <span>low {fmtPkr(Math.min(...nums))}</span>
              <span>high {fmtPkr(Math.max(...nums))} {c.unit}</span>
            </div>
          </div>
        )
      })}
    </div>
  )
}
