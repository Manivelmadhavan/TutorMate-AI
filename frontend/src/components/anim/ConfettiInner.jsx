import { useEffect, useMemo } from 'react';
import { motion } from 'framer-motion';
import { Trophy } from 'lucide-react';

const COLORS = ['#4f46e5', '#facc15', '#16a34a', '#ec4899', '#0ea5e9', '#f97316'];

// Only transform + opacity are animated, so it stays smooth on low-end phones.
export default function ConfettiInner({ reduce, message = 'Great job!', onDone }) {
  useEffect(() => {
    const t = setTimeout(() => onDone?.(), reduce ? 2200 : 3200);
    return () => clearTimeout(t);
  }, [onDone, reduce]);

  const pieces = useMemo(
    () => Array.from({ length: 36 }, (_, i) => ({
      id: i, x: (Math.random() - 0.5) * 520, rot: Math.random() * 720 - 360, delay: Math.random() * 0.25,
      color: COLORS[i % COLORS.length], w: 6 + Math.random() * 6, h: 10 + Math.random() * 8,
    })),
    []
  );

  return (
    <div className="pointer-events-none fixed inset-0 z-[80] flex items-center justify-center" role="status">
      {!reduce && pieces.map((p) => (
        <motion.span
          key={p.id}
          className="absolute rounded-sm"
          style={{ background: p.color, width: p.w, height: p.h, top: '35%' }}
          initial={{ x: 0, y: 0, opacity: 1, rotate: 0 }}
          animate={{ x: p.x, y: [0, -140, 380], opacity: [1, 1, 0], rotate: p.rot }}
          transition={{ duration: 2.2, delay: p.delay, ease: 'easeOut' }}
          aria-hidden
        />
      ))}
      <motion.div initial={{ scale: 0, rotate: -12 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', damping: 11 }} className="flex flex-col items-center gap-2 rounded-3xl bg-surface px-8 py-6 shadow-2xl ring-1 ring-line">
        <div className="rounded-full bg-accent p-4 text-slate-900"><Trophy className="h-10 w-10" aria-hidden /></div>
        <p className="text-lg font-extrabold">{message}</p>
      </motion.div>
    </div>
  );
}
