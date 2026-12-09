import { useState } from 'react'
import ChartFrame, { DvSelect } from '../dv/ChartFrame'
import TimeLine, { TimeSeries } from '../dv/TimeLine'
import { COLOR, DASH, GROUP_COLOR, fmtDate, fmtPct } from '../dv/chartStyle'
import { DvData, Num } from '../dv/loadDv'
import { niceStep } from '../dv/RankedBars'
import { BASKET_RS, fmtRs, indexToRs } from '../dv/plain'
import { DeltaPill, PageHero } from '../dv/hero'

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

  // ---------------------------------------------------------------- plain language
  const v5Plain = [
    <>
      A basket that cost <b>{fmtRs(BASKET_RS)}</b> on {firstWeek} costs <b>{fmtRs(indexToRs(last(national)))}</b> on {lastWeek}.
    </>,
    `It was cheapest on ${fmtDate(meta.weeks[lowIdx])} (${fmtRs(indexToRs(national[lowIdx] ?? BASE))}) and dearest on ${fmtDate(meta.weeks[peakIdx])} (${fmtRs(indexToRs(national[peakIdx] ?? BASE))}).`,
    selected
      ? `The dashed line is ${selected.group}: its Rs 1,000 basket now costs ${fmtRs(indexToRs(last(selected.index)))}.`
      : 'The numbered notes mark the weeks when prices changed most in a single week, and which item caused it.',
    'Line above 100 = dearer than at the start; below 100 = cheaper. A dotted gap = a week PBS published no data.',
    '(In the Rs 1,000 example the money is split equally across the 51 items.)',
  ]
  const v6Plain = [
    ...ranked.map(
      (g, i) => `${i === 0 ? '▲ ' : ''}${cap(g.group)}: a Rs 1,000 basket from ${firstWeek} now costs ${fmtRs(indexToRs(last(g.index)))}.`,
    ),
    `Prices rose most for ${ranked[0].group} and least for ${ranked[ranked.length - 1].group}.`,
    'All four panels use the same scale, so their lines can be compared directly.',
  ]

  const groupOptions = [ALL, ...meta.groups].map(g => ({ value: g, label: g === ALL ? 'All groups' : cap(g) }))

  const fmtLevel = (v: number) => v.toFixed(1)
  return (
    <div className="flex flex-col gap-8">
      <PageHero
        eyebrow={`Big picture · ${firstWeek} – ${lastWeek} · ${meta.weeks.length} PBS releases`}
        title={<>Prices are <DeltaPill value={overall} /> since {firstWeek}, pushed up most by {ranked[0].group} <DeltaPill value={last(ranked[0].index) - BASE} /></>}
        subtitle={<>A <b className="text-white">{fmtRs(BASKET_RS)}</b> basket now costs <b className="text-[#F2C46B]">{fmtRs(indexToRs(last(national)))}</b>. Prices first dipped, then climbed from early 2026.</>}
        facts={[
          { icon: 'south', value: national[lowIdx] ?? BASE, format: fmtLevel, label: `lowest level, ${fmtDate(meta.weeks[lowIdx])}`, tone: 'good' },
          { icon: 'north', value: national[peakIdx] ?? BASE, format: fmtLevel, label: `highest level, ${fmtDate(meta.weeks[peakIdx])}`, tone: 'bad' },
          ...ranked.slice(0, 2).map(g => ({
            icon: g.group.startsWith('energy') ? 'local_gas_station' : g.group.startsWith('food') ? 'restaurant' : g.group.startsWith('cloth') ? 'checkroom' : 'home',
            value: `${last(g.index) >= BASE ? '▲' : '▼'} ${Math.abs(last(g.index) - BASE).toFixed(1)}%`,
            label: cap(g.group),
            tone: (last(g.index) >= BASE ? 'bad' : 'good') as 'bad' | 'good',
          })),
        ]}
      />
      <ChartFrame
        title={v5Title}
        subtitle={`Price level of the SPI basket, ${firstWeek} = 100, each of the 51 items weighted equally, ${firstWeek} – ${lastWeek}`}
        controls={<DvSelect label="Compare with item group" value={group} options={groupOptions} onChange={setGroup} />}
        plain={v5Plain}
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
        plain={v6Plain}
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
