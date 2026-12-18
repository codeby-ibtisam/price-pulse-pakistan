/**
 * Shared "attractive page" pieces: the green hero banner at the top of every
 * page, animated count-up numbers and small sparklines.
 */
import { ReactNode, useEffect, useState } from 'react'
import { Num } from './loadDv'
import { COLOR, GREY, STATUS, StatusKey, mixHex } from './chartStyle'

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

/** Shows the final number at once: the style guide never animates numbers counting up. */
export function CountUp({ value, format }: { value: number; format: (v: number) => string }) {
  return <>{format(value)}</>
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

/** Red (up) or green (down) pill with an arrow, used inside page headings. */
export function DeltaPill({ value, digits = 1, suffix = '%', invert = false }: {
  value: number; digits?: number; suffix?: string; invert?: boolean
}) {
  const up = value > 0
  const bad = invert ? !up : up
  return (
    <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 whitespace-nowrap align-middle"
      style={{ background: bad ? STATUS.bad.bg : STATUS.good.bg, color: bad ? STATUS.bad.fg : STATUS.good.fg }}>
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

/**
 * One KPI card: label, round icon, big value and an optional footer.
 * `dark` gives the single dark-green highlight card of a row.
 */
export function KpiTile({ icon, label, value, tone, dark = false, delay = 0, children }: {
  icon: string
  label: ReactNode
  value: ReactNode
  tone?: 'bad' | 'good' | 'warn'
  dark?: boolean
  delay?: number
  children?: ReactNode
}) {
  // On the one filled (accent) card every text is white; the ▲/▼ in the value carries the direction
  const valueColor = dark ? undefined : tone ? STATUS[tone].fg : GREY.ink
  const long = typeof value === 'string' && value.length > 14
  return (
    <div style={{ animationDelay: `${delay}s` }}
      className={`hero-fact kpi-card !rounded-[26px] pt-[18px] pr-[18px] pb-5 pl-5 flex flex-col min-w-0 ${dark ? 'kpi-dark text-on-accent' : 'bg-surface'}`}>
      <div className="flex items-start justify-between gap-2">
        <p className={`text-[13px] leading-[1.3] font-medium line-clamp-2 ${dark ? 'text-white/75' : 'text-ink-2'}`}>{label}</p>
        <span className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${dark ? 'bg-white/15 text-on-accent' : ''}`}
          style={dark ? undefined : { background: tone ? STATUS[tone].bg : GREY.land, color: tone ? STATUS[tone].fg : COLOR.primary }}>
          <span className="material-symbols-outlined text-[20px]">{icon}</span>
        </span>
      </div>
      <p className={`mt-2 font-bold num tracking-[-0.03em] line-clamp-2 break-words ${long ? 'text-[17px] md:text-[24px] leading-[1.15]' : 'text-[28px] md:text-[36px] leading-none'}`}
        style={{ color: valueColor }}>
        {value}
      </p>
      {children}
    </div>
  )
}

/**
 * Top of a page: the one-sentence finding, a short line under it, optional
 * controls on the right and a row of KPI cards (the first one dark green).
 */
export function PageHero({ title, subtitle, facts = [], right }: {
  /** Kept for callers; the page name is already in the header. */
  eyebrow?: string
  title: ReactNode
  subtitle?: ReactNode
  facts?: HeroFact[]
  right?: ReactNode
}) {
  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
        <div className="min-w-0 max-w-[900px]">
          <h2 className="text-[20px] leading-[1.25] font-semibold tracking-[-0.01em] text-ink">{title}</h2>
          {subtitle && (
            <p className="mt-0.5 text-[14px] leading-6 text-ink-2 line-clamp-2 [&_.text-white]:text-[color:var(--ink)]">{subtitle}</p>
          )}
        </div>
        {right && <div className="dv-controls flex flex-wrap items-end gap-3 max-w-full min-w-0">{right}</div>}
      </div>
      {facts.length > 0 && (
        <div className={`grid grid-cols-2 gap-4 ${facts.length >= 4 ? 'xl:grid-cols-4' : 'xl:grid-cols-3'}`}>
          {facts.map((f, i) => (
            <KpiTile key={f.label} icon={f.icon} label={f.label} tone={f.tone} dark={i === 0} delay={0.05 + i * 0.06}
              value={typeof f.value === 'number'
                ? <CountUp value={f.value} format={f.format ?? (v => Math.round(v).toLocaleString('en-US'))} />
                : f.value} />
          ))}
        </div>
      )}
    </section>
  )
}
