import { useNavigation, type NavigatorScreenParams } from '@react-navigation/native';
import type { NativeStackNavigationProp, NativeStackScreenProps } from '@react-navigation/native-stack';
import type { Mode } from '../data/catalog';
import type { NewBooking } from '../store/demo';
import type { Session } from '../store/session';

export type Tabs = { home: undefined; bookings: undefined; locker: undefined; alerts: undefined; account: undefined };
/** Everything about an ambulance trip that is known before a driver accepts. */
export type Trip = Omit<NewBooking, 'kind' | 'day' | 'time'>;
export type DoctorDraft = { doctorId: string; mode: Mode; day: string; time: string };
export type LabDraft = { tests: string[]; labId: string; atHome: boolean; day: string; time: string };
type ById = { id: string };

export type RootStack = {
  // Setup
  Splash: undefined;
  Language: { change?: boolean } | undefined;
  Intro: undefined;
  Login: undefined;
  EmailLogin: undefined;
  Otp: { phone: string; challengeId?: string };
  Consent: undefined;
  ProfileSetup: { edit?: boolean } | undefined;
  Permissions: undefined;
  QuickUnlock: undefined;
  Main: NavigatorScreenParams<Tabs> | undefined;
  // Home and search
  AllServices: undefined;
  Search: undefined;
  AddressPicker: undefined;
  CampDetail: undefined;
  CampPass: ById;
  HelpMeBook: undefined;
  ConciergeCart: undefined;
  // Doctors
  Specialties: undefined;
  DoctorList: { speciality?: string; mode?: Mode } | undefined;
  DoctorProfile: { id: string; mode?: Mode };
  Checkout: DoctorDraft;
  Confirmed: ById;
  BookingDetail: ById;
  WaitingRoom: ById;
  VideoCall: ById;
  AudioCall: ById;
  ChatConsult: ById;
  ClinicCheckin: ById;
  HomeVisitTracking: ById;
  Prescription: { id?: string } | undefined;
  RateVisit: ById;
  // Medicines
  Medicines: undefined;
  PharmacyList: undefined;
  PharmacyProfile: ById;
  UploadRx: { shopId?: string; forCart?: boolean } | undefined;
  PharmacyQuotes: { pickup?: boolean } | undefined;
  Generics: undefined;
  Cart: undefined;
  OrderTracking: ById;
  Refills: undefined;
  // Lab
  LabHome: undefined;
  TestDetail: ById;
  LabChoose: undefined;
  LabCheckout: LabDraft;
  LabTracking: ById;
  LabReport: { title?: string } | undefined;
  // Ambulance
  AmbulanceBook: { hearse?: boolean } | undefined;
  FindingVehicle: { trip: Trip };
  AmbulanceLive: ById;
  VehiclePapers: undefined;
  TripReceipt: ById;
  AirAmbulance: undefined;
  // Family and SOS
  FamilyCluster: undefined;
  AddMember: undefined;
  AcceptInvite: undefined;
  SosCountdown: undefined;
  SosActive: undefined;
  SosIncoming: undefined;
  // Health Locker
  LockerGate: undefined;
  AddRecord: undefined;
  RecordView: ById;
  ShareRecord: { ids?: string[] } | undefined;
  ShareHistory: undefined;
  Vaccination: undefined;
  Abha: undefined;
  // Other services (SOW modules 11 to 14, 18, 20, 21)
  ServiceHome: { id: string; category?: string };
  ServiceProvider: { id: string; providerId: string; category?: string };
  ServiceBook: { id: string; providerId: string; category?: string };
  ServiceTrack: ById;
  Resell: undefined;
  ResellAdd: undefined;
  ResellItem: ById;
  ResellTrack: ById;
  PersonChat: { name: string; about: string; blood?: boolean };
  // Blood bank
  BloodHome: undefined;
  BloodBank: ById;
  BloodRequest: undefined;
  BloodStatus: ById;
  BloodDonor: undefined;
  // Directories and insurance
  Pmjay: undefined;
  Hospitals: undefined;
  Mediclaim: undefined;
  InsurerList: undefined;
  PolicyForm: { kind: 'new' | 'renew' | 'move' };
  PolicyQuotes: { kind: 'new' | 'renew' | 'move'; insured: string; patient: string };
  PolicyStatus: ById;
  // Bookings and account
  Invoice: ById;
  Reschedule: ById;
  CancelBooking: ById;
  RaiseIssue: { id?: string } | undefined;
  IssueStatus: ById;
  Addresses: undefined;
  Preferences: undefined;
  Refunds: undefined;
  HelpSupport: undefined;
  Legal: undefined;
  LegalText: { doc: string };
  DeleteAccount: undefined;
};
export type ScreenProps<Name extends keyof RootStack> = NativeStackScreenProps<RootStack, Name>;
export const useNav = () => useNavigation<NativeStackNavigationProp<RootStack>>();

export type SetupRoute = 'Language' | 'Intro' | 'Login' | 'Consent' | 'ProfileSetup' | 'Permissions' | 'QuickUnlock' | 'Main';

/** The first setup step that is not finished. Someone who closes the app midway returns to it. */
export function nextRoute(s: Session): SetupRoute {
  if (!s.language) {
    return 'Language';
  }
  if (!s.introSeen) {
    return 'Intro';
  }
  if (!s.verified) {
    return 'Login';
  }
  if (!s.consent) {
    return 'Consent';
  }
  if (!s.profile) {
    return 'ProfileSetup';
  }
  if (!s.permissionsSeen) {
    return 'Permissions';
  }
  return s.unlock ? 'Main' : 'QuickUnlock';
}
