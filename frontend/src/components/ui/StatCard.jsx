import { Link } from 'react-router-dom';
import clsx from 'clsx';
import { useCountUp } from '../../hooks/useApi';
import { Card } from './Card';

const tones = { brand: 'bg-brand-soft text-brand-ink', ok: 'bg-ok-soft text-ok', warn: 'bg-warn-soft text-warn', bad: 'bg-bad-soft text-bad', accent: 'bg-accent-soft text-warn' };

export function StatCard({ icon: Icon, label, value, suffix = '', tone = 'brand', hint, to }) {
  const numeric = typeof value === 'number';
  const counted = useCountUp(numeric ? value : null);
  const shown = numeric ? (Number.isInteger(value) ? Math.round(counted) : counted.toFixed(1)) : value ?? '—';

  const body = (
    <Card hover className="flex h-full items-center gap-3.5 p-4">
      <div className={clsx('rounded-xl p-3', tones[tone])}>{Icon && <Icon className="h-5 w-5" aria-hidden />}</div>
      <div className="min-w-0">
        <p className="truncate text-xs font-semibold text-muted">{label}</p>
        <p className="text-2xl font-extrabold leading-tight">{numeric || value != null ? <>{shown}{value != null && suffix}</> : '—'}</p>
        {hint && <p className="truncate text-xs text-muted">{hint}</p>}
      </div>
    </Card>
  );
  return to ? <Link to={to} className="block rounded-2xl">{body}</Link> : body;
}
