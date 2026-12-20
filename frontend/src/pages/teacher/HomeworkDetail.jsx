import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Paperclip, Eye, MessageSquare } from 'lucide-react';
import api, { errorMessage } from '../../api/client';
import { useApi } from '../../hooks/useApi';
import { Button, Card, Modal, Textarea, Table, StatusBadge, Badge, ErrorState, Skeleton, InlineError, Pagination, useToast } from '../../components/ui';
import { Celebrate } from '../../components/anim';
import { fmtDate, fmtDateTime } from '../../lib/format';
import { useListQuery } from '../../hooks/useListQuery';

export default function HomeworkDetail() {
  const { id } = useParams();
  const { page, pageSize, setPage, setPageSize } = useListQuery();
  const toast = useToast();
  const hw = useApi(`/homework/${id}`, { page, pageSize });
  const [target, setTarget] = useState(null);
  const [feedback, setFeedback] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [party, setParty] = useState(false);

  if (hw.error) return <ErrorState message={hw.error} onRetry={hw.reload} />;
  if (!hw.data) return <div className="space-y-4"><Skeleton className="h-28 w-full" /><Skeleton className="h-64 w-full" /></div>;
  const h = hw.data.data;
  const handed = h.submissionCount;

  const openReview = (s) => { setTarget(s); setFeedback(s.submission?.feedback || ''); setError(''); };
  const save = async () => {
    setBusy(true); setError('');
    try {
      await api.put(`/homework/${id}/review/${target.id}`, { feedback });
      toast.success('Marked as reviewed');
      const wasLast = h.reviewedCount >= h.studentsMeta.total - (target.state === 'REVIEWED' ? 0 : 1);
      setTarget(null); hw.reload();
      if (wasLast) setParty(true);
    } catch (e) { setError(errorMessage(e)); } finally { setBusy(false); }
  };

  const columns = [
    { key: 'name', header: 'Student', primary: true, render: (s) => <div><p className="font-bold">{s.fullName}</p><p className="text-xs text-muted">{s.admissionNumber}</p></div> },
    { key: 'state', header: 'Status', render: (s) => <StatusBadge status={s.state} /> },
    { key: 'at', header: 'Submitted', render: (s) => (s.submission ? fmtDateTime(s.submission.submittedAt) : '—') },
    { key: 'fb', header: 'Feedback', render: (s) => (s.submission?.feedback ? <Badge tone="ok">Given</Badge> : '—') },
  ];

  return (
    <div className="space-y-5">
      <Link to="/teacher/homework" className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink"><ArrowLeft className="h-4 w-4" /> Homework</Link>
      <Card className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div><h1 className="text-xl font-extrabold">{h.title}</h1><p className="text-sm text-muted">{h.subject.name} · {h.standard.name} · Due {fmtDate(h.dueDate)}</p></div>
          <Badge tone={handed === h.studentsMeta.total ? 'ok' : 'warn'}>{handed} of {h.studentsMeta.total} handed in</Badge>
        </div>
        {h.description && <p className="mt-3 whitespace-pre-wrap text-sm">{h.description}</p>}
        {h.attachmentUrl && <a href={h.attachmentUrl} target="_blank" rel="noreferrer" className="mt-3 inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-brand-ink hover:underline"><Paperclip className="h-4 w-4" /> Open attachment</a>}
      </Card>

      <Card className="overflow-hidden">
        <Table columns={columns} rows={h.students} actions={(s) => (
          s.submission
            ? <Button variant={s.state === 'REVIEWED' ? 'secondary' : 'primary'} size="sm" icon={s.state === 'REVIEWED' ? Eye : MessageSquare} onClick={() => openReview(s)}>{s.state === 'REVIEWED' ? 'View' : 'Review'}</Button>
            : <span className="text-xs text-muted">Waiting</span>
        )} />
        <Pagination meta={h.studentsMeta} onPage={setPage} onPageSize={setPageSize} />
      </Card>

      <Modal open={!!target} onClose={() => setTarget(null)} title={target ? `${target.fullName}'s work` : ''}
        footer={<><Button variant="secondary" onClick={() => setTarget(null)}>Close</Button><Button loading={busy} onClick={save}>{target?.state === 'REVIEWED' ? 'Update feedback' : 'Mark reviewed'}</Button></>}>
        {target?.submission && (
          <div className="space-y-4">
            <InlineError message={error} />
            <div className="rounded-xl bg-surface2 p-4 text-sm">
              <p className="mb-1 text-xs font-semibold text-muted">Submitted {fmtDateTime(target.submission.submittedAt)}{target.submission.status === 'LATE' ? ' (late)' : ''}</p>
              {target.submission.text ? <p className="whitespace-pre-wrap">{target.submission.text}</p> : <p className="text-muted">No written answer.</p>}
              {target.submission.fileUrl && <a href={target.submission.fileUrl} target="_blank" rel="noreferrer" className="mt-2 inline-flex min-h-[44px] items-center gap-2 font-semibold text-brand-ink hover:underline"><Paperclip className="h-4 w-4" /> Open attached file or link</a>}
            </div>
            <Textarea label="Feedback for the student" rows={3} value={feedback} onChange={(e) => setFeedback(e.target.value)} />
          </div>
        )}
      </Modal>
      <Celebrate show={party} message="All work reviewed!" onDone={() => setParty(false)} />
    </div>
  );
}
