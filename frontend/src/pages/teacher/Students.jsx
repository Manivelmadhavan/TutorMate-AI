import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Pencil, Trash2, Eye, Users, Copy, RefreshCw } from 'lucide-react';
import api, { errorMessage } from '../../api/client';
import { useApi, useDebounced } from '../../hooks/useApi';
import { useListQuery } from '../../hooks/useListQuery';
import { useToast } from '../../components/ui';
import { MAX_PAGE_SIZE } from '../../lib/constants';
import { Button, Card, Input, Select, Modal, ConfirmDialog, SearchBar, Table, Pagination, StatusBadge, Avatar, SkeletonRows, EmptyState, ErrorState, InlineError } from '../../components/ui';

const blank = {
  fullName: '', admissionNumber: '', username: '', email: '', password: '', standardId: '', schoolName: '', dateOfBirth: '',
  gender: '', guardianName: '', guardianPhone: '', address: '', admissionDate: '', status: 'ACTIVE', subjectIds: [], batchId: '',
};

export const tempPassword = () => {
  const chars = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const rnd = crypto.getRandomValues(new Uint32Array(10));
  return [...rnd].map((n) => chars[n % chars.length]).join('');
};

function validate(f, editing) {
  const e = {};
  if (f.fullName.trim().length < 2) e.fullName = 'Enter the full name';
  if (!f.admissionNumber.trim()) e.admissionNumber = 'Enter an admission number';
  if (!f.standardId) e.standardId = 'Select a standard';
  if (!editing) {
    if (!/^[a-zA-Z0-9._-]{3,}$/.test(f.username)) e.username = 'At least 3 characters: letters, numbers, dot, dash or underscore';
    if (f.password.length < 8) e.password = 'At least 8 characters';
  }
  if (f.email && !/^\S+@\S+\.\S+$/.test(f.email)) e.email = 'Enter a valid email';
  if (f.guardianPhone && !/^[6-9]\d{9}$/.test(f.guardianPhone)) e.guardianPhone = 'Enter a valid 10-digit mobile number';
  return e;
}

export function StudentFormModal({ open, onClose, student, onSaved }) {
  const toast = useToast();
  const editing = !!student;
  const [form, setForm] = useState(blank);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState(null);
  const standards = useApi('/standards', { pageSize: MAX_PAGE_SIZE });
  const subjects = useApi('/subjects', { pageSize: MAX_PAGE_SIZE }, { enabled: open });
  const batches = useApi('/batches', { pageSize: MAX_PAGE_SIZE }, { enabled: open });

  useEffect(() => {
    if (!open) return;
    setErrors({}); setFormError(''); setCreated(null);
    if (student) {
      setForm({
        ...blank, fullName: student.fullName, admissionNumber: student.admissionNumber, email: student.user?.email || '',
        standardId: student.standardId, schoolName: student.schoolName || '', dateOfBirth: student.dateOfBirth?.slice(0, 10) || '',
        gender: student.gender || '', guardianName: student.guardianName || '', guardianPhone: student.guardianPhone || '',
        address: student.address || '', admissionDate: student.admissionDate?.slice(0, 10) || '', status: student.status,
        subjectIds: student.subjects.map((s) => s.id), batchId: student.batches?.[0]?.id || '',
      });
    } else setForm({ ...blank, password: tempPassword() });
  }, [open, student]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const subjectOpts = useMemo(() => (subjects.data?.data || []).filter((s) => s.standardId === form.standardId), [subjects.data, form.standardId]);
  const batchOpts = useMemo(() => (batches.data?.data || []).filter((b) => b.standardId === form.standardId), [batches.data, form.standardId]);
  const toggle = (id) => setForm((f) => ({ ...f, subjectIds: f.subjectIds.includes(id) ? f.subjectIds.filter((x) => x !== id) : [...f.subjectIds, id] }));

  const submit = async (e) => {
    e.preventDefault();
    const v = validate(form, editing);
    setErrors(v);
    if (Object.keys(v).length) return;
    setBusy(true); setFormError('');
    try {
      const payload = { ...form };
      if (editing) { delete payload.username; delete payload.password; await api.put(`/students/${student.id}`, payload); toast.success('Student updated'); onSaved(); onClose(); }
      else { await api.post('/students', payload); setCreated({ username: form.username.toLowerCase(), password: form.password }); onSaved(); }
    } catch (err) { setFormError(errorMessage(err)); } finally { setBusy(false); }
  };

  if (created) {
    return (
      <Modal open={open} onClose={onClose} title="Student added" size="sm" footer={<Button onClick={onClose}>Done</Button>}>
        <p className="mb-3 text-sm text-muted">Share these login details with the student. The password is shown only now. They can change it in their Profile.</p>
        <dl className="space-y-2 rounded-xl bg-surface2 p-4 text-sm">
          <div className="flex justify-between gap-3"><dt className="text-muted">Username</dt><dd className="font-bold">{created.username}</dd></div>
          <div className="flex justify-between gap-3"><dt className="text-muted">Temporary password</dt><dd className="font-mono font-bold">{created.password}</dd></div>
        </dl>
        <Button variant="secondary" size="sm" icon={Copy} className="mt-3" onClick={() => { navigator.clipboard?.writeText(`Username: ${created.username}\nPassword: ${created.password}`); toast.success('Copied'); }}>Copy details</Button>
      </Modal>
    );
  }

  return (
    <Modal open={open} onClose={onClose} title={editing ? 'Edit student' : 'Add student'} size="lg"
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" form="student-form" loading={busy}>{editing ? 'Save changes' : 'Add student'}</Button></>}>
      <form id="student-form" onSubmit={submit} className="space-y-4" noValidate>
        <InlineError message={formError} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Full name" required value={form.fullName} onChange={set('fullName')} error={errors.fullName} />
          <Input label="Admission number" required value={form.admissionNumber} onChange={set('admissionNumber')} error={errors.admissionNumber} />
          <Select label="Standard" required value={form.standardId} onChange={(e) => setForm((f) => ({ ...f, standardId: e.target.value, subjectIds: [], batchId: '' }))} error={errors.standardId}>
            <option value="">Select…</option>
            {(standards.data?.data || []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </Select>
          <Input label="School" value={form.schoolName} onChange={set('schoolName')} />
          <Input label="Date of birth" type="date" value={form.dateOfBirth} onChange={set('dateOfBirth')} />
          <Select label="Gender (optional)" value={form.gender} onChange={set('gender')}><option value="">Prefer not to say</option><option value="MALE">Male</option><option value="FEMALE">Female</option><option value="OTHER">Other</option></Select>
        </div>

        {!editing && (
          <fieldset className="space-y-4 rounded-xl border border-line p-4">
            <legend className="px-1 text-sm font-bold">Student login</legend>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Username" required value={form.username} onChange={set('username')} error={errors.username} autoComplete="off" />
              <Input label="Email (optional)" type="email" value={form.email} onChange={set('email')} error={errors.email} />
            </div>
            <div className="flex items-end gap-2">
              <div className="flex-1"><Input label="Temporary password" required value={form.password} onChange={set('password')} error={errors.password} autoComplete="off" className="font-mono" /></div>
              <Button type="button" variant="secondary" icon={RefreshCw} onClick={() => setForm((f) => ({ ...f, password: tempPassword() }))} aria-label="Generate password" />
            </div>
          </fieldset>
        )}
        {editing && <Input label="Email (optional)" type="email" value={form.email} onChange={set('email')} error={errors.email} />}

        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Guardian name" value={form.guardianName} onChange={set('guardianName')} />
          <Input label="Guardian phone" inputMode="numeric" maxLength={10} value={form.guardianPhone} onChange={set('guardianPhone')} error={errors.guardianPhone} hint="Contact info only. Guardians do not get a login." />
          <Input label="Address" value={form.address} onChange={set('address')} />
          <Input label="Admission date" type="date" value={form.admissionDate} onChange={set('admissionDate')} />
          <Select label="Status" value={form.status} onChange={set('status')}><option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option></Select>
          <Select label="Batch" value={form.batchId} onChange={set('batchId')} disabled={!form.standardId}><option value="">No batch</option>{batchOpts.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select>
        </div>

        <div>
          <p className="label">Subjects</p>
          {!form.standardId ? <p className="text-sm text-muted">Choose a standard to pick subjects.</p> : subjectOpts.length === 0 ? <p className="text-sm text-muted">No subjects for this standard. Add some in Settings.</p> : (
            <div className="flex flex-wrap gap-2">
              {subjectOpts.map((s) => (
                <button type="button" key={s.id} onClick={() => toggle(s.id)} aria-pressed={form.subjectIds.includes(s.id)}
                  className={`min-h-[44px] rounded-full border px-4 text-sm font-semibold transition ${form.subjectIds.includes(s.id) ? 'border-brand bg-brand-soft text-brand-ink' : 'border-line text-muted hover:bg-surface2'}`}>{s.name}</button>
              ))}
            </div>
          )}
        </div>
      </form>
    </Modal>
  );
}

export default function Students() {
  const toast = useToast();
  const navigate = useNavigate();
  const { params, setParams, page, pageSize, setPage, setPageSize, setFilter } = useListQuery();
  const search = params.get('search') || '';
  const standardId = params.get('standardId') || '';
  const batchId = params.get('batchId') || '';
  const status = params.get('status') || '';
  const [searchDraft, setSearchDraft] = useState(search);
  useEffect(() => setSearchDraft(search), [search]);
  const [form, setForm] = useState({ open: params.get('new') === '1', student: null });
  const [del, setDel] = useState(null);
  const [busy, setBusy] = useState(false);
  const q = useDebounced(search);

  const standards = useApi('/standards', { pageSize: MAX_PAGE_SIZE });
  const batches = useApi('/batches', { pageSize: MAX_PAGE_SIZE });
  const list = useApi('/students', { search: q || undefined, standardId: standardId || undefined, batchId: batchId || undefined, status: status || undefined, page, pageSize });
  useEffect(() => { if (list.data?.meta && list.data.meta.page !== page) setPage(list.data.meta.page); }, [list.data?.meta?.page, page, setPage]);

  const openForm = (student = null) => { setForm({ open: true, student }); if (params.get('new')) setParams((prev) => { const next = new URLSearchParams(prev); next.delete('new'); return next; }); };
  const closeForm = () => { setForm((f) => ({ ...f, open: false })); if (params.get('new')) setParams((prev) => { const next = new URLSearchParams(prev); next.delete('new'); return next; }); };
  const clearFilters = () => { setSearchDraft(''); setParams((prev) => { const next = new URLSearchParams(prev); ['search','standardId','batchId','status','page'].forEach((key) => next.delete(key)); return next; }); };

  const confirmDelete = async () => {
    setBusy(true);
    try { await api.delete(`/students/${del.id}`); toast.success(`${del.fullName} deleted`); setDel(null); list.reload(); }
    catch (e) { toast.error(errorMessage(e)); } finally { setBusy(false); }
  };

  const columns = [
    { key: 'name', header: 'Student', primary: true, render: (s) => (<div className="flex items-center gap-3"><Avatar name={s.fullName} imageUrl={s.profileImageUrl} size={36} /><div><p className="font-bold">{s.fullName}</p><p className="text-xs text-muted">{s.admissionNumber} · @{s.user.username}</p></div></div>) },
    { key: 'standard', header: 'Standard', render: (s) => s.standard.name },
    { key: 'batch', header: 'Batch', render: (s) => s.batches.map((b) => b.name).join(', ') || '—' },
    { key: 'subjects', header: 'Subjects', render: (s) => s.subjects.length },
    { key: 'status', header: 'Status', render: (s) => <StatusBadge status={s.status} /> },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-2xl font-extrabold">Students</h1><p className="text-sm text-muted">{list.data ? `${list.data.meta.total} student${list.data.meta.total === 1 ? '' : 's'}` : ' '}</p></div>
        <Button icon={Plus} onClick={() => openForm()}>Add student</Button>
      </div>

      <Card className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <SearchBar value={searchDraft} onChange={(v) => { setSearchDraft(v); setFilter('search', v); }} placeholder="Search name, number or username" className="sm:col-span-2 lg:col-span-1" />
        <Select aria-label="Standard" value={standardId} onChange={(e) => setFilter('standardId', e.target.value)}><option value="">All standards</option>{(standards.data?.data || []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select>
        <Select aria-label="Batch" value={batchId} onChange={(e) => setFilter('batchId', e.target.value)}><option value="">All batches</option>{(batches.data?.data || []).map((b) => <option key={b.id} value={b.id}>{b.name} ({b.standard.grade})</option>)}</Select>
        <Select aria-label="Status" value={status} onChange={(e) => setFilter('status', e.target.value)}><option value="">Any status</option><option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option></Select>
      </Card>

      <Card className="overflow-hidden">
        {list.error ? <ErrorState message={list.error} onRetry={list.reload} /> : list.loading && !list.data ? <SkeletonRows /> : list.data.data.length === 0 ? (
          <EmptyState icon={Users} title="No students found" hint="Try different filters, or add a student." action={<div className="flex gap-2"><Button variant="secondary" onClick={clearFilters}>Clear filters</Button><Button icon={Plus} onClick={() => openForm()}>Add student</Button></div>} />
        ) : (
          <>
            <Table columns={columns} rows={list.data.data} onRowClick={(s) => navigate(`/teacher/students/${s.id}`)}
              actions={(s) => (<>
                <Button as={Link} to={`/teacher/students/${s.id}`} variant="ghost" size="sm" icon={Eye} aria-label={`View ${s.fullName}`} />
                <Button variant="ghost" size="sm" icon={Pencil} aria-label={`Edit ${s.fullName}`} onClick={() => openForm(s)} />
                <Button variant="ghost" size="sm" icon={Trash2} className="text-bad" aria-label={`Delete ${s.fullName}`} onClick={() => setDel(s)} />
              </>)} />
            <Pagination meta={list.data.meta} onPage={setPage} onPageSize={setPageSize} />
          </>
        )}
      </Card>

      <StudentFormModal open={form.open} student={form.student} onClose={closeForm} onSaved={list.reload} />
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} onConfirm={confirmDelete} loading={busy} title="Delete student?"
        message={`This permanently deletes ${del?.fullName}, their login, attendance, homework and marks. This cannot be undone. To keep their history, set them to Inactive instead.`} />
    </div>
  );
}
