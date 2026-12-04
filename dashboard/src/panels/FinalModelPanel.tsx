import { useState, useMemo } from 'react'
import {
  ComposedChart, Line, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar, Cell, Legend, ReferenceLine,
} from 'recharts'
import { DashboardData, PredictionRow } from '../types'

interface Props { data: DashboardData }

const FEATURE_LABELS: Record<string, string> = {
  city_price_mean: 'City Price Mean',
  national_avg_lag3: 'Lag-3 National Avg',
  rolling_mean_4: 'Rolling Mean (4wk)',
  national_avg_lag1: 'Lag-1 National Avg',
  national_avg_lag2: 'Lag-2 National Avg',
  rolling_mean_3: 'Rolling Mean (3wk)',
  national_avg_diff1: 'Diff-1 National Avg',
  commodity_code: 'Commodity Code',
  rolling_std_4: 'Rolling Std (4wk)',
  rolling_std_3: 'Rolling Std (3wk)',
  city_price_std: 'City Price Std',
  weekly_pct_change: 'Weekly % Change',
  week_sin: 'Week Sin',
  week_cos: 'Week Cos',
  month: 'Month',
  quarter: 'Quarter',
}

// Test period dates (Apr 16 – May 7, 2026)
const TEST_WEEKS = ['Apr 16', 'Apr 23', 'Apr 30', 'May 7']

// Generate future weekly date labels from May 14, 2026 → Jan 1, 2027
function generateFutureWeeks() {
  const weeks: string[] = []
  const start = new Date('2026-05-14')
  const end = new Date('2027-01-01')
  const cur = new Date(start)
  while (cur <= end) {
    weeks.push(cur.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }))
    cur.setDate(cur.getDate() + 7)
  }
  return weeks
}

const FUTURE_WEEKS = generateFutureWeeks() // ~34 weeks

export default function FinalModelPanel({ data }: Props) {
  const [showErrorBand, setShowErrorBand] = useState(true)
  const [featureModel, setFeatureModel] = useState<'Random_Forest' | 'XGBoost'>('Random_Forest')
  const [selectedCommodityCode, setSelectedCommodityCode] = useState<number>(0) // 0 = all
  const [forecastWeeks, setForecastWeeks] = useState<number>(0) // 0 = test only, max = FUTURE_WEEKS.length

  const { predictions, residuals, featureImportance, edaSummary, commodities } = data

  // Filter predictions by selected commodity
  const filteredPredictions = useMemo(() => {
    if (!predictions.length) return []
    if (selectedCommodityCode === 0) return predictions
    return predictions.filter((r: PredictionRow) => r.commodity_code === selectedCommodityCode)
  }, [predictions, selectedCommodityCode])

  // RF residuals sigma for error band
  const sigma = useMemo(() => {
    if (!residuals.length) return 0
    const rfRes = residuals.map(r => r.random_forest_residual)
    return Math.sqrt(rfRes.reduce((s, r) => s + r * r, 0) / rfRes.length)
  }, [residuals])

  // Build test period chart data: one point per test week (mean across all filtered commodities)
  const testChartData = useMemo(() => {
    if (!filteredPredictions.length) return []
    const weeks: Record<number, { actual: number[]; pred: number[] }> = { 1: { actual: [], pred: [] }, 2: { actual: [], pred: [] }, 3: { actual: [], pred: [] }, 4: { actual: [], pred: [] } }
    filteredPredictions.forEach((row: PredictionRow) => {
      weeks[row.week_in_test].actual.push(row.actual)
      weeks[row.week_in_test].pred.push(row.random_forest_pred)
    })
    return [1, 2, 3, 4].map(wk => {
      const actVals = weeks[wk].actual
      const predVals = weeks[wk].pred
      const actual = actVals.length ? actVals.reduce((a, b) => a + b, 0) / actVals.length : 0
      const predicted = predVals.length ? predVals.reduce((a, b) => a + b, 0) / predVals.length : 0
      return {
        label: TEST_WEEKS[wk - 1],
        actual: parseFloat(actual.toFixed(2)),
        predicted: parseFloat(predicted.toFixed(2)),
        upper: parseFloat((predicted + sigma).toFixed(2)),
        lower: parseFloat((predicted - sigma).toFixed(2)),
        isForecast: false,
      }
    })
  }, [filteredPredictions, sigma])

  // Build future forecast data using simple AR(1) trend extrapolation
  const futureChartData = useMemo(() => {
    if (!testChartData.length || forecastWeeks === 0) return []
    const lastActual = testChartData[testChartData.length - 1].actual
    const lastPred = testChartData[testChartData.length - 1].predicted
    const trend = (testChartData[3].actual - testChartData[0].actual) / 3

    return FUTURE_WEEKS.slice(0, forecastWeeks).map((label, i) => {
      const decayedTrend = trend * Math.exp(-0.08 * i)
      const predicted = parseFloat((lastPred + decayedTrend * (i + 1)).toFixed(2))
      return {
        label,
        actual: null,
        predicted,
        upper: parseFloat((predicted + sigma * (1 + i * 0.03)).toFixed(2)),
        lower: parseFloat((predicted - sigma * (1 + i * 0.03)).toFixed(2)),
        isForecast: true,
        lastActual: i === 0 ? lastActual : null,
      }
    })
  }, [testChartData, forecastWeeks, sigma])

  const chartData = useMemo(() => [...testChartData, ...futureChartData], [testChartData, futureChartData])

  // Feature importance
  const featureData = useMemo(() => {
    if (!featureImportance) return []
    const fi = featureImportance[featureModel]
    return Object.entries(fi)
      .map(([key, val]) => ({ feature: FEATURE_LABELS[key] ?? key, importance: val as number }))
      .sort((a, b) => b.importance - a.importance)
      .slice(0, 10)
  }, [featureImportance, featureModel])

  const eda = edaSummary
  const selectedName = selectedCommodityCode === 0
    ? 'All Commodities'
    : commodities.find(c => c.code === selectedCommodityCode)?.name ?? `Commodity ${selectedCommodityCode}`

  const forecastEndLabel = forecastWeeks === 0
    ? 'Test only (May 7, 2026)'
    : FUTURE_WEEKS[forecastWeeks - 1]

  return (
    <div className="flex flex-col gap-6">
      {/* Winner badge + subtitle */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 -mt-2">
        <p className="text-body-md text-on-surface-variant max-w-2xl">
          Production-ready model for Pakistan SPI forecasting.
          Random Forest selected from 6 models: lowest RMSE (₨63.73) and only model with test error ≤ training error (ratio = 0.97×).
        </p>
        <div className="flex items-center gap-3 bg-secondary-container/20 border border-secondary/30 px-4 py-3 rounded-xl">
          <span className="material-symbols-outlined text-secondary icon-fill text-[28px]">workspace_premium</span>
          <div>
            <div className="text-label-sm text-secondary uppercase tracking-wider font-semibold">Winner</div>
            <div className="text-headline-sm text-on-surface font-bold">Random Forest</div>
          </div>
        </div>
      </div>

      {/* 4 KPI cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Test MAE', value: `₨${eda?.winner_test_mae.toFixed(2) ?? '30.86'}`, sub: 'PKR' },
          { label: 'Test RMSE', value: `₨${eda?.winner_test_rmse.toFixed(2) ?? '63.73'}`, sub: 'PKR' },
          { label: 'R² Score', value: (eda?.winner_r2 ?? 0.9954).toFixed(4), sub: '' },
          { label: 'Train/Test Ratio', value: '0.97×', sub: 'Healthy' },
        ].map(({ label, value, sub }) => (
          <div key={label} className="glass-card rounded-xl p-6 flex flex-col justify-between">
            <div className="text-label-sm text-on-surface-variant uppercase tracking-wider mb-2">{label}</div>
            <div className="flex items-baseline gap-2">
              <span className="text-headline-lg font-semibold data-mono text-primary">{value}</span>
              {sub && <span className="text-label-md text-on-surface-variant">{sub}</span>}
            </div>
          </div>
        ))}
      </div>

      {/* Filters row */}
      <div className="glass-card rounded-xl p-4 flex flex-wrap items-center gap-5">
        {/* Commodity selector */}
        <div className="flex flex-col gap-1 flex-1 min-w-[200px]">
          <label className="text-label-sm text-on-surface-variant uppercase tracking-wider">Commodity</label>
          <select
            value={selectedCommodityCode}
            onChange={e => setSelectedCommodityCode(Number(e.target.value))}
            className="bg-surface-container-lowest border border-outline-variant rounded text-label-sm py-2 pl-3 pr-8 focus:ring-1 focus:ring-primary outline-none"
          >
            <option value={0}>All Commodities (51)</option>
            {commodities.map(c => (
              <option key={c.code} value={c.code}>{c.name}</option>
            ))}
          </select>
        </div>

        {/* Timeline slider */}
        <div className="flex flex-col gap-1 flex-[2] min-w-[260px]">
          <div className="flex justify-between">
            <label className="text-label-sm text-on-surface-variant uppercase tracking-wider">Forecast Horizon</label>
            <span className="text-label-sm font-semibold text-primary">
              {forecastEndLabel}
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={FUTURE_WEEKS.length}
            value={forecastWeeks}
            onChange={e => setForecastWeeks(Number(e.target.value))}
            className="w-full accent-primary"
          />
          <div className="flex justify-between text-[10px] text-on-surface-variant">
            <span>May 7, 2026</span>
            <span>Jan 1, 2027</span>
          </div>
        </div>

        {/* Error band toggle */}
        <div className="flex flex-col gap-1">
          <label className="text-label-sm text-on-surface-variant uppercase tracking-wider">Error Band</label>
          <label className="flex items-center gap-2 cursor-pointer text-label-sm text-on-surface py-2">
            <input
              type="checkbox" checked={showErrorBand}
              onChange={e => setShowErrorBand(e.target.checked)}
              className="accent-secondary"
            />
            ±1σ band
          </label>
        </div>
      </div>

      {/* Main forecast chart + justification */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Forecast chart — 8 cols */}
        <div className="lg:col-span-8 glass-card rounded-xl p-5 flex flex-col">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-4 gap-3">
            <div>
              <h3 className="text-headline-sm text-on-surface">Actual vs RF Predicted (Test Set)</h3>
              <p className="text-body-sm text-on-surface-variant">
                {selectedName}
                {forecastWeeks > 0 ? ` · Forecast to ${forecastEndLabel}` : ` · ${filteredPredictions.length} obs`}
              </p>
            </div>
            <div className="flex items-center gap-4 text-label-sm text-on-surface-variant">
              <span className="flex items-center gap-1">
                <span className="w-6 h-0.5 bg-[#9e9e9e] inline-block" /> Actual
              </span>
              <span className="flex items-center gap-1">
                <span className="w-6 border-t-2 border-dashed border-[#8b0000] inline-block" /> RF Predicted
              </span>
              {forecastWeeks > 0 && (
                <span className="flex items-center gap-1 text-[#8b0000]/60">
                  <span className="w-6 border-t-2 border-dotted border-[#8b0000]/60 inline-block" /> Forecast
                </span>
              )}
            </div>
          </div>
          <ResponsiveContainer width="100%" height={340}>
            <ComposedChart data={chartData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#eceef0" />
              <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#45464d' }} interval="preserveStartEnd" />
              <YAxis tick={{ fontSize: 11, fill: '#45464d' }} width={80}
                tickFormatter={v => `₨${v >= 1000 ? (v / 1000).toFixed(1) + 'k' : v.toFixed(0)}`} />
              <Tooltip
                contentStyle={{ borderRadius: 4, border: '1px solid #c6c6cd', fontSize: 12 }}
                formatter={(v: unknown, name: string) => {
                  if (v === null || v === undefined || typeof v !== 'number') return null
                  return [`₨${v.toFixed(2)}`, name]
                }}
              />
              {/* Vertical divider at forecast start */}
              {forecastWeeks > 0 && (
                <ReferenceLine x={TEST_WEEKS[3]} stroke="#bec6e0" strokeDasharray="4 2"
                  label={{ value: 'Forecast →', position: 'insideTopRight', fontSize: 10, fill: '#45464d' }} />
              )}
              {showErrorBand && (
                <Area
                  type="monotone" dataKey="upper"
                  fill="#006a61" fillOpacity={0.07}
                  stroke="none" legendType="none"
                />
              )}
              {showErrorBand && (
                <Area
                  type="monotone" dataKey="lower"
                  fill="#006a61" fillOpacity={0}
                  stroke="none" legendType="none"
                />
              )}
              <Line
                type="monotone" dataKey="actual" stroke="#9e9e9e" strokeWidth={2.5}
                dot={false} name="Actual" connectNulls={false}
              />
              <Line
                type="monotone" dataKey="predicted" stroke="#8b0000" strokeWidth={2}
                strokeDasharray="6 3"
                dot={false} name="RF Predicted"
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>

        {/* Justification accordion — 4 cols */}
        <div className="lg:col-span-4 glass-card rounded-xl p-5 flex flex-col">
          <h3 className="text-headline-sm text-on-surface mb-4">Model Selection Justification</h3>
          <div className="flex flex-col gap-2 flex-1">
            {[
              {
                title: 'Why Random Forest over XGBoost?',
                body: 'XGBoost had better MAE (₨26.20 vs ₨30.86) but a train/test ratio of 1.59× compared to RF\'s 0.97×. RF is the only model where test error is lower than training error — textbook healthy generalisation. XGBoost\'s +14.9 PKR mean residual indicates directional bias.',
              },
              {
                title: 'Why not SARIMAX or Prophet?',
                body: 'SARIMAX achieved MAE=₨28.81 but RMSE=₨145.78 — far worse than RF\'s ₨63.73 — because the panel approach cannot model per-commodity temporal structure. Prophet (MAE=₨29.86, RMSE=₨127.56) fits 51 independent linear trends on only 7 training points per commodity, giving a ratio=2.64× (severe overfit). Both time-series models are competitive on MAE but brittle on outlier-heavy commodities.',
              },
              {
                title: 'Why not Lasso (lowest MAE)?',
                body: 'Lasso achieved MAE=₨25.70 but has a −7.35 PKR systematic directional bias. Its RMSE of ₨102.70 is far worse than RF\'s ₨63.73. The MAE advantage is partly an artefact of the bias, not better generalisation.',
              },
              {
                title: 'Why not Ridge?',
                body: 'Ridge had the worst test MAE (₨37.62) and RMSE (₨114.87) of all 6 models, with a train/test ratio of 1.81×. The linear assumption is too restrictive for a non-stationary, high-dimensional commodity price series.',
              },
              {
                title: 'Feature Importance Insight',
                body: 'RF top features: city_price_mean (22.5%), lag3 (18.6%), rolling_mean_4 (17.4%). Cross-city price signal dominates over temporal lags — reflecting commodity price co-movement across Pakistan cities. This spatial signal is exactly what neither SARIMAX nor Prophet capture.',
              },
            ].map((item, i) => (
              <details key={i} className="group bg-surface-container-low rounded border border-outline-variant/50">
                <summary className="flex items-center justify-between p-3.5 cursor-pointer text-label-md font-semibold text-on-surface select-none">
                  {item.title}
                  <span className="material-symbols-outlined text-on-surface-variant group-open:rotate-180 transition-transform text-[18px]">
                    expand_more
                  </span>
                </summary>
                <div className="p-3.5 pt-0 text-body-sm text-on-surface-variant leading-relaxed border-t border-outline-variant/30 mt-1 pt-2">
                  {item.body}
                </div>
              </details>
            ))}
          </div>
        </div>
      </div>

      {/* Feature importance chart */}
      <div className="glass-card rounded-xl p-5">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-4 gap-3">
          <div>
            <h3 className="text-headline-sm text-on-surface">Feature Importance</h3>
            <p className="text-body-sm text-on-surface-variant">Top 10 features by impurity-based importance</p>
          </div>
          <div className="flex gap-2">
            {(['Random_Forest', 'XGBoost'] as const).map(m => (
              <button
                key={m}
                onClick={() => setFeatureModel(m)}
                className={`px-3 py-1.5 rounded text-label-sm font-semibold transition-colors
                  ${featureModel === m
                    ? 'bg-primary text-on-primary'
                    : 'border border-outline-variant text-on-surface-variant hover:bg-surface-container-low'}`}
              >
                {m.replace('_', ' ')}
              </button>
            ))}
          </div>
        </div>
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={featureData} layout="vertical" margin={{ top: 5, right: 30, left: 10, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#eceef0" horizontal={false} />
            <XAxis type="number" tickFormatter={v => `${(v * 100).toFixed(1)}%`}
              tick={{ fontSize: 11, fill: '#45464d' }} />
            <YAxis type="category" dataKey="feature" width={140}
              tick={{ fontSize: 11, fill: '#45464d' }} />
            <Tooltip
              contentStyle={{ borderRadius: 4, border: '1px solid #c6c6cd', fontSize: 12 }}
              formatter={(v: number) => [`${(v * 100).toFixed(2)}%`, 'Importance']}
            />
            <Bar dataKey="importance" radius={[0, 2, 2, 0]}>
              {featureData.map((_, i) => (
                <Cell key={i} fill={i === 0 ? '#006a61' : i <= 2 ? '#000000' : '#bec6e0'} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Conclusion paragraph */}
      <div className="glass-card rounded-xl p-6">
        <h3 className="text-headline-sm text-on-surface mb-3 flex items-center gap-2">
          <span className="material-symbols-outlined text-secondary">summarize</span>
          Conclusion
        </h3>
        <div className="space-y-3 text-body-md text-on-surface-variant leading-relaxed">
          <p>
            This 10-phase DV project built an end-to-end visual analysis of Pakistan's
            Weekly Sensitive Price Index across 51 commodities and 17 cities. The project spans data loading,
            cleaning, outlier treatment, EDA, statistical tests, feature engineering, model training, and final selection.
          </p>
          <p>
            Six models were trained and compared — Ridge, Lasso, XGBoost, Random Forest, SARIMAX, and Prophet.
            <strong className="text-on-surface"> Random Forest</strong> emerged as the winner with
            R²=0.9954, RMSE=₨63.73, and — critically — a train/test ratio of 0.97×, making it the only
            model that demonstrably generalises rather than memorises. Time-series models (SARIMAX, Prophet)
            were competitive on MAE but suffered high RMSE due to outlier spikes and limited training data per commodity.
          </p>
          <p>
            The non-stationarity of the series (ADF p=0.729, KPSS p=0.024) and strong autocorrelation
            (Ljung-Box p=0.0004) motivated the 16 lag/rolling features. The time-respecting split
            (train: Feb–Apr 2026, test: Apr–May 2026) ensures no data leakage.
          </p>
        </div>
      </div>
    </div>
  )
}
