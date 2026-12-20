import { Suspense, useCallback, useEffect, useState } from 'react';
import { NavLink, Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  LayoutDashboard, Users, CalendarDays, ClipboardCheck, NotebookPen, FileText, BarChart3, Settings, GraduationCap,
  LogOut, Moon, Sun, MoreHorizontal, BookOpen, Trophy, UserCircle, AlertTriangle, Gift, Award, MessageCircle,
} from 'lucide-react';
import clsx from 'clsx';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { Avatar, Dropdown, Modal } from '../ui';
import { Loader } from '../anim';
import { PageTransition } from '../anim/Motion';
import api from '../../api/client';

const NAV = {
  TEACHER: [
    { to: '/teacher', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/teacher/students', label: 'Students', icon: Users },
    { to: '/teacher/schedule', label: 'Schedule', icon: CalendarDays },
    { to: '/teacher/attendance', label: 'Attendance', icon: ClipboardCheck },
    { to: '/teacher/homework', label: 'Homework', icon: NotebookPen },
    { to: '/teacher/tests', label: 'Tests & Marks', icon: FileText },
    { to: '/teacher/reports', label: 'Reports', icon: BarChart3 },
    { to: '/teacher/leaderboard', label: 'Leaderboard', icon: Award },
    { to: '/teacher/chat', label: 'Class Chat', icon: MessageCircle },
    { to: '/teacher/settings', label: 'Settings', icon: Settings },
  ],
  STUDENT: [
    { to: '/student', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/student/schedule', label: 'My Schedule', icon: CalendarDays },
    { to: '/student/rewards', label: 'Rewards', icon: Gift },
    { to: '/student/homework', label: 'My Homework', icon: BookOpen },
    { to: '/student/chat', label: 'Class Chat', icon: MessageCircle },
    { to: '/student/attendance', label: 'My Attendance', icon: ClipboardCheck },
    { to: '/student/marks', label: 'My Marks', icon: Trophy },
    { to: '/student/profile', label: 'Profile', icon: UserCircle },
  ],
};

export function Logo({ to = '/' }) {
  return (
    <Link to={to} className="flex items-center gap-2.5 rounded-lg" aria-label="TutorMate AI home">
      <span className="rounded-xl bg-brand p-2 text-onbrand"><GraduationCap className="h-5 w-5" aria-hidden /></span>
      <span className="text-lg font-extrabold tracking-tight">TutorMate <span className="text-brand">AI</span></span>
    </Link>
  );
}

export function ThemeToggle() {
  const { dark, toggle } = useTheme();
  return (
    <button onClick={toggle} aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'} className="flex h-11 w-11 items-center justify-center rounded-xl text-ink hover:bg-surface2">
      {dark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
    </button>
  );
}

function SideLink({ item, onClick }) {
  return (
    <NavLink to={item.to} end={item.end} onClick={onClick} className={({ isActive }) => clsx('relative flex min-h-[44px] items-center gap-3 rounded-xl px-3 text-sm font-semibold transition', isActive ? 'text-brand-ink' : 'text-muted hover:bg-surface2 hover:text-ink')}>
      {({ isActive }) => (
        <>
          {isActive && <motion.span layoutId="side-active" className="absolute inset-0 rounded-xl bg-brand-soft" transition={{ type: 'spring', damping: 30, stiffness: 400 }} />}
          <item.icon className="relative h-[18px] w-[18px]" aria-hidden />
          <span className="relative">{item.label}</span>
        </>
      )}
    </NavLink>
  );
}

export default function AppShell() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [more, setMore] = useState(false);
  const [chatUnread, setChatUnread] = useState(0);
  const nav = NAV[user.role];
  const base = nav[0].to;
  const bottom = user.role === 'TEACHER'
    ? [nav[0], nav[1], nav[2], nav.find((item) => item.to === '/teacher/leaderboard')]
    : [nav[0], nav[1], nav.find((item) => item.to === '/student/chat'), nav.find((item) => item.to === '/student/homework')];
  const moreNav = nav.filter((item) => !bottom.some((visible) => visible.to === item.to));
  const settingsPath = user.role === 'TEACHER' ? '/teacher/settings' : '/student/profile';
  const closeMore = useCallback(() => setMore(false), []);

  useEffect(() => { setMore(false); }, [location.pathname]);
  useEffect(() => {
    let active = true;
    const refresh = () => api.get('/chat/groups').then(({ data }) => {
      if (active) setChatUnread((data.data || []).reduce((sum, group) => sum + group.unreadCount, 0));
    }).catch(() => {});
    refresh(); const timer = setInterval(refresh, 5000);
    return () => { active = false; clearInterval(timer); };
  }, [user.role]);

  const doLogout = () => { logout(); navigate('/login', { replace: true }); };

  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-line bg-surface lg:flex">
        <div className="px-5 py-5"><Logo to={base} /></div>
        <nav className="flex-1 space-y-1 overflow-y-auto px-3" aria-label="Main">
          {nav.map((n) => <SideLink key={n.to} item={n} />)}
        </nav>
        <div className="border-t border-line p-4">
          <div className="flex items-center gap-3">
            <Avatar name={user.name} size={40} />
            <div className="min-w-0"><p className="truncate text-sm font-bold">{user.name}</p><p className="truncate text-xs text-muted">{user.email || user.username}</p></div>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col pb-20 lg:pb-0">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-line bg-surface/90 px-4 backdrop-blur sm:px-6">
          <div className="lg:hidden"><Logo to={base} /></div>
          <div className="hidden lg:block" />
          <div className="flex items-center gap-1">
            <ThemeToggle />
            <Dropdown
              label="Account menu"
              trigger={<Avatar name={user.name} size={34} />}
              items={[
                { label: user.role === 'TEACHER' ? 'Settings' : 'Profile & password', icon: Settings, onClick: () => navigate(settingsPath) },
                { label: 'Sign out', icon: LogOut, danger: true, onClick: doLogout },
              ]}
            />
          </div>
        </header>

        {user.mustChangePassword && (
          <div role="alert" className="flex items-center gap-3 border-b border-warn/30 bg-warn-soft px-4 py-2.5 text-sm font-medium text-warn sm:px-6">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden />
            <span>You are using a temporary password. <Link to={settingsPath} className="font-bold underline">Change it now</Link>.</span>
          </div>
        )}

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-5 sm:px-6 lg:px-8 lg:py-8">
          <Suspense fallback={<Loader />}>
            <PageTransition key={location.pathname}><Outlet /></PageTransition>
          </Suspense>
        </main>
      </div>

      <nav aria-label="Primary" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        {bottom.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => clsx('relative flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold', isActive ? 'text-brand-ink' : 'text-muted')}>
            {({ isActive }) => (
              <>
                {isActive && <motion.span layoutId="bottom-active" className="absolute top-0 h-0.5 w-10 rounded-full bg-brand" transition={{ type: 'spring', damping: 30, stiffness: 400 }} />}
                <span className="relative"><n.icon className="h-5 w-5" aria-hidden />{n.to.endsWith('/chat') && chatUnread > 0 && <span className="absolute -right-2 -top-2 min-w-4 rounded-full bg-bad px-1 text-center text-[9px] leading-4 text-white">{chatUnread > 99 ? '99+' : chatUnread}</span>}</span>
                <span className="max-w-full truncate px-1">{n.label.replace('My ', '')}</span>
              </>
            )}
          </NavLink>
        ))}
        <button onClick={() => setMore(true)} className="flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold text-muted" aria-haspopup="dialog">
          <MoreHorizontal className="h-5 w-5" aria-hidden /> More
        </button>
      </nav>

      <Modal open={more} onClose={closeMore} title="More">
        <ul className="space-y-1 pb-2">
          {moreNav.map((n) => (
            <li key={n.to}>
              <button type="button" onClick={() => { navigate(n.to); closeMore(); }} className="flex min-h-[48px] w-full items-center gap-3 rounded-xl px-3 text-left font-semibold hover:bg-surface2">
                <n.icon className="h-5 w-5 text-brand" aria-hidden /> {n.label}{n.to.endsWith('/chat') && chatUnread > 0 && <span className="ml-auto rounded-full bg-bad px-2 py-0.5 text-xs text-white">{chatUnread}</span>}
              </button>
            </li>
          ))}
          <li>
            <button onClick={doLogout} className="flex min-h-[48px] w-full items-center gap-3 rounded-xl px-3 font-semibold text-bad hover:bg-surface2"><LogOut className="h-5 w-5" aria-hidden /> Sign out</button>
          </li>
        </ul>
      </Modal>
    </div>
  );
}
