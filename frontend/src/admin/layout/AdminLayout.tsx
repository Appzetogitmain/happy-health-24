import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bike,
  BookOpen,
  Building2,
  CalendarCheck,
  ClipboardCheck,
  Clock,
  Droplets,
  FolderKanban,
  Headphones,
  IndianRupee,
  Languages,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  Scale,
  Settings,
  Shield,
  Sun,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useTheme } from '../../lib/theme';
import { SERVICE_ADMIN_LIST } from '../pages/ServiceAdminPage';
import { canAccessSection, useAdmin, type AdminSection } from '../store/adminStore';
import { ROLE_LABELS } from '../types';

interface NavItem {
  to: string;
  label: string;
  section: AdminSection;
  icon: typeof LayoutDashboard;
  end?: boolean;
}

interface NavGroup {
  label: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Overview',
    items: [
      { to: '/admin', label: 'Dashboard', section: 'dashboard', icon: LayoutDashboard, end: true },
    ],
  },
  {
    label: 'Compliance & People',
    items: [
      { to: '/admin/verification', label: 'Verification queue', section: 'verification', icon: ClipboardCheck },
      { to: '/admin/partners/active', label: 'Active partners', section: 'partners', icon: Building2 },
      { to: '/admin/partners/pending', label: 'Pending partners', section: 'partners', icon: Clock },
      { to: '/admin/riders', label: 'Riders & fleet', section: 'riders', icon: Bike },
      { to: '/admin/users', label: 'Users & clusters', section: 'users', icon: Users },
    ],
  },
  {
    label: 'Operations',
    items: [
      { to: '/admin/bookings', label: 'Bookings', section: 'bookings', icon: CalendarCheck },
      { to: '/admin/concierge', label: 'Care concierge', section: 'concierge', icon: Headphones },
      { to: '/admin/live-trips', label: 'Live trips', section: 'live-trips', icon: Activity },
      { to: '/admin/escalations', label: 'SOS & misconduct', section: 'escalations', icon: AlertTriangle },
      { to: '/admin/catalog', label: 'Categories & catalog', section: 'catalog', icon: FolderKanban },
    ],
  },
  {
    label: 'Services (Release 1)',
    items: SERVICE_ADMIN_LIST.filter(s => s.release === 1).map(s => ({
      to: `/admin/services/${s.slug}`,
      label: s.shortTitle,
      section: 'catalog' as AdminSection,
      icon: FolderKanban,
    })),
  },
  {
    label: 'Services (Release 2)',
    items: SERVICE_ADMIN_LIST.filter(s => s.release === 2).map(s => ({
      to: `/admin/services/${s.slug}`,
      label: s.shortTitle,
      section: 'catalog' as AdminSection,
      icon: BookOpen,
    })),
  },
  {
    label: 'Finance & Disputes',
    items: [
      { to: '/admin/finance/settlements', label: 'Settlements & fees', section: 'finance', icon: IndianRupee },
      { to: '/admin/finance/commercial', label: 'Commercial programs', section: 'finance', icon: IndianRupee },
      { to: '/admin/disputes', label: 'Disputes & support', section: 'disputes', icon: Scale },
      { to: '/admin/reports', label: 'Reports & export', section: 'reports', icon: BarChart3 },
    ],
  },
  {
    label: 'Content & Platform',
    items: [
      { to: '/admin/content/languages', label: 'Languages & content', section: 'content', icon: Languages },
      { to: '/admin/directories', label: 'Directories & blood', section: 'directories', icon: Droplets },
      { to: '/admin/staff', label: 'Staff & audit log', section: 'staff', icon: Shield },
      { to: '/admin/settings', label: 'Platform settings', section: 'settings', icon: Settings },
    ],
  },
];

export function AdminLayout() {
  const { auth, logout, resetDemoData, state } = useAdmin();
  const { theme, toggleTheme } = useTheme();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const navigate = useNavigate();

  const pendingVerifications =
    state.partners.filter(p => p.status === 'pending').length +
    state.riders.filter(r => r.status === 'pending').length;

  const renderSidebar = (compact: boolean) => (
    <div className="flex h-full flex-col bg-hh-surface border-r border-hh-line">
      <div
        className={`flex h-14 items-center border-b border-hh-line ${
          compact ? 'justify-center px-2' : 'justify-between px-4'
        }`}
      >
        <Link
          to="/admin"
          className="flex items-center gap-2.5"
          onClick={() => setDrawerOpen(false)}
          title={compact ? 'Happy Health 24 — Admin console' : undefined}
        >
          <img src="/logo-mark.svg" alt="Happy Health 24" className="h-7 w-7 shrink-0" />
          {!compact && (
            <div className="leading-tight">
              <div className="text-sm font-semibold text-hh-ink">Happy Health 24</div>
              <div className="text-[11px] text-hh-sub">Admin console</div>
            </div>
          )}
        </Link>
        {!compact && (
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-hh-sub hover:bg-hh-bg lg:hidden cursor-pointer"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        )}
      </div>

      <nav
        className={`flex-1 overflow-y-auto py-3 ${compact ? 'px-2 space-y-3' : 'px-3 space-y-5'}`}
        aria-label="Admin navigation"
      >
        {NAV_GROUPS.map((group, groupIdx) => {
          const visibleItems = group.items.filter(item => canAccessSection(auth.role, item.section));
          if (visibleItems.length === 0) return null;
          return (
            <div
              key={group.label}
              className={compact && groupIdx > 0 ? 'border-t border-hh-line pt-3' : ''}
            >
              {!compact && (
                <div className="px-2.5 pb-1.5 text-xs font-medium text-hh-sub">{group.label}</div>
              )}
              <div className="space-y-0.5">
                {visibleItems.map(item => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.end}
                      onClick={() => setDrawerOpen(false)}
                      title={compact ? item.label : undefined}
                      aria-label={item.label}
                      className={({ isActive }) =>
                        [
                          'relative flex h-9 items-center rounded-lg text-sm font-medium transition-colors',
                          compact ? 'justify-center px-0' : 'justify-between px-2.5',
                          isActive
                            ? 'bg-hh-tint text-hh-link'
                            : 'text-hh-sub hover:bg-hh-bg hover:text-hh-ink',
                        ].join(' ')
                      }
                    >
                      <span className={`flex items-center ${compact ? '' : 'gap-2.5 truncate'}`}>
                        <span className="flex w-5 shrink-0 items-center justify-center">
                          <Icon className="h-4 w-4" strokeWidth={1.5} />
                        </span>
                        {!compact && <span className="truncate">{item.label}</span>}
                      </span>
                      {!compact && item.section === 'verification' && pendingVerifications > 0 && (
                        <span className="ml-2 text-xs tabular-nums text-hh-amber font-medium">
                          {pendingVerifications}
                        </span>
                      )}
                      {compact && item.section === 'verification' && pendingVerifications > 0 && (
                        <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-hh-highlight" />
                      )}
                    </NavLink>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      <div className={`border-t border-hh-line space-y-2 ${compact ? 'p-2' : 'p-3'}`}>
        <div
          className={`flex items-center rounded-lg bg-hh-bg ${
            compact ? 'justify-center h-9' : 'gap-2.5 px-2.5 py-2'
          }`}
          title={compact ? `${auth.actorName} (${ROLE_LABELS[auth.role]})` : undefined}
        >
          <UserCheck className="h-4 w-4 text-hh-link shrink-0" strokeWidth={1.5} />
          {!compact && (
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-medium text-hh-ink">{auth.actorName}</div>
              <div className="truncate text-[11px] text-hh-sub">{ROLE_LABELS[auth.role]}</div>
            </div>
          )}
        </div>
        <div className={`flex ${compact ? 'flex-col gap-1.5' : 'items-center gap-1.5'}`}>
          <button
            type="button"
            onClick={() => {
              if (window.confirm('Reset all local admin sample data? This clears your demo changes.')) resetDemoData();
            }}
            className={`flex h-8 items-center justify-center gap-1.5 rounded-lg border border-hh-line text-xs font-medium text-hh-sub hover:bg-hh-bg hover:text-hh-ink cursor-pointer ${
              compact ? 'w-full' : 'flex-1'
            }`}
            title="Reset sample data"
            aria-label="Reset sample data"
          >
            <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
            {!compact && 'Reset data'}
          </button>
          <button
            type="button"
            onClick={() => {
              logout();
              navigate('/admin/login');
            }}
            className={`flex h-8 items-center justify-center gap-1.5 rounded-lg border border-hh-line text-xs font-medium text-hh-sub hover:bg-hh-bg hover:text-hh-ink cursor-pointer ${
              compact ? 'w-full' : 'px-2.5'
            }`}
            title="Sign out"
            aria-label="Sign out"
          >
            <LogOut className="h-3.5 w-3.5" strokeWidth={1.5} />
            {!compact && 'Sign out'}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-hh-bg text-hh-ink flex">
      {/* Desktop sidebar */}
      <aside
        className={`hidden lg:block lg:shrink-0 lg:sticky lg:top-0 lg:h-screen transition-[width] duration-150 ${
          sidebarOpen ? 'lg:w-64' : 'lg:w-16'
        }`}
      >
        {renderSidebar(!sidebarOpen)}
      </aside>

      {/* Mobile / tablet drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/40" onClick={() => setDrawerOpen(false)} />
          <aside className="relative z-10 w-64 max-w-[85vw] h-full">{renderSidebar(false)}</aside>
        </div>
      )}

      {/* Main workspace */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-hh-line bg-hh-surface/95 px-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-hh-line text-hh-sub hover:bg-hh-bg hover:text-hh-ink lg:hidden cursor-pointer"
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" strokeWidth={1.5} />
            </button>
            <button
              type="button"
              onClick={() => setSidebarOpen(open => !open)}
              className="hidden lg:inline-flex h-9 w-9 items-center justify-center rounded-lg border border-hh-line text-hh-sub hover:bg-hh-bg hover:text-hh-ink cursor-pointer"
              aria-label={sidebarOpen ? 'Close sidebar' : 'Open sidebar'}
              title={sidebarOpen ? 'Close sidebar' : 'Open sidebar'}
            >
              {sidebarOpen ? (
                <PanelLeftClose className="h-4 w-4" strokeWidth={1.5} />
              ) : (
                <PanelLeftOpen className="h-4 w-4" strokeWidth={1.5} />
              )}
            </button>
            <Link
              to="/"
              className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium text-hh-sub hover:text-hh-ink"
            >
              <BookOpen className="h-3.5 w-3.5" strokeWidth={1.5} />
              Portals
            </Link>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-hh-sub">Demo · {ROLE_LABELS[auth.role]}</span>

            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-hh-line bg-hh-surface text-hh-sub hover:bg-hh-bg hover:text-hh-ink cursor-pointer"
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" strokeWidth={1.5} /> : <Moon className="h-4 w-4" strokeWidth={1.5} />}
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
