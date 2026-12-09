/**
 * Helpers for the plain-language "What does this mean?" boxes and the
 * "My Monthly Bill" page: turn index numbers into rupee sentences anyone can read.
 */

/** Rupees an equal-spend basket costs: index 115 -> Rs 1,150 out of Rs 1,000. */
export const BASKET_RS = 1000
export const INDEX_BASE = 100

/** Index value (base 100) -> what a Rs 1,000 equal-spend basket now costs. */
export function indexToRs(index: number): number {
  return (index / INDEX_BASE) * BASKET_RS
}

/** 1150.4 -> "Rs 1,150". */
export function fmtRs(v: number | null | undefined, digits = 0): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return 'not available'
  return `Rs ${v.toLocaleString('en-PK', { minimumFractionDigits: digits, maximumFractionDigits: digits })}`
}

/** 12.34 -> "12.3%" with no sign (the sentence says rise / fall). */
export function absPct(v: number, digits = 1): string {
  return `${Math.abs(v).toFixed(digits)}%`
}

/** Lower-case the first letter unless the first word is an acronym (LPG, IRRI). */
export function lowerFirst(s: string): string {
  return /^[A-Z]{2}/.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1)
}
