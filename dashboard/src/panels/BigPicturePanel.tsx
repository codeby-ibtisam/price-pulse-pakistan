import ChartFrame from '../dv/ChartFrame'
import { MonthStack, StackPart, monthEnds } from '../dv/MonthCharts'
import GroupColumns from '../dv/GroupColumns'
import { COLOR, GREY, GROUP_COLOR, STATUS, WORD, fmtDate, fmtPct, indexToChange } from '../dv/chartStyle'
import { DvData, Num } from '../dv/loadDv'
import { BASKET_RS, fmtRs, indexToRs } from '../dv/plain'
import { DeltaPill, PageHero } from '../dv/hero'

const BASE = 100

/** A group's Rs 1,000 basket: cost now, and its cheapest and dearest point. */
interface ArrowRow { name: string; nItems: number; now: number; low: number; lowWeek: string; high: number; highWeek: string }
/** Textures that tell the stacked group parts apart without colour. */
const TEXTURES: StackPart['texture'][] = ['none', 'diagonal', 'dots', 'cross']

/** Material icon for an item group. */
function groupIcon(name: string): string {
  const n = name.toLowerCase()
  return n.startsWith('energy') ? 'local_gas_station' : n.startsWith('food') ? 'restaurant' : n.startsWith('cloth') ? 'checkroom' : 'home'
}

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
  const ranked = [...dv.v6.groups].sort((a, b) => last(b.index) - last(a.index))
  // arrow chart: what a Rs 1,000 basket of each group costs now, with its cheapest and dearest point
  const toRs = (v: number) => (v / BASE) * 1000
  const v6Arrows: ArrowRow[] = ranked.map(g => {
    let lo = -1, hi = -1
    g.index.forEach((v, w) => {
      if (v === null) return
      if (lo < 0 || v < g.index[lo]!) lo = w
      if (hi < 0 || v > g.index[hi]!) hi = w
    })
    return {
      name: cap(g.group), nItems: g.n_items, now: toRs(last(g.index)),
      low: toRs(g.index[lo] ?? BASE), lowWeek: meta.weeks[Math.max(0, lo)],
      high: toRs(g.index[hi] ?? BASE), highWeek: meta.weeks[Math.max(0, hi)],
    }
  })
  const v6Table = {
    columns: ['Group', 'Items', `Rs 1,000 on ${firstWeek} now costs`, 'Change', 'Cheapest it got', 'Dearest it got'],
    rows: v6Arrows.map(r => [r.name, String(r.nItems), fmtRs(r.now), fmtPct(r.now / 10 - BASE), `${fmtRs(r.low)} (${fmtDate(r.lowWeek)})`, `${fmtRs(r.high)} (${fmtDate(r.highWeek)})`]),
    numeric: [1, 2, 3],
  }
  const v6Title = `Rs 1,000 of ${ranked[0].group} on ${firstWeek} now costs ${fmtRs(v6Arrows[0].now)}; the same Rs 1,000 of ${ranked[ranked.length - 1].group} costs ${fmtRs(v6Arrows[v6Arrows.length - 1].now)}`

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
        subtitle={`What a Rs 1,000 basket of each item group, bought on ${firstWeek}, costs on ${fmtDate(meta.weeks[meta.weeks.length - 1])}, PKR; items in a group weighted equally, biggest rise first`}
        note="Each column starts at Rs 0. Dark part = the Rs 1,000 the basket cost at the start (dashed line); the part on top = the extra rupees it costs now. The table also gives the cheapest and dearest it got."
        table={v6Table}
      >
        <GroupColumns startWeek={meta.weeks[0]}
          rows={v6Arrows.map(r => ({ name: r.name, nItems: r.nItems, now: r.now, icon: groupIcon(r.name) }))} />
      </ChartFrame>
    </div>
  )
}
