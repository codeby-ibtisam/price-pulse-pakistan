import { useMemo, useState } from 'react'
import ChartFrame, { DvSelect } from '../dv/ChartFrame'
import BillBridge from '../dv/BillBridge'
import { MonthArea, monthEnds } from '../dv/MonthCharts'
import { COLOR, fmtDate, perUnit, WORD, cap } from '../dv/chartStyle'
import { DvData, Num, itemMap } from '../dv/loadDv'
import { absPct, fmtRs } from '../dv/plain'
import { DeltaPill, PageHero } from '../dv/hero'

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

  const contrib = priced
    .map(l => ({
      name: items.get(l.sl)!.short_name,
      value: Math.round(l.qty * (l.to! - l.from!)),
      details: [`${fmtRs(l.from, 2)} → ${fmtRs(l.to, 2)} ${perUnit(items.get(l.sl)!.unit)}, quantity ${l.qty}`],
    }))
    .sort((x, y) => y.value - x.value)
  const biggestUp = contrib.find(r => r.value > 0)

  // Month-end columns: how much more (or less) the same list cost than in the "before" week.
  const baseBill = monthly[a] ?? 0
  const billMonths = monthEnds(meta.weeks, monthly)
  const billDiffs = billMonths.map(m => (monthly[m.idx] ?? baseBill) - baseBill)
  const rsSigned = (v: number) => (Math.round(v) === 0 ? 'Rs 0' : `${v > 0 ? '+' : '−'}${fmtRs(Math.abs(v))}`)
  const rsTick = (v: number) => (Math.round(v) === 0 ? '0' : `${v > 0 ? '+' : '−'}${Math.abs(v).toLocaleString('en-PK')}`)
  const rsShort = (v: number) => (Math.abs(v) >= 1000 ? `${(Math.abs(v) / 1000).toFixed(1)}k` : Math.abs(v).toFixed(0))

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
    <div className="flex flex-col gap-5">
      <PageHero
        eyebrow={`My monthly bill · ${place} · ${dA} → ${dB}`}
        title={<>Your monthly shopping costs {fmtRs(Math.abs(diff))} {up ? 'more' : 'less'} than on {dA} <DeltaPill value={diffPct} /></>}
        subtitle="An example list for an ordinary household is filled in below. Change any quantity, add items, or pick your city and weeks: everything updates at once."
        right={
          <div className="flex flex-wrap items-end gap-3">
            <DvSelect label="City" value={city} options={cityOptions} onChange={setCity} />
            <DvSelect label="Before (week)" value={from} options={weekOptions} onChange={setFrom} />
            <DvSelect label="Now (week)" value={to} options={weekOptions} onChange={setTo} />
          </div>
        }
        facts={[
          { icon: 'history', value: costFrom, format: v => fmtRs(v), title: 'Bill before', badge: dA, label: 'your list at the old prices', help: 'What your monthly shopping list cost at the prices of the first date.' },
          { icon: 'shopping_cart', value: costTo, format: v => fmtRs(v), title: 'Bill now', badge: dB, label: 'the same list at today’s prices', help: 'The same shopping list at the prices of the second date.' },
          { icon: up ? 'arrow_upward' : 'arrow_downward', value: Math.abs(diff), format: v => `${up ? '▲' : '▼'} ${fmtRs(v)}`, title: up ? 'Extra each month' : 'Saved each month', badge: `${up ? '▲' : '▼'} ${absPct(diffPct)}`, label: `you pay ${up ? 'more' : 'less'} for the same things`, help: 'Bill now minus bill before, for the same list in the same city.', tone: up ? 'bad' : 'good' },
          { icon: 'calendar_month', value: Math.abs(diff) * MONTHS_PER_YEAR, format: v => fmtRs(v), title: up ? 'Extra in a year' : 'Saved in a year', badge: '× 12 months', label: 'if prices stay where they are', help: 'The monthly difference times 12. It assumes prices stay at today’s level.', tone: up ? 'bad' : 'good' },
        ]}
      />

      {/* Basket table */}
      <section className="glass-card p-6 min-w-0">
        <h3 className="text-[18px] leading-6 font-semibold text-ink">My shopping list (one month)</h3>
        <div className="relative overflow-x-auto mt-3">
          <table className="w-full text-[14px] border-collapse">
            <thead>
              <tr className="text-left text-accent border-b border-line">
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
                  <tr key={l.sl} className="border-b border-line">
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
                        className="w-20 border border-line rounded-md px-2 py-1 bg-surface-2 text-ink"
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
                        className="text-ink-2 hover:text-warn"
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
            className="border border-line rounded-lg px-4 py-2 text-[14px] hover:border-accent"
          >
            Reset to the example list
          </button>
        </div>
      </section>
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">

      <ChartFrame
        title={`Your monthly bill was ${fmtRs(costFrom)} on ${dA} and is ${fmtRs(costTo)} on ${dB}`}
        subtitle={`How much more (${WORD.bad}, ▲) or less (${WORD.good}, ▼) the same list cost at the end of each month than on ${dA}, ${place}, PKR`}
        note="Each point = the list priced at the last PBS release of that month (k = thousand rupees). Red area = you pay more than before; green area = less."
        table={{
          columns: ['Month', 'Last release', 'Monthly bill', `Compared with ${dA}`],
          rows: billMonths.map((m, i) => [m.label, fmtDate(m.week), fmtRs(monthly[m.idx]), rsSigned(billDiffs[i])]).reverse(),
        }}
      >
        <MonthArea
          months={billMonths}
          values={billDiffs}
          valueName={`Compared with ${dA}`}
          yLabel={`vs ${dA} (PKR)`}
          tick={rsTick}
          short={rsShort}
          full={rsSigned}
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
          subtitle={`How your bill got from ${dA} to ${dB}: start at 0, each item adds (▲) or takes off (▼) rupees, the dark bar is the total, PKR`}
          note={missing.length
            ? `Not sold in ${city === NATIONAL ? 'Pakistan' : city} in these weeks, so left out of the total: ${missing.map(l => items.get(l.sl)!.short_name).join(', ')}.`
            : `Each step starts where the one above ended. ${cap(WORD.bad)} = this item made your bill go up; light ${WORD.good} = it saved you money. The smallest items are joined into one step.`}
          table={{
            columns: ['Item', 'Change in monthly bill'],
            rows: contrib.map(r => [r.name, `${r.value > 0 ? '+' : r.value < 0 ? '−' : ''}${fmtRs(Math.abs(r.value))}`]),
          }}
        >
          <BillBridge steps={priced.map(l => ({ name: items.get(l.sl)!.short_name, value: l.qty * (l.to! - l.from!), detail: `${fmtRs(l.from, 2)} → ${fmtRs(l.to, 2)} ${perUnit(items.get(l.sl)!.unit)}, quantity ${l.qty}` }))} fromLabel={`Bill on ${dA}`} toLabel={`Bill on ${dB}`} />
        </ChartFrame>
      )}
      </div>
    </div>
  )
}
