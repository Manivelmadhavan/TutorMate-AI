import { forwardRef, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import clsx from 'clsx';
import { Loader2 } from 'lucide-react';

const variants = {
  primary: 'bg-brand text-onbrand shadow-sm hover:brightness-110',
  accent: 'bg-accent text-slate-900 shadow-sm hover:brightness-105',
  secondary: 'border border-line bg-surface text-ink hover:bg-surface2',
  ghost: 'text-ink hover:bg-surface2',
  danger: 'bg-bad text-white hover:brightness-110',
};
const sizes = { sm: 'min-h-[36px] px-3 text-sm', md: 'min-h-[44px] px-4 text-sm', lg: 'min-h-[48px] px-6 text-base' };

// Press effect (scale) plus a short ripple from the pointer position. Both use transform/opacity only.
export const Button = forwardRef(function Button(
  { variant = 'primary', size = 'md', loading, icon: Icon, children, className, disabled, as: As, onClick, ...rest }, ref
) {
  const [ripples, setRipples] = useState([]);
  // Created once per target component, never during every render (that would remount the element).
  const Comp = useMemo(() => (As ? (motion.create ? motion.create(As) : motion(As)) : motion.button), [As]);

  const press = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    const id = Date.now() + Math.random();
    setRipples((s) => [...s, { id, x: e.clientX - r.left, y: e.clientY - r.top }]);
    setTimeout(() => setRipples((s) => s.filter((x) => x.id !== id)), 500);
    onClick?.(e);
  };

  return (
    <Comp
      ref={ref}
      whileTap={disabled || loading ? undefined : { scale: 0.97 }}
      onClick={press}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={clsx(
        'relative inline-flex select-none items-center justify-center gap-2 overflow-hidden rounded-xl font-semibold transition',
        'disabled:cursor-not-allowed disabled:opacity-60', variants[variant], sizes[size], className
      )}
      {...rest}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : Icon && <Icon className="h-4 w-4" aria-hidden />}
      {children}
      {ripples.map((r) => (
        <motion.span
          key={r.id}
          initial={{ scale: 0, opacity: 0.35 }}
          animate={{ scale: 4, opacity: 0 }}
          transition={{ duration: 0.5 }}
          className="pointer-events-none absolute h-16 w-16 rounded-full bg-white/60"
          style={{ left: r.x - 32, top: r.y - 32 }}
          aria-hidden
        />
      ))}
    </Comp>
  );
});
