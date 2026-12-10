import { useState, useMemo } from 'react'
import {
  ComposedChart, Line, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar, Cell, Legend, ReferenceLine,
} from 'recharts'
import { DashboardData, ModelComparison, PredictionRow } from '../types'
import { PageHero } from '../dv/hero'
import { STATUS, StatusKey } from '../dv/chartStyle'
import { fmtDate } from '../dv/chartStyle'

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

type ModelName = keyof ModelComparison

const PRED_KEY: Record<ModelName, keyof PredictionRow> = {
  Ridge: 'ridge_pred',
  'Random Forest': 'random_forest_pred',
  XGBoost: 'xgboost_pred',
  Lasso: 'lasso_pred',
  SARIMAX: 'sarimax_pred',
  Prophet: 'prophet_pred',
}

const DAY_MS = 86_400_000
const pkr = (v: number) => `Rs ${v.toFixed(2)}`

export default function FinalModelPanel({ data }: Props) {
  const [showErrorBand, setShowErrorBand] = useState(true)
  const [featureModel, setFeatureModel] = useState<'Random_Forest' | 'XGBoost'>('Random_Forest')
  const [selectedCommodityCode, setSelectedCommodityCode] = useState<number>(0) // 0 = all
  const { predictions, featureImportance, edaSummary, commodities, modelComparison, stats } = data
  const winner = (edaSummary?.winner ?? 'Random Forest') as ModelName
  const predKey = PRED_KEY[winner]
  const short = winner === 'Random Forest' ? 'RF' : winner

  // Real dates of the test weeks: test_first + 7 days per week
  const testWeekLabel = (wk: number, withYear = true) => {
    if (!stats) return `Week ${wk}`
    const ms = Date.parse(`${stats.split.test_first}T00:00:00Z`) + (wk - 1) * 7 * DAY_MS
    return fmtDate(new Date(ms).toISOString().slice(0, 10), withYear)
  }

  // Filter predictions by selected commodity
  const filteredPredictions = useMemo(() => {
    if (!predictions.length) return []
    if (selectedCommodityCode === 0) return predictions
    return predictions.filter((r: PredictionRow) => r.commodity_code === selectedCommodityCode)
  }, [predictions, selectedCommodityCode])

  // One point per test week: mean across the filtered commodities
  const chartData = useMemo(() => {
    if (!filteredPredictions.length) return []
    const weeks = new Map<number, { actual: number[]; pred: number[] }>()
    filteredPredictions.forEach((row: PredictionRow) => {
      const w = weeks.get(row.week_in_test) ?? { actual: [], pred: [] }
      w.actual.push(row.actual)
      w.pred.push(row[predKey] as number)
      weeks.set(row.week_in_test, w)
    })
    const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length
    const rows = [...weeks.keys()].sort((a, b) => a - b).map(wk => {
      const { actual, pred } = weeks.get(wk)!
      return { wk, actual: mean(actual), predicted: mean(pred) }
    })
    // Band = typical miss (RMSE) of the line shown, so it fits one item or the average alike
    const sigma = Math.sqrt(rows.reduce((s, r) => s + (r.actual - r.predicted) ** 2, 0) / rows.length)
    return rows.map(({ wk, actual, predicted }) => {
      return {
        label: testWeekLabel(wk, false),
        actual: +actual.toFixed(2),
        predicted: +predicted.toFixed(2),
        upper: +(predicted + sigma).toFixed(2),
        lower: +(predicted - sigma).toFixed(2),
        band: [+(predicted - sigma).toFixed(2), +(predicted + sigma).toFixed(2)] as [number, number],
      }
    })
  }, [filteredPredictions, predKey, stats])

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

  const w = modelComparison?.[winner]
  const others = modelComparison
    ? (Object.keys(modelComparison) as ModelName[]).filter(m => m !== winner)
        .sort((a, b) => modelComparison[a].MAE - modelComparison[b].MAE)
    : []
  const topFeatures = featureImportance
    ? Object.entries(featureImportance.Random_Forest).sort((a, b) => b[1] - a[1]).slice(0, 3)
    : []
  const lowestRmse = modelComparison
    ? (Object.keys(modelComparison) as ModelName[]).reduce((a, b) => (modelComparison[a].RMSE <= modelComparison[b].RMSE ? a : b))
    : winner

  return (
    <div className="flex flex-col gap-6">
      <PageHero
        eyebrow={`Final model · next-week prices for 51 items${stats ? ` · tested on ${fmtDate(stats.split.test_first)} – ${fmtDate(stats.split.test_last)}` : ''}`}
        title={w
          ? <><span className="text-[#F2C46B]">{winner}</span> predicts next week’s prices about <span className="text-[#9BE7B4]">{(100 - w.MAPE).toFixed(0)}%</span> accurately</>
          : <>{winner} is the final model</>}
        subtitle={<>Chosen from 6 models because it has the lowest test error{w ? ` (average miss ${pkr(w.MAE)})` : ''}{lowestRmse === winner ? ' and the lowest RMSE' : ''}, without overfitting. Pick an item below to see its forecast.</>}
        facts={[
          { icon: 'workspace_premium', value: winner, label: 'winning model', tone: 'good' },
          { icon: 'target', value: w ? 100 - w.MAPE : 0, format: v => `${v.toFixed(1)}%`, label: 'accuracy (100% − MAPE)', tone: 'good' },
          { icon: 'date_range', value: 8, label: 'unseen test weeks' },
          { icon: 'shopping_basket', value: 51, label: 'items forecast each week' },
        ]}
      />

      {/* 4 KPI cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Test MAE', value: w ? w.MAE.toFixed(2) : '–', sub: 'PKR',
            status: !w ? 'neutral' : w.MAPE < 5 ? 'good' : w.MAPE < 10 ? 'warn' : 'bad',
            note: w ? `Off by about ${w.MAPE.toFixed(1)}% of the price on average` : '' },
          { label: 'Test RMSE', value: w ? w.RMSE.toFixed(2) : '–', sub: 'PKR',
            status: 'neutral', note: 'Like MAE, but a few big misses count more' },
          { label: 'R² Score', value: w ? w.R2.toFixed(4) : '–', sub: '',
            status: !w ? 'neutral' : w.R2 >= 0.9 ? 'good' : w.R2 >= 0.7 ? 'warn' : 'bad',
            note: w ? `Explains ${(w.R2 * 100).toFixed(1)}% of price differences` : '' },
          { label: 'Test / Train MAE', value: w ? `${w.TrainTestRatio.toFixed(2)}×` : '–',
            sub: !w ? '' : w.TrainTestRatio < 1.2 ? 'No overfit' : w.TrainTestRatio < 1.6 ? 'Low overfit' : w.TrainTestRatio < 2 ? 'Mild overfit' : 'High overfit',
            status: !w ? 'neutral' : w.TrainTestRatio < 1.6 ? 'good' : w.TrainTestRatio < 2 ? 'warn' : 'bad',
            note: 'Close to 1× = works on new weeks too' },
        ].map(({ label, value, sub, status, note }) => (
          <div key={label} className="glass-card rounded-xl p-6 flex flex-col justify-between"
            style={{ borderTop: `4px solid ${STATUS[status as StatusKey].solid}` }}>
            <div className="text-label-sm text-on-surface-variant uppercase tracking-wider mb-2">{label}</div>
            <div className="flex items-baseline gap-2">
              <span className="text-headline-lg font-semibold data-mono whitespace-nowrap" style={{ color: STATUS[status as StatusKey].fg }}>{value}</span>
              {sub && <span className="text-label-md text-on-surface-variant">{sub}</span>}
            </div>
            {note && <p className="text-[12px] text-on-surface-variant mt-2">{note}</p>}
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

        {/* Error band toggle */}
        <div className="flex flex-col gap-1">
          <label className="text-label-sm text-on-surface-variant uppercase tracking-wider">Error Band</label>
          <label className="flex items-center gap-2 cursor-pointer text-label-sm text-on-surface py-2">
            <input
              type="checkbox" checked={showErrorBand}
              onChange={e => setShowErrorBand(e.target.checked)}
              className="accent-secondary"
            />
            Typical-miss band
          </label>
        </div>
      </div>

      {/* Main forecast chart + justification */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Forecast chart — 8 cols */}
        <div className="lg:col-span-8 glass-card rounded-xl p-5 flex flex-col">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-4 gap-3">
            <div>
              <h3 className="text-headline-sm text-on-surface">Actual vs {short} predicted (test weeks)</h3>
              <p className="text-body-sm text-on-surface-variant">
                {selectedName} · {filteredPredictions.length} obs · mean price per test week, PKR
                {stats ? ` · ${fmtDate(stats.split.test_first)} – ${fmtDate(stats.split.test_last)}` : ''}
              </p>
            </div>
            <div className="flex items-center gap-4 text-label-sm text-on-surface-variant">
              <span className="flex items-center gap-1">
                <span className="w-6 h-0.5 bg-[#7E8F88] inline-block" /> Actual
              </span>
              <span className="flex items-center gap-1">
                <span className="w-6 border-t-2 border-dashed border-[#2F6DB5] inline-block" /> {short} predicted
              </span>
              {showErrorBand && (
                <span className="flex items-center gap-1">
                  <span className="w-5 h-3 rounded-sm bg-[#2F6DB5]/20 inline-block" /> Typical miss
                </span>
              )}
            </div>
          </div>
          <ResponsiveContainer width="100%" height={340}>
            <ComposedChart data={chartData} margin={{ top: 5, right: 28, left: 4, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E4EBE7" />
              <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#55635D' }} interval={0} />
              <YAxis tick={{ fontSize: 12, fill: '#55635D' }} width={80}
                domain={[(lo: number) => Math.floor((lo * 0.97) / 10) * 10, (hi: number) => Math.ceil((hi * 1.03) / 10) * 10]}
                tickFormatter={v => `Rs ${v >= 1000 ? (v / 1000).toFixed(1) + 'k' : v.toFixed(0)}`} />
              <Tooltip
                contentStyle={{ borderRadius: 10, border: '1px solid #D5E0DA', boxShadow: '0 8px 24px rgba(11,61,46,0.14)', fontSize: 12 }}
                formatter={(v: unknown, name: string) => {
                  if (v === null || v === undefined || typeof v !== 'number') return null
                  return [`Rs ${v.toFixed(2)}`, name]
                }}
              />
              {showErrorBand && (
                <Area
                  type="linear" dataKey="band" name="Typical miss (±RMSE)"
                  fill="#2F6DB5" fillOpacity={0.12}
                  stroke="#2F6DB5" strokeOpacity={0.35} strokeWidth={1} legendType="none"
                  animationDuration={900} animationEasing="ease-out"
                />
              )}
              <Line
                type="linear" dataKey="actual" stroke="#7E8F88" strokeWidth={3}
                dot={{ r: 4, fill: '#7E8F88' }} name="Actual" connectNulls={false} animationDuration={900} animationEasing="ease-out"
              />
              <Line
                type="linear" dataKey="predicted" stroke="#2F6DB5" strokeWidth={2.25}
                strokeDasharray="6 3"
                dot={{ r: 4, fill: '#ffffff', stroke: '#2F6DB5', strokeWidth: 2 }} name={`${short} predicted`} animationDuration={900} animationEasing="ease-out"
              />
            </ComposedChart>
          </ResponsiveContainer>
          <p className="text-label-sm text-on-surface-variant mt-2">
            {showErrorBand ? 'Shaded band = forecast ± its typical miss (RMSE) on this line; the grey line (real price) staying inside it means the forecast is reliable. ' : ''}
            Source: PBS weekly SPI.
          </p>
        </div>

        {/* Justification accordion — 4 cols */}
        <div className="lg:col-span-4 glass-card rounded-xl p-5 flex flex-col">
          <h3 className="text-headline-sm text-on-surface mb-4">Model Selection Justification</h3>
          <div className="flex flex-col gap-2 flex-1">
            {[
              ...others.map(m => {
                const o = modelComparison![m]
                return {
                  title: `Why not ${m}?`,
                  body: `${m}: test MAE ${pkr(o.MAE)}, RMSE ${pkr(o.RMSE)}, R² ${o.R2.toFixed(4)}, test/train MAE ${o.TrainTestRatio.toFixed(2)}×. `
                    + (w ? `${winner}: MAE ${pkr(w.MAE)}, RMSE ${pkr(w.RMSE)}, ${w.TrainTestRatio.toFixed(2)}×. ` : '')
                    + (w && o.MAE > w.MAE ? `${m}'s average error is ${((o.MAE / w.MAE - 1) * 100).toFixed(0)}% higher.` : ''),
                }
              }),
              {
                title: 'Feature importance insight',
                body: topFeatures.length
                  ? `Random Forest's top features: ${topFeatures.map(([k, v]) => `${FEATURE_LABELS[k] ?? k} (${(v * 100).toFixed(1)}%)`).join(', ')}. Recent price levels carry most of the information about next week's price.`
                  : '',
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
            <p className="text-body-sm text-on-surface-variant">Top 10 features by impurity-based importance; the top 3 are in green</p>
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
            <CartesianGrid strokeDasharray="3 3" stroke="#E4EBE7" horizontal={false} />
            <XAxis type="number" tickFormatter={v => `${(v * 100).toFixed(1)}%`}
              tick={{ fontSize: 11, fill: '#55635D' }} />
            <YAxis type="category" dataKey="feature" width={150}
              tick={{ fontSize: 12, fill: '#1F2D27' }} />
            <Tooltip
              contentStyle={{ borderRadius: 10, border: '1px solid #D5E0DA', boxShadow: '0 8px 24px rgba(11,61,46,0.14)', fontSize: 12 }}
              formatter={(v: number) => [`${(v * 100).toFixed(2)}%`, 'Importance']}
            />
            <Bar dataKey="importance" radius={[0, 2, 2, 0]}>
              {featureData.map((_, i) => (
                <Cell key={i} fill={i <= 2 ? '#13795A' : '#9aa0a6'} />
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
            This project built an end-to-end analysis of Pakistan's weekly Sensitive Price Indicator across 51
            commodities and 17 cities{stats ? `, ${stats.preprocessing.n_weeks} PBS releases from ${fmtDate(stats.preprocessing.first_week)} to ${fmtDate(stats.preprocessing.last_week)}` : ''}:
            data loading, cleaning, outlier treatment, EDA, statistical tests, feature engineering, model training and selection.
          </p>
          <p>
            Six models were trained and compared: Ridge, Lasso, XGBoost, Random Forest, SARIMAX and Prophet.
            <strong className="text-on-surface"> {winner}</strong> has the lowest test error
            {w ? ` (MAE ${pkr(w.MAE)}, RMSE ${pkr(w.RMSE)}, R² ${w.R2.toFixed(4)}, test/train MAE ${w.TrainTestRatio.toFixed(2)}×)` : ''}.
          </p>
          <p>
            {stats
              ? `The basket series is ${stats.adf.p_value >= 0.05 ? 'non-stationary' : 'stationary'} (ADF p = ${stats.adf.p_value.toFixed(4)}, KPSS p = ${stats.kpss.p_value.toFixed(4)}) and strongly autocorrelated (Ljung-Box lag-1 p < 0.05), which motivates the lag and rolling features. The time-respecting split (train ${fmtDate(stats.split.train_first)} – ${fmtDate(stats.split.train_last)}, test ${fmtDate(stats.split.test_first)} – ${fmtDate(stats.split.test_last)}) ensures no data leakage.`
              : ''}
          </p>
        </div>
      </div>
    </div>
  )
}
