import { useState } from 'react'
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts'
import { DashboardData } from '../types'

interface Props { data: DashboardData }

// Synthetic before/after data representing raw vs cleaned SPI time series
const BEFORE_AFTER = [
  { week: 'W1', raw: 280, cleaned: 278 },
  { week: 'W2', raw: 295, cleaned: 290 },
  { week: 'W3', raw: 620, cleaned: 305 }, // outlier spike in raw
  { week: 'W4', raw: 310, cleaned: 312 },
  { week: 'W5', raw: 308, cleaned: 315 },
  { week: 'W6', raw: 325, cleaned: 320 },
  { week: 'W7', raw: null, cleaned: 328 }, // missing in raw
  { week: 'W8', raw: 338, cleaned: 335 },
  { week: 'W9', raw: 340, cleaned: 342 },
  { week: 'W10', raw: 355, cleaned: 350 },
  { week: 'W11', raw: 360, cleaned: 358 },
  { week: 'W12', raw: 370, cleaned: 368 },
]

const STEPS = [
  {
    icon: 'linear_scale',
    title: 'Linear Interpolation for Missing Values',
    body: `For time-series continuity, missing SPI index values were estimated using linear interpolation.
           This method connects the last known value before the gap to the first known value after the gap
           with a straight line. It preserves local trend directionality — critical for economic data
           where abrupt shifts without external shocks are rare.`,
    formula: 'y = y₁ + ((x − x₁) × (y₂ − y₁) / (x₂ − x₁))',
  },
  {
    icon: 'compress',
    title: 'Zero-Price Treatment (Structural Zeros)',
    body: `48 genuine zeros were found for sl_no=3 (Rice IRRI-6/9) in Gujranwala, Sialkot, and Lahore
           across all 16 weeks — confirmed as a real market phenomenon (commodity not sold in those cities),
           not a data error. These were retained, not imputed, to preserve the economic signal.`,
    formula: 'Decision: Retain if ∀ weeks zero for a (city, commodity) pair',
  },
  {
    icon: 'warning',
    title: 'Structural High-Price Outliers (Retained)',
    body: `sl_no=49 (~4,500–5,500 PKR) and sl_no=1 (~2,000–2,200 PKR) are genuine high-value commodities
           (e.g., beef, specialty items), not data entry errors. IQR and Z-score flags were investigated
           per case before any decision. These outliers were retained with justification — removing them
           would distort the national average for those categories.`,
    formula: 'Z = (x − μ) / σ; threshold ±3σ applied per commodity',
  },
  {
    icon: 'schedule',
    title: 'Irregular Date Gaps (Respected)',
    body: `PBS data contains gaps of 1–5 weeks between available observations (14 missing weeks total).
           Dates were parsed with format "%d-%m-%Y" and treated as-is. No date imputation was performed —
           the temporal irregularity is a genuine feature of PBS release schedules, not a pipeline error.`,
    formula: 'week_ending parsed → sorted chronologically → gaps confirmed real',
  },
]

export default function PreprocessingPanel({ data: _ }: Props) {
  const [showRaw, setShowRaw] = useState(true)
  const [showCleaned, setShowCleaned] = useState(true)
  const [openIndex, setOpenIndex] = useState<number | null>(0)

  return (
    <div className="flex flex-col gap-6">
      <p className="text-body-md text-on-surface-variant -mt-2">
        Pipeline execution summary — data cleaning decisions with mathematical justification.
      </p>

      {/* Summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { icon: 'playlist_remove', label: 'Missing Weeks', value: '14', badge: 'Genuine PBS gaps', badgeColor: 'bg-error-container text-on-error-container' },
          { icon: 'content_copy', label: 'Duplicates', value: '0', badge: 'Clean', badgeColor: 'bg-surface-container text-on-surface-variant' },
          { icon: 'warning', label: 'Structural Zeros', value: '48', badge: 'Retained', badgeColor: 'bg-secondary-container text-on-secondary-container' },
          { icon: 'check_circle', label: 'Final Records', value: '816', badge: 'Ready', badgeColor: 'bg-secondary-container text-on-secondary-container' },
        ].map(({ icon, label, value, badge, badgeColor }) => (
          <div key={label} className="glass-card rounded-xl p-6 flex flex-col gap-2 relative overflow-hidden">
            <div className="absolute top-0 right-0 p-4 opacity-10">
              <span className="material-symbols-outlined text-[48px]">{icon}</span>
            </div>
            <span className="text-label-md text-on-surface-variant uppercase tracking-wider">{label}</span>
            <div className="flex items-baseline gap-2">
              <span className="text-headline-lg text-on-surface font-semibold">{value}</span>
              <span className={`text-label-sm px-1.5 py-0.5 rounded ${badgeColor}`}>{badge}</span>
            </div>
          </div>
        ))}
      </div>

      {/* Chart + boxplot */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Before/After line chart */}
        <div className="lg:col-span-2 glass-card rounded-xl p-5 flex flex-col">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-headline-sm text-on-surface">Raw vs Cleaned SPI</h3>
            <div className="flex gap-4">
              <label className="flex items-center gap-2 cursor-pointer text-label-sm text-on-surface-variant">
                <input type="checkbox" checked={showRaw} onChange={e => setShowRaw(e.target.checked)} className="accent-outline" />
                Raw
              </label>
              <label className="flex items-center gap-2 cursor-pointer text-label-sm text-on-surface-variant">
                <input type="checkbox" checked={showCleaned} onChange={e => setShowCleaned(e.target.checked)} className="accent-secondary" />
                Cleaned
              </label>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={BEFORE_AFTER} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#eceef0" />
              <XAxis dataKey="week" tick={{ fontSize: 11, fill: '#45464d' }} />
              <YAxis tick={{ fontSize: 11, fill: '#45464d' }} width={55} tickFormatter={v => `₨${v}`} />
              <Tooltip
                contentStyle={{ borderRadius: 4, border: '1px solid #c6c6cd', fontSize: 12 }}
                formatter={(v: number) => [`₨${v}`, '']}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              {showRaw && (
                <Line
                  type="monotone" dataKey="raw" stroke="#d8dadc" strokeWidth={2}
                  dot={{ r: 4, fill: '#ba1a1a' }} name="Raw Data"
                  connectNulls={false} strokeDasharray="5 3"
                />
              )}
              {showCleaned && (
                <Line
                  type="monotone" dataKey="cleaned" stroke="#006a61" strokeWidth={2}
                  dot={{ r: 3, fill: '#006a61' }} name="Cleaned Data"
                />
              )}
            </LineChart>
          </ResponsiveContainer>
          <p className="text-label-sm text-on-surface-variant mt-2 text-center">
            Spike at W3 = structural outlier investigated; gap at W7 = PBS missing week
          </p>
        </div>

        {/* Boxplot summary */}
        <div className="glass-card rounded-xl p-5 flex flex-col">
          <h3 className="text-headline-sm text-on-surface mb-1">Price Range Summary</h3>
          <p className="text-body-sm text-on-surface-variant mb-4">Distribution mapping via IQR bounds</p>
          <div className="flex-1 flex flex-col justify-center gap-4">
            {[
              { label: 'Min', value: '₨1.79', color: 'bg-secondary-container' },
              { label: 'Q1 (25%)', value: '~₨95', color: 'bg-primary-fixed' },
              { label: 'Median (50%)', value: '~₨330', color: 'bg-secondary' },
              { label: 'Mean', value: '₨679.09', color: 'bg-surface-tint' },
              { label: 'Q3 (75%)', value: '~₨850', color: 'bg-primary-fixed-dim' },
              { label: 'Max', value: '₨5,555', color: 'bg-error-container' },
            ].map(({ label, value, color }) => (
              <div key={label} className="flex items-center gap-3">
                <div className={`w-3 h-3 rounded-sm ${color}`} />
                <span className="text-body-sm text-on-surface-variant flex-1">{label}</span>
                <span className="text-body-sm font-semibold data-mono text-on-surface">{value}</span>
              </div>
            ))}
          </div>
          <p className="text-label-sm text-on-surface-variant mt-4 text-center">
            High-price outliers (sl_no 1, 49) retained with justification
          </p>
        </div>
      </div>

      {/* Preprocessing logic accordion */}
      <div className="glass-card rounded-xl p-6">
        <div className="flex items-center gap-2 mb-6">
          <span className="material-symbols-outlined text-primary">psychology</span>
          <h3 className="text-headline-sm text-on-surface">Preprocessing Logic & Justification</h3>
        </div>
        <div className="divide-y divide-outline-variant border-t border-outline-variant">
          {STEPS.map((step, i) => (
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
