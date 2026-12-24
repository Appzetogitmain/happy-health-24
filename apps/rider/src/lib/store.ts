import type { LanguageCode } from '@shared/i18n/languages';
import { makeStore } from '@core/store';
import type { Duty } from '../features/jobs/rules';
import { roles } from '../job-types/registry';
import type { RiderRole } from '../job-types/types';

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
};

export const initial: State = {
  verified: false, docs: {}, jobs: [], cash: 0, submitted: false, approved: false, online: false, night: false, contrast: false,
};

export const { Provider, useStore } = makeStore<State>('rider.v1', initial);

/** Choosing a role loads its sample jobs. */
export const chooseRole = (role: RiderRole): Partial<State> => ({
  role, jobs: roles[role].jobs, docs: {}, cash: 0, submitted: false, approved: false, online: false, vehicle: undefined,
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
