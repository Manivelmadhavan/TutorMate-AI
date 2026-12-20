import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { NotebookPen, MessageSquare } from 'lucide-react';
import { useApi } from '../../hooks/useApi';
import { Card, Tabs, Table, Pagination, StatusBadge, SkeletonRows, EmptyState, ErrorState } from '../../components/ui';
import { fmtDate } from '../../lib/format';
import { useListQuery } from '../../hooks/useListQuery';

const TABS = [
  { value: '', label: 'All' }, { value: 'PENDING', label: 'To do' }, { value: 'OVERDUE', label: 'Overdue' },
  { value: 'SUBMITTED', label: 'Handed in' }, { value: 'REVIEWED', label: 'Reviewed' },
];

export default function Homework() {
  const navigate = useNavigate();
  const { params, setFilter, page, pageSize, setPage, setPageSize } = useListQuery();
  const state = params.get('state') || '';
  const list = useApi('/me/homework', { state: state || undefined, page, pageSize });

  const columns = [
    { key: 'title', header: 'Homework', primary: true, render: (h) => <div><p className="flex items-center gap-1.5 font-bold">{h.title}{h.hasFeedback && <MessageSquare className="h-3.5 w-3.5 text-brand" aria-label="Has feedback" />}</p><p className="text-xs text-muted">{h.subject}</p></div> },
    { key: 'due', header: 'Due', render: (h) => fmtDate(h.dueDate) },
    { key: 'state', header: 'Status', render: (h) => <StatusBadge status={h.state} /> },
  ];

  return (
    <div className="space-y-5">
      <div><h1 className="text-2xl font-extrabold">My Homework</h1><p className="text-sm text-muted">Open a homework to read it and hand in your work.</p></div>
      <Tabs value={state} onChange={(v) => setFilter('state', v)} tabs={TABS} />
      <Card className="overflow-hidden">
        {list.error ? <ErrorState message={list.error} onRetry={list.reload} /> : !list.data ? <SkeletonRows /> : list.data.data.length === 0 ? (
          <EmptyState icon={NotebookPen} title={state ? 'Nothing here' : 'No homework yet'} hint={state ? 'No homework with this status.' : 'When your teacher gives you homework, it appears here.'} />
        ) : (<>
          <Table columns={columns} rows={list.data.data} onRowClick={(h) => navigate(`/student/homework/${h.id}`)} />
          <Pagination meta={list.data.meta} onPage={setPage} onPageSize={setPageSize} />
        </>)}
      </Card>
    </div>
  );
}
