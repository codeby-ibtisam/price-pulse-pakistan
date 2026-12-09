import { useState, useMemo } from 'react'
import {
  ScatterChart, LabelList, Scatter, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar, Cell, ReferenceLine, Legend,
} from 'recharts'
import { DashboardData } from '../types'

interface Props { data: DashboardData }

type ModelKey = 'Random Forest' | 'XGBoost' | 'Ridge' | 'Lasso' | 'SARIMAX' | 'Prophet'

const RES_KEY: Record<ModelKey, string> = {
  'Random Forest': 'random_forest_residual',
  'XGBoost': 'xgboost_residual',
  'Ridge': 'ridge_residual',
  'Lasso': 'lasso_residual',
  'SARIMAX': 'sarimax_residual',
  'Prophet': 'prophet_residual',
}

const MODEL_COLORS: Record<ModelKey, string> = {
  'Random Forest': '#000000',
  'XGBoost': '#006a61',
  'Ridge': '#7c839b',
  'Lasso': '#565e74',
  'SARIMAX': '#c0392b',
  'Prophet': '#8e44ad',
}

/** Test MAE / train MAE: how much worse a model does on weeks it has not seen. */
// Same bands as the notebook (Phase 10a): <1.2 none, <1.6 low, <2 mild, else high.
const RATIO_NONE = 1.2
const RATIO_LOW = 1.6
const RATIO_MILD = 2
function fitLabel(ratio: number): string {
  if (ratio < RATIO_NONE) return 'No overfit'
  if (ratio < RATIO_LOW) return 'Low overfit'
  if (ratio < RATIO_MILD) return 'Mild overfit'
  return 'High overfit'
}

// Histogram range: 2nd-98th percentile; residuals outside go into the end bins.
const HIST_BINS = 14
const HIST_TAIL = 0.02

const ALL_MODELS: ModelKey[] = ['Random Forest', 'XGBoost', 'Ridge', 'Lasso', 'SARIMAX', 'Prophet']

export default function ErrorAnalysisPanel({ data }: Props) {
  const [selectedModel, setSelectedModel] = useState<ModelKey>((data.edaSummary?.winner ?? 'Random Forest') as ModelKey)
  const { residuals, modelComparison, edaSummary } = data
  const winner = (edaSummary?.winner ?? 'Random Forest') as ModelKey

  const trainTest = useMemo(() => {
    if (!modelComparison) return []
    return ALL_MODELS
      .map(m => ({ model: m, train: modelComparison[m].TrainMAE, test: modelComparison[m].MAE, ratio: modelComparison[m].TrainTestRatio }))
      .sort((a, b) => a.test - b.test)
  }, [modelComparison])
  const byRatio = [...trainTest].sort((a, b) => a.ratio - b.ratio)
  const best = byRatio[0]
  const worst = byRatio[byRatio.length - 1]

  // Residual scatter data (sample every 3rd)
  const scatterData = useMemo(() => {
    return residuals
      .filter((_, i) => i % 3 === 0)
      .map((row, i) => ({
        idx: i,
        residual: (row as any)[RES_KEY[selectedModel]] as number,
        actual: row.actual,
      }))
  }, [residuals, selectedModel])

  // Histogram of residuals
  const histData = useMemo(() => {
    if (!residuals.length) return []
    const vals = residuals.map(r => (r as any)[RES_KEY[selectedModel]] as number)
    const sorted = [...vals].sort((a, b) => a - b)
    const q = (p: number) => sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))]
    const min = q(HIST_TAIL), max = q(1 - HIST_TAIL)
    const bins = HIST_BINS
    const step = (max - min) / bins || 1
    const counts = Array(bins).fill(0)
    vals.forEach(v => {
      const i = Math.max(0, Math.min(Math.floor((v - min) / step), bins - 1))
      counts[i]++
    })
    return counts.map((count, i) => ({
      bin: `${(min + i * step + step / 2).toFixed(0)}`,
      count,
    }))
  }, [residuals, selectedModel])

  const mc = modelComparison
  const mStats = mc ? (mc as any)[selectedModel] : null
  const isHealthy = mStats ? mStats.TrainTestRatio < RATIO_LOW : false

  return (
    <div className="flex flex-col gap-6">
      {/* Header + model selector */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 -mt-2">
        <p className="text-body-md text-on-surface-variant max-w-2xl">
          Residual analysis and bias-variance tradeoff evaluation for each model.
          {best && ` ${best.model} generalises best (test/train MAE ratio ${best.ratio.toFixed(2)}×); ${winner} has the lowest test MAE.`}
        </p>
        <div>
          <label className="text-label-sm text-on-surface-variant block mb-1">Select Model</label>
          <select
            value={selectedModel}
            onChange={e => setSelectedModel(e.target.value as ModelKey)}
            className="bg-surface-container-lowest border border-outline-variant rounded text-label-sm
              py-1.5 pl-3 pr-8 focus:ring-1 focus:ring-primary outline-none"
          >
            {ALL_MODELS.map(m => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Status card + bias-variance explanation */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
        <div className={`md:col-span-4 rounded-xl p-6 border flex flex-col justify-between
          ${isHealthy
            ? 'bg-secondary-container/20 border-secondary/30'
            : 'bg-error-container/10 border-error/20'}`}>
          <div className="flex justify-between items-start mb-4">
            <div className={`w-10 h-10 rounded-full flex items-center justify-center
              ${isHealthy ? 'bg-secondary text-on-secondary' : 'bg-error text-on-error'}`}>
              <span className="material-symbols-outlined icon-fill">
                {isHealthy ? 'check_circle' : 'warning'}
              </span>
            </div>
            <span className="text-label-sm font-bold border rounded-full px-2 py-1"
              style={{ color: MODEL_COLORS[selectedModel], borderColor: MODEL_COLORS[selectedModel] }}>
              {selectedModel}
            </span>
          </div>
          <div>
            <h3 className="text-headline-md text-on-surface mb-2">
              {mStats ? fitLabel(mStats.TrainTestRatio) : ''}
            </h3>
            {mStats && (
              <div className="grid grid-cols-2 gap-2 mt-3">
                {[
                  { label: 'Test MAE', val: `Rs ${mStats.MAE.toFixed(2)}` },
                  { label: 'Test RMSE', val: `Rs ${mStats.RMSE.toFixed(2)}` },
                  { label: 'R²', val: mStats.R2.toFixed(4) },
                  { label: 'Train/Test', val: `${mStats.TrainTestRatio.toFixed(2)}×` },
                ].map(({ label, val }) => (
                  <div key={label} className="bg-white/50 rounded p-2">
                    <p className="text-[10px] text-on-surface-variant">{label}</p>
                    <p className="text-body-sm font-semibold data-mono">{val}</p>
                  </div>
                ))}
              </div>
            )}
            {mStats?.ResidualHealth && (
              <div className="mt-3 flex gap-2 text-label-sm flex-wrap">
                <span className={`px-2 py-0.5 rounded font-semibold
                  ${mStats.ResidualHealth === 'Good' ? 'bg-secondary/10 text-secondary' :
                    mStats.ResidualHealth === 'Poor' ? 'bg-error/10 text-error' :
                    'bg-outline-variant/30 text-on-surface-variant'}`}>
                  Residuals: {mStats.ResidualHealth}
                </span>
              </div>
            )}
          </div>
        </div>

        <div className="md:col-span-8 glass-card rounded-xl p-6 flex gap-6 items-start">
          <div className="flex-1">
            <h3 className="text-headline-sm text-on-surface mb-4 flex items-center gap-2">
              <span className="material-symbols-outlined text-outline">info</span>
              Bias-Variance Tradeoff
            </h3>
            <div className="grid grid-cols-2 gap-6">
              <div>
                <h4 className="text-label-md text-primary font-semibold border-b border-outline-variant pb-1 mb-2">
                  High Bias (Underfitting)
                </h4>
                <p className="text-body-sm text-on-surface-variant leading-relaxed">
                  Model too simple to capture data patterns. High training AND test error simultaneously.
                  Ridge with large λ can underfit — our grid extended to α=1000 to guard against this.
                </p>
              </div>
              <div>
                <h4 className="text-label-md text-secondary font-semibold border-b border-outline-variant pb-1 mb-2">
                  High Variance (Overfitting)
                </h4>
                <p className="text-body-sm text-on-surface-variant leading-relaxed">
                  Model memorises noise: low training error but much higher test error.
                  {worst && ` The largest gap here is ${worst.model} (test MAE ${worst.ratio.toFixed(2)}× its training MAE).`}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Residual scatter + histogram */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
        <div className="md:col-span-8 glass-card rounded-xl p-5 flex flex-col">
          <div className="flex justify-between items-center mb-4">
            <div>
              <h3 className="text-headline-sm text-on-surface">Residuals Over Test Set</h3>
              <p className="text-label-sm text-on-surface-variant mt-1">
                Checking homoscedasticity — residuals should scatter randomly around 0
              </p>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={280}>
            <ScatterChart margin={{ top: 5, right: 12, left: 4, bottom: 18 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#eceef0" />
              <XAxis dataKey="idx" name="Observation" tick={{ fontSize: 12, fill: '#45464d' }}
                label={{ value: 'Test row (item × week)', position: 'insideBottom', offset: -12, fontSize: 12, fill: '#45464d' }} />
              <YAxis dataKey="residual" name="Residual (PKR)" tick={{ fontSize: 12, fill: '#45464d' }} width={72}
                tickFormatter={v => `Rs ${Number(v).toFixed(0)}`} />
              <Tooltip
                contentStyle={{ borderRadius: 4, border: '1px solid #c6c6cd', fontSize: 12 }}
                formatter={(v: number, name: string) => [`Rs ${v.toFixed(2)}`, name]}
              />
              <ReferenceLine y={0} stroke="#c6c6cd" strokeWidth={1.5} strokeDasharray="4 2" />
              <Scatter
                data={scatterData} fill={MODEL_COLORS[selectedModel]}
                opacity={0.6} name={`${selectedModel} Residuals`}
              />
            </ScatterChart>
          </ResponsiveContainer>
        </div>

        <div className="md:col-span-4 glass-card rounded-xl p-5 flex flex-col">
          <h3 className="text-headline-sm text-on-surface mb-1">Error Distribution</h3>
          <p className="text-body-sm text-on-surface-variant mb-4">Number of test rows per residual range (PKR)</p>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={histData} margin={{ top: 5, right: 8, left: 0, bottom: 18 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#eceef0" />
              <XAxis dataKey="bin" tick={{ fontSize: 11, fill: '#45464d' }} interval={3}
                label={{ value: 'Error, actual − predicted (PKR)', position: 'insideBottom', offset: -12, fontSize: 12, fill: '#45464d' }} />
              <YAxis tick={{ fontSize: 11, fill: '#45464d' }} width={36} />
              <Tooltip contentStyle={{ borderRadius: 4, border: '1px solid #c6c6cd', fontSize: 12 }} />
              <Bar dataKey="count" fill={MODEL_COLORS[selectedModel]} fillOpacity={0.7} radius={[2, 2, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
          <p className="text-label-sm text-on-surface-variant mt-2">
            Range cut at the 2nd and 98th percentile; the end bars also hold the few larger errors.
          </p>
        </div>
      </div>

      {/* Train vs Test MAE grouped bar — 6 models */}
      <div className="glass-card rounded-xl p-5">
        <div className="flex justify-between items-center mb-4">
          <div>
            <h3 className="text-headline-sm text-on-surface">Train vs Test MAE — All 6 Models</h3>
            <p className="text-label-sm text-on-surface-variant mt-1">
              {best && worst
                ? `Lowest test/train ratio: ${best.model} (${best.ratio.toFixed(2)}×). Highest: ${worst.model} (${worst.ratio.toFixed(2)}×). Sorted by test MAE.`
                : ''}
            </p>
          </div>
          <div className="flex gap-4 text-label-sm">
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-sm bg-[#c9ccd0] border border-[#7c7f85]" />
              <span className="text-on-surface-variant">Train MAE</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-sm bg-[#006a61]" />
              <span className="text-on-surface-variant">Test MAE</span>
            </div>
          </div>
        </div>
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={trainTest} margin={{ top: 22, right: 10, left: 4, bottom: 5 }} barGap={4}>
            <CartesianGrid strokeDasharray="3 3" stroke="#eceef0" vertical={false} />
            <XAxis dataKey="model" tick={{ fontSize: 13, fill: '#1a1c1e' }} />
            <YAxis tick={{ fontSize: 12, fill: '#45464d' }} tickFormatter={v => `Rs ${v}`} width={60}
              label={{ value: 'MAE (PKR)', angle: -90, position: 'insideLeft', fontSize: 12, fill: '#45464d', style: { textAnchor: 'middle' } }} />
            <Tooltip
              contentStyle={{ borderRadius: 4, border: '1px solid #c6c6cd', fontSize: 12 }}
              formatter={(v: number) => [`Rs ${v.toFixed(2)} PKR`, '']}
            />
            <Bar dataKey="train" name="Train MAE" fill="#c9ccd0" stroke="#7c7f85" radius={[2, 2, 0, 0]}>
              <LabelList dataKey="train" position="top" fontSize={11} fill="#45464d" formatter={(v: number) => v.toFixed(1)} />
            </Bar>
            <Bar dataKey="test" name="Test MAE" fill="#006a61" radius={[2, 2, 0, 0]}>
              <LabelList dataKey="test" position="top" fontSize={11} fill="#1a1c1e" fontWeight={600} formatter={(v: number) => v.toFixed(1)} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
