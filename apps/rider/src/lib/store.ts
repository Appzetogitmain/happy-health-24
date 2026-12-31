import type { LanguageCode } from '@shared/i18n/languages';
import { makeStore } from '@core/store';
import type { Duty } from '../features/jobs/rules';
import { roles } from '../job-types/registry';
import type { Job, JobType, RiderRole } from '../job-types/types';
import { isMobileApiConfigured, logoutMobileSession } from '@core/api';
import { removeAndUnregisterFcmToken } from '@core/firebase';
import { clearAuthToken, isSessionExpired, type RiderSession } from './auth';

export type RiderNotification = {
  id: string;
  title: string;
  body: string;
  time: string;
  tone: 'info' | 'ok' | 'warn' | 'bad';
  read: boolean;
  route?: string;
};

export type SettlementEntry = {
  id: string;
  amount: number;
  date: string;
  mode: string;
  reference: string;
};

export type State = Duty & {
  language?: LanguageCode;
  phone?: string;
  verified: boolean;
  partnerCode?: string;
  profile?: { name: string; emergency: string; address: string; selfie: string };
  submitted: boolean;
  approved: boolean;
  online: boolean;
  vehicle?: string;
  night: boolean;
  contrast: boolean;
  session?: RiderSession;
  assignedCategory?: JobType;
  notifications: RiderNotification[];
  settlements: SettlementEntry[];
};

const defaultNotifications: RiderNotification[] = [
  {
    id: 'N1',
    title: 'New high-priority request nearby',
    body: 'Assigned service requests are active in your Partner zone.',
    time: '2 min ago',
    tone: 'info',
    read: false,
    route: '/requests',
  },
  {
    id: 'N2',
    title: 'Weekly incentive milestone',
    body: 'Complete 3 more orders today to unlock ₹250 bonus.',
    time: '1 hr ago',
    tone: 'ok',
    read: false,
    route: '/earnings',
  },
  {
    id: 'N3',
    title: 'Cash limit reminder',
    body: 'Keep collected COD cash below ₹5,000 to avoid dispatch pause.',
    time: 'Yesterday',
    tone: 'warn',
    read: true,
    route: '/wallet',
  },
];

const defaultSettlements: SettlementEntry[] = [
  { id: 'STL-8841', amount: 1850, date: 'Yesterday, 6:40 PM', mode: 'UPI · Partner Hub', reference: 'UTR429018412' },
  { id: 'STL-8802', amount: 2400, date: '21 Dec, 7:15 PM', mode: 'Cash Desk · Alkapuri', reference: 'RCPT-0921' },
];

const useServer = isMobileApiConfigured();

export const initial: State = {
  verified: false,
  docs: {},
  jobs: [],
  cash: 0,
  submitted: false,
  approved: false,
  online: false,
  night: false,
  contrast: false,
  // Strip hardcoded sample notifications/settlements when connected to a real backend.
  notifications: useServer ? [] : defaultNotifications,
  settlements: useServer ? [] : defaultSettlements,
};

export const { Provider, useStore } = makeStore<State>('rider.v1', initial, {
  sanitizeOnLoad: (saved, fallback) => {
    if (!isMobileApiConfigured()) {
      return { ...fallback, ...saved };
    }
    // Strip old cached demo notifications/settlements/jobs and fabricated 2030 docs in server mode.
    const rawDocs = saved.docs ?? {};
    const cleanDocs = Object.fromEntries(
      Object.entries(rawDocs).filter(([, d]) => !(d.uri === 'verified' && d.expires === '2030-12-31')),
    );
    return {
      ...fallback,
      ...saved,
      docs: cleanDocs,
      jobs: [],
      notifications: [],
      settlements: [],
    };
  },
});

/** Choosing a role loads its sample jobs. */
export const chooseRole = (role: RiderRole): Partial<State> => ({
  role,
  jobs: roles[role].jobs,
  docs: {},
  cash: 0,
  submitted: false,
  approved: false,
  online: false,
  vehicle: undefined,
});

/** Hydrates Rider state from a Partner-authenticated session. */
export function applyAuthenticatedSession(session: RiderSession, jobs: Job[]): Partial<State> {
  const isServer = isMobileApiConfigured();
  // Never fabricate 2030 verification docs in server mode (fixes A06).
  const validDocs =
    !isServer && session.accountStatus === 'active'
      ? Object.fromEntries(roles[session.assignedRole].docs.map(d => [d.id, { uri: 'verified', expires: '2030-12-31' }]))
      : {};
  return {
    verified: true,
    session,
    role: session.assignedRole,
    assignedCategory: session.assignedCategory,
    partnerCode: session.partnerId,
    phone: session.phone,
    vehicle: session.assignedVehicle,
    profile: {
      name: session.name,
      emergency: session.phone,
      address: session.partnerName,
      selfie: isServer ? '' : 'verified',
    },
    docs: validDocs,
    jobs,
    submitted: !isServer && session.accountStatus !== 'pending_verification',
    approved: !isServer && (session.accountStatus === 'active' || session.accountStatus === 'expired_documents'),
    online: false,
  };
}

/** Clears session and auth token while keeping language & display preferences. */
export function logoutRider(s: State): State {
  if (isMobileApiConfigured() && s.session?.token) {
    const authToken = s.session.token;
    void removeAndUnregisterFcmToken('rider', authToken).finally(() => {
      void logoutMobileSession(authToken).catch(() => {});
    });
  } else {
    void removeAndUnregisterFcmToken('rider');
  }
  void clearAuthToken();
  return {
    ...initial,
    language: s.language,
    night: s.night,
    contrast: s.contrast,
  };
}

/** The first thing still to be done. */
export function nextPath(s: State) {
  if (!s.language) return '/language';
  if (!s.verified || !s.session || isSessionExpired(s.session)) return '/login';
  if (s.session.accountStatus === 'password_reset_required') return '/login';
  if (s.session.accountStatus === 'pending_verification') return '/documents';
  if (!s.role) return '/login';
  return '/home';
}
