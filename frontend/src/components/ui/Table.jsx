/**
 * Responsive data table wrapper with clean horizontal scroll on narrow screens.
 */
function Table({ columns = [], data = [], keyField = 'id', emptyState = null }) {
  if (!data.length && emptyState) {
    return emptyState;
  }

  return (
    <div className="w-full overflow-x-auto rounded-xl border border-sw-border">
      <table className="w-full min-w-[600px] border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-sw-border bg-sw-bg/80 text-xs font-semibold uppercase tracking-wider text-sw-muted">
            {columns.map((col) => (
              <th key={col.key} className={['px-4 py-3', col.headerClassName].filter(Boolean).join(' ')}>
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-sw-border/70 bg-white">
          {data.map((row, rowIndex) => (
            <tr
              key={row[keyField] ?? rowIndex}
              className="transition-colors hover:bg-sw-mint/35"
            >
              {columns.map((col) => (
                <td
                  key={col.key}
                  className={['px-4 py-3.5 text-sw-charcoal', col.cellClassName]
                    .filter(Boolean)
                    .join(' ')}
                >
                  {col.render ? col.render(row) : row[col.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default Table;
