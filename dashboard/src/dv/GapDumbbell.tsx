import { useState } from 'react'
import { STATUS, fmtPkr } from './chartStyle'

export interface GapRow {
  name: string
  cheapCity: string
  cheapPrice: number
  dearCity: string
  dearPrice: number
  unit: string
}

const PREVIEW = 10

/**
 * Dumbbell per item: the cheapest city (green dot) at 1×, the dearest city
 * (red dot) at its multiple of that price. Rows sorted by the multiple.
 */
export default function GapDumbbell({ rows }: { rows: GapRow[] }) {
  const [all, setAll] = useState(false)
  const shown = all ? rows : rows.slice(0, PREVIEW)
  const ratio = (r: GapRow) => r.dearPrice / r.cheapPrice
  const maxR = Math.max(2, Math.ceil(Math.max(...rows.map(ratio))))
  const pos = (v: number) => ((v - 1) / (maxR - 1)) * 100
  const ticks = Array.from({ length: maxR }, (_, i) => i + 1)

  return (
    <div>
      <div className="flex items-center gap-4 text-[12px] text-[#55635D] mb-2">
        <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full" style={{ background: STATUS.good.solid }} />cheapest city</span>
        <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full" style={{ background: STATUS.bad.solid }} />dearest city</span>
      </div>
      <div className="flex flex-col">
        {shown.map(r => {
          const k = ratio(r)
          return (
            <div key={r.name} className="grid grid-cols-[120px_1fr_44px] items-center gap-3 py-1.5 border-b border-[#F0F3F1] last:border-0"
              title={`${r.name}: ${fmtPkr(r.cheapPrice, 2)} in ${r.cheapCity}, ${fmtPkr(r.dearPrice, 2)} in ${r.dearCity} (${r.unit})`}>
              <span className="text-[12px] text-[#1F2D27] truncate text-right">{r.name}</span>
              <div className="relative h-10">
                <span className="absolute top-[19px] h-[3px] rounded-full"
                  style={{ left: 0, width: `${pos(k)}%`, background: `linear-gradient(90deg, ${STATUS.good.solid}, ${STATUS.bad.solid})`, opacity: 0.5 }} />
                <span className="absolute top-[15px] w-[11px] h-[11px] rounded-full ring-2 ring-white -translate-x-1/2"
                  style={{ left: 0, background: STATUS.good.solid }} />
                <span className="absolute top-[15px] w-[11px] h-[11px] rounded-full ring-2 ring-white -translate-x-1/2"
                  style={{ left: `${pos(k)}%`, background: STATUS.bad.solid }} />
                <span className="absolute top-[27px] text-[10px] leading-3 text-[#1E7B45] whitespace-nowrap" style={{ left: 0 }}>{r.cheapCity}</span>
                <span className={`absolute top-0 text-[10px] leading-3 text-[#B42318] whitespace-nowrap ${pos(k) > 50 ? '-translate-x-full' : ''}`} style={{ left: `${pos(k)}%` }}>{r.dearCity}</span>
              </div>
              <span className="text-[13px] font-bold text-[#10241C] tabular-nums">{k.toFixed(1)}×</span>
            </div>
          )
        })}
      </div>
      <div className="grid grid-cols-[120px_1fr_44px] gap-3 mt-1">
        <span />
        <div className="relative h-4 text-[10px] text-[#6B7A73]">
          {ticks.map(t => (
            <span key={t} className="absolute -translate-x-1/2" style={{ left: `${pos(t)}%` }}>{t}×</span>
          ))}
        </div>
        <span />
      </div>
      <p className="text-[11px] text-[#6B7A73] text-center">Price in the dearest city as a multiple of the cheapest city (1× = same price)</p>
      {rows.length > PREVIEW && (
        <div className="flex items-center justify-between mt-2">
          <p className="text-[12px] text-[#6B7A73]">{all ? `Showing all ${rows.length}` : `Top ${PREVIEW} of ${rows.length}`}</p>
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
