import { useEffect, useMemo } from 'react';
import { DEFAULT_PAGE_SIZE, PAGE_SIZE_OPTIONS } from '../../lib/constants';

export function Pagination({ meta, onPage, onPageSize }) {
  const total = meta?.total ?? 0;
  const pages = meta?.pages ?? 0;
  const page = meta?.page ?? 1;
  const pageSize = meta?.pageSize ?? DEFAULT_PAGE_SIZE;
  useEffect(() => { if (page > 1) window.scrollTo({ top: 0, behavior: 'smooth' }); }, [page]);
  const numbers = useMemo(() => {
    if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1);
    const out = [1];
    if (page > 3) out.push('start-ellipsis');
    for (let n = Math.max(2, page - 1); n <= Math.min(pages - 1, page + 1); n++) out.push(n);
    if (page < pages - 2) out.push('end-ellipsis');
    out.push(pages);
    return out;
  }, [page, pages]);
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);
  const noun = total === 1 ? 'item' : 'items';
  const move = (next) => onPage?.(Math.min(Math.max(1, next), pages || 1));
  return <nav aria-label="Pagination" className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-3 py-3 text-sm sm:px-4">
    <span className="text-xs text-muted sm:text-sm">{total ? `Showing ${from} to ${to} of ${total}` : `0 ${noun}`}</span>
    <div className="flex items-center gap-1">
      {onPageSize && <label className="mr-2 hidden items-center gap-2 text-xs text-muted lg:flex">Rows per page<select aria-label="Rows per page" value={pageSize} onChange={(e) => onPageSize(Number(e.target.value))} className="h-11 rounded-lg border border-line bg-surface px-2 text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">{PAGE_SIZE_OPTIONS.map((n) => <option key={n} value={n}>{n}</option>)}</select></label>}
      {pages > 1 && <>
        <button aria-label="Previous page" disabled={page <= 1} onClick={() => move(page - 1)} className="min-h-11 rounded-lg border border-line px-3 font-semibold hover:bg-surface2 disabled:opacity-40">Previous</button>
        <span className="min-w-24 text-center text-xs font-semibold sm:hidden">Page {page} of {pages}</span>
        <div className="hidden items-center gap-1 sm:flex">{numbers.map((n) => typeof n === 'string' ? <span key={n} className="px-1 text-muted" aria-hidden>…</span> : <button key={n} aria-label={`Page ${n}`} aria-current={n === page ? 'page' : undefined} onClick={() => move(n)} className={`min-h-11 min-w-11 rounded-lg font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${n === page ? 'bg-brand text-onbrand' : 'hover:bg-surface2'}`}>{n}</button>)}</div>
        <button aria-label="Next page" disabled={page >= pages} onClick={() => move(page + 1)} className="min-h-11 rounded-lg border border-line px-3 font-semibold hover:bg-surface2 disabled:opacity-40">Next</button>
      </>}
    </div>
  </nav>;
}
