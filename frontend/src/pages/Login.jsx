import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Eye, EyeOff, LogIn, ArrowLeft, BookOpen, CalendarDays, Trophy } from 'lucide-react';
import { useAuth, homeFor } from '../context/AuthContext';
import { errorMessage } from '../api/client';
import { Button, Input, InlineError } from '../components/ui';
import { Logo, ThemeToggle } from '../components/layout/AppShell';
import { FloatingIcons } from '../components/anim';

// One login for everyone. The role is decided by the server from the account.
export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(false);
  const [show, setShow] = useState(false);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    const v = {};
    if (!identifier.trim()) v.identifier = 'Enter your email or username';
    if (!password) v.password = 'Enter your password';
    setErrors(v);
    setFormError('');
    if (Object.keys(v).length) return;
    setBusy(true);
    try {
      const user = await login(identifier.trim(), password, remember);
      navigate(homeFor(user), { replace: true });
    } catch (err) {
      setFormError(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="hero-bg relative hidden animate-gradient-pan flex-col justify-between overflow-hidden p-10 lg:flex">
        <FloatingIcons />
        <div className="relative"><Logo /></div>
        <div className="relative max-w-md space-y-6">
          <h2 className="text-3xl font-extrabold leading-tight">Welcome back to your classroom.</h2>
          <ul className="space-y-4 text-muted">
            {[[CalendarDays, 'Your schedule and homework, always up to date'], [BookOpen, 'Submit and review work in one place'], [Trophy, 'Marks and progress, clearly shown']].map(([I, t]) => (
              <li key={t} className="flex items-center gap-3"><span className="rounded-xl bg-surface p-2.5 text-brand shadow-sm"><I className="h-5 w-5" aria-hidden /></span>{t}</li>
            ))}
          </ul>
        </div>
        <p className="relative text-sm text-muted">© {new Date().getFullYear()} TutorMate AI</p>
      </div>

      <div className="relative flex flex-col px-4 py-6 sm:px-10">
        <div className="flex items-center justify-between">
          <Link to="/" className="inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-muted hover:text-ink"><ArrowLeft className="h-4 w-4" aria-hidden /> Home</Link>
          <ThemeToggle />
        </div>
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-8">
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
            <div className="mb-8 lg:hidden"><Logo /></div>
            <h1 className="text-3xl font-extrabold">Login</h1>
            <p className="mb-7 mt-1.5 text-muted">Sign in to continue.</p>

            <form onSubmit={submit} className="space-y-4" noValidate>
              <InlineError message={formError} />
              <Input label="Email or username" value={identifier} onChange={(e) => setIdentifier(e.target.value)} error={errors.identifier} autoComplete="username" autoFocus />
              <div>
                <label htmlFor="pw" className="label">Password</label>
                <div className="relative">
                  <input
                    id="pw" type={show ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password"
                    aria-invalid={!!errors.password || undefined} aria-describedby={errors.password ? 'pw-err' : undefined}
                    className={`field pr-12 ${errors.password ? 'field-error' : ''}`}
                  />
                  <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show} className="absolute right-0 top-0 flex h-11 w-11 items-center justify-center text-muted hover:text-ink">
                    {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {errors.password && <p id="pw-err" role="alert" className="mt-1 text-xs font-medium text-bad">{errors.password}</p>}
              </div>
              <label className="flex min-h-[44px] cursor-pointer items-center gap-3 text-sm font-medium">
                <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="h-5 w-5 rounded border-line accent-[rgb(var(--brand))]" />
                Remember me
              </label>
              <Button type="submit" loading={busy} icon={LogIn} size="lg" className="w-full">{busy ? 'Signing in…' : 'Sign in'}</Button>
            </form>
          </motion.div>
        </div>
      </div>
    </div>
  );
}
