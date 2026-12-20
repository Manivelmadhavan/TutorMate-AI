import { Link } from 'react-router-dom';
import { Home, Compass } from 'lucide-react';
import { Button } from '../components/ui';
import { Logo } from '../components/layout/AppShell';

export default function NotFound() {
  return (
    <div className="chalk flex min-h-screen flex-col items-center justify-center px-4 text-center">
      <Logo />
      <p className="mt-10 text-7xl font-extrabold text-brand">404</p>
      <h1 className="mt-2 text-2xl font-bold">This page took the day off</h1>
      <p className="mt-2 max-w-sm text-muted">We could not find the page you were looking for. It may have moved, or the link may be wrong.</p>
      <div className="mt-6 flex gap-3">
        <Button as={Link} to="/" icon={Home}>Back home</Button>
        <Button as={Link} to="/login" variant="secondary" icon={Compass}>Login</Button>
      </div>
    </div>
  );
}
