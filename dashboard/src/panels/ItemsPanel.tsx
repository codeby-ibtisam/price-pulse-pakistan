import { useMemo, useState } from 'react'
import ChartFrame, { DvSelect } from '../dv/ChartFrame'
import RankedBars, { RankedRow } from '../dv/RankedBars'
import StripPlot, { StripRow } from '../dv/StripPlot'
import CitySpreadBars, { SpreadRow } from '../dv/CitySpreadBars'
import { fmtDate, fmtPct, fmtPkr, pctChange, perUnit, WORD, cap } from '../dv/chartStyle'
import { DvData, itemMap } from '../dv/loadDv'
import { DeltaPill, PageHero } from '../dv/hero'

const ALL = 'all'
const N_JUMPY = 6 // jumpiest items shown as price lines
const N_STEADY = 2 // steadiest items shown next to them for contrast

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
  // each move = change from one real PBS release to the next (missing weeks are not estimated here)
  const movesOf = (sl: number) => {
    const prices = priceOf(sl)
    const out: StripRow['moves'] = []
    let prev: number | null = null
    prices.forEach((p, w) => {
      if (p === null) return
      if (prev !== null && prev > 0) out.push({ week: meta.weeks[w], pct: ((p - prev) / prev) * 100 })
      prev = p
    })
    return out
  }
  const toStrip = (i: (typeof v4Items)[number], kind: StripRow['kind']): StripRow => ({
    name: items.get(i.sl_no)!.short_name,
    moves: movesOf(i.sl_no),
    meanAbs: i.mean_abs_weekly_pct,
    kind,
  })
  const v4Strip: StripRow[] = [
    ...v4Items.slice(0, N_JUMPY).map(i => toStrip(i, 'jumpy')),
    ...v4Items.slice(Math.max(N_JUMPY, v4Items.length - N_STEADY)).map(i => toStrip(i, 'steady')),
  ]
  const v4Title = v4Rows.length
    ? `${v4Rows[0].name} prices jump the most, by ${fmtPct(v4Rows[0].value, 1, false)} a week on average; ${steadyCount} of ${v4Rows.length} items move less than 1%`
    : ''

  // ---------------------------------------------------------------- V8
  const v8Gaps: SpreadRow[] = dv.v8.items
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
    ? `${items.get(v8Top.sl_no)!.short_name} worth Rs 100 in ${v8Top.cheapest_city} costs Rs ${Math.round((100 * v8Top.dearest_price) / v8Top.cheapest_price)} in ${v8Top.dearest_city}`
    : ''

  // ---------------------------------------------------------------- tables
  const v1Table = {
    columns: ['Item', 'Price then → now', 'Change'],
    rows: v1Rows.map(r => [r.name, r.details?.[0] ?? '', fmtPct(r.value)]),
  }
  const v4Table = {
    columns: ['Item', 'Average weekly move', 'Largest single-week move'],
    rows: v4Items.map(i => [items.get(i.sl_no)!.short_name, `±${fmtPct(i.mean_abs_weekly_pct, 1, false)}`, fmtPct(i.max_abs_weekly_pct, 1, false)]),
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
        subtitle={`Change in the national average price from each release to the next: the ${N_JUMPY} jumpiest items (amber, top) and the ${N_STEADY} steadiest (grey, bottom), ${groupText}`}
        controls={groupControl}
        table={v4Table}
        note="Each dot = one week's price change. Dots spread wide = the price jumps around; dots bunched at 0% = steady. ‹ › = a move beyond the edge of the scale."
      >
        <StripPlot rows={v4Strip} />
      </ChartFrame>

      <ChartFrame
        title={v8Title}
        subtitle={`What Rs 100 of each item in its cheapest city costs in its dearest city, week ending ${fmtDate(dv.v8.week)}, ${groupText}`}
        controls={groupControl}
        table={v8Table}
        note="Each item is scaled so its cheapest city = Rs 100, so items sold by the kg, metre or dozen share one scale. Cities where the item is not sold are left out."
      >
        <CitySpreadBars rows={v8Gaps} />
      </ChartFrame>
      </div>
    </div>
  )
}
