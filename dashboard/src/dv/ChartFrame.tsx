import { ReactNode } from 'react'
import { SOURCE_TEXT } from './chartStyle'
import UrduBox from './UrduBox'

const SOURCE_TEXT_UR = 'ماخذ: پی بی ایس ہفتہ وار ایس پی آئی، ہمارا حساب'

interface ChartFrameProps {
  /** Plain-language Urdu sentences shown under the chart ("اس کا مطلب کیا ہے؟"). */
  urdu?: ReactNode[]
  /** Urdu page: title, subtitle, note and source are right-to-left (the plot itself stays left-to-right). */
  rtl?: boolean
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
export default function ChartFrame({ title, subtitle, controls, note, children, height, urdu, rtl = false }: ChartFrameProps) {
  const textDir = rtl ? { dir: 'rtl' as const, lang: 'ur' } : {}
  return (
    <figure className="dv-chart bg-white rounded-xl border border-[#E3E8E5] shadow-sm p-6 m-0 break-inside-avoid">
      <figcaption
        {...textDir}
        className={rtl ? 'urdu border-r-4 border-[#F2A93B] pr-3' : 'border-l-4 border-[#F2A93B] pl-3'}
      >
        <h3 className={`${rtl ? 'text-[20px]' : 'text-[18px] leading-6'} font-semibold text-[#0B3D2E]`}>{title}</h3>
        <p className={`${rtl ? 'text-[15px]' : 'text-[14px] leading-5'} text-[#444444] mt-1`}>{subtitle}</p>
      </figcaption>
      {controls && <div {...textDir} className={`flex flex-wrap items-end gap-4 mt-4 dv-controls ${rtl ? 'urdu' : ''}`}>{controls}</div>}
      <div className="mt-4" style={height ? { height } : undefined}>
        {children}
      </div>
      {urdu && <UrduBox lines={urdu} />}
      {note && <div {...textDir} className={`text-[13px] text-[#444444] mt-3 ${rtl ? 'urdu' : ''}`}>{note}</div>}
      <p {...textDir} className={`text-[12px] text-[#444444] mt-3 border-t border-[#E3E8E5] pt-2 flex items-center gap-1 ${rtl ? 'urdu' : ''}`}>
        <span className="material-symbols-outlined text-[14px] text-[#0B5D44]">database</span>
        {rtl ? SOURCE_TEXT_UR : SOURCE_TEXT}
      </p>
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
      <span className="font-semibold uppercase tracking-wide text-[#0B5D44]">{label}</span>
      <select
        className="border border-[#9DBFAF] rounded-lg bg-[#F7FBF9] text-black text-[14px] px-3 py-2 min-w-[170px]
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
