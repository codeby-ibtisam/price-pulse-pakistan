import { useState, useMemo } from 'react'
import {
  LabelList, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar, Cell,
} from 'recharts'
import { DashboardData } from '../types'
import DataTable, { TableButton } from '../dv/DataTable'
import { PageHero } from '../dv/hero'
import { STATUS, StatusKey, WORD, cap } from '../dv/chartStyle'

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
  'Random Forest': '#7B5CC4',
  'XGBoost': '#0F9D8A',
  'Ridge': '#E8772E',
  'Lasso': '#0B5D44',
  'SARIMAX': '#2F6DB5',
  'Prophet': '#C2417A',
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

/** Errors are shown as % of the real price, so a Rs 20 item and a Rs 3,000 item compare fairly. */
const CLIP_PCT = 10          // dots beyond ±10% are drawn on the edge as ▲ / ▼
const CLOSE_PCT = 1          // "close enough" band shaded on the chart
const JITTER = 0.32          // horizontal spread of dots inside one week
const TOP_HARD = 10          // items in the "hardest to forecast" chart
const DAY_MS = 86_400_000
/** Error buckets for the distribution chart (% of real price). */
const BUCKETS: { label: string; lo: number; hi: number }[] = [
  { label: 'below −5%', lo: -Infinity, hi: -5 },
  { label: '−5 to −3%', lo: -5, hi: -3 },
  { label: '−3 to −1%', lo: -3, hi: -1 },
  { label: 'within ±1%', lo: -1, hi: 1 },
  { label: '+1 to +3%', lo: 1, hi: 3 },
  { label: '+3 to +5%', lo: 3, hi: 5 },
  { label: 'above +5%', lo: 5, hi: Infinity },
]
const CENTER_BUCKET = 3
/** Miss size -> status colour: within ±1% good, up to ±5% moderate, more is bad. */
const WARN_PCT = 5
const HARD_BAD_PCT = 10
function missStatus(absPct: number): StatusKey {
  if (absPct <= CLOSE_PCT) return 'good'
  if (absPct <= WARN_PCT) return 'warn'
  return 'bad'
}
function fitStatus(ratio: number): StatusKey {
  if (ratio < RATIO_LOW) return 'good'
  if (ratio < RATIO_MILD) return 'warn'
  return 'bad'
}

/** Stable pseudo-random offset in [-1, 1] so dots do not jump on re-render. */
function jitter(i: number): number {
  const x = Math.sin(i * 12.9898) * 43758.5453
  return (x - Math.floor(x)) * 2 - 1
}

const fmtPct = (v: number, d = 1) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(d)}%`

interface ErrDot {
  x: number; y: number; pct: number; clipped: 0 | 1 | -1
  item: string; week: string; actual: number; predicted: number
}



const ALL_MODELS: ModelKey[] = ['Random Forest', 'XGBoost', 'Ridge', 'Lasso', 'SARIMAX', 'Prophet']

export default function ErrorAnalysisPanel({ data }: Props) {
  const [bandsAsTable, setBandsAsTable] = useState(false)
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

  // Test week n -> real date label (test weeks are 7 days apart)
  const testFirst = data.stats?.split.test_first
  const weekLabel = (wk: number) => {
    if (!testFirst) return `Week ${wk}`
    const ms = Date.parse(`${testFirst}T00:00:00Z`) + (wk - 1) * 7 * DAY_MS
    return new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })
  }
  const nWeeks = residuals.reduce((m, r) => Math.max(m, r.week_in_test ?? 0), 0)

  // Every test row as a % error: (actual − forecast) / actual
  const errDots = useMemo<ErrDot[]>(() => residuals
    .filter(r => r.actual > 0)
    .map((r, i) => {
      const res = (r as any)[RES_KEY[selectedModel]] as number
      const pct = (100 * res) / r.actual
      const clipped: ErrDot['clipped'] = pct > CLIP_PCT ? 1 : pct < -CLIP_PCT ? -1 : 0
      return {
        x: r.week_in_test + JITTER * jitter(i),
        y: Math.max(-CLIP_PCT, Math.min(CLIP_PCT, pct)),
        pct, clipped,
        item: r.commodity_name,
        week: weekLabel(r.week_in_test),
        actual: r.actual,
        predicted: r.actual - res,
      }
    }), [residuals, selectedModel, testFirst]) // eslint-disable-line react-hooks/exhaustive-deps

  const nClose = errDots.filter(d => Math.abs(d.pct) <= CLOSE_PCT).length
  const shareClose = errDots.length ? nClose / errDots.length : 0

  // Count of test rows per error bucket
  const histData = useMemo(() => BUCKETS.map((b, i) => ({
    label: b.label,
    center: i === CENTER_BUCKET,
    status: (i === CENTER_BUCKET ? 'good' : Math.abs(i - CENTER_BUCKET) <= 2 ? 'warn' : 'bad') as StatusKey,
    count: errDots.filter(d => d.pct >= b.lo && d.pct < b.hi).length,
  })), [errDots])

  // Items with the largest average % miss
  const hardItems = useMemo(() => {
    const by = new Map<string, number[]>()
    errDots.forEach(d => by.set(d.item, [...(by.get(d.item) ?? []), Math.abs(d.pct)]))
    return [...by.entries()]
      .map(([item, v]) => ({ item, err: v.reduce((a, b) => a + b, 0) / v.length }))
      .sort((a, b) => b.err - a.err)
      .slice(0, TOP_HARD)
  }, [errDots])
  const sharePct = Math.round(shareClose * 100)
  // Per test week: how many of the forecasts were good / fair / poor
  const weekBands = useMemo(() => Array.from({ length: nWeeks }, (_, i) => {
    const wk = errDots.filter(d => Math.round(d.x) === i + 1)
    const good = wk.filter(d => Math.abs(d.pct) <= CLOSE_PCT).length
    const poor = wk.filter(d => Math.abs(d.pct) > WARN_PCT).length
    return { week: weekLabel(i + 1), good, fair: wk.length - good - poor, poor, n: wk.length }
  }), [errDots, nWeeks]) // eslint-disable-line react-hooks/exhaustive-deps
  const worstWeek = [...weekBands].sort((a, b) => a.good / (a.n || 1) - b.good / (b.n || 1))[0]

  const mc = modelComparison
  const mStats = mc ? (mc as any)[selectedModel] : null
  const fit = STATUS[mStats ? fitStatus(mStats.TrainTestRatio) : 'neutral']
  const fitIcon = mStats ? ({ good: 'check_circle', warn: 'error', bad: 'warning', neutral: 'help' } as const)[fitStatus(mStats.TrainTestRatio)] : 'help'

  return (
    <div className="flex flex-col gap-5">
      <PageHero
        eyebrow={`Error analysis · ${residuals.length} test forecasts · 51 items × ${nWeeks} weeks`}
        title={<><span className="text-[#9A6200]">{sharePct}%</span> of {selectedModel}'s forecasts land within ±{CLOSE_PCT}% of the real price</>}
        subtitle={hardItems.length >= 2
          ? <>The big misses come from items whose prices jump suddenly: <b className="text-white">{hardItems[0].item}</b> and <b className="text-white">{hardItems[1].item}</b>. Pick another model to compare.</>
          : 'Pick another model to compare.'}
        right={
          <label className="flex flex-col gap-1">
            <span className="text-[12px] font-semibold uppercase tracking-wide text-[#6B7A73]">Model</span>
            <select value={selectedModel} onChange={e => setSelectedModel(e.target.value as ModelKey)}
              className="rounded-lg px-3 py-2 text-[14px] min-w-[200px] focus:outline-none focus:ring-2 focus:ring-[#F2A93B]">
              {ALL_MODELS.map(m => <option key={m}>{m}</option>)}
            </select>
          </label>
        }
        facts={[
          { icon: 'check_circle', value: nClose, label: `forecasts within ±${CLOSE_PCT}% (good)`, tone: 'good' },
          { icon: 'error', value: errDots.filter(d => Math.abs(d.pct) > CLOSE_PCT && Math.abs(d.pct) <= WARN_PCT).length, label: `off by ${CLOSE_PCT}–${WARN_PCT}% (fair)`, tone: 'warn' },
          { icon: 'warning', value: errDots.filter(d => Math.abs(d.pct) > WARN_PCT).length, label: `off by more than ${WARN_PCT}% (poor)`, tone: 'bad' },
          { icon: 'balance', value: mStats ? fitLabel(mStats.TrainTestRatio) : '–', label: mStats ? `test ÷ train error ${mStats.TrainTestRatio.toFixed(2)}×` : 'overfitting', tone: mStats ? ({ good: 'good', warn: 'warn', bad: 'bad', neutral: undefined } as const)[fitStatus(mStats.TrainTestRatio)] : undefined },
        ]}
      />

      {/* Status card + bias-variance explanation */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
        <div className="md:col-span-4 rounded-xl p-6 border-2 flex flex-col justify-between"
          style={{ background: fit.bg, borderColor: fit.solid }}>
          <div className="flex justify-between items-start mb-4">
            <div className="w-10 h-10 rounded-full flex items-center justify-center text-white" style={{ background: fit.solid }}>
              <span className="material-symbols-outlined icon-fill">{fitIcon}</span>
            </div>
            <span className="text-label-sm font-bold border rounded-full px-2 py-1"
              style={{ color: MODEL_COLORS[selectedModel], borderColor: MODEL_COLORS[selectedModel] }}>
              {selectedModel}
            </span>
          </div>
          <div>
            <h3 className="text-headline-md mb-1" style={{ color: fit.fg }}>
              {mStats ? fitLabel(mStats.TrainTestRatio) : ''}
            </h3>
            <p className="text-[13px] text-on-surface-variant">
              {cap(WORD.good)} = the model works as well on new weeks as on old ones; {WORD.warn} = a little worse; {WORD.bad} = much worse (it memorised the past).
            </p>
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

        <div className="md:col-span-8 glass-card p-6 flex gap-6 items-start">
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
        <div className="md:col-span-8 glass-card p-5 flex flex-col">
          <h3 className="text-[16px] font-semibold text-[#10241C]">
            Every test week, most of {selectedModel}'s {weekBands[0]?.n ?? 51} forecasts are good ({WORD.good})
          </h3>
          <p className="text-[13px] text-[#6B7A73] mt-0.5 mb-3">
            Number of item forecasts in each test week, split by how far off they were (% of the real price)
          </p>
          <div className="flex flex-wrap gap-x-5 gap-y-1 text-[12px] text-[#55635D] mb-2">
            <span className="flex items-center gap-1.5"><span className="inline-block w-2.5 h-2.5 rounded-sm" style={{ background: STATUS.good.solid }} />Good: off by ≤ {CLOSE_PCT}%</span>
            <span className="flex items-center gap-1.5"><span className="inline-block w-2.5 h-2.5 rounded-sm" style={{ background: STATUS.warn.solid }} />Fair: {CLOSE_PCT}–{WARN_PCT}%</span>
            <span className="flex items-center gap-1.5"><span className="inline-block w-2.5 h-2.5 rounded-sm" style={{ background: STATUS.bad.solid }} />Poor: more than {WARN_PCT}%</span>
          </div>
          {bandsAsTable ? (
            <DataTable table={{
              columns: ['Test week', `Good (≤ ${CLOSE_PCT}%)`, `Fair (${CLOSE_PCT}–${WARN_PCT}%)`, `Poor (> ${WARN_PCT}%)`, 'Forecasts'],
              rows: weekBands.map(w => [w.week, w.good, w.fair, w.poor, w.n]),
            }} />
          ) : (
          <ResponsiveContainer width="100%" height={330}>
            <BarChart data={weekBands} margin={{ top: 8, right: 16, left: 8, bottom: 24 }} barCategoryGap="22%">
              <CartesianGrid stroke="#E4EBE7" vertical={false} />
              <XAxis dataKey="week" tick={{ fontSize: 12, fill: '#55635D' }} axisLine={{ stroke: '#9DB0A7' }} tickLine={false}
                label={{ value: 'Test week (2026)', position: 'insideBottom', offset: -14, fontSize: 12, fill: '#55635D' }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#55635D' }} width={44} axisLine={false} tickLine={false}
                label={{ value: 'Forecasts (count)', angle: -90, position: 'insideLeft', offset: 4, fontSize: 12, fill: '#55635D', style: { textAnchor: 'middle' } }} />
              <Tooltip cursor={{ fill: 'rgba(11,93,68,0.06)' }}
                contentStyle={{ borderRadius: 10, border: '1px solid #D5E0DA', boxShadow: '0 8px 24px rgba(11,61,46,0.14)', fontSize: 12 }}
                formatter={(v: number, name: string) => [`${v} forecasts`, name]} />
              <Bar dataKey="good" name="Good" stackId="a" fill={STATUS.good.solid} stroke="#fff" strokeWidth={2} animationDuration={900}>
                <LabelList dataKey="good" position="center" fontSize={12} fill="#fff" fontWeight={700} />
              </Bar>
              <Bar dataKey="fair" name="Fair" stackId="a" fill={STATUS.warn.solid} stroke="#fff" strokeWidth={2} animationDuration={900} />
              <Bar dataKey="poor" name="Poor" stackId="a" fill={STATUS.bad.solid} stroke="#fff" strokeWidth={2} radius={[4, 4, 0, 0]} animationDuration={900} />
            </BarChart>
          </ResponsiveContainer>
          )}
          <p className="text-[12px] text-[#6B7A73] mt-2">
            The {WORD.good} part stays large in every week, so the forecasts do not get worse over time.
            {worstWeek && ` Weakest week: ${worstWeek.week} (${worstWeek.good} of ${worstWeek.n} good).`} Source: PBS weekly SPI, our models.
          </p>
          <div className="mt-3 flex justify-end">
            <TableButton on={bandsAsTable} onClick={() => setBandsAsTable(t => !t)} />
          </div>
        </div>

        <div className="md:col-span-4 glass-card p-5 flex flex-col">
          <h3 className="text-headline-sm text-on-surface">Most misses are tiny</h3>
          <p className="text-label-sm text-on-surface-variant mt-1 mb-3">Number of forecasts in each error range</p>
          <ResponsiveContainer width="100%" height={330}>
            <BarChart data={histData} layout="vertical" margin={{ top: 4, right: 36, left: 4, bottom: 18 }}>
              <CartesianGrid stroke="#E4EBE7" horizontal={false} />
              <XAxis type="number" tick={{ fontSize: 11, fill: '#55635D' }} allowDecimals={false}
                label={{ value: 'Forecasts (count)', position: 'insideBottom', offset: -12, fontSize: 12, fill: '#55635D' }} />
              <YAxis type="category" dataKey="label" width={86} tick={{ fontSize: 12, fill: '#1F2D27' }} />
              <Tooltip cursor={{ fill: '#f3f4f6' }} contentStyle={{ borderRadius: 10, border: '1px solid #D5E0DA', boxShadow: '0 8px 24px rgba(11,61,46,0.14)', fontSize: 12 }}
                formatter={(v: number) => [`${v} forecasts`, '']} />
              <Bar dataKey="count" radius={[0, 3, 3, 0]} animationDuration={900} animationEasing="ease-out">
                {histData.map(d => <Cell key={d.label} fill={STATUS[d.status].solid} />)}
                <LabelList dataKey="count" position="right" fontSize={12} fill="#1F2D27" fontWeight={600} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
          <p className="text-label-sm text-on-surface-variant mt-2">
            {cap(WORD.good)} = good (off by 1% or less), {WORD.warn} = fair (1–5%), {WORD.bad} = poor (more than 5%). Minus = forecast too high, plus = too low.
          </p>
        </div>
      </div>

      {/* Hardest items to forecast */}
      <div className="glass-card p-5">
        <h3 className="text-headline-sm text-on-surface">
          {hardItems.length >= 2 ? `${hardItems[0].item} and ${hardItems[1].item} are the hardest to forecast` : 'Hardest items to forecast'}
        </h3>
        <p className="text-label-sm text-on-surface-variant mt-1 mb-3">
          Average miss of {selectedModel} per item over the {nWeeks} test weeks, % of real price — the {TOP_HARD} worst of 51 items. {cap(WORD.bad)} = off by {HARD_BAD_PCT}% or more, {WORD.warn} = {CLOSE_PCT}–{HARD_BAD_PCT}%
        </p>
        <ResponsiveContainer width="100%" height={TOP_HARD * 30 + 40}>
          <BarChart data={hardItems} layout="vertical" margin={{ top: 4, right: 48, left: 8, bottom: 18 }}>
            <CartesianGrid stroke="#E4EBE7" horizontal={false} />
            <XAxis type="number" tickFormatter={v => `${v}%`} tick={{ fontSize: 12, fill: '#55635D' }}
              label={{ value: 'Average miss (% of price)', position: 'insideBottom', offset: -12, fontSize: 12, fill: '#55635D' }} />
            <YAxis type="category" dataKey="item" width={210} tick={{ fontSize: 12, fill: '#1F2D27' }} />
            <Tooltip cursor={{ fill: '#f3f4f6' }} contentStyle={{ borderRadius: 10, border: '1px solid #D5E0DA', boxShadow: '0 8px 24px rgba(11,61,46,0.14)', fontSize: 12 }}
              formatter={(v: number) => [`${v.toFixed(1)}% average miss`, '']} />
            <Bar dataKey="err" radius={[0, 3, 3, 0]} animationDuration={900} animationEasing="ease-out">
              {hardItems.map(d => <Cell key={d.item} fill={STATUS[d.err >= HARD_BAD_PCT ? 'bad' : d.err > CLOSE_PCT ? 'warn' : 'good'].solid} />)}
              <LabelList dataKey="err" position="right" fontSize={12} fill="#1F2D27" fontWeight={600} formatter={(v: number) => `${v.toFixed(1)}%`} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
        <p className="text-label-sm text-on-surface-variant mt-2">
          Fresh vegetables swing with weather and supply; tariffs and fuel change by government decision — neither shows up in past prices, so no price-history model can see them coming. Source: PBS weekly SPI.
        </p>
      </div>

      {/* Train vs Test MAE grouped bar — 6 models */}
      <div className="glass-card p-5">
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
              <div className="w-3 h-3 rounded-sm bg-[#B8D9C9] border border-[#7c7f85]" />
              <span className="text-on-surface-variant">Train MAE</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-sm bg-[#13795A]" />
              <span className="text-on-surface-variant">Test MAE</span>
            </div>
          </div>
        </div>
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={trainTest} margin={{ top: 22, right: 10, left: 4, bottom: 5 }} barGap={4}>
            <CartesianGrid strokeDasharray="3 3" stroke="#E4EBE7" vertical={false} />
            <XAxis dataKey="model" tick={{ fontSize: 13, fill: '#1F2D27' }} />
            <YAxis tick={{ fontSize: 12, fill: '#55635D' }} tickFormatter={v => `Rs ${v}`} width={60}
              label={{ value: 'MAE (PKR)', angle: -90, position: 'insideLeft', fontSize: 12, fill: '#55635D', style: { textAnchor: 'middle' } }} />
            <Tooltip
              contentStyle={{ borderRadius: 10, border: '1px solid #D5E0DA', boxShadow: '0 8px 24px rgba(11,61,46,0.14)', fontSize: 12 }}
              formatter={(v: number) => [`Rs ${v.toFixed(2)} PKR`, '']}
            />
            <Bar dataKey="train" name="Train MAE" animationDuration={900} animationEasing="ease-out" fill="#B8D9C9" stroke="#7c7f85" radius={[2, 2, 0, 0]}>
              <LabelList dataKey="train" position="top" fontSize={11} fill="#55635D" formatter={(v: number) => v.toFixed(1)} />
            </Bar>
            <Bar dataKey="test" name="Test MAE" animationDuration={900} animationEasing="ease-out" fill="#13795A" radius={[2, 2, 0, 0]}>
              <LabelList dataKey="test" position="top" fontSize={11} fill="#1F2D27" fontWeight={600} formatter={(v: number) => v.toFixed(1)} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
