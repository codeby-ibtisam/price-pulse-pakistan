import { useMemo, useState } from 'react'
import ChartFrame, { DvSelect } from '../dv/ChartFrame'
import RankedBars, { RankedRow } from '../dv/RankedBars'
import PriceLines, { PriceLineCard } from '../dv/PriceLines'
import GapDumbbell, { GapRow } from '../dv/GapDumbbell'
import { fmtDate, fmtPct, fmtPkr, pctChange, perUnit } from '../dv/chartStyle'
import { DvData, itemMap } from '../dv/loadDv'
import { absPct, fmtRs } from '../dv/plain'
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
  const toCard = (i: (typeof v4Items)[number], kind: PriceLineCard['kind']): PriceLineCard => {
    const it = items.get(i.sl_no)!
    return {
      name: it.short_name,
      prices: priceOf(i.sl_no),
      note: `moves ±${fmtPct(i.mean_abs_weekly_pct, 1, false)} a week on average`,
      unit: perUnit(it.unit),
      kind,
    }
  }
  const v4Cards: PriceLineCard[] = [
    ...v4Items.slice(0, N_JUMPY).map(i => toCard(i, 'jumpy')),
    ...v4Items.slice(Math.max(N_JUMPY, v4Items.length - N_STEADY)).map(i => toCard(i, 'steady')),
  ]
  const v4Title = v4Rows.length
    ? `${v4Rows[0].name} prices jump the most, by ${fmtPct(v4Rows[0].value, 1, false)} a week on average; ${steadyCount} of ${v4Rows.length} items move less than 1%`
    : ''

  // ---------------------------------------------------------------- V8
  const v8Gaps: GapRow[] = dv.v8.items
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

  // ---------------------------------------------------------------- plain language
  const groupWord = group === ALL ? 'all 51 items' : `${groupLabel(group).toLowerCase()}`
  const v1Plain =
    a === b || !top
      ? ['Pick two different weeks above to compare prices.']
      : [
          `Between ${fmtDate(meta.weeks[a])} and ${fmtDate(meta.weeks[b])}, ${risers} of ${v1Rows.length} items (${groupWord}) got dearer and ${fallers} got cheaper.`,
          top.value > 0 ? `▲ ${top.name} rose the most: something that cost Rs 100 before now costs ${fmtRs(100 + top.value)}.` : '',
          bottom.value < 0 ? `▼ ${bottom.name} fell the most: Rs 100 worth before now costs ${fmtRs(100 + bottom.value)}.` : '',
          'Red bar = price went up (to the right). Green bar = price went down (to the left). The longer the bar, the bigger the change.',
          'Each item is compared with its own earlier price, so items sold by the kg, litre or dozen can be ranked together.',
        ]
  const v4Plain = v4Rows.length
    ? [
        `${v4Rows[0].name} prices jump around the most: ${absPct(v4Rows[0].value)} a week on average, so Rs 100 worth changes by about ${fmtRs(v4Rows[0].value)} from one week to the next.`,
        `${steadyCount} of ${v4Rows.length} items change by less than 1% a week: their prices barely move.`,
        'A zig-zag line = you cannot count on the price, it changes every week. A flat line = a steady price.',
      ]
    : []
  const v8Plain = v8Top
    ? [
        `${items.get(v8Top.sl_no)!.short_name} costs ${fmtRs(v8Top.dearest_price)} in ${v8Top.dearest_city} but ${fmtRs(v8Top.cheapest_price)} in ${v8Top.cheapest_city} (${perUnit(items.get(v8Top.sl_no)!.unit)}): ${(v8Top.dearest_price / v8Top.cheapest_price).toFixed(1)} times as much.`,
        'Green dot = cheapest city, red dot = dearest city. The further apart the dots, the more where you live matters.',
        `These are prices for the week ending ${fmtDate(dv.v8.week)}. Cities that do not sell the item are left out.`,
      ]
    : []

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
          { icon: 'trending_up', value: risers, label: 'items got dearer', tone: 'bad' },
          { icon: 'trending_down', value: fallers, label: 'items got cheaper', tone: 'good' },
          { icon: 'bolt', value: v4Rows[0]?.name ?? '–', label: v4Rows[0] ? `jumps most: ${fmtPct(v4Rows[0].value, 1, false)} a week` : 'jumps most', tone: 'warn' },
          { icon: 'compare_arrows', value: v8Name || '–', label: v8Top ? `${(v8Top.dearest_price / v8Top.cheapest_price).toFixed(1)}× dearer in ${v8Top.dearest_city}` : 'biggest city gap' },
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
        plain={v1Plain}
        note={
          <>
            Red bars: price went up ({risers}). Green bars: price went down ({fallers}). Each item is compared with
            its own earlier price, so items sold in different units can be ranked together.
          </>
        }
      >
        <RankedBars rows={v1Rows} xLabel="Change in price (%)" formatValue={v => fmtPct(v)} diverging />
      </ChartFrame>
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">

      <ChartFrame
        title={v4Title}
        subtitle={`National average price at each of the ${meta.weeks.length} releases: the ${N_JUMPY} jumpiest items (amber) and the ${N_STEADY} steadiest (grey), ${groupText}`}
        controls={groupControl}
        plain={v4Plain}
        note="Each card has its own rupee scale (low and high price written under it). The ± figure is the average weekly move, up or down."
      >
        <PriceLines cards={v4Cards} />
      </ChartFrame>

      <ChartFrame
        title={v8Title}
        subtitle={`Cheapest and dearest city for each item, week ending ${fmtDate(dv.v8.week)}, ${groupText}`}
        controls={groupControl}
        plain={v8Plain}
        note="2.0× means the dearest city charges twice the cheapest city's price. Cities where the item is not sold are left out."
      >
        <GapDumbbell rows={v8Gaps} />
      </ChartFrame>
      </div>
    </div>
  )
}
