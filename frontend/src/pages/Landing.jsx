import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ClipboardCheck, NotebookPen, FileText, CalendarDays, TrendingUp, Menu, X, LogIn, UserPlus, Send, Mail,
  ArrowRight, GraduationCap, Layers, Users, Sparkles,
} from 'lucide-react';
import { useAuth, homeFor } from '../context/AuthContext';
import api, { errorMessage } from '../api/client';
import { Button, Input, Textarea, Card, InlineError } from '../components/ui';
import { Logo, ThemeToggle } from '../components/layout/AppShell';
import { FloatingIcons, RotatingWord } from '../components/anim';
import { Reveal } from '../components/anim/Motion';
import { useCountUp } from '../hooks/useApi';

const FEATURES = [
  { icon: ClipboardCheck, title: 'Attendance', text: 'Mark present, late or absent in one tap, fix past records, and see monthly percentages for every student.' },
  { icon: NotebookPen, title: 'Homework', text: 'Assign work to a whole standard or chosen students, collect submissions, review and leave feedback.' },
  { icon: FileText, title: 'Tests and Marks', text: 'Create tests, enter marks for the whole class quickly, and get percentage, grade and rank automatically.' },
  { icon: CalendarDays, title: 'Schedule', text: 'A weekly timetable with clash detection, so two classes never land on top of each other.' },
  { icon: TrendingUp, title: 'Progress tracking', text: 'Attendance, homework completion and marks trends together, for every student, in one clear report.' },
];

const STEPS = [
  { icon: UserPlus, title: 'Add your students', text: 'Create each student with a login in under a minute, and set their standard, subjects and batch.' },
  { icon: CalendarDays, title: 'Plan the week', text: 'Schedule classes, mark attendance, and give homework as the week goes on.' },
  { icon: TrendingUp, title: 'Watch progress grow', text: 'Enter test marks and see trends. Students sign in to see their own schedule, homework and results.' },
];

const STATS = [
  { icon: Layers, value: 12, label: 'Standards, 1st to 12th' },
  { icon: Sparkles, value: 5, label: 'Core modules in one app' },
  { icon: Users, value: 50, label: 'Students, comfortably', prefix: 'Up to ' },
];

const scrollTo = (id) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });

function StatItem({ icon: Icon, value, label, prefix = '' }) {
  const n = useCountUp(value, 1400);
  return (
    <div className="flex items-center gap-4">
      <div className="rounded-2xl bg-accent-soft p-3.5 text-warn"><Icon className="h-6 w-6" aria-hidden /></div>
      <div>
        <p className="text-3xl font-extrabold">{prefix}{Math.round(n)}</p>
        <p className="text-sm text-muted">{label}</p>
      </div>
    </div>
  );
}

function Illustration() {
  return (
    <svg viewBox="0 0 440 360" className="h-auto w-full max-w-md drop-shadow-xl" role="img" aria-label="A notebook with a progress chart, a pencil and a graduation cap">
      <rect x="40" y="40" width="300" height="270" rx="22" fill="rgb(var(--surface))" stroke="rgb(var(--line))" strokeWidth="3" />
      <rect x="40" y="40" width="300" height="48" rx="22" fill="rgb(var(--brand))" />
      <rect x="40" y="66" width="300" height="22" fill="rgb(var(--brand))" />
      {[0, 1, 2, 3].map((i) => <line key={i} x1="64" x2="316" y1={118 + i * 26} y2={118 + i * 26} stroke="rgb(var(--line))" strokeWidth="2" />)}
      <rect x="64" y="196" width="34" height="70" rx="8" fill="rgb(var(--brand-soft))" />
      <rect x="112" y="170" width="34" height="96" rx="8" fill="rgb(var(--brand))" opacity="0.6" />
      <rect x="160" y="140" width="34" height="126" rx="8" fill="rgb(var(--brand))" />
      <rect x="208" y="156" width="34" height="110" rx="8" fill="rgb(var(--accent))" />
      <circle cx="286" cy="206" r="32" fill="none" stroke="rgb(var(--surface2))" strokeWidth="12" />
      <circle cx="286" cy="206" r="32" fill="none" stroke="rgb(var(--ok))" strokeWidth="12" strokeDasharray="161 201" strokeLinecap="round" transform="rotate(-90 286 206)" />
      <g transform="translate(320 60) rotate(28)">
        <rect width="20" height="150" rx="6" fill="rgb(var(--accent))" />
        <polygon points="0,150 20,150 10,176" fill="#f5d0a9" />
        <rect y="-14" width="20" height="18" rx="6" fill="#f472b6" />
      </g>
      <g transform="translate(262 4)">
        <polygon points="70,10 140,38 70,66 0,38" fill="#1e293b" />
        <path d="M28 52v26c0 10 84 10 84 0V52l-42 18z" fill="#334155" />
        <line x1="136" y1="40" x2="136" y2="74" stroke="rgb(var(--accent))" strokeWidth="4" />
        <circle cx="136" cy="78" r="6" fill="rgb(var(--accent))" />
      </g>
    </svg>
  );
}

function ContactForm() {
  const [form, setForm] = useState({ name: '', email: '', message: '' });
  const [errors, setErrors] = useState({});
  const [state, setState] = useState({ busy: false, error: '', done: false });
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const v = {};
    if (form.name.trim().length < 2) v.name = 'Please enter your name';
    if (!/^\S+@\S+\.\S+$/.test(form.email)) v.email = 'Enter a valid email address';
    if (form.message.trim().length < 10) v.message = 'Please write at least 10 characters';
    setErrors(v);
    if (Object.keys(v).length) return;
    setState({ busy: true, error: '', done: false });
    try {
      await api.post('/contact', form);
      setForm({ name: '', email: '', message: '' });
      setState({ busy: false, error: '', done: true });
    } catch (err) {
      setState({ busy: false, error: errorMessage(err), done: false });
    }
  };

  if (state.done) {
    return (
      <div role="status" className="flex flex-col items-center gap-3 py-10 text-center">
        <div className="rounded-full bg-ok-soft p-4 text-ok"><Send className="h-7 w-7" aria-hidden /></div>
        <p className="text-lg font-bold">Message sent</p>
        <p className="text-sm text-muted">Thank you. We will get back to you soon.</p>
        <Button variant="secondary" onClick={() => setState({ busy: false, error: '', done: false })}>Send another</Button>
      </div>
    );
  }
  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <InlineError message={state.error} />
      <Input label="Your name" value={form.name} onChange={set('name')} error={errors.name} autoComplete="name" />
      <Input label="Email" type="email" value={form.email} onChange={set('email')} error={errors.email} autoComplete="email" />
      <Textarea label="How can we help?" value={form.message} onChange={set('message')} error={errors.message} />
      <Button type="submit" loading={state.busy} icon={Send} className="w-full">Send message</Button>
    </form>
  );
}

export default function Landing() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const links = [['features', 'Features'], ['how', 'How it works'], ['contact', 'Contact']];
  const go = (id) => { setOpen(false); scrollTo(id); };
  const cta = user ? { to: homeFor(user), label: 'Go to dashboard' } : { to: '/login', label: 'Login' };

  return (
    <div className="min-h-screen bg-bg">
      <header className="sticky top-0 z-40 border-b border-line bg-surface/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Logo />
          <nav className="hidden items-center gap-1 md:flex" aria-label="Site">
            {links.map(([id, l]) => <button key={id} onClick={() => go(id)} className="min-h-[44px] rounded-lg px-3.5 text-sm font-semibold text-muted hover:text-ink">{l}</button>)}
          </nav>
          <div className="flex items-center gap-1">
            <ThemeToggle />
            <Button as={Link} to={cta.to} icon={LogIn} className="hidden sm:inline-flex">{cta.label}</Button>
            <button className="flex h-11 w-11 items-center justify-center rounded-xl hover:bg-surface2 md:hidden" onClick={() => setOpen((o) => !o)} aria-label="Toggle menu" aria-expanded={open}>
              {open ? <X /> : <Menu />}
            </button>
          </div>
        </div>
        {open && (
          <div className="space-y-1 border-t border-line px-4 py-3 md:hidden">
            {links.map(([id, l]) => <button key={id} onClick={() => go(id)} className="flex min-h-[44px] w-full items-center rounded-lg px-3 text-left font-semibold hover:bg-surface2">{l}</button>)}
            <Button as={Link} to={cta.to} icon={LogIn} className="mt-2 w-full">{cta.label}</Button>
          </div>
        )}
      </header>

      <section className="hero-bg relative animate-gradient-pan overflow-hidden">
        <FloatingIcons />
        <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 sm:px-6 md:grid-cols-2 md:py-24">
          <div>
            <motion.p initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="mb-4 inline-flex items-center gap-2 rounded-full bg-surface px-3.5 py-1.5 text-sm font-semibold text-brand-ink shadow-sm ring-1 ring-line">
              <GraduationCap className="h-4 w-4" aria-hidden /> Home tuition, organised
            </motion.p>
            <motion.h1 initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 }} className="text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl">
              Every class, every mark, every student&nbsp;— all in one place.
            </motion.h1>
            <motion.p initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.16 }} className="mt-5 text-lg text-muted">
              Stop juggling notebooks and messages. Keep <RotatingWord words={['Attendance', 'Homework', 'Marks', 'Schedules']} /> organised, and let your students see their own progress.
            </motion.p>
            <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.24 }} className="mt-8 flex flex-wrap gap-3">
              <Button as={Link} to={cta.to} size="lg" icon={LogIn}>{cta.label}</Button>
              <Button variant="secondary" size="lg" onClick={() => scrollTo('features')}>See features <ArrowRight className="h-4 w-4" /></Button>
            </motion.div>
          </div>
          <motion.div initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.2, duration: 0.6 }} className="flex justify-center">
            <Illustration />
          </motion.div>
        </div>
      </section>

      <section id="features" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-20 sm:px-6">
        <Reveal className="mx-auto mb-12 max-w-2xl text-center">
          <h2 className="text-3xl font-extrabold">Everything a tutor needs</h2>
          <p className="mt-3 text-muted">Five tools that work together, so nothing falls through the cracks.</p>
        </Reveal>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f, i) => (
            <Reveal key={f.title} delay={i * 0.06}>
              <Card hover className="h-full p-6">
                <div className="mb-4 inline-flex rounded-2xl bg-brand-soft p-3.5 text-brand-ink"><f.icon className="h-6 w-6" aria-hidden /></div>
                <h3 className="text-lg font-bold">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{f.text}</p>
              </Card>
            </Reveal>
          ))}
        </div>
      </section>

      <section id="how" className="chalk scroll-mt-20 border-y border-line bg-surface">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <Reveal className="mx-auto mb-12 max-w-2xl text-center"><h2 className="text-3xl font-extrabold">How it works</h2></Reveal>
          <ol className="grid gap-8 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <Reveal as="li" key={s.title} delay={i * 0.08}>
                <div className="relative">
                  <span className="absolute -left-1 -top-3 text-6xl font-extrabold text-accent/40" aria-hidden>{i + 1}</span>
                  <div className="relative pt-8"><s.icon className="mb-3 h-7 w-7 text-brand" aria-hidden /><h3 className="text-lg font-bold">{s.title}</h3><p className="mt-2 text-sm text-muted">{s.text}</p></div>
                </div>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <Reveal className="grid gap-8 rounded-3xl border border-line bg-surface p-8 shadow-card sm:grid-cols-3">
          {STATS.map((s) => <StatItem key={s.label} {...s} />)}
        </Reveal>
      </section>

      <section id="contact" className="scroll-mt-20 border-t border-line bg-surface">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-20 sm:px-6 md:grid-cols-2">
          <Reveal>
            <h2 className="text-3xl font-extrabold">Get in touch</h2>
            <p className="mt-3 text-muted">Questions about using TutorMate AI for your tuition classes? Send a message and we will reply.</p>
            <p className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-brand-ink"><Mail className="h-4 w-4" aria-hidden /> We read every message</p>
          </Reveal>
          <Reveal delay={0.1}><Card className="p-6"><ContactForm /></Card></Reveal>
        </div>
      </section>

      <footer className="border-t border-line bg-bg">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-8 text-sm text-muted sm:flex-row sm:px-6">
          <Logo />
          <p>© {new Date().getFullYear()} TutorMate AI. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
