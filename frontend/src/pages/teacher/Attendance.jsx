import { useEffect, useState } from 'react';
import { Check, Clock, X, Download, CheckCheck, Save, CalendarX, ChevronLeft, ChevronRight } from 'lucide-react';
import clsx from 'clsx';
import api, { errorMessage, downloadFile } from '../../api/client';
import { useApi } from '../../hooks/useApi';
import { Button, Card, Input, Select, Tabs, Table, ProgressBar, EmptyState, ErrorState, Skeleton, SkeletonRows, useToast } from '../../components/ui';
import { CheckPop } from '../../components/anim';
import { Stagger, StaggerItem } from '../../components/anim/Motion';
import { todayYmd, fmtTime, monthOf, monthLabel, shiftMonth } from '../../lib/format';
import { MAX_PAGE_SIZE } from '../../lib/constants';
import { useListQuery } from '../../hooks/useListQuery';
import { Pagination } from '../../components/ui';

const OPTIONS = [
  { value: 'PRESENT', label: 'Present', icon: Check, on: 'border-ok bg-ok-soft text-ok' },
  { value: 'LATE', label: 'Late', icon: Clock, on: 'border-warn bg-warn-soft text-warn' },
  { value: 'ABSENT', label: 'Absent', icon: X, on: 'border-bad bg-bad-soft text-bad' },
];

function Marking() {
  const toast = useToast();
  const [date, setDate] = useState(todayYmd());
  const [sessionId, setSessionId] = useState(null);
  const [marks, setMarks] = useState({});
  const { page, pageSize, setPage, setPageSize } = useListQuery();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const sessions = useApi('/schedule', { from: date, to: date, pageSize: MAX_PAGE_SIZE });
  const roster = useApi(sessionId ? `/attendance/session/${sessionId}` : '/standards', sessionId ? { page, pageSize } : undefined, { enabled: !!sessionId });

  const list = (sessions.data?.data || []).filter((s) => s.status !== 'CANCELLED');
  useEffect(() => { setSessionId(null); }, [date]);
  useEffect(() => {
    if (roster.data?.roster) setMarks((old) => Object.fromEntries([...Object.entries(old), ...roster.data.roster.map((r) => [r.studentId, old[r.studentId] ?? r.status])]));
  }, [roster.data]);

  const rows = sessionId ? roster.data?.roster || [] : [];
  const count = (st) => rows.filter((r) => marks[r.studentId] === st).length;
  const unmarked = rows.filter((r) => !marks[r.studentId]).length;

  const save = async () => {
    const records = Object.entries(marks).filter(([, s]) => s).map(([studentId, status]) => ({ studentId, status }));
    if (!records.length) return toast.error('Mark at least one student first');
    setBusy(true);
    try { await api.put(`/attendance/session/${sessionId}`, { records }); setDone(true); sessions.reload(); }
    catch (e) { toast.error(errorMessage(e)); } finally { setBusy(false); }
  };

  return (
    <div className="space-y-4">
      <Card className="p-4"><Input label="Date" type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} className="sm:max-w-xs" /></Card>

      {sessions.error ? <Card><ErrorState message={sessions.error} onRetry={sessions.reload} /></Card> : !sessions.data ? <Skeleton className="h-28 w-full" /> : list.length === 0 ? (
        <Card><EmptyState icon={CalendarX} title="No classes on this date" hint="Schedule a class first, then come back to mark attendance." /></Card>
      ) : (
        <Stagger className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((s) => (
            <StaggerItem key={s.id}>
              <button onClick={() => setSessionId(s.id)} aria-pressed={sessionId === s.id} className={clsx('w-full rounded-2xl border p-4 text-left transition hover:-translate-y-0.5', sessionId === s.id ? 'border-brand bg-brand-soft shadow-glow' : 'border-line bg-surface')}>
                <p className="font-bold">{s.subject.name}</p>
                <p className="text-sm text-muted">{s.standard.name}{s.batch ? ` · ${s.batch.name}` : ''}</p>
                <p className="mt-1 text-sm font-semibold">{fmtTime(s.startTime)} – {fmtTime(s.endTime)}</p>
                {s._count.attendance > 0 && <p className="mt-1 text-xs font-semibold text-ok">Marked for {s._count.attendance} student{s._count.attendance > 1 ? 's' : ''}</p>}
              </button>
            </StaggerItem>
          ))}
        </Stagger>
      )}

      {sessionId && (
        <Card className="overflow-hidden">
          {roster.error ? <ErrorState message={roster.error} onRetry={roster.reload} /> : roster.loading || !roster.data?.roster ? <SkeletonRows /> : rows.length === 0 ? (
            <EmptyState title="No students in this class" hint="Add students to this standard or batch first." />
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4">
                <p className="text-sm"><span className="font-bold text-ok">{count('PRESENT')} present</span> · <span className="font-bold text-warn">{count('LATE')} late</span> · <span className="font-bold text-bad">{count('ABSENT')} absent</span>{unmarked > 0 && <span className="text-muted"> · {unmarked} not marked</span>}</p>
                <Button variant="secondary" icon={CheckCheck} onClick={() => setMarks(Object.fromEntries(rows.map((r) => [r.studentId, 'PRESENT'])))}>Mark all present</Button>
              </div>
              <ul className="divide-y divide-line">
                {rows.map((r) => (
                  <li key={r.studentId} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div><p className="font-bold">{r.fullName}</p><p className="text-xs text-muted">{r.admissionNumber}</p></div>
                    <div role="radiogroup" aria-label={`Attendance for ${r.fullName}`} className="grid grid-cols-3 gap-2 sm:w-80">
                      {OPTIONS.map((o) => (
                        <button key={o.value} role="radio" aria-checked={marks[r.studentId] === o.value} onClick={() => setMarks((m) => ({ ...m, [r.studentId]: o.value }))}
                          className={clsx('flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border text-sm font-semibold transition', marks[r.studentId] === o.value ? o.on : 'border-line text-muted hover:bg-surface2')}>
                          <o.icon className="h-4 w-4" aria-hidden /> {o.label}
                        </button>
                      ))}
                    </div>
                  </li>
                ))}
              </ul>
              <Pagination meta={roster.data.meta} onPage={setPage} onPageSize={setPageSize} />
              <div className="sticky bottom-20 border-t border-line bg-surface/95 p-4 backdrop-blur lg:bottom-0">
                <Button icon={Save} loading={busy} onClick={save} className="w-full sm:w-auto">Save attendance</Button>
              </div>
            </>
          )}
        </Card>
      )}
      <CheckPop show={done} message="Attendance saved" onDone={() => setDone(false)} />
    </div>
  );
}

function Monthly() {
  const toast = useToast();
  const { params, setFilter, page, pageSize, setPage, setPageSize } = useListQuery();
  const month = params.get('month') || monthOf(todayYmd());
  const standardId = params.get('standardId') || '';
  const [exporting, setExporting] = useState(false);
  const standards = useApi('/standards', { pageSize: MAX_PAGE_SIZE });
  const summary = useApi('/attendance/summary', { month, standardId: standardId || undefined, page, pageSize });

  const exportCsv = async () => {
    setExporting(true);
    try { await downloadFile('/attendance/export', { month, standardId: standardId || undefined }, `attendance-${month}.csv`); }
    catch (e) { toast.error(errorMessage(e)); } finally { setExporting(false); }
  };

  const tone = (p) => (p == null ? 'brand' : p >= 75 ? 'ok' : p >= 50 ? 'warn' : 'bad');
  const columns = [
    { key: 'fullName', header: 'Student', primary: true, render: (r) => <div><p className="font-bold">{r.fullName}</p><p className="text-xs text-muted">{r.standard}</p></div> },
    { key: 'present', header: 'Present' }, { key: 'late', header: 'Late' }, { key: 'absent', header: 'Absent' }, { key: 'total', header: 'Classes' },
    { key: 'percentage', header: 'Attendance', render: (r) => r.percentage == null ? <span className="text-muted">No data</span> : <div className="flex min-w-[120px] items-center gap-2"><div className="flex-1"><ProgressBar value={r.percentage} tone={tone(r.percentage)} label={`${r.fullName} attendance`} /></div><span className="w-12 text-right font-bold">{r.percentage}%</span></div> },
  ];

  return (
    <div className="space-y-4">
      <Card className="flex flex-wrap items-end justify-between gap-3 p-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex items-center gap-1">
            <Button variant="secondary" icon={ChevronLeft} aria-label="Previous month" onClick={() => setFilter('month', shiftMonth(month, -1))} />
            <span className="min-w-[140px] text-center font-bold" aria-live="polite">{monthLabel(month)}</span>
            <Button variant="secondary" icon={ChevronRight} aria-label="Next month" onClick={() => setFilter('month', shiftMonth(month, 1))} />
          </div>
          <Select aria-label="Standard" value={standardId} onChange={(e) => setFilter('standardId', e.target.value)}><option value="">All standards</option>{(standards.data?.data || []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select>
        </div>
        <Button variant="secondary" icon={Download} loading={exporting} onClick={exportCsv}>Export CSV</Button>
      </Card>
      <Card className="overflow-hidden">
        {summary.error ? <ErrorState message={summary.error} onRetry={summary.reload} /> : !summary.data ? <SkeletonRows /> : summary.data.meta.total === 0 ? <EmptyState title="No students" hint="Add students to see their attendance." /> : <><Table columns={columns} rows={summary.data.data} rowKey="studentId" /><Pagination meta={summary.data.meta} onPage={setPage} onPageSize={setPageSize} /></>}
      </Card>
    </div>
  );
}

export default function Attendance() {
  const [tab, setTab] = useState('mark');
  return (
    <div className="space-y-5">
      <div><h1 className="text-2xl font-extrabold">Attendance</h1><p className="text-sm text-muted">Mark a class, fix past records, and see monthly totals.</p></div>
      <Tabs value={tab} onChange={setTab} tabs={[{ value: 'mark', label: 'Mark attendance' }, { value: 'month', label: 'Monthly summary' }]} />
      {tab === 'mark' ? <Marking /> : <Monthly />}
    </div>
  );
}
