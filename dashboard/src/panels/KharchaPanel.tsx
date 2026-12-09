import { useMemo, useState } from 'react'
import ChartFrame, { DvSelect } from '../dv/ChartFrame'
import RankedBars, { RankedRow } from '../dv/RankedBars'
import TimeLine from '../dv/TimeLine'
import UrduBox from '../dv/UrduBox'
import { COLOR } from '../dv/chartStyle'
import { DvData, Num, itemMap } from '../dv/loadDv'
import { urCity, urCountUnit, urDate, urItem, urPct, urPerUnit, urRs } from '../dv/urdu'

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

interface Line {
  sl: number
  qty: number
  from: number | null
  to: number | null
}

/** "میرا خرچہ": the reader's own monthly basket, priced at two weeks and over time. */
export default function KharchaPanel({ dv }: { dv: DvData }) {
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
      name: urItem(l.sl),
      value: Math.round(l.qty * (l.to! - l.from!)),
      details: [`${urRs(l.from, 2)} سے ${urRs(l.to, 2)} ${urPerUnit(items.get(l.sl)!.unit)}، مقدار ${l.qty}`],
    }))
    .sort((x, y) => y.value - x.value)
  const biggestUp = contrib.find(r => r.value > 0)
  const biggestDown = [...contrib].reverse().find(r => r.value < 0)

  const placeUr = city === NATIONAL ? 'پاکستان کی اوسط قیمتوں' : urCity(city)
  const dA = urDate(meta.weeks[a])
  const dB = urDate(meta.weeks[b])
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
    { value: NATIONAL, label: 'پورا پاکستان (17 شہروں کی اوسط)' },
    ...meta.cities.map(c => ({ value: c.city, label: urCity(c.city) })),
  ]
  const weekOptions = meta.weeks.map((w, i) => ({ value: i, label: urDate(w) }))
  const addOptions = [
    { value: 0, label: '+ کوئی اور چیز شامل کریں' },
    ...meta.items.filter(i => !basket.has(i.sl_no)).map(i => ({ value: i.sl_no, label: urItem(i.sl_no, i.short_name) })),
  ]

  return (
    <div className="flex flex-col gap-8">
      <section dir="rtl" lang="ur" className="urdu flex flex-col gap-3">
        <p className="text-[18px] text-black max-w-[900px]">
          اپنے گھر کا مہینے بھر کا سامان لکھیں اور دیکھیں کہ وہی سامان پہلے کتنے کا آتا تھا اور اب کتنے کا آتا ہے۔
          نیچے ایک عام گھرانے کی مثال پہلے سے بھری ہے: ہر مقدار اپنے حساب سے بدل لیں، یا 0 کر دیں۔
        </p>
        <div className="dv-controls flex flex-wrap items-end gap-4">
          <DvSelect label="شہر" value={city} options={cityOptions} onChange={setCity} />
          <DvSelect label="پہلے (ہفتہ)" value={from} options={weekOptions} onChange={setFrom} />
          <DvSelect label="اب (ہفتہ)" value={to} options={weekOptions} onChange={setTo} />
        </div>
      </section>

      {/* Result cards */}
      <section dir="rtl" lang="ur" className="urdu grid grid-cols-1 md:grid-cols-3 gap-4" aria-label="خلاصہ">
        <div className="bg-white rounded-xl border border-[#E3E8E5] shadow-sm p-5" style={{ borderTop: `5px solid ${COLOR.primary}` }}>
          <p className="text-[15px] text-[#444444]">پہلے: {dA}</p>
          <p className="text-[30px] font-bold text-[#0B3D2E]">{urRs(costFrom)}</p>
          <p className="text-[14px] text-[#444444]">ماہانہ خرچ</p>
        </div>
        <div className="bg-white rounded-xl border border-[#E3E8E5] shadow-sm p-5" style={{ borderTop: `5px solid ${COLOR.primary}` }}>
          <p className="text-[15px] text-[#444444]">اب: {dB}</p>
          <p className="text-[30px] font-bold text-[#0B3D2E]">{urRs(costTo)}</p>
          <p className="text-[14px] text-[#444444]">ماہانہ خرچ</p>
        </div>
        <div
          className="bg-white rounded-xl border border-[#E3E8E5] shadow-sm p-5"
          style={{ borderTop: `5px solid ${up ? COLOR.riseDark : COLOR.fall}` }}
        >
          <p className="text-[15px] text-[#444444]">فرق</p>
          <p className="text-[30px] font-bold" style={{ color: up ? COLOR.riseDark : COLOR.fall }}>
            {up ? '▲' : '▼'} {urRs(Math.abs(diff))} {up ? 'زیادہ' : 'کم'}
          </p>
          <p className="text-[14px] text-[#444444]">
            ہر مہینے، یعنی {urPct(diffPct)} {up ? 'اضافہ' : 'کمی'}؛ سال بھر میں تقریباً {urRs(Math.abs(diff) * MONTHS_PER_YEAR)}
          </p>
        </div>
      </section>

      <UrduBox
        title="آسان الفاظ میں"
        lines={[
          <>
            {placeUr} کے حساب سے آپ کا یہ سامان {dA} کو <b>{urRs(costFrom)}</b> کا آتا تھا اور {dB} کو{' '}
            <b>{urRs(costTo)}</b> کا آتا ہے۔
          </>,
          `یعنی ہر مہینے ${urRs(Math.abs(diff))} ${up ? 'زیادہ' : 'کم'} خرچ ہوں گے (${urPct(diffPct)} ${up ? 'اضافہ' : 'کمی'})۔`,
          biggestUp ? `▲ سب سے زیادہ بوجھ ${biggestUp.name} نے ڈالا: اس کی وجہ سے ماہانہ ${urRs(biggestUp.value)} بڑھے۔` : '',
          biggestDown ? `▼ سب سے زیادہ بچت ${biggestDown.name} سے ہوئی: ماہانہ ${urRs(Math.abs(biggestDown.value))} کم۔` : '',
          missing.length
            ? `یہ چیزیں ${city === NATIONAL ? 'پاکستان' : urCity(city)} میں ان ہفتوں میں نہیں ملتیں، اس لیے حساب میں شامل نہیں: ${missing.map(l => urItem(l.sl)).join('، ')}۔`
            : '',
        ]}
      />

      {/* Basket table */}
      <section dir="rtl" lang="ur" className="urdu bg-white rounded-xl border border-[#E3E8E5] shadow-sm p-6">
        <h3 className="text-[20px] font-semibold text-[#0B3D2E]">میرا سامان (ایک مہینے کے لیے)</h3>
        <div className="overflow-x-auto mt-3">
          <table className="w-full text-[15px] border-collapse">
            <thead>
              <tr className="text-right text-[#0B5D44] border-b border-[#9DBFAF]">
                <th className="py-2 pl-3 font-semibold">چیز</th>
                <th className="py-2 pl-3 font-semibold">مقدار</th>
                <th className="py-2 pl-3 font-semibold">قیمت پہلے</th>
                <th className="py-2 pl-3 font-semibold">قیمت اب</th>
                <th className="py-2 pl-3 font-semibold">ماہانہ فرق</th>
                <th className="py-2 font-semibold"><span className="sr-only">ہٹائیں</span></th>
              </tr>
            </thead>
            <tbody>
              {lines.map(l => {
                const it = items.get(l.sl)!
                const ok = l.from !== null && l.to !== null
                const d = ok ? l.qty * (l.to! - l.from!) : 0
                return (
                  <tr key={l.sl} className="border-b border-[#E3E8E5]">
                    <td className="py-1 pl-3">{urItem(l.sl, it.short_name)}</td>
                    <td className="py-1 pl-3 whitespace-nowrap">
                      <input
                        type="number"
                        min={0}
                        max={MAX_QTY}
                        step="any"
                        aria-label={`${urItem(l.sl)} کی مقدار`}
                        value={l.qty}
                        onChange={e => setQty(l.sl, parseFloat(e.target.value))}
                        className="w-20 border border-[#9DBFAF] rounded-md px-2 py-1 bg-[#F7FBF9] text-black font-sans"
                      />{' '}
                      {urCountUnit(it.unit)}
                    </td>
                    <td className="py-1 pl-3">{ok ? `${urRs(l.from)} ${urPerUnit(it.unit)}` : 'دستیاب نہیں'}</td>
                    <td className="py-1 pl-3">{ok ? `${urRs(l.to)} ${urPerUnit(it.unit)}` : 'دستیاب نہیں'}</td>
                    <td className="py-1 pl-3 font-semibold" style={{ color: d > 0 ? COLOR.riseDark : d < 0 ? COLOR.fall : undefined }}>
                      {ok && l.qty > 0 ? `${d > 0 ? '▲' : d < 0 ? '▼' : ''} ${urRs(Math.abs(d))}` : '–'}
                    </td>
                    <td className="py-1">
                      <button
                        onClick={() => remove(l.sl)}
                        className="text-[#444444] hover:text-[#9A3F0A]"
                        title="ہٹائیں"
                        aria-label={`${urItem(l.sl)} ہٹائیں`}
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
          <DvSelect label="چیز شامل کریں" value={0} options={addOptions} onChange={sl => sl && setQty(sl, 1)} />
          <button
            onClick={() => setBasket(new Map(DEFAULT_BASKET))}
            className="border border-[#9DBFAF] rounded-lg px-4 py-2 text-[14px] hover:border-[#0B5D44]"
          >
            مثال والا سامان واپس لائیں
          </button>
        </div>
      </section>

      <ChartFrame
        rtl
        title={`آپ کا ماہانہ بل ${dA} کو ${urRs(costFrom)} تھا اور ${dB} کو ${urRs(costTo)} ہے`}
        subtitle={`اسی سامان کا ماہانہ خرچ ہر ہفتے کی قیمتوں پر، ${placeUr}، روپے میں (PKR)`}
        urdu={[
          'لکیر کا ہر نقطہ بتاتا ہے کہ اگر آپ اس ہفتے کی قیمتوں پر یہی سامان خریدتے تو مہینے کا بل کتنا بنتا۔',
          'لکیر اوپر جائے = بل بڑھا، نیچے آئے = بل کم ہوا۔ لکیر میں خالی جگہ = اس ہفتے PBS کا ڈیٹا نہیں آیا۔',
        ]}
      >
        <TimeLine
          series={[{ name: 'ماہانہ بل', values: monthly }]}
          weeks={meta.weeks}
          yLabel="ماہانہ خرچ (PKR)"
          xLabel="تاریخ (ہر نقطہ ایک PBS ہفتہ ہے؛ نقطوں والی سرمئی لکیر = جن ہفتوں کا ڈیٹا نہیں آیا)"
          formatValue={v => v.toLocaleString('en-PK')}
          height={320}
        />
      </ChartFrame>

      {contrib.length > 0 && (
        <ChartFrame
          rtl
          title={
            biggestUp
              ? `آپ کے بل میں سب سے زیادہ اضافہ ${biggestUp.name} کی وجہ سے ہوا (ماہانہ ${urRs(biggestUp.value)})`
              : 'آپ کے سامان میں کسی چیز سے بل نہیں بڑھا'
          }
          subtitle={`ہر چیز کی وجہ سے ماہانہ بل میں فرق، ${dA} سے ${dB} تک، روپے میں (PKR)`}
          urdu={[
            'گہری نارنجی پٹی = اس چیز نے بل بڑھایا۔ ہلکی فیروزی پٹی = اس چیز سے بچت ہوئی۔',
            'پٹی جتنی لمبی، اتنا زیادہ اثر۔ یہ فرق آپ کی لکھی ہوئی مقدار کے حساب سے ہے۔',
          ]}
        >
          <RankedBars
            rows={contrib}
            xLabel="ماہانہ بل میں فرق (PKR)"
            formatValue={v => `${v > 0 ? '+' : ''}${v.toLocaleString('en-PK')}`}
            diverging
          />
        </ChartFrame>
      )}
    </div>
  )
}
