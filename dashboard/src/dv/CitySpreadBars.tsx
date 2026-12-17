import { useState } from 'react'
import { GREY, STATUS } from './chartStyle'

export interface SpreadRow {
  name: string
  cheapCity: string
  cheapPrice: number
  dearCity: string
  dearPrice: number
  unit: string
}

const PREVIEW = 10
const BASE_RS = 100

/**
 * "Rs 100 in the cheapest city costs Rs X in the dearest": one bar per item,
 * all on one rupee scale that starts at zero. The green part is the Rs 100 a
 * shopper pays in the cheapest city; the red part is the extra paid in the
 * dearest city. Both city names are written on the bar.
 */
export default function CitySpreadBars({ rows }: { rows: SpreadRow[] }) {
  const [all, setAll] = useState(false)
  const shown = all ? rows : rows.slice(0, PREVIEW)
  // room past the longest bar for its "Rs 283" label
  const maxDear = Math.max(...rows.map(r => (BASE_RS * r.dearPrice) / r.cheapPrice))
  const maxRs = Math.max(BASE_RS * 2, Math.ceil((maxDear * 1.18) / 50) * 50)
  const pct = (rs: number) => `${(rs / maxRs) * 100}%`
  return (
    <div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] mb-3" style={{ color: GREY.secondaryText }}>
        <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded-sm" style={{ background: STATUS.good.solid }} />Rs 100 in the cheapest city</span>
        <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded-sm" style={{ background: STATUS.bad.solid, opacity: 0.85 }} />extra you pay in the dearest city</span>
      </div>
      <ul className="flex flex-col gap-2.5">
        {shown.map((r, i) => {
          const dearRs = Math.round((BASE_RS * r.dearPrice) / r.cheapPrice)
          return (
            <li key={r.name} className="grid grid-cols-[minmax(92px,150px)_1fr] items-center gap-3"
              title={`${r.name}: ${r.cheapCity} PKR ${r.cheapPrice.toLocaleString('en-PK', { maximumFractionDigits: 2 })} · ${r.dearCity} PKR ${r.dearPrice.toLocaleString('en-PK', { maximumFractionDigits: 2 })} (${r.unit})`}>
              <span className="text-[13px] font-medium truncate text-right" style={{ color: GREY.ink }}>{r.name}</span>
              <div className="relative h-[30px]">
                <div className="absolute inset-y-0 left-0 bar-grow" style={{ width: pct(dearRs), animationDelay: `${i * 50}ms` }}>
                <div className="h-full flex rounded-md overflow-hidden">
                  <div className="h-full flex items-center px-2 text-[11px] font-semibold text-white whitespace-nowrap overflow-hidden"
                    style={{ width: `${(BASE_RS / dearRs) * 100}%`, background: STATUS.good.solid }}>
                    {r.cheapCity}
                  </div>
                  <div className="h-full flex-1 flex items-center justify-end px-2 text-[11px] font-semibold text-white whitespace-nowrap overflow-hidden"
                    style={{ background: STATUS.bad.solid, opacity: 0.85 }}>
                    {r.dearCity}
                  </div>
                </div>
                </div>
                <span className="absolute top-1/2 -translate-y-1/2 pl-2 text-[12px] font-bold whitespace-nowrap" style={{ left: pct(dearRs), color: GREY.ink }}>
                  Rs {dearRs}
                </span>
              </div>
            </li>
          )
        })}
      </ul>
      <div className="grid grid-cols-[minmax(92px,150px)_1fr] gap-3 mt-1">
        <span />
        <div className="relative h-5 text-[11px]" style={{ color: GREY.secondaryText }}>
          {[0, BASE_RS, ...Array.from({ length: Math.floor(maxRs / BASE_RS) - 1 }, (_, k) => BASE_RS * (k + 2))].filter(v => v <= maxRs).map(v => (
            <span key={v} className="absolute -translate-x-1/2" style={{ left: pct(v) }}>Rs {v}</span>
          ))}
        </div>
      </div>
      {rows.length > PREVIEW + 2 && (
        <div className="flex flex-wrap items-center justify-between gap-2 mt-2">
          <p className="text-[12px]" style={{ color: GREY.secondaryText }}>{all ? `Showing all ${rows.length}` : `Biggest gaps: ${shown.length} of ${rows.length}`}</p>
          <button type="button" onClick={() => setAll(a => !a)}
            className="inline-flex items-center gap-1 rounded-full bg-[#EEF3F0] hover:bg-[#0B3D2E] hover:text-white text-[#0B3D2E] text-[12px] font-semibold px-3 py-1.5 transition-colors">
            {all ? 'Show fewer' : `Show all ${rows.length}`}
            <span className="material-symbols-outlined text-[16px]">{all ? 'expand_less' : 'expand_more'}</span>
          </button>
        </div>
      )}
    </div>
  )
}
