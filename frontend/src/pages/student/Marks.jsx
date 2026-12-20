import { useEffect, useState } from 'react';
import { useApi } from '../../hooks/useApi';
import { Card, ErrorState, Skeleton } from '../../components/ui';
import { ProgressRing, Celebrate } from '../../components/anim';
import { MarksCharts, MarksTable } from '../../components/StudentReportView';
import { Pagination } from '../../components/ui';
import { useListQuery } from '../../hooks/useListQuery';

const tone = (v) => (v == null ? 'brand' : v >= 75 ? 'ok' : v >= 50 ? 'warn' : 'bad');

export default function Marks() {
  const { page, pageSize, setPage, setPageSize } = useListQuery();
  const res = useApi('/me/marks', { page, pageSize });
  const [party, setParty] = useState(false);
  const marks = res.data?.data;

  useEffect(() => {
    const latest = marks?.trend?.[marks.trend.length - 1];
    if (!latest || latest.percentage < 90) return;
    const key = `tm_celebrated_${latest.examId}`;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, '1');
    setParty(true);
  }, [marks]);

  if (res.error) return <ErrorState message={res.error} onRetry={res.reload} />;
  if (!marks) return <div className="space-y-4"><Skeleton className="h-36 w-full" /><Skeleton className="h-64 w-full" /></div>;

  return (
    <div className="space-y-5">
      <div><h1 className="text-2xl font-extrabold">My Marks</h1><p className="text-sm text-muted">Every test result, with your rank in the class.</p></div>
      <Card className="flex justify-center p-6"><ProgressRing value={marks.average} tone={tone(marks.average)} label="Average" sub={`${marks.meta.total} test${marks.meta.total === 1 ? '' : 's'}`} /></Card>
      <MarksCharts marks={marks} />
      <MarksTable rows={marks.trend} />
      <Pagination meta={marks.meta} onPage={setPage} onPageSize={setPageSize} />
      <Celebrate show={party} message="Fantastic score!" onDone={() => setParty(false)} />
    </div>
  );
}
