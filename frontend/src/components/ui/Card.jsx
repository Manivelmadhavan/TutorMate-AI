import clsx from 'clsx';
import { motion } from 'framer-motion';
import { assetUrl } from '../../api/client';

export function Card({ className, hover, children, ...rest }) {
  return (
    <div className={clsx('card', hover && 'transition duration-200 hover:-translate-y-0.5 hover:shadow-glow', className)} {...rest}>
      {children}
    </div>
  );
}

const tones = {
  neutral: 'bg-surface2 text-muted',
  brand: 'bg-brand-soft text-brand-ink',
  ok: 'bg-ok-soft text-ok',
  warn: 'bg-warn-soft text-warn',
  bad: 'bg-bad-soft text-bad',
  accent: 'bg-accent-soft text-warn',
};

export function Badge({ tone = 'neutral', className, children }) {
  return <span className={clsx('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold', tones[tone], className)}>{children}</span>;
}

// Map any status string used in the app to a colour so it is consistent everywhere.
const STATUS_TONE = {
  ACTIVE: 'ok', INACTIVE: 'neutral', PRESENT: 'ok', ABSENT: 'bad', LATE: 'warn',
  SCHEDULED: 'brand', COMPLETED: 'ok', CANCELLED: 'neutral',
  PENDING: 'warn', OVERDUE: 'bad', SUBMITTED: 'brand', REVIEWED: 'ok',
};
const STATUS_LABEL = { LATE: 'Late', OVERDUE: 'Overdue', PENDING: 'Pending', SUBMITTED: 'Submitted', REVIEWED: 'Reviewed', PRESENT: 'Present', ABSENT: 'Absent' };
export function StatusBadge({ status }) {
  return <Badge tone={STATUS_TONE[status] || 'neutral'}>{STATUS_LABEL[status] || status?.charAt(0) + status?.slice(1).toLowerCase()}</Badge>;
}

const palette = ['bg-indigo-600', 'bg-violet-600', 'bg-sky-600', 'bg-emerald-600', 'bg-amber-600', 'bg-rose-600'];
export function Avatar({ name = '', size = 40, className, imageUrl }) {
  const letters = name.split(' ').filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || '?';
  const color = palette[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % palette.length];
  return (
    <span
      className={clsx('inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full font-bold text-white', imageUrl?.startsWith('avatar-') ? 'bg-brand-soft text-brand-ink' : color, className)}
      style={{ width: size, height: size, fontSize: size * 0.38 }}
      aria-hidden
    >
      {imageUrl && !imageUrl.startsWith('avatar-') ? <img src={assetUrl(imageUrl)} alt="" className="h-full w-full object-cover" /> : imageUrl?.startsWith('avatar-') ? ({'avatar-1':'🐻','avatar-2':'🦊','avatar-3':'🐼','avatar-4':'🐸','avatar-5':'🦉','avatar-6':'🐱'}[imageUrl]) : letters}
    </span>
  );
}

export function ProgressBar({ value = 0, tone = 'brand', label }) {
  const bar = { brand: 'bg-brand', ok: 'bg-ok', warn: 'bg-warn', bad: 'bg-bad' }[tone];
  return (
    <div role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100} aria-label={label} className="h-2 w-full overflow-hidden rounded-full bg-surface2">
      <motion.div className={clsx('h-full origin-left rounded-full', bar)} initial={{ scaleX: 0 }} animate={{ scaleX: Math.max(0, Math.min(100, value)) / 100 }} transition={{ duration: 0.8, ease: 'easeOut' }} />
    </div>
  );
}
