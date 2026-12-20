import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Pencil, KeyRound, Trash2, Copy } from 'lucide-react';
import api, { errorMessage } from '../../api/client';
import { useApi } from '../../hooks/useApi';
import { Button, Card, Avatar, StatusBadge, Tabs, Modal, ConfirmDialog, ErrorState, Skeleton, Badge, useToast } from '../../components/ui';
import StudentReportView from '../../components/StudentReportView';
import { StudentFormModal } from './Students';
import { fmtDate, fmtDateTime } from '../../lib/format';
import { useListQuery } from '../../hooks/useListQuery';

function Row({ label, value }) {
  return (
    <div className="flex justify-between gap-4 border-b border-line py-2.5 text-sm last:border-0">
      <dt className="text-muted">{label}</dt><dd className="text-right font-semibold">{value || '—'}</dd>
    </div>
  );
}

export default function StudentDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [tab, setTab] = useState('profile');
  const [edit, setEdit] = useState(false);
  const [del, setDel] = useState(false);
  const [pw, setPw] = useState(null);
  const [busy, setBusy] = useState(false);
  const { page, pageSize, setPage, setPageSize } = useListQuery();
  const student = useApi(`/students/${id}`);
  const report = useApi(`/reports/students/${id}`, { page, pageSize }, { enabled: tab === 'progress' });

  if (student.error) return <ErrorState message={student.error} onRetry={student.reload} />;
  if (!student.data) return <div className="space-y-4"><Skeleton className="h-24 w-full" /><Skeleton className="h-72 w-full" /></div>;
  const s = student.data.data;

  const resetPassword = async () => {
    setBusy(true);
    try { const { data } = await api.post(`/students/${id}/reset-password`); setPw(data.temporaryPassword); }
    catch (e) { toast.error(errorMessage(e)); } finally { setBusy(false); }
  };
  const remove = async () => {
    setBusy(true);
    try { await api.delete(`/students/${id}`); toast.success('Student deleted'); navigate('/teacher/students', { replace: true }); }
    catch (e) { toast.error(errorMessage(e)); setBusy(false); }
  };

  return (
    <div className="space-y-5">
      <Link to="/teacher/students" className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink"><ArrowLeft className="h-4 w-4" /> Students</Link>

      <Card className="flex flex-wrap items-center justify-between gap-4 p-5">
        <div className="flex items-center gap-4">
          <Avatar name={s.fullName} imageUrl={s.profileImageUrl} size={56} />
          <div><h1 className="text-xl font-extrabold">{s.fullName}</h1><p className="text-sm text-muted">{s.admissionNumber} · {s.standard.name}</p></div>
          <StatusBadge status={s.status} />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" icon={KeyRound} onClick={resetPassword} loading={busy}>Reset password</Button>
          <Button variant="secondary" icon={Pencil} onClick={() => setEdit(true)}>Edit</Button>
          <Button variant="ghost" icon={Trash2} className="text-bad" onClick={() => setDel(true)}>Delete</Button>
        </div>
      </Card>

      <Tabs value={tab} onChange={setTab} tabs={[{ value: 'profile', label: 'Profile' }, { value: 'progress', label: 'Progress' }]} />

      {tab === 'profile' && (
        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="p-5"><h3 className="mb-2 font-bold">Student</h3><dl>
            <Row label="School" value={s.schoolName} /><Row label="Date of birth" value={s.dateOfBirth && fmtDate(s.dateOfBirth)} />
            <Row label="Gender" value={s.gender && s.gender.charAt(0) + s.gender.slice(1).toLowerCase()} /><Row label="Admitted" value={fmtDate(s.admissionDate)} />
            <Row label="Batch" value={s.batches.map((b) => b.name).join(', ')} />
          </dl></Card>
          <Card className="p-5"><h3 className="mb-2 font-bold">Login and contact</h3><dl>
            <Row label="Username" value={s.user.username} /><Row label="Email" value={s.user.email} />
            <Row label="Last login" value={s.user.lastLoginAt ? fmtDateTime(s.user.lastLoginAt) : 'Never'} />
            <Row label="Guardian" value={s.guardianName} /><Row label="Guardian phone" value={s.guardianPhone} /><Row label="Address" value={s.address} />
          </dl></Card>
          <Card className="p-5">
            <h3 className="mb-3 font-bold">Subjects</h3>
            <div className="mb-5 flex flex-wrap gap-2">{s.subjects.length ? s.subjects.map((x) => <Badge key={x.id} tone="brand">{x.name}</Badge>) : <span className="text-sm text-muted">None selected</span>}</div>
            <h3 className="mb-2 font-bold">Snapshot</h3>
            <dl>
              <Row label="Attendance" value={s.summary.attendancePct == null ? null : `${s.summary.attendancePct}%`} />
              <Row label="Homework handed in" value={`${s.summary.homeworkSubmitted} of ${s.summary.homeworkAssigned}`} />
              <Row label="Average marks" value={s.summary.avgMarks == null ? null : `${s.summary.avgMarks}%`} />
            </dl>
          </Card>
        </div>
      )}

      {tab === 'progress' && (report.error ? <ErrorState message={report.error} onRetry={report.reload} /> : !report.data ? <Skeleton className="h-96 w-full" /> : <StudentReportView report={report.data.data} onMarksPage={setPage} onMarksPageSize={setPageSize} />)}

      <StudentFormModal open={edit} student={s} onClose={() => setEdit(false)} onSaved={student.reload} />
      <ConfirmDialog open={del} onClose={() => setDel(false)} onConfirm={remove} loading={busy} title="Delete student?" message={`This permanently deletes ${s.fullName}, their login, attendance, homework and marks. To keep their history, set them to Inactive instead.`} />
      <Modal open={!!pw} onClose={() => setPw(null)} title="New temporary password" size="sm" footer={<Button onClick={() => setPw(null)}>Done</Button>}>
        <p className="mb-3 text-sm text-muted">Give this to {s.fullName}. They will be asked to change it. It is shown only once.</p>
        <p className="rounded-xl bg-surface2 p-4 text-center font-mono text-lg font-bold">{pw}</p>
        <Button variant="secondary" size="sm" icon={Copy} className="mt-3" onClick={() => { navigator.clipboard?.writeText(pw); toast.success('Copied'); }}>Copy</Button>
      </Modal>
    </div>
  );
}
