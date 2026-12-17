import { useState } from 'react'
import { fmtDate, toMs } from './chartStyle'
import { fillValues, planGaps } from './fillGaps'
import { useWidth } from './useWidth'

export interface TileRow {
  name: string
  group: string
  /** % dearer (+) or cheaper (-) than the national average, one per release; null = not available. */
  values: (number | null)[]
}

/** Five classes: two shades each side of "about the same", so a big gap stands out. */
const CLASSES = [
  { key: 'muchCheaper', label: 'Much cheaper', range: '5% or more below', fill: '#1E7B45', text: '#FFFFFF' },
  { key: 'cheaper', label: 'Cheaper', range: '2–5% below', fill: '#8FD1A8', text: '#10241C' },
  { key: 'same', label: 'About national', range: 'within ±2%', fill: '#D9DFDC', text: '#10241C' },
  { key: 'dearer', label: 'Dearer', range: '2–5% above', fill: '#F2998D', text: '#10241C' },
  { key: 'muchDearer', label: 'Much dearer', range: '5% or more above', fill: '#C8302A', text: '#FFFFFF' },
] as const
const NEAR = 2
const FAR = 5

function classOf(v: number) {
  if (v <= -FAR) return CLASSES[0]
  if (v < -NEAR) return CLASSES[1]
  if (v <= NEAR) return CLASSES[2]
  if (v < FAR) return CLASSES[3]
  return CLASSES[4]
}

const GROUP_W = 92
const NAME_W = 96
const LABEL_W = GROUP_W + NAME_W
const ROW_H = 26
const GAP = 3
const GROUP_GAP = 10
const MIN_TILE = 9
const AXIS_H = 40
const RADIUS = 4
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function pctText(v: number): string {
  if (Math.abs(v) < 0.05) return 'same as the national average'
  return `${Math.abs(v).toFixed(1)}% ${v > 0 ? 'dearer' : 'cheaper'} than the national average`
}

/**
 * Tile heatmap: one rounded tile per city and release, coloured by how much
 * dearer or cheaper the city is than the national average. Weeks PBS did not
 * publish are filled by interpolation (fillGaps) and drawn as striped tiles.
 */
export default function TileHeatmap({ rows: rawRows, weeks: rawWeeks }: { rows: TileRow[]; weeks: string[] }) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const [hover, setHover] = useState<{ r: number; w: number } | null>(null)
  const plan = planGaps(rawWeeks)
  const weeks = plan.weeks
  const est = plan.estimated
  const rows = rawRows.map(r => ({ ...r, values: fillValues(r.values, plan) }))

  const n = weeks.length
  const step = Math.max(MIN_TILE + GAP, (width - LABEL_W) / n)
  const tile = step - GAP
  const svgW = LABEL_W + step * n
  const ys: number[] = []
  let yy = 0
  rows.forEach((r, i) => {
    if (i > 0 && rows[i - 1].group !== r.group) yy += GROUP_GAP
    ys.push(yy)
    yy += ROW_H
  })
  const gridH = yy
  // label the first release of each month; the year goes under January and the first column
  const monthTicks = weeks.flatMap((w, i) => {
    const d = new Date(toMs(w))
    const prev = i > 0 ? new Date(toMs(weeks[i - 1])) : null
    return !prev || prev.getUTCMonth() !== d.getUTCMonth() ? [{ i, m: d.getUTCMonth(), y: d.getUTCFullYear(), first: !prev }] : []
  })
  const everyOther = step < 14

  const hv = hover && rows[hover.r].values[hover.w]
  return (
    <div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 mb-3 text-[13px] text-[#33413B]">
        {CLASSES.map(c => (
          <span key={c.key} className="inline-flex items-center gap-1.5" title={c.range}>
            <span className="w-3.5 h-3.5 rounded-[4px]" style={{ background: c.fill }} />{c.label}
          </span>
        ))}
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3.5 h-3.5 rounded-[4px] tile-striped" />Estimated week
        </span>
      </div>
      <div ref={ref} className="relative w-full overflow-x-auto">
        <svg width={svgW} height={gridH + AXIS_H} role="img" aria-label="Each city's price level against the national average, every release">
          <defs>
            <pattern id="tile-hatch" width={5} height={5} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1={0} y1={0} x2={0} y2={5} stroke="#FFFFFF" strokeWidth={2.2} strokeOpacity={0.9} />
            </pattern>
          </defs>
          {rows.map((r, ri) => (
            <g key={r.name}>
              {(ri === 0 || rows[ri - 1].group !== r.group) && (
                <text x={0} y={ys[ri] + ROW_H / 2 + 4} fontSize={11} fontWeight={600} fill="#8A9A93" style={{ textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  {r.group === 'Khyber Pakhtunkhwa' ? 'KP' : r.group}
                </text>
              )}
              <text x={LABEL_W - 10} y={ys[ri] + ROW_H / 2 + 5} fontSize={14} fontWeight={600} textAnchor="end" fill="#10241C">{r.name}</text>
              {r.values.map((v, wi) => {
                const x = LABEL_W + wi * step
                const on = hover?.r === ri && hover?.w === wi
                if (v === null) {
                  return <rect key={wi} x={x} y={ys[ri] + GAP / 2} width={tile} height={ROW_H - GAP} rx={RADIUS}
                    fill="#FFFFFF" stroke="#D5DED9" onMouseEnter={() => setHover({ r: ri, w: wi })} onMouseLeave={() => setHover(null)} />
                }
                const c = classOf(v)
                return (
                  <g key={wi} onMouseEnter={() => setHover({ r: ri, w: wi })} onMouseLeave={() => setHover(null)}>
                    <rect className="dv-cell" style={{ animationDelay: `${wi * 10 + ri * 18}ms` }}
                      x={x} y={ys[ri] + GAP / 2} width={tile} height={ROW_H - GAP} rx={RADIUS}
                      fill={c.fill} stroke={on ? '#10241C' : 'none'} strokeWidth={2} />
                    {est[wi] && <rect x={x} y={ys[ri] + GAP / 2} width={tile} height={ROW_H - GAP} rx={RADIUS} fill="url(#tile-hatch)" pointerEvents="none" />}
                  </g>
                )
              })}
            </g>
          ))}
          {monthTicks.map((t, k) => (everyOther && k % 2 === 1 ? null : (
            <g key={t.i}>
              <text x={LABEL_W + t.i * step} y={gridH + 18} fontSize={12} fill="#33413B">{MONTHS[t.m]}</text>
              {(t.m === 0 || t.first) && <text x={LABEL_W + t.i * step} y={gridH + 33} fontSize={12} fontWeight={600} fill="#6B7A73">{t.y}</text>}
            </g>
          )))}
        </svg>
        {hover && (
          <div className="absolute pointer-events-none bg-white rounded-lg border border-[#D5E0DA] shadow-lg px-3 py-2 text-[12px] text-black z-10"
            style={{ left: Math.min(Math.max(0, width - 230), LABEL_W + hover.w * step + 8), top: ys[hover.r] + ROW_H + 4 }}>
            <div className="font-semibold">{rows[hover.r].name} · {fmtDate(weeks[hover.w])}{est[hover.w] && <span className="font-normal text-[#9A6200]"> · estimated</span>}</div>
            <div>{hv === null || hv === undefined ? 'not available' : pctText(hv)}</div>
            {est[hover.w] && <div className="text-[11px] text-[#6B7A73]">PBS published no data; filled between the weeks before and after</div>}
          </div>
        )}
      </div>
    </div>
  )
}
