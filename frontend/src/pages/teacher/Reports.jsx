import { useState } from 'react';
import { BarChart3, ArrowLeft } from 'lucide-react';
import { useApi } from '../../hooks/useApi';
import { Button, Card, Select, Table, ProgressBar, Avatar, EmptyState, ErrorState, SkeletonRows, Skeleton } from '../../components/ui';
import StudentReportView from '../../components/StudentReportView';
import { MAX_PAGE_SIZE } from '../../lib/constants';
import { Pagination } from '../../components/ui';
import { useListQuery } from '../../hooks/useListQuery';

const tone = (v) => (v == null ? 'brand' : v >= 75 ? 'ok' : v >= 50 ? 'warn' : 'bad');
const Cell = ({ v }) => (v == null ? <span className="text-muted">No data</span> : (
  <div className="flex min-w-[110px] items-center gap-2"><div className="flex-1"><ProgressBar value={v} tone={tone(v)} label="Progress" /></div><span className="w-12 text-right text-sm font-bold">{v}%</span></div>
));

function One({ id, onBack }) {
  const { page, pageSize, setPage, setPageSize } = useListQuery();
  const report = useApi(`/reports/students/${id}`, { page, pageSize });
  return (
    <div className="space-y-4">
      <Button variant="secondary" icon={ArrowLeft} onClick={onBack}>All students</Button>
      {report.error ? <Card><ErrorState message={report.error} onRetry={report.reload} /></Card> : !report.data ? <Skeleton className="h-96 w-full" /> : (<>
        <Card className="flex items-center gap-4 p-5"><Avatar name={report.data.data.student.fullName} imageUrl={report.data.data.student.profileImageUrl} size={52} /><div><h2 className="text-xl font-extrabold">{report.data.data.student.fullName}</h2><p className="text-sm text-muted">{report.data.data.student.standard}{report.data.data.student.batches.length ? ` · ${report.data.data.student.batches.join(', ')}` : ''}</p></div></Card>
        <StudentReportView report={report.data.data} onMarksPage={setPage} onMarksPageSize={setPageSize} />
      </>)}
    </div>
  );
}

export default function Reports() {
  const { params, setFilter, page, pageSize, setPage, setPageSize } = useListQuery();
  const standardId = params.get('standardId') || '';
  const [selected, setSelected] = useState(null);
  const standards = useApi('/standards', { pageSize: MAX_PAGE_SIZE });
  const overview = useApi('/reports/overview', { standardId: standardId || undefined, page, pageSize });

  if (selected) return <One id={selected} onBack={() => setSelected(null)} />;

  const columns = [
    { key: 'fullName', header: 'Student', primary: true, render: (r) => <div className="flex items-center gap-3"><Avatar name={r.fullName} imageUrl={r.profileImageUrl} size={34} /><div><p className="font-bold">{r.fullName}</p><p className="text-xs text-muted">{r.standard}</p></div></div> },
    { key: 'attendance', header: 'Attendance', render: (r) => <Cell v={r.attendance} /> },
    { key: 'homework', header: 'Homework done', render: (r) => <Cell v={r.homework} /> },
    { key: 'marks', header: 'Average marks', render: (r) => <Cell v={r.marks} /> },
  ];

  return (
    <div className="space-y-5">
      <div><h1 className="text-2xl font-extrabold">Reports</h1><p className="text-sm text-muted">Attendance, homework and marks for every student. Select one for the full picture.</p></div>
      <Card className="p-4"><Select aria-label="Standard" value={standardId} onChange={(e) => setFilter('standardId', e.target.value)} className="sm:max-w-xs"><option value="">All standards</option>{(standards.data?.data || []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Card>
      <Card className="overflow-hidden">
        {overview.error ? <ErrorState message={overview.error} onRetry={overview.reload} /> : !overview.data ? <SkeletonRows /> : overview.data.data.length === 0 ? <EmptyState icon={BarChart3} title="No students yet" hint="Reports appear once you add students." /> : <><Table columns={columns} rows={overview.data.data} rowKey="studentId" onRowClick={(r) => setSelected(r.studentId)} /><Pagination meta={overview.data.meta} onPage={setPage} onPageSize={setPageSize} /></>}
      </Card>
    </div>
  );
}
