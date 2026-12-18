import ChartFrame from '../dv/ChartFrame'
import { timeTable } from '../dv/DataTable'
import { MonthStack, StackPart, monthEnds } from '../dv/MonthCharts'
import TimeLine, { TimeSeries } from '../dv/TimeLine'
import { COLOR, GREY, GROUP_COLOR, STATUS, WORD, fmtDate, fmtPct, indexToChange, tickPct } from '../dv/chartStyle'
import { DvData, Num } from '../dv/loadDv'
import { BASKET_RS, fmtRs, indexToRs } from '../dv/plain'
import { DeltaPill, PageHero } from '../dv/hero'

const BASE = 100
/** Y-axis step of the group small multiples, % points. */
const SM_STEP = 10
/** Textures that tell the stacked group parts apart without colour. */
const TEXTURES: StackPart['texture'][] = ['none', 'diagonal', 'dots', 'cross']

function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

function last(values: Num[]): number {
  return [...values].reverse().find((v): v is number => v !== null) ?? BASE
}

/** Big picture page: V5 (overall price level) and V6 (item groups). */
export default function BigPicturePanel({ dv }: { dv: DvData }) {
  const { meta } = dv
  const firstWeek = fmtDate(meta.weeks[0])
  const lastWeek = fmtDate(meta.weeks[meta.weeks.length - 1])

  // ---------------------------------------------------------------- V5
  const national = dv.v5.national

  const overall = last(national) - BASE
  const peakIdx = national.reduce<number>((best, v, i) => ((v ?? -Infinity) > (national[best] ?? -Infinity) ? i : best), 0)
  const lowIdx = national.reduce<number>((best, v, i) => ((v ?? Infinity) < (national[best] ?? Infinity) ? i : best), 0)
  const v5Title = `Prices first fell ${fmtPct(Math.abs((national[lowIdx] ?? BASE) - BASE), 1, false)} (to ${fmtDate(meta.weeks[lowIdx])}), then climbed to ${fmtPct((national[peakIdx] ?? BASE) - BASE)}; now ${fmtPct(overall)} since ${firstWeek}`
  // waterfall: the step in each month (last real release of the month vs the month before)
  const v5Change = indexToChange(national)
  const v5Months = monthEnds(meta.weeks, v5Change)
  const v5Levels = v5Months.map(m => v5Change[m.idx] ?? 0)
  const v5Steps = v5Levels.map((v, i) => v - (i === 0 ? 0 : v5Levels[i - 1]))
  const upMost = v5Steps.indexOf(Math.max(...v5Steps))
  const downMost = v5Steps.indexOf(Math.min(...v5Steps))
  const bigWeek = [...dv.v5.notes].sort((x, y) => Math.abs(y.change_pct) - Math.abs(x.change_pct))[0]
  // each group's share of the overall change: (items in group ÷ all items) × group's change
  const nAll = dv.v6.groups.reduce((s, g) => s + g.n_items, 0)
  const v5Parts: StackPart[] = [...dv.v6.groups].sort((a, b) => last(b.index) - last(a.index)).map((g, gi) => ({
    name: `${cap(g.group)} (${g.n_items})`,
    color: GROUP_COLOR[g.group] ?? COLOR.primary,
    texture: TEXTURES[gi % TEXTURES.length],
    values: v5Months.map(m => (g.n_items / nAll) * ((g.index[m.idx] ?? BASE) - BASE)),
  }))
  const lastShare = v5Parts.map(p => ({ name: p.name.replace(/ \(\d+\)$/, ''), v: p.values[p.values.length - 1] })).sort((a, b) => b.v - a.v)
  const v5Table = {
    columns: ['Month', 'Last release', ...v5Parts.map(p => p.name), 'Total'],
    rows: v5Months.map((m, i) => [m.label, fmtDate(m.week), ...v5Parts.map(p => fmtPct(p.values[i], 2)), fmtPct(v5Parts.reduce((s, p) => s + p.values[i], 0))]).reverse(),
  }

  // ---------------------------------------------------------------- V6
  const v6Series: TimeSeries[] = dv.v6.groups.map(g => ({
    name: cap(g.group),
    values: indexToChange(g.index),
    color: GROUP_COLOR[g.group] ?? COLOR.primary,
  }))
  const ranked = [...dv.v6.groups].sort((a, b) => last(b.index) - last(a.index))
  // small multiples: one panel per group (largest rise first), all on one y scale
  const v6All = v6Series.flatMap(s => s.values.filter((v): v is number => v !== null))
  const v6Domain: [number, number] = [
    Math.floor(Math.min(0, ...v6All) / SM_STEP) * SM_STEP,
    Math.ceil(Math.max(0, ...v6All) / SM_STEP) * SM_STEP,
  ]
  const v6Panels = ranked.map(g => {
    const own = v6Series.find(s => s.name === cap(g.group))!
    return {
      name: own.name,
      change: last(g.index) - BASE,
      series: [...v6Series.filter(s => s !== own).map(s => ({ ...s, muted: true })), own],
    }
  })
  const v6Title = `${cap(ranked[0].group)} drive the rise (${fmtPct(last(ranked[0].index) - BASE)}), while ${ranked[ranked.length - 1].group} prices ${last(ranked[ranked.length - 1].index) >= BASE ? 'rose only' : 'fell'} ${fmtPct(Math.abs(last(ranked[ranked.length - 1].index) - BASE), 1, false)}`

  const fmtLevel = (v: number) => fmtPct(v - BASE)
  return (
    <div className="flex flex-col gap-5">
      <PageHero
        eyebrow={`Big picture · ${firstWeek} – ${lastWeek} · ${meta.weeks.length} PBS releases`}
        title={<>Prices are <DeltaPill value={overall} /> since {firstWeek}, pushed up most by {ranked[0].group} <DeltaPill value={last(ranked[0].index) - BASE} /></>}
        subtitle={<>A <b className="text-white">{fmtRs(BASKET_RS)}</b> basket now costs <b className="text-warn">{fmtRs(indexToRs(last(national)))}</b>. Prices first dipped, then climbed from early 2026.</>}
        facts={[
          { icon: 'south', value: national[lowIdx] ?? BASE, format: fmtLevel, title: 'Lowest point', badge: fmtDate(meta.weeks[lowIdx]), label: 'cheapest the basket got, vs 23 Oct 2025', help: 'The lowest the overall price level went since the first release (0% = prices on 23 Oct 2025).', tone: 'good' },
          { icon: 'north', value: national[peakIdx] ?? BASE, format: fmtLevel, title: 'Highest point', badge: fmtDate(meta.weeks[peakIdx]), label: 'dearest the basket got, vs 23 Oct 2025', help: 'The highest the overall price level went since the first release.', tone: 'bad' },
          ...ranked.slice(0, 2).map(g => ({
            icon: g.group.startsWith('energy') ? 'local_gas_station' : g.group.startsWith('food') ? 'restaurant' : g.group.startsWith('cloth') ? 'checkroom' : 'home',
            value: `${last(g.index) >= BASE ? '▲' : '▼'} ${Math.abs(last(g.index) - BASE).toFixed(1)}%`,
            title: cap(g.group),
            badge: 'since 23 Oct 2025',
            label: g === ranked[0] ? 'group that rose most' : 'second-biggest rise',
            help: 'Average change of the items in this group, each item counted equally.',
            tone: (last(g.index) >= BASE ? 'bad' : 'good') as 'bad' | 'good',
          })),
        ]}
      />
      <ChartFrame
        title={v5Title}
        subtitle={`Change since ${firstWeek} at the end of each month, split into the part each item group added, % points. Now: ${lastShare[0].name.toLowerCase()} ${fmtPct(lastShare[0].v)} of the ${fmtPct(overall)}. ${v5Months[upMost]?.label} added most in one month (${fmtPct(v5Steps[upMost])})`}
        note={`Part of a group = (its items ÷ all ${nAll} items) × its own change, so the parts add up to the total (dark line). Parts below 0 pulled prices down. Biggest single-week move: ${fmtDate(bigWeek.week)}, ${fmtPct(bigWeek.change_pct)} (${bigWeek.top_item_name} ${fmtPct(bigWeek.top_item_change_pct, 0)}).`}
        table={v5Table}
      >
        <MonthStack months={v5Months} parts={v5Parts} />
      </ChartFrame>

      <ChartFrame
        title={v6Title}
        subtitle={`Change since ${firstWeek} for each item group, %, items in a group weighted equally; one small chart per group, biggest rise first`}
        note="All four charts use the same scale, so a taller line rose more. Grey lines = the other groups, for comparison. Hollow points = estimated weeks."
        table={timeTable(meta.weeks, v6Series, v => fmtPct(v), fmtDate)}
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
          {v6Panels.map(p => (
            <div key={p.name} className="min-w-0">
              <div className="flex items-baseline justify-between gap-2 pl-2 pr-3">
                <span className="text-[14px] font-semibold" style={{ color: GREY.ink }}>{p.name}</span>
                <span className="text-[18px] font-bold" style={{ color: p.change >= 0 ? STATUS.bad.fg : STATUS.good.fg }}>
                  {p.change >= 0 ? '▲' : '▼'} {fmtPct(Math.abs(p.change), 1, false)}
                </span>
              </div>
              <TimeLine
                series={p.series}
                weeks={meta.weeks}
                yLabel="Change (%)"
                formatValue={v => fmtPct(v)}
                tickFormat={tickPct}
                yDomain={v6Domain}
                reference={{ value: 0, label: `${firstWeek} prices` }}
                endLabels={false}
                dots={false}
                height={200}
                compact
              />
            </div>
          ))}
        </div>
      </ChartFrame>
    </div>
  )
}
