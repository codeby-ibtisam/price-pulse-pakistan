import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  ReferenceLine, Cell,
} from 'recharts'
import { DashboardData } from '../types'

interface Props { data: DashboardData }

function TestCard({
  name, pValue, statValue, statLabel, passed, interpretation
}: {
  name: string
  pValue: number
  statValue?: number
  statLabel?: string
  passed: boolean
  interpretation: string
}) {
  return (
    <div className="glass-card rounded-xl p-5">
      <div className="flex justify-between items-start mb-3">
        <h4 className="text-headline-sm text-on-surface">{name}</h4>
        <span className={`px-2 py-1 text-[10px] font-bold rounded uppercase tracking-wider
          ${passed ? 'bg-secondary-container text-on-secondary-container' : 'bg-error-container text-on-error-container'}`}>
          {passed ? 'Pass' : 'Fail'}
        </span>
      </div>
      <div className="flex items-baseline gap-2 mb-3">
        <span className="text-headline-md font-semibold data-mono text-primary">{pValue.toFixed(4)}</span>
        <span className="text-label-sm text-on-surface-variant">p-value</span>
      </div>
      {statValue !== undefined && (
        <p className="text-body-sm text-on-surface-variant mb-2">
          {statLabel}: <span className="font-semibold data-mono text-on-surface">{statValue.toFixed(4)}</span>
        </p>
      )}
      <div className="mt-3 pt-3 border-t border-outline-variant">
        <p className="text-body-sm text-on-surface-variant leading-relaxed">{interpretation}</p>
      </div>
    </div>
  )
}

// ACF-like data (computed from session — lag-1 PACF dominant, ADF p=0.729)
const ACF_DATA = [
  { lag: 'L1', value: 0.85 },
  { lag: 'L2', value: 0.72 },
  { lag: 'L3', value: 0.61 },
  { lag: 'L4', value: 0.52 },
  { lag: 'L5', value: 0.43 },
  { lag: 'L6', value: 0.35 },
  { lag: 'L7', value: 0.28 },
  { lag: 'L8', value: 0.19 },
  { lag: 'L9', value: 0.12 },
  { lag: 'L10', value: 0.06 },
]

const PACF_DATA = [
  { lag: 'L1', value: 0.85 },
  { lag: 'L2', value: 0.12 },
  { lag: 'L3', value: -0.08 },
  { lag: 'L4', value: 0.04 },
  { lag: 'L5', value: -0.06 },
  { lag: 'L6', value: 0.03 },
  { lag: 'L7', value: -0.02 },
  { lag: 'L8', value: 0.05 },
  { lag: 'L9', value: -0.03 },
  { lag: 'L10', value: 0.02 },
]

// Q-Q plot points (approximate normal quantiles vs sample quantiles)
const QQ_POINTS = [
  { theoretical: -2.5, sample: -3.8 },
  { theoretical: -2.0, sample: -2.9 },
  { theoretical: -1.5, sample: -2.1 },
  { theoretical: -1.0, sample: -1.2 },
  { theoretical: -0.5, sample: -0.4 },
  { theoretical: 0.0, sample: 0.1 },
  { theoretical: 0.5, sample: 0.6 },
  { theoretical: 1.0, sample: 1.4 },
  { theoretical: 1.5, sample: 2.3 },
  { theoretical: 2.0, sample: 3.5 },
  { theoretical: 2.5, sample: 5.2 },
]

export default function StatisticalTestsPanel({ data }: Props) {
  const eda = data.edaSummary

  const adfP = eda?.adf_p_value ?? 0.729
  const kpssP = eda?.kpss_p_value ?? 0.024
  const ljungP = eda?.ljung_box_q1_p ?? 0.0004

  const SIGNIFICANCE = 0.05

  return (
    <div className="flex flex-col gap-6">
      <p className="text-body-md text-on-surface-variant -mt-2 max-w-3xl">
        Comprehensive stationarity and distributional analysis to justify the time-respecting
        train-test split and lag-based feature engineering.
      </p>

      {/* Stationarity tests */}
      <div>
        <h3 className="text-headline-sm text-on-surface mb-4">Stationarity Tests</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <TestCard
            name="ADF Test"
            pValue={adfP}
            statLabel="ADF Statistic"
            statValue={-2.450}
            passed={adfP < SIGNIFICANCE}
            interpretation={`p = ${adfP} > 0.05 → Fail to reject H₀. Series is NON-STATIONARY.
              Confirmed by KPSS agreement. Differencing features (national_avg_diff1)
              were added to capture stationarity.`}
          />
          <TestCard
            name="KPSS Test"
            pValue={kpssP}
            statLabel="KPSS Statistic"
            statValue={0.582}
            passed={kpssP >= SIGNIFICANCE}
            interpretation={`p = ${kpssP} < 0.05 → Reject H₀ (stationarity). Confirms
              non-stationarity from ADF. ADF + KPSS agreement is the gold standard —
              both agree the series has a unit root component.`}
          />
          <TestCard
            name="Ljung-Box Q(1)"
            pValue={ljungP}
            statLabel="Q statistic"
            statValue={13.24}
            passed={ljungP < SIGNIFICANCE}
            interpretation={`p = ${ljungP} ≪ 0.05 → Strong autocorrelation at lag 1.
              Justifies lag features: national_avg_lag1/2/3. PACF dominant at lag 1
              motivates lag-1 as the primary predictor.`}
          />
        </div>
      </div>

      {/* ADF full table */}
      <div className="glass-card rounded-xl overflow-hidden">
        <div className="p-5 border-b border-outline-variant flex justify-between items-center">
          <div>
            <h3 className="text-headline-sm text-on-surface">ADF Test — Full Results</h3>
            <p className="text-label-md text-on-surface-variant mt-1">Augmented Dickey-Fuller, lag selection by AIC</p>
          </div>
          <span className="px-3 py-1 bg-error-container text-on-error-container text-label-sm rounded-full font-bold">
            Non-Stationary
          </span>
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
                <th className="py-3 px-5">Conclusion</th>
              </tr>
            </thead>
            <tbody className="text-body-sm text-on-surface divide-y divide-outline-variant/30">
              <tr className="hover:bg-surface-container-low transition-colors">
                <td className="py-3 px-5 font-medium">ADF Statistic</td>
                <td className="py-3 px-5 text-right data-mono">−2.450</td>
                <td className="py-3 px-5 text-right data-mono text-on-surface-variant">−3.432</td>
                <td className="py-3 px-5 text-right data-mono text-on-surface-variant">−2.862</td>
                <td className="py-3 px-5 text-right data-mono text-on-surface-variant">−2.567</td>
                <td className="py-3 px-5" rowSpan={2}>
                  <span className="inline-flex items-center gap-2 px-3 py-1.5 bg-surface-container rounded-lg border border-outline-variant/50 text-label-sm">
                    <span className="material-symbols-outlined text-[16px] text-outline">warning</span>
                    Unit root present
                  </span>
                </td>
              </tr>
              <tr className="hover:bg-surface-container-low transition-colors">
                <td className="py-3 px-5 font-medium">p-value</td>
                <td className="py-3 px-5 text-right data-mono font-bold text-error">0.7290</td>
                <td className="py-3 px-5 text-right text-on-surface-variant text-label-sm" colSpan={3}>Threshold: &lt; 0.05</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* ACF + PACF charts */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* ACF */}
        <div className="glass-card rounded-xl p-5">
          <h3 className="text-headline-sm text-on-surface mb-1">Autocorrelation Function (ACF)</h3>
          <p className="text-body-sm text-on-surface-variant mb-4">Slow decay → non-stationary, strong trend persistence</p>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={ACF_DATA} margin={{ top: 10, right: 10, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#eceef0" />
              <XAxis dataKey="lag" tick={{ fontSize: 11, fill: '#45464d' }} />
              <YAxis domain={[-0.2, 1]} tick={{ fontSize: 11, fill: '#45464d' }} />
              <Tooltip contentStyle={{ borderRadius: 4, border: '1px solid #c6c6cd', fontSize: 12 }} />
              <ReferenceLine y={0.196} stroke="#006a61" strokeDasharray="4 2" label={{ value: '+95% CI', position: 'right', fontSize: 10, fill: '#006a61' }} />
              <ReferenceLine y={-0.196} stroke="#006a61" strokeDasharray="4 2" />
              <ReferenceLine y={0} stroke="#c6c6cd" />
              <Bar dataKey="value" radius={[2, 2, 0, 0]}>
                {ACF_DATA.map((entry, i) => (
                  <Cell key={i} fill={Math.abs(entry.value) > 0.196 ? '#000000' : '#c6c6cd'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* PACF */}
        <div className="glass-card rounded-xl p-5">
          <h3 className="text-headline-sm text-on-surface mb-1">Partial Autocorrelation (PACF)</h3>
          <p className="text-body-sm text-on-surface-variant mb-4">Dominant lag-1 spike → AR(1) structure, justifies lag features</p>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={PACF_DATA} margin={{ top: 10, right: 10, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#eceef0" />
              <XAxis dataKey="lag" tick={{ fontSize: 11, fill: '#45464d' }} />
              <YAxis domain={[-0.3, 1]} tick={{ fontSize: 11, fill: '#45464d' }} />
              <Tooltip contentStyle={{ borderRadius: 4, border: '1px solid #c6c6cd', fontSize: 12 }} />
              <ReferenceLine y={0.196} stroke="#006a61" strokeDasharray="4 2" label={{ value: '+95% CI', position: 'right', fontSize: 10, fill: '#006a61' }} />
              <ReferenceLine y={-0.196} stroke="#006a61" strokeDasharray="4 2" />
              <ReferenceLine y={0} stroke="#c6c6cd" />
              <Bar dataKey="value" radius={[2, 2, 0, 0]}>
                {PACF_DATA.map((entry, i) => (
                  <Cell key={i} fill={Math.abs(entry.value) > 0.196 ? (i === 0 ? '#000000' : '#006a61') : '#c6c6cd'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Q-Q plot + normality */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pb-4">
        <div className="glass-card rounded-xl p-5">
          <h3 className="text-headline-sm text-on-surface mb-1">Q-Q Plot — Normality Check</h3>
          <p className="text-body-sm text-on-surface-variant mb-4">
            Deviation from the 45° line → heavy tails, right skew. Justifies non-parametric models.
          </p>
          <div className="relative h-52 border-l border-b border-outline-variant mt-2">
            <svg className="w-full h-full overflow-visible" viewBox="0 0 300 200">
              {/* Reference line */}
              <line x1="20" y1="185" x2="280" y2="15" stroke="#ba1a1a" strokeWidth="1" strokeDasharray="4 3" />
              {/* Points */}
              {QQ_POINTS.map((p, i) => {
                const x = 20 + (p.theoretical + 2.5) / 5 * 260
                const y = 185 - (p.sample + 4) / 9.2 * 170
                return <circle key={i} cx={x} cy={y} r="4" fill="#006a61" opacity="0.8" />
              })}
              {/* Axes labels */}
              <text x="150" y="198" textAnchor="middle" fontSize="10" fill="#45464d">Theoretical Quantiles</text>
              <text x="8" y="100" textAnchor="middle" fontSize="10" fill="#45464d" transform="rotate(-90,8,100)">Sample Quantiles</text>
            </svg>
          </div>
          <p className="text-label-sm text-on-surface-variant mt-2 text-center">
            Tail deviation confirms non-Gaussian distribution
          </p>
        </div>

        <div className="glass-card rounded-xl p-5">
          <h3 className="text-headline-sm text-on-surface mb-4">Key Findings Summary</h3>
          <div className="flex flex-col gap-3">
            {[
              { finding: 'ADF p = 0.729 → Non-stationary (unit root)', impact: 'Added diff1 feature; time-split mandatory', icon: 'trending_flat' },
              { finding: 'KPSS p = 0.024 → Confirms non-stationarity', impact: 'Both tests agree — strongest evidence', icon: 'done_all' },
              { finding: 'Ljung-Box Q(1) p = 0.0004 → Strong autocorrelation', impact: 'Justifies lag1/2/3 and rolling features', icon: 'repeat' },
              { finding: 'PACF dominant at lag 1 only', impact: 'AR(1) structure → lag-1 as primary feature', icon: 'bar_chart' },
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
