/**
 * Shared "attractive page" pieces: the green hero banner at the top of every
 * page, animated count-up numbers and small sparklines.
 */
import { ReactNode, useEffect, useState } from 'react'
import { Num } from './loadDv'
import { STATUS } from './chartStyle'

const COUNT_MS = 900 // count-up animation length

/** Number that counts up from 0 when it first appears (skipped for reduced motion). */
export function useCountUp(target: number, ms = COUNT_MS): number {
  const [v, setV] = useState(target)
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { setV(target); return }
    let raf = 0
    const t0 = performance.now()
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / ms)
      setV(target * (1 - Math.pow(1 - p, 3)))
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [target, ms])
  return v
}

export function CountUp({ value, format }: { value: number; format: (v: number) => string }) {
  return <>{format(useCountUp(value))}</>
}

/** Tiny line chart without axes; nulls break the line. Drawn with a short "draw" animation. */
export function Sparkline({ values, color, width = 120, height = 34 }: { values: Num[]; color: string; width?: number; height?: number }) {
  const nums = values.filter((v): v is number => v !== null)
  const lo = Math.min(...nums), hi = Math.max(...nums)
  const x = (i: number) => (i / Math.max(1, values.length - 1)) * (width - 4) + 2
  const y = (v: number) => height - 3 - ((v - lo) / (hi - lo || 1)) * (height - 6)
  let d = ''
  let pen = false
  values.forEach((v, i) => {
    if (v === null) { pen = false; return }
    d += `${pen ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`
    pen = true
  })
  const lastI = values.map((v, i) => (v === null ? -1 : i)).filter(i => i >= 0).pop() ?? 0
  return (
    <svg width={width} height={height} aria-hidden="true">
      <path d={d} pathLength={1} className="spark-draw" fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" />
      <circle cx={x(lastI)} cy={y(values[lastI] ?? lo)} r={3} fill={color} className="dv-fade-late" />
    </svg>
  )
}

/** Red (up) or green (down) pill with an arrow, used inside hero sentences. */
export function DeltaPill({ value, digits = 1, suffix = '%', invert = false }: {
  value: number; digits?: number; suffix?: string; invert?: boolean
}) {
  const up = value > 0
  const bad = invert ? !up : up
  return (
    <span className="inline-flex items-center gap-1 rounded-lg px-2 py-0.5 whitespace-nowrap"
      style={{ background: bad ? STATUS.bad.solid : STATUS.good.solid }}>
      <span className="material-symbols-outlined text-[0.9em]">{up ? 'trending_up' : 'trending_down'}</span>
      <CountUp value={Math.abs(value)} format={v => `${v.toFixed(digits)}${suffix}`} />
    </span>
  )
}

export interface HeroFact {
  icon: string
  /** A number counts up; a string is shown as it is. */
  value: number | string
  label: string
  format?: (v: number) => string
  /** Optional colour for the value (e.g. red for a rise). */
  tone?: 'bad' | 'good' | 'warn'
}

const TONE_TEXT = { bad: '#FFB4A9', good: '#9BE7B4', warn: '#F2C46B' } as const

/** Green banner at the top of a page: one-sentence finding, short explanation, fact tiles and optional controls. */
export function PageHero({ eyebrow, title, subtitle, facts = [], right }: {
  eyebrow: string
  title: ReactNode
  subtitle?: ReactNode
  facts?: HeroFact[]
  right?: ReactNode
}) {
  return (
    <section className="relative overflow-hidden rounded-2xl p-7 text-white shadow-md"
      style={{ background: 'linear-gradient(120deg, #0B3D2E 0%, #0B5D44 60%, #13795A 100%)' }}>
      <span className="hero-glow g1" aria-hidden />
      <span className="hero-glow g2" aria-hidden />
      <div className="relative flex flex-col lg:flex-row lg:items-start justify-between gap-6">
        <div className="max-w-[760px]">
          <p className="text-[13px] uppercase tracking-wider text-[#B9D8CB]">{eyebrow}</p>
          <h2 className="mt-2 text-[28px] leading-[38px] font-semibold">{title}</h2>
          {subtitle && <p className="mt-3 text-[16px] leading-6 text-[#DCEDE5]">{subtitle}</p>}
        </div>
        {right && <div className="dv-controls flex flex-col gap-1 shrink-0 hero-controls">{right}</div>}
      </div>
      {facts.length > 0 && (
        <div className={`relative mt-6 grid grid-cols-2 gap-3 ${facts.length >= 4 ? 'xl:grid-cols-4' : 'xl:grid-cols-3'}`}>
          {facts.map((f, i) => (
            <div key={f.label} style={{ animationDelay: `${0.15 + i * 0.08}s` }} className="hero-fact rounded-xl bg-white/10 px-4 py-3 flex items-center gap-3 min-w-0">
              <span className="material-symbols-outlined text-[24px] text-[#F2C46B] shrink-0">{f.icon}</span>
              <div className="min-w-0">
                <p className="text-[20px] leading-7 font-semibold tabular-nums truncate"
                  style={f.tone ? { color: TONE_TEXT[f.tone] } : undefined}>
                  {typeof f.value === 'number'
                    ? <CountUp value={f.value} format={f.format ?? (v => Math.round(v).toLocaleString('en-US'))} />
                    : f.value}
                </p>
                <p className="text-[12px] text-[#B9D8CB] truncate" title={f.label}>{f.label}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
