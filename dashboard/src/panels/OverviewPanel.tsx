import { ReactNode, useEffect, useMemo, useState } from 'react'
import ChartFrame from '../dv/ChartFrame'
import TimeLine, { TimeSeries } from '../dv/TimeLine'
import { COLOR, DASH, STATUS, fmtDate, fmtPct, fmtPkr, pctChange, perUnit } from '../dv/chartStyle'
import { DvData, Num, itemMap } from '../dv/loadDv'
import { BASKET_RS, absPct, fmtRs, indexToRs } from '../dv/plain'
import { ModelMetrics, PanelId } from '../types'

const BASE = 100
const NATIONAL = 'national'
const TOP_N = 5 // rows in the "dearer" / "cheaper" lists
const CITY_N = 3 // dearest and cheapest cities shown
const COUNT_MS = 900 // count-up animation length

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

/** Number that counts up from 0 when it first appears (skipped for reduced motion). */
function useCountUp(target: number, ms = COUNT_MS): number {
  const [v, setV] = useState(target)
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { setV(target); return }
    let raf = 0
    const t0 = performance.now()
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / ms)
      setV(target * (1 - Math.pow(1 - p, 3)))
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [target, ms])
  return v
}

function CountUp({ value, format }: { value: number; format: (v: number) => string }) {
  return <>{format(useCountUp(value))}</>
}

/** Tiny line chart without axes; nulls break the line. Drawn with a short "draw" animation. */
function Sparkline({ values, color, width = 120, height = 34 }: { values: Num[]; color: string; width?: number; height?: number }) {
  const nums = values.filter((v): v is number => v !== null)
  const lo = Math.min(...nums), hi = Math.max(...nums)
  const x = (i: number) => (i / Math.max(1, values.length - 1)) * (width - 4) + 2
  const y = (v: number) => height - 3 - ((v - lo) / (hi - lo || 1)) * (height - 6)
  let d = ''
  let pen = false
  values.forEach((v, i) => {
    if (v === null) { pen = false; return }
    d += `${pen ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`
    pen = true
  })
  const lastI = values.map((v, i) => (v === null ? -1 : i)).filter(i => i >= 0).pop() ?? 0
  return (
    <svg width={width} height={height} aria-hidden="true">
      <path d={d} pathLength={1} className="spark-draw" fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" />
      <circle cx={x(lastI)} cy={y(values[lastI] ?? lo)} r={3} fill={color} className="dv-fade-late" />
    </svg>
  )
}

/** One labelled horizontal bar; width is relative to the largest value in its list. */
function MiniBar({ label, value, max, color, text, delay = 0 }: {
  label: string; value: number; max: number; color: string; text: string; delay?: number
}) {
  return (
    <div className="grid grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_auto] items-center gap-2 text-[13px]">
      <span className="truncate text-[#1a1c1e]" title={label}>{label}</span>
      <span className="h-2.5 rounded-full bg-[#EEF0F2] overflow-hidden">
        <span className="block h-full rounded-full bar-grow"
          style={{ width: `${Math.max(3, (Math.abs(value) / max) * 100)}%`, background: color, animationDelay: `${delay}ms` }} />
      </span>
      <span className="font-semibold tabular-nums" style={{ color }}>{text}</span>
    </div>
  )
}

/** Card in the "at a glance" grid: icon, title, content and a link to the full page. */
function GlanceCard({ icon, title, children, link, onClick, accent = COLOR.primary }: {
  icon: string; title: string; children: ReactNode; link?: string; onClick?: () => void; accent?: string
}) {
  return (
    <section className="glass-card rounded-xl p-5 flex flex-col gap-3 bg-white border border-[#E3E8E5]">
      <h3 className="flex items-center gap-2 text-[15px] font-semibold text-[#0B3D2E]">
        <span className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: `${accent}1A`, color: accent }}>
          <span className="material-symbols-outlined text-[20px]">{icon}</span>
        </span>
        {title}
      </h3>
      <div className="flex-1 flex flex-col gap-2">{children}</div>
      {link && onClick && (
        <button onClick={onClick}
          className="self-start inline-flex items-center gap-1 text-[13px] font-semibold text-[#0B5D44] hover:gap-2 transition-all">
          {link}<span className="material-symbols-outlined text-[16px]">arrow_forward</span>
        </button>
      )}
    </section>
  )
}

function KpiCard({ label, value, detail, color, icon, children }: {
  label: string; value: ReactNode; detail: string; color: string; icon: string; children?: ReactNode
}) {
  return (
    <div className="bg-white rounded-xl border border-[#E3E8E5] shadow-sm p-5 flex flex-col gap-1 glass-card"
      style={{ borderTop: `5px solid ${color}` }}>
      <p className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-wide text-[#444444]">
        <span className="material-symbols-outlined text-[20px]" style={{ color }}>{icon}</span>
        {label}
      </p>
      <p className={`${typeof value === 'string' && value.length > 18 ? 'text-[22px] leading-7' : 'text-[28px] leading-9'} font-semibold`} style={{ color }}>{value}</p>
      <p className="text-[13px] text-[#444444]">{detail}</p>
      {children}
    </div>
  )
}

/** Overview: hero summary, four headline cards, the price-level chart and an "everything at a glance" grid. */
export default function OverviewPanel({ dv, onOpen, model }: Props) {
  const { meta } = dv
  const items = useMemo(() => itemMap(meta), [meta])
  const [city, setCity] = useState<string>(NATIONAL)
  const first = 0
  const last = meta.weeks.length - 1
  const place = city === NATIONAL ? 'Pakistan' : city
  const period = `${fmtDate(meta.weeks[first])} – ${fmtDate(meta.weeks[last])}`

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

  const series: TimeSeries[] = [{ name: 'Pakistan', values: dv.v5.national }]
  if (city !== NATIONAL) series.push({ name: city, values: dv.v5.cities[city], dash: DASH.dashed, color: COLOR.compare })

  const plain = [
    <>
      A shopping basket that cost <b>{fmtRs(BASKET_RS)}</b> on {fmtDate(meta.weeks[first])} costs{' '}
      <b>{fmtRs(basketNow)}</b> in {place} on {fmtDate(meta.weeks[last])}: {fmtRs(Math.abs(basketNow - BASKET_RS))}{' '}
      {basketNow >= BASKET_RS ? 'more' : 'less'}.
    </>,
    `${dearer} of ${movers.length} items got dearer; the other ${movers.length - dearer} got cheaper or stayed the same.`,
    `▲ Biggest rise: ${riser.name}, from ${fmtRs(riser.from)} to ${fmtRs(riser.to)} ${perUnit(riser.unit)}, up ${absPct(riser.pct, 0)}.`,
    `▼ Biggest fall: ${faller.name}, from ${fmtRs(faller.from)} to ${fmtRs(faller.to)} ${perUnit(faller.unit)}, down ${absPct(faller.pct, 0)}.`,
    'The line shows every week: when it goes up, essentials got dearer; when it goes down, they got cheaper. A dotted gap is a week PBS published no data.',
    '(In the Rs 1,000 example the money is split equally across the 51 items.)',
  ]

  const cityOptions = [
    { value: NATIONAL, label: 'Pakistan (all 17 cities)' },
    ...meta.cities.map(c => ({ value: c.city, label: c.city })),
  ]
  const nPrices = meta.weeks.length * meta.items.length * meta.cities.length
  const facts = [
    { icon: 'event_repeat', value: meta.weeks.length, label: 'weekly releases' },
    { icon: 'shopping_basket', value: meta.items.length, label: 'essential items' },
    { icon: 'location_city', value: meta.cities.length, label: 'cities' },
    { icon: 'database', value: nPrices, label: 'prices checked' },
  ]
  const accuracy = model ? 100 - model.metrics.MAPE : null

  return (
    <div className="flex flex-col gap-6">
      {/* Hero: the one-sentence answer */}
      <section className="relative overflow-hidden rounded-2xl p-7 text-white shadow-md"
        style={{ background: 'linear-gradient(120deg, #0B3D2E 0%, #0B5D44 60%, #13795A 100%)' }}>
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
          <div className="max-w-[720px]">
            <p className="text-[13px] uppercase tracking-wider text-[#B9D8CB]">
              Pakistan weekly SPI · {period}
            </p>
            <h2 className="mt-2 text-[30px] leading-[38px] font-semibold">
              Everyday essentials in {place} are{' '}
              <span className="inline-flex items-center gap-1 rounded-lg px-2 py-0.5"
                style={{ background: up ? STATUS.bad.solid : STATUS.good.solid }}>
                <span className="material-symbols-outlined text-[26px]">{up ? 'trending_up' : 'trending_down'}</span>
                <CountUp value={Math.abs(overall)} format={v => `${v.toFixed(1)}%`} />
              </span>{' '}
              {up ? 'dearer' : 'cheaper'} than on {fmtDate(meta.weeks[first])}
            </h2>
            <p className="mt-3 text-[16px] text-[#DCEDE5]">
              A <b className="text-white">{fmtRs(BASKET_RS)}</b> shopping basket now costs{' '}
              <b className="text-[#F2C46B]"><CountUp value={basketNow} format={v => fmtRs(v)} /></b>
              {' '}— {fmtRs(Math.abs(basketNow - BASKET_RS))} {basketNow >= BASKET_RS ? 'more' : 'less'}.{' '}
              {dearer} of {movers.length} items got dearer.
            </p>
          </div>
          <div className="dv-controls flex flex-col gap-1 shrink-0">
            <label htmlFor="ov-city" className="text-[12px] font-semibold uppercase tracking-wide text-[#B9D8CB]">Show for</label>
            <select id="ov-city" value={city} onChange={e => setCity(e.target.value)}
              className="rounded-lg border-0 bg-white/95 text-[#0B3D2E] text-[15px] font-semibold px-3 py-2 min-w-[220px] focus:ring-2 focus:ring-[#F2A93B]">
              {cityOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>
        </div>
        <div className="mt-6 grid grid-cols-2 xl:grid-cols-4 gap-3">
          {facts.map(f => (
            <div key={f.label} className="rounded-xl bg-white/10 backdrop-blur-sm px-4 py-3 flex items-center gap-3">
              <span className="material-symbols-outlined text-[24px] text-[#F2C46B]">{f.icon}</span>
              <div>
                <p className="text-[22px] leading-7 font-semibold tabular-nums">
                  <CountUp value={f.value} format={v => Math.round(v).toLocaleString('en-US')} />
                </p>
                <p className="text-[12px] text-[#B9D8CB]">{f.label}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Headline cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4" aria-label="Summary">
        <KpiCard
          label="Overall price level"
          color={up ? COLOR.riseDark : COLOR.fall}
          icon="monitoring"
          value={fmtPct(overall)}
          detail={`${place}, since ${fmtDate(meta.weeks[first])}`}
        >
          <div className="mt-2">
            <div className="flex h-2.5 rounded-full overflow-hidden" aria-hidden="true">
              <span className="bar-grow" style={{ width: `${(dearer / movers.length) * 100}%`, background: STATUS.bad.solid }} />
              <span className="bar-grow" style={{ width: `${(1 - dearer / movers.length) * 100}%`, background: STATUS.good.solid }} />
            </div>
            <p className="mt-1 text-[12px] text-[#444444]">
              <b style={{ color: STATUS.bad.fg }}>▲ {dearer} dearer</b> · <b style={{ color: STATUS.good.fg }}>▼ {movers.length - dearer} cheaper or same</b>
            </p>
          </div>
        </KpiCard>
        <KpiCard
          label="Latest week"
          color={weekChange > 0 ? COLOR.riseDark : weekChange < 0 ? COLOR.fall : STATUS.neutral.fg}
          icon={weekChange > 0 ? 'arrow_upward' : weekChange < 0 ? 'arrow_downward' : 'remove'}
          value={fmtPct(weekChange, 1)}
          detail={pair ? `${fmtDate(meta.weeks[pair[1]])} vs ${fmtDate(meta.weeks[pair[0]])} release` : ''}
        />
        <KpiCard
          label="Biggest riser"
          color={COLOR.riseDark}
          icon="trending_up"
          value={`${riser.name} ${fmtPct(riser.pct, 0)}`}
          detail={`${fmtPkr(riser.from)} → ${fmtPkr(riser.to)} ${perUnit(riser.unit)}`}
        />
        <KpiCard
          label="Biggest faller"
          color={COLOR.fall}
          icon="trending_down"
          value={`${faller.name} ${fmtPct(faller.pct, 0)}`}
          detail={`${fmtPkr(faller.from)} → ${fmtPkr(faller.to)} ${perUnit(faller.unit)}`}
        />
      </section>

      {/* Main trend */}
      <ChartFrame
        title={
          city === NATIONAL
            ? `The price level of everyday essentials is ${fmtPct(overall)} since ${fmtDate(meta.weeks[first])}`
            : `${city}'s price level moved ${fmtPct(overall)}, against ${fmtPct((lastValue(dv.v5.national) ?? BASE) - BASE)} for Pakistan`
        }
        subtitle={`Price level of the 51 SPI items, ${fmtDate(meta.weeks[first])} = 100, items weighted equally, ${meta.weeks.length} PBS releases`}
        plain={plain}
      >
        <TimeLine
          series={series}
          weeks={meta.weeks}
          yLabel={`Price level (${fmtDate(meta.weeks[first])} = 100)`}
          formatValue={v => v.toFixed(1)}
          reference={{ value: BASE, label: `${fmtDate(meta.weeks[first])} = 100` }}
          height={300}
        />
      </ChartFrame>

      {/* Everything at a glance */}
      <div>
        <h3 className="text-[20px] font-semibold text-[#0B3D2E]">Everything at a glance</h3>
        <p className="text-[14px] text-[#4A5A53]">The main finding of every page in one view. Click a card's link to open the full chart.</p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        <GlanceCard icon="trending_up" title={`Got dearer most (${place})`} accent={STATUS.bad.solid}
          link="All items" onClick={onOpen && (() => onOpen('items'))}>
          {risers.map((m, i) => (
            <MiniBar key={m.sl} label={m.name} value={m.pct} max={moverMax} color={STATUS.bad.solid}
              text={`▲ ${absPct(m.pct, 0)}`} delay={i * 60} />
          ))}
        </GlanceCard>

        <GlanceCard icon="trending_down" title={`Got cheaper most (${place})`} accent={STATUS.good.solid}
          link="All items" onClick={onOpen && (() => onOpen('items'))}>
          {fallers.length ? fallers.map((m, i) => (
            <MiniBar key={m.sl} label={m.name} value={m.pct} max={moverMax} color={STATUS.good.solid}
              text={`▼ ${absPct(m.pct, 0)}`} delay={i * 60} />
          )) : <p className="text-[13px] text-[#444444]">No item got cheaper.</p>}
        </GlanceCard>

        <GlanceCard icon="location_city" title="Dearest and cheapest cities" accent={COLOR.compare}
          link="Compare cities" onClick={onOpen && (() => onOpen('cities'))}>
          <p className="text-[12px] text-[#444444]">Against the national average, {fmtDate(meta.weeks[last])}</p>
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
                  <p className="text-[13px] font-semibold text-[#1a1c1e]">{g.group.charAt(0).toUpperCase() + g.group.slice(1)}</p>
                  <p className="text-[12px] text-[#444444]">{g.n_items} items</p>
                </div>
                <Sparkline values={g.index} color={color} width={96} />
                <span className="w-16 text-right text-[14px] font-semibold tabular-nums" style={{ color }}>
                  {g.change > 0 ? '▲' : '▼'} {Math.abs(g.change).toFixed(1)}%
                </span>
              </div>
            )
          })}
        </GlanceCard>

        <GlanceCard icon="bolt" title="Biggest swings and gaps" accent={STATUS.warn.solid}
          link="Explore items" onClick={onOpen && (() => onOpen('items'))}>
          <div className="rounded-lg p-3" style={{ background: STATUS.warn.bg }}>
            <p className="text-[12px] uppercase tracking-wide font-semibold" style={{ color: STATUS.warn.fg }}>Jumps around most</p>
            <p className="text-[18px] font-semibold text-[#1a1c1e]">{jumpyName}</p>
            <p className="text-[13px] text-[#444444]">moves {jumpy.mean_abs_weekly_pct.toFixed(1)}% a week on average (up or down)</p>
          </div>
          <div className="rounded-lg p-3" style={{ background: STATUS.bad.bg }}>
            <p className="text-[12px] uppercase tracking-wide font-semibold" style={{ color: STATUS.bad.fg }}>Biggest city price gap</p>
            <p className="text-[18px] font-semibold text-[#1a1c1e]">{gapName}</p>
            <p className="text-[13px] text-[#444444]">
              {fmtPkr(gap.dearest_price)} in {gap.dearest_city} vs {fmtPkr(gap.cheapest_price)} in {gap.cheapest_city}
              {' '}({(gap.dearest_price / gap.cheapest_price).toFixed(1)}×)
            </p>
          </div>
        </GlanceCard>

        <GlanceCard icon="online_prediction" title="Next-week forecast" accent={STATUS.good.solid}
          link="How the model works" onClick={onOpen && (() => onOpen('final-model'))}>
          {model && accuracy !== null ? (
            <>
              <div className="flex items-center gap-4">
                <div className="relative w-20 h-20 shrink-0" aria-hidden="true">
                  <svg viewBox="0 0 36 36" className="w-20 h-20 -rotate-90">
                    <circle cx="18" cy="18" r="15.9" fill="none" stroke="#EEF0F2" strokeWidth="3.5" />
                    <circle cx="18" cy="18" r="15.9" fill="none" stroke={STATUS.good.solid} strokeWidth="3.5"
                      strokeLinecap="round" pathLength={100} strokeDasharray={`${accuracy} 100`} className="ring-draw" />
                  </svg>
                  <span className="absolute inset-0 flex items-center justify-center text-[15px] font-semibold" style={{ color: STATUS.good.fg }}>
                    {accuracy.toFixed(0)}%
                  </span>
                </div>
                <div>
                  <p className="text-[18px] font-semibold text-[#1a1c1e]">{model.name}</p>
                  <p className="text-[13px] text-[#444444]">
                    best of 6 models; next-week prices are off by about <b>{model.metrics.MAPE.toFixed(1)}%</b> on average
                  </p>
                </div>
              </div>
              <p className="text-[12px] text-[#444444]">Accuracy here = 100% − average % miss (MAPE) on 8 unseen test weeks.</p>
            </>
          ) : <p className="text-[13px] text-[#444444]">Loading model results…</p>}
        </GlanceCard>
      </div>

      {/* Call to action */}
      {onOpen && (
        <button onClick={() => onOpen('my-bill')}
          className="group rounded-2xl border-2 border-dashed border-[#F2A93B] bg-[#FFF8EA] p-5 flex items-center gap-4 text-left hover:bg-[#FFF1D6] transition-colors">
          <span className="w-12 h-12 rounded-xl bg-[#F2A93B] text-[#0B3D2E] flex items-center justify-center">
            <span className="material-symbols-outlined text-[28px]">calculate</span>
          </span>
          <span className="flex-1">
            <span className="block text-[17px] font-semibold text-[#0B3D2E]">How much more does your own monthly shopping cost?</span>
            <span className="block text-[14px] text-[#4A5A53]">Enter what you buy and see the difference in rupees, item by item.</span>
          </span>
          <span className="material-symbols-outlined text-[28px] text-[#0B3D2E] transition-transform group-hover:translate-x-1">arrow_forward</span>
        </button>
      )}
    </div>
  )
}
