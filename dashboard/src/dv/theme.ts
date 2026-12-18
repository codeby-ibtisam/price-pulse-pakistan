import {
  BAR_GRADIENT, COLOR, GREY, GROUP_COLOR, HEAT5, HEAT_RAMP, STATUS, WORD, axisProps, gridProps, tooltipProps,
} from './chartStyle'

/**
 * Light / dark mode and a colour-blind-safe palette.
 *
 * Charts read their colours from the objects in chartStyle at render time, so
 * switching a theme overwrites those objects in place and the app re-renders.
 * Colours hard-coded in class names are switched by src/theme.css (html.dark,
 * html.cb).
 *
 * Colour-blind palette: red/green (the most common colour-vision deficiency
 * confuses them) becomes vermillion/blue (Okabe-Ito), checked with the dataviz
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
  HEAT_RAMP: string[]
  HEAT5: string[]
  BAR_GRADIENT: Record<keyof typeof BAR_GRADIENT, [string, string]>
}

/** The light palette as written in chartStyle, captured before any switch. */
const LIGHT: Palette = JSON.parse(JSON.stringify({ GREY, COLOR, STATUS, GROUP_COLOR, HEAT_RAMP, HEAT5, BAR_GRADIENT }))

const DARK: Palette = {
  GREY: {
    ink: '#E6EEEA', main: '#D4DFD9', secondaryText: '#AEBDB6', context: '#4A5A53', grid: '#2A3832', axis: '#4D5E57',
    white: '#16231E', land: '#1C2B25', landStroke: '#3D5048', border: '#2E3D36',
  },
  COLOR: {
    primary: '#4CC38A', primaryFill: '#2FA372', rise: '#E5534B', riseDark: '#FF8A7A', fallFill: '#1F4D33',
    fall: '#5CC98A', warn: '#E0A100', warnDark: '#F2C14E', compare: '#6FA8E8', accent: '#F2A93B',
  },
  STATUS: {
    good: { fg: '#5CC98A', bg: '#143A26', solid: '#34A764' },
    warn: { fg: '#F2C14E', bg: '#3D3110', solid: '#E0A100' },
    bad: { fg: '#FF8A7A', bg: '#45201C', solid: '#E5534B' },
    neutral: { fg: '#B8C2BE', bg: '#26332D', solid: '#7D8A85' },
  },
  GROUP_COLOR: {
    'energy and fuel': '#F08A44', food: '#4CC38A', 'clothing and footwear': '#9B8AE0', 'household items': '#A9D4F5',
  },
  HEAT_RAMP: ['#3FBF74', '#2B8A53', '#1E5537', '#2A3631', '#6B2D27', '#B23A30', '#F0605A'],
  HEAT5: ['#3FBF74', '#24613E', '#36443E', '#7A322B', '#F0605A'],
  BAR_GRADIENT: { rise: ['#7A2A24', '#E5534B'], fall: ['#173828', '#3E8F60'], neutral: ['#1F5C45', '#4CC38A'] },
}

/** Colour-blind overrides: only the good/bad (and amber) colours change. */
const CB_LIGHT: Partial<Palette> = {
  STATUS: {
    good: { fg: '#005B8F', bg: '#DCEBF6', solid: '#0072B2' },
    warn: { fg: '#7A5200', bg: '#FFF0C7', solid: '#E69F00' },
    bad: { fg: '#A64500', bg: '#FBE3D2', solid: '#C24E00' },
    neutral: LIGHT.STATUS.neutral,
  },
  HEAT_RAMP: ['#005B8F', '#4F9BD0', '#BFDCEF', '#F4F4F2', '#F7CBAE', '#E3803D', '#A64500'],
  HEAT5: ['#005B8F', '#8CC0E3', '#D9DFDC', '#F5B48A', '#C24E00'],
  BAR_GRADIENT: { rise: ['#F5B48A', '#C24E00'], fall: ['#DCEBF6', '#8CC0E3'], neutral: LIGHT.BAR_GRADIENT.neutral },
}
const CB_DARK: Partial<Palette> = {
  STATUS: {
    good: { fg: '#6CB6E8', bg: '#12324A', solid: '#3C8AD0' },
    warn: { fg: '#E3C24A', bg: '#3D3410', solid: '#B39A00' },
    bad: { fg: '#FF9A5C', bg: '#4A2510', solid: '#CC4F14' },
    neutral: DARK.STATUS.neutral,
  },
  HEAT_RAMP: ['#56A8E0', '#2F77AE', '#1C4566', '#2A3631', '#6B3A1C', '#B8571C', '#F08A3C'],
  HEAT5: ['#56A8E0', '#1F4F73', '#36443E', '#7A3E14', '#F08A3C'],
  BAR_GRADIENT: { rise: ['#6B3A1C', '#CC4F14'], fall: ['#12324A', '#2F77AE'], neutral: DARK.BAR_GRADIENT.neutral },
}

function cbColour(base: Palette, cb: Partial<Palette>): Record<string, string> {
  return {
    rise: cb.STATUS!.bad.solid, riseDark: cb.STATUS!.bad.fg, fall: cb.STATUS!.good.fg,
    fallFill: cb.BAR_GRADIENT!.fall[1], warn: cb.STATUS!.warn.solid, warnDark: cb.STATUS!.warn.fg,
    // the "compare" series is blue; in colour-blind mode blue means "cheaper", so use purple
    compare: base === DARK ? '#B79BE8' : '#6A4BB5',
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
  overwrite(HEAT_RAMP, cb?.HEAT_RAMP ?? base.HEAT_RAMP)
  overwrite(HEAT5, cb?.HEAT5 ?? base.HEAT5)
  for (const k of Object.keys(BAR_GRADIENT) as (keyof typeof BAR_GRADIENT)[]) {
    overwrite(BAR_GRADIENT[k], (cb?.BAR_GRADIENT ?? base.BAR_GRADIENT)[k])
  }
  // Recharts prop objects built from GREY when chartStyle loaded
  Object.assign(gridProps, { stroke: GREY.grid })
  Object.assign(axisProps, { stroke: GREY.axis, tick: { ...axisProps.tick, fill: GREY.ink }, tickLine: { stroke: GREY.axis }, axisLine: { stroke: GREY.axis } })
  Object.assign(tooltipProps.contentStyle, { background: GREY.white, border: `1px solid ${GREY.border}`, color: GREY.ink })
  Object.assign(tooltipProps.itemStyle, { color: GREY.ink })
  Object.assign(tooltipProps.labelStyle, { color: GREY.ink })

  Object.assign(WORD, t.cb ? { bad: 'orange', warn: 'yellow', good: 'blue' } : { bad: 'red', warn: 'amber', good: 'green' })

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
