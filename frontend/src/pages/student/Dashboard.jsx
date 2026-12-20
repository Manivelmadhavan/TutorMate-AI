import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarClock, NotebookPen, FileText, Trophy, Inbox, ChevronRight, Gift } from 'lucide-react';
import { useApi } from '../../hooks/useApi';
import { useAuth } from '../../context/AuthContext';
import { Card, Badge, EmptyState, ErrorState, Skeleton, SkeletonCards } from '../../components/ui';
import { ProgressRing, Celebrate } from '../../components/anim';
import { Stagger, StaggerItem } from '../../components/anim/Motion';
import { fmtTime, fmtDate, gradeTone } from '../../lib/format';

const tone = (v) => (v == null ? 'brand' : v >= 75 ? 'ok' : v >= 50 ? 'warn' : 'bad');

export default function Dashboard() {
  const { user } = useAuth();
  const { data, loading, error, reload } = useApi('/me/dashboard');
  const rewards = useApi('/me/game/summary');
  const [party, setParty] = useState(false);

  // Celebrate a 90%+ result once per test per browser session.
  useEffect(() => {
    const top = data?.latestMarks?.[0];
    if (!top || top.percentage < 90) return;
    const key = `tm_celebrated_${top.examId}`;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, '1');
    setParty(true);
  }, [data]);

  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (loading || !data) return <div className="space-y-6"><Skeleton className="h-10 w-64" /><SkeletonCards count={3} className="h-40" /><Skeleton className="h-56 w-full" /></div>;

  return (
    <div className="space-y-6">
      <div><h1 className="text-2xl font-extrabold">Hi, {user.name.split(' ')[0]}!</h1><p className="text-sm text-muted">{data.student.standard}{data.student.batches.length ? ` · ${data.student.batches.join(', ')}` : ''}</p></div>

      <Stagger className="grid gap-4 sm:grid-cols-3">
        <StaggerItem><Card className="flex justify-center p-5"><ProgressRing value={data.attendance.percentage} tone={tone(data.attendance.percentage)} label="Attendance" sub={data.attendance.total ? `${data.attendance.present + data.attendance.late}/${data.attendance.total} classes` : 'No classes yet'} /></Card></StaggerItem>
        <StaggerItem><Card className="flex justify-center p-5"><ProgressRing value={data.averageMarks} tone={tone(data.averageMarks)} label="Average marks" sub={`${data.latestMarks.length ? 'Across all tests' : 'No tests yet'}`} /></Card></StaggerItem>
        <StaggerItem><Card className="flex justify-center p-5"><ProgressRing value={data.homework.completionPct} tone={tone(data.homework.completionPct)} label="Homework done" sub={`${data.homework.submitted}/${data.homework.assigned} handed in`} /></Card></StaggerItem>
      </Stagger>

      <Link to="/student/rewards" className="block rounded-2xl focus:outline-none focus:ring-2 focus:ring-brand"><Card className="flex min-h-20 items-center gap-4 border border-brand/20 bg-brand-soft p-4 transition hover:shadow-glow"><span className="rounded-xl bg-brand p-3 text-onbrand"><Gift className="h-5 w-5" /></span><div className="min-w-0 flex-1"><p className="font-extrabold">Rewards</p><p className="text-sm text-muted">{rewards.error ? 'See your class leaderboard and avatar shop' : rewards.data ? `Rank #${rewards.data.data.rank} · ${rewards.data.data.spendable} points to spend` : 'Loading your rewards…'}</p></div><ChevronRight className="h-5 w-5 text-brand" /></Card></Link>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <div className="mb-3 flex items-center justify-between"><h2 className="flex items-center gap-2 font-bold"><CalendarClock className="h-5 w-5 text-brand" aria-hidden /> Today's classes</h2><Link to="/student/schedule" className="text-sm font-semibold text-brand-ink hover:underline">Schedule</Link></div>
          {data.todaysClasses.length === 0 ? <EmptyState icon={CalendarClock} title="No classes today" hint="Enjoy your free day, or catch up on homework." /> : (
            <ul className="divide-y divide-line">{data.todaysClasses.map((s) => (
              <li key={s.id} className="py-3"><p className="font-bold">{s.subject.name}</p><p className="text-sm text-muted">{fmtTime(s.startTime)} – {fmtTime(s.endTime)}{s.location ? ` · ${s.location}` : ''}</p></li>
            ))}</ul>
          )}
        </Card>

        <Card className="p-5">
          <div className="mb-3 flex items-center justify-between"><h2 className="flex items-center gap-2 font-bold"><NotebookPen className="h-5 w-5 text-brand" aria-hidden /> Pending homework {data.pendingCount > 0 && <Badge tone="warn">{data.pendingCount}</Badge>}</h2><Link to="/student/homework" className="text-sm font-semibold text-brand-ink hover:underline">All homework</Link></div>
          {data.pendingHomework.length === 0 ? <EmptyState icon={Inbox} title="All caught up" hint="No homework waiting for you." /> : (
            <ul className="divide-y divide-line">{data.pendingHomework.map((h) => (
              <li key={h.id}><Link to={`/student/homework/${h.id}`} className="flex min-h-[56px] items-center justify-between gap-3 py-3"><div><p className="font-bold">{h.title}</p><p className="text-sm text-muted">{h.subject} · Due {fmtDate(h.dueDate)}</p></div><div className="flex items-center gap-1">{h.overdue && <Badge tone="bad">Overdue</Badge>}<ChevronRight className="h-4 w-4 text-muted" aria-hidden /></div></Link></li>
            ))}</ul>
          )}
        </Card>

        <Card className="p-5">
          <h2 className="mb-3 flex items-center gap-2 font-bold"><FileText className="h-5 w-5 text-brand" aria-hidden /> Upcoming tests</h2>
          {data.upcomingTests.length === 0 ? <EmptyState icon={FileText} title="No tests coming up" /> : (
            <ul className="divide-y divide-line">{data.upcomingTests.map((t) => (
              <li key={t.id} className="py-3"><p className="font-bold">{t.title}</p><p className="text-sm text-muted">{t.subject.name} · {fmtDate(t.examDate)} · {t.maxMarks} marks</p></li>
            ))}</ul>
          )}
        </Card>

        <Card className="p-5">
          <div className="mb-3 flex items-center justify-between"><h2 className="flex items-center gap-2 font-bold"><Trophy className="h-5 w-5 text-brand" aria-hidden /> Latest marks</h2><Link to="/student/marks" className="text-sm font-semibold text-brand-ink hover:underline">All marks</Link></div>
          {data.latestMarks.length === 0 ? <EmptyState icon={Trophy} title="No marks yet" hint="Your test results will show up here." /> : (
            <ul className="divide-y divide-line">{data.latestMarks.map((m) => (
              <li key={m.examId} className="flex items-center justify-between gap-3 py-3"><div><p className="font-bold">{m.test}</p><p className="text-sm text-muted">{m.subject} · {m.marksObtained}/{m.maxMarks}</p></div><div className="flex items-center gap-2"><span className="font-extrabold">{m.percentage}%</span><Badge tone={gradeTone(m.grade)}>{m.grade}</Badge></div></li>
            ))}</ul>
          )}
        </Card>
      </div>
      <Celebrate show={party} message="Fantastic score!" onDone={() => setParty(false)} />
    </div>
  );
}
