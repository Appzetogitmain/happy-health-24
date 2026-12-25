import type { LanguageCode } from '@shared/i18n/languages';
import { makeStore } from '@core/store';
import type { Duty } from '../features/jobs/rules';
import { roles } from '../job-types/registry';
import type { RiderRole } from '../job-types/types';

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
  notifications: RiderNotification[];
  settlements: SettlementEntry[];
};

const defaultNotifications: RiderNotification[] = [
  {
    id: 'N1',
    title: 'New high-priority request nearby',
    body: 'Lab Sample Collection & Pharmacy orders are active in Alkapuri zone.',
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
  notifications: defaultNotifications,
  settlements: defaultSettlements,
};

export const { Provider, useStore } = makeStore<State>('rider.v1', initial);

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

/** The first thing still to be done. */
export function nextPath(s: State) {
  if (!s.language) return '/language';
  if (!s.verified) return '/login';
  if (!s.partnerCode || !s.role) return '/link-partner';
  if (!s.profile) return '/personal';
  if (!s.submitted) return '/documents';
  return s.approved ? '/home' : '/status';
}
