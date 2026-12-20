import { ChevronLeft, ChevronRight } from 'lucide-react';
import clsx from 'clsx';
import { monthLabel, shiftMonth, todayYmd } from '../../lib/format';

const WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// Month grid. renderDay(dateStr) returns the content for a day; onSelect(dateStr) makes days tappable.
export function Calendar({ month, onMonthChange, renderDay, onSelect, selected }) {
  const [y, m] = month.split('-').map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1));
  const lead = first.getUTCDay();
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const today = todayYmd();
  const cells = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`)];

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <button onClick={() => onMonthChange(shiftMonth(month, -1))} aria-label="Previous month" className="flex h-11 w-11 items-center justify-center rounded-xl hover:bg-surface2"><ChevronLeft className="h-5 w-5" /></button>
        <h3 className="text-base font-bold" aria-live="polite">{monthLabel(month)}</h3>
        <button onClick={() => onMonthChange(shiftMonth(month, 1))} aria-label="Next month" className="flex h-11 w-11 items-center justify-center rounded-xl hover:bg-surface2"><ChevronRight className="h-5 w-5" /></button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-muted">
        {WEEK.map((d) => <div key={d} className="py-1">{d}</div>)}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {cells.map((d, i) =>
          d ? (
            <button
              key={d}
              type="button"
              disabled={!onSelect}
              onClick={() => onSelect?.(d)}
              aria-label={d}
              aria-pressed={selected === d}
              className={clsx(
                'flex min-h-[44px] flex-col items-center justify-start gap-0.5 rounded-xl border p-1 text-sm transition',
                selected === d ? 'border-brand bg-brand-soft' : 'border-transparent hover:bg-surface2',
                d === today && 'ring-2 ring-accent', !onSelect && 'cursor-default'
              )}
            >
              <span className={clsx('text-xs font-semibold', d === today && 'text-brand-ink')}>{Number(d.slice(8))}</span>
              {renderDay?.(d)}
            </button>
          ) : <div key={`b${i}`} />
        )}
      </div>
    </div>
  );
}
