import { useMemo, useState } from 'react'
import ChartFrame, { DvSelect } from '../dv/ChartFrame'
import RankedBars, { RankedRow } from '../dv/RankedBars'
import TimeLine from '../dv/TimeLine'
import PlainBox from '../dv/PlainBox'
import { COLOR, fmtDate, perUnit } from '../dv/chartStyle'
import { DvData, Num, itemMap } from '../dv/loadDv'
import { absPct, fmtRs } from '../dv/plain'

const NATIONAL = 'national'
const MONTHS_PER_YEAR = 12
const MAX_QTY = 999

/**
 * Example monthly shopping list for an ordinary household (item sl_no -> quantity
 * in PBS units). Only a starting point: the reader changes every number.
 */
const DEFAULT_BASKET: [number, number][] = [
  [1, 2], // wheat flour, 2 bags of 20 kg
  [2, 5], // basmati rice, kg
  [7, 4], // chicken, kg
  [8, 30], // fresh milk, litres
  [9, 4], // curd, kg
  [11, 4], // eggs, dozen
  [15, 4], // ghee 1 kg pouch
  [17, 2], // masoor daal, kg
  [20, 2], // gram daal, kg
  [21, 6], // potatoes, kg
  [22, 5], // onions, kg
  [23, 4], // tomatoes, kg
  [24, 5], // sugar, kg
  [29, 4], // tea leaves 190 g
  [26, 1], // salt
  [45, 4], // washing soap
  [51, 4], // toilet soap
  [49, 1], // LPG cylinder
]

/** PBS unit -> word for one unit when counting. */
const COUNT_UNIT: Record<string, string> = {
  '20 Kg': 'bags (20 kg)',
  '1 Kg': 'kg',
  Each: 'pcs',
  '1 Ltr': 'litres',
  '1 Dozen': 'dozen',
  'Per Plate': 'plates',
  'Per Cup': 'cups',
  '1 mtr': 'metres',
  Pair: 'pairs',
  'Per Unit': 'units',
  MMBTU: 'MMBTU',
  '40 Kg': 'maunds (40 kg)',
  'Per Litre': 'litres',
  'Per Minute': 'minutes',
}

interface Line {
  sl: number
  qty: number
  from: number | null
  to: number | null
}

/** "My Monthly Bill": the reader's own monthly basket, priced at two weeks and over time. */
export default function MyBillPanel({ dv }: { dv: DvData }) {
  const { meta } = dv
  const items = useMemo(() => itemMap(meta), [meta])
  const lastWeek = meta.weeks.length - 1
  const [city, setCity] = useState<string>(NATIONAL)
  const [from, setFrom] = useState(0)
  const [to, setTo] = useState(lastWeek)
  const [basket, setBasket] = useState<Map<number, number>>(() => new Map(DEFAULT_BASKET))

  const cityIdx = dv.v3.cities.indexOf(city)
  const priceSeries = (sl: number): Num[] => {
    const it = dv.v3.items.find(i => i.sl_no === sl)!
    return city === NATIONAL ? it.national_avg : it.prices.map(w => w[cityIdx])
  }
  const [a, b] = from <= to ? [from, to] : [to, from]

  const lines: Line[] = [...basket.entries()].map(([sl, qty]) => {
    const s = priceSeries(sl)
    return { sl, qty, from: s[a], to: s[b] }
  })
  // Only items priced in both weeks count; the rest are listed as not available.
  const priced = lines.filter(l => l.qty > 0 && l.from !== null && l.to !== null)
  const missing = lines.filter(l => l.qty > 0 && (l.from === null || l.to === null))
  const costFrom = priced.reduce((s, l) => s + l.qty * l.from!, 0)
  const costTo = priced.reduce((s, l) => s + l.qty * l.to!, 0)
  const diff = costTo - costFrom
  const diffPct = costFrom > 0 ? (diff / costFrom) * 100 : 0

  // Monthly bill in every release, for the items priced in both chosen weeks.
  const monthly: Num[] = meta.weeks.map((_, w) => {
    let total = 0
    for (const l of priced) {
      const p = priceSeries(l.sl)[w]
      if (p === null) return null
      total += l.qty * p
    }
    return priced.length ? Math.round(total) : null
  })

  const contrib: RankedRow[] = priced
    .map(l => ({
      name: items.get(l.sl)!.short_name,
      value: Math.round(l.qty * (l.to! - l.from!)),
      details: [`${fmtRs(l.from, 2)} → ${fmtRs(l.to, 2)} ${perUnit(items.get(l.sl)!.unit)}, quantity ${l.qty}`],
    }))
    .sort((x, y) => y.value - x.value)
  const biggestUp = contrib.find(r => r.value > 0)
  const biggestDown = [...contrib].reverse().find(r => r.value < 0)

  const place = city === NATIONAL ? 'Pakistan (average of 17 cities)' : city
  const dA = fmtDate(meta.weeks[a])
  const dB = fmtDate(meta.weeks[b])
  const up = diff >= 0

  const setQty = (sl: number, qty: number) =>
    setBasket(prev => new Map(prev).set(sl, Math.max(0, Math.min(MAX_QTY, Number.isFinite(qty) ? qty : 0))))
  const remove = (sl: number) =>
    setBasket(prev => {
      const next = new Map(prev)
      next.delete(sl)
      return next
    })

  const cityOptions = [
    { value: NATIONAL, label: 'Pakistan (all 17 cities)' },
    ...meta.cities.map(c => ({ value: c.city, label: c.city })),
  ]
  const weekOptions = meta.weeks.map((w, i) => ({ value: i, label: fmtDate(w) }))
  const addOptions = [
    { value: 0, label: '+ Add another item' },
    ...meta.items.filter(i => !basket.has(i.sl_no)).map(i => ({ value: i.sl_no, label: i.short_name })),
  ]

  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-3">
        <p className="text-[16px] leading-6 text-black max-w-[900px]">
          Enter what your household buys in a month and see what the same shopping cost before and what it costs now.
          An example for an ordinary household is filled in below: change any quantity, or set it to 0.
        </p>
        <div className="dv-controls flex flex-wrap items-end gap-4">
          <DvSelect label="City" value={city} options={cityOptions} onChange={setCity} />
          <DvSelect label="Before (week)" value={from} options={weekOptions} onChange={setFrom} />
          <DvSelect label="Now (week)" value={to} options={weekOptions} onChange={setTo} />
        </div>
      </section>

      {/* Result cards */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4" aria-label="Summary">
        <div className="bg-white rounded-xl border border-[#E3E8E5] shadow-sm p-5" style={{ borderTop: `5px solid ${COLOR.primary}` }}>
          <p className="text-[12px] font-semibold uppercase tracking-wide text-[#444444]">Before: {dA}</p>
          <p className="text-[32px] leading-10 font-semibold text-[#0B3D2E]">{fmtRs(costFrom)}</p>
          <p className="text-[14px] text-[#444444]">monthly bill</p>
        </div>
        <div className="bg-white rounded-xl border border-[#E3E8E5] shadow-sm p-5" style={{ borderTop: `5px solid ${COLOR.primary}` }}>
          <p className="text-[12px] font-semibold uppercase tracking-wide text-[#444444]">Now: {dB}</p>
          <p className="text-[32px] leading-10 font-semibold text-[#0B3D2E]">{fmtRs(costTo)}</p>
          <p className="text-[14px] text-[#444444]">monthly bill</p>
        </div>
        <div
          className="bg-white rounded-xl border border-[#E3E8E5] shadow-sm p-5"
          style={{ borderTop: `5px solid ${up ? COLOR.riseDark : COLOR.fall}` }}
        >
          <p className="text-[12px] font-semibold uppercase tracking-wide text-[#444444]">Difference</p>
          <p className="text-[32px] leading-10 font-semibold" style={{ color: up ? COLOR.riseDark : COLOR.fall }}>
            {up ? '▲' : '▼'} {fmtRs(Math.abs(diff))} {up ? 'more' : 'less'}
          </p>
          <p className="text-[14px] text-[#444444]">
            every month ({absPct(diffPct)} {up ? 'rise' : 'fall'}); about {fmtRs(Math.abs(diff) * MONTHS_PER_YEAR)} a year
          </p>
        </div>
      </section>

      <PlainBox
        title="In simple words"
        lines={[
          <>
            At {city === NATIONAL ? 'average Pakistan prices' : `${city} prices`}, this shopping cost <b>{fmtRs(costFrom)}</b> on {dA}{' '}
            and costs <b>{fmtRs(costTo)}</b> on {dB}.
          </>,
          `So you pay ${fmtRs(Math.abs(diff))} ${up ? 'more' : 'less'} every month (a ${absPct(diffPct)} ${up ? 'rise' : 'fall'}).`,
          biggestUp ? `▲ ${biggestUp.name} added the most: ${fmtRs(biggestUp.value)} more a month.` : '',
          biggestDown ? `▼ ${biggestDown.name} saved the most: ${fmtRs(Math.abs(biggestDown.value))} less a month.` : '',
          missing.length
            ? `Not sold in ${city === NATIONAL ? 'Pakistan' : city} in these weeks, so left out of the total: ${missing.map(l => items.get(l.sl)!.short_name).join(', ')}.`
            : '',
        ]}
      />

      {/* Basket table */}
      <section className="bg-white rounded-xl border border-[#E3E8E5] shadow-sm p-6">
        <h3 className="text-[18px] leading-6 font-semibold text-[#0B3D2E]">My shopping list (one month)</h3>
        <div className="overflow-x-auto mt-3">
          <table className="w-full text-[14px] border-collapse">
            <thead>
              <tr className="text-left text-[#0B5D44] border-b border-[#9DBFAF]">
                <th className="py-2 pr-3 font-semibold">Item</th>
                <th className="py-2 pr-3 font-semibold">Quantity</th>
                <th className="py-2 pr-3 font-semibold">Price before</th>
                <th className="py-2 pr-3 font-semibold">Price now</th>
                <th className="py-2 pr-3 font-semibold">Change per month</th>
                <th className="py-2 font-semibold"><span className="sr-only">Remove</span></th>
              </tr>
            </thead>
            <tbody>
              {lines.map(l => {
                const it = items.get(l.sl)!
                const ok = l.from !== null && l.to !== null
                const d = ok ? l.qty * (l.to! - l.from!) : 0
                return (
                  <tr key={l.sl} className="border-b border-[#E3E8E5]">
                    <td className="py-1 pr-3">{it.short_name}</td>
                    <td className="py-1 pr-3 whitespace-nowrap">
                      <input
                        type="number"
                        min={0}
                        max={MAX_QTY}
                        step="any"
                        aria-label={`Quantity of ${it.short_name}`}
                        value={l.qty}
                        onChange={e => setQty(l.sl, parseFloat(e.target.value))}
                        className="w-20 border border-[#9DBFAF] rounded-md px-2 py-1 bg-[#F7FBF9] text-black"
                      />{' '}
                      {COUNT_UNIT[it.unit.trim()] ?? it.unit}
                    </td>
                    <td className="py-1 pr-3">{ok ? `${fmtRs(l.from)} ${perUnit(it.unit)}` : 'not available'}</td>
                    <td className="py-1 pr-3">{ok ? `${fmtRs(l.to)} ${perUnit(it.unit)}` : 'not available'}</td>
                    <td className="py-1 pr-3 font-semibold" style={{ color: d > 0 ? COLOR.riseDark : d < 0 ? COLOR.fall : undefined }}>
                      {ok && l.qty > 0 ? `${d > 0 ? '▲' : d < 0 ? '▼' : ''} ${fmtRs(Math.abs(d))}` : '–'}
                    </td>
                    <td className="py-1">
                      <button
                        onClick={() => remove(l.sl)}
                        className="text-[#444444] hover:text-[#9A3F0A]"
                        title="Remove"
                        aria-label={`Remove ${it.short_name}`}
                      >
                        <span className="material-symbols-outlined text-[20px]">close</span>
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <div className="mt-4 flex flex-wrap gap-4 items-end">
          <DvSelect label="Add item" value={0} options={addOptions} onChange={sl => sl && setQty(sl, 1)} />
          <button
            onClick={() => setBasket(new Map(DEFAULT_BASKET))}
            className="border border-[#9DBFAF] rounded-lg px-4 py-2 text-[14px] hover:border-[#0B5D44]"
          >
            Reset to the example list
          </button>
        </div>
      </section>

      <ChartFrame
        title={`Your monthly bill was ${fmtRs(costFrom)} on ${dA} and is ${fmtRs(costTo)} on ${dB}`}
        subtitle={`Cost of the same shopping list at each week's prices, ${place}, PKR`}
        plain={[
          'Each dot shows what your monthly shopping would have cost at that week\'s prices.',
          'Line goes up = bill went up; line goes down = bill went down. A dotted gap = a week PBS published no data.',
        ]}
      >
        <TimeLine
          series={[{ name: 'Monthly bill', values: monthly }]}
          weeks={meta.weeks}
          yLabel="Monthly bill (PKR)"
          formatValue={v => v.toLocaleString('en-PK')}
          height={320}
        />
      </ChartFrame>

      {contrib.length > 0 && (
        <ChartFrame
          title={
            biggestUp
              ? `${biggestUp.name} pushed your bill up the most (${fmtRs(biggestUp.value)} a month)`
              : 'No item in your list made the bill go up'
          }
          subtitle={`Change in the monthly bill caused by each item, ${dA} to ${dB}, PKR`}
          plain={[
            'Dark orange bar = this item made your bill go up. Light teal bar = this item saved you money.',
            'The longer the bar, the bigger the effect. The change depends on the quantities you entered.',
          ]}
        >
          <RankedBars
            rows={contrib}
            xLabel="Change in monthly bill (PKR)"
            formatValue={v => `${v > 0 ? '+' : ''}${v.toLocaleString('en-PK')}`}
            diverging
          />
        </ChartFrame>
      )}
    </div>
  )
}
