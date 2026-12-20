import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Pencil, Trash2, Paperclip, NotebookPen, Upload } from 'lucide-react';
import api, { errorMessage, uploadFile } from '../../api/client';
import { useApi, useDebounced } from '../../hooks/useApi';
import { Button, Card, Input, Select, Textarea, Modal, ConfirmDialog, SearchBar, Table, Pagination, Badge, SkeletonRows, EmptyState, ErrorState, InlineError, useToast } from '../../components/ui';
import { fmtDate } from '../../lib/format';
import { MAX_PAGE_SIZE } from '../../lib/constants';
import { useListQuery } from '../../hooks/useListQuery';

const blank = { title: '', description: '', standardId: '', subjectId: '', dueDate: '', attachmentUrl: '', mode: 'standard', studentIds: [] };

function HomeworkModal({ open, onClose, homework, onSaved }) {
  const toast = useToast();
  const editing = !!homework;
  const [f, setF] = useState(blank);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const standards = useApi('/standards', { pageSize: MAX_PAGE_SIZE });
  const subjects = useApi('/subjects', { pageSize: MAX_PAGE_SIZE }, { enabled: open });
  const students = useApi('/students', { standardId: f.standardId, status: 'ACTIVE', pageSize: MAX_PAGE_SIZE }, { enabled: open && !!f.standardId });
  const detail = useApi(homework ? `/homework/${homework.id}` : '/standards', { pageSize: MAX_PAGE_SIZE }, { enabled: open && editing });

  useEffect(() => {
    if (!open) return;
    setErrors({}); setFormError('');
    if (!homework) setF(blank);
  }, [open, homework]);

  useEffect(() => {
    if (!open || !homework || !detail.data?.data?.students) return;
    const d = detail.data.data;
    setF({
      title: d.title, description: d.description || '', standardId: d.standard.id, subjectId: d.subject.id,
      dueDate: new Date(new Date(d.dueDate).getTime() + 5.5 * 3600 * 1000).toISOString().slice(0, 10),
      attachmentUrl: d.attachmentUrl || '', mode: 'selected', studentIds: d.students.map((s) => s.id),
    });
  }, [open, homework, detail.data]);

  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const subjectOpts = useMemo(() => (subjects.data?.data || []).filter((s) => s.standardId === f.standardId), [subjects.data, f.standardId]);
  const roster = students.data?.data || [];
  const toggle = (id) => setF((x) => ({ ...x, studentIds: x.studentIds.includes(id) ? x.studentIds.filter((s) => s !== id) : [...x.studentIds, id] }));

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try { const r = await uploadFile(file); setF((x) => ({ ...x, attachmentUrl: r.url })); toast.success('File attached'); }
    catch (err) { toast.error(errorMessage(err)); } finally { setUploading(false); e.target.value = ''; }
  };

  const submit = async (e) => {
    e.preventDefault();
    const v = {};
    if (f.title.trim().length < 3) v.title = 'Enter a title (at least 3 characters)';
    if (!f.standardId) v.standardId = 'Select a standard';
    if (!f.subjectId) v.subjectId = 'Select a subject';
    if (!f.dueDate) v.dueDate = 'Pick a due date';
    if (f.mode === 'selected' && f.studentIds.length === 0) v.students = 'Choose at least one student';
    setErrors(v);
    if (Object.keys(v).length) return;
    setBusy(true); setFormError('');
    const body = { title: f.title, description: f.description, standardId: f.standardId, subjectId: f.subjectId, dueDate: f.dueDate, attachmentUrl: f.attachmentUrl, studentIds: f.mode === 'selected' ? f.studentIds : [] };
    try {
      if (editing) await api.put(`/homework/${homework.id}`, body); else await api.post('/homework', body);
      toast.success(editing ? 'Homework updated' : 'Homework assigned'); onSaved(); onClose();
    } catch (err) { setFormError(errorMessage(err)); } finally { setBusy(false); }
  };

  return (
    <Modal open={open} onClose={onClose} title={editing ? 'Edit homework' : 'New homework'} size="lg"
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" form="hw-form" loading={busy}>{editing ? 'Save changes' : 'Assign homework'}</Button></>}>
      <form id="hw-form" onSubmit={submit} className="space-y-4" noValidate>
        <InlineError message={formError} />
        <Input label="Title" required value={f.title} onChange={set('title')} error={errors.title} />
        <Textarea label="Description" rows={3} value={f.description} onChange={set('description')} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Standard" required value={f.standardId} onChange={(e) => setF((x) => ({ ...x, standardId: e.target.value, subjectId: '', studentIds: [] }))} error={errors.standardId}><option value="">Select…</option>{(standards.data?.data || []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select>
          <Select label="Subject" required value={f.subjectId} onChange={set('subjectId')} error={errors.subjectId} disabled={!f.standardId}><option value="">Select…</option>{subjectOpts.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select>
        </div>
        <Input label="Due date" type="date" required value={f.dueDate} onChange={set('dueDate')} error={errors.dueDate} className="sm:max-w-xs" />

        <div>
          <p className="label">Attachment</p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input aria-label="Attachment link" placeholder="Paste a link, or upload a file" value={f.attachmentUrl} onChange={set('attachmentUrl')} />
            <label className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-line bg-surface px-4 text-sm font-semibold hover:bg-surface2">
              <Upload className="h-4 w-4" aria-hidden /> {uploading ? 'Uploading…' : 'Upload'}
              <input type="file" className="sr-only" accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,.txt" onChange={onFile} disabled={uploading} />
            </label>
          </div>
          <p className="mt-1 text-xs text-muted">PDF, image, Word or text, up to 5 MB.</p>
        </div>

        <fieldset>
          <legend className="label">Assign to</legend>
          <div className="mb-3 grid grid-cols-2 gap-2">
            {[['standard', 'Whole standard'], ['selected', 'Selected students']].map(([v, l]) => (
              <button type="button" key={v} onClick={() => setF((x) => ({ ...x, mode: v }))} aria-pressed={f.mode === v}
                className={`min-h-[44px] rounded-xl border text-sm font-semibold ${f.mode === v ? 'border-brand bg-brand-soft text-brand-ink' : 'border-line text-muted hover:bg-surface2'}`}>{l}</button>
            ))}
          </div>
          {f.mode === 'selected' && (!f.standardId ? <p className="text-sm text-muted">Choose a standard first.</p> : roster.length === 0 ? <p className="text-sm text-muted">No active students in this standard.</p> : (
            <ul className="max-h-48 space-y-1 overflow-y-auto rounded-xl border border-line p-2">
              {roster.map((s) => (
                <li key={s.id}><label className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-lg px-2 hover:bg-surface2"><input type="checkbox" checked={f.studentIds.includes(s.id)} onChange={() => toggle(s.id)} className="h-5 w-5 accent-[rgb(var(--brand))]" /><span className="text-sm font-medium">{s.fullName}</span></label></li>
              ))}
            </ul>
          ))}
          {errors.students && <p role="alert" className="mt-1 text-xs font-medium text-bad">{errors.students}</p>}
        </fieldset>
      </form>
    </Modal>
  );
}

export default function Homework() {
  const toast = useToast();
  const navigate = useNavigate();
  const { params, setParams, page, pageSize, setPage, setPageSize, setFilter } = useListQuery();
  const search = params.get('search') || '';
  const standardId = params.get('standardId') || '';
  const [modal, setModal] = useState({ open: params.get('new') === '1', hw: null });
  const [del, setDel] = useState(null);
  const [busy, setBusy] = useState(false);
  const q = useDebounced(search);
  const standards = useApi('/standards', { pageSize: MAX_PAGE_SIZE });
  const list = useApi('/homework', { search: q || undefined, standardId: standardId || undefined, page, pageSize });

  const close = () => { setModal((m) => ({ ...m, open: false })); if (params.get('new')) setParams((prev) => { const next = new URLSearchParams(prev); next.delete('new'); return next; }); };
  const remove = async () => {
    setBusy(true);
    try { await api.delete(`/homework/${del.id}`); toast.success('Homework deleted'); setDel(null); list.reload(); }
    catch (e) { toast.error(errorMessage(e)); } finally { setBusy(false); }
  };

  const columns = [
    { key: 'title', header: 'Homework', primary: true, render: (h) => <div><p className="flex items-center gap-1.5 font-bold">{h.title}{h.attachmentUrl && <Paperclip className="h-3.5 w-3.5 text-muted" aria-label="Has attachment" />}</p><p className="text-xs text-muted">{h.subject.name} · {h.standard.name}</p></div> },
    { key: 'due', header: 'Due', render: (h) => <span className={new Date(h.dueDate) < new Date() ? 'text-muted' : 'font-semibold'}>{fmtDate(h.dueDate)}</span> },
    { key: 'sub', header: 'Handed in', render: (h) => <Badge tone={h._count.submissions === h._count.targets ? 'ok' : 'warn'}>{h._count.submissions} / {h._count.targets}</Badge> },
    { key: 'rev', header: 'Reviewed', render: (h) => `${h.reviewed} / ${h._count.submissions}` },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-2xl font-extrabold">Homework</h1><p className="text-sm text-muted">Assign work, collect submissions and give feedback.</p></div>
        <Button icon={Plus} onClick={() => setModal({ open: true, hw: null })}>New homework</Button>
      </div>
      <Card className="grid gap-3 p-4 sm:grid-cols-2"><SearchBar value={search} onChange={(v) => setFilter('search', v)} placeholder="Search by title" /><Select aria-label="Standard" value={standardId} onChange={(e) => setFilter('standardId', e.target.value)}><option value="">All standards</option>{(standards.data?.data || []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Card>
      <Card className="overflow-hidden">
        {list.error ? <ErrorState message={list.error} onRetry={list.reload} /> : !list.data ? <SkeletonRows /> : list.data.data.length === 0 ? (
          <EmptyState icon={NotebookPen} title="No homework yet" hint="Assign your first homework to a standard or to selected students." action={<Button icon={Plus} onClick={() => setModal({ open: true, hw: null })}>New homework</Button>} />
        ) : (<>
          <Table columns={columns} rows={list.data.data} onRowClick={(h) => navigate(`/teacher/homework/${h.id}`)} actions={(h) => (<>
            <Button variant="ghost" size="sm" icon={Pencil} aria-label={`Edit ${h.title}`} onClick={() => setModal({ open: true, hw: h })} />
            <Button variant="ghost" size="sm" icon={Trash2} className="text-bad" aria-label={`Delete ${h.title}`} onClick={() => setDel(h)} />
          </>)} />
          <Pagination meta={list.data.meta} onPage={setPage} onPageSize={setPageSize} />
        </>)}
      </Card>
      <HomeworkModal open={modal.open} homework={modal.hw} onClose={close} onSaved={list.reload} />
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} onConfirm={remove} loading={busy} title="Delete homework?" message={`"${del?.title}" and all submissions and feedback for it will be deleted.`} />
    </div>
  );
}
