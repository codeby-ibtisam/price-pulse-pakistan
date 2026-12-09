import { useState, useMemo } from 'react'
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
  RadarChart, PolarGrid, PolarAngleAxis, Radar, PolarRadiusAxis,
} from 'recharts'
import { DashboardData } from '../types'

interface Props { data: DashboardData }

const DAY_MS = 86_400_000
/** Item shown first in the trajectory chart: wheat flour, the most-watched staple. */
const DEFAULT_ITEM = 1

const MODEL_COLORS: Record<string, string> = {
  'Random Forest': '#000000',
  'XGBoost': '#006a61',
  'Ridge': '#7c839b',
  'Lasso': '#565e74',
  'SARIMAX': '#c0392b',
  'Prophet': '#8e44ad',
  'Actual': '#c6c6cd',
}

const MODEL_KEYS = ['Random Forest', 'XGBoost', 'Lasso', 'Ridge', 'SARIMAX', 'Prophet'] as const
type ModelKey = typeof MODEL_KEYS[number]

const MODEL_TYPE_LABEL: Record<ModelKey, string> = {
  'Random Forest': 'Ensemble',
  'XGBoost': 'Gradient Boosting',
  'Lasso': 'Linear',
  'Ridge': 'Linear',
  'SARIMAX': 'Time Series',
  'Prophet': 'Additive Decomp.',
}

const PRED_KEY: Record<ModelKey, string> = {
  'Random Forest': 'random_forest_pred',
  'XGBoost': 'xgboost_pred',
  'Ridge': 'ridge_pred',
  'Lasso': 'lasso_pred',
  'SARIMAX': 'sarimax_pred',
  'Prophet': 'prophet_pred',
}

export default function ModelComparisonPanel({ data }: Props) {
  const [visibleModels, setVisibleModels] = useState<Set<string>>(
    // Start with the winner and the weakest ML model so the contrast is visible; others can be toggled on.
    () => new Set(['Actual', data.edaSummary?.winner ?? 'Lasso', 'Random Forest'])
  )

  const { modelComparison, predictions, edaSummary, stats } = data
  const [itemCode, setItemCode] = useState<number>(DEFAULT_ITEM)
  const winner = edaSummary?.winner ?? 'Random Forest'

  const toggleModel = (name: string) => {
    setVisibleModels(prev => {
      const next = new Set(prev)
      if (next.has(name)) { next.delete(name) } else { next.add(name) }
      return next
    })
  }

  // Test week n -> real date label (test weeks are 7 days apart)
  const weekLabel = (wk: number) => {
    if (!stats) return `Week ${wk}`
    const ms = Date.parse(`${stats.split.test_first}T00:00:00Z`) + (wk - 1) * 7 * DAY_MS
    return new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })
  }
  const itemOptions = useMemo(() => {
    const seen = new Map<number, string>()
    predictions.forEach(r => seen.set(r.commodity_code, r.commodity_name))
    return [...seen.entries()].sort((a, b) => a[1].localeCompare(b[1]))
  }, [predictions])
  const itemName = itemOptions.find(([c]) => c === itemCode)?.[1] ?? ''

  // One item, its 8 test weeks: actual price and each model's prediction
  const chartData = useMemo(() => {
    return predictions
      .filter(r => r.commodity_code === itemCode)
      .sort((a, b) => a.week_in_test - b.week_in_test)
      .map(row => ({
        idx: weekLabel(row.week_in_test),
        actual: row.actual,
        'Random Forest': row.random_forest_pred,
        'XGBoost': row.xgboost_pred,
        'Ridge': row.ridge_pred,
        'Lasso': row.lasso_pred,
        'SARIMAX': row.sarimax_pred,
        'Prophet': row.prophet_pred,
      }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [predictions, itemCode, stats])

  // Radar chart data — normalise metrics (higher = better)
  const radarData = useMemo(() => {
    if (!modelComparison) return []
    const models = modelComparison as Record<string, any>
    const maxMAE = Math.max(...Object.values(models).map((m: any) => m.MAE))
    const maxRMSE = Math.max(...Object.values(models).map((m: any) => m.RMSE))
    const maxMAPE = Math.max(...Object.values(models).map((m: any) => m.MAPE))
    return [
      { metric: 'R²', ...Object.fromEntries(MODEL_KEYS.map(k => [k, models[k]?.R2 ?? 0])) },
      { metric: 'MAE (inv)', ...Object.fromEntries(MODEL_KEYS.map(k => [k, 1 - (models[k]?.MAE / maxMAE)])) },
      { metric: 'RMSE (inv)', ...Object.fromEntries(MODEL_KEYS.map(k => [k, 1 - (models[k]?.RMSE / maxRMSE)])) },
      { metric: 'Overfit (inv)', ...Object.fromEntries(MODEL_KEYS.map(k => {
        const ratio = models[k]?.TrainTestRatio ?? 1
        return [k, Math.max(0, 1 - Math.abs(ratio - 1))]
      })) },
      { metric: 'MAPE (inv)', ...Object.fromEntries(MODEL_KEYS.map(k => [k, 1 - (models[k]?.MAPE / maxMAPE)])) },
    ]
  }, [modelComparison])

  if (!modelComparison) {
    return <div className="text-on-surface-variant">Loading model data…</div>
  }

  const mc = modelComparison as Record<string, any>

  return (
    <div className="flex flex-col gap-6">
      <p className="text-body-md text-on-surface-variant -mt-2 max-w-2xl">
        Visually comparing the predictive performance of 6 algorithms for the SPI dataset.
        Winner = lowest test MAE; its train/test ratio is checked for overfitting.
      </p>

      {/* 6 model cards — 3 cols on lg, 2 on sm */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {MODEL_KEYS.map(name => {
          const m = mc[name]
          const isWinner = name === winner
          return (
            <div
              key={name}
              className={`rounded-xl p-5 flex flex-col gap-3 relative overflow-hidden transition-shadow cursor-pointer
                ${isWinner
                  ? 'bg-surface-container-lowest border-2 border-secondary shadow-md'
                  : 'glass-card hover:shadow-md'}`}
              onClick={() => toggleModel(name)}
            >
              {isWinner && (
                <div className="absolute top-3 right-3 flex items-center gap-1 text-secondary">
                  <span className="material-symbols-outlined text-[16px] icon-fill">workspace_premium</span>
                  <span className="text-label-sm font-bold">WINNER</span>
                </div>
              )}
              <div>
                <h3 className="text-headline-sm text-on-surface mb-1">{name}</h3>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className={`text-label-sm px-2 py-0.5 rounded bg-surface-container text-on-surface-variant
                    ${visibleModels.has(name) ? 'opacity-100' : 'opacity-40'}`}>
                    {MODEL_TYPE_LABEL[name]}
                  </span>
                  {m.OverfitRisk && (
                    <span className={`text-label-sm px-2 py-0.5 rounded font-semibold
                      ${m.OverfitRisk === 'Low' || m.OverfitRisk === 'None' ? 'bg-secondary/10 text-secondary' :
                        m.OverfitRisk === 'High' ? 'bg-error/10 text-error' :
                        'bg-outline-variant/30 text-on-surface-variant'}`}>
                      {m.OverfitRisk} Overfit
                    </span>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-y-2 gap-x-2 mt-1">
                {[
                  { label: 'MAE (PKR)', val: `Rs ${m.MAE.toFixed(2)}` },
                  { label: 'RMSE (PKR)', val: `Rs ${m.RMSE.toFixed(2)}` },
                  { label: 'R²', val: m.R2.toFixed(4) },
                  { label: 'Train/Test', val: `${m.TrainTestRatio.toFixed(2)}×` },
                ].map(({ label, val }) => (
                  <div key={label}>
                    <p className="text-label-sm text-on-surface-variant mb-0.5">{label}</p>
                    <p className={`text-data-mono font-semibold data-mono
                      ${label === 'R²' && isWinner ? 'text-secondary' : 'text-primary'}`}>{val}</p>
                  </div>
                ))}
              </div>
              <p className="text-[10px] text-on-surface-variant text-center mt-1">
                {visibleModels.has(name) ? '✓ Visible in chart' : 'Click to toggle'}
              </p>
            </div>
          )
        })}
      </div>

      {/* Chart row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Line chart — 8 cols */}
        <div className="lg:col-span-12 glass-card rounded-xl p-5 flex flex-col">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-4 gap-3">
            <div>
              <h3 className="text-headline-sm text-on-surface">Actual vs predicted price: {itemName}</h3>
              <p className="text-body-sm text-on-surface-variant">
                National average price in the 8 test weeks, PKR. Pick an item; click a model to show or hide it.
              </p>
              <select
                value={itemCode}
                onChange={e => setItemCode(Number(e.target.value))}
                aria-label="Item"
                className="mt-2 border border-[#9DBFAF] rounded-lg bg-[#F7FBF9] text-[14px] px-3 py-1.5 max-w-[320px]"
              >
                {itemOptions.map(([code, name]) => <option key={code} value={code}>{name}</option>)}
              </select>
            </div>
            <div className="flex flex-wrap gap-2">
              {['Actual', ...MODEL_KEYS].map(name => (
                <button
                  key={name}
                  onClick={() => toggleModel(name)}
                  className={`px-2.5 py-1 rounded-full border text-label-sm flex items-center gap-1.5 transition-opacity
                    ${visibleModels.has(name) ? 'opacity-100' : 'opacity-40'}`}
                  style={{
                    borderColor: MODEL_COLORS[name],
                    backgroundColor: visibleModels.has(name) ? MODEL_COLORS[name] + '15' : 'transparent',
                  }}
                >
                  <div className="w-2 h-2 rounded-full" style={{ background: MODEL_COLORS[name] }} />
                  {name}
                </button>
              ))}
            </div>
          </div>
          <ResponsiveContainer width="100%" height={340}>
            <LineChart data={chartData} margin={{ top: 5, right: 16, left: 4, bottom: 18 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#eceef0" />
              <XAxis dataKey="idx" tick={{ fontSize: 12, fill: '#45464d' }}
                label={{ value: 'Test week (2026)', position: 'insideBottom', offset: -12, fontSize: 12, fill: '#45464d' }} />
              <YAxis tick={{ fontSize: 12, fill: '#45464d' }} width={80} domain={['auto', 'auto']}
                tickFormatter={v => `Rs ${Number(v).toLocaleString('en-PK', { maximumFractionDigits: 0 })}`} />
              <Tooltip
                contentStyle={{ borderRadius: 4, border: '1px solid #c6c6cd', fontSize: 12 }}
                formatter={(v: number, name: string) => [`Rs ${v.toFixed(2)}`, name]}
              />
              {visibleModels.has('Actual') && (
                <Line type="linear" dataKey="actual" stroke="#9a9aa2" strokeWidth={4}
                  dot={{ r: 4, fill: '#9a9aa2' }} name="Actual" />
              )}
              {MODEL_KEYS.map(name => visibleModels.has(name) && (
                <Line key={name} type="linear" dataKey={name}
                  stroke={MODEL_COLORS[name]} strokeWidth={name === winner ? 2.5 : 1.75}
                  dot={{ r: 3, fill: MODEL_COLORS[name] }} name={name}
                  strokeDasharray={
                    name === 'Ridge' || name === 'Lasso' ? '5 3' :
                    name === 'SARIMAX' ? '8 3' :
                    name === 'Prophet' ? '3 3' : undefined
                  } />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Radar — 4 cols */}
        <div className="lg:col-span-12 glass-card rounded-xl p-5 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          <div className="md:col-span-7">
          <h3 className="text-headline-sm text-on-surface mb-1">Performance Radar</h3>
          <p className="text-body-sm text-on-surface-variant mb-4">Normalised 5-axis comparison (higher = better)</p>
          <ResponsiveContainer width="100%" height={380}>
            <RadarChart data={radarData} outerRadius="70%" margin={{ top: 10, right: 40, bottom: 10, left: 40 }}>
              <PolarGrid stroke="#dcdfe2" />
              <PolarAngleAxis dataKey="metric" tick={{ fontSize: 13, fill: '#1a1c1e' }} />
              <PolarRadiusAxis domain={[0, 1]} tick={false} axisLine={false} />
              {MODEL_KEYS.map(name => (
                <Radar key={name} name={name} dataKey={name}
                  stroke={MODEL_COLORS[name]} fill={MODEL_COLORS[name]}
                  fillOpacity={name === winner ? 0.15 : 0.04}
                  strokeWidth={name === winner ? 2 : 1.5}
                  strokeDasharray={
                    name === 'Ridge' || name === 'Lasso' ? '4 2' :
                    name === 'SARIMAX' ? '6 2' :
                    name === 'Prophet' ? '2 2' : undefined
                  } />
              ))}
              <Legend wrapperStyle={{ fontSize: 13 }} />
            </RadarChart>
          </ResponsiveContainer>
          </div>
          <div className="md:col-span-5 text-[14px] leading-6 text-on-surface-variant flex flex-col gap-2">
            <p className="font-semibold text-on-surface">How to read the radar</p>
            <p>Each corner is one measure, scaled so that the outer edge is best. "(inv)" means lower error is drawn further out.</p>
            <p>A larger shape is a better model overall. {winner} (filled shape) reaches furthest on most corners.</p>
            <p>Lines differ in dash pattern as well as colour, so the chart also reads in black and white.</p>
          </div>
        </div>
      </div>

      {/* Metrics table */}
      <div className="glass-card rounded-xl overflow-hidden pb-4">
        <div className="p-5 border-b border-outline-variant">
          <h3 className="text-headline-sm text-on-surface">Full Metrics Table — All 6 Models</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-surface-container-low text-label-sm text-on-surface-variant uppercase tracking-wider">
                <th className="py-3 px-5">Model</th>
                <th className="py-3 px-5 text-right">MAE (PKR)</th>
                <th className="py-3 px-5 text-right">RMSE (PKR)</th>
                <th className="py-3 px-5 text-right">MAPE (%)</th>
                <th className="py-3 px-5 text-right">R²</th>
                <th className="py-3 px-5 text-right">Train/Test</th>
                <th className="py-3 px-5 text-right">Residual Health</th>
                <th className="py-3 px-5 text-right">Overfit Risk</th>
              </tr>
            </thead>
            <tbody className="text-body-sm divide-y divide-outline-variant/30">
              {MODEL_KEYS.map(name => {
                const m = mc[name]
                const isWinner = name === winner
                return (
                  <tr key={name} className={`hover:bg-surface-container-low transition-colors ${isWinner ? 'font-semibold' : ''}`}>
                    <td className="py-3 px-5 flex items-center gap-2">
                      {isWinner && <span className="material-symbols-outlined text-secondary text-[16px] icon-fill">workspace_premium</span>}
                      <span style={{ color: MODEL_COLORS[name] }}>{name}</span>
                    </td>
                    <td className="py-3 px-5 text-right data-mono">{m.MAE.toFixed(2)}</td>
                    <td className="py-3 px-5 text-right data-mono">{m.RMSE.toFixed(2)}</td>
                    <td className="py-3 px-5 text-right data-mono">{m.MAPE.toFixed(2)}</td>
                    <td className={`py-3 px-5 text-right data-mono ${isWinner ? 'text-secondary' : ''}`}>{m.R2.toFixed(4)}</td>
                    <td className={`py-3 px-5 text-right data-mono ${m.TrainTestRatio <= 1.0 ? 'text-secondary' : m.TrainTestRatio > 1.8 ? 'text-error' : ''}`}>
                      {m.TrainTestRatio.toFixed(2)}×
                    </td>
                    <td className={`py-3 px-5 text-right text-label-sm
                      ${m.ResidualHealth === 'Good' ? 'text-secondary' : m.ResidualHealth === 'Poor' ? 'text-error' : 'text-on-surface-variant'}`}>
                      {m.ResidualHealth ?? '—'}
                    </td>
                    <td className={`py-3 px-5 text-right text-label-sm
                      ${m.OverfitRisk === 'Low' || m.OverfitRisk === 'None' ? 'text-secondary' : m.OverfitRisk === 'High' ? 'text-error' : 'text-on-surface-variant'}`}>
                      {m.OverfitRisk ?? '—'}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
