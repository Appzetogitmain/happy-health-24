export type StaffRole =
  | 'super_admin'
  | 'verification'
  | 'operations'
  | 'care_concierge'
  | 'finance'
  | 'content'
  | 'support';

export const ROLE_LABELS: Record<StaffRole, string> = {
  super_admin: 'Super Admin',
  verification: 'Verification',
  operations: 'Operations',
  care_concierge: 'Care Concierge',
  finance: 'Finance',
  content: 'Content',
  support: 'Support',
};

export interface StaffMember {
  id: string;
  name: string;
  email: string;
  role: StaffRole;
  twoFactorEnabled: boolean;
  active: boolean;
  lastLogin: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actorName: string;
  actorRole: StaffRole;
  action: string;
  target: string;
  reason?: string;
  sensitiveHealthAccess?: boolean;
}

export type DocStatus = 'verified' | 'pending' | 'expiring_soon' | 'expired' | 'rejected';

export interface VerificationCheck {
  bankPennyDrop: 'passed' | 'pending' | 'failed';
  panCheck: 'passed' | 'pending' | 'failed';
  gstinCheck: 'passed' | 'na' | 'failed';
  abdmRegistry: 'passed' | 'pending' | 'na';
  vehicleRc: 'passed' | 'na' | 'failed';
  vehicleInsurance: 'passed' | 'na' | 'failed';
}

export interface ComplianceDoc {
  id: string;
  label: string;
  number?: string;
  expiresAt?: string;
  status: DocStatus;
  rejectionReason?: string;
  previewLabel: string;
}

export type PartnerCategory = 'doctor' | 'pharmacy' | 'laboratory' | 'ambulance' | 'nursing' | 'oxygen' | 'therapy';

export interface Partner {
  id: string;
  code: string;
  businessName: string;
  ownerName: string;
  category: PartnerCategory;
  phone: string;
  city: string;
  state: string;
  pincode: string;
  status: 'pending' | 'approved' | 'paused' | 'hidden' | 'rejected' | 'blacklisted';
  listingVisible: boolean;
  commissionType: 'commission' | 'subscription' | 'hybrid';
  commissionRate: number;
  subscriptionFee: number;
  pendingPayout: number;
  forfeitedPayout: number;
  rating: number;
  acceptanceRate: number;
  cancellationRate: number;
  checks: VerificationCheck;
  docs: ComplianceDoc[];
  branches: string[];
  staffCount: number;
}

export interface BranchRecord {
  id: string;
  partnerId: string;
  name: string;
  city: string;
  pincode: string;
  serviceCategory: PartnerCategory;
}

export type RiderRole =
  | 'delivery'
  | 'phlebotomist'
  | 'doctor'
  | 'nurse'
  | 'therapist'
  | 'driver'
  | 'oxygen'
  | 'equipment'
  | 'hearse';

export interface Rider {
  id: string;
  name: string;
  phone: string;
  partnerCode: string;
  partnerName: string;
  role: RiderRole;
  vehiclePlate?: string;
  vehicleModel?: string;
  city: string;
  status: 'pending' | 'approved' | 'blocked' | 'rejected';
  online: boolean;
  cashHeld: number;
  cashBlocked: boolean;
  checks: VerificationCheck;
  docs: ComplianceDoc[];
}

export interface VehicleRecord {
  id: string;
  riderId: string;
  partnerId: string;
  plate: string;
  model: string;
  serviceRole: RiderRole;
}

export interface PatientUser {
  id: string;
  name: string;
  phone: string;
  city: string;
  district: string;
  familyMembers: number;
  bookingsCount: number;
  sosCount: number;
  status: 'active' | 'deletion_requested' | 'deleted';
  recordsCount: number;
  sampleRecordSummary: string;
}

export interface FamilyMemberRecord {
  id: string;
  userId: string;
  name: string;
  relationship: 'Spouse' | 'Child' | 'Parent' | 'Self';
  ageBand: 'Under 18' | '18–64' | '65+';
}

export type BookingKind =
  | 'doctor'
  | 'medicine'
  | 'lab'
  | 'ambulance'
  | 'camp'
  | 'service'
  | 'blood'
  | 'policy'
  | 'resale';

export interface Booking {
  id: string;
  kind: BookingKind;
  title: string;
  patientName: string;
  patientPhone: string;
  providerName: string;
  riderName?: string;
  status: 'confirmed' | 'active' | 'completed' | 'cancelled';
  paymentMode: 'UPI' | 'Card' | 'Net banking' | 'Cash on delivery' | 'Token advance';
  amount: number;
  paidAmount: number;
  refundAmount: number;
  disputed: boolean;
  createdAt: string;
  scheduledAt?: string;
  district: string;
  state: string;
  otpEvents: { label: string; code: string; verifiedAt?: string }[];
  steps: { label: string; done: boolean }[];
  hasHealthRecord: boolean;
  healthRecordText?: string;
}

export interface ConciergeRequest {
  id: string;
  patientName: string;
  patientPhone: string;
  district: string;
  noteType: 'photo' | 'voice' | 'both';
  summary: string;
  assignedTo?: string;
  status: 'new' | 'in_progress' | 'cart_sent' | 'accepted' | 'declined' | 'paid';
  createdAt: string;
  cartItems: { name: string; price: number }[];
  callbackNote?: string;
}

export interface LiveTrip {
  id: string;
  bookingId: string;
  serviceType: 'Road ambulance' | 'Shavvahini' | 'Doctor home visit' | 'Air ambulance enquiry';
  vehiclePlate: string;
  driverName: string;
  patientName: string;
  pickup: string;
  drop: string;
  etaMins: number;
  boardingOtpStatus: 'pending' | 'verified';
  dropOtpStatus: 'pending' | 'verified';
  status: 'en_route_pickup' | 'on_board' | 'quote_pending' | 'dropped' | 'no_accept';
}

export interface EscalationReport {
  id: string;
  type: 'SOS' | 'Misconduct';
  severity: 'critical' | 'high';
  bookingId?: string;
  subjectName: string;
  reporterName: string;
  district: string;
  summary: string;
  status: 'open' | 'investigating' | 'resolved';
  createdAt: string;
  owner?: string;
  contactNote?: string;
  resolutionReason?: string;
}

export interface CatalogSpecialty {
  id: string;
  pillar: 'Allopathy' | 'AYUSH' | 'Dental' | 'Physiotherapy';
  name: string;
  enabled: boolean;
  disabledStates: string[];
  doctorsCount: number;
}

export interface LabTestItem {
  id: string;
  section: 'Pathology' | 'Histopathology & Cytopathology' | 'Allergy' | 'Packages';
  name: string;
  sampleType: string;
  fastingRequired: boolean;
  tatHours: number;
  mrp: number;
  enabled: boolean;
}

export interface QuickActionItem {
  id: string;
  label: string;
  category: string;
  enabled: boolean;
  order: number;
}

export interface CustomServiceCategory {
  id: string;
  name: string;
  engine: 'appointments' | 'orders' | 'trips' | 'quotes' | 'rentals' | 'shifts';
  deliveryModes: ('clinic' | 'home_visit' | 'pickup_drop')[];
  requiresRx: boolean;
  hasEquipmentPackage: boolean;
  hasNursingPackage: boolean;
  otpPoints: string[];
  tokenAdvanceEligible: boolean;
  pushedToRiderApp: boolean;
  active: boolean;
}

export interface DynamicFinanceRates {
  defaultCommissionPct: number;
  gstOnFeePct: number;
  tcsGoodsPct: number;
  tdsPct: number;
  insuranceGstPct: number;
  tokenAdvancePct: number;
  tokenAdvanceEnabled: boolean;
  codEnabledByCategory: Record<string, boolean>;
  riderCashLimit: number;
  effectiveFrom: string;
}

export interface CommercialPlan {
  id: 'commission' | 'hybrid' | 'subscription';
  monthlyFee: number;
  orderFeePct: number;
}

export interface SubscriptionBill {
  id: string;
  partnerId: string;
  partnerName: string;
  plan: CommercialPlan['id'];
  period: string;
  amount: number;
  status: 'due' | 'grace' | 'demo_paid';
}

export interface Campaign {
  id: string;
  code: string;
  kind: 'coupon' | 'referral';
  discount: number;
  budget: number;
  spent: number;
  active: boolean;
}

export interface MembershipOffer {
  id: string;
  name: string;
  months: number;
  family: boolean;
  price: number;
  active: boolean;
}

export interface RiderPoolConfig {
  district: string;
  payPerDelivery: number;
  active: boolean;
}

export interface SettlementRecord {
  id: string;
  bookingId: string;
  partnerId: string;
  partnerName: string;
  isGoods: boolean;
  grossAmount: number;
  platformFee: number;
  gstOnFee: number;
  tcs: number;
  tds: number;
  netPayout: number;
  bankRef?: string;
  status: 'ready' | 'on_hold' | 'settled' | 'forfeited';
  date: string;
}

export interface CodSettlementEntry {
  id: string;
  riderId: string;
  riderName: string;
  amount: number;
  mode: 'UPI' | 'Cash desk';
  reference: string;
  date: string;
}

export interface RefundRecord {
  id: string;
  bookingId: string;
  patientName: string;
  amount: number;
  source: 'UPI' | 'Card' | 'Net banking';
  reason: string;
  status: 'pending' | 'processed';
  date: string;
}

export interface InvoiceRecord {
  id: string;
  type: 'Proforma' | 'Final GST' | 'TDS/TCS Certificate';
  partnerName: string;
  period: string;
  amount: number;
  taxAmount: number;
  issuedAt: string;
}

export interface DisputeTicket {
  id: string;
  bookingId: string;
  patientName: string;
  partnerName: string;
  reason: string;
  amountHeld: number;
  step: 1 | 2 | 3 | 4 | 5;
  status: 'open' | 'provider_replied' | 'resolved_refund' | 'resolved_release';
  providerNote?: string;
  createdAt: string;
}

export interface SupportTicket {
  id: string;
  requester: string;
  role: 'User' | 'Partner' | 'Rider';
  subject: string;
  status: 'open' | 'in_progress' | 'closed';
  updatedAt: string;
  notes?: { author: string; body: string; at: string }[];
}

export interface ReviewModerationItem {
  id: string;
  bookingId: string;
  partnerName: string;
  patientName: string;
  rating: number;
  comment: string;
  flaggedReason: string;
  status: 'flagged' | 'kept' | 'removed';
}

export interface DeletionRequest {
  id: string;
  userId: string;
  userName: string;
  phone: string;
  requestedAt: string;
  status: 'pending' | 'processed';
}

export interface TranslationRow {
  key: string;
  en: string;
  hi: string;
  gu: string;
  reviewedLanguages: number;
  totalLanguages: number;
  status: 'reviewed' | 'machine_translated';
}

export interface BannerItem {
  id: string;
  title: string;
  targetState: string;
  targetDistrict: string;
  pincode: string;
  active: boolean;
  startsAt: string;
}

export interface AdPlacement {
  id: string;
  name: string;
  district: string;
  positions: number;
  reservedPositions: number;
  sharedLimit: number;
  weeklyPrice: number;
  active: boolean;
}

export interface PartnerAd {
  id: string;
  partnerId: string;
  partnerName: string;
  placementId: string;
  position: number;
  shareMode: 'shared' | 'whole';
  district: string;
  weekStart: string;
  headline: string;
  status: 'pending' | 'approved' | 'waitlisted' | 'rejected' | 'paused';
  reason?: string;
  charge: number;
  creditAmount: number;
}

export interface HealthCamp {
  id: string;
  title: string;
  date: string;
  venue: string;
  district: string;
  checksIncluded: string;
  registeredCount: number;
  attendedCount: number;
  capacity: number;
  status: 'upcoming' | 'completed';
}

export interface CampRegistration {
  id: string;
  campId: string;
  attendeeName: string;
  status: 'joined' | 'waitlisted' | 'attended' | 'cancelled';
}

export interface MessageTemplate {
  id: string;
  channel: 'Push' | 'WhatsApp' | 'SMS';
  name: string;
  body: string;
  active: boolean;
}

export interface LegalDocument {
  id: string;
  title: string;
  version: string;
  updatedAt: string;
  summary: string;
}

export interface DirectoryEntry {
  id: string;
  directoryType: 'PM-JAY' | 'Hospital' | 'Insurer';
  name: string;
  category: string;
  district: string;
  state: string;
  helpline?: string;
  lastUpdated: string;
}

export interface BloodBankItem {
  id: string;
  name: string;
  district: string;
  licenceNo: string;
  verified: boolean;
  unitsAvailable: number;
  reportedChats: number;
}

export interface ResaleListing {
  id: string;
  itemName: string;
  sellerName: string;
  district: string;
  price: number;
  condition: 'Like new' | 'Good' | 'Fair';
  status: 'pending' | 'approved' | 'removed';
}

export interface PlatformSettings {
  webLiveTrackingEnabled: boolean;
  minAndroidVersion: string;
  minIosVersion: string;
  maintenanceNotice: string;
  maintenanceActive: boolean;
  serviceAreas: { state: string; district: string; pincodes: string; active: boolean }[];
  mediclaimModules: { id: string; name: string; enabled: boolean }[];
}
