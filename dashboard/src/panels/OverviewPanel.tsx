import { useMemo, useState } from 'react'
import ChartFrame, { DvSelect } from '../dv/ChartFrame'
import TimeLine, { TimeSeries } from '../dv/TimeLine'
import { DASH, fmtDate, fmtPct, fmtPkr, pctChange, perUnit } from '../dv/chartStyle'
import { DvData, Num, itemMap } from '../dv/loadDv'

const BASE = 100
const NATIONAL = 'national'

interface Mover {
  name: string
  unit: string
  pct: number
  from: number
  to: number
}

function lastValue(values: Num[]): number | null {
  return [...values].reverse().find((v): v is number => v !== null) ?? null
}

function KpiCard({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div className="bg-white border border-black p-5 flex flex-col gap-1">
      <p className="text-[12px] font-semibold uppercase tracking-wide text-[#444444]">{label}</p>
      <p className="text-[32px] leading-10 font-semibold text-black">{value}</p>
      <p className="text-[14px] text-[#444444]">{detail}</p>
    </div>
  )
}

/** Overview: three summary cards and a mini price-level chart, filterable by city. */
export default function OverviewPanel({ dv, onOpen }: { dv: DvData; onOpen?: (page: 'items' | 'cities' | 'big-picture') => void }) {
  const { meta } = dv
  const items = useMemo(() => itemMap(meta), [meta])
  const [city, setCity] = useState<string>(NATIONAL)
  const first = 0
  const last = meta.weeks.length - 1
  const place = city === NATIONAL ? 'Pakistan (17 cities)' : city
  const period = `${fmtDate(meta.weeks[first])} – ${fmtDate(meta.weeks[last])}`

  const index = city === NATIONAL ? dv.v5.national : dv.v5.cities[city]
  const overall = (lastValue(index) ?? BASE) - BASE

  const movers: Mover[] = useMemo(() => {
    const ci = dv.v3.cities.indexOf(city)
    return dv.v3.items.flatMap(it => {
      const series = city === NATIONAL ? it.national_avg : it.prices.map(w => w[ci])
      const from = series[first]
      const to = series[last]
      const pct = pctChange(from, to)
      if (pct === null || from === null || to === null) return []
      const meta_ = items.get(it.sl_no)!
      return [{ name: meta_.short_name, unit: meta_.unit, pct, from, to }]
    })
  }, [dv, city, items, last])
  const riser = movers.reduce((a, b) => (b.pct > a.pct ? b : a))
  const faller = movers.reduce((a, b) => (b.pct < a.pct ? b : a))
  const dearer = movers.filter(m => m.pct > 0).length

  const series: TimeSeries[] = [{ name: 'Pakistan', values: dv.v5.national }]
  if (city !== NATIONAL) series.push({ name: city, values: dv.v5.cities[city], dash: DASH.dashed })

  const cityOptions = [
    { value: NATIONAL, label: 'Pakistan (all 17 cities)' },
    ...meta.cities.map(c => ({ value: c.city, label: c.city })),
  ]

  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-4">
        <p className="text-[16px] leading-6 text-black max-w-[860px]">
          How have the prices of 51 everyday essentials changed between {period}? Price Pulse Pakistan turns the
          Pakistan Bureau of Statistics weekly Sensitive Price Indicator (SPI) tables into simple charts: which items got
          dearer, in which cities, and when.
        </p>
        <div className="dv-controls flex">
          <DvSelect label="City" value={city} options={cityOptions} onChange={setCity} />
        </div>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-3 gap-4" aria-label="Summary">
        <KpiCard
          label="Overall price level"
          value={fmtPct(overall)}
          detail={`${place}, ${period}; ${dearer} of ${movers.length} items got dearer`}
        />
        <KpiCard
          label="Biggest riser"
          value={`${riser.name} ${fmtPct(riser.pct, 0)}`}
          detail={`${fmtPkr(riser.from)} → ${fmtPkr(riser.to)} ${perUnit(riser.unit)}, ${place}`}
        />
        <KpiCard
          label="Biggest faller"
          value={`${faller.name} ${fmtPct(faller.pct, 0)}`}
          detail={`${fmtPkr(faller.from)} → ${fmtPkr(faller.to)} ${perUnit(faller.unit)}, ${place}`}
        />
      </section>

      <ChartFrame
        title={
          city === NATIONAL
            ? `The price level of everyday essentials is ${fmtPct(overall)} since ${fmtDate(meta.weeks[first])}`
            : `${city}'s price level moved ${fmtPct(overall)}, against ${fmtPct((lastValue(dv.v5.national) ?? BASE) - BASE)} for Pakistan`
        }
        subtitle={`Price level of the 51 SPI items, ${fmtDate(meta.weeks[first])} = 100, items weighted equally, ${meta.weeks.length} PBS releases`}
        note={
          onOpen && (
            <span>
              More:{' '}
              <button className="underline" onClick={() => onOpen('items')}>which items changed</button>{' · '}
              <button className="underline" onClick={() => onOpen('cities')}>which cities are dearer</button>{' · '}
              <button className="underline" onClick={() => onOpen('big-picture')}>what drives the rise</button>
            </span>
          )
        }
      >
        <TimeLine
          series={series}
          weeks={meta.weeks}
          yLabel={`Price level (${fmtDate(meta.weeks[first])} = 100)`}
          formatValue={v => v.toFixed(1)}
          reference={{ value: BASE, label: `${fmtDate(meta.weeks[first])} = 100` }}
          height={300}
        />
      </ChartFrame>
    </div>
  )
}
