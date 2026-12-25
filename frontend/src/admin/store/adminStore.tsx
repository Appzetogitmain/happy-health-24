import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { INITIAL_ADMIN_STATE, type AdminState } from './seedData';
import type { StaffRole } from '../types';

export type AdminSection =
  | 'dashboard'
  | 'verification'
  | 'partners'
  | 'riders'
  | 'users'
  | 'bookings'
  | 'concierge'
  | 'live-trips'
  | 'escalations'
  | 'catalog'
  | 'finance'
  | 'disputes'
  | 'content'
  | 'directories'
  | 'staff'
  | 'settings'
  | 'reports';

const ROLE_PERMISSIONS: Record<StaffRole, AdminSection[]> = {
  super_admin: [
    'dashboard', 'verification', 'partners', 'riders', 'users',
    'bookings', 'concierge', 'live-trips', 'escalations', 'catalog',
    'finance', 'disputes', 'content', 'directories', 'staff', 'settings', 'reports',
  ],
  verification: ['dashboard', 'verification', 'partners', 'riders'],
  operations: ['dashboard', 'partners', 'riders', 'users', 'bookings', 'live-trips', 'escalations', 'catalog'],
  care_concierge: ['dashboard', 'concierge', 'bookings', 'users'],
  finance: ['dashboard', 'finance', 'disputes', 'reports', 'partners', 'riders'],
  content: ['dashboard', 'content', 'directories', 'catalog'],
  support: ['dashboard', 'disputes', 'bookings', 'users', 'escalations'],
};

export function canAccessSection(role: StaffRole, section: AdminSection): boolean {
  return ROLE_PERMISSIONS[role].includes(section);
}

interface AdminAuth {
  authenticated: boolean;
  actorName: string;
  actorEmail: string;
  role: StaffRole;
}

interface AdminContextValue {
  auth: AdminAuth;
  state: AdminState;
  login: (email: string, role?: StaffRole) => void;
  logout: () => void;
  switchRole: (role: StaffRole) => void;
  updateState: (updater: (prev: AdminState) => AdminState) => void;
  logAction: (action: string, target: string, reason?: string, sensitiveHealthAccess?: boolean) => void;
  resetDemoData: () => void;
}

const STORAGE_STATE_KEY = 'hh24_admin_state_v1';
const STORAGE_AUTH_KEY = 'hh24_admin_auth_v1';

const AdminContext = createContext<AdminContextValue | null>(null);

function nowStamp(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function AdminProvider({ children }: { children: ReactNode }) {
  const [auth, setAuth] = useState<AdminAuth>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_AUTH_KEY);
      if (saved) return JSON.parse(saved) as AdminAuth;
    } catch {
      // ignore storage errors
    }
    return { authenticated: false, actorName: 'Ananya Mehta', actorEmail: 'ananya@happyhealth24.in', role: 'super_admin' };
  });

  const [state, setState] = useState<AdminState>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_STATE_KEY);
      if (saved) return JSON.parse(saved) as AdminState;
    } catch {
      // ignore storage errors
    }
    return INITIAL_ADMIN_STATE;
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_AUTH_KEY, JSON.stringify(auth));
    } catch {
      // ignore
    }
  }, [auth]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_STATE_KEY, JSON.stringify(state));
    } catch {
      // ignore
    }
  }, [state]);

  const updateState = (updater: (prev: AdminState) => AdminState) => {
    setState(prev => updater(prev));
  };

  const logAction = (action: string, target: string, reason?: string, sensitiveHealthAccess?: boolean) => {
    setState(prev => ({
      ...prev,
      auditLogs: [
        {
          id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
          timestamp: nowStamp(),
          actorName: auth.actorName,
          actorRole: auth.role,
          action,
          target,
          reason,
          sensitiveHealthAccess,
        },
        ...prev.auditLogs,
      ],
    }));
  };

  const login = (email: string, role: StaffRole = 'super_admin') => {
    const matched = state.staff.find(s => s.email.toLowerCase() === email.toLowerCase());
    setAuth({
      authenticated: true,
      actorName: matched?.name ?? 'Ananya Mehta',
      actorEmail: matched?.email ?? (email || 'ananya@happyhealth24.in'),
      role: matched?.role ?? role,
    });
  };

  const logout = () => {
    setAuth(prev => ({ ...prev, authenticated: false }));
  };

  const switchRole = (role: StaffRole) => {
    const matched = state.staff.find(s => s.role === role);
    setAuth(prev => ({
      ...prev,
      role,
      actorName: matched?.name ?? prev.actorName,
      actorEmail: matched?.email ?? prev.actorEmail,
    }));
  };

  const resetDemoData = () => {
    setState(INITIAL_ADMIN_STATE);
  };

  return (
    <AdminContext.Provider value={{ auth, state, login, logout, switchRole, updateState, logAction, resetDemoData }}>
      {children}
    </AdminContext.Provider>
  );
}

export function useAdmin() {
  const ctx = useContext(AdminContext);
  if (!ctx) throw new Error('useAdmin must be used within AdminProvider');
  return ctx;
}
