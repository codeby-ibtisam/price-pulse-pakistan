import { useState } from 'react'
import ChartFrame from '../dv/ChartFrame'
import RankedBars from '../dv/RankedBars'
import RangeBox from '../dv/RangeBox'
import { DashboardData } from '../types'
import { PageHero } from '../dv/hero'
import { fmtDate } from '../dv/chartStyle'
import { GAP_DAYS } from '../dv/fillGaps'

interface Props { data: DashboardData }


/** Outlier reason codes from the pipeline, in plain words. */
const REASON: Record<string, string> = {
  genuine_shock: 'price shock',
  seasonal_spike: 'seasonal spike',
  structural_break: 'price revision',
}

const pkr0 = (v: number) => `Rs ${Math.round(v).toLocaleString('en-US')}`
const pkr = (v: number) => `Rs ${v.toLocaleString('en-US', { maximumFractionDigits: 2 })}`

export default function PreprocessingPanel({ data }: Props) {
  const [openIndex, setOpenIndex] = useState<number | null>(0)
  const s = data.stats
  if (!s) return <p className="text-body-md text-on-surface-variant">Loading preprocessing summary…</p>
  const p = s.preprocessing

  const kept = p.outlier_treatment.keep ?? 0
  const nFlagged = Object.values(p.outlier_treatment).reduce((a, b) => a + b, 0)
  const outliers = [...p.outlier_items]
    .map(o => ({
      name: o.description.split(' (')[0].replace(/\s+NATIONAL.*$/, ''),
      count: o.iqr_count,
      reason: REASON[o.classification] ?? o.classification.replace(/_/g, ' '),
    }))
    .sort((x, y) => y.count - x.count)
  // "Firewood: price revision; Tomatoes: seasonal spike; the other 5: price shock"
  const common = Object.entries(outliers.reduce<Record<string, number>>((m, o) => ({ ...m, [o.reason]: (m[o.reason] ?? 0) + 1 }), {}))
    .sort((x, y) => y[1] - x[1])[0]?.[0]
  const reasonSummary = [
    ...outliers.filter(o => o.reason !== common).map(o => `${o.name}: ${o.reason}`),
    `the other ${outliers.filter(o => o.reason === common).length}: ${common}`,
  ].join('; ')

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
      title: 'Date gaps: filled by linear interpolation, marked as estimated',
      body: `PBS published no release for ${p.missing_weeks} weeks between ${fmtDate(p.first_week)} and ${fmtDate(p.last_week)}
             (${p.gaps.map(g => `${fmtDate(g.from)} → ${fmtDate(g.to)}`).join('; ')}). For the charts each missing week is filled
             with the straight-line value between the release before and the release after (time-weighted linear
             interpolation), and drawn as a hollow dot on a dashed line, or a striped heatmap cell, so it is never mistaken for
             PBS data. Interpolation fits here because each gap is a single week between two known prices. A price that is not
             available on either side (an item not sold in a city) is not filled. The forecast models do not use these
             estimates: their lag features take the previous real release.`,
      formula: `gap > ${GAP_DAYS} days → missing week;  p(t) = p(a) + (p(b) − p(a))·(t − a)/(b − a)`,
    },
  ]

  return (
    <div className="flex flex-col gap-5">
      <PageHero
        eyebrow={`Preprocessing · master file · ${fmtDate(p.first_week)} – ${fmtDate(p.last_week)}`}
        title={<>The data needed almost no repair: <span className="text-[#1E7B45]">{p.null_cells} empty cells</span>, every real price kept</>}
        subtitle="Each cleaning step below states what we did and why. Missing weeks are filled by interpolation and marked as estimated; zero prices are kept as “not sold”."
        facts={[
          { icon: 'check_circle', value: p.final_records, label: 'final records, all kept', tone: 'good' },
          { icon: 'content_copy', value: p.null_cells, label: 'empty cells to fill', tone: 'good' },
          { icon: 'event_busy', value: p.missing_weeks, label: 'weeks not published by PBS', tone: 'warn' },
          { icon: 'block', value: p.zero_prices, label: 'zero prices kept as “not sold”', tone: 'warn' },
        ]}
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
        <div className="lg:col-span-2 min-w-0">
          <ChartFrame
            title={`${nFlagged} unusual item-weeks in ${outliers.length} items were all real price moves, so all ${kept} were kept`}
            subtitle="Weeks flagged by the IQR rule for each item, with the reason found when we checked it; no price was removed or changed"
            note={`Reason found: ${reasonSummary}. ${p.outliers_any_method} item-weeks were flagged by at least one of the three methods (IQR, Z-score, modified Z), ${p.outliers_all_methods} by all three. The ${p.missing_weeks} weeks PBS did not publish are filled by interpolation and marked as estimated in every chart.`}
            table={{
              columns: ['Item', 'Weeks flagged (IQR)', 'Reason', 'Treatment'],
              rows: outliers.map(o => [o.name, String(o.count), o.reason, 'kept']),
            }}
          >
            <RankedBars
              rows={outliers.map(o => ({ name: o.name, value: o.count, details: [`Reason: ${o.reason}`, 'Treatment: kept unchanged'] }))}
              xLabel="Weeks flagged as unusual (count)"
              formatValue={v => `${v} week${v === 1 ? '' : 's'}`}
              labelWidth={130}
              labelRoom={1.3}
            />
          </ChartFrame>
        </div>
        <div className="min-w-0">
          <ChartFrame
            title={`Half of all prices lie between ${pkr0(p.national_avg.q1)} and ${pkr0(p.national_avg.q3)}; a few dear items pull the mean above the median`}
            subtitle={`National average price of all ${p.final_records.toLocaleString('en-US')} item-weeks, PKR`}
            note="Box = middle half of prices; thick line = median; ◆ = mean; whiskers = cheapest and dearest. Log scale: each step is 10× the one before. LPG cylinder, cooking-oil tin and gas charges pull the mean up."
            table={{
              columns: ['Measure', 'Price'],
              rows: [
                ['Min', pkr(p.national_avg.min)], ['Q1 (25%)', pkr(p.national_avg.q1)], ['Median (50%)', pkr(p.national_avg.median)],
                ['Mean', pkr(p.national_avg.mean)], ['Q3 (75%)', pkr(p.national_avg.q3)], ['Max', pkr(p.national_avg.max)],
              ],
            }}
          >
            <RangeBox stats={p.national_avg} />
          </ChartFrame>
        </div>
      </div>

      <div className="glass-card p-6">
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
