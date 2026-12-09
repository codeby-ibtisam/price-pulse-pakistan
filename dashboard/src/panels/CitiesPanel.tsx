import { useMemo, useState } from 'react'
import ChartFrame, { DvSelect } from '../dv/ChartFrame'
import DateHeatmap, { HeatRow } from '../dv/DateHeatmap'
import DotPlot, { DotRow } from '../dv/DotPlot'
import { fmtDate, fmtPkr, perUnit } from '../dv/chartStyle'
import { DvData, itemMap } from '../dv/loadDv'
import { indexToRs, urCity, urDate, urItem, urPerUnit, urProvince, urRs } from '../dv/urdu'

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

  // ---------------------------------------------------------------- Urdu
  const weekUr = urDate(meta.weeks[week])
  const v2Urdu =
    v2Top?.value != null && v2Bottom?.value != null
      ? [
          `جو سامان پورے پاکستان میں اوسطاً 1,000 روپے کا ہے، وہ ${urCity(v2Top.name)} میں تقریباً ${urRs(indexToRs(v2Top.value))} کا ہے: یہ سب سے مہنگا شہر ہے۔`,
          `سب سے سستا شہر ${urCity(v2Bottom.name)} ہے، جہاں یہی سامان تقریباً ${urRs(indexToRs(v2Bottom.value))} کا ہے۔`,
          'ڈیش والی لکیر (100) پورے ملک کی اوسط ہے۔ جو شہر لکیر سے دائیں ہیں وہ مہنگے، جو بائیں ہیں وہ سستے۔',
          `یہ ${weekUr} والے ہفتے کا حال ہے؛ اوپر سے ہفتہ بدل کر دیکھیں۔`,
        ]
      : []
  const v3Urdu =
    dearest && cheapest
      ? [
          `${urItem(itemNo, item.short_name)} سب سے مہنگا ${urCity(dearest.city)} میں (${urRs(dearest.price)}) اور سب سے سستا ${urCity(cheapest.city)} میں (${urRs(cheapest.price)}) ملتا ہے، ${urPerUnit(item.unit)}۔`,
          `دونوں میں ${urRs(dearest.price - cheapest.price)} کا فرق ہے۔ پورے ملک کی اوسط قیمت ${urRs(national)} ہے (ڈیش والی لکیر)۔`,
          notSold > 0 ? `${notSold} شہروں میں یہ چیز اس ہفتے نہیں ملتی، اس لیے وہاں کوئی نقطہ نہیں دکھایا گیا (یہ صفر قیمت نہیں)۔` : '',
          'اوپر سے کوئی بھی چیز چن کر دیکھیں کہ وہ کس شہر میں سستی ہے۔',
        ]
      : [`${urItem(itemNo, item.short_name)} اس ہفتے کسی شہر میں نہیں ملی۔`]
  const cityMean = dv.v7.rows
    .map(r => {
      const vals = r.relative.filter((v): v is number => v !== null)
      return { city: r.city, mean: vals.reduce((x, y) => x + y, 0) / vals.length }
    })
    .sort((x, y) => y.mean - x.mean)
  const v7Urdu = [
    'ہر قطار ایک شہر ہے اور ہر خانہ ایک ہفتہ۔ گہرا رنگ = قومی اوسط سے مہنگا، ہلکا رنگ = سستا۔',
    `سب سے گہری قطار ${urCity(cityMean[0].city)} کی ہے (پورے عرصے میں سب سے مہنگا) اور سب سے ہلکی ${urCity(cityMean[cityMean.length - 1].city)} کی (سب سے سستا)۔`,
    always.length ? `${always.length} شہر (${always.map(urCity).join('، ')}) ہر ہفتے قومی اوسط سے مہنگے رہے۔` : '',
    `${urProvince(lowest.prov)} کے شہر صرف ${Math.round(lowest.above * 100)} فیصد ہفتوں میں قومی اوسط سے مہنگے تھے۔`,
    'خالی پٹیاں وہ ہفتے ہیں جب PBS نے ڈیٹا جاری نہیں کیا۔',
  ]

  const weekControl = <DvSelect label="Week" value={week} options={weekOptions} onChange={setWeek} />

  return (
    <div className="flex flex-col gap-8">
      <ChartFrame
        title={v2Title}
        subtitle={`Average city price across items, national average = 100, week ending ${weekText}`}
        controls={weekControl}
        urdu={v2Urdu}
        note="Each item's city price is divided by its national average and the results are averaged, so a rupee-heavy item cannot dominate. Items not sold in a city are left out."
      >
        <DotPlot
          rows={v2Rows}
          xLabel="Price level (national average = 100)"
          formatValue={v => v.toFixed(1)}
          reference={{ value: NATIONAL, label: 'National = 100' }}
        />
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
        urdu={v3Urdu}
        note={
          <>
            Dashed line: national average ({fmtPkr(national, 2)}).
            {notSold > 0 && ` ${notSold} ${notSold === 1 ? 'city does' : 'cities do'} not sell this item this week.`}
          </>
        }
      >
        <DotPlot
          rows={v3Rows}
          xLabel={`Price (PKR, ${perUnit(item.unit)})`}
          formatValue={v => fmtPkr(v, 2)}
          reference={national ? { value: national, label: 'National' } : undefined}
        />
      </ChartFrame>

      <ChartFrame
        title={v7Title}
        subtitle={`Average city price across items, national average = 100, every PBS release ${fmtDate(meta.weeks[0])} – ${fmtDate(meta.weeks[lastWeek])}, cities grouped by province`}
        urdu={v7Urdu}
        note="Each column is one PBS release placed at its real date; blank stretches are weeks with no published data."
      >
        <DateHeatmap
          rows={heatRows}
          weeks={meta.weeks}
          min={dv.v7.min}
          max={dv.v7.max}
          formatValue={v => `${v.toFixed(1)} (national = 100)`}
          legendLabel="Price level (national average = 100)"
        />
      </ChartFrame>
    </div>
  )
}
