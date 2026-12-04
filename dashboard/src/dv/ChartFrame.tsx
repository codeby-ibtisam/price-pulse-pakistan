import { ReactNode } from 'react'
import { SOURCE_TEXT } from './chartStyle'

interface ChartFrameProps {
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
 * Wrapper used by every DV chart: finding title, subtitle, optional controls,
 * the chart, an optional note and the source line (design guide section 4).
 */
export default function ChartFrame({ title, subtitle, controls, note, children, height }: ChartFrameProps) {
  return (
    <figure className="dv-chart bg-white border border-black p-5 m-0 break-inside-avoid">
      <figcaption>
        <h3 className="text-[18px] leading-6 font-semibold text-black">{title}</h3>
        <p className="text-[14px] leading-5 text-[#444444] mt-1">{subtitle}</p>
      </figcaption>
      {controls && <div className="flex flex-wrap items-end gap-4 mt-4 dv-controls">{controls}</div>}
      <div className="mt-4" style={height ? { height } : undefined}>
        {children}
      </div>
      {note && <div className="text-[13px] text-[#444444] mt-3">{note}</div>}
      <p className="text-[12px] text-[#444444] mt-3 border-t border-[#DDDDDD] pt-2">{SOURCE_TEXT}</p>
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
    <label className="flex flex-col gap-1 text-[12px] text-[#444444]">
      <span className="font-semibold uppercase tracking-wide">{label}</span>
      <select
        className="border border-black bg-white text-black text-[14px] px-2 py-1.5 min-w-[160px]"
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
