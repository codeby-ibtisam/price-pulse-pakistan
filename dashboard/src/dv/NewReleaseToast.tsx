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
      className="fixed bottom-[84px] md:bottom-5 right-5 z-50 max-w-[340px] rounded-[22px] bg-accent text-on-accent p-4 page-enter"
    >
      <div className="flex items-start gap-3">
        <span className="material-symbols-outlined text-white" aria-hidden>update</span>
        <div className="flex-1">
          <p className="text-[14px] font-bold">New PBS release added: {fmtDate(date)}</p>
          <p className="text-[12px] text-white/75 mt-0.5">
            Loading the new week in {Math.max(left, 0)} s…
          </p>
        </div>
        <button
          onClick={() => window.location.reload()}
          className="text-[13px] font-semibold rounded-full px-3 h-8 bg-white text-accent hover:opacity-90"
        >
          Load now
        </button>
      </div>
    </div>
  )
}
