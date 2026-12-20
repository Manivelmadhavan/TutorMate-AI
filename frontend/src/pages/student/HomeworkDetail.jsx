import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Paperclip, Send, Upload, MessageSquare } from 'lucide-react';
import api, { assetUrl, errorMessage, uploadFile } from '../../api/client';
import { useApi } from '../../hooks/useApi';
import { Button, Card, Input, Textarea, StatusBadge, ErrorState, Skeleton, InlineError, useToast } from '../../components/ui';
import { CheckPop, Celebrate } from '../../components/anim';
import { fmtDate, fmtDateTime } from '../../lib/format';

export default function HomeworkDetail() {
  const { id } = useParams();
  const toast = useToast();
  const hw = useApi(`/me/homework/${id}`);
  const [text, setText] = useState('');
  const [fileUrl, setFileUrl] = useState('');
  const [fileName, setFileName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [done, setDone] = useState(false);
  const [party, setParty] = useState(false);

  const h = hw.data?.data;
  useEffect(() => {
    if (!h?.submission) return;
    setText(h.submission.text || ''); setFileUrl(h.submission.fileUrl || '');
    // Celebrate once when a homework has been reviewed.
    if (h.submission.status === 'REVIEWED' && !sessionStorage.getItem(`tm_reviewed_${h.id}`)) {
      sessionStorage.setItem(`tm_reviewed_${h.id}`, '1'); setParty(true);
    }
  }, [h?.id, h?.submission?.status]); // eslint-disable-line react-hooks/exhaustive-deps

  if (hw.error) return <div className="space-y-4"><Link to="/student/homework" className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-muted"><ArrowLeft className="h-4 w-4" /> Homework</Link><ErrorState message={hw.error} onRetry={hw.reload} /></div>;
  if (!h) return <div className="space-y-4"><Skeleton className="h-28 w-full" /><Skeleton className="h-64 w-full" /></div>;

  const reviewed = h.submission?.status === 'REVIEWED';
  const onFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true); setError('');
    try { const r = await uploadFile(file); setFileUrl(r.url); setFileName(r.name); }
    catch (err) { setError(errorMessage(err)); } finally { setUploading(false); e.target.value = ''; }
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!text.trim() && !fileUrl.trim()) return setError('Write your answer, or attach a file or link');
    setBusy(true); setError('');
    try { await api.post(`/me/homework/${id}/submit`, { text, fileUrl }); setDone(true); hw.reload(); toast.success('Homework handed in'); }
    catch (err) { setError(errorMessage(err)); } finally { setBusy(false); }
  };

  return (
    <div className="space-y-5">
      <Link to="/student/homework" className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink"><ArrowLeft className="h-4 w-4" /> Homework</Link>
      <Card className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div><h1 className="text-xl font-extrabold">{h.title}</h1><p className="text-sm text-muted">{h.subject} · Due {fmtDate(h.dueDate)}</p></div>
          <StatusBadge status={h.state} />
        </div>
        {h.description ? <p className="mt-3 whitespace-pre-wrap text-sm">{h.description}</p> : <p className="mt-3 text-sm text-muted">No extra instructions.</p>}
        {h.attachmentUrl && <a href={assetUrl(h.attachmentUrl)} target="_blank" rel="noreferrer" className="mt-3 inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-brand-ink hover:underline"><Paperclip className="h-4 w-4" /> Open attachment</a>}
      </Card>

      {h.submission?.feedback && (
        <Card className="border-ok/40 bg-ok-soft p-5">
          <h2 className="mb-1 flex items-center gap-2 font-bold text-ok"><MessageSquare className="h-4 w-4" aria-hidden /> Teacher's feedback</h2>
          <p className="whitespace-pre-wrap text-sm">{h.submission.feedback}</p>
        </Card>
      )}

      <Card className="p-5">
        <h2 className="mb-1 font-bold">{h.submission ? 'Your submission' : 'Hand in your work'}</h2>
        {h.submission && <p className="mb-3 text-xs text-muted">Handed in {fmtDateTime(h.submission.submittedAt)}{h.submission.status === 'LATE' ? ' (late)' : ''}</p>}
        {reviewed ? (
          <div className="space-y-2 text-sm">
            {h.submission.text && <p className="whitespace-pre-wrap rounded-xl bg-surface2 p-4">{h.submission.text}</p>}
            {h.submission.fileUrl && <a href={assetUrl(h.submission.fileUrl)} target="_blank" rel="noreferrer" className="inline-flex min-h-[44px] items-center gap-2 font-semibold text-brand-ink hover:underline"><Paperclip className="h-4 w-4" /> Your attached file</a>}
            <p className="text-muted">This homework has been reviewed, so it can no longer be changed.</p>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-4" noValidate>
            <InlineError message={error} />
            <Textarea label="Your answer" rows={5} value={text} onChange={(e) => setText(e.target.value)} />
            <div>
              <p className="label">Attach a file or link</p>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input aria-label="File link" placeholder="Paste a link, or upload a file" value={fileUrl} onChange={(e) => { setFileUrl(e.target.value); setFileName(''); }} />
                <label className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-line bg-surface px-4 text-sm font-semibold hover:bg-surface2"><Upload className="h-4 w-4" aria-hidden /> {uploading ? 'Uploading…' : 'Upload'}<input type="file" className="sr-only" accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,.txt" onChange={onFile} disabled={uploading} /></label>
              </div>
              {fileName && <p className="mt-1 text-xs font-semibold text-ok">Attached: {fileName}</p>}
            </div>
            <Button type="submit" icon={Send} loading={busy}>{h.submission ? 'Update submission' : 'Hand in'}</Button>
          </form>
        )}
      </Card>
      <CheckPop show={done} message="Handed in!" onDone={() => setDone(false)} />
      <Celebrate show={party} message="Homework reviewed!" onDone={() => setParty(false)} />
    </div>
  );
}
