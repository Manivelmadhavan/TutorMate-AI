import { Link } from 'react-router-dom';
import { Users, CalendarClock, ClipboardCheck, NotebookPen, FileText, Inbox, UserPlus, CalendarPlus, FilePlus, ClipboardList } from 'lucide-react';
import { ResponsiveContainer, LineChart, Line, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { useApi } from '../../hooks/useApi';
import { useAuth } from '../../context/AuthContext';
import { useTheme, chartColors } from '../../context/ThemeContext';
import { Card, StatCard, SkeletonCards, Skeleton, ErrorState, EmptyState, Badge, Button } from '../../components/ui';
import { Stagger, StaggerItem } from '../../components/anim/Motion';
import { fmtTime, fmtDate, fmtDateTime } from '../../lib/format';

function ChartCard({ title, empty, children }) {
  return (
    <Card className="p-5">
      <h3 className="mb-4 font-bold">{title}</h3>
      {empty ? <EmptyState title="No data yet" hint="This fills in as you record attendance and marks." /> : <div className="h-60">{children}</div>}
    </Card>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const { dark } = useTheme();
  const c = chartColors(dark);
  const { data, loading, error, reload } = useApi('/dashboard');

  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (loading || !data) return (<div className="space-y-6"><Skeleton className="h-10 w-64" /><SkeletonCards count={6} /><Skeleton className="h-64 w-full" /></div>);

  const { stats, todaysSessions, upcomingTests, charts, recentActivity } = data;
  const trend = charts.attendanceTrend.filter((w) => w.percentage != null);
  const axis = { fontSize: 12, fill: c.text };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold">Hello, {user.name.split(' ')[0]}</h1>
        <p className="text-sm text-muted">Here is how your classes are going today.</p>
      </div>

      <Stagger className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6">
        <StaggerItem><StatCard icon={Users} label="Students" value={stats.totalStudents} to="/teacher/students" /></StaggerItem>
        <StaggerItem><StatCard icon={CalendarClock} label="Classes today" value={stats.todaysClasses} tone="accent" to="/teacher/schedule" /></StaggerItem>
        <StaggerItem><StatCard icon={ClipboardCheck} label="Attendance today" value={stats.attendanceToday} suffix="%" tone="ok" hint={stats.markedToday ? `${stats.markedToday} marked` : 'Not marked yet'} to="/teacher/attendance" /></StaggerItem>
        <StaggerItem><StatCard icon={NotebookPen} label="Pending homework" value={stats.pendingHomework} tone="warn" to="/teacher/homework" /></StaggerItem>
        <StaggerItem><StatCard icon={ClipboardList} label="To review" value={stats.toReview} tone="brand" to="/teacher/homework" /></StaggerItem>
        <StaggerItem><StatCard icon={FileText} label="Tests, next 14 days" value={stats.upcomingTests} tone="bad" to="/teacher/tests" /></StaggerItem>
      </Stagger>

      <Card className="p-4">
        <p className="mb-3 text-sm font-bold">Quick actions</p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Button as={Link} to="/teacher/students?new=1" variant="secondary" icon={UserPlus}>Add student</Button>
          <Button as={Link} to="/teacher/schedule?new=1" variant="secondary" icon={CalendarPlus}>Schedule class</Button>
          <Button as={Link} to="/teacher/homework?new=1" variant="secondary" icon={NotebookPen}>New homework</Button>
          <Button as={Link} to="/teacher/tests?new=1" variant="secondary" icon={FilePlus}>New test</Button>
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-2">
          <div className="mb-3 flex items-center justify-between"><h3 className="font-bold">Today's classes</h3><Link to="/teacher/attendance" className="text-sm font-semibold text-brand-ink hover:underline">Take attendance</Link></div>
          {todaysSessions.length === 0 ? <EmptyState icon={CalendarClock} title="No classes today" hint="Enjoy the break, or schedule a class." action={<Button as={Link} to="/teacher/schedule?new=1" variant="secondary">Schedule a class</Button>} /> : (
            <ul className="divide-y divide-line">
              {todaysSessions.map((s) => (
                <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <div>
                    <p className="font-bold">{s.subject.name} <span className="font-medium text-muted">· {s.standard.name}{s.batch ? ` · ${s.batch.name}` : ''}</span></p>
                    <p className="text-sm text-muted">{fmtTime(s.startTime)} – {fmtTime(s.endTime)}{s.location ? ` · ${s.location}` : ''}</p>
                  </div>
                  <Badge tone={s.status === 'COMPLETED' ? 'ok' : 'brand'}>{s.status === 'COMPLETED' ? 'Attendance done' : 'Upcoming'}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card className="p-5">
          <h3 className="mb-3 font-bold">Upcoming tests</h3>
          {upcomingTests.length === 0 ? <EmptyState icon={FileText} title="No tests coming up" /> : (
            <ul className="divide-y divide-line">
              {upcomingTests.map((t) => (
                <li key={t.id} className="py-3"><Link to={`/teacher/tests/${t.id}`} className="block"><p className="font-bold">{t.title}</p><p className="text-sm text-muted">{t.subject.name} · {t.standard.name} · {fmtDate(t.examDate)}</p></Link></li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard title="Attendance, weekly %" empty={trend.length === 0}>
          <ResponsiveContainer>
            <LineChart data={trend}>
              <CartesianGrid strokeDasharray="3 3" stroke={c.grid} /><XAxis dataKey="week" tick={axis} /><YAxis domain={[0, 100]} tick={axis} /><Tooltip />
              <Line type="monotone" dataKey="percentage" name="Attendance %" stroke={c.ok} strokeWidth={3} dot={{ r: 4 }} />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>
        <ChartCard title="Subject performance, average %" empty={charts.subjectPerformance.length === 0}>
          <ResponsiveContainer>
            <BarChart data={charts.subjectPerformance}>
              <CartesianGrid strokeDasharray="3 3" stroke={c.grid} /><XAxis dataKey="subject" tick={axis} /><YAxis domain={[0, 100]} tick={axis} /><Tooltip />
              <Bar dataKey="average" name="Average %" fill={c.brand} radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      <Card className="p-5">
        <h3 className="mb-3 font-bold">Recent activity</h3>
        {recentActivity.length === 0 ? <EmptyState icon={Inbox} title="Nothing yet" hint="Activity from your students will show up here." /> : (
          <ul className="divide-y divide-line">
            {recentActivity.map((a, i) => (
              <li key={i} className="flex items-start justify-between gap-3 py-2.5 text-sm"><span>{a.text}</span><span className="shrink-0 text-xs text-muted">{fmtDateTime(a.at)}</span></li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
