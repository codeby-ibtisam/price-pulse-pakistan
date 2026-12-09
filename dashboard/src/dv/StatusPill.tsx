import { ReactNode } from 'react'
import { STATUS, StatusKey } from './chartStyle'

/** Icon per status so the meaning survives greyscale print and colour blindness. */
const ICON: Record<StatusKey, string> = {
  good: 'check_circle',
  warn: 'error',
  bad: 'warning',
  neutral: 'remove',
}

/** Map the words used in the model files to a status colour. */
export function statusOf(word: string | undefined): StatusKey {
  switch ((word ?? '').toLowerCase()) {
    case 'good': case 'low': case 'none': case 'no overfit': case 'low overfit':
      return 'good'
    case 'moderate': case 'mild': case 'mild overfit':
      return 'warn'
    case 'poor': case 'high': case 'high overfit':
      return 'bad'
    default:
      return 'neutral'
  }
}

/** Small coloured label: green = good, amber = watch, red = warning. */
export default function StatusPill({ status, children }: { status: StatusKey; children: ReactNode }) {
  const s = STATUS[status]
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[12px] font-semibold whitespace-nowrap"
      style={{ background: s.bg, color: s.fg }}
    >
      <span className="material-symbols-outlined icon-fill text-[14px]">{ICON[status]}</span>
      {children}
    </span>
  )
}
