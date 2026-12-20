import { createContext, useCallback, useContext, useEffect, useState } from 'react';

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(() => document.documentElement.getAttribute('data-theme') || 'light');

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try { localStorage.setItem('tm_theme', theme); } catch { /* private mode */ }
  }, [theme]);

  const toggle = useCallback(() => setTheme((t) => (t === 'dark' ? 'light' : 'dark')), []);
  return <ThemeContext.Provider value={{ theme, dark: theme === 'dark', toggle }}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);

// Recharts needs concrete colours, so charts read the palette from here.
export const chartColors = (dark) => ({
  brand: dark ? '#818cf8' : '#4f46e5',
  accent: '#facc15',
  ok: dark ? '#4ade80' : '#16a34a',
  bad: dark ? '#f87171' : '#dc2626',
  warn: dark ? '#fbbf24' : '#d97706',
  grid: dark ? '#2a344a' : '#e2e8f0',
  text: dark ? '#94a3b8' : '#64748b',
});
