import { ResponsiveContainer, LineChart, Line, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { Card, Badge, EmptyState, Table, Pagination } from './ui';
import { ProgressRing } from './anim';
import { useTheme, chartColors } from '../context/ThemeContext';
import { fmtDate, gradeTone } from '../lib/format';

const tone = (v) => (v == null ? 'brand' : v >= 75 ? 'ok' : v >= 50 ? 'warn' : 'bad');

export function MarksCharts({ marks }) {
  const { dark } = useTheme();
  const c = chartColors(dark);
  const axis = { fontSize: 12, fill: c.text };
  const trend = marks.trend.map((t) => ({ name: t.test, percentage: t.percentage }));
  if (!trend.length) return <Card><EmptyState title="No marks yet" hint="Charts appear after the first test is marked." /></Card>;
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card className="p-5">
        <h3 className="mb-4 font-bold">Marks trend, %</h3>
        <div className="h-60">
          <ResponsiveContainer>
            <LineChart data={trend}>
              <CartesianGrid strokeDasharray="3 3" stroke={c.grid} /><XAxis dataKey="name" tick={axis} /><YAxis domain={[0, 100]} tick={axis} /><Tooltip />
              <Line type="monotone" dataKey="percentage" name="Percentage" stroke={c.brand} strokeWidth={3} dot={{ r: 4 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </Card>
      <Card className="p-5">
        <h3 className="mb-4 font-bold">Average by subject, %</h3>
        <div className="h-60">
          <ResponsiveContainer>
            <BarChart data={marks.bySubject}>
              <CartesianGrid strokeDasharray="3 3" stroke={c.grid} /><XAxis dataKey="subject" tick={axis} /><YAxis domain={[0, 100]} tick={axis} /><Tooltip />
              <Bar dataKey="average" name="Average %" fill={c.accent} radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>
    </div>
  );
}

export function MarksTable({ rows, meta, onPage, onPageSize }) {
  if (!rows.length) return null;
  const columns = [
    { key: 'test', header: 'Test', primary: true, render: (r) => <span className="font-semibold">{r.test}</span> },
    { key: 'subject', header: 'Subject' },
    { key: 'date', header: 'Date', render: (r) => fmtDate(r.date) },
    { key: 'marks', header: 'Marks', render: (r) => `${r.marksObtained} / ${r.maxMarks}` },
    { key: 'percentage', header: '%', render: (r) => `${r.percentage}%` },
    { key: 'grade', header: 'Grade', render: (r) => <Badge tone={gradeTone(r.grade)}>{r.grade}</Badge> },
    { key: 'rank', header: 'Rank', render: (r) => `${r.rank} of ${r.outOf}` },
  ];
  return <Card className="overflow-hidden"><Table columns={columns} rows={[...rows].reverse()} rowKey="examId" />{meta && <Pagination meta={meta} onPage={onPage} onPageSize={onPageSize} />}</Card>;
}

// Full progress view for one student. Used on the teacher's student page and Reports page.
export default function StudentReportView({ report, onMarksPage, onMarksPageSize }) {
  const { dark } = useTheme();
  const c = chartColors(dark);
  const axis = { fontSize: 12, fill: c.text };
  const { attendance, homework, marks } = report;
  const monthly = attendance.monthly.filter((m) => m.percentage != null);

  return (
    <div className="space-y-4">
      <Card className="grid grid-cols-1 gap-6 p-6 sm:grid-cols-3">
        <div className="flex justify-center"><ProgressRing value={attendance.percentage} tone={tone(attendance.percentage)} label="Attendance" sub={`${attendance.present + attendance.late}/${attendance.total} classes`} /></div>
        <div className="flex justify-center"><ProgressRing value={homework.completionPct} tone={tone(homework.completionPct)} label="Homework done" sub={`${homework.submitted}/${homework.assigned} handed in`} /></div>
        <div className="flex justify-center"><ProgressRing value={marks.average} tone={tone(marks.average)} label="Average marks" sub={`${marks.meta?.total ?? marks.trend.length} test${(marks.meta?.total ?? marks.trend.length) === 1 ? '' : 's'}`} /></div>
      </Card>

      <MarksCharts marks={marks} />

      <Card className="p-5">
        <h3 className="mb-4 font-bold">Attendance by month, %</h3>
        {monthly.length === 0 ? <EmptyState title="No attendance recorded yet" /> : (
          <div className="h-56">
            <ResponsiveContainer>
              <BarChart data={monthly}>
                <CartesianGrid strokeDasharray="3 3" stroke={c.grid} /><XAxis dataKey="month" tick={axis} /><YAxis domain={[0, 100]} tick={axis} /><Tooltip />
                <Bar dataKey="percentage" name="Attendance %" fill={c.ok} radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card className="p-5 text-sm">
          <h3 className="mb-3 text-base font-bold">Attendance</h3>
          <dl className="grid grid-cols-3 gap-3 text-center">
            <div><dt className="text-xs text-muted">Present</dt><dd className="text-xl font-extrabold text-ok">{attendance.present}</dd></div>
            <div><dt className="text-xs text-muted">Late</dt><dd className="text-xl font-extrabold text-warn">{attendance.late}</dd></div>
            <div><dt className="text-xs text-muted">Absent</dt><dd className="text-xl font-extrabold text-bad">{attendance.absent}</dd></div>
          </dl>
        </Card>
        <Card className="p-5 text-sm">
          <h3 className="mb-3 text-base font-bold">Homework</h3>
          <dl className="grid grid-cols-3 gap-3 text-center">
            <div><dt className="text-xs text-muted">Reviewed</dt><dd className="text-xl font-extrabold text-ok">{homework.reviewed}</dd></div>
            <div><dt className="text-xs text-muted">Late</dt><dd className="text-xl font-extrabold text-warn">{homework.late}</dd></div>
            <div><dt className="text-xs text-muted">Not handed in</dt><dd className="text-xl font-extrabold text-bad">{homework.pending}</dd></div>
          </dl>
        </Card>
      </div>

      <MarksTable rows={marks.trend} meta={marks.meta} onPage={onMarksPage} onPageSize={onMarksPageSize} />
    </div>
  );
}
