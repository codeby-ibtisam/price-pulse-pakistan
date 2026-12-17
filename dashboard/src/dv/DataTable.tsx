/** The numbers behind a chart, shown when the reader presses "Show as table". */
export interface TableData {
  columns: string[]
  rows: (string | number)[][]
  /** Columns (by index) that hold numbers: right-aligned. Defaults to every column but the first. */
  numeric?: number[]
}

const MAX_HEIGHT = 420

/** Scrollable table with a sticky header; the first column stays visible while scrolling sideways. */
export default function DataTable({ table }: { table: TableData }) {
  const isNum = (i: number) => (table.numeric ? table.numeric.includes(i) : i > 0)
  return (
    <div className="relative overflow-auto rounded-xl border border-[#E3EAE6] table-enter" style={{ maxHeight: MAX_HEIGHT }}>
      <table className="w-full text-[13px] border-collapse">
        <thead className="sticky top-0 z-10 bg-[#F3F7F4]">
          <tr>
            {table.columns.map((c, i) => (
              <th key={c} scope="col"
                className={`px-3 py-2 font-semibold text-[#10241C] whitespace-nowrap border-b border-[#E3EAE6] ${isNum(i) ? 'text-right' : 'text-left'} ${i === 0 ? 'sticky left-0 bg-[#F3F7F4]' : ''}`}>
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((r, ri) => (
            <tr key={ri} className="odd:bg-white even:bg-[#FAFCFB] hover:bg-[#EEF5F1]">
              {r.map((v, i) =>
                i === 0 ? (
                  <th key={i} scope="row" className="sticky left-0 bg-inherit px-3 py-1.5 text-left font-medium text-[#10241C] whitespace-nowrap">{v}</th>
                ) : (
                  <td key={i} className={`px-3 py-1.5 text-[#33413B] whitespace-nowrap tabular-nums ${isNum(i) ? 'text-right' : 'text-left'}`}>{v}</td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** Outlined pill button that switches a chart and its table. */
export function TableButton({ on, onClick }: { on: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on}
      className="inline-flex items-center gap-1.5 rounded-full border border-[#C9D6CF] bg-white px-4 py-1.5 text-[13px] font-semibold text-[#0B5D44] hover:bg-[#0B3D2E] hover:text-white hover:border-[#0B3D2E] transition-colors">
      <span className="material-symbols-outlined text-[17px]">{on ? 'bar_chart' : 'table_rows'}</span>
      {on ? 'Show as chart' : 'Show as table'}
    </button>
  )
}

/**
 * Table for a time chart: one row per PBS release, newest first, one column per
 * series. Only real releases are listed (no estimated weeks).
 */
export function timeTable(
  weeks: string[],
  series: { name: string; values: (number | null)[] }[],
  format: (v: number) => string,
  fmtDate: (iso: string) => string,
): TableData {
  return {
    columns: ['Release', ...series.map(s => s.name)],
    rows: weeks
      .map((w, i) => [fmtDate(w), ...series.map(s => (s.values[i] === null ? 'not available' : format(s.values[i]!)))])
      .reverse(),
  }
}
