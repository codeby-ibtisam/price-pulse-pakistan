import { useMemo, useState } from 'react'
import ChartFrame, { DvSelect } from '../dv/ChartFrame'
import TimeLine, { TimeSeries } from '../dv/TimeLine'
import { COLOR, DASH, fmtDate, fmtPct, fmtPkr, pctChange, perUnit } from '../dv/chartStyle'
import { DvData, Num, itemMap } from '../dv/loadDv'
import { BASKET_RS, indexToRs, urCity, urDate, urItem, urPerUnit, urPct, urRs } from '../dv/urdu'

const BASE = 100
const NATIONAL = 'national'

interface Mover {
  sl: number
  name: string
  unit: string
  pct: number
  from: number
  to: number
}

function lastValue(values: Num[]): number | null {
  return [...values].reverse().find((v): v is number => v !== null) ?? null
}

function KpiCard({ label, value, detail, color, icon }: { label: string; value: string; detail: string; color: string; icon: string }) {
  return (
    <div
      className="bg-white rounded-xl border border-[#E3E8E5] shadow-sm p-5 flex flex-col gap-1"
      style={{ borderTop: `5px solid ${color}` }}
    >
      <p className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-wide text-[#444444]">
        <span className="material-symbols-outlined text-[20px]" style={{ color }}>{icon}</span>
        {label}
      </p>
      <p className="text-[32px] leading-10 font-semibold" style={{ color }}>{value}</p>
      <p className="text-[14px] text-[#444444]">{detail}</p>
    </div>
  )
}

/** Overview: three summary cards and a mini price-level chart, filterable by city. */
export default function OverviewPanel({ dv, onOpen }: { dv: DvData; onOpen?: (page: 'items' | 'cities' | 'big-picture' | 'kharcha') => void }) {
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
      return [{ sl: it.sl_no, name: meta_.short_name, unit: meta_.unit, pct, from, to }]
    })
  }, [dv, city, items, last])
  const riser = movers.reduce((a, b) => (b.pct > a.pct ? b : a))
  const faller = movers.reduce((a, b) => (b.pct < a.pct ? b : a))
  const dearer = movers.filter(m => m.pct > 0).length

  const series: TimeSeries[] = [{ name: 'Pakistan', values: dv.v5.national }]
  if (city !== NATIONAL) series.push({ name: city, values: dv.v5.cities[city], dash: DASH.dashed, color: COLOR.rise })

  const placeUr = city === NATIONAL ? 'پورے پاکستان (17 شہروں)' : urCity(city)
  const lastIdx = lastValue(index) ?? BASE
  const urdu = [
    <>
      جو سامان {urDate(meta.weeks[first])} کو <b>{urRs(BASKET_RS)}</b> کا آتا تھا، وہ {placeUr} میں{' '}
      {urDate(meta.weeks[last])} کو <b>{urRs(indexToRs(lastIdx))}</b> کا ہو گیا ہے
      ({overall >= 0 ? 'اضافہ' : 'کمی'}: {urRs(Math.abs(indexToRs(lastIdx) - BASKET_RS))})۔
    </>,
    `51 میں سے ${dearer} چیزیں مہنگی ہوئیں اور ${movers.length - dearer} سستی ہوئیں یا اتنی ہی رہیں۔`,
    `▲ سب سے زیادہ مہنگا: ${urItem(riser.sl, riser.name)}، ${urRs(riser.from)} سے ${urRs(riser.to)} (${urPerUnit(riser.unit)})، یعنی ${urPct(riser.pct, 0)} اضافہ۔`,
    `▼ سب سے زیادہ سستا: ${urItem(faller.sl, faller.name)}، ${urRs(faller.from)} سے ${urRs(faller.to)} (${urPerUnit(faller.unit)})، یعنی ${urPct(faller.pct, 0)} کمی۔`,
    'نیچے کی لکیر ہر ہفتے کا حال بتاتی ہے: لکیر اوپر جائے تو مہنگائی بڑھی، نیچے آئے تو چیزیں سستی ہوئیں۔ لکیر میں خالی جگہ وہ ہفتہ ہے جب PBS نے ڈیٹا جاری نہیں کیا۔',
    `(1,000 روپے کی مثال میں یہ رقم 51 چیزوں پر برابر برابر خرچ کی گئی ہے۔)`,
  ]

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
          color={COLOR.primary}
          icon="monitoring"
          value={fmtPct(overall)}
          detail={`${place}, ${period}; ${dearer} of ${movers.length} items got dearer`}
        />
        <KpiCard
          label="Biggest riser"
          color={COLOR.riseDark}
          icon="trending_up"
          value={`${riser.name} ${fmtPct(riser.pct, 0)}`}
          detail={`${fmtPkr(riser.from)} → ${fmtPkr(riser.to)} ${perUnit(riser.unit)}, ${place}`}
        />
        <KpiCard
          label="Biggest faller"
          color={COLOR.fall}
          icon="trending_down"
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
        urdu={urdu}
        note={
          onOpen && (
            <span>
              More:{' '}
              <button className="underline" onClick={() => onOpen('items')}>which items changed</button>{' · '}
              <button className="underline" onClick={() => onOpen('cities')}>which cities are dearer</button>{' · '}
              <button className="underline" onClick={() => onOpen('big-picture')}>what drives the rise</button>{' · '}
              <button className="underline urdu" onClick={() => onOpen('kharcha')}>میرا خرچہ: آپ کا ماہانہ بل کتنا بڑھا؟</button>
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
