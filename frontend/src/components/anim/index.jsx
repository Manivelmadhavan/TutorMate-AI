import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { BookOpen, Check, Pencil, GraduationCap, Atom, Calculator, Globe, Lightbulb } from 'lucide-react';
import { useCountUp } from '../../hooks/useApi';

// ---------- Loader: a bouncing book instead of a plain spinner ----------
export function Loader({ label = 'Loading…', full }) {
  return (
    <div role="status" className={`flex flex-col items-center justify-center gap-3 ${full ? 'min-h-screen' : 'py-16'}`}>
      <div className="relative h-14 w-14">
        <motion.div className="absolute inset-x-0 top-0 flex justify-center text-brand" animate={{ y: [0, -14, 0] }} transition={{ duration: 0.8, repeat: Infinity, ease: 'easeOut' }}>
          <BookOpen className="h-9 w-9" aria-hidden />
        </motion.div>
        <motion.div className="absolute -right-1 bottom-4 text-accent" animate={{ rotate: [0, 20, 0] }} transition={{ duration: 0.8, repeat: Infinity }}>
          <Pencil className="h-5 w-5" aria-hidden />
        </motion.div>
        <motion.div className="absolute bottom-0 left-1/2 h-1.5 w-8 -translate-x-1/2 rounded-full bg-line" animate={{ scaleX: [1, 0.6, 1] }} transition={{ duration: 0.8, repeat: Infinity }} />
      </div>
      <p className="text-sm font-medium text-muted">{label}</p>
    </div>
  );
}

// ---------- Progress ring (attendance, marks) ----------
export function ProgressRing({ value, size = 112, stroke = 10, tone = 'brand', label, sub }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = value == null ? 0 : Math.max(0, Math.min(100, value));
  const shown = useCountUp(value == null ? null : value);
  const color = { brand: 'rgb(var(--brand))', ok: 'rgb(var(--ok))', warn: 'rgb(var(--warn))', bad: 'rgb(var(--bad))' }[tone];
  return (
    <div className="relative inline-flex flex-col items-center" style={{ width: size }}>
      <svg width={size} height={size} role="img" aria-label={`${label || 'Progress'}: ${value == null ? 'no data' : `${Math.round(v)} percent`}`} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgb(var(--surface2))" strokeWidth={stroke} />
        <motion.circle
          cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c * (1 - v / 100) }} transition={{ duration: 1, ease: 'easeOut' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-xl font-extrabold">{value == null ? '—' : `${Math.round(shown)}%`}</span>
        {sub && <span className="text-[11px] text-muted">{sub}</span>}
      </div>
      {label && <span className="mt-2 text-sm font-semibold">{label}</span>}
    </div>
  );
}

// ---------- Checkmark pop (attendance saved, homework submitted) ----------
export function CheckPop({ show, message, onDone }) {
  useEffect(() => {
    if (!show) return;
    const t = setTimeout(() => onDone?.(), 1400);
    return () => clearTimeout(t);
  }, [show, onDone]);
  return (
    <AnimatePresence>
      {show && (
        <motion.div className="pointer-events-none fixed inset-0 z-[70] flex items-center justify-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} role="status">
          <motion.div initial={{ scale: 0.6 }} animate={{ scale: 1 }} transition={{ type: 'spring', damping: 14 }} className="flex flex-col items-center gap-3 rounded-3xl bg-surface px-10 py-8 shadow-2xl ring-1 ring-line">
            <svg width="72" height="72" viewBox="0 0 72 72" aria-hidden>
              <motion.circle cx="36" cy="36" r="32" fill="none" stroke="rgb(var(--ok))" strokeWidth="5" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.45 }} />
              <motion.path d="M22 37l10 10 18-21" fill="none" stroke="rgb(var(--ok))" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 0.35, duration: 0.35 }} />
            </svg>
            {message && <p className="text-base font-bold">{message}</p>}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// ---------- Confetti / trophy: lazy so it costs nothing until used ----------
const ConfettiInner = lazy(() => import('./ConfettiInner'));
export function Celebrate({ show, message, onDone }) {
  const reduce = useReducedMotion();
  if (!show) return null;
  return (
    <Suspense fallback={null}>
      <ConfettiInner reduce={reduce} message={message} onDone={onDone} />
    </Suspense>
  );
}

// ---------- Hero: floating education icons ----------
const ICONS = [
  { I: BookOpen, x: '6%', y: '18%', d: 0, s: 38 }, { I: Pencil, x: '88%', y: '14%', d: 0.8, s: 32 },
  { I: GraduationCap, x: '82%', y: '58%', d: 1.4, s: 44 }, { I: Atom, x: '10%', y: '66%', d: 0.4, s: 36 },
  { I: Calculator, x: '48%', y: '8%', d: 1.1, s: 30 }, { I: Globe, x: '94%', y: '84%', d: 0.2, s: 34 },
  { I: Lightbulb, x: '22%', y: '88%', d: 1.7, s: 32 },
];
export function FloatingIcons() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      {ICONS.map(({ I, x, y, d, s }, i) => (
        <span key={i} className="absolute animate-float text-brand/25" style={{ left: x, top: y, animationDelay: `${d}s` }}>
          <I width={s} height={s} />
        </span>
      ))}
    </div>
  );
}

// ---------- Word rotation on the hero headline ----------
export function RotatingWord({ words, interval = 2200 }) {
  const [i, setI] = useState(0);
  const reduce = useReducedMotion();
  useEffect(() => {
    if (reduce) return;
    const t = setInterval(() => setI((n) => (n + 1) % words.length), interval);
    return () => clearInterval(t);
  }, [words, interval, reduce]);
  const w = useMemo(() => words[i], [words, i]);
  return (
    <span className="relative inline-block min-w-[6ch] text-brand">
      <AnimatePresence mode="wait">
        <motion.span key={w} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -14 }} transition={{ duration: 0.3 }} className="inline-block">
          {w}
        </motion.span>
      </AnimatePresence>
      <span className="absolute -bottom-1 left-0 h-1.5 w-full rounded-full bg-accent/70" aria-hidden />
    </span>
  );
}

export { Check };
