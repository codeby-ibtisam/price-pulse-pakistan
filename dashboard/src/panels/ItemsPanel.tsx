import { useMemo, useState } from 'react'
import ChartFrame, { DvSelect } from '../dv/ChartFrame'
import RankedBars, { RankedRow } from '../dv/RankedBars'
import PriceSwing, { SwingRow } from '../dv/PriceSwing'
import PriceCoins, { CoinRow } from '../dv/PriceCoins'
import { fmtDate, fmtPct, fmtPkr, pctChange, perUnit, WORD, cap } from '../dv/chartStyle'
import { DvData, itemMap } from '../dv/loadDv'
import { DeltaPill, PageHero } from '../dv/hero'

const ALL = 'all'
const N_JUMPY = 6 // items with the widest price swing
const N_STEADY = 2 // steadiest items shown under them for contrast

function groupLabel(g: string): string {
  return g === ALL ? 'All groups' : g.charAt(0).toUpperCase() + g.slice(1)
}

/** Items page: V1 (risers and fallers), V4 (volatility), V8 (city price gap). */
export default function ItemsPanel({ dv }: { dv: DvData }) {
  const { meta } = dv
  const items = useMemo(() => itemMap(meta), [meta])
  const lastWeek = meta.weeks.length - 1
  const [from, setFrom] = useState(0)
  const [to, setTo] = useState(lastWeek)
  const [group, setGroup] = useState<string>(ALL)

  const inGroup = (sl: number) => group === ALL || items.get(sl)?.group === group
  const weekOptions = meta.weeks.map((w, i) => ({ value: i, label: fmtDate(w) }))
  const groupOptions = [ALL, ...meta.groups].map(g => ({ value: g, label: groupLabel(g) }))
  const groupText = group === ALL ? 'all 51 items' : `${groupLabel(group).toLowerCase()} items`

  // ---------------------------------------------------------------- V1
  const [a, b] = from <= to ? [from, to] : [to, from]
  const v1Rows: RankedRow[] = useMemo(
    () =>
      dv.v1.items
        .filter(i => inGroup(i.sl_no))
        .map(i => {
          const pa = i.national_avg[a]
          const pb = i.national_avg[b]
          const it = items.get(i.sl_no)!
          return {
            name: it.short_name,
            value: pctChange(pa, pb),
            details: [`${fmtPkr(pa, 2)} → ${fmtPkr(pb, 2)} ${perUnit(it.unit)}`],
          }
        })
        .flatMap(r => (r.value === null ? [] : [{ ...r, value: Math.round(r.value * 10) / 10 }]))
        .sort((x, y) => y.value - x.value),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dv, a, b, group],
  )
  const risers = v1Rows.filter(r => r.value > 0).length
  const fallers = v1Rows.filter(r => r.value < 0).length
  const top = v1Rows[0]
  const bottom = v1Rows[v1Rows.length - 1]
  const v1Title =
    a === b || !top
      ? 'Pick two different weeks to compare prices'
      : `${top.name} rose most (${fmtPct(top.value)}) and ${bottom.name} fell most (${fmtPct(bottom.value)}); ${risers} of ${v1Rows.length} items got dearer`

  // ---------------------------------------------------------------- V4
  const v4Rows: RankedRow[] = dv.v4.items
    .filter(i => inGroup(i.sl_no))
    .map(i => ({
      name: items.get(i.sl_no)!.short_name,
      value: i.mean_abs_weekly_pct,
      details: [`Largest single-week move: ${fmtPct(i.max_abs_weekly_pct, 1, false)}`],
    }))
  const steadyCount = v4Rows.filter(r => r.value < 1).length
  const v4Items = dv.v4.items.filter(i => inGroup(i.sl_no))
  const priceOf = (sl: number) => dv.v1.items.find(i => i.sl_no === sl)?.national_avg ?? []
  // price swing: lowest and highest real PBS price of each item (missing weeks are not estimated here)
  const swingOf = (sl: number, kind: SwingRow['kind']): SwingRow | null => {
    const prices = priceOf(sl)
    let lo = -1, hi = -1, last = -1
    prices.forEach((p, w) => {
      if (p === null || p <= 0) return
      if (lo < 0 || p < prices[lo]!) lo = w
      if (hi < 0 || p > prices[hi]!) hi = w
      last = w
    })
    if (lo < 0) return null
    const it = items.get(sl)!
    return { name: it.short_name, unit: it.unit, low: prices[lo]!, lowWeek: meta.weeks[lo], high: prices[hi]!, highWeek: meta.weeks[hi], now: prices[last]!, kind }
  }
  const swings = v4Items.map(i => swingOf(i.sl_no, 'jumpy')).filter((r): r is SwingRow => r !== null)
    .sort((x, y) => y.high / y.low - x.high / x.low)
  const v4Swing: SwingRow[] = [
    ...swings.slice(0, N_JUMPY),
    ...swings.slice(Math.max(N_JUMPY, swings.length - N_STEADY)).reverse().map(r => ({ ...r, kind: 'steady' as const })),
  ]
  const nSteadyPrice = swings.filter(r => r.high - r.low < 0.005 * r.high).length
  const v4Title = swings.length
    ? `${swings[0].name} cost anywhere from ${fmtPkr(swings[0].low)} to ${fmtPkr(swings[0].high)}, a ${(swings[0].high / swings[0].low).toFixed(1)}× swing; ${nSteadyPrice} item${nSteadyPrice === 1 ? '' : 's'} never changed price`
    : ''

  // ---------------------------------------------------------------- V8
  const v8Gaps: CoinRow[] = dv.v8.items
    .filter(i => inGroup(i.sl_no) && i.cheapest_price > 0)
    .map(i => ({
      name: items.get(i.sl_no)!.short_name,
      cheapCity: i.cheapest_city, cheapPrice: i.cheapest_price,
      dearCity: i.dearest_city, dearPrice: i.dearest_price,
      unit: items.get(i.sl_no)!.unit,
    }))
    .sort((x, y) => y.dearPrice / y.cheapPrice - x.dearPrice / x.cheapPrice)
  const v8Top = dv.v8.items.find(i => inGroup(i.sl_no))
  const v8Title = v8Top
    ? `${items.get(v8Top.sl_no)!.short_name} costs ${(v8Top.dearest_price / v8Top.cheapest_price).toFixed(1)} times as much in ${v8Top.dearest_city} as in ${v8Top.cheapest_city}`
    : ''

  // ---------------------------------------------------------------- tables
  const v1Table = {
    columns: ['Item', 'Price then → now', 'Change'],
    rows: v1Rows.map(r => [r.name, r.details?.[0] ?? '', fmtPct(r.value)]),
  }
  const v4Table = {
    columns: ['Item', 'Lowest price', 'Highest price', 'Now', 'Swing (highest ÷ lowest)'],
    rows: swings.map(r => [r.name, `${fmtPkr(r.low, 2)} (${fmtDate(r.lowWeek)})`, `${fmtPkr(r.high, 2)} (${fmtDate(r.highWeek)})`, fmtPkr(r.now, 2), `${(r.high / r.low).toFixed(2)}×`]),
    numeric: [3, 4],
  }
  const v8Table = {
    columns: ['Item', 'Cheapest city', 'Cheapest price', 'Dearest city', 'Dearest price', 'Dearest ÷ cheapest'],
    rows: v8Gaps.map(g => [g.name, g.cheapCity, fmtPkr(g.cheapPrice, 2), g.dearCity, fmtPkr(g.dearPrice, 2), `${(g.dearPrice / g.cheapPrice).toFixed(2)}×`]),
    numeric: [2, 4, 5],
  }

  const groupControl = <DvSelect label="Item group" value={group} options={groupOptions} onChange={setGroup} />

  const v8Name = v8Top ? items.get(v8Top.sl_no)!.short_name : ''
  return (
    <div className="flex flex-col gap-5">
      <PageHero
        eyebrow={`Items · ${fmtDate(meta.weeks[a])} – ${fmtDate(meta.weeks[b])} · ${groupText}`}
        title={top && a !== b
          ? <>{risers} of {v1Rows.length} essentials got dearer; {top.name} rose most <DeltaPill value={top.value} /></>
          : 'Pick two different weeks to compare prices'}
        subtitle={bottom && bottom.value < 0
          ? <>Biggest fall: <b className="text-white">{bottom.name}</b> ({fmtPct(bottom.value)}). Below: which items moved, which jump around every week, and where the same item costs much more.</>
          : 'Below: which items moved, which jump around every week, and where the same item costs much more.'}
        facts={[
          { icon: 'trending_up', value: risers, title: 'Got dearer', badge: `of ${risers + fallers} items`, label: 'items that cost more than on the start date', help: 'Items whose price is higher now than at the start of the chosen period.', tone: 'bad' },
          { icon: 'trending_down', value: fallers, title: 'Got cheaper', badge: `of ${risers + fallers} items`, label: 'items that cost less than on the start date', help: 'Items whose price is lower now than at the start of the chosen period.', tone: 'good' },
          { icon: 'bolt', value: v4Rows[0]?.name ?? '–', title: 'Jumps most', badge: v4Rows[0] ? `±${fmtPct(v4Rows[0].value, 1, false)} a week` : undefined, label: 'least predictable price', help: 'Average size of the week-to-week change, up or down. A big number means the price is hard to plan for.', tone: 'warn' },
          { icon: 'compare_arrows', value: v8Name || '–', title: 'Biggest city gap', badge: v8Top ? `${(v8Top.dearest_price / v8Top.cheapest_price).toFixed(1)}× in ${v8Top.dearest_city}` : undefined, label: v8Top ? `dearest city vs ${v8Top.cheapest_city}` : 'biggest city gap', help: 'The item whose price differs most between its cheapest and its dearest city in the latest release.' },
        ]}
      />
      <ChartFrame
        title={v1Title}
        subtitle={`Change in national average price, ${fmtDate(meta.weeks[a])} to ${fmtDate(meta.weeks[b])}, ${groupText}, %`}
        controls={
          <>
            <DvSelect label="From week" value={from} options={weekOptions} onChange={setFrom} />
            <DvSelect label="To week" value={to} options={weekOptions} onChange={setTo} />
            {groupControl}
          </>
        }
        table={v1Table}
        note={
          <>
            {cap(WORD.bad)} bars: price went up ({risers}). {cap(WORD.good)} bars: price went down ({fallers}). Each item is compared with
            its own earlier price, so items sold in different units can be ranked together.
          </>
        }
      >
        <RankedBars rows={v1Rows} xLabel="Change in price (%)" formatValue={v => fmtPct(v)} diverging />
      </ChartFrame>
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">

      <ChartFrame
        title={v4Title}
        subtitle={`Lowest and highest national average price of each item, PKR, 23 Oct 2025 – ${fmtDate(meta.weeks[meta.weeks.length - 1])}: the ${N_JUMPY} widest swings and the ${N_STEADY} steadiest, ${groupText}`}
        controls={groupControl}
        table={v4Table}
        note="Each bar starts at Rs 0. The coloured part = every price the item had; × swing = highest ÷ lowest, so items in different units compare fairly. The table lists all items."
      >
        <PriceSwing rows={v4Swing} />
      </ChartFrame>

      <ChartFrame
        title={v8Title}
        subtitle={`How many times its cheapest-city price each item costs in its dearest city, week ending ${fmtDate(dv.v8.week)}, ${groupText}`}
        controls={groupControl}
        table={v8Table}
        note="Each row counts in its own coins (1 coin = the cheapest city's price), so items sold by the kg, metre or dozen compare fairly. Cities where the item is not sold are left out."
      >
        <PriceCoins rows={v8Gaps} />
      </ChartFrame>
      </div>
    </div>
  )
}
