import { ReactNode } from 'react'

interface PlainBoxProps {
  /** One short plain-language sentence per line. */
  lines: ReactNode[]
  /** Heading; defaults to "What does this mean?". */
  title?: string
}

/**
 * Plain-language explanation shown under a chart, so a reader with no data
 * background can say what the chart shows.
 */
export default function PlainBox({ lines, title = 'What does this mean?' }: PlainBoxProps) {
  const shown = lines.filter(Boolean)
  if (!shown.length) return null
  return (
    <aside className="mt-4 rounded-lg bg-[#FFF8EA] border border-[#F5D9A3] border-l-4 border-l-[#F2A93B] px-5 py-3">
      <p className="flex items-center gap-2 text-[16px] font-bold text-[#0B3D2E]">
        <span className="material-symbols-outlined text-[20px] text-[#E8772E]">lightbulb</span>
        {title}
      </p>
      <ul className="mt-1 list-disc pl-5 flex flex-col gap-1 text-[15px] leading-6 text-[#1E2B26]">
        {shown.map((l, i) => (
          <li key={i}>{l}</li>
        ))}
      </ul>
    </aside>
  )
}
