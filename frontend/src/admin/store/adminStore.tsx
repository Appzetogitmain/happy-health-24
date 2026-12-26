import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { INITIAL_ADMIN_STATE, type AdminState } from './seedData';
import { normalizeCompliance } from './demoRules';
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
  login: (email: string) => boolean;
  logout: () => void;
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
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<AdminState>;
        if (Array.isArray(parsed.riders)) {
          return normalizeCompliance({ ...INITIAL_ADMIN_STATE, ...parsed,
            riders: [...parsed.riders, ...INITIAL_ADMIN_STATE.riders.filter(r => !parsed.riders?.some(old => old.id === r.id))],
            familyMembers: parsed.familyMembers ?? INITIAL_ADMIN_STATE.familyMembers.filter(member =>
              parsed.users?.find(user => user.id === member.userId)?.status !== 'deleted'),
            adPlacements: [...(parsed.adPlacements?.map(place => ({ ...place, reservedPositions: place.reservedPositions ?? 1,
              sharedLimit: place.sharedLimit ?? 3, positions: place.reservedPositions == null
                ? INITIAL_ADMIN_STATE.adPlacements.find(seed => seed.id === place.id)?.positions ?? place.positions : place.positions })) ?? []),
              ...INITIAL_ADMIN_STATE.adPlacements.filter(seed => !parsed.adPlacements?.some(place => place.id === seed.id))],
            partnerAds: parsed.partnerAds?.map(ad => ({ ...ad, position: ad.position ?? 2,
              shareMode: ad.shareMode ?? 'shared', creditAmount: ad.creditAmount ?? 0 })) ?? INITIAL_ADMIN_STATE.partnerAds,
          });
        }
      }
    } catch {
      // ignore storage errors
    }
    return normalizeCompliance(INITIAL_ADMIN_STATE);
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
    setState(prev => normalizeCompliance(updater(prev)));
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

  const login = (email: string) => {
    const matched = state.staff.find(s => s.email.toLowerCase() === email.toLowerCase() && s.active);
    if (!matched) return false;
    setAuth({
      authenticated: true,
      actorName: matched.name,
      actorEmail: matched.email,
      role: matched.role,
    });
    return true;
  };

  const logout = () => {
    setAuth(prev => ({ ...prev, authenticated: false }));
  };

  const resetDemoData = () => {
    setState(normalizeCompliance(INITIAL_ADMIN_STATE));
  };

  return (
    <AdminContext.Provider value={{ auth, state, login, logout, updateState, logAction, resetDemoData }}>
      {children}
    </AdminContext.Provider>
  );
}

export function useAdmin() {
  const ctx = useContext(AdminContext);
  if (!ctx) throw new Error('useAdmin must be used within AdminProvider');
  return ctx;
}
