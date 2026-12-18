import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { fmtDate } from './chartStyle'
import { GAP_DAYS } from './fillGaps'
import { DvData } from './loadDv'

const DAY_MS = 86_400_000
const PBS_URL = 'https://www.pbs.gov.pk/price-statistics/'

/** Weekly releases PBS did not publish between the first and the last one. */
function countMissingWeeks(weeks: string[]): number {
  let missing = 0
  for (let i = 1; i < weeks.length; i++) {
    const days = (Date.parse(weeks[i]) - Date.parse(weeks[i - 1])) / DAY_MS
    if (days > GAP_DAYS) missing += Math.round(days / 7) - 1
  }
  return missing
}

function Column({ icon, title, children }: { icon: string; title: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <h3 className="flex items-center gap-2 text-[14px] font-semibold text-on-surface mb-2">
        <span className="material-symbols-outlined text-[18px] text-accent">{icon}</span>
        {title}
      </h3>
      <ul className="flex flex-col gap-1.5 text-[13px] leading-5 text-on-surface-variant">{children}</ul>
    </div>
  )
}

/**
 * One quiet line under every page with an "About the data" link; the link
 * opens a short window: what the data is, how the numbers are worked out,
 * its limits and the source.
 */
export default function DataFooter({ dv }: { dv: DvData | null }) {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])
  return (
    <>
      <footer className="mt-8 pt-4 border-t border-outline-variant text-center text-[13px] text-on-surface-variant">
        Source: Pakistan Bureau of Statistics, weekly SPI · Price Pulse Pakistan, Air University ·{' '}
        <button type="button" onClick={() => setOpen(true)} disabled={!dv}
          className="about-link font-semibold underline underline-offset-2 hover:opacity-80">
          About the data
        </button>
      </footer>
      {open && dv && createPortal(<AboutDialog dv={dv} onClose={() => setOpen(false)} />, document.body)}
    </>
  )
}

function AboutDialog({ dv, onClose }: { dv: DvData; onClose: () => void }) {
  const { meta } = dv
  const first = fmtDate(meta.weeks[0])
  const lastWeek = fmtDate(meta.weeks[meta.weeks.length - 1])
  const nMissing = countMissingWeeks(meta.weeks)
  const nPrices = meta.items.length * meta.weeks.length * meta.cities.length
  const nNotSold = dv.v3.items.reduce(
    (sum, it) => sum + it.prices.reduce((s, wk) => s + wk.filter(p => p === null).length, 0),
    0,
  )
  // Focus moves into the window on open and back to the link on close (style guide 7)
  const boxRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null
    boxRef.current?.querySelector<HTMLElement>('button')?.focus()
    return () => prev?.focus()
  }, [])
  return (
    <div className="scrim p-4" onClick={onClose}>
      <div ref={boxRef} role="dialog" aria-modal="true" aria-labelledby="about-title"
        className="dialog w-full max-w-3xl max-h-[85vh] overflow-y-auto !p-6" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-5">
          <h2 id="about-title" className="text-[18px] font-semibold text-on-surface">About the data</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="w-8 h-8 rounded-full bg-surface-2 hover:bg-surface-3 flex items-center justify-center text-ink">
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <Column icon="database" title="The data">
            <li>Weekly SPI price tables from the Pakistan Bureau of Statistics (PBS).</li>
            <li>{meta.weeks.length} releases, {first} – {lastWeek}.</li>
            <li>{meta.items.length} essential items in {meta.cities.length} cities.</li>
          </Column>
          <Column icon="calculate" title="How we calculate">
            <li><b className="text-on-surface">% change</b> = (new − old) ÷ old × 100.</li>
            <li><b className="text-on-surface">City level</b> = city price ÷ national average.</li>
            <li><b className="text-on-surface">Overall</b> = every item counts equally (our summary, not the official SPI).</li>
          </Column>
          <Column icon="report" title="Limits">
            <li>{nMissing} weeks not published by PBS: estimated, shown hollow, dashed or striped.</li>
            <li>Zero price = not sold ({nNotSold} of {nPrices.toLocaleString('en-US')}): shown as “not available”.</li>
            <li>Units differ, so items are compared by %, never raw rupees. Cities only, no rural prices.</li>
          </Column>
          <Column icon="groups" title="Source and team">
            <li>
              <a className="about-link underline" href={PBS_URL} target="_blank" rel="noreferrer">pbs.gov.pk/price-statistics</a>
            </li>
            <li>Ali Asghar, Ibtisam Imtiaz, Manaal Jawwad, Air University, Islamabad</li>
            <li>Updates by itself after every PBS release.</li>
          </Column>
        </div>
      </div>
    </div>
  )
}
