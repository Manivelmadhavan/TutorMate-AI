import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Plus, MapPin, ClipboardCheck, CalendarPlus } from 'lucide-react';
import clsx from 'clsx';
import api, { errorMessage } from '../../api/client';
import { useApi } from '../../hooks/useApi';
import { Link } from 'react-router-dom';
import { MAX_PAGE_SIZE } from '../../lib/constants';
import { Button, Card, Input, Select, Textarea, Modal, ConfirmDialog, StatusBadge, ErrorState, Skeleton, EmptyState, InlineError, useToast } from '../../components/ui';
import { addDaysYmd, todayYmd, fmtTime, fmtDate } from '../../lib/format';

const mondayOf = (ymd) => {
  const dow = new Date(`${ymd}T00:00:00Z`).getUTCDay();
  return addDaysYmd(ymd, -((dow + 6) % 7));
};
const DAYNAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const blank = (date) => ({ standardId: '', subjectId: '', batchId: '', classDate: date, startTime: '17:00', endTime: '18:00', location: '', notes: '', status: 'SCHEDULED', repeatWeeks: 0 });

function SessionModal({ open, onClose, session, defaultDate, onSaved }) {
  const toast = useToast();
  const editing = !!session;
  const [f, setF] = useState(blank(defaultDate));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const standards = useApi('/standards', { pageSize: MAX_PAGE_SIZE });
  const subjects = useApi('/subjects', { pageSize: MAX_PAGE_SIZE }, { enabled: open });
  const batches = useApi('/batches', { pageSize: MAX_PAGE_SIZE }, { enabled: open });

  useEffect(() => {
    if (!open) return;
    setErrors({}); setFormError('');
    setF(session ? {
      standardId: session.standardId, subjectId: session.subjectId, batchId: session.batchId || '', classDate: session.classDate.slice(0, 10),
      startTime: session.startTime, endTime: session.endTime, location: session.location || '', notes: session.notes || '', status: session.status, repeatWeeks: 0,
    } : blank(defaultDate));
  }, [open, session, defaultDate]);

  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const subjectOpts = useMemo(() => (subjects.data?.data || []).filter((s) => s.standardId === f.standardId), [subjects.data, f.standardId]);
  const batchOpts = useMemo(() => (batches.data?.data || []).filter((b) => b.standardId === f.standardId), [batches.data, f.standardId]);

  const submit = async (e) => {
    e.preventDefault();
    const v = {};
    if (!f.standardId) v.standardId = 'Select a standard';
    if (!f.subjectId) v.subjectId = 'Select a subject';
    if (!f.classDate) v.classDate = 'Pick a date';
    if (!f.startTime) v.startTime = 'Set a start time';
    if (!f.endTime) v.endTime = 'Set an end time';
    else if (f.startTime && f.endTime <= f.startTime) v.endTime = 'End time must be after the start time';
    setErrors(v);
    if (Object.keys(v).length) return;
    setBusy(true); setFormError('');
    try {
      const body = { ...f, repeatWeeks: Number(f.repeatWeeks) };
      if (editing) { delete body.repeatWeeks; await api.put(`/schedule/${session.id}`, body); toast.success('Class updated'); }
      else { const { data } = await api.post('/schedule', body); toast.success(data.count > 1 ? `${data.count} classes scheduled` : 'Class scheduled'); }
      onSaved(); onClose();
    } catch (err) { setFormError(errorMessage(err)); } finally { setBusy(false); }
  };

  const remove = async () => {
    setBusy(true);
    try { await api.delete(`/schedule/${session.id}`); toast.success('Class deleted'); setConfirmDel(false); onSaved(); onClose(); }
    catch (err) { toast.error(errorMessage(err)); } finally { setBusy(false); }
  };

  return (
    <>
      <Modal open={open} onClose={onClose} title={editing ? 'Edit or reschedule class' : 'Schedule a class'}
        footer={<>
          {editing && <Button variant="ghost" className="mr-auto text-bad" onClick={() => setConfirmDel(true)}>Delete</Button>}
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="session-form" loading={busy}>{editing ? 'Save changes' : 'Schedule'}</Button>
        </>}>
        <form id="session-form" onSubmit={submit} className="space-y-4" noValidate>
          <InlineError message={formError} />
          <Select label="Standard" required value={f.standardId} onChange={(e) => setF((x) => ({ ...x, standardId: e.target.value, subjectId: '', batchId: '' }))} error={errors.standardId}>
            <option value="">Select…</option>{(standards.data?.data || []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </Select>
          <div className="grid gap-4 sm:grid-cols-2">
            <Select label="Subject" required value={f.subjectId} onChange={set('subjectId')} error={errors.subjectId} disabled={!f.standardId}><option value="">Select…</option>{subjectOpts.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select>
            <Select label="Batch" value={f.batchId} onChange={set('batchId')} disabled={!f.standardId} hint="Leave empty for the whole standard"><option value="">Whole standard</option>{batchOpts.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select>
          </div>
          <Input label="Date" type="date" required value={f.classDate} onChange={set('classDate')} error={errors.classDate} />
          <div className="grid grid-cols-2 gap-4">
            <Input label="Start" type="time" required value={f.startTime} onChange={set('startTime')} error={errors.startTime} />
            <Input label="End" type="time" required value={f.endTime} onChange={set('endTime')} error={errors.endTime} />
          </div>
          <Input label="Location" value={f.location} onChange={set('location')} placeholder="e.g. Home classroom" />
          <Textarea label="Notes" rows={2} value={f.notes} onChange={set('notes')} />
          {editing ? (
            <Select label="Status" value={f.status} onChange={set('status')}><option value="SCHEDULED">Scheduled</option><option value="COMPLETED">Completed</option><option value="CANCELLED">Cancelled</option></Select>
          ) : (
            <Select label="Repeat weekly" value={f.repeatWeeks} onChange={set('repeatWeeks')} hint="Creates the same class on the same weekday">
              <option value={0}>Does not repeat</option>{[1, 2, 3, 4, 8, 12].map((n) => <option key={n} value={n}>For {n} more week{n > 1 ? 's' : ''}</option>)}
            </Select>
          )}
        </form>
      </Modal>
      <ConfirmDialog open={confirmDel} onClose={() => setConfirmDel(false)} onConfirm={remove} loading={busy} title="Delete this class?" message="Attendance recorded for this class will be deleted too. To keep a record, mark it Cancelled instead." />
    </>
  );
}

function SessionCard({ s, onClick }) {
  const cancelled = s.status === 'CANCELLED';
  return (
    <button onClick={onClick} className={clsx('w-full rounded-xl border p-3 text-left transition hover:-translate-y-0.5 hover:shadow-glow', cancelled ? 'border-line bg-surface2 opacity-70' : 'border-brand/25 bg-brand-soft')}>
      <p className={clsx('text-xs font-bold text-brand-ink', cancelled && 'line-through')}>{fmtTime(s.startTime)} – {fmtTime(s.endTime)}</p>
      <p className={clsx('mt-0.5 text-sm font-bold', cancelled && 'line-through')}>{s.subject.name}</p>
      <p className="text-xs text-muted">{s.standard.name}{s.batch ? ` · ${s.batch.name}` : ''}</p>
      {s.location && <p className="mt-1 flex items-center gap-1 text-xs text-muted"><MapPin className="h-3 w-3" aria-hidden />{s.location}</p>}
      {s.status !== 'SCHEDULED' && <div className="mt-1.5"><StatusBadge status={s.status} /></div>}
    </button>
  );
}

export default function Schedule() {
  const [params, setParams] = useSearchParams();
  const today = todayYmd();
  const [week, setWeek] = useState(mondayOf(today));
  const [day, setDay] = useState(today);
  const [standardId, setStandardId] = useState('');
  const [modal, setModal] = useState({ open: params.get('new') === '1', session: null });
  const to = addDaysYmd(week, 6);
  const standards = useApi('/standards', { pageSize: MAX_PAGE_SIZE });
  const list = useApi('/schedule', { from: week, to, standardId: standardId || undefined, pageSize: 50 });

  const days = Array.from({ length: 7 }, (_, i) => addDaysYmd(week, i));
  const byDay = (d) => (list.data?.data || []).filter((s) => s.classDate.slice(0, 10) === d);
  const open = (session = null) => setModal({ open: true, session });
  const close = () => { setModal((m) => ({ ...m, open: false })); if (params.get('new')) setParams({}); };
  const shift = (n) => { const w = addDaysYmd(week, n * 7); setWeek(w); setDay(w); };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-2xl font-extrabold">Schedule</h1><p className="text-sm text-muted">{fmtDate(week, { day: 'numeric', month: 'short' })} – {fmtDate(to)}</p></div>
        <Button icon={Plus} onClick={() => open()}>Schedule class</Button>
      </div>

      <Card className="flex flex-wrap items-center justify-between gap-3 p-3">
        <div className="flex items-center gap-1">
          <Button variant="secondary" size="sm" icon={ChevronLeft} aria-label="Previous week" onClick={() => shift(-1)} />
          <Button variant="secondary" size="sm" onClick={() => { setWeek(mondayOf(today)); setDay(today); }}>Today</Button>
          <Button variant="secondary" size="sm" icon={ChevronRight} aria-label="Next week" onClick={() => shift(1)} />
        </div>
        <Select aria-label="Filter by standard" value={standardId} onChange={(e) => setStandardId(e.target.value)} className="sm:w-56"><option value="">All standards</option>{(standards.data?.data || []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select>
      </Card>

      {list.error ? <Card><ErrorState message={list.error} onRetry={list.reload} /></Card> : !list.data ? <Skeleton className="h-96 w-full" /> : (
        <>
          {/* Laptop and tablet: weekly calendar */}
          <div className="hidden grid-cols-7 gap-3 md:grid">
            {days.map((d, i) => (
              <div key={d} className={clsx('min-h-[260px] rounded-2xl border p-2.5', d === today ? 'border-accent bg-accent-soft/40' : 'border-line bg-surface')}>
                <div className="mb-2 flex items-baseline justify-between px-1"><span className="text-xs font-bold uppercase text-muted">{DAYNAMES[i]}</span><span className={clsx('text-sm font-extrabold', d === today && 'text-brand-ink')}>{Number(d.slice(8))}</span></div>
                <div className="space-y-2">
                  {byDay(d).map((s) => <SessionCard key={s.id} s={s} onClick={() => open(s)} />)}
                  <button onClick={() => { setDay(d); open(); }} className="flex min-h-[36px] w-full items-center justify-center rounded-lg text-muted opacity-60 hover:bg-surface2 hover:opacity-100" aria-label={`Add class on ${d}`}><Plus className="h-4 w-4" /></button>
                </div>
              </div>
            ))}
          </div>

          {/* Phone: day strip and a list for the chosen day */}
          <div className="md:hidden">
            <div className="mb-3 grid grid-cols-7 gap-1">
              {days.map((d, i) => (
                <button key={d} onClick={() => setDay(d)} aria-pressed={day === d} className={clsx('flex min-h-[56px] flex-col items-center justify-center rounded-xl border text-xs font-bold', day === d ? 'border-brand bg-brand text-onbrand' : 'border-line bg-surface')}>
                  <span className="opacity-80">{DAYNAMES[i]}</span><span className="text-base">{Number(d.slice(8))}</span>
                  {byDay(d).length > 0 && <span className={clsx('mt-0.5 h-1 w-1 rounded-full', day === d ? 'bg-onbrand' : 'bg-brand')} />}
                </button>
              ))}
            </div>
            {byDay(day).length === 0 ? (
              <Card><EmptyState icon={CalendarPlus} title="No classes this day" action={<Button icon={Plus} variant="secondary" onClick={() => open()}>Schedule a class</Button>} /></Card>
            ) : <div className="space-y-3">{byDay(day).map((s) => <SessionCard key={s.id} s={s} onClick={() => open(s)} />)}</div>}
          </div>

          {byDay(day).some((s) => s.status === 'SCHEDULED' && s.classDate.slice(0, 10) <= today) && (
            <Link to="/teacher/attendance" className="inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-brand-ink hover:underline"><ClipboardCheck className="h-4 w-4" /> Classes are waiting for attendance</Link>
          )}
        </>
      )}

      <SessionModal open={modal.open} session={modal.session} defaultDate={day} onClose={close} onSaved={list.reload} />
    </div>
  );
}
