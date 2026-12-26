import type { AdminState } from './seedData';
import type { Booking, Campaign, ComplianceDoc, DeletionRequest, DisputeTicket, Partner, PartnerAd, RefundRecord, Rider } from '../types';

export const DEMO_TODAY = '2026-12-25';
export const DEMO_NOW = '2026-12-25T12:00:00+05:30';

export function documentStatus(doc: ComplianceDoc, today = DEMO_TODAY): ComplianceDoc['status'] {
  if (doc.status === 'pending' || doc.status === 'rejected') return doc.status;
  if (!doc.expiresAt) return 'verified';
  const days = Math.ceil((Date.parse(`${doc.expiresAt}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86400000);
  return days < 0 ? 'expired' : days <= 30 ? 'expiring_soon' : 'verified';
}

export function documentsReady(docs: ComplianceDoc[]): boolean {
  return docs.length > 0 && docs.every(doc => ['verified', 'expiring_soon'].includes(documentStatus(doc)));
}

export function partnerCanList(partner: Partner): boolean {
  return partner.status === 'approved' && documentsReady(partner.docs) &&
    Object.values(partner.checks).every(check => check === 'passed' || check === 'na');
}

export function riderCanWork(rider: Rider): boolean {
  return rider.status === 'approved' && rider.online && documentsReady(rider.docs) &&
    Object.values(rider.checks).every(check => check === 'passed' || check === 'na');
}

export function normalizeCompliance(state: AdminState): AdminState {
  return {
    ...state,
    partners: state.partners.map(p => {
      const eligible = partnerCanList(p);
      return { ...p, status: p.status === 'approved' && !eligible ? 'hidden' as const : p.status,
        listingVisible: eligible };
    }),
    riders: state.riders.map(r => {
      const compliant = documentsReady(r.docs) && Object.values(r.checks).every(check => check === 'passed' || check === 'na');
      return r.status === 'approved' && !compliant
        ? { ...r, status: 'blocked' as const, online: false } : r;
    }),
  };
}

const rolesForBooking: Partial<Record<Booking['kind'], Rider['role'][]>> = {
  medicine: ['delivery'],
  lab: ['phlebotomist'],
  ambulance: ['driver'],
};

export function eligibleRiders(booking: Booking, riders: Rider[], cashLimit = 5000): Rider[] {
  const roles = rolesForBooking[booking.kind];
  return roles ? riders.filter(rider => roles.includes(rider.role) && rider.partnerName === booking.providerName &&
    riderCanWork(rider) && (booking.paymentMode !== 'Cash on delivery' ||
      (!rider.cashBlocked && rider.cashHeld + booking.amount <= cashLimit))) : [];
}

export function cancellationWindow(booking: Booking, now = DEMO_NOW): 'full_refund' | 'review' | 'unavailable' {
  if (booking.status !== 'confirmed' || booking.disputed || !booking.scheduledAt) return 'unavailable';
  return Date.parse(booking.scheduledAt) - Date.parse(now) >= 2 * 60 * 60 * 1000 ? 'full_refund' : 'review';
}

export function cancelDemoBooking(state: AdminState, booking: Booking): AdminState {
  if (cancellationWindow(booking) !== 'full_refund') return state;
  const source = ['UPI', 'Card', 'Net banking'].includes(booking.paymentMode)
    ? booking.paymentMode as 'UPI' | 'Card' | 'Net banking' : undefined;
  return {
    ...state,
    bookings: state.bookings.map(item => item.id === booking.id
      ? { ...item, status: 'cancelled' as const, refundAmount: source ? item.paidAmount : 0,
          steps: [...item.steps, { label: 'Admin cancellation; full refund queued (demo)', done: true }] }
      : item),
    settlements: state.settlements.map(item => item.bookingId === booking.id && item.status === 'ready'
      ? { ...item, status: 'on_hold' as const } : item),
    refunds: source && booking.paidAmount > 0 && !state.refunds.some(item => item.bookingId === booking.id)
      ? [{ id: `RFD-${booking.id}`, bookingId: booking.id, patientName: booking.patientName,
          amount: booking.paidAmount, source, reason: 'Cancelled at least 2 hours before service (demo)',
          status: 'pending' as const, date: DEMO_TODAY }, ...state.refunds]
      : state.refunds,
  };
}

export function processDemoRefund(state: AdminState, refund: RefundRecord): AdminState {
  if (refund.status !== 'pending') return state;
  const cancelled = state.bookings.some(booking => booking.id === refund.bookingId && booking.status === 'cancelled');
  return { ...state,
    refunds: state.refunds.map(item => item.id === refund.id ? { ...item, status: 'processed' as const } : item),
    settlements: cancelled ? state.settlements.map(item => item.bookingId === refund.bookingId && item.status === 'on_hold'
      ? { ...item, status: 'forfeited' as const } : item) : state.settlements,
  };
}

export function resolveDemoDispute(state: AdminState, dispute: DisputeTicket, decision: 'refund' | 'release'): AdminState {
  if (dispute.status.startsWith('resolved')) return state;
  const booking = state.bookings.find(item => item.id === dispute.bookingId);
  const source = booking && ['UPI', 'Card', 'Net banking'].includes(booking.paymentMode)
    ? booking.paymentMode as 'UPI' | 'Card' | 'Net banking' : undefined;
  if (decision === 'refund' && !source) return state;
  return {
    ...state,
    disputes: state.disputes.map(item => item.id === dispute.id
      ? { ...item, step: 5 as const, status: decision === 'refund' ? 'resolved_refund' as const : 'resolved_release' as const }
      : item),
    bookings: state.bookings.map(item => item.id === dispute.bookingId
      ? { ...item, disputed: false, refundAmount: decision === 'refund' ? dispute.amountHeld : item.refundAmount }
      : item),
    settlements: state.settlements.map(item => item.bookingId === dispute.bookingId
      ? { ...item, status: decision === 'release' ? 'ready' as const : 'forfeited' as const }
      : item),
    refunds: decision === 'refund'
      ? state.refunds.some(item => item.bookingId === dispute.bookingId)
        ? state.refunds.map(item => item.bookingId === dispute.bookingId
          ? { ...item, amount: dispute.amountHeld, source: source!, reason: `Dispute ${dispute.id} resolved (demo)`, status: 'pending' as const }
          : item)
        : [{ id: `RFD-${dispute.id}`, bookingId: dispute.bookingId, patientName: dispute.patientName,
            amount: dispute.amountHeld, source: source!, reason: `Dispute ${dispute.id} resolved (demo)`,
            status: 'pending' as const, date: DEMO_TODAY }, ...state.refunds]
      : state.refunds.filter(item => !(item.bookingId === dispute.bookingId && item.status === 'pending')),
  };
}

export function processDemoDeletion(state: AdminState, request: DeletionRequest): AdminState {
  if (request.status !== 'pending') return state;
  const hidden = `Deleted user ${request.userId}`;
  const familyNames = new Set(state.familyMembers.filter(member => member.userId === request.userId).map(member => member.name));
  const isUser = (name: string) => name === request.userName || familyNames.has(name);
  return {
    ...state,
    users: state.users.map(user => user.id === request.userId
      ? { ...user, name: hidden, phone: '', status: 'deleted' as const, familyMembers: 0,
          recordsCount: 0, sampleRecordSummary: '' } : user),
    familyMembers: state.familyMembers.filter(member => member.userId !== request.userId),
    bookings: state.bookings.map(booking => isUser(booking.patientName) || booking.patientPhone === request.phone
      ? { ...booking, patientName: hidden, patientPhone: '', healthRecordText: undefined,
          hasHealthRecord: false, otpEvents: booking.otpEvents.map(otp => ({ ...otp, code: '' })) } : booking),
    conciergeRequests: state.conciergeRequests.map(item => isUser(item.patientName) || item.patientPhone === request.phone
      ? { ...item, patientName: hidden, patientPhone: '', summary: 'Deleted user request' } : item),
    liveTrips: state.liveTrips.map(item => isUser(item.patientName) ? { ...item, patientName: hidden } : item),
    escalations: state.escalations.map(item => ({ ...item,
      reporterName: isUser(item.reporterName) ? hidden : item.reporterName,
      subjectName: isUser(item.subjectName) ? hidden : item.subjectName })),
    refunds: state.refunds.map(item => isUser(item.patientName) ? { ...item, patientName: hidden } : item),
    disputes: state.disputes.map(item => isUser(item.patientName) ? { ...item, patientName: hidden } : item),
    reviews: state.reviews.map(item => isUser(item.patientName) ? { ...item, patientName: hidden, comment: 'Deleted user review' } : item),
    supportTickets: state.supportTickets.map(item => isUser(item.requester) ? { ...item, requester: hidden, subject: 'Deleted user support request', notes: [] } : item),
    deletionRequests: state.deletionRequests.map(item => item.id === request.id
      ? { ...item, userName: hidden, phone: '', status: 'processed' as const } : item),
  };
}

export function approveDemoAd(state: AdminState, ad: PartnerAd): AdminState {
  const partner = state.partners.find(item => item.id === ad.partnerId);
  const placement = state.adPlacements.find(item => item.id === ad.placementId);
  if (ad.status !== 'pending' && ad.status !== 'waitlisted' || !partner || !placement ||
    !partnerCanList(partner) || partner.category === 'ambulance' || !placement.active ||
    placement.weeklyPrice <= 0 || placement.district !== ad.district || partner.city !== ad.district ||
    ad.position <= placement.reservedPositions || ad.position > placement.positions ||
    Date.parse(`${ad.weekStart}T00:00:00Z`) < Date.parse(`${DEMO_TODAY}T00:00:00Z`) ||
    Date.parse(`${ad.weekStart}T00:00:00Z`) > Date.parse(`${DEMO_TODAY}T00:00:00Z`) + 56 * 86400000 ||
    new Date(`${ad.weekStart}T00:00:00Z`).getUTCDay() !== 1 ||
    state.partnerAds.some(item => item.id !== ad.id && item.status === 'approved' && item.partnerId === ad.partnerId && item.district === ad.district && item.weekStart === ad.weekStart)) return state;
  const occupants = state.partnerAds.filter(item => item.id !== ad.id && item.status === 'approved' &&
    item.placementId === ad.placementId && item.district === ad.district && item.weekStart === ad.weekStart && item.position === ad.position);
  const pharmacyCount = state.partnerAds.filter(item => item.status === 'approved' && item.district === ad.district &&
    item.weekStart === ad.weekStart && item.placementId === 'PLACE-HOME' &&
    state.partners.find(partnerItem => partnerItem.id === item.partnerId)?.category === 'pharmacy').length;
  const full = occupants.some(item => item.shareMode === 'whole') || ad.shareMode === 'whole' && occupants.length > 0 ||
    occupants.length >= placement.sharedLimit || ad.placementId === 'PLACE-HOME' && partner.category === 'pharmacy' && pharmacyCount >= 2;
  const status = full ? 'waitlisted' as const : 'approved' as const;
  return { ...state, partnerAds: state.partnerAds.map(item => item.id === ad.id
    ? { ...item, status, charge: status === 'approved' ? demoAdPrice(placement.id, ad.position, ad.shareMode, placement.weeklyPrice) : 0, reason: undefined } : item) };
}

export function demoAdPrice(placementId: string, position: number, mode: PartnerAd['shareMode'], districtBase: number): number {
  const multiplier = placementId === 'PLACE-STRIP' ? mode === 'whole' ? 1.2 : 0.5
    : position <= 3 ? mode === 'whole' ? 2.5 : 1 : mode === 'whole' ? 1.8 : 0.7;
  return Math.round(districtBase * multiplier);
}

export function demoAdVisible(state: AdminState, ad: PartnerAd): boolean {
  const partner = state.partners.find(item => item.id === ad.partnerId);
  const placement = state.adPlacements.find(item => item.id === ad.placementId);
  return ad.status === 'approved' && Boolean(partner && partnerCanList(partner) && placement?.active);
}

export function demoUnusedAdCredit(charge: number, unusedFullDays: number): number {
  if (!Number.isFinite(charge) || charge < 0 || !Number.isInteger(unusedFullDays)) return 0;
  return Math.round(charge * Math.min(7, Math.max(0, unusedFullDays)) / 7);
}

export function recordDemoCampaignUse(state: AdminState, campaign: Campaign, amount: number): AdminState {
  if (!campaign.active || !Number.isFinite(amount) || amount <= 0 || campaign.spent + amount > campaign.budget) return state;
  return { ...state, campaigns: state.campaigns.map(item => item.id === campaign.id
    ? { ...item, spent: item.spent + amount, active: item.spent + amount < item.budget } : item) };
}

export function registerDemoCampAttendee(state: AdminState, campId: string, attendeeName: string): AdminState {
  const camp = state.camps.find(item => item.id === campId);
  const name = attendeeName.trim();
  if (!camp || camp.status !== 'upcoming' || !name || state.campRegistrations.some(item =>
    item.campId === campId && item.attendeeName.toLowerCase() === name.toLowerCase() && item.status !== 'cancelled')) return state;
  const joined = camp.registeredCount < camp.capacity;
  return { ...state,
    campRegistrations: [{ id: crypto.randomUUID(), campId, attendeeName: name, status: joined ? 'joined' as const : 'waitlisted' as const }, ...state.campRegistrations],
    camps: joined ? state.camps.map(item => item.id === campId ? { ...item, registeredCount: item.registeredCount + 1 } : item) : state.camps,
  };
}

export function changeDemoCampAttendance(state: AdminState, registrationId: string, next: 'attended' | 'cancelled'): AdminState {
  const registration = state.campRegistrations.find(item => item.id === registrationId);
  if (!registration || registration.status !== 'joined') return state;
  const promote = next === 'cancelled' ? state.campRegistrations.find(item => item.campId === registration.campId && item.status === 'waitlisted') : undefined;
  return { ...state,
    campRegistrations: state.campRegistrations.map(item => item.id === registrationId ? { ...item, status: next } : item.id === promote?.id ? { ...item, status: 'joined' } : item),
    camps: state.camps.map(item => item.id === registration.campId
      ? { ...item, registeredCount: next === 'cancelled' && !promote ? item.registeredCount - 1 : item.registeredCount,
          attendedCount: next === 'attended' ? item.attendedCount + 1 : item.attendedCount } : item),
  };
}
