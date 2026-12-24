import type { LanguageCode } from '@shared/i18n/languages';
import { makeStore } from '@core/store';
import { blocked, type Doc } from '@core/rules';
import { categories, type CategoryId, type Person, type Service } from '../categories/registry';
import type { Booking } from '../engines/flow';

export type State = {
  language?: LanguageCode;
  phone?: string;
  verified: boolean;
  category?: CategoryId;
  business?: { name: string; owner: string; address: string; pincode: string; photo: string };
  docs: Record<string, Doc>;
  bank?: { account: string; ifsc: string; gstin: string };
  submitted: boolean;
  approved: boolean;
  bookings: Booking[];
  services: Service[];
  staff: Person[];
};

export const initial: State = { verified: false, docs: {}, submitted: false, approved: false, bookings: [], services: [], staff: [] };

export const { Provider, useStore } = makeStore<State>('partner.v1', initial);

/** Choosing a category loads its sample work. */
export const chooseCategory = (category: CategoryId): Partial<State> => {
  const c = categories[category];
  return { category, bookings: c.bookings, services: c.services, staff: c.staff, docs: {}, submitted: false, approved: false };
};

export const listingHidden = (s: State) => !!s.category && blocked(categories[s.category].docs, s.docs);

/** The first thing still to be done. */
export function nextPath(s: State) {
  if (!s.language) return '/language';
  if (!s.verified) return '/login';
  if (!s.category) return '/category';
  if (!s.business) return '/business';
  if (!s.submitted) return s.bank ? '/documents' : '/bank-tax';
  return s.approved ? '/today' : '/status';
}
