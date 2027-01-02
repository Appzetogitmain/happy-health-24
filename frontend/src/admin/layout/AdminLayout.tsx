import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bell,
  Bike,
  BookOpen,
  Building2,
  CalendarCheck,
  ClipboardCheck,
  Clock,
  Droplets,
  ExternalLink,
  FolderKanban,
  Headphones,
  IndianRupee,
  Languages,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  RotateCcw,
  Scale,
  Search,
  Settings,
  Shield,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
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
  id: string;
  label: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    id: 'core',
    label: 'Workspace',
    items: [
      { to: '/admin', label: 'Dashboard', section: 'dashboard', icon: LayoutDashboard, end: true },
      { to: '/admin/verification', label: 'Verification queue', section: 'verification', icon: ClipboardCheck },
      { to: '/admin/partners/active', label: 'Active partners', section: 'partners', icon: Building2 },
      { to: '/admin/partners/pending', label: 'Pending partners', section: 'partners', icon: Clock },
      { to: '/admin/riders', label: 'Riders & fleet', section: 'riders', icon: Bike },
      { to: '/admin/users', label: 'Users & clusters', section: 'users', icon: Users },
    ],
  },
  {
    id: 'operations',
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
    id: 'services-r1',
    label: 'Services (Release 1)',
    items: SERVICE_ADMIN_LIST.filter(s => s.release === 1).map(s => ({
      to: `/admin/services/${s.slug}`,
      label: s.shortTitle,
      section: 'catalog' as AdminSection,
      icon: FolderKanban,
    })),
  },
  {
    id: 'services-r2',
    label: 'Services (Release 2)',
    items: SERVICE_ADMIN_LIST.filter(s => s.release === 2).map(s => ({
      to: `/admin/services/${s.slug}`,
      label: s.shortTitle,
      section: 'catalog' as AdminSection,
      icon: BookOpen,
    })),
  },
  {
    id: 'finance',
    label: 'Finance & disputes',
    items: [
      { to: '/admin/finance/settlements', label: 'Settlements & fees', section: 'finance', icon: IndianRupee },
      { to: '/admin/finance/commercial', label: 'Commercial programs', section: 'finance', icon: IndianRupee },
      { to: '/admin/disputes', label: 'Disputes & support', section: 'disputes', icon: Scale },
      { to: '/admin/reports', label: 'Reports & export', section: 'reports', icon: BarChart3 },
    ],
  },
  {
    id: 'platform',
    label: 'Content & platform',
    items: [
      { to: '/admin/content/languages', label: 'Languages & content', section: 'content', icon: Languages },
      { to: '/admin/directories', label: 'Directories & blood', section: 'directories', icon: Droplets },
      { to: '/admin/staff', label: 'Staff & audit log', section: 'staff', icon: Shield },
      { to: '/admin/settings', label: 'Platform settings', section: 'settings', icon: Settings },
    ],
  },
];

function resolvePageTitle(pathname: string): string {
  for (const group of NAV_GROUPS) {
    for (const item of group.items) {
      if (item.end ? pathname === item.to : pathname === item.to || pathname.startsWith(`${item.to}/`)) {
        return item.label;
      }
    }
  }
  return 'Admin console';
}

function animateLiquidPill(
  el: HTMLSpanElement,
  prev: { x: number; y: number; h: number },
  next: { x: number; y: number; h: number },
  currentAnim: Animation | null,
  duration = 540,
): Animation | null {
  const reducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reducedMotion || Math.abs(next.y - prev.y) <= 2) return null;

  currentAnim?.cancel();
  const dy = next.y - prev.y;
  const absDy = Math.abs(dy);
  const dir = dy > 0 ? 1 : -1;
  const stretchY = Math.min(1.85, 1.24 + (absDy / Math.max(next.h, 40)) * 0.14);
  const thinX = Math.max(0.84, 1 - (stretchY - 1) * 0.18);
  const midY = prev.y + dy * 0.5;
  const overshootY = next.y + dir * Math.min(5, absDy * 0.06);

  return el.animate(
    [
      { transform: `translate3d(${prev.x}px, ${prev.y}px, 0) scale(1, 1)` },
      {
        transform: `translate3d(${next.x}px, ${midY}px, 0) scale(${thinX.toFixed(3)}, ${stretchY.toFixed(3)})`,
        offset: 0.42,
      },
      {
        transform: `translate3d(${next.x}px, ${overshootY}px, 0) scale(1.035, 0.88)`,
        offset: 0.78,
      },
      { transform: `translate3d(${next.x}px, ${next.y}px, 0) scale(1, 1)` },
    ],
    {
      duration,
      easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      fill: 'none',
    },
  );
}

function measureRelativeToNav(nav: HTMLElement, el: HTMLElement) {
  const navRect = nav.getBoundingClientRect();
  const itemRect = el.getBoundingClientRect();
  return {
    x: itemRect.left - navRect.left + nav.scrollLeft,
    y: itemRect.top - navRect.top + nav.scrollTop,
    w: itemRect.width,
    h: itemRect.height,
  };
}

function SidebarNav({
  compact,
  role,
  pendingVerifications,
  pathname,
  onNavigate,
}: {
  compact: boolean;
  role: Parameters<typeof canAccessSection>[0];
  pendingVerifications: number;
  pathname: string;
  onNavigate: () => void;
}) {
  const navRef = useRef<HTMLElement>(null);
  const pillRef = useRef<HTMLSpanElement>(null);
  const hoverPillRef = useRef<HTMLSpanElement>(null);
  const prevPosRef = useRef<{ x: number; y: number; h: number } | null>(null);
  const prevHoverRef = useRef<{ x: number; y: number; h: number } | null>(null);
  const animRef = useRef<Animation | null>(null);
  const hoverAnimRef = useRef<Animation | null>(null);
  const [pill, setPill] = useState({ x: 0, y: 0, w: 0, h: 0, visible: false, ready: false });
  const [hoverPill, setHoverPill] = useState({ x: 0, y: 0, w: 0, h: 0, visible: false });
  const hasMeasuredRef = useRef(false);

  const handleItemEnter = (el: HTMLElement) => {
    const nav = navRef.current;
    if (!nav) return;
    if (el.getAttribute('aria-current') === 'page') {
      setHoverPill(p => (p.visible ? { ...p, visible: false } : p));
      return;
    }
    const next = measureRelativeToNav(nav, el);
    const prev = prevHoverRef.current;
    setHoverPill({ ...next, visible: true });
    if (prev && hoverPillRef.current) {
      hoverAnimRef.current = animateLiquidPill(hoverPillRef.current, prev, next, hoverAnimRef.current, 420);
    }
    prevHoverRef.current = { x: next.x, y: next.y, h: next.h };
  };

  const handleNavLeave = () => {
    setHoverPill(p => (p.visible ? { ...p, visible: false } : p));
    prevHoverRef.current = null;
  };

  useLayoutEffect(() => {
    const nav = navRef.current;
    if (!nav) return;

    const measure = (animateMove: boolean) => {
      const active = nav.querySelector<HTMLElement>('[aria-current="page"]');
      if (!active) {
        setPill(p => (p.visible ? { ...p, visible: false } : p));
        return;
      }
      const next = measureRelativeToNav(nav, active);
      const prev = prevPosRef.current;
      setPill({ ...next, visible: true, ready: hasMeasuredRef.current });

      if (animateMove && prev && pillRef.current) {
        animRef.current = animateLiquidPill(pillRef.current, prev, next, animRef.current, 540);
      }

      prevPosRef.current = { x: next.x, y: next.y, h: next.h };
      if (!hasMeasuredRef.current) {
        requestAnimationFrame(() => {
          hasMeasuredRef.current = true;
          setPill(p => ({ ...p, ready: true }));
        });
      }
    };

    measure(true);
    const ro = new ResizeObserver(() => measure(false));
    ro.observe(nav);
    return () => ro.disconnect();
  }, [pathname, compact, role, pendingVerifications]);

  return (
    <nav
      ref={navRef}
      onMouseLeave={handleNavLeave}
      className={`hh-no-scrollbar relative flex-1 overflow-y-auto pb-4 ${compact ? 'px-2.5 space-y-2' : 'px-4 space-y-3'}`}
      aria-label="Admin navigation"
    >
      <span
        ref={hoverPillRef}
        aria-hidden="true"
        className="hh-admin-nav-hover-pill"
        style={{
          transform: `translate3d(${hoverPill.x}px, ${hoverPill.y}px, 0)`,
          width: hoverPill.w,
          height: hoverPill.h,
          opacity: hoverPill.visible ? 1 : 0,
        }}
      />
      <span
        ref={pillRef}
        aria-hidden="true"
        className="hh-admin-nav-pill"
        data-ready={pill.ready ? 'true' : 'false'}
        style={{
          transform: `translate3d(${pill.x}px, ${pill.y}px, 0)`,
          width: pill.w,
          height: pill.h,
          opacity: pill.visible ? 1 : 0,
        }}
      />

      {NAV_GROUPS.map(group => {
        const visibleItems = group.items.filter(item => canAccessSection(role, item.section));
        if (visibleItems.length === 0) return null;

        return (
          <div key={group.id} className="relative z-10 space-y-1">
            {group.id !== 'core' && !compact && (
              <div className="px-3.5 pt-2 pb-1 text-xs font-medium text-zinc-500">
                {group.label}
              </div>
            )}

            {compact && group.id !== 'core' && (
              <div className="mx-2 my-1.5 h-px bg-white/10" />
            )}

            <div className="space-y-0.5">
              {visibleItems.map(item => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={onNavigate}
                    onMouseEnter={e => handleItemEnter(e.currentTarget)}
                    title={compact ? item.label : undefined}
                    aria-label={item.label}
                    className={({ isActive }) =>
                      [
                        'relative flex h-10 items-center rounded-full text-[13px] font-medium transition-colors',
                        compact ? 'justify-center px-0' : 'justify-between px-3.5',
                        isActive
                          ? 'hh-admin-nav-active'
                          : 'text-zinc-400 hover:text-white',
                      ].join(' ')
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <span className={`flex items-center ${compact ? '' : 'gap-3 truncate'}`}>
                          <span className="flex w-4 shrink-0 items-center justify-center">
                            <Icon className="h-[17px] w-[17px]" strokeWidth={1.5} />
                          </span>
                          {!compact && <span className="truncate">{item.label}</span>}
                        </span>
                        {!compact && item.section === 'verification' && pendingVerifications > 0 && (
                          <span
                            className={`ml-2 inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-medium tabular-nums ${
                              isActive
                                ? 'bg-white/20 text-white'
                                : 'bg-[#FB0A11]/20 text-[#FF8A8E]'
                            }`}
                          >
                            {pendingVerifications}
                          </span>
                        )}
                        {compact && item.section === 'verification' && pendingVerifications > 0 && (
                          <span
                            className={`absolute right-2.5 top-2.5 h-1.5 w-1.5 rounded-full ${
                              isActive ? 'bg-white' : 'bg-[#FB0A11]'
                            }`}
                          />
                        )}
                      </>
                    )}
                  </NavLink>
                );
              })}
            </div>
          </div>
        );
      })}
    </nav>
  );
}

export function AdminLayout() {
  const { auth, authMode, logout, resetDemoData, state } = useAdmin();
  const { theme, toggleTheme } = useTheme();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [themeAnimated, setThemeAnimated] = useState(false);
  const [query, setQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);

  const navigate = useNavigate();
  const location = useLocation();
  const headerRef = useRef<HTMLDivElement>(null);

  const pendingVerifications =
    state.partners.filter(p => p.status === 'pending').length +
    state.riders.filter(r => r.status === 'pending').length;

  const accessibleNavItems = useMemo(
    () =>
      NAV_GROUPS.flatMap(g => g.items).filter(item => canAccessSection(auth.role, item.section)),
    [auth.role],
  );

  const searchMatches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return accessibleNavItems.slice(0, 6);
    return accessibleNavItems.filter(item => item.label.toLowerCase().includes(q)).slice(0, 8);
  }, [accessibleNavItems, query]);

  const quickActions = useMemo(() => {
    const actions: Array<{ label: string; to: string; section: AdminSection }> = [
      { label: 'Review verification queue', to: '/admin/verification', section: 'verification' },
      { label: 'Manage service catalog', to: '/admin/catalog', section: 'catalog' },
      { label: 'Manage admin staff', to: '/admin/staff', section: 'staff' },
      { label: 'Generate finance export', to: '/admin/reports', section: 'reports' },
      { label: 'Inspect live trips', to: '/admin/live-trips', section: 'live-trips' },
    ];
    return actions.filter(a => canAccessSection(auth.role, a.section));
  }, [auth.role]);

  // Glide viewport back to top on page change
  useEffect(() => {
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [location.pathname]);

  // Close header menus when clicking outside
  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
        setCreateOpen(false);
        setAccountOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, []);

  const pageTitle = resolvePageTitle(location.pathname);

  const renderSidebar = (compact: boolean) => (
    <div className="hh-admin-sidebar flex h-full flex-col text-white">
      {/* Brand mark header matching reference top-left */}
      <div
        className={`flex h-20 items-center ${
          compact ? 'justify-center px-2' : 'justify-between px-5'
        }`}
      >
        <Link
          to="/admin"
          className="flex items-center gap-3 group"
          onClick={() => setDrawerOpen(false)}
          title={compact ? 'Happy Health 24 Admin' : undefined}
        >
          <img src="/logo-mark.svg" alt="Happy Health 24" className="h-8 w-8 shrink-0" />
          {!compact && (
            <div className="leading-tight">
              <div className="text-sm font-semibold tracking-tight text-white">Happy Health 24</div>
              <div className="text-xs font-medium text-zinc-400">
                {authMode === 'server' ? 'Live console' : 'Admin studio'}
              </div>
            </div>
          )}
        </Link>
        {!compact && (
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-zinc-400 hover:bg-white/10 hover:text-white lg:hidden cursor-pointer"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        )}
      </div>

      {/* Navigation items with smooth sliding active indicator */}
      <SidebarNav
        compact={compact}
        role={auth.role}
        pendingVerifications={pendingVerifications}
        pathname={location.pathname}
        onNavigate={() => setDrawerOpen(false)}
      />

      {/* Bottom dock matching reference bottom-left support icon + Sun/Moon pill */}
      <div className={`border-t border-white/10 ${compact ? 'p-2.5' : 'p-4'} space-y-2.5`}>
        {!compact ? (
          <>
            <div className="flex items-center justify-between gap-2">
              <Link
                to="/"
                className="inline-flex h-9 items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-3 text-xs font-medium text-zinc-300 transition-colors hover:bg-white/[0.12] hover:text-white"
              >
                <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.5} />
                Portals
              </Link>

              {/* Segmented Sun / Moon switcher pill with stretchy ball thumb */}
              <div
                className="relative inline-flex items-center rounded-full border border-white/15 bg-white/[0.06] p-1"
                role="group"
                aria-label="Theme mode"
              >
                <span
                  aria-hidden="true"
                  className="hh-theme-thumb"
                  data-axis="x"
                  data-mode={theme}
                  data-animate={themeAnimated ? 'true' : 'false'}
                />
                <button
                  type="button"
                  onClick={() => {
                    if (theme === 'dark') {
                      setThemeAnimated(true);
                      toggleTheme();
                    }
                  }}
                  aria-label="Light mode"
                  aria-pressed={theme === 'light'}
                  className={`hh-theme-btn inline-flex h-7 w-7 items-center justify-center rounded-full cursor-pointer ${
                    theme === 'light'
                      ? 'text-[#111114]'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  <Sun
                    className={`hh-theme-icon h-3.5 w-3.5 ${theme === 'light' ? 'rotate-0 scale-105' : '-rotate-45 scale-95'}`}
                    strokeWidth={1.6}
                  />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (theme === 'light') {
                      setThemeAnimated(true);
                      toggleTheme();
                    }
                  }}
                  aria-label="Dark mode"
                  aria-pressed={theme === 'dark'}
                  className={`hh-theme-btn inline-flex h-7 w-7 items-center justify-center rounded-full cursor-pointer ${
                    theme === 'dark'
                      ? 'text-[#111114]'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  <Moon
                    className={`hh-theme-icon h-3.5 w-3.5 ${theme === 'dark' ? 'rotate-0 scale-105' : 'rotate-12 scale-95'}`}
                    strokeWidth={1.6}
                  />
                </button>
              </div>
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center gap-2">
            <Link
              to="/"
              title="Public portals"
              aria-label="Public portals"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/[0.06] text-zinc-300 hover:bg-white/[0.12] hover:text-white"
            >
              <ExternalLink className="h-4 w-4" strokeWidth={1.5} />
            </Link>
            <div className="relative flex flex-col items-center gap-1 rounded-full border border-white/15 bg-white/[0.06] p-1">
              <span
                aria-hidden="true"
                className="hh-theme-thumb"
                data-axis="y"
                data-mode={theme}
                data-animate={themeAnimated ? 'true' : 'false'}
              />
              <button
                type="button"
                onClick={() => {
                  if (theme === 'light') {
                    setThemeAnimated(true);
                    toggleTheme();
                  }
                }}
                aria-label="Dark mode"
                aria-pressed={theme === 'dark'}
                className={`hh-theme-btn flex h-7 w-7 items-center justify-center rounded-full cursor-pointer ${
                  theme === 'dark' ? 'text-[#111114]' : 'text-zinc-400 hover:text-white'
                }`}
              >
                <Moon
                  className={`hh-theme-icon h-3.5 w-3.5 ${theme === 'dark' ? 'rotate-0 scale-105' : 'rotate-12 scale-95'}`}
                  strokeWidth={1.6}
                />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (theme === 'dark') {
                    setThemeAnimated(true);
                    toggleTheme();
                  }
                }}
                aria-label="Light mode"
                aria-pressed={theme === 'light'}
                className={`hh-theme-btn flex h-7 w-7 items-center justify-center rounded-full cursor-pointer ${
                  theme === 'light' ? 'text-[#111114]' : 'text-zinc-400 hover:text-white'
                }`}
              >
                <Sun
                  className={`hh-theme-icon h-3.5 w-3.5 ${theme === 'light' ? 'rotate-0 scale-105' : '-rotate-45 scale-95'}`}
                  strokeWidth={1.6}
                />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-hh-bg text-hh-ink flex">
      {/* Desktop sidebar */}
      <aside
        className={`hidden lg:block lg:shrink-0 lg:sticky lg:top-0 lg:h-screen transition-[width] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          sidebarOpen ? 'lg:w-[248px]' : 'lg:w-[76px]'
        }`}
      >
        {renderSidebar(!sidebarOpen)}
      </aside>

      {/* Mobile / tablet drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="hh-admin-backdrop-enter fixed inset-0 bg-black/40 backdrop-blur-[2px]"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="hh-admin-drawer-left relative z-10 h-full w-64 max-w-[85vw]">
            {renderSidebar(false)}
          </aside>
        </div>
      )}

      {/* Main workspace */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header
          ref={headerRef}
          className="sticky top-0 z-20 flex h-20 items-center justify-between gap-4 bg-hh-bg/92 px-4 backdrop-blur-md sm:px-7"
        >
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-hh-line bg-hh-surface text-hh-sub transition-colors hover:text-hh-ink lg:hidden cursor-pointer"
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" strokeWidth={1.5} />
            </button>
            <button
              type="button"
              onClick={() => setSidebarOpen(open => !open)}
              className="hidden lg:inline-flex h-9 w-9 items-center justify-center rounded-full border border-hh-line bg-hh-surface text-hh-sub transition-colors hover:text-hh-ink cursor-pointer"
              aria-label={sidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'}
              title={sidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'}
            >
              {sidebarOpen ? (
                <PanelLeftClose className="h-4 w-4" strokeWidth={1.5} />
              ) : (
                <PanelLeftOpen className="h-4 w-4" strokeWidth={1.5} />
              )}
            </button>
            <h1
              key={pageTitle}
              className="hh-admin-title-enter truncate text-2xl sm:text-[28px] font-semibold tracking-tight text-hh-ink"
            >
              {pageTitle}
            </h1>
          </div>

          {/* Reference top-right cluster: rounded Search + Create pill + Alert + Disputes + Avatar */}
          <div className="flex items-center gap-2.5">
            <div className="relative hidden md:block w-60 lg:w-72">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-hh-sub"
                strokeWidth={1.5}
              />
              <input
                type="search"
                value={query}
                onFocus={() => setSearchFocused(true)}
                onChange={e => {
                  setQuery(e.target.value);
                  setSearchFocused(true);
                }}
                onKeyDown={e => {
                  if (e.key === 'Enter' && searchMatches[0]) {
                    e.preventDefault();
                    navigate(searchMatches[0].to);
                    setSearchFocused(false);
                    setQuery('');
                  } else if (e.key === 'Escape') {
                    setSearchFocused(false);
                  }
                }}
                placeholder="Search"
                aria-label="Jump to section"
                className="h-10 w-full rounded-full border border-hh-line bg-hh-surface pl-10 pr-4 text-sm text-hh-ink placeholder:text-hh-sub transition-colors focus:border-hh-ink/35 focus:outline-none"
              />
              {searchFocused && (
                <div className="hh-admin-card hh-admin-popover-enter absolute left-0 right-0 top-12 z-30 rounded-2xl p-1.5">
                  {searchMatches.length === 0 ? (
                    <div className="px-3 py-2.5 text-xs text-hh-sub">No matching sections</div>
                  ) : (
                    searchMatches.map(match => {
                      const Icon = match.icon;
                      return (
                        <button
                          key={match.to}
                          type="button"
                          onClick={() => {
                            navigate(match.to);
                            setSearchFocused(false);
                            setQuery('');
                          }}
                          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-hh-ink transition-colors hover:bg-hh-tint cursor-pointer"
                        >
                          <Icon className="h-3.5 w-3.5 text-hh-sub" strokeWidth={1.5} />
                          <span className="truncate">{match.label}</span>
                        </button>
                      );
                    })
                  )}
                </div>
              )}
            </div>

            {quickActions.length > 0 && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setCreateOpen(o => !o);
                    setAccountOpen(false);
                  }}
                  className="hh-admin-cta inline-flex h-10 items-center gap-1.5 rounded-full px-4 sm:px-5 text-sm font-medium cursor-pointer"
                >
                  <Plus className="h-4 w-4 sm:hidden" strokeWidth={1.75} />
                  <span>Create</span>
                </button>
                {createOpen && (
                  <div className="hh-admin-card hh-admin-popover-enter absolute right-0 top-12 z-30 w-56 rounded-2xl p-1.5">
                    <div className="px-3 py-1.5 text-[11px] font-medium text-hh-sub">Quick actions</div>
                    {quickActions.map(action => (
                      <button
                        key={action.to}
                        type="button"
                        onClick={() => {
                          navigate(action.to);
                          setCreateOpen(false);
                        }}
                        className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-medium text-hh-ink transition-colors hover:bg-hh-tint cursor-pointer"
                      >
                        <span>{action.label}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {canAccessSection(auth.role, 'verification') && (
              <Link
                to="/admin/verification"
                title="Verification alerts"
                aria-label="Verification alerts"
                className="relative hidden sm:inline-flex h-10 w-10 items-center justify-center rounded-full border border-hh-line bg-hh-surface text-hh-sub transition-colors hover:bg-hh-tint hover:text-hh-ink"
              >
                <Bell className="h-4 w-4" strokeWidth={1.5} />
                {pendingVerifications > 0 && (
                  <span className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-[#DF0B12] ring-2 ring-hh-surface" />
                )}
              </Link>
            )}

            {canAccessSection(auth.role, 'escalations') && (
              <Link
                to="/admin/escalations"
                title="Escalations & misconduct"
                aria-label="Escalations & misconduct"
                className="hidden sm:inline-flex h-10 w-10 items-center justify-center rounded-full border border-hh-line bg-hh-surface text-hh-sub transition-colors hover:bg-hh-tint hover:text-hh-ink"
              >
                <MessageSquare className="h-4 w-4" strokeWidth={1.5} />
              </Link>
            )}

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setAccountOpen(o => !o);
                  setCreateOpen(false);
                }}
                aria-label="Account menu"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-hh-line bg-hh-surface text-xs font-semibold text-hh-ink transition-colors hover:bg-hh-tint cursor-pointer"
              >
                {auth.actorName
                  .split(' ')
                  .slice(0, 2)
                  .map(s => s[0])
                  .join('')
                  .toUpperCase() || 'AD'}
              </button>

              {accountOpen && (
                <div className="hh-admin-card hh-admin-popover-enter absolute right-0 top-12 z-30 w-64 rounded-2xl p-3 space-y-2.5">
                  <div className="border-b border-hh-line pb-2.5">
                    <div className="truncate text-sm font-semibold text-hh-ink">{auth.actorName}</div>
                    <div className="mt-0.5 text-xs text-hh-sub">
                      {ROLE_LABELS[auth.role]} · {authMode === 'server' ? 'Live server' : 'Demo mode'}
                    </div>
                  </div>
                  <div className="space-y-1">
                    {authMode !== 'server' && (
                      <button
                        type="button"
                        onClick={() => {
                          setAccountOpen(false);
                          if (
                            window.confirm(
                              'Reset all local admin sample data? This clears your demo changes.',
                            )
                          ) {
                            resetDemoData();
                          }
                        }}
                        className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-medium text-hh-ink transition-colors hover:bg-hh-tint cursor-pointer"
                      >
                        <RotateCcw className="h-3.5 w-3.5 text-hh-sub" strokeWidth={1.5} />
                        Reset demo data
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setAccountOpen(false);
                        logout();
                        navigate('/admin/login');
                      }}
                      className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-medium text-hh-bad transition-colors hover:bg-hh-red-tint/60 cursor-pointer"
                    >
                      <LogOut className="h-3.5 w-3.5" strokeWidth={1.5} />
                      Sign out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 pb-8 pt-2 sm:px-7">
          <div key={location.pathname} className="hh-admin-page-enter">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
