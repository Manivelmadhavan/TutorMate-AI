import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Save, Trophy, TrendingUp, ArrowDown, CheckCircle2, Users } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Cell } from 'recharts';
import api, { errorMessage } from '../../api/client';
import { useApi } from '../../hooks/useApi';
import { useTheme, chartColors } from '../../context/ThemeContext';
import { Button, Card, StatCard, Badge, EmptyState, ErrorState, Skeleton, InlineError, useToast } from '../../components/ui';
import { CheckPop } from '../../components/anim';
import { fmtDate, gradeFor, gradeTone } from '../../lib/format';
import { Pagination } from '../../components/ui';
import { useListQuery } from '../../hooks/useListQuery';

export default function TestDetail() {
  const { id } = useParams();
  const toast = useToast();
  const { dark } = useTheme();
  const { page, pageSize, setPage, setPageSize } = useListQuery();
  const c = chartColors(dark);
  const exam = useApi(`/exams/${id}`, { page, pageSize });
  const [vals, setVals] = useState({});
  const [remarks, setRemarks] = useState({});
  const [changes, setChanges] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  useEffect(() => {
    const rows = exam.data?.data?.rows;
    if (!rows) return;
    setVals((old) => Object.fromEntries([...Object.entries(old), ...rows.map((r) => [r.studentId, old[r.studentId] ?? (r.marksObtained == null ? '' : String(r.marksObtained))])]));
    setRemarks((old) => Object.fromEntries([...Object.entries(old), ...rows.map((r) => [r.studentId, old[r.studentId] ?? (r.remarks || '')])]));
  }, [exam.data]);

  const e = exam.data?.data;
  const max = e?.maxMarks || 0;
  const live = useMemo(() => {
    if (!e) return [];
    const entered = e.rows.map((r) => ({ id: r.studentId, v: vals[r.studentId] })).filter((x) => x.v !== '' && x.v != null && !Number.isNaN(Number(x.v)));
    return e.rows.map((r) => {
      const raw = vals[r.studentId];
      if (raw === '' || raw == null || Number.isNaN(Number(raw))) return { ...r, live: null };
      const n = Number(raw);
      const pct = (n / max) * 100;
      return { ...r, live: { n, pct, grade: gradeFor(pct), invalid: n < 0 || n > max, rank: 1 + entered.filter((x) => Number(x.v) > n).length } };
    });
  }, [e, vals, max]);

  if (exam.error) return <ErrorState message={exam.error} onRetry={exam.reload} />;
  if (!e) return <div className="space-y-4"><Skeleton className="h-24 w-full" /><Skeleton className="h-80 w-full" /></div>;

  const invalid = live.some((r) => r.live?.invalid);
  const save = async () => {
    const entries = Object.entries(changes).filter(([, edit]) => edit.marksObtained !== '' && edit.marksObtained != null).map(([studentId, edit]) => ({ studentId, marksObtained: Number(edit.marksObtained), remarks: edit.remarks || null }));
    if (!entries.length) return setError('Enter marks for at least one student');
    if (entries.some((x) => Number.isNaN(x.marksObtained) || x.marksObtained < 0 || x.marksObtained > max)) return setError(`Marks must be between 0 and ${max}`);
    setBusy(true); setError('');
    try { await api.put(`/exams/${id}/marks`, { entries }); setChanges({}); setDone(true); exam.reload(); }
    catch (err) { setError(errorMessage(err)); toast.error(errorMessage(err)); } finally { setBusy(false); }
  };

  const chart = e.rows.filter((r) => r.percentage != null).map((r) => ({ name: r.fullName.split(' ')[0], percentage: r.percentage, pass: r.passed }));

  return (
    <div className="space-y-5">
      <Link to="/teacher/tests" className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink"><ArrowLeft className="h-4 w-4" /> Tests</Link>
      <div><h1 className="text-2xl font-extrabold">{e.title}</h1><p className="text-sm text-muted">{e.subject.name} · {e.standard.name} · {fmtDate(e.examDate)} · {e.maxMarks} marks, pass {e.passMarks}</p></div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <StatCard icon={Users} label="Marks entered" value={e.stats.entered} hint={`of ${e.meta.total}`} />
        <StatCard icon={TrendingUp} label="Class average" value={e.stats.average} suffix="%" tone="accent" />
        <StatCard icon={Trophy} label="Highest" value={e.stats.highest} suffix="%" tone="ok" />
        <StatCard icon={ArrowDown} label="Lowest" value={e.stats.lowest} suffix="%" tone="bad" />
        <StatCard icon={CheckCircle2} label="Passed" value={e.stats.passed} hint={`of ${e.stats.entered}`} tone="ok" />
      </div>

      <Card className="overflow-hidden">
        <div className="border-b border-line p-4"><h2 className="font-bold">Enter marks</h2><p className="text-sm text-muted">Type a mark for each student. Percentage, grade and rank update as you type.</p>{Object.keys(changes).length > 0 && <p className="mt-1 text-xs font-semibold text-brand">{Object.keys(changes).length} unsaved changes, across all pages</p>}</div>
        {e.rows.length === 0 ? <EmptyState title="No students in this standard" hint="Add students to this standard to enter marks." /> : (
          <ul className="divide-y divide-line">
            {live.map((r) => (
              <li key={r.studentId} className="grid gap-3 p-4 sm:grid-cols-[1fr_120px_1fr_150px] sm:items-center">
                <div><p className="font-bold">{r.fullName}</p><p className="text-xs text-muted">{r.admissionNumber}</p></div>
                <div>
                  <label htmlFor={`m-${r.studentId}`} className="sr-only">Marks for {r.fullName} out of {max}</label>
                  <div className="flex items-center gap-2"><input id={`m-${r.studentId}`} type="number" inputMode="decimal" min={0} max={max} step="0.5" value={vals[r.studentId] ?? ''} onChange={(ev) => { const value = ev.target.value; setVals((v) => ({ ...v, [r.studentId]: value })); setChanges((old) => ({ ...old, [r.studentId]: { marksObtained: value, remarks: remarks[r.studentId] || '' } })); }} aria-invalid={r.live?.invalid || undefined} className={`field ${r.live?.invalid ? 'field-error' : ''}`} /><span className="text-sm text-muted">/{max}</span></div>
                </div>
                <div><label htmlFor={`r-${r.studentId}`} className="sr-only">Remarks for {r.fullName}</label><input id={`r-${r.studentId}`} className="field" placeholder="Remarks (optional)" maxLength={300} value={remarks[r.studentId] ?? ''} onChange={(ev) => { const value = ev.target.value; setRemarks((v) => ({ ...v, [r.studentId]: value })); setChanges((old) => ({ ...old, [r.studentId]: { marksObtained: vals[r.studentId] ?? '', remarks: value } })); }} /></div>
                <div className="flex min-h-[44px] items-center gap-2 text-sm">
                  {r.live ? (r.live.invalid ? <span className="font-semibold text-bad">0 to {max} only</span> : <><span className="font-bold">{r.live.pct.toFixed(1)}%</span><Badge tone={gradeTone(r.live.grade)}>{r.live.grade}</Badge><span className="text-muted">#{r.live.rank}</span></>) : <span className="text-muted">Not entered</span>}
                </div>
              </li>
            ))}
          </ul>
        )}
        <Pagination meta={e.meta} onPage={setPage} onPageSize={setPageSize} />
        <div className="sticky bottom-20 space-y-2 border-t border-line bg-surface/95 p-4 backdrop-blur lg:bottom-0">
          <InlineError message={error} />
          <Button icon={Save} loading={busy} onClick={save} className="w-full sm:w-auto">Save marks</Button>
        </div>
      </Card>

      {chart.length > 0 && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="p-5"><h3 className="mb-4 font-bold">Scores, %</h3><div className="h-60"><ResponsiveContainer><BarChart data={chart}><CartesianGrid strokeDasharray="3 3" stroke={c.grid} /><XAxis dataKey="name" tick={{ fontSize: 12, fill: c.text }} /><YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: c.text }} /><Tooltip /><Bar dataKey="percentage" name="Percentage" radius={[8, 8, 0, 0]}>{chart.map((d, i) => <Cell key={i} fill={d.pass ? c.brand : c.bad} />)}</Bar></BarChart></ResponsiveContainer></div></Card>
          <Card className="p-5"><h3 className="mb-4 font-bold">Grades</h3><div className="h-60"><ResponsiveContainer><BarChart data={e.stats.gradeDistribution}><CartesianGrid strokeDasharray="3 3" stroke={c.grid} /><XAxis dataKey="grade" tick={{ fontSize: 12, fill: c.text }} /><YAxis allowDecimals={false} tick={{ fontSize: 12, fill: c.text }} /><Tooltip /><Bar dataKey="count" name="Students" fill={c.accent} radius={[8, 8, 0, 0]} /></BarChart></ResponsiveContainer></div></Card>
        </div>
      )}
      <CheckPop show={done} message="Marks saved" onDone={() => setDone(false)} />
    </div>
  );
}
