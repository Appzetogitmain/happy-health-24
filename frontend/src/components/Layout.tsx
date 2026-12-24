import { Moon, Sun } from 'lucide-react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { useTheme } from '../lib/theme';

const navItems = [
  { to: '/user', label: 'User' },
  { to: '/partner', label: 'Partner' },
  { to: '/rider', label: 'Rider' },
  { to: '/admin', label: 'Admin' },
];

export function Layout() {
  const { theme, toggleTheme } = useTheme();

  return (
    <div className="min-h-screen flex flex-col bg-hh-bg text-hh-ink">
      <header className="sticky top-0 z-20 h-14 border-b border-hh-line bg-hh-surface/95 backdrop-blur">
        <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-4 px-4">
          <Link to="/" className="flex items-center gap-2.5 shrink-0">
            <img src="/logo-mark.svg" alt="Happy Health 24" className="h-8 w-8" />
            <div className="leading-tight">
              <div className="text-sm font-bold tracking-tight text-hh-ink">Happy Health 24</div>
              <div className="text-[11px] font-medium text-hh-sub">Unified web platform</div>
            </div>
          </Link>

          <nav className="hidden items-center gap-1 sm:flex" aria-label="Portals">
            {navItems.map(item => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  [
                    'rounded-lg px-3 py-1.5 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-hh-tint text-hh-link'
                      : 'text-hh-sub hover:bg-hh-bg hover:text-hh-ink',
                  ].join(' ')
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <button
            type="button"
            onClick={toggleTheme}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-hh-line bg-hh-surface text-hh-sub transition-colors hover:bg-hh-bg hover:text-hh-ink cursor-pointer"
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">
        <Outlet />
      </main>

      <footer className="border-t border-hh-line bg-hh-surface">
        <div className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-3 text-xs text-hh-sub sm:flex-row sm:items-center sm:justify-between">
          <span>Globalize Healthcare Private Limited, Vadodara</span>
          <span>MERN starter: Vite + React 19 + Tailwind 4 + Express + MongoDB</span>
        </div>
      </footer>
    </div>
  );
}
