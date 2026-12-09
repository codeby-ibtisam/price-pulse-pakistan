import { useState } from 'react'
import ChartFrame, { DvSelect } from '../dv/ChartFrame'
import TimeLine, { TimeSeries } from '../dv/TimeLine'
import { COLOR, DASH, GROUP_COLOR, fmtDate, fmtPct } from '../dv/chartStyle'
import { DvData, Num } from '../dv/loadDv'
import { niceStep } from '../dv/RankedBars'
import { BASKET_RS, indexToRs, urDate, urGroup, urRs } from '../dv/urdu'

const BASE = 100
const ALL = 'all'

function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

function last(values: Num[]): number {
  return [...values].reverse().find((v): v is number => v !== null) ?? BASE
}

/** Big picture page: V5 (overall price level) and V6 (item groups). */
export default function BigPicturePanel({ dv }: { dv: DvData }) {
  const { meta } = dv
  const [group, setGroup] = useState<string>(ALL)
  const firstWeek = fmtDate(meta.weeks[0])
  const lastWeek = fmtDate(meta.weeks[meta.weeks.length - 1])

  // ---------------------------------------------------------------- V5
  const national = dv.v5.national
  const selected = dv.v6.groups.find(g => g.group === group)
  const v5Series: TimeSeries[] = [{ name: 'All 51 items', values: national }]
  if (selected) v5Series.push({ name: cap(selected.group), values: selected.index, dash: DASH.dashed, color: GROUP_COLOR[selected.group] ?? COLOR.rise })

  const overall = last(national) - BASE
  const peakIdx = national.reduce<number>((best, v, i) => ((v ?? -Infinity) > (national[best] ?? -Infinity) ? i : best), 0)
  const lowIdx = national.reduce<number>((best, v, i) => ((v ?? Infinity) < (national[best] ?? Infinity) ? i : best), 0)
  const v5Title = selected
    ? `${cap(selected.group)} prices ${last(selected.index) >= BASE ? 'rose' : 'fell'} ${fmtPct(Math.abs(last(selected.index) - BASE), 1, false)} while the overall level ${overall >= 0 ? 'rose' : 'fell'} ${fmtPct(Math.abs(overall), 1, false)}`
    : `Prices dipped to ${national[lowIdx]?.toFixed(1)} by ${fmtDate(meta.weeks[lowIdx])}, then climbed to ${national[peakIdx]?.toFixed(1)}; overall ${fmtPct(overall)} since ${firstWeek}`
  const notes = dv.v5.notes.map(n => ({
    week: n.week,
    text: `price level ${fmtPct(n.change_pct)} since the previous release; biggest mover ${n.top_item_name} ${fmtPct(n.top_item_change_pct, 0)}`,
  }))

  // ---------------------------------------------------------------- V6
  const groupVals = dv.v6.groups.flatMap(g => g.index.filter((v): v is number => v !== null))
  const step = niceStep((Math.max(...groupVals) - Math.min(...groupVals)) / 5)
  const yDomain: [number, number] = [
    Math.floor(Math.min(...groupVals) / step) * step,
    Math.ceil(Math.max(...groupVals) / step) * step,
  ]
  const ranked = [...dv.v6.groups].sort((a, b) => last(b.index) - last(a.index))
  const v6Title = `${cap(ranked[0].group)} drive the rise (${fmtPct(last(ranked[0].index) - BASE)}), while ${ranked[ranked.length - 1].group} prices ${last(ranked[ranked.length - 1].index) >= BASE ? 'rose only' : 'fell'} ${fmtPct(Math.abs(last(ranked[ranked.length - 1].index) - BASE), 1, false)}`

  // ---------------------------------------------------------------- Urdu
  const d0 = urDate(meta.weeks[0])
  const dN = urDate(meta.weeks[meta.weeks.length - 1])
  const v5Urdu = [
    <>
      جو سامان {d0} کو <b>{urRs(BASKET_RS)}</b> کا آتا تھا، وہ {dN} کو <b>{urRs(indexToRs(last(national)))}</b> کا ہے۔
    </>,
    `سب سے سستا وقت ${urDate(meta.weeks[lowIdx])} تھا (${urRs(indexToRs(national[lowIdx] ?? BASE))})، اور سب سے مہنگا ${urDate(meta.weeks[peakIdx])} (${urRs(indexToRs(national[peakIdx] ?? BASE))})۔`,
    selected
      ? `ڈیش والی لکیر ${urGroup(selected.group)} کی ہے: ان کا 1,000 روپے والا سامان اب ${urRs(indexToRs(last(selected.index)))} کا ہے۔`
      : 'لکیر پر لکھے نوٹ وہ ہفتے دکھاتے ہیں جب قیمتیں ایک ہی ہفتے میں سب سے زیادہ بدلیں، اور کس چیز کی وجہ سے۔',
    'لکیر 100 سے اوپر = شروع سے مہنگا، نیچے = شروع سے سستا۔ لکیر میں خالی جگہ = اس ہفتے PBS کا ڈیٹا نہیں آیا۔',
    '(1,000 روپے کی مثال میں یہ رقم 51 چیزوں پر برابر برابر خرچ کی گئی ہے۔)',
  ]
  const v6Urdu = [
    ...ranked.map(
      (g, i) =>
        `${i === 0 ? '▲ ' : ''}${urGroup(g.group)}: ${d0} کا 1,000 روپے والا سامان اب ${urRs(indexToRs(last(g.index)))} کا ہے۔`,
    ),
    `مہنگائی سب سے زیادہ ${urGroup(ranked[0].group)} میں ہوئی، اور سب سے کم ${urGroup(ranked[ranked.length - 1].group)} میں۔`,
    'چاروں خانوں کا پیمانہ ایک جیسا ہے، اس لیے ان کی لکیروں کا سیدھا موازنہ کیا جا سکتا ہے۔',
  ]

  const groupOptions = [ALL, ...meta.groups].map(g => ({ value: g, label: g === ALL ? 'All groups' : cap(g) }))

  return (
    <div className="flex flex-col gap-8">
      <ChartFrame
        title={v5Title}
        subtitle={`Price level of the SPI basket, ${firstWeek} = 100, each of the 51 items weighted equally, ${firstWeek} – ${lastWeek}`}
        controls={<DvSelect label="Compare with item group" value={group} options={groupOptions} onChange={setGroup} />}
        urdu={v5Urdu}
        note={
          <>
            Index = average of each item's price divided by its {firstWeek} price, × 100. Notes mark the three biggest
            moves between releases and the item that moved most. {selected && 'Dashed line: the chosen item group.'}
          </>
        }
      >
        <TimeLine
          series={v5Series}
          weeks={meta.weeks}
          yLabel={`Price level (${firstWeek} = 100)`}
          formatValue={v => v.toFixed(1)}
          reference={{ value: BASE, label: `${firstWeek} = 100` }}
          notes={selected ? [] : notes}
          height={380}
        />
      </ChartFrame>

      <ChartFrame
        title={v6Title}
        subtitle={`Price level per item group, ${firstWeek} = 100, items in a group weighted equally, same scale in every panel`}
        urdu={v6Urdu}
        controls={<DvSelect label="Highlight group" value={group} options={groupOptions} onChange={setGroup} />}
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {dv.v6.groups.map(g => (
            <div
              key={g.group}
              className={`rounded-lg border p-3 bg-white ${group === g.group ? 'border-2' : 'border-[#E3E8E5]'}`}
              style={{
                borderTop: `4px solid ${GROUP_COLOR[g.group] ?? COLOR.primary}`,
                ...(group === g.group ? { borderColor: GROUP_COLOR[g.group] } : {}),
              }}
            >
              <p className="text-[14px] font-semibold text-black">
                {cap(g.group)} <span className="font-normal text-[#444444]">({g.n_items} items): {fmtPct(last(g.index) - BASE)}</span>
              </p>
              <TimeLine
                series={[{ name: cap(g.group), values: g.index, color: GROUP_COLOR[g.group] }]}
                weeks={meta.weeks}
                yLabel="Price level (first = 100)"
                formatValue={v => v.toFixed(1)}
                reference={{ value: BASE, label: '100' }}
                yDomain={yDomain}
                endLabels={false}
                height={220}
                compact
              />
            </div>
          ))}
        </div>
      </ChartFrame>
    </div>
  )
}
