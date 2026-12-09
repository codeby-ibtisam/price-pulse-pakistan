import { useMemo, useState } from 'react'
import ChartFrame, { DvSelect } from '../dv/ChartFrame'
import RankedBars, { RankedRow } from '../dv/RankedBars'
import { fmtDate, fmtPct, fmtPkr, pctChange, perUnit } from '../dv/chartStyle'
import { DvData, itemMap } from '../dv/loadDv'
import { urCity, urDate, urGroup, urItem, urPct, urPerUnit, urRs } from '../dv/urdu'

const ALL = 'all'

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
  const v4Title = v4Rows.length
    ? `${v4Rows[0].name} prices jump the most, by ${fmtPct(v4Rows[0].value, 1, false)} a week on average; ${steadyCount} of ${v4Rows.length} items move less than 1%`
    : ''

  // ---------------------------------------------------------------- V8
  const v8Rows: RankedRow[] = dv.v8.items
    .filter(i => inGroup(i.sl_no))
    .map(i => {
      const it = items.get(i.sl_no)!
      return {
        name: it.short_name,
        value: i.gap_pct,
        details: [
          `Cheapest: ${i.cheapest_city}, ${fmtPkr(i.cheapest_price, 2)}`,
          `Dearest: ${i.dearest_city}, ${fmtPkr(i.dearest_price, 2)}`,
          `Unit: ${it.unit}; ${i.n_cities} cities sell it`,
        ],
      }
    })
  const v8Top = dv.v8.items.find(i => inGroup(i.sl_no))
  const v8Title = v8Top
    ? `${items.get(v8Top.sl_no)!.short_name} costs ${(v8Top.dearest_price / v8Top.cheapest_price).toFixed(1)} times as much in ${v8Top.dearest_city} as in ${v8Top.cheapest_city}`
    : ''

  // ---------------------------------------------------------------- Urdu
  const slByName = new Map(meta.items.map(i => [i.short_name, i.sl_no]))
  const ur = (name: string) => urItem(slByName.get(name) ?? 0, name)
  const groupUr = group === ALL ? 'تمام 51 چیزوں' : urGroup(group)
  const v1Urdu =
    a === b || !top
      ? ['اوپر دو مختلف ہفتے چنیں تاکہ قیمتوں کا موازنہ ہو سکے۔']
      : [
          `${urDate(meta.weeks[a])} سے ${urDate(meta.weeks[b])} تک ${groupUr} میں سے ${risers} مہنگی ہوئیں اور ${fallers} سستی۔`,
          top.value > 0
            ? `▲ سب سے زیادہ مہنگا ${ur(top.name)} ہوا: جو چیز پہلے 100 روپے کی تھی وہ اب ${urRs(100 + top.value)} کی ہے۔`
            : '',
          bottom.value < 0
            ? `▼ سب سے زیادہ سستا ${ur(bottom.name)} ہوا: 100 روپے والی چیز اب ${urRs(100 + bottom.value)} کی ہے۔`
            : '',
          'گہری نارنجی پٹی = قیمت بڑھی (دائیں طرف)، ہلکی فیروزی پٹی = قیمت کم ہوئی (بائیں طرف)۔ پٹی جتنی لمبی، تبدیلی اتنی بڑی۔',
          'ہر چیز کا موازنہ اس کی اپنی پرانی قیمت سے ہے، اس لیے کلو، لیٹر اور درجن والی چیزیں ایک ساتھ دیکھی جا سکتی ہیں۔',
        ]
  const v4Urdu = v4Rows.length
    ? [
        `${ur(v4Rows[0].name)} کی قیمت سب سے زیادہ اوپر نیچے ہوتی ہے: اوسطاً ہر ہفتے ${urPct(v4Rows[0].value)}۔ یعنی 100 روپے کی چیز ایک ہفتے میں تقریباً ${urRs(v4Rows[0].value)} بدل جاتی ہے۔`,
        `${v4Rows.length} میں سے ${steadyCount} چیزوں کی قیمت ہفتے میں 1 فیصد سے بھی کم بدلتی ہے، یہ تقریباً ٹھہری رہتی ہیں۔`,
        'لمبی پٹی = اس چیز کی قیمت کا کوئی بھروسا نہیں، ہر ہفتے بدل سکتی ہے۔ چھوٹی پٹی = قیمت مستحکم۔',
      ]
    : []
  const v8Urdu = v8Top
    ? [
        `${urItem(v8Top.sl_no)} ${urCity(v8Top.dearest_city)} میں ${urRs(v8Top.dearest_price)} کا ہے اور ${urCity(v8Top.cheapest_city)} میں ${urRs(v8Top.cheapest_price)} کا (${urPerUnit(items.get(v8Top.sl_no)!.unit)}): یعنی ${(v8Top.dearest_price / v8Top.cheapest_price).toFixed(1)} گنا۔`,
        'لمبی پٹی کا مطلب: شہر بدلنے سے اس چیز کی قیمت میں بہت فرق پڑتا ہے۔ چھوٹی پٹی: ہر شہر میں تقریباً ایک ہی قیمت۔',
        `یہ ${urDate(dv.v8.week)} والے ہفتے کی قیمتیں ہیں۔ جن شہروں میں چیز نہیں ملتی وہ شامل نہیں۔`,
      ]
    : []

  const groupControl = <DvSelect label="Item group" value={group} options={groupOptions} onChange={setGroup} />

  return (
    <div className="flex flex-col gap-8">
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
        urdu={v1Urdu}
        note={
          <>
            Dark orange bars: price went up ({risers}). Light teal bars: price went down ({fallers}). Each item is compared with
            its own earlier price, so items sold in different units can be ranked together.
          </>
        }
      >
        <RankedBars rows={v1Rows} xLabel="Change in price (%)" formatValue={v => fmtPct(v)} diverging />
      </ChartFrame>

      <ChartFrame
        title={v4Title}
        subtitle={`Average size of the week-on-week price change reported by PBS, all ${meta.weeks.length} releases, ${groupText}, %`}
        controls={groupControl}
        urdu={v4Urdu}
        note="Up and down moves both count: a price that rises 5% one week and falls 5% the next scores 5%."
      >
        <RankedBars rows={v4Rows} xLabel="Average weekly change, up or down (%)" formatValue={v => fmtPct(v, 1, false)} />
      </ChartFrame>

      <ChartFrame
        title={v8Title}
        subtitle={`Gap between the dearest and the cheapest city, as % of the cheapest price, week ending ${fmtDate(dv.v8.week)}, ${groupText}`}
        controls={groupControl}
        urdu={v8Urdu}
        note="Gap = (dearest city price − cheapest city price) ÷ cheapest city price. Cities where the item is not sold are left out."
      >
        <RankedBars rows={v8Rows} xLabel="City price gap (%)" formatValue={v => fmtPct(v, 0, false)} />
      </ChartFrame>
    </div>
  )
}
