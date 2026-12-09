import { ReactNode, useId, useState } from 'react'

interface PlainBoxProps {
  /** One short plain-language sentence per line. */
  lines: ReactNode[]
  /** Heading; defaults to "What does this mean?". */
  title?: string
}

/**
 * Plain-language explanation of a chart, hidden behind a "Tips" button so the
 * page stays clean; the reader opens it when they want help reading the chart.
 */
export default function PlainBox({ lines, title = 'What does this mean?' }: PlainBoxProps) {
  const [open, setOpen] = useState(false)
  const panelId = useId()
  const shown = lines.filter(Boolean)
  if (!shown.length) return null
  return (
    <div className="mt-4">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        aria-expanded={open}
        aria-controls={panelId}
        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[13px] font-semibold transition-colors
          ${open
            ? 'bg-[#F2A93B] border-[#F2A93B] text-[#0B3D2E]'
            : 'bg-[#FFF8EA] border-[#F5D9A3] text-[#0B3D2E] hover:border-[#F2A93B]'}`}
      >
        <span className={`material-symbols-outlined text-[18px] ${open ? 'icon-fill' : 'text-[#E8772E]'}`}>lightbulb</span>
        {open ? 'Hide tips' : 'Tips'}
        <span className="material-symbols-outlined text-[18px]">{open ? 'expand_less' : 'expand_more'}</span>
      </button>
      {open && (
        <aside
          id={panelId}
          className="tips-enter mt-2 rounded-lg bg-[#FFF8EA] border border-[#F5D9A3] border-l-4 border-l-[#F2A93B] px-5 py-3"
        >
          <p className="text-[16px] font-bold text-[#0B3D2E]">{title}</p>
          <ul className="mt-1 list-disc pl-5 flex flex-col gap-1 text-[15px] leading-6 text-[#1E2B26]">
            {shown.map((l, i) => (
              <li key={i}>{l}</li>
            ))}
          </ul>
        </aside>
      )}
    </div>
  )
}
