import { ReactNode } from 'react'

interface UrduBoxProps {
  /** One short plain-language sentence per line. */
  lines: ReactNode[]
  /** Heading; defaults to "اس کا مطلب کیا ہے؟". */
  title?: string
}

/**
 * Plain-language Urdu explanation shown under a chart, so a reader with no
 * data background can say what the chart shows. Right-to-left, Urdu font.
 */
export default function UrduBox({ lines, title = 'اس کا مطلب کیا ہے؟' }: UrduBoxProps) {
  const shown = lines.filter(Boolean)
  if (!shown.length) return null
  return (
    <aside dir="rtl" lang="ur" className="urdu mt-4 rounded-lg bg-[#FFF8EA] border border-[#F5D9A3] border-r-4 border-r-[#F2A93B] px-5 py-3">
      <p className="flex items-center gap-2 text-[17px] font-bold text-[#0B3D2E]">
        <span className="material-symbols-outlined text-[20px] text-[#E8772E]">lightbulb</span>
        {title}
      </p>
      <ul className="mt-1 list-disc pr-5 flex flex-col gap-1 text-[16px] text-[#1E2B26]">
        {shown.map((l, i) => (
          <li key={i}>{l}</li>
        ))}
      </ul>
    </aside>
  )
}
