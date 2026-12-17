import { toMs } from './chartStyle'

/**
 * Preprocessing for every time chart: fill the weeks PBS did not publish.
 *
 * Releases are normally 6-8 days apart, so a gap of more than GAP_DAYS means
 * one or more weeks are missing (PBS published none on 4 Dec 2025, 28 May 2026
 * and 25 Jun 2026). For a gap of g days we insert round(g / 7) - 1 evenly
 * spaced "estimated" weeks and give each one the straight-line value between
 * the release before and the release after (time-weighted linear
 * interpolation). Charts draw these weeks as hollow dots on a dashed line
 * (or hatched cells), so an estimate is never mistaken for PBS data.
 *
 * A value that is not available on either side (e.g. an item not sold in a
 * city) stays not available: we never invent a price from nothing.
 */
export const GAP_DAYS = 10
const DAY_MS = 86_400_000
const WEEK_DAYS = 7

export interface GapPlan {
  /** Real releases plus the estimated weeks, in date order (ISO dates). */
  weeks: string[]
  /** true where the week is an estimate, not a PBS release. */
  estimated: boolean[]
  /** For each output week: index of the release before it and how far (0-1) towards the next one. */
  src: { i: number; t: number }[]
}

/** Work out where the missing weeks go. */
export function planGaps(weeks: string[]): GapPlan {
  const out: string[] = []
  const estimated: boolean[] = []
  const src: { i: number; t: number }[] = []
  weeks.forEach((w, i) => {
    out.push(w)
    estimated.push(false)
    src.push({ i, t: 0 })
    if (i === weeks.length - 1) return
    const a = toMs(w)
    const b = toMs(weeks[i + 1])
    const days = (b - a) / DAY_MS
    if (days <= GAP_DAYS) return
    const k = Math.max(1, Math.round(days / WEEK_DAYS) - 1)
    for (let j = 1; j <= k; j++) {
      const t = j / (k + 1)
      out.push(new Date(a + (b - a) * t).toISOString().slice(0, 10))
      estimated.push(true)
      src.push({ i, t })
    }
  })
  return { weeks: out, estimated, src }
}

/** Apply a plan to one series: real values pass through, missing weeks are interpolated. */
export function fillValues(values: (number | null)[], plan: GapPlan): (number | null)[] {
  return plan.src.map(({ i, t }, k) => {
    if (!plan.estimated[k]) return values[i]
    const a = values[i]
    const b = values[i + 1]
    return a === null || a === undefined || b === null || b === undefined ? null : a + (b - a) * t
  })
}

export const ESTIMATED_TEXT = 'estimated: PBS published no data this week'
