import { fmtDate } from '../dv/chartStyle'
import { DvData } from '../dv/loadDv'

const LIMITS: [string, string][] = [
  [
    'Our file has gaps: 16 releases spread over 30 weeks, because some weekly releases were not available to us.',
    'Every time chart uses a real date axis, so gaps show as gaps (dotted grey or blank columns).',
  ],
  [
    'Sixteen releases is a short period.',
    'We describe only what happened in these seven months and make no claims about seasons or long-term trends.',
  ],
  [
    'A price of zero means the item was not sold in that city that week (48 of 13,872 city prices).',
    'These are shown as "not available", never as zero, and are left out of averages.',
  ],
  [
    'Items are priced in different units: a 20 kg bag, 1 kg, one litre, one packet.',
    'Items are compared only through % change or a price relative to the national average, never in raw rupees.',
  ],
  ['SPI covers 17 cities only, not villages or small towns.', 'No chart claims to show rural prices.'],
  [
    'Electricity and gas are listed as charges for the lowest-income group (Q1), not a typical bill.',
    'They are labelled in plain words, e.g. "Electricity (low-use households)".',
  ],
  ['The files describe the past.', 'We show patterns over past weeks only; nothing here is a forecast.'],
]

/** About the data: what SPI is, coverage, method notes, limits and sources. */
export default function AboutDataPanel({ dv }: { dv: DvData }) {
  const { meta } = dv
  const groupCounts = meta.groups.map(g => [g, meta.items.filter(i => i.group === g).length] as const)

  return (
    <div className="flex flex-col gap-8 max-w-[960px] text-black">
      <section className="bg-white rounded-xl border border-[#E3E8E5] border-l-[5px] border-l-[#0B5D44] shadow-sm p-6 flex flex-col gap-3">
        <h3 className="text-[18px] font-semibold text-[#0B5D44]">What is the SPI?</h3>
        <p className="text-[15px] leading-6">
          The Sensitive Price Indicator (SPI) is published every week by the Pakistan Bureau of Statistics (PBS). It
          tracks the prices of {meta.items.length} essential items, such as flour, milk, fuel and soap, in{' '}
          {meta.cities.length} cities. Each weekly release has an annexure with the average price of every item in every
          city.
        </p>
      </section>

      <section className="bg-white rounded-xl border border-[#E3E8E5] border-l-[5px] border-l-[#0B5D44] shadow-sm p-6 flex flex-col gap-3">
        <h3 className="text-[18px] font-semibold text-[#0B5D44]">What this dashboard uses</h3>
        <ul className="list-disc pl-5 text-[15px] leading-6 flex flex-col gap-1">
          <li>
            {meta.weeks.length} PBS releases from {fmtDate(meta.weeks[0])} to {fmtDate(meta.weeks[meta.weeks.length - 1])};
            14 weekly releases in this period were not available to us.
          </li>
          <li>
            {meta.items.length} items in four groups:{' '}
            {groupCounts.map(([g, n], i) => (
              <span key={g}>
                {g} ({n}){i < groupCounts.length - 1 ? ', ' : ''}
              </span>
            ))}
            .
          </li>
          <li>
            {meta.cities.length} cities: {meta.cities.map(c => c.city).join(', ')}.
          </li>
          <li>13,872 city prices in total; 48 of them are zero, meaning the item was not sold there that week.</li>
        </ul>
      </section>

      <section className="bg-white rounded-xl border border-[#E3E8E5] border-l-[5px] border-l-[#0B5D44] shadow-sm p-6 flex flex-col gap-3">
        <h3 className="text-[18px] font-semibold text-[#0B5D44]">How the numbers are calculated</h3>
        <ul className="list-disc pl-5 text-[15px] leading-6 flex flex-col gap-1">
          <li>
            <b>% change</b> of an item = (later price − earlier price) ÷ earlier price × 100, using the PBS national
            average price.
          </li>
          <li>
            <b>City price level</b> = each item's city price ÷ its national average × 100, averaged over the items sold
            in that city. 100 means "same as the national average".
          </li>
          <li>
            <b>Price level over time</b> = the average of each item's price ÷ its {fmtDate(meta.weeks[0])} price × 100.
            Every item counts equally, so expensive items such as an LPG cylinder do not dominate. This is our own
            summary, not the official PBS SPI index, which weights items by household spending.
          </li>
          <li>
            <b>Weekly volatility</b> uses the week-on-week % change that PBS reports in each release.
          </li>
        </ul>
      </section>

      <section className="bg-white rounded-xl border border-[#E3E8E5] border-l-[5px] border-l-[#0B5D44] shadow-sm p-6 flex flex-col gap-3">
        <h3 className="text-[18px] font-semibold text-[#0B5D44]">Limits of the data, and how we handle them</h3>
        <table className="w-full text-[14px] leading-5 border-collapse">
          <thead>
            <tr className="border-b-2 border-[#0B5D44] text-left bg-[#EEF6F2]">
              <th className="py-2 pr-4 w-1/2">Limit</th>
              <th className="py-2">What we do</th>
            </tr>
          </thead>
          <tbody>
            {LIMITS.map(([limit, response]) => (
              <tr key={limit} className="border-b border-[#DDDDDD] align-top">
                <td className="py-2 pr-4">{limit}</td>
                <td className="py-2">{response}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="bg-white rounded-xl border border-[#E3E8E5] border-l-[5px] border-l-[#0B5D44] shadow-sm p-6 flex flex-col gap-3">
        <h3 className="text-[18px] font-semibold text-[#0B5D44]">Sources and team</h3>
        <ul className="list-disc pl-5 text-[15px] leading-6 flex flex-col gap-1">
          <li>
            Pakistan Bureau of Statistics, weekly SPI annexures:{' '}
            <a className="underline" href="https://www.pbs.gov.pk/price-statistics/" target="_blank" rel="noreferrer">
              pbs.gov.pk/price-statistics
            </a>
          </li>
          <li>Charts follow black-and-white design rules so they can be printed and read by colour-blind readers.</li>
          <li>
            Ali Asghar (242861), Ibtisam Imtiaz (242868), Manaal Jawwad (242849), Air University, Islamabad.
          </li>
        </ul>
      </section>
    </div>
  )
}
