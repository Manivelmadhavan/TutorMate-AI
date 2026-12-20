import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Award, Gift } from 'lucide-react';
import api, { errorMessage } from '../../api/client';
import { useApi } from '../../hooks/useApi';
import { MAX_PAGE_SIZE } from '../../lib/constants';
import { Pagination } from '../../components/ui/Pagination';
import { Avatar, Button, Card, EmptyState, ErrorState, Select, SkeletonRows, useToast } from '../../components/ui';

export default function Leaderboard() {
  const [params, setParams] = useSearchParams();
  const standardId = params.get('standardId') || '';
  const page = Math.max(1, Number(params.get('page')) || 1);
  const pageSize = Math.min(MAX_PAGE_SIZE, Math.max(1, Number(params.get('pageSize')) || 10));
  const standards = useApi('/standards', { pageSize: MAX_PAGE_SIZE });
  const board = useApi('/game/leaderboard', { standardId: standardId || undefined, page, pageSize }, { enabled: !!standardId });
  const toast = useToast();
  const award = async (student) => {
    const reason = window.prompt(`Reason for rewarding ${student.fullName}:`);
    if (!reason?.trim()) return;
    const raw = window.prompt('How many points? Enter a whole number from 1 to 10000.');
    const points = Number(raw);
    if (!Number.isInteger(points) || points < 1 || points > 10000) return toast.error('Enter a whole number from 1 to 10000');
    try { await api.post(`/game/students/${student.id}/bonus`, { reason: reason.trim(), points }); toast.success(`${points} points awarded`); board.reload(); }
    catch (e) { toast.error(errorMessage(e)); }
  };
  return <div className="space-y-5">
    <header><p className="text-xs font-extrabold uppercase tracking-[.18em] text-brand">Class engagement</p><h1 className="text-2xl font-extrabold">Leaderboard</h1><p className="text-sm text-muted">Students are ranked by points earned. Shop purchases do not change rank.</p></header>
    <Card className="p-4"><Select aria-label="Choose standard" value={standardId} onChange={(e) => setParams((p) => { const n = new URLSearchParams(p); n.set('standardId', e.target.value); n.set('page', '1'); return n; })}><option value="">Choose a standard</option>{(standards.data?.data || []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Card>
    <Card className="overflow-hidden p-0">{board.error ? <ErrorState message={board.error} onRetry={board.reload} /> : !standardId ? <EmptyState icon={Award} title="Choose a standard" hint="View the leaderboard for one class at a time." /> : !board.data ? <SkeletonRows /> : board.data.data.length === 0 ? <EmptyState icon={Award} title="No students in this standard" /> : <><div className="grid grid-cols-[3.5rem_minmax(0,1fr)_6.5rem_6rem] gap-3 border-b border-line bg-surface2 px-4 py-3 text-xs font-bold uppercase tracking-wide text-muted"><span>Rank</span><span>Student</span><span className="text-right">Points</span><span /></div><div className="divide-y divide-line">{board.data.data.map((s) => <div key={s.id} className="grid min-h-16 grid-cols-[3.5rem_minmax(0,1fr)_6.5rem_6rem] items-center gap-3 px-4 py-2"><b className="text-center text-brand">#{s.rank}</b><div className="flex min-w-0 items-center gap-3"><Avatar name={s.fullName} imageUrl={s.profileImageUrl} size={40} /><span className="truncate font-bold">{s.fullName}</span></div><b className="text-right">{s.earned.toLocaleString()}</b><Button variant="secondary" size="sm" icon={Gift} onClick={() => award(s)}>Bonus</Button></div>)}</div><Pagination meta={board.data.meta} onPage={(n) => setParams((p) => { const next = new URLSearchParams(p); next.set('page', String(n)); return next; })} onPageSize={(n) => setParams((p) => { const next = new URLSearchParams(p); next.set('page', '1'); next.set('pageSize', String(n)); return next; })} /></>}</Card>
  </div>;
}
