import { useState, useMemo } from 'react'
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar, Cell, LabelList,
} from 'recharts'
import { DashboardData } from '../types'
import DataTable, { TableButton } from '../dv/DataTable'
import { PageHero } from '../dv/hero'
import StatusPill, { statusOf } from '../dv/StatusPill'
import { STATUS, WORD, cap } from '../dv/chartStyle'

interface Props { data: DashboardData }

const DAY_MS = 86_400_000
/** Scorecard measures: for every one of them a shorter bar is better. */
const SCORE_METRICS: { key: 'MAE' | 'RMSE' | 'MAPE' | 'TrainTestRatio'; title: string; unit: string; fmt: (v: number) => string }[] = [
  { key: 'MAE', title: 'Average miss (MAE)', unit: 'PKR', fmt: v => `Rs ${v.toFixed(1)}` },
  { key: 'RMSE', title: 'Big misses weigh more (RMSE)', unit: 'PKR', fmt: v => `Rs ${v.toFixed(1)}` },
  { key: 'MAPE', title: 'Average miss in % (MAPE)', unit: '%', fmt: v => `${v.toFixed(1)}%` },
  { key: 'TrainTestRatio', title: 'Overfitting (test ÷ train MAE)', unit: '×', fmt: v => `${v.toFixed(2)}×` },
]
/** Item shown first in the trajectory chart: wheat flour, the most-watched staple. */
const DEFAULT_ITEM = 1

const MODEL_COLORS: Record<string, string> = {
  'Random Forest': '#7B5CC4',
  'XGBoost': '#0F9D8A',
  'Ridge': '#E8772E',
  'Lasso': '#0B5D44',
  'SARIMAX': '#2F6DB5',
  'Prophet': '#C2417A',
  'Actual': '#9AA8A2',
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
  const [scoreAsTable, setScoreAsTable] = useState(false)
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

  // Scorecard: each metric ranked best (shortest) first
  const scorecard = useMemo(() => {
    if (!modelComparison) return []
    const models = modelComparison as Record<string, any>
    return SCORE_METRICS.map(m => ({
      ...m,
      rows: MODEL_KEYS
        .filter(k => models[k])
        .map(k => ({ model: k, value: models[k][m.key] as number }))
        .sort((x, y) => x.value - y.value),
    }))
  }, [modelComparison])
  const winsAll = scorecard.filter(m => m.rows[0]?.model === winner).length

  if (!modelComparison) {
    return <div className="text-on-surface-variant">Loading model data…</div>
  }

  const mc = modelComparison as Record<string, any>

  return (
    <div className="flex flex-col gap-5">
      {(() => {
        const w = mc[winner]
        const others = MODEL_KEYS.filter(k => k !== winner && mc[k])
        const runner = [...others].sort((x, y) => mc[x].MAE - mc[y].MAE)[0]
        return (
          <PageHero
            eyebrow="Model comparison · 6 classical models · same 8 unseen test weeks"
            title={<><span className="text-[#9A6200]">{winner}</span> wins: its forecasts are off by about {w.MAPE.toFixed(1)}% of the price, the smallest error of all 6 models</>}
            subtitle={runner ? <>Runner-up: <b className="text-white">{runner}</b> (average miss Rs {mc[runner].MAE.toFixed(2)} vs Rs {w.MAE.toFixed(2)}). Click a card below to show or hide that model in the chart.</> : undefined}
            facts={[
              { icon: 'workspace_premium', value: winner, label: 'best model (lowest test MAE)', tone: 'good' },
              { icon: 'target', value: 100 - w.MAPE, format: v => `${v.toFixed(1)}%`, label: 'accuracy (100% − MAPE)', tone: 'good' },
              { icon: 'payments', value: w.MAE, format: v => `Rs ${v.toFixed(2)}`, label: 'average miss per price' },
              { icon: 'balance', value: w.TrainTestRatio, format: v => `${v.toFixed(2)}×`, label: 'test ÷ train error (low overfit)', tone: w.TrainTestRatio < 1.6 ? 'good' : 'warn' },
            ]}
          />
        )
      })()}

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
                  {m.OverfitRisk && <StatusPill status={statusOf(m.OverfitRisk)}>{m.OverfitRisk} overfit</StatusPill>}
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
        <div className="lg:col-span-12 glass-card p-5 flex flex-col">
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
              <CartesianGrid strokeDasharray="3 3" stroke="#E4EBE7" />
              <XAxis dataKey="idx" tick={{ fontSize: 12, fill: '#55635D' }}
                label={{ value: 'Test week (2026)', position: 'insideBottom', offset: -12, fontSize: 12, fill: '#55635D' }} />
              <YAxis tick={{ fontSize: 12, fill: '#55635D' }} width={80} domain={['auto', 'auto']}
                tickFormatter={v => `Rs ${Number(v).toLocaleString('en-PK', { maximumFractionDigits: 0 })}`} />
              <Tooltip
                contentStyle={{ borderRadius: 10, border: '1px solid #D5E0DA', boxShadow: '0 8px 24px rgba(11,61,46,0.14)', fontSize: 12 }}
                formatter={(v: number, name: string) => [`Rs ${v.toFixed(2)}`, name]}
              />
              {visibleModels.has('Actual') && (
                <Line type="linear" dataKey="actual" stroke="#9a9aa2" strokeWidth={4}
                  dot={{ r: 4, fill: '#9a9aa2' }} name="Actual" animationDuration={900} animationEasing="ease-out" />
              )}
              {MODEL_KEYS.map(name => visibleModels.has(name) && (
                <Line key={name} type="linear" dataKey={name}
                  stroke={MODEL_COLORS[name]} strokeWidth={name === winner ? 2.5 : 1.75}
                  dot={{ r: 3, fill: MODEL_COLORS[name] }} name={name} animationDuration={900} animationEasing="ease-out"
                  strokeDasharray={
                    name === 'Ridge' || name === 'Lasso' ? '5 3' :
                    name === 'SARIMAX' ? '8 3' :
                    name === 'Prophet' ? '3 3' : undefined
                  } />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Scorecard — small multiples, one ranked bar chart per measure */}
        <div className="lg:col-span-12 glass-card p-5">
          <h3 className="text-headline-sm text-on-surface mb-1">
            {winsAll === scorecard.length
              ? `${winner} has the smallest error on all ${scorecard.length} measures`
              : `${winner} is best on ${winsAll} of ${scorecard.length} measures`}
          </h3>
          <p className="text-body-sm text-on-surface-variant mb-4">
            Each panel ranks the 6 models on one measure, best at the top. Shorter bar = better. {cap(WORD.good)} = best, {WORD.bad} = worst.
          </p>
          {scoreAsTable ? (
            <DataTable table={{
              columns: ['Model', ...scorecard.map(m => `${m.title} (${m.unit})`)],
              rows: (scorecard[0]?.rows ?? []).map(r => r.model).sort().map(model => [model, ...scorecard.map(m => {
                const v = m.rows.find(x => x.model === model)?.value
                return v === undefined ? '' : m.key === 'TrainTestRatio' ? `${v.toFixed(2)}×` : v.toFixed(2)
              })]),
            }} />
          ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
            {scorecard.map(m => (
              <div key={m.key} className="rounded-lg border border-outline-variant/60 p-3">
                <p className="text-label-md font-semibold text-on-surface">{m.title}</p>
                <p className="text-[12px] text-on-surface-variant mb-1">Unit: {m.unit} · lower is better</p>
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={m.rows} layout="vertical" margin={{ top: 4, right: 40, left: 0, bottom: 0 }}>
                    <XAxis type="number" hide domain={[0, 'dataMax']} />
                    <YAxis type="category" dataKey="model" width={90} tick={{ fontSize: 12, fill: '#1F2D27' }} axisLine={false} tickLine={false} />
                    <Tooltip cursor={{ fill: '#f3f4f6' }} contentStyle={{ borderRadius: 10, border: '1px solid #D5E0DA', boxShadow: '0 8px 24px rgba(11,61,46,0.14)', fontSize: 12 }}
                      formatter={(v: number) => [m.fmt(v), m.title]} />
                    <Bar dataKey="value" radius={[0, 3, 3, 0]} animationDuration={900} animationEasing="ease-out" barSize={18}>
                      {m.rows.map((r, i) => <Cell key={r.model} fill={i === 0 ? STATUS.good.solid : i === m.rows.length - 1 ? STATUS.bad.solid : STATUS.neutral.solid} />)}
                      <LabelList dataKey="value" position="right" fontSize={12} fill="#1F2D27"
                        formatter={(v: number) => (m.key === 'TrainTestRatio' ? `${v.toFixed(2)}×` : v.toFixed(1))} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ))}
          </div>
          )}
          <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
            <p className="text-[12px] text-[#55635D] flex-1 min-w-[220px]">
              MAE = average miss in rupees; RMSE also punishes big misses; MAPE = average miss as % of the price. Train/test near 1× = the model did not just memorise the past.
            </p>
            <TableButton on={scoreAsTable} onClick={() => setScoreAsTable(t => !t)} />
          </div>
        </div>
      </div>

      {/* Metrics table */}
      <div className="glass-card overflow-hidden pb-4">
        <div className="p-5 border-b border-outline-variant">
          <h3 className="text-headline-sm text-on-surface">Full Metrics Table — All 6 Models</h3>
        </div>
        <div className="relative overflow-x-auto">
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
                    <td className="py-3 px-5 text-right data-mono font-semibold"
                      style={{ color: STATUS[statusOf(m.OverfitRisk)].fg }}>
                      {m.TrainTestRatio.toFixed(2)}×
                    </td>
                    <td className="py-3 px-5 text-right">
                      {m.ResidualHealth ? <StatusPill status={statusOf(m.ResidualHealth)}>{m.ResidualHealth}</StatusPill> : '—'}
                    </td>
                    <td className="py-3 px-5 text-right">
                      {m.OverfitRisk ? <StatusPill status={statusOf(m.OverfitRisk)}>{m.OverfitRisk}</StatusPill> : '—'}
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
