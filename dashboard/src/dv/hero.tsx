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

/** Red (up) or green (down) pill with an arrow, used inside page headings. */
export function DeltaPill({ value, digits = 1, suffix = '%', invert = false }: {
  value: number; digits?: number; suffix?: string; invert?: boolean
}) {
  const up = value > 0
  const bad = invert ? !up : up
  return (
    <span className="inline-flex items-center gap-1 rounded-lg px-2 py-0.5 whitespace-nowrap text-white align-middle"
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

/** Lighter tone colours for text on the dark green highlight card. */
/** Tone colours on the dark green tile: light tints of the current palette (so colour-blind mode applies too). */
const toneOnDark = (tone: StatusKey) => mixHex(STATUS[tone].solid, '#FFFFFF', 0.55)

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
  const valueColor = tone ? (dark ? toneOnDark(tone) : STATUS[tone].fg) : dark ? '#FFFFFF' : GREY.ink
  const long = typeof value === 'string' && value.length > 14
  return (
    <div style={{ animationDelay: `${delay}s` }}
      className={`hero-fact kpi-card rounded-2xl p-4 flex flex-col min-w-0 ${dark ? 'kpi-dark text-white' : 'bg-white'}`}>
      <div className="flex items-start justify-between gap-2">
        <p className={`text-[13px] leading-5 font-medium line-clamp-2 ${dark ? 'text-[#B9D8CB]' : 'text-[#6B7A73]'}`}>{label}</p>
        <span className="w-9 h-9 rounded-full flex items-center justify-center shrink-0"
          style={dark
            ? { background: 'rgba(255,255,255,.12)', color: '#F2C46B' }
            : { background: tone ? STATUS[tone].bg : GREY.land, color: tone ? STATUS[tone].fg : COLOR.primary }}>
          <span className="material-symbols-outlined text-[19px]">{icon}</span>
        </span>
      </div>
      <p className={`mt-1 font-bold tabular-nums line-clamp-2 break-words ${long ? 'text-[20px] leading-7' : 'text-[26px] leading-8'}`}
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
          <h2 className="text-[19px] leading-8 font-semibold text-[#10241C]">{title}</h2>
          {subtitle && (
            <p className="mt-0.5 text-[14px] leading-6 text-[#55635D] line-clamp-2 [&_.text-white]:text-[color:var(--ink)]">{subtitle}</p>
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
