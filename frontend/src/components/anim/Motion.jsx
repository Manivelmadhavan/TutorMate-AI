import { motion, useReducedMotion } from 'framer-motion';

// Scroll-reveal: fades and slides up once as the section enters the viewport.
export function Reveal({ children, delay = 0, className, as = 'div' }) {
  const reduce = useReducedMotion();
  const Comp = motion[as];
  return (
    <Comp
      className={className}
      initial={reduce ? false : { opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.55, delay, ease: 'easeOut' }}
    >
      {children}
    </Comp>
  );
}

// Staggered entrance for lists and card grids.
const container = { hidden: {}, show: { transition: { staggerChildren: 0.06 } } };
const item = { hidden: { opacity: 0, y: 14 }, show: { opacity: 1, y: 0, transition: { duration: 0.35, ease: 'easeOut' } } };

export function Stagger({ children, className, as = 'div' }) {
  const Comp = motion[as];
  return <Comp className={className} variants={container} initial="hidden" animate="show">{children}</Comp>;
}
export function StaggerItem({ children, className, as = 'div' }) {
  const Comp = motion[as];
  return <Comp className={className} variants={item}>{children}</Comp>;
}

export function PageTransition({ children }) {
  const reduce = useReducedMotion();
  return (
    <motion.div initial={reduce ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25, ease: 'easeOut' }}>
      {children}
    </motion.div>
  );
}
