import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Trophy, Sparkles } from 'lucide-react';
import api, { errorMessage } from '../../api/client';
import { useApi } from '../../hooks/useApi';
import { MAX_PAGE_SIZE } from '../../lib/constants';
import { Pagination } from '../../components/ui/Pagination';
import { Avatar, Button, Card, EmptyState, ErrorState, Skeleton } from '../../components/ui';
import { useToast } from '../../components/ui';
import AvatarCharacter from '../../components/AvatarCharacter';
import { Celebrate } from '../../components/anim';

const cats = ['HAT', 'OUTFIT', 'SHOES'];
const labels = { HAT: 'Hats', OUTFIT: 'Outfits', SHOES: 'Shoes' };
function Bar({ label, value, total, color }) { return <div><div className="mb-1 flex justify-between text-xs"><span>{label}</span><b>{value} pts</b></div><div className="h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full" style={{ width: `${total ? Math.min(100, value / total * 100) : 0}%`, background: color }} /></div></div>; }

export default function Rewards() {
  const [searchParams, setSearchParams] = useSearchParams();
  const boardPage = Math.max(1, Number(searchParams.get('page')) || 1);
  const boardPageSize = Math.min(MAX_PAGE_SIZE, Math.max(1, Number(searchParams.get('pageSize')) || 10));
  const board = useApi('/me/game/leaderboard', { page: boardPage, pageSize: boardPageSize });
  const shop = useApi('/me/game/shop');
  const toast = useToast();
  const [cat, setCat] = useState('HAT');
  const [selected, setSelected] = useState(null);
  const [view, setView] = useState('CUSTOMIZE');
  const [busy, setBusy] = useState(false);
  const [celebrate, setCelebrate] = useState(false);
  const [nickname, setNickname] = useState('');
  const [savingName, setSavingName] = useState(false);
  const rankCelebrated = useRef(false);
  const items = shop.data?.data || [];
  const summary = shop.data?.summary;
  const avatar = shop.data?.avatar;
  const equippedIds = { HAT: avatar?.equippedHatId, OUTFIT: avatar?.equippedOutfitId, SHOES: avatar?.equippedShoesId };
  const selectedItem = items.find((i) => i.id === selected);
  const byId = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const look = { hat: byId.get(selectedItem?.category === 'HAT' ? selectedItem.id : equippedIds.HAT), outfit: byId.get(selectedItem?.category === 'OUTFIT' ? selectedItem.id : equippedIds.OUTFIT), shoes: byId.get(selectedItem?.category === 'SHOES' ? selectedItem.id : equippedIds.SHOES) };

  const act = async () => {
    if (!selectedItem || busy) return;
    setBusy(true);
    try {
      if (!selectedItem.owned) {
        await api.post(`/me/game/shop/${selectedItem.id}/buy`);
        const slot = { HAT: 'hatId', OUTFIT: 'outfitId', SHOES: 'shoesId' }[selectedItem.category];
        await api.put('/me/game/avatar', { [slot]: selectedItem.id });
        toast.success(`Bought ${selectedItem.name}!`);
        setCelebrate(true);
      } else {
        const slot = { HAT: 'hatId', OUTFIT: 'outfitId', SHOES: 'shoesId' }[selectedItem.category];
        await api.put('/me/game/avatar', { [slot]: selectedItem.equipped ? null : selectedItem.id });
        toast.success(selectedItem.equipped ? 'Item taken off' : `${selectedItem.name} equipped`);
      }
      shop.reload(); board.reload();
    } catch (e) { toast.error(errorMessage(e)); }
    finally { setBusy(false); }
  };
  const action = !selectedItem ? 'Choose an item' : selectedItem.owned ? (selectedItem.equipped ? 'Take off' : 'Wear') : selectedItem.affordable ? `Buy for ${selectedItem.price} pts` : `Need ${selectedItem.price - (summary?.spendable || 0)} more pts`;

  useEffect(() => {
    if (board.data?.you?.rank === 1 && !rankCelebrated.current && !sessionStorage.getItem('tm_rewards_rank1')) {
      rankCelebrated.current = true;
      sessionStorage.setItem('tm_rewards_rank1', '1');
      setCelebrate(true);
    }
  }, [board.data]);

  return <div className="space-y-5">
    <header><p className="text-xs font-extrabold uppercase tracking-[.18em] text-brand">Your rewards</p><h1 className="text-3xl font-extrabold">Play. Learn. Level up.</h1><p className="text-sm text-muted">Earn points in class and make your avatar your own.</p></header>
    <div className="grid grid-cols-2 rounded-2xl bg-surface2 p-1 sm:hidden"><button className={`min-h-11 rounded-xl font-bold ${view === 'LEADERBOARD' ? 'bg-surface shadow-sm' : ''}`} onClick={() => setView('LEADERBOARD')}>Leaderboard</button><button className={`min-h-11 rounded-xl font-bold ${view === 'CUSTOMIZE' ? 'bg-surface shadow-sm' : ''}`} onClick={() => setView('CUSTOMIZE')}>Customize</button></div>
    <div className="grid gap-5 xl:grid-cols-[.92fr_1.08fr]">
      <Card className={`p-4 sm:p-6 ${view !== 'LEADERBOARD' ? 'hidden sm:block' : ''}`}>
        <div className="mb-4 flex items-center justify-between"><div><p className="text-xs font-bold uppercase tracking-widest text-muted">Your standard</p><h2 className="text-2xl font-extrabold">Leaderboard</h2></div><Trophy className="h-6 w-6 text-brand" /></div>
        <div className="mb-2 grid grid-cols-[2.5rem_minmax(0,1fr)_5.5rem] gap-3 px-3 text-xs font-bold uppercase tracking-wide text-muted"><span>Rank</span><span>Student</span><span className="text-right">Points</span></div>
        {board.error ? <ErrorState message={board.error} onRetry={board.reload} /> : !board.data ? <Skeleton className="h-72 w-full" /> : board.data.data.length < 1 ? <EmptyState icon={Trophy} title="No classmates ranked yet" hint="Points will appear when your class starts earning." /> : <><div className="space-y-2">{board.data.data.map((r) => <div key={r.id} className={`grid min-h-16 grid-cols-[2.5rem_minmax(0,1fr)_5.5rem] items-center gap-3 rounded-xl border px-3 ${r.isYou ? 'border-brand bg-brand-soft' : 'border-line bg-surface'}`}><span className="text-center font-extrabold text-brand">{r.rank}</span><div className="flex min-w-0 items-center gap-3"><Avatar name={r.fullName} imageUrl={r.profileImageUrl} size={42} /><span className="min-w-0 truncate font-bold">{r.isYou ? `${r.fullName} (you)` : r.fullName}</span></div><span className="text-right font-extrabold">{r.earned.toLocaleString()} <span className="text-xs font-semibold text-muted">pts</span></span></div>)}</div><Pagination meta={board.data.meta} onPage={(page) => setSearchParams((p) => { const next = new URLSearchParams(p); next.set('page', String(page)); return next; })} onPageSize={(pageSize) => setSearchParams((p) => { const next = new URLSearchParams(p); next.set('page', '1'); next.set('pageSize', String(pageSize)); return next; })} /></>}
      </Card>
      <div className={`grid gap-4 lg:grid-cols-[.82fr_1.18fr] ${view !== 'CUSTOMIZE' ? 'hidden sm:grid' : ''}`}>
        <div className="space-y-4">
          <Card className="bg-[#0e2748] p-5 text-white"><div className="mb-3 flex items-center justify-between"><div><p className="text-xs font-bold uppercase tracking-wider text-sky-200">Points to spend</p><p className="text-3xl font-extrabold">{shop.error ? '—' : summary?.spendable ?? '…'}</p></div><div className="rounded-xl bg-amber-300/15 p-2 text-amber-300"><Sparkles /></div></div><div className="mb-4 flex gap-3 text-xs text-sky-100"><span>Earned <b className="text-white">{summary?.earned ?? '—'}</b></span><span>Spent <b className="text-white">{summary?.spent ?? '—'}</b></span></div>{summary && <div className="space-y-3"><Bar label="Attendance" value={summary.breakdown.attendance} total={summary.earned} color="#38bdf8"/><Bar label="Homework" value={summary.breakdown.homework} total={summary.earned} color="#ffc845"/><Bar label="Tests" value={summary.breakdown.tests} total={summary.earned} color="#a3e635"/></div>}</Card>
          <Card className="p-4"><h3 className="mb-2 font-extrabold">How points are earned</h3><ul className="space-y-1.5 text-sm text-muted"><li>✅ Present: +10 · Late: +5</li><li>📚 Homework: +20 on time · +10 late</li><li>🌟 Reviewed homework: +5 bonus</li><li>🏆 Tests: score × 2 · +50 at 90%+</li></ul><p className="mt-2 text-xs text-muted">Your rank uses points earned, so shopping never lowers your rank.</p></Card>
        </div>
        <Card className="flex min-h-[440px] flex-col overflow-hidden bg-[#102e55] p-0 text-white"><div className="grid flex-1 gap-3 p-4 sm:grid-cols-[1fr_1fr]"><div className="flex min-h-64 flex-col items-center justify-center rounded-2xl bg-gradient-to-b from-sky-100 to-sky-50 text-[#0e2748]"><AvatarCharacter size={210} {...look} /><p className="mt-1 text-center text-sm font-bold">{avatar?.nickname || 'Your character'}</p></div><div className="min-w-0"><div className="mb-3 grid grid-cols-3 gap-1 rounded-xl bg-white/10 p-1">{cats.map((c) => <button key={c} className={`min-h-11 rounded-lg px-2 text-xs font-extrabold ${cat === c ? 'bg-amber-300 text-[#0e2748]' : 'text-white'}`} onClick={() => { setCat(c); setSelected(null); }}>{labels[c]}</button>)}</div><div className="grid grid-cols-2 gap-2">{shop.error ? <ErrorState message={shop.error} onRetry={shop.reload} /> : !shop.data ? <Skeleton className="col-span-2 h-48" /> : items.filter((i) => i.category === cat).map((i) => <button key={i.id} aria-pressed={selected === i.id} onClick={() => setSelected(i.id)} className={`relative flex min-h-[96px] flex-col items-center justify-center rounded-2xl border-2 p-2 text-center transition ${selected === i.id ? 'border-amber-300 bg-white/15' : 'border-transparent bg-[#1c3f77]'} ${i.equipped ? 'ring-1 ring-emerald-300' : ''}`}><span className="text-2xl" style={{ color: i.color }}>{i.category === 'HAT' ? '♛' : i.category === 'OUTFIT' ? '✦' : '👟'}</span><span className="text-xs font-bold">{i.name}</span><span className="text-[11px] text-amber-200">{i.equipped ? 'Wearing' : i.owned ? 'Owned' : `${i.price} pts`}</span></button>)}</div></div></div><div className="flex min-h-20 items-center justify-between gap-3 border-t border-white/10 bg-[#0e2748] px-4 py-3"><div className="min-w-0"><p className="truncate font-extrabold">{selectedItem?.name || 'Pick an item to try it on'}</p><p className="text-xs text-sky-100">{selectedItem?.owned ? 'You own this item.' : 'Points are virtual rewards.'}</p></div><Button disabled={!selectedItem || (!selectedItem.owned && !selectedItem.affordable)} loading={busy} onClick={act} className="min-h-11 shrink-0">{action}</Button></div></Card>
      </div>
    </div>
    <Card className={`flex flex-wrap items-end gap-3 p-4 ${view !== 'CUSTOMIZE' ? 'hidden sm:flex' : ''}`}><div className="min-w-0 flex-1"><label htmlFor="avatar-nickname" className="mb-1 block text-sm font-bold">Avatar nickname</label><input id="avatar-nickname" maxLength={30} value={nickname} onChange={(e) => setNickname(e.target.value)} placeholder={avatar?.nickname || 'Give your avatar a name'} className="field" /></div><Button loading={savingName} disabled={!nickname.trim()} onClick={async () => { setSavingName(true); try { await api.put('/me/game/avatar', { nickname: nickname.trim() }); setNickname(''); shop.reload(); toast.success('Nickname saved'); } catch (e) { toast.error(errorMessage(e)); } finally { setSavingName(false); } }}>Save nickname</Button></Card>
    <Celebrate show={celebrate} message="Fantastic reward!" onDone={() => setCelebrate(false)} />
  </div>;
}
