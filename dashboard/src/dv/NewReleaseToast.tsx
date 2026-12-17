import { useEffect, useState } from 'react'
import { fmtDate } from './chartStyle'

/** Seconds the reader sees the notice before the page loads the new week by itself. */
const RELOAD_AFTER_S = 8

/**
 * Notice shown when the auto-update task has added a newer PBS release.
 * Counts down only while the tab is visible, then reloads the dashboard.
 */
export function NewReleaseToast({ date }: { date: string }) {
  const [left, setLeft] = useState(RELOAD_AFTER_S)

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (!document.hidden) setLeft(s => s - 1)
    }, 1000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    if (left <= 0) window.location.reload()
  }, [left])

  return (
    <div
      role="status"
      className="fixed bottom-5 right-5 z-50 max-w-[340px] rounded-xl bg-[#0B3D2E] text-white shadow-2xl border border-white/10 p-4 side-card"
    >
      <div className="flex items-start gap-3">
        <span className="material-symbols-outlined text-[#F2C46B]" aria-hidden>update</span>
        <div className="flex-1">
          <p className="text-[14px] font-bold">New PBS release added: {fmtDate(date)}</p>
          <p className="text-[12px] text-[#B9D8CB] mt-0.5">
            Loading the new week in {Math.max(left, 0)} s…
          </p>
        </div>
        <button
          onClick={() => window.location.reload()}
          className="text-[12px] font-semibold rounded-md px-2.5 py-1 bg-[#F2C46B] text-[#0B3D2E] hover:brightness-105"
        >
          Load now
        </button>
      </div>
    </div>
  )
}
