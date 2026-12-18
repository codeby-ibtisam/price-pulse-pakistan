import {
  BAR_GRADIENT, COLOR, GREY, GROUP_COLOR, SERIES, HEAT5, HEAT_RAMP, STATUS, WORD, axisProps, gridProps, tooltipProps,
} from './chartStyle'

/**
 * Light / dark mode and a colour-blind-safe palette.
 *
 * Charts read their colours from the objects in chartStyle at render time, so
 * switching a theme overwrites those objects in place and the app re-renders.
 * Colours hard-coded in class names are switched by src/theme.css (html.dark,
 * html.cb).
 *
 * Colour-blind palette: coral/green (the most common colour-vision deficiency
 * confuses them) becomes vermillion/bluish green (Okabe-Ito), checked with the dataviz
 * palette validator for protan, deutan and tritan vision in both modes.
 */
export interface ThemeChoice {
  dark: boolean
  /** Colour-blind-safe palette. */
  cb: boolean
}

const STORAGE_KEY = 'pricepulse-theme'

type Palette = {
  GREY: Record<keyof typeof GREY, string>
  COLOR: Record<keyof typeof COLOR, string>
  STATUS: Record<keyof typeof STATUS, { fg: string; bg: string; solid: string }>
  GROUP_COLOR: Record<string, string>
  SERIES: string[]
  HEAT_RAMP: string[]
  HEAT5: string[]
  BAR_GRADIENT: Record<keyof typeof BAR_GRADIENT, [string, string]>
}

/** The light palette as written in chartStyle, captured before any switch. */
const LIGHT: Palette = JSON.parse(JSON.stringify({ GREY, COLOR, STATUS, GROUP_COLOR, SERIES, HEAT_RAMP, HEAT5, BAR_GRADIENT }))

const DARK: Palette = {
  GREY: {
    ink: '#F5F5F7', main: '#E5E5EA', secondaryText: '#A1A1A6', context: '#48484A', grid: '#2C2C2E', axis: '#48484A',
    white: '#1C1C1E', land: '#2C2C2E', landStroke: '#48484A', border: '#3A3A3C', tip: '#2C2C2E',
  },
  COLOR: {
    primary: '#0A84FF', primaryFill: '#0A84FF', rise: '#E8664A', riseDark: '#F4927C', fallFill: '#1E4D3D',
    fall: '#8FE3BF', warn: '#C29100', warnDark: '#FFD479', compare: '#9D6BF0', accent: '#0A84FF',
  },
  STATUS: {
    good: { fg: '#8FE3BF', bg: '#173A2E', solid: '#1FA67A' },
    warn: { fg: '#FFD479', bg: '#3D3418', solid: '#C29100' },
    bad: { fg: '#F4927C', bg: '#43231C', solid: '#E8664A' },
    neutral: { fg: '#A1A1A6', bg: '#2C2C2E', solid: '#636366' },
  },
  GROUP_COLOR: {
    'energy and fuel': '#0A84FF', 'clothing and footwear': '#C29100', 'household items': '#9D6BF0', food: '#2A9BCC',
  },
  SERIES: ['#0A84FF', '#2A9BCC', '#1FA67A', '#E8664A', '#9D6BF0', '#C29100'],
  HEAT_RAMP: ['#1FA67A', '#187A5A', '#1E4D3D', '#3A3A3C', '#5A2A20', '#B4472F', '#E8664A'],
  HEAT5: ['#1FA67A', '#1E4D3D', '#3A3A3C', '#5A2A20', '#E8664A'],
  BAR_GRADIENT: { rise: ['#E8664A', '#E8664A'], fall: ['#1E4D3D', '#1E4D3D'], neutral: ['#0A84FF', '#0A84FF'] },
}

/** Colour-blind overrides (Okabe-Ito vermillion / bluish green): only good/bad/amber change. */
const CB_LIGHT: Partial<Palette> = {
  STATUS: {
    good: { fg: '#006B4E', bg: '#D6F0E7', solid: '#009E73' },
    warn: { fg: '#7A5200', bg: '#FFF0C7', solid: '#E69F00' },
    bad: { fg: '#A64500', bg: '#FBE3D2', solid: '#D55E00' },
    neutral: LIGHT.STATUS.neutral,
  },
  HEAT_RAMP: ['#006B4E', '#3FB58E', '#BFE6D8', '#EDEDF0', '#F7CBAE', '#E3803D', '#A64500'],
  HEAT5: ['#006B4E', '#8FD3BC', '#E3E3E8', '#F5B48A', '#D55E00'],
  BAR_GRADIENT: { rise: ['#D55E00', '#D55E00'], fall: ['#BFE6D8', '#BFE6D8'], neutral: LIGHT.BAR_GRADIENT.neutral },
}
const CB_DARK: Partial<Palette> = {
  STATUS: {
    good: { fg: '#7FD9BE', bg: '#12382D', solid: '#1FB08A' },
    warn: { fg: '#E3C24A', bg: '#3D3410', solid: '#B39A00' },
    bad: { fg: '#FF9A5C', bg: '#4A2510', solid: '#E8712A' },
    neutral: DARK.STATUS.neutral,
  },
  HEAT_RAMP: ['#1FB08A', '#178A6C', '#163D33', '#3A3A3C', '#6B3A1C', '#B8571C', '#E8712A'],
  HEAT5: ['#1FB08A', '#163D33', '#3A3A3C', '#6B3A1C', '#E8712A'],
  BAR_GRADIENT: { rise: ['#E8712A', '#E8712A'], fall: ['#163D33', '#163D33'], neutral: DARK.BAR_GRADIENT.neutral },
}

function cbColour(base: Palette, cb: Partial<Palette>): Record<string, string> {
  return {
    rise: cb.STATUS!.bad.solid, riseDark: cb.STATUS!.bad.fg, fall: cb.STATUS!.good.fg,
    fallFill: cb.BAR_GRADIENT!.fall[1], warn: cb.STATUS!.warn.solid, warnDark: cb.STATUS!.warn.fg,
    compare: base.COLOR.compare,
  }
}

/** Overwrite an object's (or array's) contents in place, keeping the same reference. */
function overwrite(target: object, source: object) {
  if (Array.isArray(target)) target.splice(0, target.length, ...(source as unknown[]))
  else Object.assign(target, JSON.parse(JSON.stringify(source)))
}

/** Switch every chart colour and the html classes used by theme.css. */
export function applyTheme(t: ThemeChoice) {
  const base = t.dark ? DARK : LIGHT
  const cb = t.cb ? (t.dark ? CB_DARK : CB_LIGHT) : null
  overwrite(GREY, base.GREY)
  overwrite(COLOR, { ...base.COLOR, ...(cb ? cbColour(base, cb) : {}) })
  for (const k of Object.keys(STATUS) as (keyof typeof STATUS)[]) overwrite(STATUS[k], (cb?.STATUS ?? base.STATUS)[k])
  overwrite(GROUP_COLOR, base.GROUP_COLOR)
  overwrite(SERIES, base.SERIES)
  overwrite(HEAT_RAMP, cb?.HEAT_RAMP ?? base.HEAT_RAMP)
  overwrite(HEAT5, cb?.HEAT5 ?? base.HEAT5)
  for (const k of Object.keys(BAR_GRADIENT) as (keyof typeof BAR_GRADIENT)[]) {
    overwrite(BAR_GRADIENT[k], (cb?.BAR_GRADIENT ?? base.BAR_GRADIENT)[k])
  }
  // Recharts prop objects built from GREY when chartStyle loaded
  Object.assign(gridProps, { stroke: GREY.grid })
  Object.assign(axisProps, { stroke: GREY.axis, tick: { ...axisProps.tick, fill: GREY.ink }, tickLine: { stroke: GREY.axis }, axisLine: { stroke: GREY.axis } })
  Object.assign(tooltipProps.contentStyle, { background: GREY.tip, color: GREY.ink })
  Object.assign(tooltipProps.itemStyle, { color: GREY.ink })
  Object.assign(tooltipProps.labelStyle, { color: GREY.ink })

  Object.assign(WORD, t.cb ? { bad: 'orange', warn: 'yellow', good: 'teal' } : { bad: 'red', warn: 'amber', good: 'green' })

  const root = document.documentElement
  root.classList.toggle('dark', t.dark)
  root.classList.toggle('cb', t.cb)
  root.style.colorScheme = t.dark ? 'dark' : 'light'
}

/** Saved choice, else the system's dark-mode setting; colour-blind mode is off by default. */
export function loadTheme(): ThemeChoice {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null')
    if (saved && typeof saved.dark === 'boolean' && typeof saved.cb === 'boolean') return saved
  } catch { /* ignore a broken saved value */ }
  return { dark: window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false, cb: false }
}

export function saveTheme(t: ThemeChoice) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(t)) } catch { /* private mode: not saved */ }
}
