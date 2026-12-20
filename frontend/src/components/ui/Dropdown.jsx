import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';

// Menu with outside-click, Esc and arrow-key support. items: [{ label, icon, onClick, danger, to? }]
export function Dropdown({ trigger, items, align = 'right', label = 'Menu' }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    const away = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const key = (e) => {
      if (e.key === 'Escape') { setOpen(false); ref.current?.querySelector('button')?.focus(); }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const btns = [...ref.current.querySelectorAll('[role="menuitem"]')];
        const i = btns.indexOf(document.activeElement);
        btns[(i + (e.key === 'ArrowDown' ? 1 : btns.length - 1)) % btns.length]?.focus();
      }
    };
    document.addEventListener('mousedown', away);
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('mousedown', away); document.removeEventListener('keydown', key); };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open} aria-label={label} className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl hover:bg-surface2">
        {trigger}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.12 }}
            className={`absolute z-40 mt-1 w-56 rounded-xl border border-line bg-surface p-1.5 shadow-xl ${align === 'right' ? 'right-0' : 'left-0'}`}
          >
            {items.map((it) => (
              <button
                key={it.label}
                role="menuitem"
                onClick={() => { setOpen(false); it.onClick?.(); }}
                className={`flex min-h-[44px] w-full items-center gap-3 rounded-lg px-3 text-left text-sm font-medium hover:bg-surface2 ${it.danger ? 'text-bad' : 'text-ink'}`}
              >
                {it.icon && <it.icon className="h-4 w-4" aria-hidden />} {it.label}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
