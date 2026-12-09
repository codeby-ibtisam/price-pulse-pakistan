import { useState } from 'react'
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts'
import { DashboardData } from '../types'
import { fmtDate, toMs } from '../dv/chartStyle'

interface Props { data: DashboardData }

const DAY_MS = 86_400_000
const GAP_DAYS = 10

const pkr = (v: number) => `Rs ${v.toLocaleString('en-US', { maximumFractionDigits: 2 })}`

export default function PreprocessingPanel({ data }: Props) {
  const [openIndex, setOpenIndex] = useState<number | null>(0)
  const s = data.stats
  if (!s) return <p className="text-body-md text-on-surface-variant">Loading preprocessing summary…</p>
  const p = s.preprocessing

  // Real date axis: a null point after each gap breaks the line so missing weeks stay visible.
  const series: { ms: number; raw: number | null }[] = []
  p.basket.forEach((b, i) => {
    const ms = toMs(b.week)
    if (i > 0 && (ms - toMs(p.basket[i - 1].week)) / DAY_MS > GAP_DAYS) {
      series.push({ ms: ms - 7 * DAY_MS, raw: null })
    }
    series.push({ ms, raw: b.raw })
  })
  const kept = p.outlier_treatment.keep ?? 0
  const nFlagged = Object.values(p.outlier_treatment).reduce((a, b) => a + b, 0)
  const unchanged = p.basket.every(b => Math.abs(b.raw - b.treated) < 0.005)

  const steps = [
    {
      icon: 'rule',
      title: 'Missing values: forward-fill, then back-fill within each item',
      body: `The master file has ${p.null_cells} empty cells, so no price had to be filled in. The rule stays in the
             pipeline for future releases: a missing price takes the item's previous weekly value (or the next one if
             it is the first week), which never uses information from another item.`,
      formula: 'p(i,t) missing → p(i,t−1); if t is the first week → p(i,t+1)',
    },
    {
      icon: 'compress',
      title: 'Zero prices: kept as "not sold"',
      body: `${p.zero_prices} city prices are zero. All of them are IRRI rice in Gujranwala, Sialkot and Lahore, zero in every
             one of the ${p.n_weeks} releases: the item is simply not sold there. A zero that appeared in only 1–2 weeks would be
             treated as a data error and filled; none was found.`,
      formula: 'zero in all weeks for (item, city) → keep; zero in 1–2 weeks → fill',
    },
    {
      icon: 'warning',
      title: 'Outliers: three methods, then a decision per item',
      body: `IQR, Z-score and modified Z-score were applied to each item's national price. ${p.outliers_any_method} item-weeks
             were flagged by at least one method and ${p.outliers_all_methods} by all three. The ${nFlagged} IQR-flagged rows belong to
             ${p.outlier_items.length} items (${p.outlier_items.map(o => o.description.split(' (')[0]).join(', ')}). Each was checked and
             classified as a genuine price shock, seasonal spike or structural break (a tariff or price revision), so ${kept} of
             ${nFlagged} were kept unchanged: removing them would hide real price changes.`,
      formula: 'IQR: x < Q1 − 1.5·IQR or x > Q3 + 1.5·IQR;  Z = (x − μ)/σ, |Z| > 3;  modified Z > 3.5',
    },
    {
      icon: 'schedule',
      title: 'Date gaps: respected, not filled',
      body: `PBS published no release for ${p.missing_weeks} weeks between ${fmtDate(p.first_week)} and ${fmtDate(p.last_week)}
             (${p.gaps.map(g => `${fmtDate(g.from)} → ${fmtDate(g.to)}`).join('; ')}). These weeks are not invented; charts use real
             dates so the gaps stay visible, and lag features simply use the previous available release.`,
      formula: `gap > ${GAP_DAYS} days between releases → missing week`,
    },
  ]

  const cards = [
    { icon: 'playlist_remove', label: 'Missing weeks', value: String(p.missing_weeks), badge: 'Not published by PBS', badgeColor: 'bg-error-container text-on-error-container' },
    { icon: 'content_copy', label: 'Empty cells', value: String(p.null_cells), badge: 'None to fill', badgeColor: 'bg-surface-container text-on-surface-variant' },
    { icon: 'warning', label: 'Zero prices', value: String(p.zero_prices), badge: 'Kept as not sold', badgeColor: 'bg-secondary-container text-on-secondary-container' },
    { icon: 'check_circle', label: 'Final records', value: p.final_records.toLocaleString('en-US'), badge: `${p.n_weeks} weeks × 51 items`, badgeColor: 'bg-secondary-container text-on-secondary-container' },
  ]

  return (
    <div className="flex flex-col gap-6">
      <p className="text-body-md text-on-surface-variant -mt-2">
        Data cleaning decisions with their justification, computed from the master file.
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map(({ icon, label, value, badge, badgeColor }) => (
          <div key={label} className="glass-card rounded-xl p-6 flex flex-col gap-2 relative overflow-hidden">
            <div className="absolute top-0 right-0 p-4 opacity-10">
              <span className="material-symbols-outlined text-[48px]">{icon}</span>
            </div>
            <span className="text-label-md text-on-surface-variant uppercase tracking-wider">{label}</span>
            <div className="flex items-baseline gap-2 flex-wrap">
              <span className="text-headline-lg text-on-surface font-semibold">{value}</span>
              <span className={`text-label-sm px-1.5 py-0.5 rounded ${badgeColor}`}>{badge}</span>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 glass-card rounded-xl p-5 flex flex-col">
          <h3 className="text-headline-sm text-on-surface">Weekly basket mean after cleaning</h3>
          <p className="text-body-sm text-on-surface-variant mb-4">
            Mean national price of the 51 items per release, PKR, real date axis
          </p>
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={series} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#eceef0" />
              <XAxis
                dataKey="ms" type="number" scale="time" domain={['dataMin', 'dataMax']}
                tickFormatter={v => new Date(v).toLocaleDateString('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' })}
                tick={{ fontSize: 11, fill: '#45464d' }}
              />
              <YAxis tick={{ fontSize: 11, fill: '#45464d' }} width={60} tickFormatter={v => `Rs ${v}`} domain={['auto', 'auto']} />
              <Tooltip
                contentStyle={{ borderRadius: 4, border: '1px solid #c6c6cd', fontSize: 12 }}
                labelFormatter={v => fmtDate(new Date(v as number).toISOString().slice(0, 10))}
                formatter={(v: number) => [pkr(v), 'Basket mean']}
              />
              <Line type="linear" dataKey="raw" stroke="#006a61" strokeWidth={2} dot={{ r: 2.5, fill: '#006a61' }} connectNulls={false} animationDuration={900} animationEasing="ease-out" />
            </LineChart>
          </ResponsiveContainer>
          <p className="text-label-sm text-on-surface-variant mt-2 text-center">
            Breaks in the line are the {p.missing_weeks} weeks PBS did not publish.
            {unchanged ? ' Outlier treatment kept every flagged value, so the cleaned series equals the raw one.' : ''}
          </p>
        </div>

        <div className="glass-card rounded-xl p-5 flex flex-col">
          <h3 className="text-headline-sm text-on-surface mb-1">Price range summary</h3>
          <p className="text-body-sm text-on-surface-variant mb-4">National average price, all {p.final_records.toLocaleString('en-US')} item-weeks</p>
          <div className="flex-1 flex flex-col justify-center gap-4">
            {[
              { label: 'Min', value: p.national_avg.min },
              { label: 'Q1 (25%)', value: p.national_avg.q1 },
              { label: 'Median (50%)', value: p.national_avg.median },
              { label: 'Mean', value: p.national_avg.mean },
              { label: 'Q3 (75%)', value: p.national_avg.q3 },
              { label: 'Max', value: p.national_avg.max },
            ].map(({ label, value }) => (
              <div key={label} className="flex items-center gap-3">
                <span className="text-body-sm text-on-surface-variant flex-1">{label}</span>
                <span className="text-body-sm font-semibold data-mono text-on-surface">{pkr(value)}</span>
              </div>
            ))}
          </div>
          <p className="text-label-sm text-on-surface-variant mt-4 text-center">
            Mean above median: a few expensive items (LPG cylinder, 5-litre cooking-oil tin, gas charges) pull the average up
          </p>
        </div>
      </div>

      <div className="glass-card rounded-xl p-6">
        <div className="flex items-center gap-2 mb-6">
          <span className="material-symbols-outlined text-primary">psychology</span>
          <h3 className="text-headline-sm text-on-surface">Preprocessing logic and justification</h3>
        </div>
        <div className="divide-y divide-outline-variant border-t border-outline-variant">
          {steps.map((step, i) => (
            <div key={i} className="py-4">
              <button
                onClick={() => setOpenIndex(openIndex === i ? null : i)}
                className="w-full flex justify-between items-center text-left"
              >
                <div className="flex items-center gap-3">
                  <span className="bg-surface-container-low p-1.5 rounded text-on-surface-variant">
                    <span className="material-symbols-outlined text-[20px]">{step.icon}</span>
                  </span>
                  <span className="text-headline-sm text-on-surface">{step.title}</span>
                </div>
                <span className={`material-symbols-outlined text-on-surface-variant transition-transform ${openIndex === i ? 'rotate-180' : ''}`}>
                  expand_more
                </span>
              </button>
              {openIndex === i && (
                <div className="mt-4 pl-12 pr-4 text-body-md text-on-surface-variant leading-relaxed">
                  <p>{step.body}</p>
                  <div className="mt-3 bg-surface-container-low p-3 rounded border border-outline-variant">
                    <code className="font-mono text-body-sm text-on-surface">{step.formula}</code>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
