import { useState } from 'react';
import { ChevronLeft, ChevronRight, MapPin, CalendarX } from 'lucide-react';
import clsx from 'clsx';
import { useApi } from '../../hooks/useApi';
import { Button, Card, StatusBadge, EmptyState, ErrorState, Skeleton } from '../../components/ui';
import { addDaysYmd, todayYmd, fmtTime, fmtDate } from '../../lib/format';

const mondayOf = (ymd) => addDaysYmd(ymd, -((new Date(`${ymd}T00:00:00Z`).getUTCDay() + 6) % 7));
const NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function Item({ s }) {
  const cancelled = s.status === 'CANCELLED';
  return (
    <div className={clsx('rounded-xl border p-3', cancelled ? 'border-line bg-surface2 opacity-70' : 'border-brand/25 bg-brand-soft')}>
      <p className={clsx('text-xs font-bold text-brand-ink', cancelled && 'line-through')}>{fmtTime(s.startTime)} – {fmtTime(s.endTime)}</p>
      <p className={clsx('text-sm font-bold', cancelled && 'line-through')}>{s.subject.name}</p>
      {s.location && <p className="mt-0.5 flex items-center gap-1 text-xs text-muted"><MapPin className="h-3 w-3" aria-hidden />{s.location}</p>}
      {s.notes && <p className="mt-1 text-xs text-muted">{s.notes}</p>}
      {cancelled && <div className="mt-1.5"><StatusBadge status="CANCELLED" /></div>}
    </div>
  );
}

export default function Schedule() {
  const today = todayYmd();
  const [week, setWeek] = useState(mondayOf(today));
  const [day, setDay] = useState(today);
  const to = addDaysYmd(week, 6);
  const list = useApi('/me/schedule', { from: week, to, pageSize: 50 });
  const days = Array.from({ length: 7 }, (_, i) => addDaysYmd(week, i));
  const byDay = (d) => (list.data?.data || []).filter((s) => s.classDate.slice(0, 10) === d);
  const shift = (n) => { const w = addDaysYmd(week, n * 7); setWeek(w); setDay(w); };

  return (
    <div className="space-y-5">
      <div><h1 className="text-2xl font-extrabold">My Schedule</h1><p className="text-sm text-muted">{fmtDate(week, { day: 'numeric', month: 'short' })} – {fmtDate(to)}</p></div>
      <div className="flex items-center gap-1">
        <Button variant="secondary" size="sm" icon={ChevronLeft} aria-label="Previous week" onClick={() => shift(-1)} />
        <Button variant="secondary" size="sm" onClick={() => { setWeek(mondayOf(today)); setDay(today); }}>This week</Button>
        <Button variant="secondary" size="sm" icon={ChevronRight} aria-label="Next week" onClick={() => shift(1)} />
      </div>

      {list.error ? <Card><ErrorState message={list.error} onRetry={list.reload} /></Card> : !list.data ? <Skeleton className="h-80 w-full" /> : (<>
        <div className="hidden grid-cols-7 gap-3 md:grid">
          {days.map((d, i) => (
            <div key={d} className={clsx('min-h-[200px] rounded-2xl border p-2.5', d === today ? 'border-accent bg-accent-soft/40' : 'border-line bg-surface')}>
              <div className="mb-2 flex items-baseline justify-between px-1"><span className="text-xs font-bold uppercase text-muted">{NAMES[i]}</span><span className="text-sm font-extrabold">{Number(d.slice(8))}</span></div>
              <div className="space-y-2">{byDay(d).map((s) => <Item key={s.id} s={s} />)}</div>
            </div>
          ))}
        </div>
        <div className="md:hidden">
          <div className="mb-3 grid grid-cols-7 gap-1">
            {days.map((d, i) => (
              <button key={d} onClick={() => setDay(d)} aria-pressed={day === d} className={clsx('flex min-h-[56px] flex-col items-center justify-center rounded-xl border text-xs font-bold', day === d ? 'border-brand bg-brand text-onbrand' : 'border-line bg-surface')}>
                <span className="opacity-80">{NAMES[i]}</span><span className="text-base">{Number(d.slice(8))}</span>
                {byDay(d).length > 0 && <span className={clsx('mt-0.5 h-1 w-1 rounded-full', day === d ? 'bg-onbrand' : 'bg-brand')} />}
              </button>
            ))}
          </div>
          {byDay(day).length === 0 ? <Card><EmptyState icon={CalendarX} title="No classes this day" /></Card> : <div className="space-y-3">{byDay(day).map((s) => <Item key={s.id} s={s} />)}</div>}
        </div>
      </>)}
    </div>
  );
}
