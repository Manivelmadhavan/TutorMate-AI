import { useRef, useState } from 'react';
import { Camera, Check } from 'lucide-react';
import api, { errorMessage } from '../../api/client';
import { useApi } from '../../hooks/useApi';
import { Card, Avatar, Badge, Button, ErrorState, Skeleton, useToast } from '../../components/ui';
import { PasswordForm } from '../teacher/Settings';

function Row({ label, value }) {
  return <div className="flex justify-between gap-4 border-b border-line py-2.5 text-sm last:border-0"><dt className="text-muted">{label}</dt><dd className="text-right font-semibold">{value || '—'}</dd></div>;
}

export default function Profile() {
  const res = useApi('/me/profile');
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState(null);
  const inputRef = useRef(null);
  const toast = useToast();
  if (res.error) return <ErrorState message={res.error} onRetry={res.reload} />;
  if (!res.data) return <div className="space-y-4"><Skeleton className="h-28 w-full" /><Skeleton className="h-64 w-full" /></div>;
  const p = res.data.data;
  const imageUrl = preview?.url || p.profileImageUrl;
  const saveAvatar = async (file, avatar) => {
    setSaving(true);
    try {
      let data;
      if (file) {
        const body = new FormData(); body.append('file', file);
        ({ data } = await api.put('/me/profile/avatar', body));
      } else ({ data } = await api.put('/me/profile/avatar', { avatar }));
      res.setData((current) => ({ ...current, data: { ...current.data, profileImageUrl: data.data.profileImageUrl } }));
      setPreview(null);
      toast.success('Profile picture updated');
    } catch (e) { toast.error(errorMessage(e)); }
    finally { setSaving(false); }
  };

  return (
    <div className="space-y-5">
      <div><h1 className="text-2xl font-extrabold">Profile</h1><p className="text-sm text-muted">Your details and password.</p></div>
      <Card className="flex flex-wrap items-center gap-4 p-5">
        <Avatar name={p.fullName} imageUrl={imageUrl} size={72} />
        <div className="min-w-0 flex-1"><h2 className="text-xl font-extrabold">{p.fullName}</h2><p className="mt-1 text-xs text-muted">Choose a photo or a friendly avatar.</p></div>
        <input ref={inputRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="hidden" onChange={(e) => { const file = e.target.files?.[0]; if (!file) return; if (file.size > 5 * 1024 * 1024) { toast.error('Choose an image smaller than 5 MB'); e.target.value = ''; return; } setPreview({ url: URL.createObjectURL(file), file }); }} />
        <Button variant="secondary" icon={Camera} onClick={() => inputRef.current?.click()}>Upload photo</Button>
        <div className="flex items-center gap-1.5" aria-label="Choose an avatar">{['avatar-1','avatar-2','avatar-3','avatar-4','avatar-5','avatar-6'].map((avatar) => <button key={avatar} type="button" title={`Choose ${avatar.replace('-', ' ')}`} aria-label={`Choose ${avatar.replace('-', ' ')}`} disabled={saving} onClick={() => saveAvatar(null, avatar)} className="rounded-full p-0.5 ring-offset-2 focus:outline-none focus:ring-2 focus:ring-brand"><Avatar name={p.fullName} imageUrl={avatar} size={34} />{p.profileImageUrl === avatar && <Check className="sr-only" />}</button>)}</div>
        {preview && <div className="flex w-full items-center justify-end gap-2"><Button variant="ghost" onClick={() => { URL.revokeObjectURL(preview.url); setPreview(null); }}>Cancel</Button><Button loading={saving} onClick={() => saveAvatar(preview.file)}>Save photo</Button></div>}
      </Card>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5"><h2 className="mb-2 font-bold">Details</h2><dl>
          <Row label="Username" value={p.username} /><Row label="Email" value={p.email} /><Row label="School" value={p.schoolName} />
          <Row label="Batch" value={p.batches.join(', ')} /><Row label="Guardian" value={p.guardianName} /><Row label="Guardian phone" value={p.guardianPhone} />
        </dl>
          <p className="mb-2 mt-4 text-sm font-bold">Subjects</p>
          <div className="flex flex-wrap gap-2">{p.subjects.length ? p.subjects.map((s) => <Badge key={s} tone="brand">{s}</Badge>) : <span className="text-sm text-muted">None yet</span>}</div>
          <p className="mt-4 text-xs text-muted">To change these details, ask your teacher.</p>
        </Card>
        <Card className="p-5"><h2 className="mb-3 font-bold">Change password</h2><PasswordForm /></Card>
      </div>
    </div>
  );
}
