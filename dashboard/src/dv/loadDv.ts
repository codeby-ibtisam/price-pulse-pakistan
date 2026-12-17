/**
 * Types and loader for the chart files written by src/dv_data.py
 * into public/data/dv/. Every per-week array follows meta.weeks order;
 * null means "not available" (item not sold, or no data).
 */
import { useEffect, useState } from 'react'

export type Num = number | null

export interface DvItem {
  sl_no: number
  description: string
  short_name: string
  group: string
  unit: string
}

export interface DvMeta {
  weeks: string[]
  items: DvItem[]
  cities: { city: string; province: string }[]
  groups: string[]
  source: string
}

export interface V1 { items: { sl_no: number; national_avg: Num[] }[] }
export interface CityRelative { city: string; province: string; relative: Num[] }
export interface V2 { cities: CityRelative[] }
export interface V3 { cities: string[]; items: { sl_no: number; prices: Num[][]; national_avg: Num[] }[] }
export interface V4 { items: { sl_no: number; mean_abs_weekly_pct: number; max_abs_weekly_pct: number }[] }
export interface V5Note {
  week: string
  change_pct: number
  top_item: number
  top_item_name: string
  top_item_change_pct: number
}
export interface V5 { national: Num[]; cities: Record<string, Num[]>; notes: V5Note[]; n_weeks: number }
export interface V6 { groups: { group: string; n_items: number; index: Num[] }[] }
export interface V7 { rows: CityRelative[]; min: number; max: number }
export interface V8Row {
  sl_no: number
  gap_pct: number
  cheapest_city: string
  cheapest_price: number
  dearest_city: string
  dearest_price: number
  n_cities: number
}
export interface V8 { week: string; items: V8Row[] }

export interface DvData {
  meta: DvMeta
  v1: V1
  v2: V2
  v3: V3
  v4: V4
  v5: V5
  v6: V6
  v7: V7
  v8: V8
}

const FILES = ['meta', 'v1', 'v2', 'v3', 'v4', 'v5', 'v6', 'v7', 'v8'] as const

/** Fetch every chart file once. */
export async function loadDv(base = `${import.meta.env.BASE_URL}data/dv/`): Promise<DvData> {
  const parts = await Promise.all(
    FILES.map(async name => {
      const res = await fetch(`${base}${name}.json`, { cache: 'no-cache' })  // always ask for the latest weekly data
      if (!res.ok) throw new Error(`Could not load ${name}.json (${res.status})`)
      return [name, await res.json()] as const
    }),
  )
  return Object.fromEntries(parts) as unknown as DvData
}

/** React hook: { data, error } for the DV chart files. */
export function useDvData(): { data: DvData | null; error: string | null } {
  const [data, setData] = useState<DvData | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    loadDv().then(setData).catch(e => setError(String(e)))
  }, [])
  return { data, error }
}

/** sl_no -> item lookup. */
export function itemMap(meta: DvMeta): Map<number, DvItem> {
  return new Map(meta.items.map(i => [i.sl_no, i]))
}

/** How often an open dashboard checks for a new PBS release (ms). */
const WATCH_EVERY_MS = 10 * 60 * 1000

/**
 * Watch for a newer PBS release than *loadedLast* (the auto-update task adds one each week).
 * Returns the new release date once the chart files on disk move past the loaded one.
 */
export function useNewRelease(loadedLast: string | null): string | null {
  const [newer, setNewer] = useState<string | null>(null)
  useEffect(() => {
    if (!loadedLast) return
    const check = async () => {
      try {
        const res = await fetch(`${import.meta.env.BASE_URL}data/dv/meta.json`, { cache: 'no-cache' })
        if (!res.ok) return
        const meta = (await res.json()) as DvMeta
        const last = meta.weeks[meta.weeks.length - 1]
        if (last > loadedLast) setNewer(last)
      } catch {
        /* offline: try again next time */
      }
    }
    const onShow = () => { if (!document.hidden) check() }
    const timer = window.setInterval(check, WATCH_EVERY_MS)
    document.addEventListener('visibilitychange', onShow)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onShow)
    }
  }, [loadedLast])
  return newer
}
