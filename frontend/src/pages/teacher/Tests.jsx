import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Pencil, Trash2, FileText } from 'lucide-react';
import api, { errorMessage } from '../../api/client';
import { useApi } from '../../hooks/useApi';
import { MAX_PAGE_SIZE } from '../../lib/constants';
import { Button, Card, Input, Select, Textarea, Modal, ConfirmDialog, Table, Pagination, Badge, SkeletonRows, EmptyState, ErrorState, InlineError, useToast } from '../../components/ui';
import { fmtDate, todayYmd } from '../../lib/format';
import { useListQuery } from '../../hooks/useListQuery';

const blank = () => ({ title: '', standardId: '', subjectId: '', examDate: todayYmd(), maxMarks: 100, passMarks: 35, notes: '' });

function TestModal({ open, onClose, exam, onSaved }) {
  const toast = useToast();
  const editing = !!exam;
  const [f, setF] = useState(blank());
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const standards = useApi('/standards', { pageSize: MAX_PAGE_SIZE });
  const subjects = useApi('/subjects', { pageSize: MAX_PAGE_SIZE }, { enabled: open });

  useEffect(() => {
    if (!open) return;
    setErrors({}); setFormError('');
    setF(exam ? { title: exam.title, standardId: exam.standardId, subjectId: exam.subjectId, examDate: exam.examDate.slice(0, 10), maxMarks: exam.maxMarks, passMarks: exam.passMarks, notes: exam.notes || '' } : blank());
  }, [open, exam]);

  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const subjectOpts = useMemo(() => (subjects.data?.data || []).filter((s) => s.standardId === f.standardId), [subjects.data, f.standardId]);

  const submit = async (e) => {
    e.preventDefault();
    const v = {};
    const max = Number(f.maxMarks), pass = Number(f.passMarks);
    if (f.title.trim().length < 2) v.title = 'Enter a test title';
    if (!f.standardId) v.standardId = 'Select a standard';
    if (!f.subjectId) v.subjectId = 'Select a subject';
    if (!f.examDate) v.examDate = 'Pick a date';
    if (!Number.isInteger(max) || max < 1) v.maxMarks = 'Enter total marks (1 or more)';
    if (!Number.isInteger(pass) || pass < 0 || pass > max) v.passMarks = 'Pass marks cannot be more than the total';
    setErrors(v);
    if (Object.keys(v).length) return;
    setBusy(true); setFormError('');
    const body = { title: f.title, standardId: f.standardId, subjectId: f.subjectId, examDate: f.examDate, maxMarks: max, passMarks: pass, notes: f.notes };
    try {
      if (editing) await api.put(`/exams/${exam.id}`, body); else await api.post('/exams', body);
      toast.success(editing ? 'Test updated' : 'Test created'); onSaved(); onClose();
    } catch (err) { setFormError(errorMessage(err)); } finally { setBusy(false); }
  };

  return (
    <Modal open={open} onClose={onClose} title={editing ? 'Edit test' : 'New test'}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" form="test-form" loading={busy}>{editing ? 'Save changes' : 'Create test'}</Button></>}>
      <form id="test-form" onSubmit={submit} className="space-y-4" noValidate>
        <InlineError message={formError} />
        <Input label="Title" required value={f.title} onChange={set('title')} error={errors.title} placeholder="e.g. Monthly Test 1" />
        <Select label="Standard" required value={f.standardId} onChange={(e) => setF((x) => ({ ...x, standardId: e.target.value, subjectId: '' }))} error={errors.standardId}><option value="">Select…</option>{(standards.data?.data || []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select>
        <Select label="Subject" required value={f.subjectId} onChange={set('subjectId')} error={errors.subjectId} disabled={!f.standardId}><option value="">Select…</option>{subjectOpts.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select>
        <Input label="Date" type="date" required value={f.examDate} onChange={set('examDate')} error={errors.examDate} />
        <div className="grid grid-cols-2 gap-4">
          <Input label="Total marks" type="number" min={1} required value={f.maxMarks} onChange={set('maxMarks')} error={errors.maxMarks} />
          <Input label="Pass marks" type="number" min={0} value={f.passMarks} onChange={set('passMarks')} error={errors.passMarks} />
        </div>
        <Textarea label="Notes" rows={2} value={f.notes} onChange={set('notes')} />
      </form>
    </Modal>
  );
}

export default function Tests() {
  const toast = useToast();
  const navigate = useNavigate();
  const { params, setParams, page, pageSize, setPage, setPageSize, setFilter } = useListQuery();
  const standardId = params.get('standardId') || '';
  const [modal, setModal] = useState({ open: params.get('new') === '1', exam: null });
  const [del, setDel] = useState(null);
  const [busy, setBusy] = useState(false);
  const standards = useApi('/standards', { pageSize: MAX_PAGE_SIZE });
  const list = useApi('/exams', { standardId: standardId || undefined, page, pageSize });

  const close = () => { setModal((m) => ({ ...m, open: false })); if (params.get('new')) setParams((prev) => { const next = new URLSearchParams(prev); next.delete('new'); return next; }); };
  const remove = async () => {
    setBusy(true);
    try { await api.delete(`/exams/${del.id}`); toast.success('Test deleted'); setDel(null); list.reload(); }
    catch (e) { toast.error(errorMessage(e)); } finally { setBusy(false); }
  };

  const today = todayYmd();
  const columns = [
    { key: 'title', header: 'Test', primary: true, render: (t) => <div><p className="font-bold">{t.title}</p><p className="text-xs text-muted">{t.subject.name} · {t.standard.name}</p></div> },
    { key: 'date', header: 'Date', render: (t) => <span className="flex items-center gap-2">{fmtDate(t.examDate)}{t.examDate.slice(0, 10) >= today && <Badge tone="brand">Upcoming</Badge>}</span> },
    { key: 'max', header: 'Out of', render: (t) => t.maxMarks },
    { key: 'entered', header: 'Marks entered', render: (t) => t.marksEntered },
    { key: 'avg', header: 'Class average', render: (t) => (t.average == null ? '—' : `${t.average}%`) },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-2xl font-extrabold">Tests & Marks</h1><p className="text-sm text-muted">Create tests, then open one to enter marks.</p></div>
        <Button icon={Plus} onClick={() => setModal({ open: true, exam: null })}>New test</Button>
      </div>
      <Card className="p-4"><Select aria-label="Standard" value={standardId} onChange={(e) => setFilter('standardId', e.target.value)} className="sm:max-w-xs"><option value="">All standards</option>{(standards.data?.data || []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Card>
      <Card className="overflow-hidden">
        {list.error ? <ErrorState message={list.error} onRetry={list.reload} /> : !list.data ? <SkeletonRows /> : list.data.data.length === 0 ? (
          <EmptyState icon={FileText} title="No tests yet" hint="Create a test, then enter everyone's marks in one go." action={<Button icon={Plus} onClick={() => setModal({ open: true, exam: null })}>New test</Button>} />
        ) : (<>
          <Table columns={columns} rows={list.data.data} onRowClick={(t) => navigate(`/teacher/tests/${t.id}`)} actions={(t) => (<>
            <Button variant="ghost" size="sm" icon={Pencil} aria-label={`Edit ${t.title}`} onClick={() => setModal({ open: true, exam: t })} />
            <Button variant="ghost" size="sm" icon={Trash2} className="text-bad" aria-label={`Delete ${t.title}`} onClick={() => setDel(t)} />
          </>)} />
          <Pagination meta={list.data.meta} onPage={setPage} onPageSize={setPageSize} />
        </>)}
      </Card>
      <TestModal open={modal.open} exam={modal.exam} onClose={close} onSaved={list.reload} />
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} onConfirm={remove} loading={busy} title="Delete test?" message={`"${del?.title}" and every mark entered for it will be deleted.`} />
    </div>
  );
}
