import { useId } from 'react';
import { motion } from 'framer-motion';
import clsx from 'clsx';

// Animated active indicator slides between tabs (layoutId). Arrow keys move focus.
export function Tabs({ tabs, value, onChange, className }) {
  const uid = useId();
  const onKey = (e, i) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const next = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
    onChange(next.value);
    document.getElementById(`${uid}-${next.value}`)?.focus();
  };
  return (
    <div role="tablist" className={clsx('flex gap-1 overflow-x-auto rounded-xl bg-surface2 p-1', className)}>
      {tabs.map((t, i) => {
        const active = t.value === value;
        return (
          <button
            key={t.value}
            id={`${uid}-${t.value}`}
            role="tab"
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(t.value)}
            onKeyDown={(e) => onKey(e, i)}
            className={clsx('relative min-h-[40px] whitespace-nowrap rounded-lg px-4 text-sm font-semibold transition', active ? 'text-brand-ink' : 'text-muted hover:text-ink')}
          >
            {active && <motion.span layoutId={`${uid}-pill`} className="absolute inset-0 rounded-lg bg-surface shadow" transition={{ type: 'spring', damping: 30, stiffness: 400 }} />}
            <span className="relative">{t.label}</span>
          </button>
        );
      })}
    </div>
  );
}
