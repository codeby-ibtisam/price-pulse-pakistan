import { useMemo, useState } from 'react'
import ChartFrame, { DvSelect } from '../dv/ChartFrame'
import DateHeatmap, { HeatRow } from '../dv/DateHeatmap'
import CityMap, { diffText } from '../dv/CityMap'
import { DotRow } from '../dv/DotPlot'
import RankedBars, { RankedRow } from '../dv/RankedBars'
import { fmtDate, fmtPkr, perUnit } from '../dv/chartStyle'
import { DvData, itemMap } from '../dv/loadDv'
import { fmtRs, indexToRs } from '../dv/plain'
import { DeltaPill, PageHero } from '../dv/hero'

const NATIONAL = 100
const DEFAULT_ITEM = 1 // wheat flour

function relText(v: number): string {
  const diff = v - NATIONAL
  if (Math.abs(diff) < 0.5) return 'at the national level'
  return `${Math.abs(diff).toFixed(0)}% ${diff > 0 ? 'above' : 'below'} the national level`
}

/** Lower-case the first letter unless the first word is an acronym (e.g. IRRI, LPG). */
function lowerFirst(s: string): string {
  return /^[A-Z]{2}/.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1)
}

/** Cities page: V2 (city price level), V3 (one item across cities), V7 (heatmap). */
export default function CitiesPanel({ dv }: { dv: DvData }) {
  const { meta } = dv
  const items = useMemo(() => itemMap(meta), [meta])
  const lastWeek = meta.weeks.length - 1
  const [week, setWeek] = useState(lastWeek)
  const [itemNo, setItemNo] = useState(DEFAULT_ITEM)

  const weekOptions = meta.weeks.map((w, i) => ({ value: i, label: fmtDate(w) })).reverse()
  const itemOptions = [...meta.items]
    .sort((a, b) => a.short_name.localeCompare(b.short_name))
    .map(i => ({ value: i.sl_no, label: i.short_name }))
  const weekText = fmtDate(meta.weeks[week])

  // ---------------------------------------------------------------- V2
  const v2Rows: DotRow[] = dv.v2.cities
    .map(c => ({
      name: c.city,
      value: c.relative[week],
      details: [c.province, c.relative[week] === null ? '' : relText(c.relative[week]!)],
    }))
    .sort((a, b) => (b.value ?? -Infinity) - (a.value ?? -Infinity))
  // bars: % above (red) or below (green) the national average
  const mapCities = dv.v2.cities.map(c => {
    const v = c.relative[week]
    return { name: c.city, province: c.province, diff: v === null ? null : Math.round((v - NATIONAL) * 10) / 10 }
  })
  const v2Top = v2Rows[0]
  const v2Bottom = v2Rows[v2Rows.length - 1]
  const v2Title =
    v2Top?.value != null && v2Bottom?.value != null
      ? `${v2Top.name} is the dearest city (${relText(v2Top.value)}) and ${v2Bottom.name} the cheapest (${relText(v2Bottom.value)})`
      : ''

  // ---------------------------------------------------------------- V3
  const item = items.get(itemNo)!
  const v3Item = dv.v3.items.find(i => i.sl_no === itemNo)!
  const prices = v3Item.prices[week]
  const national = v3Item.national_avg[week]
  const sold = dv.v3.cities.map((c, ci) => ({ city: c, price: prices[ci] })).filter(p => p.price !== null) as {
    city: string; price: number
  }[]
  sold.sort((a, b) => b.price - a.price)
  const dearest = sold[0]
  const cheapest = sold[sold.length - 1]
  const v3Rows: DotRow[] = dv.v3.cities
    .map((c, ci) => {
      const p = prices[ci]
      const isEnd = p !== null && (c === dearest?.city || c === cheapest?.city)
      return {
        name: c,
        value: p,
        label: isEnd ? fmtPkr(p) : undefined,
        details: p !== null && national ? [`${relText((p / national) * 100)}`] : [],
      }
    })
    .sort((a, b) => (b.value ?? -Infinity) - (a.value ?? -Infinity))
  const v3Bars: RankedRow[] = v3Rows.flatMap(r => (r.value === null ? [] : [{ name: r.name, value: r.value, details: r.details }]))
  const notSold = v3Rows.filter(r => r.value === null).length
  const v3Title =
    dearest && cheapest
      ? `${dearest.city} pays ${(((dearest.price - cheapest.price) / cheapest.price) * 100).toFixed(0)}% more than ${cheapest.city} for ${lowerFirst(item.short_name)}`
      : `${item.short_name} is not sold in any city this week`

  // ---------------------------------------------------------------- V7
  const heatRows: HeatRow[] = dv.v7.rows.map(r => ({ name: r.city, group: r.province, values: r.relative }))
  const provinceStats = useMemo(() => {
    const byProv = new Map<string, number[]>()
    dv.v7.rows.forEach(r =>
      r.relative.forEach(v => {
        if (v === null) return
        byProv.set(r.province, [...(byProv.get(r.province) ?? []), v])
      }),
    )
    return [...byProv.entries()]
      .map(([prov, vals]) => ({
        prov,
        above: vals.filter(v => v > NATIONAL).length / vals.length,
      }))
      .sort((a, b) => b.above - a.above)
  }, [dv])
  const always = dv.v7.rows.filter(r => r.relative.every(v => v === null || v > NATIONAL)).map(r => r.city)
  const lowest = provinceStats[provinceStats.length - 1]
  const lowestText = `${lowest.prov} cities are dearer than the national level in only ${Math.round(lowest.above * 100)}% of city-weeks`
  const v7Title = always.length
    ? `${always.length} of ${dv.v7.rows.length} cities, ${always.slice(0, 2).join(' and ')} among them, are dearer than the national level in every release; ${lowestText.replace(' than the national level', '')}`
    : `${provinceStats[0].prov} cities are dearer than the national level in ${Math.round(provinceStats[0].above * 100)}% of city-weeks; ${lowestText}`

  // ---------------------------------------------------------------- plain language
  const v2Plain =
    v2Top?.value != null && v2Bottom?.value != null
      ? [
          `A basket that costs Rs 1,000 at the national average costs about ${fmtRs(indexToRs(v2Top.value))} in ${v2Top.name}: the dearest city.`,
          `${v2Bottom.name} is the cheapest city, where the same basket costs about ${fmtRs(indexToRs(v2Bottom.value))}.`,
          'Each dot is a city on the map of Pakistan. Red dots are dearer than the national average, green dots are cheaper; the darker the dot, the bigger the gap.',
          'The ▲/▼ number next to each city says how much dearer or cheaper it is, in %.',
          `This is the week ending ${weekText}; change the week above to see another.`,
        ]
      : []
  const v3Plain =
    dearest && cheapest
      ? [
          `${item.short_name} is dearest in ${dearest.city} (${fmtRs(dearest.price)}) and cheapest in ${cheapest.city} (${fmtRs(cheapest.price)}), ${perUnit(item.unit)}.`,
          `That is a gap of ${fmtRs(dearest.price - cheapest.price)}. The national average is ${fmtRs(national)} (dashed line): red bars are above it, green bars below.`,
          notSold > 0 ? `${notSold} ${notSold === 1 ? 'city does' : 'cities do'} not sell this item this week, so no bar is shown there (this is not a zero price).` : '',
          'Pick any item above to see where it is cheapest.',
        ]
      : [`${item.short_name} was not sold in any city this week.`]
  const cityMean = dv.v7.rows
    .map(r => {
      const vals = r.relative.filter((v): v is number => v !== null)
      return { city: r.city, mean: vals.reduce((x, y) => x + y, 0) / vals.length }
    })
    .sort((x, y) => y.mean - x.mean)
  const v7Plain = [
    'Each row is a city and each box is a week. Red = dearer than the national average, green = cheaper, almost white = about the same. The darker the colour, the bigger the difference.',
    `The reddest row is ${cityMean[0].city} (dearest over the whole period) and the greenest is ${cityMean[cityMean.length - 1].city} (cheapest).`,
    always.length ? `${always.length} cities (${always.join(', ')}) were dearer than the national average in every week.` : '',
    `${lowest.prov} cities were dearer than the national average in only ${Math.round(lowest.above * 100)}% of weeks.`,
    'Striped columns are weeks when PBS published no data; their colour is estimated from the weeks either side.',
  ]

  const weekControl = <DvSelect label="Week" value={week} options={weekOptions} onChange={setWeek} />

  const aboveNow = v2Rows.filter(r => r.value !== null && r.value > NATIONAL).length
  return (
    <div className="flex flex-col gap-5">
      <PageHero
        eyebrow={`Cities · 17 cities in 5 regions · week ending ${weekText}`}
        title={v2Top?.value != null && v2Bottom?.value != null
          ? <>{v2Top.name} is the dearest city <DeltaPill value={v2Top.value - NATIONAL} />{' '}and {v2Bottom.name} the cheapest <DeltaPill value={v2Bottom.value - NATIONAL} /></>
          : 'How each city compares with the national price level'}
        subtitle={v2Top?.value != null && v2Bottom?.value != null
          ? <>A basket worth <b className="text-white">Rs 1,000</b> at the national average costs about <b className="text-[#9A6200]">{fmtRs(indexToRs(v2Top.value))}</b> in {v2Top.name} and <b className="text-[#1E7B45]">{fmtRs(indexToRs(v2Bottom.value))}</b> in {v2Bottom.name}.</>
          : undefined}
        facts={[
          { icon: 'arrow_upward', value: aboveNow, label: 'cities dearer than national', tone: 'bad' },
          { icon: 'arrow_downward', value: v2Rows.filter(r => r.value !== null).length - aboveNow, label: 'cities cheaper or equal', tone: 'good' },
          { icon: 'push_pin', value: always.length, label: 'cities dearer every week', tone: 'warn' },
          { icon: 'map', value: lowest.prov, label: `cheapest region (${Math.round(lowest.above * 100)}% of weeks dearer)` },
        ]}
      />
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
      <ChartFrame
        title={v2Title}
        subtitle={`Where each city stands against the national average, %, week ending ${weekText}`}
        controls={weekControl}
        plain={v2Plain}
        note="Each item's city price is divided by its national average and the results are averaged, so a rupee-heavy item cannot dominate. Items not sold in a city are left out."
      >
        <CityMap cities={mapCities} />
      </ChartFrame>

      <ChartFrame
        title={v3Title}
        subtitle={`Price of ${item.description} (${item.unit}) in each city, PKR, week ending ${weekText}`}
        controls={
          <>
            <DvSelect label="Item" value={itemNo} options={itemOptions} onChange={setItemNo} />
            {weekControl}
          </>
        }
        plain={v3Plain}
        note={
          <>
            Dashed line: national average ({fmtPkr(national, 2)}).
            {notSold > 0 && ` ${notSold} ${notSold === 1 ? 'city does' : 'cities do'} not sell this item this week.`}
          </>
        }
      >
        <RankedBars
          rows={v3Bars}
          xLabel={`Price (PKR, ${perUnit(item.unit)})`}
          formatValue={v => national ? `${fmtPkr(v)}  ${diffText((v / national - 1) * 100)}` : fmtPkr(v)}
          tone={r => (national && r.value > national ? 'rise' : 'fall')}
          reference={national ? { value: national, label: `National ${fmtPkr(national)}` } : undefined}
          preview={20}
          labelWidth={100}
          labelRoom={1.45}
        />
      </ChartFrame>
      </div>

      <ChartFrame
        title={v7Title}
        subtitle={`Average city price across items, national average = 100, every PBS release ${fmtDate(meta.weeks[0])} – ${fmtDate(meta.weeks[lastWeek])}, cities grouped by province`}
        plain={v7Plain}
        note="Each column is one PBS release placed at its real date; striped columns are estimated weeks (PBS published no data), filled between the weeks before and after."
      >
        <DateHeatmap
          rows={heatRows}
          weeks={meta.weeks}
          min={dv.v7.min}
          max={dv.v7.max}
          center={NATIONAL}
          formatValue={v => `${v.toFixed(1)} (national = 100)`}
          legendLabel="Price level (national average = 100)"
        />
      </ChartFrame>
    </div>
  )
}
