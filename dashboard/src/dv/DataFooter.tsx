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
        <span className="material-symbols-outlined text-[18px] text-primary">{icon}</span>
        {title}
      </h3>
      <ul className="flex flex-col gap-1.5 text-[13px] leading-5 text-on-surface-variant">{children}</ul>
    </div>
  )
}

/**
 * "About the data", short, under every page: what the data is, how the
 * numbers are worked out, its limits and the source.
 */
export default function DataFooter({ dv }: { dv: DvData | null }) {
  const year = new Date().getFullYear()
  if (!dv) {
    return (
      <footer className="glass-card mt-8 px-6 py-4 text-[13px] text-on-surface-variant">
        Data: Pakistan Bureau of Statistics, weekly SPI · Price Pulse Pakistan, {year}
      </footer>
    )
  }
  const { meta } = dv
  const first = fmtDate(meta.weeks[0])
  const lastWeek = fmtDate(meta.weeks[meta.weeks.length - 1])
  const nMissing = countMissingWeeks(meta.weeks)
  const nPrices = meta.items.length * meta.weeks.length * meta.cities.length
  const nNotSold = dv.v3.items.reduce(
    (sum, it) => sum + it.prices.reduce((s, wk) => s + wk.filter(p => p === null).length, 0),
    0,
  )
  return (
    <footer className="glass-card mt-8 p-6" aria-label="About the data">
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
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
            <a className="underline text-primary" href={PBS_URL} target="_blank" rel="noreferrer">pbs.gov.pk/price-statistics</a>
          </li>
          <li>Ali Asghar, Ibtisam Imtiaz, Manaal Jawwad</li>
          <li>Air University, Islamabad</li>
        </Column>
      </div>
      <div className="mt-5 pt-4 border-t border-outline-variant flex flex-wrap justify-between gap-2 text-[12px] text-on-surface-variant">
        <span>Price Pulse Pakistan · {year}</span>
        <span>Updates by itself after every PBS release</span>
      </div>
    </footer>
  )
}
