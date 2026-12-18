import { useState } from 'react'
import { GREY, STATUS, fmtPkr } from './chartStyle'

export interface CoinRow {
  name: string
  cheapCity: string
  cheapPrice: number
  dearCity: string
  dearPrice: number
  unit: string
}

const PREVIEW = 8
/** "1 mtr" -> "per 1 mtr"; "Per Plate" / "Each" -> "per plate" / "each". */
const unitText = (u: string) => (/^(per|each)\b/i.test(u.trim()) ? u.trim().toLowerCase() : `per ${u.trim()}`)
const COIN = 26 // px

/** One coin: full, or only the left part filled for the last part-coin. */
function Coin({ fill, part = 1, label }: { fill: string; part?: number; label?: string }) {
  return (
    <span className="relative inline-block shrink-0 rounded-full overflow-hidden" style={{ width: COIN, height: COIN, border: `1.5px solid ${fill}` }}>
      <span className="absolute inset-y-0 left-0" style={{ width: `${part * 100}%`, background: fill }} />
      {label && <span className="absolute inset-0 flex items-center justify-center text-[10px] font-bold text-white">{label}</span>}
    </span>
  )
}

/**
 * Price coins: for each item, one coin = what it costs in its cheapest city; the coins after the
 * arrow = what the same item costs in its dearest city (2.8 coins = 2.8 times as much). Works for
 * items sold by the kg, metre or dozen alike, because every row is counted in its own coins.
 */
export default function PriceCoins({ rows }: { rows: CoinRow[] }) {
  const [all, setAll] = useState(false)
  const shown = all ? rows : rows.slice(0, PREVIEW)
  return (
    <div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] mb-3" style={{ color: GREY.secondaryText }}>
        <span className="inline-flex items-center gap-1.5"><Coin fill={STATUS.good.solid} label="1" />= the price in the cheapest city</span>
        <span className="inline-flex items-center gap-1.5"><Coin fill={STATUS.bad.solid} />= one more of that price, paid in the dearest city</span>
      </div>
      <ul className="flex flex-col">
        {shown.map((r, i) => {
          const ratio = r.dearPrice / r.cheapPrice
          const full = Math.floor(ratio + 1e-9)
          const part = ratio - full
          return (
            <li key={r.name} className="grid grid-cols-[minmax(0,1fr)_auto] sm:grid-cols-[150px_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 py-3 border-b border-line last:border-b-0 hero-fact"
              style={{ animationDelay: `${i * 50}ms` }}>
              <div className="min-w-0 sm:col-auto col-span-2 sm:col-span-1">
                <p className="text-[14px] font-semibold truncate text-ink">{r.name}</p>
                <p className="text-[12px] text-ink-2 truncate">{unitText(r.unit)}</p>
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1 flex-wrap" aria-hidden>
                  <Coin fill={STATUS.good.solid} label="1" />
                  <span className="material-symbols-outlined text-[18px] mx-1 text-ink-3">arrow_forward</span>
                  {Array.from({ length: full }, (_, k) => <Coin key={k} fill={STATUS.bad.solid} />)}
                  {part > 0.04 && <Coin fill={STATUS.bad.solid} part={part} />}
                </div>
                <p className="mt-1.5 text-[12px] text-ink-2 truncate">
                  <b className="text-ink">{r.cheapCity}</b> {fmtPkr(r.cheapPrice)} → <b className="text-ink">{r.dearCity}</b> {fmtPkr(r.dearPrice)}
                </p>
              </div>
              <div className="text-right">
                <p className="text-[22px] leading-none font-bold num" style={{ color: STATUS.bad.fg }}>{ratio.toFixed(1)}×</p>
                <p className="text-[11px] text-ink-2 mt-1">as much</p>
              </div>
            </li>
          )
        })}
      </ul>
      {rows.length > PREVIEW + 2 && (
        <div className="flex flex-wrap items-center justify-between gap-2 mt-2">
          <p className="text-[12px]" style={{ color: GREY.secondaryText }}>{all ? `Showing all ${rows.length}` : `Biggest gaps: ${shown.length} of ${rows.length}`}</p>
          <button type="button" onClick={() => setAll(a => !a)}
            className="inline-flex items-center gap-1 rounded-full bg-surface-2 hover:bg-accent hover:text-on-accent text-ink text-[12px] font-semibold px-3 py-1.5 transition-colors">
            {all ? 'Show fewer' : `Show all ${rows.length}`}
            <span className="material-symbols-outlined text-[16px]">{all ? 'expand_less' : 'expand_more'}</span>
          </button>
        </div>
      )}
    </div>
  )
}
