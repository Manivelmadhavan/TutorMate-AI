import clsx from 'clsx';
import { AlertTriangle, BookOpen, Pencil, Search as SearchIcon, X, RotateCw } from 'lucide-react';
import { Button } from './Button';

export const Skeleton = ({ className }) => <div className={clsx('skeleton', className)} aria-hidden />;

export function SkeletonRows({ rows = 5 }) {
  return (
    <div className="space-y-3 p-4" role="status" aria-label="Loading">
      {Array.from({ length: rows }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}
    </div>
  );
}

export function SkeletonCards({ count = 4, className = 'h-24' }) {
  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4" role="status" aria-label="Loading">
      {Array.from({ length: count }).map((_, i) => <Skeleton key={i} className={clsx('w-full rounded-2xl', className)} />)}
    </div>
  );
}

// Notebook-paper background with a couple of doodles, so empty screens feel friendly.
export function EmptyState({ icon: Icon = BookOpen, title, hint, action }) {
  return (
    <div className="chalk relative flex flex-col items-center justify-center overflow-hidden px-6 py-14 text-center">
      <Pencil className="absolute left-[12%] top-8 h-6 w-6 -rotate-12 text-brand/20" aria-hidden />
      <SearchIcon className="absolute right-[14%] top-12 h-6 w-6 rotate-12 text-accent/60" aria-hidden />
      <div className="mb-3 rounded-2xl bg-brand-soft p-3.5 text-brand-ink"><Icon className="h-7 w-7" aria-hidden /></div>
      <p className="text-base font-bold">{title}</p>
      {hint && <p className="mt-1 max-w-sm text-sm text-muted">{hint}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry }) {
  return (
    <div role="alert" className="flex flex-col items-center justify-center px-6 py-12 text-center">
      <div className="mb-3 rounded-2xl bg-bad-soft p-3.5 text-bad"><AlertTriangle className="h-7 w-7" aria-hidden /></div>
      <p className="font-bold">We could not load this</p>
      <p className="mt-1 max-w-sm text-sm text-muted">{message}</p>
      {onRetry && <Button className="mt-4" variant="secondary" icon={RotateCw} onClick={onRetry}>Try again</Button>}
    </div>
  );
}

export function InlineError({ message }) {
  if (!message) return null;
  return <p role="alert" className="rounded-xl border border-bad/30 bg-bad-soft px-3.5 py-2.5 text-sm font-medium text-bad">{message}</p>;
}

export function SearchBar({ value, onChange, placeholder = 'Search…', className }) {
  return (
    <div className={clsx('relative', className)}>
      <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
      <input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} className="field pl-10 pr-10" />
      {value && (
        <button onClick={() => onChange('')} aria-label="Clear search" className="absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center text-muted hover:text-ink">
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
