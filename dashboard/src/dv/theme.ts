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
    ink: '#EEF5EF', main: '#DCE7DF', secondaryText: '#A4B8AA', context: '#3E5545', grid: '#22382A', axis: '#3E5545',
    white: '#13241A', land: '#1B3124', landStroke: '#3E5545', border: '#26402F', tip: '#1B3124',
  },
  COLOR: {
    primary: '#C9EC5A', primaryFill: '#C9EC5A', base: '#4C7A5C', rise: '#EE7350', riseDark: '#F69A7E', fallFill: '#1D4A30',
    fall: '#8EDDA9', warn: '#C28E14', warnDark: '#FFD479', compare: '#4FAE74', accent: '#C9EC5A',
  },
  STATUS: {
    good: { fg: '#8EDDA9', bg: '#173A26', solid: '#3FAE6C' },
    warn: { fg: '#FFD479', bg: '#3D3418', solid: '#C28E14' },
    bad: { fg: '#F69A7E', bg: '#46241A', solid: '#EE7350' },
    neutral: { fg: '#A4B8AA', bg: '#1B3124', solid: '#66796C' },
  },
  GROUP_COLOR: {
    'energy and fuel': '#4FAE74', 'clothing and footwear': '#C28E14', 'household items': '#C65CA3', food: '#3C9BD6',
  },
  SERIES: ['#4FAE74', '#C28E14', '#3C9BD6', '#EE7350', '#A184E3', '#7FA62A'],
  HEAT_RAMP: ['#3FAE6C', '#2C7F4E', '#1D4A30', '#26402F', '#5A2A1E', '#B4502F', '#EE7350'],
  HEAT5: ['#3FAE6C', '#1D4A30', '#26402F', '#5A2A1E', '#EE7350'],
  BAR_GRADIENT: { rise: ['#EE7350', '#EE7350'], fall: ['#1D4A30', '#1D4A30'], neutral: ['#C9EC5A', '#C9EC5A'] },
}

/** Colour-blind overrides (Okabe-Ito vermillion / bluish green): only good/bad/amber change. */
const CB_LIGHT: Partial<Palette> = {
  STATUS: {
    good: { fg: '#006B4E', bg: '#D6F0E7', solid: '#009E73' },
    warn: { fg: '#7A5200', bg: '#FFF0C7', solid: '#E69F00' },
    bad: { fg: '#A64500', bg: '#FBE3D2', solid: '#D55E00' },
    neutral: LIGHT.STATUS.neutral,
  },
  HEAT_RAMP: ['#006B4E', '#3FB58E', '#BFE6D8', '#EEF2EF', '#F7CBAE', '#E3803D', '#A64500'],
  HEAT5: ['#006B4E', '#8FD3BC', '#E3E9E4', '#F5B48A', '#D55E00'],
  BAR_GRADIENT: { rise: ['#D55E00', '#D55E00'], fall: ['#BFE6D8', '#BFE6D8'], neutral: LIGHT.BAR_GRADIENT.neutral },
}
const CB_DARK: Partial<Palette> = {
  STATUS: {
    good: { fg: '#7FD9BE', bg: '#12382D', solid: '#1FB08A' },
    warn: { fg: '#E3C24A', bg: '#3D3410', solid: '#B39A00' },
    bad: { fg: '#FF9A5C', bg: '#4A2510', solid: '#E8712A' },
    neutral: DARK.STATUS.neutral,
  },
  HEAT_RAMP: ['#1FB08A', '#178A6C', '#163D33', '#26402F', '#6B3A1C', '#B8571C', '#E8712A'],
  HEAT5: ['#1FB08A', '#163D33', '#26402F', '#6B3A1C', '#E8712A'],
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
