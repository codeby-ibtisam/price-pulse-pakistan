import { useState } from 'react'
import { GREY, STATUS, mixHex } from './chartStyle'
import { CITY_LONLAT, PAKISTAN_OUTLINE } from './pakistanOutline'

export interface MapCity {
  name: string
  province: string
  /** % dearer (+) or cheaper (-) than the national average; null = no data. */
  diff: number | null
}

/** Projection: plain lon/lat grid, longitude squeezed by cos(latitude) so shapes are not stretched. */
const LON0 = 60.84
const LAT0 = 37.04
const PX_PER_LAT = 40
const PX_PER_LON = PX_PER_LAT * Math.cos((30.4 * Math.PI) / 180)
const PAD = 12
const VIEW_W = 735
const VIEW_H = 560
const DOT_R = 9
/** Differences smaller than this (%) count as "about the same as national". */
const SAME_BAND = 0.5
/** Lightest share of the colour used for the smallest difference, so every dot stays visible. */
const MIN_SHADE = 0.35
const FONT_SIZE = 19
/** x where the callout labels for the crowded north-Punjab cities start. */
const CALLOUT_X = 525

function project([lon, lat]: [number, number]): [number, number] {
  return [PAD + (lon - LON0) * PX_PER_LON, PAD + (LAT0 - lat) * PX_PER_LAT]
}

const OUTLINE_PATH =
  PAKISTAN_OUTLINE.map((p, i) => {
    const [x, y] = project(p)
    return `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`
  }).join('') + 'Z'

/**
 * Where each city's label goes. "left"/"right" put it beside the dot; a
 * callout puts it in a column east of the border with a thin leader line.
 * Islamabad and Rawalpindi sit 9 km apart, so their dots are nudged apart (dy).
 */
type Place = { side: 'left' | 'right'; labelDy?: number } | { callout: number }
const PLACE: Record<string, Place & { dy?: number }> = {
  Islamabad: { callout: 100, dy: -6 },
  Rawalpindi: { callout: 132, dy: 6 },
  Sialkot: { callout: 172 },
  Gujranwala: { callout: 204 },
  Lahore: { callout: 236 },
  Faisalabad: { callout: 268 },
  Peshawar: { side: 'left' },
  Bannu: { side: 'left' },
  Sargodha: { side: 'left' },
  Multan: { side: 'left' },
  Bahawalpur: { side: 'right' },
  Quetta: { side: 'left' },
  Khuzdar: { side: 'left', labelDy: -12 },
  Larkana: { side: 'left', labelDy: 20 },
  Sukkur: { side: 'right' },
  Hyderabad: { side: 'right' },
  Karachi: { side: 'left' },
}

function dotColour(diff: number | null, maxAbs: number): string {
  if (diff === null || Math.abs(diff) < SAME_BAND) return STATUS.neutral.solid
  const t = MIN_SHADE + (1 - MIN_SHADE) * (Math.abs(diff) / maxAbs)
  return diff > 0 ? mixHex(GREY.white, STATUS.bad.solid, t) : mixHex(GREY.white, STATUS.good.solid, t)
}

export function diffText(diff: number): string {
  if (Math.abs(diff) < SAME_BAND) return '= national'
  return `${diff > 0 ? '▲' : '▼'}${Math.abs(diff).toFixed(1)}%`
}

/**
 * Map of Pakistan with one dot per city: red = dearer than the national
 * average, green = cheaper, darker = bigger gap. Every dot is labelled with
 * its city and a ▲/▼ figure, so the map also reads in black and white.
 */
export default function CityMap({ cities }: { cities: MapCity[] }) {
  const [hover, setHover] = useState<string | null>(null)
  const maxAbs = Math.max(1, ...cities.map(c => Math.abs(c.diff ?? 0)))
  const placed = cities
    .filter(c => CITY_LONLAT[c.name])
    .map(c => {
      const [x, y0] = project(CITY_LONLAT[c.name])
      const place = PLACE[c.name] ?? { side: 'right' }
      return { ...c, x, y: y0 + (place.dy ?? 0), place }
    })

  return (
    <div>
      <svg viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} className="w-full h-auto" role="img"
        aria-label="Map of Pakistan: each city's price level compared with the national average">
        <path d={OUTLINE_PATH} fill={GREY.land} stroke={GREY.landStroke} strokeWidth={1.5} strokeLinejoin="round" />
        {placed.map((c, i) => {
          const colour = dotColour(c.diff, maxAbs)
          const on = hover === c.name
          const label = (
            <>
              <tspan fontWeight={600} fill={GREY.ink}>{c.name}</tspan>
              <tspan fill={GREY.ink} dx={5}>{c.diff === null ? 'no data' : diffText(c.diff)}</tspan>
            </>
          )
          return (
            <g key={c.name} onMouseEnter={() => setHover(c.name)} onMouseLeave={() => setHover(null)}
              className="map-dot" style={{ animationDelay: `${i * 40}ms` }}>
              <title>{`${c.name} (${c.province}): ${c.diff === null ? 'no data' : Math.abs(c.diff) < SAME_BAND ? 'about the same as the national average' : `${Math.abs(c.diff).toFixed(1)}% ${c.diff > 0 ? 'dearer' : 'cheaper'} than the national average`}`}</title>
              {'callout' in c.place ? (
                <>
                  <polyline points={`${c.x + DOT_R},${c.y} ${CALLOUT_X - 8},${c.place.callout} ${CALLOUT_X - 4},${c.place.callout}`}
                    fill="none" stroke={GREY.landStroke} strokeWidth={1} />
                  <text x={CALLOUT_X} y={c.place.callout} dy={6} fontSize={FONT_SIZE}>{label}</text>
                </>
              ) : (
                <text x={c.place.side === 'left' ? c.x - DOT_R - 5 : c.x + DOT_R + 5} y={c.y + (c.place.labelDy ?? 0)} dy={6}
                  textAnchor={c.place.side === 'left' ? 'end' : 'start'} fontSize={FONT_SIZE}
                  paintOrder="stroke" stroke={GREY.white} strokeWidth={4} strokeLinejoin="round">{label}</text>
              )}
              <circle cx={c.x} cy={c.y} r={on ? DOT_R + 3 : DOT_R} fill={colour} stroke={GREY.white} strokeWidth={2}
                style={{ transition: 'r 150ms' }} />
            </g>
          )
        })}
      </svg>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-ink-2 mt-1">
        <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded-full" style={{ background: STATUS.bad.fg }} />▲ dearer than national</span>
        <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded-full" style={{ background: STATUS.good.fg }} />▼ cheaper than national</span>
        <span>Stronger colour = bigger gap</span>
      </div>
    </div>
  )
}
