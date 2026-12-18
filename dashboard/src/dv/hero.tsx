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
  /** Short card title (e.g. "Biggest riser"). Falls back to `label`. */
  title?: string
  /** Line under the value; with a title it is the small note at the bottom. */
  label: string
  /** Short fact in a pill under the value. */
  badge?: string
  /** Text behind the ? button: what the number means and how it was made. */
  help?: string
  format?: (v: number) => string
  /** Meaning of the card: fills it rise-red, fall-green or amber; none = plain card. */
  tone?: 'bad' | 'good' | 'warn'
}

/** The round ? button on a KPI card: opens a short explanation (click, Enter, Esc to close). */
function HelpButton({ text, title }: { text: string; title: string }) {
  const [open, setOpen] = useState(false)
  return (
    <span className="relative shrink-0" onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOpen(false) }}>
      <button type="button" aria-label={`What is "${title}"?`} aria-expanded={open}
        onClick={() => setOpen(o => !o)} onKeyDown={e => { if (e.key === 'Escape') setOpen(false) }}
        className="kpi-help w-7 h-7 rounded-full flex items-center justify-center text-[14px] font-bold leading-none">?</button>
      {open && (
        <span role="tooltip" className="kpi-tip absolute right-0 top-9 z-30 w-[240px] rounded-[13px] p-3 text-[13px] leading-5 font-medium text-left">
          {text}
        </span>
      )}
    </span>
  )
}

/**
 * One KPI card (GridPlan style): round icon + title + ? help on top, a big value,
 * a pill with the key fact and a one-line note. The card fill says what the
 * number means (rise / fall / watch / plain); the ▲/▼ and words say it too.
 */
export function KpiTile({ icon, label, title, value, tone, badge, note, help, delay = 0, children }: {
  icon: string
  /** Old name for the title. */
  label?: ReactNode
  title?: ReactNode
  value: ReactNode
  tone?: 'bad' | 'good' | 'warn'
  badge?: ReactNode
  note?: ReactNode
  help?: string
  /** Ignored: every card is filled by its meaning now. */
  dark?: boolean
  delay?: number
  children?: ReactNode
}) {
  const head = title ?? label
  const long = typeof value === 'string' && value.length > 14
  return (
    <div style={{ animationDelay: `${delay}s` }}
      className={`hero-fact kpi-card kpi-${tone ?? 'plain'} !rounded-[26px] p-5 flex flex-col min-w-0 text-ink`}>
      <div className="flex items-center gap-2.5">
        <span className="kpi-icon w-9 h-9 rounded-full flex items-center justify-center shrink-0">
          <span className="material-symbols-outlined text-[19px]">{icon}</span>
        </span>
        <p className="flex-1 min-w-0 text-[15px] leading-[1.25] font-semibold line-clamp-2">{head}</p>
        {help && <HelpButton text={help} title={typeof head === 'string' ? head : 'this number'} />}
      </div>
      <p className={`mt-4 font-bold num tracking-[-0.03em] line-clamp-2 break-words ${long ? 'text-[20px] md:text-[26px] leading-[1.15]' : 'text-[30px] md:text-[38px] leading-none'}`}>
        {value}
      </p>
      {badge && (
        <span className="kpi-pill self-start mt-3 max-w-full truncate rounded-full px-2.5 h-7 inline-flex items-center text-[13px] font-semibold num">{badge}</span>
      )}
      {note && <p className="mt-3 text-[13px] leading-[1.35] kpi-note line-clamp-2">{note}</p>}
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
        <div className={`grid grid-cols-1 sm:grid-cols-2 gap-3 md:gap-4 ${facts.length >= 4 ? 'xl:grid-cols-4' : 'xl:grid-cols-3'}`}>
          {facts.map((f, i) => (
            <KpiTile key={f.label} icon={f.icon} title={f.title ?? f.label} tone={f.tone} delay={0.05 + i * 0.06}
              badge={f.badge} note={f.title ? f.label : undefined} help={f.help}
              value={typeof f.value === 'number'
                ? <CountUp value={f.value} format={f.format ?? (v => Math.round(v).toLocaleString('en-US'))} />
                : f.value} />
          ))}
        </div>
      )}
    </section>
  )
}
