import type { LanguageCode } from '@shared/i18n/languages';
import { makeStore } from '@core/store';
import { blocked, docState, type Doc } from '@core/rules';
import {
  categories,
  defaultAds,
  defaultBatches,
  defaultBranches,
  defaultDeliverySettings,
  defaultLabSlots,
  defaultReviews,
  defaultSchedule,
  defaultTickets,
  defaultVehicles,
  type Branch,
  type CategoryId,
  type DeliverySettings,
  type DisputeItem,
  type LabSlot,
  type PayoutBatch,
  type Person,
  type PromoAd,
  type ReviewItem,
  type ScheduleDay,
  type Service,
  type ServiceDetailData,
  type SupportTicket,
  type Vehicle,
} from '../categories/registry';
import type { Booking } from '../engines/flow';
import type { PlanId } from '../engines/money';

export type ThemeChoice = 'light' | 'dark' | 'phone';
export type AccountRole = 'owner' | 'manager';
export type OnboardingStatus =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'CHANGES_REQUESTED'
  | 'APPROVED'
  | 'REJECTED';

export type CommonKycData = {
  legalBusinessName?: string;
  ownerName?: string;
  panNumber?: string;
  gstExempt?: boolean;
  gstin?: string;
  bankAccount?: string;
  ifsc?: string;
  operationalHours?: string;
  servicePincodes?: string;
  whatsappNumber?: string;
  abdmHfrId?: string;
  abdmHprId?: string;
};

export type ServiceOnboardingState = {
  status: OnboardingStatus;
  profile: Record<string, string | boolean | string[]>;
  toggles: Record<string, boolean>;
  subType?: string;
  updatedAt: string;
};

export type DocReview = {
  status: 'pending' | 'approved' | 'rejected';
  reason?: string;
};

export type NotificationPrefs = {
  whatsapp: boolean;
  orderAlerts: boolean;
  expiryReminders: boolean;
  payoutAlerts: boolean;
};

export type State = {
  language?: LanguageCode;
  theme?: ThemeChoice;
  contrast?: boolean;
  textScale?: number;
  phone?: string;
  verified: boolean;
  appPin?: string;
  biometricOn?: boolean;
  role?: AccountRole;
  /** Primary active category shown in dashboard tools/bookings. */
  category?: CategoryId;
  /** All services the partner has selected on the dashboard (supports multi-service partners). */
  selectedCategories: CategoryId[];
  /** Service-specific details entered by the partner after picking each service. */
  serviceDetails: Partial<Record<CategoryId, ServiceDetailData>>;
  /** Common baseline KYC entered once and auto-fetched across all 17 service modules. */
  commonKyc?: CommonKycData;
  /** Per-module dynamic onboarding profile, conditional toggles, sub-type & status. */
  serviceOnboarding?: Partial<Record<CategoryId, ServiceOnboardingState>>;
  /** Basic registration collected once before entering the dashboard. */
  business?: {
    name: string;
    owner: string;
    city?: string;
    address: string;
    pincode: string;
    photo: string;
    pan?: string;
    mapPin?: [number, number];
    photos?: string[];
  };
  docs: Record<string, Doc>;
  docReviews?: Record<string, DocReview>;
  bank?: { account: string; ifsc: string; gstin: string; pan?: string };
  plan?: PlanId;
  agreementAcceptedAt?: string;
  submitted: boolean;
  approved: boolean;
  online?: boolean;
  holidayUntil?: string;
  autoAssignStaff?: boolean;
  branches?: Branch[];
  activeBranchId?: string;
  deliverySettings?: DeliverySettings;
  doctorSpecialty?: string;
  doctorSubSpecialty?: string;
  doctorSlotLength?: number;
  doctorFollowUpDays?: number;
  weeklyOff?: string[];
  schedule?: ScheduleDay[];
  vehicles?: Vehicle[];
  labSlots?: LabSlot[];
  bookings: Booking[];
  services: Service[];
  staff: Person[];
  /** Custom roles created by the partner, selectable when adding staff/riders. */
  customStaffRoles?: string[];
  payoutBatches?: PayoutBatch[];
  codFeeBalance?: number;
  reviews?: ReviewItem[];
  disputes?: DisputeItem[];
  tickets?: SupportTicket[];
  ads?: PromoAd[];
  waitlist?: { id: string; placement: string; district: string; week: string }[];
  notifications?: NotificationPrefs;
};

export const initial: State = {
  language: 'en',
  theme: 'phone',
  contrast: false,
  textScale: 1,
  verified: false,
  role: 'owner',
  biometricOn: false,
  selectedCategories: [],
  serviceDetails: {},
  commonKyc: {},
  serviceOnboarding: {},
  docs: {},
  docReviews: {},
  submitted: false,
  approved: false,
  online: true,
  autoAssignStaff: false,
  branches: defaultBranches,
  activeBranchId: defaultBranches[0]!.id,
  deliverySettings: defaultDeliverySettings,
  doctorSpecialty: 'General Medicine',
  doctorSubSpecialty: 'Diabetes & Internal Care',
  doctorSlotLength: 15,
  doctorFollowUpDays: 7,
  weeklyOff: ['Sun'],
  schedule: defaultSchedule,
  vehicles: defaultVehicles,
  labSlots: defaultLabSlots,
  bookings: [],
  services: [],
  staff: [],
  customStaffRoles: [],
  payoutBatches: defaultBatches,
  codFeeBalance: 180,
  reviews: defaultReviews,
  disputes: [],
  tickets: defaultTickets,
  ads: defaultAds,
  waitlist: [],
  notifications: { whatsapp: true, orderAlerts: true, expiryReminders: true, payoutAlerts: true },
};

export const { Provider, useStore } = makeStore<State>('partner.v2', initial);

/** Toggling a service on the dashboard adds/removes it and seeds sample work for the first/primary active service. */
export const toggleSelectedCategory = (s: State, id: CategoryId): Partial<State> => {
  const current = s.selectedCategories ?? [];
  const exists = current.includes(id);
  const nextSelected = exists ? current.filter(x => x !== id) : [...current, id];
  const nextPrimary = exists ? (s.category === id ? nextSelected[0] : s.category) : (s.category ?? id);

  if (!exists && !s.category) {
    const c = categories[id];
    return {
      selectedCategories: nextSelected,
      category: id,
      bookings: c.bookings,
      services: c.services,
      staff: c.staff,
      approved: true,
    };
  }
  if (nextPrimary && nextPrimary !== s.category) {
    const c = categories[nextPrimary];
    return {
      selectedCategories: nextSelected,
      category: nextPrimary,
      bookings: c.bookings,
      services: c.services,
      staff: c.staff,
      approved: true,
    };
  }
  return { selectedCategories: nextSelected, category: nextPrimary };
};

/** Switches the active workspace category among chosen services. */
export const chooseCategory = (category: CategoryId, currentSelected: CategoryId[] = []): Partial<State> => {
  const c = categories[category];
  const selectedCategories = currentSelected.includes(category) ? currentSelected : [...currentSelected, category];
  return {
    category,
    selectedCategories,
    bookings: c.bookings,
    services: c.services,
    staff: c.staff,
    approved: true,
  };
};

/**
 * Test builds: photo and document uploads show but are not required, so testers can go straight through.
 * Set to true before release.
 */
export const PHOTOS_REQUIRED = false;

/** Counts disputes that still require a partner reply with evidence. */
export const openDisputesCount = (s: State) => (s.disputes ?? []).filter(d => d.status === 'open').length;

/** Missing documents hide a listing only when photos are required. An expired one always does. */
export const listingHidden = (s: State) => {
  if (!s.category) {
    return false;
  }
  const specs = categories[s.category].docs;
  return PHOTOS_REQUIRED ? blocked(specs, s.docs) : specs.some(sp => docState(sp, s.docs[sp.id]) === 'expired');
};

/**
 * Streamlined Partner flow:
 * Fast Splash -> Login (with optional Language pill & Register CTA)
 * - Existing / Login path: Mobile -> OTP -> Dashboard (or Registration if incomplete)
 * - New / Register path: Register -> Registration -> OTP -> Dashboard
 */
export function nextPath(s: State) {
  if (!s.verified) return '/login';
  if (!s.business) return '/business';
  return '/today';
}
