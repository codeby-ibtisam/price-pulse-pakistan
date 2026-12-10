import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  ReferenceLine, Cell, ScatterChart, Scatter,
} from 'recharts'
import { DashboardData } from '../types'
import StatusPill from '../dv/StatusPill'
import { PageHero } from '../dv/hero'
import { StatusKey } from '../dv/chartStyle'

interface Props { data: DashboardData }

const SIGNIFICANCE = 0.05

function fmtP(p: number): string {
  return p < 0.0001 ? '< 0.0001' : p.toFixed(4)
}

/** "p = 0.0123" or "p < 0.0001" (never "p = < 0.0001"). */
function pEq(p: number): string {
  return p < 0.0001 ? 'p < 0.0001' : `p = ${p.toFixed(4)}`
}

function TestCard({
  name, pValue, statValue, statLabel, passed, interpretation, verdict, status,
}: {
  name: string
  pValue: number
  statValue: number
  statLabel: string
  passed: boolean
  interpretation: string
  /** Plain-language result, e.g. "Prices follow a trend". */
  verdict: string
  status: StatusKey
}) {
  return (
    <div className="glass-card rounded-xl p-5">
      <div className="flex justify-between items-start mb-3">
        <h4 className="text-headline-sm text-on-surface">{name}</h4>
        <span className="text-[11px] text-on-surface-variant uppercase tracking-wider">
          {passed ? 'Significant' : 'Not significant'}
        </span>
      </div>
      <div className="mb-3"><StatusPill status={status}>{verdict}</StatusPill></div>
      <div className="flex items-baseline gap-2 mb-3">
        <span className="text-headline-md font-semibold data-mono text-primary">{fmtP(pValue)}</span>
        <span className="text-label-sm text-on-surface-variant">p-value</span>
      </div>
      <p className="text-body-sm text-on-surface-variant mb-2">
        {statLabel}: <span className="font-semibold data-mono text-on-surface">{statValue.toFixed(4)}</span>
      </p>
      <div className="mt-3 pt-3 border-t border-outline-variant">
        <p className="text-body-sm text-on-surface-variant leading-relaxed">{interpretation}</p>
      </div>
    </div>
  )
}

function CorrelogramCard({ title, subtitle, values, ci }: {
  title: string; subtitle: string; values: number[]; ci: number
}) {
  const rows = values.map((value, i) => ({ lag: `L${i + 1}`, value }))
  const lo = Math.floor((Math.min(-ci, ...values) - 0.05) * 5) / 5
  const yTicks: number[] = []
  for (let t = lo; t <= 1.0001; t += 0.2) yTicks.push(Math.round(t * 10) / 10)
  return (
    <div className="glass-card rounded-xl p-5">
      <h3 className="text-headline-sm text-on-surface mb-1">{title}</h3>
      <p className="text-body-sm text-on-surface-variant mb-4">{subtitle}</p>
      <ResponsiveContainer width="100%" height={220}>
        <BarChart data={rows} margin={{ top: 10, right: 10, left: 0, bottom: 18 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E4EBE7" />
          <XAxis dataKey="lag" tick={{ fontSize: 12, fill: '#55635D' }}
            label={{ value: 'Lag (weeks back)', position: 'insideBottom', offset: -12, fontSize: 12, fill: '#55635D' }} />
          <YAxis domain={[lo, 1]} ticks={yTicks} tick={{ fontSize: 12, fill: '#55635D' }} width={40}
            tickFormatter={(v: number) => v.toFixed(1)} />
          <Tooltip contentStyle={{ borderRadius: 10, border: '1px solid #D5E0DA', boxShadow: '0 8px 24px rgba(11,61,46,0.14)', fontSize: 12 }} />
          <ReferenceLine y={ci} stroke="#13795A" strokeDasharray="4 2" />
          <ReferenceLine y={-ci} stroke="#13795A" strokeDasharray="4 2" />
          <ReferenceLine y={0} stroke="#C3CFCA" />
          <Bar dataKey="value" radius={[2, 2, 0, 0]}>
            {rows.map((entry, i) => (
              <Cell key={i} fill={Math.abs(entry.value) > ci ? '#13795A' : '#CFDAD5'} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
      <p className="text-label-sm text-on-surface-variant mt-2">
        Dashed lines mark the 95% band (±{ci.toFixed(3)}). Black bars lie outside it (significant); grey bars are not significant.
      </p>
    </div>
  )
}

export default function StatisticalTestsPanel({ data }: Props) {
  const s = data.stats
  if (!s) return <p className="text-body-md text-on-surface-variant">Loading statistical tests…</p>

  const adfStationary = s.adf.p_value < SIGNIFICANCE
  const kpssNonStationary = s.kpss.p_value < SIGNIFICANCE
  const lb1 = s.ljung_box.find(r => r.lag === 1) ?? s.ljung_box[0]
  const lbAll = s.ljung_box.every(r => r.p_value < SIGNIFICANCE)
  const swNormal = s.shapiro.p_value >= SIGNIFICANCE
  const sigPacf = s.pacf.map((v, i) => ({ lag: i + 1, v })).filter(x => Math.abs(x.v) > s.ci95)
  const acfAllSig = s.acf.filter(v => Math.abs(v) > s.ci95).length
  const crit = s.adf.critical_values ?? {}

  const stationarityVerdict = !adfStationary && kpssNonStationary
    ? 'Non-stationary (both tests agree)'
    : adfStationary && !kpssNonStationary
      ? 'Stationary (both tests agree)'
      : 'Mixed evidence (tests disagree)'

  // Q-Q scale
  const xs = s.qq.map(p => p.theoretical)
  const ys = s.qq.map(p => p.sample)
  const lo = Math.min(...xs, ...ys)
  const hi = Math.max(...xs, ...ys)
  const qqTicks: number[] = []
  for (let t = Math.floor(lo); t <= Math.ceil(hi); t++) qqTicks.push(t)

  return (
    <div className="flex flex-col gap-6">
      <PageHero
        eyebrow={`Statistical tests · weekly basket series · ${s.series_length} PBS releases`}
        title={<>Prices follow a trend and {lbAll ? 'each week strongly echoes the last' : 'weeks are only loosely linked'}, so the forecast must respect time order</>}
        subtitle="These tests decide how the models are built: the train-test split keeps weeks in order (no shuffling), and last weeks’ prices are used as inputs."
        facts={[
          { icon: 'trending_up', value: adfStationary ? 'Steady level' : 'Has a trend', label: `ADF p = ${s.adf.p_value.toFixed(3)}, KPSS p = ${s.kpss.p_value.toFixed(3)}`, tone: adfStationary ? 'good' : 'warn' },
          { icon: 'repeat', value: s.pacf[0] ?? 0, format: v => v.toFixed(2), label: 'link to last week (PACF lag 1)', tone: 'good' },
          { icon: 'stacked_line_chart', value: `${acfAllSig} of ${s.acf.length}`, label: 'past weeks clearly related (ACF)' },
          { icon: 'query_stats', value: swNormal ? 'Normal' : 'Not normal', label: `Shapiro-Wilk p = ${s.shapiro.p_value.toFixed(4)}`, tone: swNormal ? 'good' : 'warn' },
        ]}
      />

      <div>
        <h3 className="text-headline-sm text-on-surface mb-4">Stationarity and autocorrelation</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <TestCard
            name="ADF Test"
            pValue={s.adf.p_value}
            statLabel="ADF statistic"
            statValue={s.adf.statistic}
            passed={adfStationary}
            verdict={adfStationary ? 'Prices hold a steady level' : 'Prices follow a trend (handled)'}
            status={adfStationary ? 'good' : 'warn'}
            interpretation={adfStationary
              ? `${pEq(s.adf.p_value)} < 0.05: reject H₀ (unit root). The series looks stationary.`
              : `${pEq(s.adf.p_value)} ≥ 0.05: we cannot reject H₀ (unit root). The series behaves as non-stationary, so a first-difference feature (national_avg_diff1) is added and the split must respect time.`}
          />
          <TestCard
            name="KPSS Test"
            pValue={s.kpss.p_value}
            statLabel="KPSS statistic"
            statValue={s.kpss.statistic}
            passed={kpssNonStationary}
            verdict={kpssNonStationary ? 'Confirms the trend (handled)' : 'Prices hold a steady level'}
            status={kpssNonStationary ? 'warn' : 'good'}
            interpretation={kpssNonStationary
              ? `${pEq(s.kpss.p_value)} < 0.05: reject H₀ (stationarity). KPSS also finds the series non-stationary${!adfStationary ? ', agreeing with ADF' : ''}.`
              : `${pEq(s.kpss.p_value)} ≥ 0.05: KPSS cannot reject stationarity.`}
          />
          <TestCard
            name={`Ljung-Box Q(${lb1.lag})`}
            pValue={lb1.p_value}
            statLabel="Q statistic"
            statValue={lb1.statistic}
            passed={lb1.p_value < SIGNIFICANCE}
            verdict={lb1.p_value < SIGNIFICANCE ? 'Past weeks help predict the next' : 'Past weeks say little'}
            status={lb1.p_value < SIGNIFICANCE ? 'good' : 'warn'}
            interpretation={lbAll
              ? `p < 0.05 at every tested lag (${s.ljung_box.map(r => r.lag).join(', ')}): this week's price level is strongly related to earlier weeks. This justifies the lag-1/2/3 and rolling-mean features.`
              : `Autocorrelation is not significant at every tested lag; lag features are less clearly justified.`}
          />
        </div>
      </div>

      <div className="glass-card rounded-xl overflow-hidden">
        <div className="p-5 border-b border-outline-variant flex flex-wrap gap-3 justify-between items-center">
          <div>
            <h3 className="text-headline-sm text-on-surface">ADF Test — full results</h3>
            <p className="text-label-md text-on-surface-variant mt-1">Augmented Dickey-Fuller, lag length chosen by AIC</p>
          </div>
          <StatusPill status={adfStationary ? 'good' : 'warn'}>{stationarityVerdict}</StatusPill>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-surface-container-low text-label-sm text-on-surface-variant uppercase tracking-wider">
                <th className="py-3 px-5">Metric</th>
                <th className="py-3 px-5 text-right">Value</th>
                <th className="py-3 px-5 text-right">Critical (1%)</th>
                <th className="py-3 px-5 text-right">Critical (5%)</th>
                <th className="py-3 px-5 text-right">Critical (10%)</th>
              </tr>
            </thead>
            <tbody className="text-body-sm text-on-surface divide-y divide-outline-variant/30">
              <tr>
                <td className="py-3 px-5 font-medium">ADF statistic</td>
                <td className="py-3 px-5 text-right data-mono">{s.adf.statistic.toFixed(3)}</td>
                <td className="py-3 px-5 text-right data-mono text-on-surface-variant">{crit['1%']?.toFixed(3)}</td>
                <td className="py-3 px-5 text-right data-mono text-on-surface-variant">{crit['5%']?.toFixed(3)}</td>
                <td className="py-3 px-5 text-right data-mono text-on-surface-variant">{crit['10%']?.toFixed(3)}</td>
              </tr>
              <tr>
                <td className="py-3 px-5 font-medium">p-value</td>
                <td className="py-3 px-5 text-right data-mono font-bold">{fmtP(s.adf.p_value)}</td>
                <td className="py-3 px-5 text-right text-on-surface-variant text-label-sm" colSpan={3}>
                  Stationary only if the statistic is below the critical value (p &lt; 0.05)
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <CorrelogramCard
          title="Autocorrelation Function (ACF)"
          subtitle={`${acfAllSig} of ${s.acf.length} lags significant; slow decay = strong persistence (trend)`}
          values={s.acf}
          ci={s.ci95}
        />
        <CorrelogramCard
          title="Partial Autocorrelation (PACF)"
          subtitle={sigPacf.length
            ? `Significant at lag ${sigPacf.map(x => x.lag).join(', ')}; lag 1 dominates (${s.pacf[0].toFixed(2)})`
            : 'No significant partial autocorrelation'}
          values={s.pacf}
          ci={s.ci95}
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pb-4">
        <div className="glass-card rounded-xl p-5">
          <h3 className="text-headline-sm text-on-surface mb-1">Q-Q plot — normality check</h3>
          <p className="text-body-sm text-on-surface-variant mb-4">
            Standardised weekly basket values against normal quantiles. Shapiro-Wilk W = {s.shapiro.statistic.toFixed(3)},
            {pEq(s.shapiro.p_value)}; D'Agostino K² = {s.dagostino.statistic.toFixed(2)}, {pEq(s.dagostino.p_value)}.
          </p>
          <ResponsiveContainer width="100%" height={260}>
            <ScatterChart margin={{ top: 10, right: 16, left: 4, bottom: 22 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E4EBE7" />
              <XAxis type="number" dataKey="theoretical" domain={[Math.floor(lo), Math.ceil(hi)]} ticks={qqTicks}
                tick={{ fontSize: 12, fill: '#55635D' }}
                label={{ value: 'Expected if normal (theoretical quantiles)', position: 'insideBottom', offset: -14, fontSize: 12, fill: '#55635D' }} />
              <YAxis type="number" dataKey="sample" domain={[Math.floor(lo), Math.ceil(hi)]} ticks={qqTicks}
                tick={{ fontSize: 12, fill: '#55635D' }} width={44}
                label={{ value: 'Observed quantiles', angle: -90, position: 'insideLeft', offset: 10, fontSize: 12, fill: '#55635D', style: { textAnchor: 'middle' } }} />
              <Tooltip contentStyle={{ borderRadius: 10, border: '1px solid #D5E0DA', boxShadow: '0 8px 24px rgba(11,61,46,0.14)', fontSize: 12 }}
                formatter={(v: number) => v.toFixed(2)} />
              <ReferenceLine segment={[{ x: Math.floor(lo), y: Math.floor(lo) }, { x: Math.ceil(hi), y: Math.ceil(hi) }]}
                stroke="#ba1a1a" strokeDasharray="4 3" ifOverflow="hidden" />
              <Scatter data={s.qq} fill="#13795A" fillOpacity={0.85} animationDuration={900} animationEasing="ease-out" />
            </ScatterChart>
          </ResponsiveContainer>
          <p className="text-label-sm text-on-surface-variant mt-2 text-center">
            {swNormal
              ? 'Points stay close to the dashed line: no evidence against normality at the 5% level.'
              : 'Points bend away from the dashed line: the weekly values are not normally distributed.'}
          </p>
        </div>

        <div className="glass-card rounded-xl p-5">
          <h3 className="text-headline-sm text-on-surface mb-4">Key findings</h3>
          <div className="flex flex-col gap-3">
            {[
              {
                finding: `ADF ${pEq(s.adf.p_value)}, KPSS ${pEq(s.kpss.p_value)}: ${stationarityVerdict.toLowerCase()}`,
                impact: 'Differenced feature added; random shuffling is ruled out, so the split is chronological',
                icon: 'trending_flat',
              },
              {
                finding: `Ljung-Box Q(${lb1.lag}) ${pEq(lb1.p_value)}: ${lb1.p_value < SIGNIFICANCE ? 'strong autocorrelation' : 'weak autocorrelation'}`,
                impact: 'Justifies lag 1/2/3 and rolling-mean features',
                icon: 'repeat',
              },
              {
                finding: `PACF at lag 1 = ${s.pacf[0].toFixed(2)}`,
                impact: 'Mostly AR(1)-like structure: last week\'s price is the main predictor',
                icon: 'bar_chart',
              },
              {
                finding: `Shapiro-Wilk ${pEq(s.shapiro.p_value)}: ${swNormal ? 'consistent with normal' : 'not normal'}`,
                impact: swNormal ? 'Parametric error assumptions are acceptable' : 'No model here needs a normal target; residuals are checked after fitting',
                icon: 'done_all',
              },
            ].map(({ finding, impact, icon }) => (
              <div key={finding} className="flex gap-3 p-3 bg-surface-container-low rounded-lg">
                <span className="material-symbols-outlined text-secondary text-[20px] mt-0.5 flex-shrink-0">{icon}</span>
                <div>
                  <p className="text-body-sm font-semibold text-on-surface">{finding}</p>
                  <p className="text-label-md text-on-surface-variant mt-0.5">{impact}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
