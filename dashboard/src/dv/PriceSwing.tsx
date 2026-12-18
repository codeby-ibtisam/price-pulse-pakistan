import { COLOR, GREY, fmtDate, fmtPkr } from './chartStyle'

export interface SwingRow {
  name: string
  unit: string
  low: number
  lowWeek: string
  high: number
  highWeek: string
  now: number
  kind: 'jumpy' | 'steady'
}

/** "1 Kg" -> "per 1 Kg"; "Per Plate" / "Each" -> "per plate" / "each". */
const unitText = (u: string) => (/^(per|each)\b/i.test(u.trim()) ? u.trim().toLowerCase() : `per ${u.trim()}`)

/**
 * Price swing: one row per item. The track runs from Rs 0 to the item's highest price; the
 * coloured band is the range the price moved in (lowest to highest), the dark dot is today's
 * price. Each row has its own rupee scale (items come in different units); the "× swing"
 * label (highest ÷ lowest) is what compares rows.
 */
export default function PriceSwing({ rows }: { rows: SwingRow[] }) {
  const firstSteady = rows.findIndex(r => r.kind === 'steady')
  return (
    <div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] mb-3" style={{ color: GREY.secondaryText }}>
        <span className="inline-flex items-center gap-1.5"><span className="w-6 h-2.5 rounded-full" style={{ background: COLOR.warn }} />lowest → highest price it reached</span>
        <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded-full border-2" style={{ background: GREY.ink, borderColor: GREY.white }} />price now</span>
      </div>
      <ul className="flex flex-col">
        {rows.map((r, i) => {
          const same = r.high - r.low < 0.005 * r.high
          const pos = (v: number) => `${(v / r.high) * 100}%`
          const ratio = r.low > 0 ? r.high / r.low : 1
          return (
            <li key={r.name} className="py-3 border-b border-line last:border-b-0 hero-fact" style={{ animationDelay: `${i * 50}ms` }}>
              {i === firstSteady && firstSteady > 0 && (
                <p className="text-[11px] font-semibold tracking-wide uppercase text-ink-2 mb-2 -mt-1">Steadiest</p>
              )}
              <div className="flex items-baseline justify-between gap-3">
                <p className="min-w-0 truncate text-[14px] font-semibold text-ink">
                  {r.name} <span className="text-[12px] font-medium text-ink-2">{unitText(r.unit)}</span>
                </p>
                <p className="shrink-0 text-[13px] text-ink-2">
                  {same ? 'never changed' : <><b className="text-[18px] text-ink num">{ratio.toFixed(1)}×</b> swing</>}
                </p>
              </div>
              {/* track: Rs 0 → highest price */}
              <div className="relative h-3 mt-2 rounded-full" style={{ background: GREY.land }}>
                <div className="absolute inset-y-0 rounded-full bar-grow" style={{
                  left: same ? `calc(${pos(r.low)} - 6px)` : pos(r.low),
                  width: same ? 12 : `calc(${pos(r.high)} - ${pos(r.low)})`,
                  background: r.kind === 'jumpy' ? COLOR.warn : GREY.context,
                }} />
                <span className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-4 h-4 rounded-full border-2"
                  style={{ left: pos(r.now), background: GREY.ink, borderColor: GREY.white }} title={`Now ${fmtPkr(r.now)}`} />
              </div>
              <div className="flex justify-between gap-3 mt-1.5 text-[12px] text-ink-2">
                {same ? (
                  <span><b className="text-ink">{fmtPkr(r.now)}</b> in every release</span>
                ) : (
                  <>
                    <span>low <b className="text-ink">{fmtPkr(r.low)}</b> · {fmtDate(r.lowWeek, false)} {r.lowWeek.slice(0, 4)}</span>
                    <span>now <b className="text-ink">{fmtPkr(r.now)}</b></span>
                    <span className="text-right">high <b className="text-ink">{fmtPkr(r.high)}</b> · {fmtDate(r.highWeek, false)} {r.highWeek.slice(0, 4)}</span>
                  </>
                )}
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
