import { ReactNode } from 'react'
import { SOURCE_TEXT } from './chartStyle'
import PlainBox from './PlainBox'

interface ChartFrameProps {
  /** Plain-language sentences shown under the chart ("What does this mean?"). */
  plain?: ReactNode[]
  /** The finding, written as a sentence. */
  title: string
  /** What is measured, the unit and the date range. */
  subtitle: string
  /** Optional filter controls shown above the chart. */
  controls?: ReactNode
  /** Optional note under the chart, above the source line. */
  note?: ReactNode
  children: ReactNode
  /** Plot height in px (the chart is placed in a box of this height). */
  height?: number
}

/**
 * Card used by every DV chart: finding title and a short subtitle, controls on
 * the right, the chart, and a footer with the "Tips" button (plain-language
 * help plus any note) and the source line.
 */
export default function ChartFrame({ title, subtitle, controls, note, children, height, plain }: ChartFrameProps) {
  const tips = [...(plain ?? []), ...(note ? [note] : [])]
  return (
    <figure className="dv-chart chart-card bg-white rounded-2xl p-5 m-0 break-inside-avoid min-w-0">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <figcaption className="flex-1 min-w-[260px]">
          <h3 className="text-[16px] leading-6 font-semibold text-[#10241C]">{title}</h3>
          <p className="text-[13px] leading-5 text-[#6B7A73] mt-0.5">{subtitle}</p>
        </figcaption>
        {controls && <div className="flex flex-wrap items-end gap-3 max-w-full min-w-0 dv-controls">{controls}</div>}
      </div>
      <div className="mt-4" style={height ? { height } : undefined}>
        {children}
      </div>
      <div className="mt-3 flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="flex-1 min-w-[200px]">{tips.length > 0 && <PlainBox lines={tips} />}</div>
        <p className="text-[11px] text-[#8A9A93] flex items-center gap-1 pt-1.5">
          <span className="material-symbols-outlined text-[13px]">database</span>
          {SOURCE_TEXT}
        </p>
      </div>
    </figure>
  )
}

interface SelectProps<T extends string | number> {
  label: string
  value: T
  options: { value: T; label: string }[]
  onChange: (v: T) => void
}

/** Black-and-white labelled <select> for chart filters. */
export function DvSelect<T extends string | number>({ label, value, options, onChange }: SelectProps<T>) {
  return (
    <label className="flex flex-col gap-1 text-[11px] text-[#6B7A73] min-w-0 max-w-full">
      <span className="font-semibold uppercase tracking-wide">{label}</span>
      <select
        className="border border-[#DCE5E0] rounded-full bg-[#F3F6F4] text-[#10241C] text-[13px] font-medium px-3.5 py-1.5 min-w-[150px] max-w-full
          hover:border-[#0B5D44] focus:outline-none focus:ring-2 focus:ring-[#F2A93B]"
        value={value}
        onChange={e => {
          const raw = e.target.value
          const match = options.find(o => String(o.value) === raw)
          if (match) onChange(match.value)
        }}
      >
        {options.map(o => (
          <option key={String(o.value)} value={String(o.value)}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  )
}
