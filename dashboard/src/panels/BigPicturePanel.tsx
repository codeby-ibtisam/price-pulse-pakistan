import { useState } from 'react'
import ChartFrame, { DvSelect } from '../dv/ChartFrame'
import { timeTable } from '../dv/DataTable'
import TimeLine, { TimeSeries } from '../dv/TimeLine'
import { COLOR, GROUP_COLOR, fmtDate, fmtPct, indexToChange, tickPct } from '../dv/chartStyle'
import { DvData, Num } from '../dv/loadDv'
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
  const v5Series: TimeSeries[] = [{ name: 'All 51 items', values: indexToChange(national) }]

  const overall = last(national) - BASE
  const peakIdx = national.reduce<number>((best, v, i) => ((v ?? -Infinity) > (national[best] ?? -Infinity) ? i : best), 0)
  const lowIdx = national.reduce<number>((best, v, i) => ((v ?? Infinity) < (national[best] ?? Infinity) ? i : best), 0)
  const v5Title = `Prices first fell ${fmtPct(Math.abs((national[lowIdx] ?? BASE) - BASE), 1, false)} (to ${fmtDate(meta.weeks[lowIdx])}), then climbed to ${fmtPct((national[peakIdx] ?? BASE) - BASE)}; now ${fmtPct(overall)} since ${firstWeek}`
  const notes = dv.v5.notes.map(n => ({
    week: n.week,
    text: `price level ${fmtPct(n.change_pct)} since the previous release; biggest mover ${n.top_item_name} ${fmtPct(n.top_item_change_pct, 0)}`,
  }))

  // ---------------------------------------------------------------- V6
  const v6Series: TimeSeries[] = dv.v6.groups.map(g => ({
    name: cap(g.group),
    values: indexToChange(g.index),
    color: GROUP_COLOR[g.group] ?? COLOR.primary,
    muted: selected !== undefined && selected.group !== g.group,
  }))
  const ranked = [...dv.v6.groups].sort((a, b) => last(b.index) - last(a.index))
  const v6Title = `${cap(ranked[0].group)} drive the rise (${fmtPct(last(ranked[0].index) - BASE)}), while ${ranked[ranked.length - 1].group} prices ${last(ranked[ranked.length - 1].index) >= BASE ? 'rose only' : 'fell'} ${fmtPct(Math.abs(last(ranked[ranked.length - 1].index) - BASE), 1, false)}`

  const groupOptions = [ALL, ...meta.groups].map(g => ({ value: g, label: g === ALL ? 'All groups' : cap(g) }))

  const fmtLevel = (v: number) => fmtPct(v - BASE)
  return (
    <div className="flex flex-col gap-5">
      <PageHero
        eyebrow={`Big picture · ${firstWeek} – ${lastWeek} · ${meta.weeks.length} PBS releases`}
        title={<>Prices are <DeltaPill value={overall} /> since {firstWeek}, pushed up most by {ranked[0].group} <DeltaPill value={last(ranked[0].index) - BASE} /></>}
        subtitle={<>A <b className="text-white">{fmtRs(BASKET_RS)}</b> basket now costs <b className="text-[#9A6200]">{fmtRs(indexToRs(last(national)))}</b>. Prices first dipped, then climbed from early 2026.</>}
        facts={[
          { icon: 'south', value: national[lowIdx] ?? BASE, format: fmtLevel, label: `lowest point, ${fmtDate(meta.weeks[lowIdx])}`, tone: 'good' },
          { icon: 'north', value: national[peakIdx] ?? BASE, format: fmtLevel, label: `highest point, ${fmtDate(meta.weeks[peakIdx])}`, tone: 'bad' },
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
        subtitle={`How much dearer the 51 essentials are than on ${firstWeek}, %, each item weighted equally, ${meta.weeks.length} PBS releases`}
        note="Above 0% = dearer than on the first date. Numbered notes mark the three biggest weekly moves. Hollow dots on a dashed line = weeks PBS published no data, estimated from the weeks either side."
        table={timeTable(meta.weeks, v5Series, v => fmtPct(v), fmtDate)}
      >
        <TimeLine
          series={v5Series}
          weeks={meta.weeks}
          yLabel={`Change since ${firstWeek} (%)`}
          formatValue={v => fmtPct(v)}
          tickFormat={tickPct}
          reference={{ value: 0, label: `${firstWeek} prices` }}
          notes={notes}
          endValues
          height={360}
        />
      </ChartFrame>

      <ChartFrame
        title={v6Title}
        subtitle={`Change since ${firstWeek} for each item group, %, items in a group weighted equally`}
        note="All four lines share one scale and start at 0%, so the highest line rose most. Hollow points = estimated weeks."
        table={timeTable(meta.weeks, v6Series, v => fmtPct(v), fmtDate)}
        controls={<DvSelect label="Highlight group" value={group} options={groupOptions} onChange={setGroup} />}
      >
        <TimeLine
          series={v6Series}
          weeks={meta.weeks}
          yLabel={`Change since ${firstWeek} (%)`}
          formatValue={v => fmtPct(v)}
          tickFormat={tickPct}
          reference={{ value: 0, label: `${firstWeek} prices` }}
          endValues
          dots={false}
          height={380}
        />
      </ChartFrame>
    </div>
  )
}
