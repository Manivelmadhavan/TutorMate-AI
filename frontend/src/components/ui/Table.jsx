import clsx from 'clsx';

// Laptop: a real table. Phone: each row becomes a card, so there is never horizontal scrolling.
// columns: [{ key, header, render?(row), primary?, className? }]
export function Table({ columns, rows, rowKey = 'id', onRowClick, actions }) {
  const cell = (c, row) => (c.render ? c.render(row) : row[c.key] ?? '—');
  const primary = columns.find((c) => c.primary) || columns[0];
  const rest = columns.filter((c) => c !== primary);

  return (
    <>
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-line text-xs uppercase tracking-wide text-muted">
              {columns.map((c) => <th key={c.key} scope="col" className={clsx('px-4 py-3 font-semibold', c.className)}>{c.header}</th>)}
              {actions && <th scope="col" className="px-4 py-3 text-right font-semibold"><span className="sr-only">Actions</span></th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((row) => (
              <tr
                key={row[rowKey]}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={clsx('transition hover:bg-surface2/60', onRowClick && 'cursor-pointer')}
              >
                {columns.map((c) => <td key={c.key} className={clsx('px-4 py-3.5 align-middle', c.className)}>{cell(c, row)}</td>)}
                {actions && <td className="px-4 py-2 text-right" onClick={(e) => e.stopPropagation()}>{actions(row)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="divide-y divide-line md:hidden">
        {rows.map((row) => (
          <li key={row[rowKey]} className="p-4" onClick={onRowClick ? () => onRowClick(row) : undefined}>
            <div className="mb-2 font-semibold">{cell(primary, row)}</div>
            <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
              {rest.map((c) => (
                <div key={c.key}>
                  <dt className="text-xs text-muted">{c.header}</dt>
                  <dd className="font-medium">{cell(c, row)}</dd>
                </div>
              ))}
            </dl>
            {actions && <div className="mt-3 flex flex-wrap gap-2" onClick={(e) => e.stopPropagation()}>{actions(row)}</div>}
          </li>
        ))}
      </ul>
    </>
  );
}
