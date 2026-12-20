import { useState } from 'react';
import { Trash2, Plus, Mail } from 'lucide-react';
import api, { errorMessage } from '../../api/client';
import { useApi } from '../../hooks/useApi';
import { useAuth } from '../../context/AuthContext';
import { Button, Card, Input, Select, Tabs, Badge, EmptyState, ErrorState, SkeletonRows, InlineError, ConfirmDialog, useToast } from '../../components/ui';
import { fmtDateTime } from '../../lib/format';
import { useListQuery } from '../../hooks/useListQuery';
import { Pagination } from '../../components/ui';
import { MAX_PAGE_SIZE } from '../../lib/constants';

export function PasswordForm() {
  const toast = useToast();
  const { clearMustChange } = useAuth();
  const [f, setF] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const v = {};
    if (!f.currentPassword) v.currentPassword = 'Enter your current password';
    if (f.newPassword.length < 8) v.newPassword = 'Use at least 8 characters';
    if (f.confirm !== f.newPassword) v.confirm = 'The passwords do not match';
    setErrors(v); setFormError('');
    if (Object.keys(v).length) return;
    setBusy(true);
    try {
      await api.post('/auth/change-password', { currentPassword: f.currentPassword, newPassword: f.newPassword });
      toast.success('Password updated'); clearMustChange(); setF({ currentPassword: '', newPassword: '', confirm: '' });
    } catch (err) { setFormError(errorMessage(err)); } finally { setBusy(false); }
  };

  return (
    <form onSubmit={submit} className="max-w-md space-y-4" noValidate>
      <InlineError message={formError} />
      <Input label="Current password" type="password" autoComplete="current-password" value={f.currentPassword} onChange={set('currentPassword')} error={errors.currentPassword} />
      <Input label="New password" type="password" autoComplete="new-password" value={f.newPassword} onChange={set('newPassword')} error={errors.newPassword} hint="At least 8 characters" />
      <Input label="Confirm new password" type="password" autoComplete="new-password" value={f.confirm} onChange={set('confirm')} error={errors.confirm} />
      <Button type="submit" loading={busy}>Update password</Button>
    </form>
  );
}

function ProfileTab() {
  const toast = useToast();
  const { user } = useAuth();
  const [name, setName] = useState(user.name);
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const save = async (e) => {
    e.preventDefault();
    setBusy(true); setError('');
    try { await api.put('/auth/profile', { fullName: name, phone }); toast.success('Profile saved. Your name updates everywhere the next time you sign in.'); }
    catch (err) { setError(errorMessage(err)); } finally { setBusy(false); }
  };

  return (
    <form onSubmit={save} className="max-w-md space-y-4">
      <InlineError message={error} />
      <Input label="Full name" value={name} onChange={(e) => setName(e.target.value)} />
      <Input label="Phone (optional)" inputMode="numeric" maxLength={10} value={phone} onChange={(e) => setPhone(e.target.value)} />
      <Input label="Username" value={user.username} disabled />
      <Input label="Email" value={user.email || ''} disabled />
      <Button type="submit" loading={busy}>Save profile</Button>
    </form>
  );
}

function Catalog() {
  const toast = useToast();
  const { params, setFilter, page, pageSize, setPage, setPageSize } = useListQuery();
  const std = params.get('standardId') || '';
  const standards = useApi('/standards', { pageSize: MAX_PAGE_SIZE });
  const subjects = useApi('/subjects', { standardId: std || undefined, page, pageSize });
  const batches = useApi('/batches', { standardId: std || undefined, page, pageSize });
  const [subject, setSubject] = useState('');
  const [batch, setBatch] = useState('');
  const [del, setDel] = useState(null);
  const [error, setError] = useState('');

  const add = async (kind, name, reset) => {
    setError('');
    if (!std) return setError('Choose a standard first');
    if (name.trim().length < 2) return setError('Enter a name');
    try { await api.post(`/${kind}`, { name: name.trim(), standardId: std }); reset(''); (kind === 'subjects' ? subjects : batches).reload(); toast.success('Added'); }
    catch (e) { setError(errorMessage(e)); }
  };
  const remove = async () => {
    try { await api.delete(`/${del.kind}/${del.id}`); setDel(null); (del.kind === 'subjects' ? subjects : batches).reload(); toast.success('Removed'); }
    catch (e) { toast.error(errorMessage(e)); }
  };

  const List = ({ kind, result }) => (
    <ul className="mt-3 divide-y divide-line">
      {(result?.data || []).length === 0 && <li className="py-3 text-sm text-muted">{std ? 'None for this standard yet.' : 'None yet.'}</li>}
      {(result?.data || []).map((r) => (
        <li key={r.id} className="flex items-center justify-between gap-2 py-2"><span className="text-sm font-semibold">{r.name} <Badge>Std {r.standard.grade}</Badge>{kind === 'batches' && <span className="ml-2 text-xs text-muted">{r._count.enrollments} students</span>}</span>
          <Button variant="ghost" size="sm" icon={Trash2} className="text-bad" aria-label={`Remove ${r.name}`} onClick={() => setDel({ kind, id: r.id, name: r.name })} /></li>
      ))}
    </ul>
  );

  if (standards.error) return <ErrorState message={standards.error} onRetry={standards.reload} />;
  return (
    <div className="space-y-4">
      <InlineError message={error} />
      <Select label="Standard" value={std} onChange={(e) => setFilter('standardId', e.target.value)} className="sm:max-w-xs" hint="Subjects and batches belong to a standard"><option value="">All standards</option>{(standards.data?.data || []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5"><h3 className="font-bold">Subjects</h3>
          <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); add('subjects', subject, setSubject); }}><Input aria-label="New subject" placeholder="e.g. Computer Science" value={subject} onChange={(e) => setSubject(e.target.value)} /><Button type="submit" icon={Plus} aria-label="Add subject" /></form>
          {subjects.data ? <><List kind="subjects" result={subjects.data} /><Pagination meta={subjects.data.meta} onPage={setPage} onPageSize={setPageSize} /></> : <SkeletonRows rows={3} />}</Card>
        <Card className="p-5"><h3 className="font-bold">Batches</h3>
          <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); add('batches', batch, setBatch); }}><Input aria-label="New batch" placeholder="e.g. Evening Batch" value={batch} onChange={(e) => setBatch(e.target.value)} /><Button type="submit" icon={Plus} aria-label="Add batch" /></form>
          {batches.data ? <><List kind="batches" result={batches.data} /><Pagination meta={batches.data.meta} onPage={setPage} onPageSize={setPageSize} /></> : <SkeletonRows rows={3} />}</Card>
      </div>
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} onConfirm={remove} confirmLabel="Remove" title={`Remove ${del?.name}?`} message="It will no longer be offered for new classes, homework or students. Existing records are kept." />
    </div>
  );
}

function Enquiries() {
  const toast = useToast();
  const { page, pageSize, setPage, setPageSize } = useListQuery();
  const list = useApi('/contact', { page, pageSize });
  const remove = async (id) => { try { await api.delete(`/contact/${id}`); list.reload(); } catch (e) { toast.error(errorMessage(e)); } };
  if (list.error) return <ErrorState message={list.error} onRetry={list.reload} />;
  if (!list.data) return <SkeletonRows rows={3} />;
  if (!list.data.data.length) return <EmptyState icon={Mail} title="No enquiries yet" hint="Messages sent from the contact form on your home page appear here." />;
  return (
    <div className="space-y-3">
      <ul className="space-y-3">
      {list.data.data.map((m) => (
        <Card key={m.id} className="p-4">
          <div className="flex items-start justify-between gap-3">
            <div><p className="font-bold">{m.name}</p><a href={`mailto:${m.email}`} className="text-sm font-semibold text-brand-ink hover:underline">{m.email}</a></div>
            <div className="flex items-center gap-2"><span className="text-xs text-muted">{fmtDateTime(m.createdAt)}</span><Button variant="ghost" size="sm" icon={Trash2} className="text-bad" aria-label="Delete message" onClick={() => remove(m.id)} /></div>
          </div>
          <p className="mt-2 whitespace-pre-wrap text-sm">{m.message}</p>
        </Card>
      ))}
      </ul>
      <Pagination meta={list.data.meta} onPage={setPage} onPageSize={setPageSize} />
    </div>
  );
}

export default function Settings() {
  const [tab, setTab] = useState('profile');
  return (
    <div className="space-y-5">
      <div><h1 className="text-2xl font-extrabold">Settings</h1><p className="text-sm text-muted">Your profile, password, subjects, batches and enquiries.</p></div>
      <Tabs value={tab} onChange={setTab} tabs={[{ value: 'profile', label: 'Profile' }, { value: 'password', label: 'Password' }, { value: 'catalog', label: 'Subjects & batches' }, { value: 'enquiries', label: 'Enquiries' }]} />
      {tab === 'profile' && <Card className="p-5"><ProfileTab /></Card>}
      {tab === 'password' && <Card className="p-5"><PasswordForm /></Card>}
      {tab === 'catalog' && <Catalog />}
      {tab === 'enquiries' && <Enquiries />}
    </div>
  );
}
