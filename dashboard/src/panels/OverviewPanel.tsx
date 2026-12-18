import { ReactNode, useMemo, useState } from 'react'
import ChartFrame from '../dv/ChartFrame'
import { MonthColumns, monthEnds } from '../dv/MonthCharts'
import { COLOR, GREY, STATUS, WORD, fmtDate, fmtPct, fmtPkr, indexToChange, pctChange, perUnit } from '../dv/chartStyle'
import { DvData, Num, itemMap } from '../dv/loadDv'
import { BASKET_RS, absPct, fmtRs, indexToRs } from '../dv/plain'
import { ModelMetrics, PanelId } from '../types'
import { CountUp, KpiTile, Sparkline } from '../dv/hero'

const BASE = 100
const NATIONAL = 'national'
const TOP_N = 5 // rows in the "dearer" / "cheaper" lists
const CITY_N = 3 // dearest and cheapest cities shown

interface Mover {
  sl: number
  name: string
  unit: string
  pct: number
  from: number
  to: number
}

interface Props {
  dv: DvData
  onOpen?: (page: PanelId) => void
  /** Forecast results for the "forecast" glance card (optional; loaded separately). */
  model?: { name: string; metrics: ModelMetrics } | null
}

function lastValue(values: Num[]): number | null {
  return [...values].reverse().find((v): v is number => v !== null) ?? null
}

/** Index of the last and second-to-last week with data. */
function lastTwo(values: Num[]): [number, number] | null {
  const idx = values.map((v, i) => (v === null ? -1 : i)).filter(i => i >= 0)
  return idx.length >= 2 ? [idx[idx.length - 2], idx[idx.length - 1]] : null
}

/** One labelled horizontal bar; width is relative to the largest value in its list. */
function MiniBar({ label, value, max, color, text, delay = 0 }: {
  label: string; value: number; max: number; color: string; text: string; delay?: number
}) {
  return (
    <div className="grid grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_auto] items-center gap-2 text-[13px]">
      <span className="truncate text-ink" title={label}>{label}</span>
      <span className="h-2.5 rounded-full bg-surface-2 overflow-hidden">
        <span className="block h-full rounded-full bar-grow"
          style={{ width: `${Math.max(3, (Math.abs(value) / max) * 100)}%`, background: color, animationDelay: `${delay}ms` }} />
      </span>
      <span className="font-semibold tabular-nums" style={{ color }}>{text}</span>
    </div>
  )
}

/** Card in the "at a glance" grid: icon, title, content and a link to the full page. */
function GlanceCard({ icon, title, children, link, onClick, accent = COLOR.primary, className = '' }: {
  icon: string; title: string; children: ReactNode; link?: string; onClick?: () => void; accent?: string; className?: string
}) {
  return (
    <section className={`glass-card p-5 flex flex-col gap-3 min-w-0 ${className}`}>
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-[15px] font-semibold text-ink min-w-0">
          <span className="w-8 h-8 rounded-full flex items-center justify-center shrink-0" style={{ background: `${accent}1A`, color: accent }}>
            <span className="material-symbols-outlined text-[18px]">{icon}</span>
          </span>
          <span className="truncate">{title}</span>
        </h3>
        {link && onClick && (
          <button onClick={onClick} title={link} aria-label={link}
            className="w-8 h-8 shrink-0 rounded-full border border-line flex items-center justify-center text-ink hover:bg-accent hover:text-on-accent transition-colors">
            <span className="material-symbols-outlined text-[17px]">arrow_outward</span>
          </button>
        )}
      </div>
      <div className="flex-1 flex flex-col gap-2.5">{children}</div>
    </section>
  )
}

/** Overview: hero summary, four headline cards, the price-level chart and an "everything at a glance" grid. */
/** Item name without the pack size, e.g. "LPG cylinder (11.67 kg)" -> "LPG cylinder". */
const shortName = (n: string) => n.replace(/\s*\(.*\)\s*$/, '')

export default function OverviewPanel({ dv, onOpen, model }: Props) {
  const { meta } = dv
  const items = useMemo(() => itemMap(meta), [meta])
  const [city, setCity] = useState<string>(NATIONAL)
  const first = 0
  const last = meta.weeks.length - 1
  const place = city === NATIONAL ? 'Pakistan' : city

  const index = city === NATIONAL ? dv.v5.national : dv.v5.cities[city]
  const lastIdx = lastValue(index) ?? BASE
  const overall = lastIdx - BASE
  const basketNow = indexToRs(lastIdx)
  const up = overall > 0

  // Change since the previous release
  const pair = lastTwo(index)
  const weekChange = pair ? pctChange(index[pair[0]], index[pair[1]]) ?? 0 : 0

  const movers: Mover[] = useMemo(() => {
    const ci = dv.v3.cities.indexOf(city)
    return dv.v3.items.flatMap(it => {
      const series = city === NATIONAL ? it.national_avg : it.prices.map(w => w[ci])
      const from = series[first]
      const to = series[last]
      const pct = pctChange(from, to)
      if (pct === null || from === null || to === null) return []
      const m = items.get(it.sl_no)!
      return [{ sl: it.sl_no, name: m.short_name, unit: m.unit, pct, from, to }]
    })
  }, [dv, city, items, last])
  const sorted = [...movers].sort((a, b) => b.pct - a.pct)
  const riser = sorted[0]
  const faller = sorted[sorted.length - 1]
  const dearer = movers.filter(m => m.pct > 0).length
  const risers = sorted.slice(0, TOP_N)
  const fallers = sorted.filter(m => m.pct < 0).reverse().slice(0, TOP_N)
  const moverMax = Math.max(...risers.map(m => Math.abs(m.pct)), ...fallers.map(m => Math.abs(m.pct)), 1)

  // Cities relative to the national level in the latest release
  const cityGaps = dv.v2.cities
    .map(c => ({ city: c.city, gap: (lastValue(c.relative) ?? BASE) - BASE }))
    .sort((a, b) => b.gap - a.gap)
  const cityMax = Math.max(...cityGaps.map(c => Math.abs(c.gap)), 1)

  // Item groups
  const groups = dv.v6.groups
    .map(g => ({ ...g, change: (lastValue(g.index) ?? BASE) - BASE }))
    .sort((a, b) => b.change - a.change)

  // Swings and gaps
  const jumpy = [...dv.v4.items].sort((a, b) => b.mean_abs_weekly_pct - a.mean_abs_weekly_pct)[0]
  const gap = [...dv.v8.items].sort((a, b) => b.gap_pct - a.gap_pct)[0]
  const jumpyName = items.get(jumpy.sl_no)?.short_name ?? ''
  const gapName = items.get(gap.sl_no)?.short_name ?? ''

  // main chart: change since the first release at the end of each month (last real release of the month)
  const natChange = indexToChange(dv.v5.national)
  const placeChange = city === NATIONAL ? natChange : indexToChange(dv.v5.cities[city])
  const months = monthEnds(meta.weeks, placeChange)
  const peak = months.reduce((best, m) => ((placeChange[m.idx] ?? -Infinity) > (placeChange[best.idx] ?? -Infinity) ? m : best), months[0])
  const monthTable = {
    columns: ['Month', 'Last release', city === NATIONAL ? 'Pakistan' : city, ...(city === NATIONAL ? [] : ['Pakistan'])],
    rows: [...months].reverse().map(m => [m.label, fmtDate(m.week), fmtPct(placeChange[m.idx]), ...(city === NATIONAL ? [] : [fmtPct(natChange[m.idx])])]),
  }

  const cityOptions = [
    { value: NATIONAL, label: 'Pakistan (all 17 cities)' },
    ...meta.cities.map(c => ({ value: c.city, label: c.city })),
  ]
  const nPrices = meta.weeks.length * meta.items.length * meta.cities.length
  const accuracy = model ? 100 - model.metrics.MAPE : null

  return (
    <div className="flex flex-col gap-5">
      {/* The one-sentence answer + place picker */}
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[19px] leading-8 font-semibold text-ink">
            Everyday essentials in {place} are{' '}
            <span className="inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-white align-middle"
              style={{ background: up ? STATUS.bad.solid : STATUS.good.solid }}>
              <span className="material-symbols-outlined text-[18px]">{up ? 'trending_up' : 'trending_down'}</span>
              <CountUp value={Math.abs(overall)} format={v => `${v.toFixed(1)}%`} />
            </span>{' '}
            {up ? 'dearer' : 'cheaper'} than on {fmtDate(meta.weeks[first])}
          </h2>
          <p className="text-[14px] text-ink-2">
            A {fmtRs(BASKET_RS)} basket now costs <b className="text-ink"><CountUp value={basketNow} format={v => fmtRs(v)} /></b>
            {' '}· {meta.weeks.length} weekly releases · {meta.items.length} items · {meta.cities.length} cities · {nPrices.toLocaleString('en-US')} prices
          </p>
        </div>
        <label className="dv-controls flex flex-col gap-1 text-[11px] text-ink-2 shrink-0">
          <span className="font-semibold uppercase tracking-wide">Show for</span>
          <select id="ov-city" value={city} onChange={e => setCity(e.target.value)}
            className="rounded-full border border-line bg-surface text-ink text-[13px] font-semibold px-3.5 py-2 min-w-[220px]  focus:outline-none focus:ring-2 focus:ring-accent">
            {cityOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </label>
      </section>

      {/* KPI row */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 md:gap-4" aria-label="Summary">
        <KpiTile icon="monitoring" title="Overall price level" tone={up ? 'bad' : 'good'}
          value={`${up ? '▲' : '▼'} ${Math.abs(overall).toFixed(1)}%`}
          badge={`▲ ${dearer} dearer · ▼ ${movers.length - dearer} cheaper`}
          note={`${place}, since ${fmtDate(meta.weeks[first])}`}
          help="How much the 51 essentials cost now compared with the first release, each item counted equally. ▲ = dearer, ▼ = cheaper.">
          <div className="mt-2 -mb-1"><Sparkline values={index} color={GREY.ink} width={120} height={26} /></div>
        </KpiTile>
        <KpiTile icon={weekChange > 0 ? 'arrow_upward' : weekChange < 0 ? 'arrow_downward' : 'remove'}
          title="Latest week" tone={weekChange > 0 ? 'bad' : weekChange < 0 ? 'good' : undefined} delay={0.06}
          value={`${weekChange > 0 ? '▲' : weekChange < 0 ? '▼' : ''} ${Math.abs(weekChange).toFixed(2)}%`}
          badge={pair ? fmtDate(meta.weeks[pair[1]]) : undefined}
          note={pair ? `compared with ${fmtDate(meta.weeks[pair[0]])}` : undefined}
          help="Change of the overall price level between the last two PBS releases." />
        <KpiTile icon="trending_up" title="Biggest riser" tone="bad" delay={0.12}
          value={shortName(riser.name)}
          badge={`▲ ${Math.abs(riser.pct).toFixed(0)}% since ${fmtDate(meta.weeks[first], false)}`}
          note={`${fmtPkr(riser.from)} → ${fmtPkr(riser.to)} ${perUnit(riser.unit)}`}
          help={`The item whose price rose most since the first release: ${riser.name}.`} />
        <KpiTile icon="trending_down" title="Biggest faller" tone="good" delay={0.18}
          value={shortName(faller.name)}
          badge={`▼ ${Math.abs(faller.pct).toFixed(0)}% since ${fmtDate(meta.weeks[first], false)}`}
          note={`${fmtPkr(faller.from)} → ${fmtPkr(faller.to)} ${perUnit(faller.unit)}`}
          help={`The item whose price fell most since the first release: ${faller.name}.`} />
      </section>

      {/* Main chart + top risers */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-8 min-w-0">
          <ChartFrame
            title={
              city === NATIONAL
                ? `Price level is ${fmtPct(overall)} since ${fmtDate(meta.weeks[first])}`
                : `${city} moved ${fmtPct(overall)}, Pakistan ${fmtPct((lastValue(dv.v5.national) ?? BASE) - BASE)}`
            }
            subtitle={`How much dearer the 51 essentials were at the end of each month than on ${fmtDate(meta.weeks[first])}, %; highest at the end of ${peak.label} (${fmtPct(placeChange[peak.idx])})`}
            note={`Each column = the last PBS release of that month. ▲ ${WORD.bad} = dearer than on ${fmtDate(meta.weeks[first])}, ▼ ${WORD.good} = cheaper.${city === NATIONAL ? '' : ' Dark line on each column = Pakistan.'}`}
            table={monthTable}
          >
            <MonthColumns
              months={months}
              values={months.map(m => placeChange[m.idx] ?? 0)}
              marker={city === NATIONAL ? undefined : months.map(m => natChange[m.idx] ?? 0)}
              markerName="Pakistan"
              valueName={place}
            />
          </ChartFrame>
        </div>
        <GlanceCard className="xl:col-span-4" icon="trending_up" title="Got dearer most" accent={STATUS.bad.solid}
          link="All items" onClick={onOpen && (() => onOpen('items'))}>
          {risers.map((m, i) => (
            <MiniBar key={m.sl} label={m.name} value={m.pct} max={moverMax} color={STATUS.bad.solid}
              text={`▲ ${absPct(m.pct, 0)}`} delay={i * 60} />
          ))}
          <p className="mt-2 text-[12px] font-semibold uppercase tracking-wide text-ink-2">Got cheaper most</p>
          {fallers.length ? fallers.slice(0, 3).map((m, i) => (
            <MiniBar key={m.sl} label={m.name} value={m.pct} max={moverMax} color={STATUS.good.solid}
              text={`▼ ${absPct(m.pct, 0)}`} delay={(i + TOP_N) * 60} />
          )) : <p className="text-[13px] text-ink-2">No item got cheaper.</p>}
        </GlanceCard>
      </div>

      {/* Second row: cities, groups, forecast */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        <GlanceCard icon="location_city" title="Dearest and cheapest cities" accent={COLOR.compare}
          link="Compare cities" onClick={onOpen && (() => onOpen('cities'))}>
          <p className="text-[12px] text-ink-2">Against the national average, {fmtDate(meta.weeks[last])}</p>
          {[...cityGaps.slice(0, CITY_N), ...cityGaps.slice(-CITY_N)].map((c, i) => (
            <MiniBar key={c.city} label={c.city} value={c.gap} max={cityMax}
              color={c.gap > 0 ? STATUS.bad.solid : STATUS.good.solid}
              text={`${c.gap > 0 ? '▲' : '▼'} ${Math.abs(c.gap).toFixed(1)}%`} delay={i * 60} />
          ))}
        </GlanceCard>

        <GlanceCard icon="category" title="Which item groups drove it" accent={COLOR.accent}
          link="See the big picture" onClick={onOpen && (() => onOpen('big-picture'))}>
          {groups.map(g => {
            const color = g.change > 0 ? STATUS.bad.solid : STATUS.good.solid
            return (
              <div key={g.group} className="flex items-center gap-3">
                <div className="flex-1 min-w-0">
                  <p className="text-[13px] font-semibold text-ink">{g.group.charAt(0).toUpperCase() + g.group.slice(1)}</p>
                  <p className="text-[12px] text-ink-2">{g.n_items} items</p>
                </div>
                <Sparkline values={g.index} color={color} width={90} />
                <span className="w-16 text-right text-[14px] font-semibold tabular-nums" style={{ color }}>
                  {g.change > 0 ? '▲' : '▼'} {Math.abs(g.change).toFixed(1)}%
                </span>
              </div>
            )
          })}
        </GlanceCard>

        <GlanceCard icon="online_prediction" title="Next-week forecast" accent={STATUS.good.solid}
          link="How the model works" onClick={onOpen && (() => onOpen('final-model'))}>
          {model && accuracy !== null ? (
            <div className="flex items-center gap-4">
              <div className="relative w-24 h-24 shrink-0" aria-hidden="true">
                <svg viewBox="0 0 36 36" className="w-24 h-24 -rotate-90">
                  <circle cx="18" cy="18" r="15.9" fill="none" stroke={GREY.land} strokeWidth="3.5" />
                  <circle cx="18" cy="18" r="15.9" fill="none" stroke={STATUS.good.solid} strokeWidth="3.5"
                    strokeLinecap="round" pathLength={100} strokeDasharray={`${accuracy} 100`} className="ring-draw" />
                </svg>
                <span className="absolute inset-0 flex items-center justify-center text-[17px] font-bold" style={{ color: STATUS.good.fg }}>
                  {accuracy.toFixed(0)}%
                </span>
              </div>
              <div>
                <p className="text-[18px] font-semibold text-ink">{model.name}</p>
                <p className="text-[13px] text-ink-2">
                  Best of 6 models. Next-week prices are off by about <b>{model.metrics.MAPE.toFixed(1)}%</b>.
                </p>
              </div>
            </div>
          ) : <p className="text-[13px] text-ink-2">Loading model results…</p>}
          <div className="mt-auto grid grid-cols-2 gap-2">
            <div className="rounded-xl p-3" style={{ background: STATUS.warn.bg }}>
              <p className="text-[11px] uppercase tracking-wide font-semibold" style={{ color: STATUS.warn.fg }}>Jumps most</p>
              <p className="text-[14px] font-semibold text-ink truncate">{jumpyName}</p>
              <p className="text-[12px] text-ink-2">±{jumpy.mean_abs_weekly_pct.toFixed(1)}% a week</p>
            </div>
            <div className="rounded-xl p-3" style={{ background: STATUS.bad.bg }}>
              <p className="text-[11px] uppercase tracking-wide font-semibold" style={{ color: STATUS.bad.fg }}>Biggest city gap</p>
              <p className="text-[14px] font-semibold text-ink truncate">{gapName}</p>
              <p className="text-[12px] text-ink-2">{(gap.dearest_price / gap.cheapest_price).toFixed(1)}× in {gap.dearest_city}</p>
            </div>
          </div>
        </GlanceCard>
      </div>

      {/* Call to action */}
      {onOpen && (
        <button onClick={() => onOpen('my-bill')}
          className="group rounded-2xl kpi-dark text-white p-5 flex items-center gap-4 text-left">
          <span className="w-11 h-11 rounded-full bg-accent-soft text-ink flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[24px]">calculate</span>
          </span>
          <span className="flex-1">
            <span className="block text-[16px] font-semibold">How much more does your own monthly shopping cost?</span>
            <span className="block text-[13px] text-white/75">Enter what you buy and see the difference in rupees.</span>
          </span>
          <span className="material-symbols-outlined text-[26px] transition-transform group-hover:translate-x-1">arrow_forward</span>
        </button>
      )}
    </div>
  )
}
