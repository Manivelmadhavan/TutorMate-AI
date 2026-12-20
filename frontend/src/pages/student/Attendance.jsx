import { useState } from 'react';
import { Check, Clock, X } from 'lucide-react';
import { useApi } from '../../hooks/useApi';
import { Card, Calendar, StatusBadge, Skeleton, ErrorState, EmptyState, Pagination } from '../../components/ui';
import { ProgressRing } from '../../components/anim';
import { todayYmd, monthOf, ymd, fmtDay, fmtTime } from '../../lib/format';
import { useListQuery } from '../../hooks/useListQuery';

const DOT = { PRESENT: ['bg-ok', Check], LATE: ['bg-warn', Clock], ABSENT: ['bg-bad', X] };
const tone = (v) => (v == null ? 'brand' : v >= 75 ? 'ok' : v >= 50 ? 'warn' : 'bad');

export default function Attendance() {
  const { params, setFilter, page, pageSize, setPage, setPageSize } = useListQuery();
  const month = params.get('month') || monthOf(todayYmd());
  const res = useApi('/me/attendance', { month, page, pageSize });
  const calendar = useApi('/me/attendance', { month, pageSize: 50 });
  const byDate = {};
  (calendar.data?.data || []).forEach((r) => { (byDate[ymd(r.date)] ||= []).push(r); });

  return (
    <div className="space-y-5">
      <div><h1 className="text-2xl font-extrabold">My Attendance</h1><p className="text-sm text-muted">Green is present, yellow is late and red is absent.</p></div>
      {res.error ? <Card><ErrorState message={res.error} onRetry={res.reload} /></Card> : (
        <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
          <Card className="p-4">
            <Calendar month={month} onMonthChange={(m) => setFilter('month', m)} renderDay={(d) => (
              <span className="flex gap-0.5">{(byDate[d] || []).map((r, i) => { const [bg, Icon] = DOT[r.status]; return <span key={i} className={`flex h-4 w-4 items-center justify-center rounded-full text-white ${bg}`} title={`${r.subject}: ${r.status}`}><Icon className="h-2.5 w-2.5" aria-label={r.status} /></span>; })}</span>
            )} />
          </Card>
          <div className="space-y-4">
            <Card className="flex justify-center p-5">{!res.data ? <Skeleton className="h-28 w-28 rounded-full" /> : <ProgressRing value={res.data.percentage} tone={tone(res.data.percentage)} label="This month" sub={res.data.meta.total ? `${res.data.meta.total} classes` : 'No classes'} />}</Card>
            <Card className="p-4">
              <h2 className="mb-2 font-bold">Records</h2>
              {!res.data ? <Skeleton className="h-24 w-full" /> : res.data.meta.total === 0 ? <EmptyState title="Nothing this month" /> : (
                <><ul className="divide-y divide-line">{res.data.data.map((r, i) => (
                  <li key={i} className="flex items-center justify-between gap-2 py-2.5 text-sm"><div><p className="font-semibold">{r.subject}</p><p className="text-xs text-muted">{fmtDay(r.date)} · {fmtTime(r.time)}</p></div><StatusBadge status={r.status} /></li>
                ))}</ul><Pagination meta={res.data.meta} onPage={setPage} onPageSize={setPageSize} /></>
              )}
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
