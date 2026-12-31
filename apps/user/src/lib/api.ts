export class UserApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly requestId?: string;

  constructor(status: number, message: string, code?: string, requestId?: string) {
    super(message);
    this.status = status;
    this.code = code;
    this.requestId = requestId;
  }
}

export function getUserApiBase(): string {
  return (process.env.EXPO_PUBLIC_API_URL ?? '').replace(/\/+$/, '');
}

export function isUserApiConfigured(): boolean {
  return getUserApiBase().length > 0;
}

export async function userApiFetch<T>(
  path: string,
  init?: RequestInit & { token?: string; timeoutMs?: number },
): Promise<T> {
  const base = getUserApiBase();
  if (!base) {
    throw new UserApiError(0, 'EXPO_PUBLIC_API_URL is not configured', 'NOT_CONFIGURED');
  }
  const { token, timeoutMs = 15_000, headers, ...rest } = init ?? {};
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const hasBody = rest.body !== undefined;
    const response = await fetch(`${base}${path}`, {
      ...rest,
      signal: controller.signal,
      headers: {
        ...(hasBody ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
    });
    if (!response.ok) {
      let message = `Request failed (${response.status})`;
      let code: string | undefined;
      let requestId = response.headers.get('x-request-id') ?? undefined;
      try {
        const body = (await response.json()) as { error?: string; code?: string; requestId?: string };
        if (body.error) message = body.error;
        code = body.code;
        requestId = body.requestId ?? requestId;
      } catch {
        // keep default message
      }
      throw new UserApiError(response.status, message, code, requestId);
    }
    if (response.status === 204 || response.headers.get('content-length') === '0') {
      return undefined as T;
    }
    return (await response.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

export function requestPatientOtp(phone: string) {
  return userApiFetch<{ challengeId: string; expiresAt: string }>('/api/v1/auth/challenges', {
    method: 'POST',
    body: JSON.stringify({ context: 'patient', phone }),
  });
}

export function verifyPatientOtp(challengeId: string, code: string) {
  return userApiFetch<{
    account: { id: string; context: string; phone: string | null; displayName: string; status: string };
    session: { id: string; token: string; expiresAt: string };
  }>('/api/v1/auth/sessions/otp', {
    method: 'POST',
    body: JSON.stringify({ challengeId, code, clientType: 'mobile' }),
  });
}

export function logoutPatientSession(token: string) {
  return userApiFetch<void>('/api/v1/auth/sessions/logout', { method: 'POST', token });
}

export function fetchCatalog(category?: 'doctor' | 'pharmacy' | 'laboratory' | 'ambulance') {
  const qs = category ? `?category=${category}` : '';
  return userApiFetch<{ items: Array<{ id: string; category: string; code: string; name: string; description: string }> }>(
    `/api/v1/catalog${qs}`,
  );
}

export type LiveOffering = {
  id: string;
  organizationId: string;
  orgDisplayName: string | null;
  branchId: string;
  branchName: string | null;
  branchAddress: string | null;
  enrollmentId: string;
  catalogItemId: string;
  catalogItemName: string | null;
  category: 'doctor' | 'pharmacy' | 'laboratory' | 'ambulance';
  title: string;
  priceMinor: number;
  currency: string;
  availableSlotsCount: number | null;
  inStock: boolean | null;
};

export function fetchOfferings(category: 'doctor' | 'pharmacy' | 'laboratory' | 'ambulance') {
  return userApiFetch<{ items: LiveOffering[] }>(`/api/v1/offerings?category=${category}`);
}

export function fetchPatients(token: string) {
  return userApiFetch<{
    items: Array<{
      id: string;
      kind: string;
      fullName: string;
      dob: string | null;
      gender: string;
      bloodGroup?: string | null;
    }>;
  }>('/api/v1/patients', { token });
}

export function fetchConsents(token: string) {
  return userApiFetch<{
    items: Array<{
      id: string;
      purpose: string;
      documentVersion: string;
      status: 'granted' | 'withdrawn';
      recordedAt: string;
    }>;
  }>('/api/v1/consents', { token });
}

export function createPatient(
  token: string,
  payload: { kind: 'self' | 'family' | 'other'; fullName: string; dob?: string; gender?: 'female' | 'male' | 'other' | 'prefer_not_to_say' },
) {
  return userApiFetch<{ patient: { id: string; kind: string; fullName: string } }>('/api/v1/patients', {
    method: 'POST',
    token,
    body: JSON.stringify(payload),
  });
}

export function createConsent(token: string, payload: { purpose: string; documentVersion: string; status: 'granted' | 'withdrawn' }) {
  return userApiFetch<{ id: string; purpose: string; status: string }>('/api/v1/consents', {
    method: 'POST',
    token,
    body: JSON.stringify(payload),
  });
}

export type BookingServiceMeta = {
  mode?: 'clinic' | 'home' | 'video' | 'audio' | 'chat';
  practitionerAccountId?: string;
  rxRequired?: boolean;
  rxRecordId?: string;
  collectionMode?: 'home' | 'centre';
  requestKind?: 'immediate' | 'scheduled';
  pickupCoordinates?: [number, number];
  dropCoordinates?: [number, number];
};

export function createBookingQuote(
  token: string,
  payload: {
    patientId: string;
    enrollmentId: string;
    capacityWindowId?: string;
    serviceMeta?: BookingServiceMeta;
    items: Array<{ offeringId: string; qty: number }>;
  },
) {
  return userApiFetch<{
    id: string;
    subtotalMinor: number;
    platformFeeMinor: number;
    deliveryFeeMinor: number;
    taxMinor: number;
    totalMinor: number;
    currency: string;
    expiresAt: string;
  }>('/api/v1/booking-quotes', { method: 'POST', token, body: JSON.stringify(payload) });
}

export function createBooking(token: string, quoteId: string, idempotencyKey?: string) {
  return userApiFetch<{
    id: string;
    displayRef: string;
    status: string;
    paymentStatus: string;
    serviceEntity?: { type: string; id: string; status: string } | null;
  }>('/api/v1/bookings', { method: 'POST', token, body: JSON.stringify({ quoteId, ...(idempotencyKey ? { idempotencyKey } : {}) }) });
}

export function openSosIncident(token: string, patientId: string, coordinates?: [number, number]) {
  return userApiFetch<{ id: string; status: string; recipientCount: number; externalDeliveryStatus: string }>(
    '/api/v1/sos',
    { method: 'POST', token, body: JSON.stringify({ patientId, ...(coordinates ? { coordinates } : {}) }) },
  );
}

export type LiveServiceEntity = {
  type: string;
  id: string;
  status: string;
  mode?: string;
  mediaStatus?: string;
  rxStatus?: string;
  collectionMode?: string;
  reportRecordId?: string | null;
  prescriptionRecordId?: string | null;
  requestKind?: string;
  items?: Array<{
    offeringId: string;
    qty: number;
    reserved: boolean;
    substitutedFromOfferingId: string | null;
    approvedByPatient: boolean;
  }>;
  fareEstimateMinor?: number;
  finalFareMinor?: number | null;
  fareStatus?: string;
};

export type LiveBookingSummary = {
  id: string;
  displayRef: string;
  category: string;
  status: string;
  paymentStatus: string;
  scheduledStartAt: string | null;
  amounts: {
    subtotalMinor?: number;
    platformFeeMinor?: number;
    deliveryFeeMinor?: number;
    taxMinor?: number;
    totalMinor: number;
    currency: string;
  };
  orgDisplayName?: string | null;
  branchName?: string | null;
  patientName?: string | null;
  serviceEntity?: LiveServiceEntity | null;
  activeJob?: {
    id: string;
    status: string;
    assignedWorkerId: string | null;
    currentStageId: string;
    codAmountMinor: number;
    codCollectedMinor: number;
  } | null;
};

export function fetchBookings(token: string) {
  return userApiFetch<{ items: LiveBookingSummary[] }>('/api/v1/bookings', { token });
}

export function fetchBookingInvoice(token: string, bookingId: string) {
  return userApiFetch<{
    invoiceRef: string;
    displayRef: string;
    category: string;
    paymentStatus: string;
    amounts: { totalMinor: number; currency: string };
    issuedAt: string;
  }>(`/api/v1/bookings/${bookingId}/invoice`, { token });
}

export function cancelBooking(token: string, bookingId: string, reason: string) {
  return userApiFetch<{ id: string; status: string }>(`/api/v1/bookings/${bookingId}/cancel`, {
    method: 'POST',
    token,
    body: JSON.stringify({ reason }),
  });
}

export function fetchRecords(token: string, patientId: string) {
  return userApiFetch<{
    items: Array<{
      id: string;
      recordType: string;
      title: string;
      version: number;
      reviewStatus: string;
      provenance: string;
      publishedAt: string | null;
    }>;
  }>(`/api/v1/records?patientId=${patientId}`, { token });
}

export function createRecord(
  token: string,
  payload: { patientId: string; recordType: 'prescription' | 'lab_report' | 'scan' | 'vaccination' | 'document'; title: string; clinicalNote?: string },
) {
  return userApiFetch<{ id: string; version: number; reviewStatus: string }>('/api/v1/records', {
    method: 'POST',
    token,
    body: JSON.stringify(payload),
  });
}

export function fetchRecordGrants(token: string) {
  return userApiFetch<{
    items: Array<{ id: string; patientId: string; recipientAccountId: string; purpose: string; status: string; expiresAt: string }>;
  }>('/api/v1/record-grants', { token });
}

export function revokeRecordGrant(token: string, grantId: string) {
  return userApiFetch<{ id: string; status: string }>(`/api/v1/record-grants/${grantId}/revoke`, {
    method: 'POST',
    token,
  });
}

export function fetchBookingDetail(token: string, bookingId: string) {
  return userApiFetch<
    LiveBookingSummary & {
      patientId: string;
      organizationId: string;
      branchId: string;
      enrollmentId: string;
      branchAddress: string | null;
      items: Array<{ offeringId: string; titleSnapshot: string; unitPriceMinor: number; qty: number; lineTotalMinor: number }>;
      amounts: { subtotalMinor: number; platformFeeMinor: number; deliveryFeeMinor: number; taxMinor: number; totalMinor: number; currency: string };
      latestPayment: { id: string; method: string; status: string; provider: string } | null;
    }
  >(`/api/v1/bookings/${bookingId}`, { token });
}

export function fetchAddresses(token: string, patientId: string) {
  return userApiFetch<{
    items: Array<{ id: string; label: string; line1: string; line2: string; city: string; state: string; postalCode: string; isDefault: boolean }>;
  }>(`/api/v1/patients/${patientId}/addresses`, { token });
}

export function fetchFamilyInvitations(token: string) {
  return userApiFetch<{
    items: Array<{ id: string; patientId: string; relationship: string; status: string; scopes: Record<string, boolean> }>;
  }>('/api/v1/family-invitations', { token });
}

export function fetchCamps() {
  return userApiFetch<{
    items: Array<{ id: string; title: string; city: string; startsAt: string; capacity: number; registeredCount: number }>;
  }>('/api/v1/camps');
}

export function registerForCamp(token: string, campId: string, patientId: string) {
  return userApiFetch<{ id: string; status: 'registered' | 'waitlisted' }>(`/api/v1/camps/${campId}/register`, {
    method: 'POST',
    token,
    body: JSON.stringify({ patientId }),
  });
}

export function fetchPublishedContent(slug: string, locale = 'en') {
  return userApiFetch<{ slug: string; locale: string; version: number; title: string; body: string; publishedAt: string | null }>(
    `/api/v1/content/${slug}?locale=${locale}`,
  );
}

export function fetchRefillReminders(token: string) {
  return userApiFetch<{
    items: Array<{ id: string; patientId: string; medicineName: string; dosageNote: string; daysLeft: number; enabled: boolean }>;
  }>('/api/v1/pharmacy/refill-reminders', { token });
}

export function toggleRefillReminder(token: string, reminderId: string, enabled: boolean) {
  return userApiFetch<{ id: string; enabled: boolean; daysLeft: number }>(
    `/api/v1/pharmacy/refill-reminders/${reminderId}`,
    { method: 'PATCH', token, body: JSON.stringify({ enabled }) },
  );
}

export function updateAddress(
  token: string,
  patientId: string,
  addressId: string,
  payload: { label?: string; line1?: string; line2?: string; city?: string; state?: string; postalCode?: string; isDefault?: boolean },
) {
  return userApiFetch<{ id: string; isDefault: boolean }>(
    `/api/v1/patients/${patientId}/addresses/${addressId}`,
    { method: 'PATCH', token, body: JSON.stringify(payload) },
  );
}

export function deleteAddress(token: string, patientId: string, addressId: string) {
  return userApiFetch<void>(`/api/v1/patients/${patientId}/addresses/${addressId}`, {
    method: 'DELETE',
    token,
  });
}

export function fetchRescheduleQuote(token: string, bookingId: string, newCapacityWindowId: string) {
  return userApiFetch<{
    bookingId: string;
    newCapacityWindowId: string;
    startAt: string;
    endAt: string;
    available: boolean;
    availableUnits: number;
    feeMinor: number;
    policyConfigured: boolean;
  }>(`/api/v1/bookings/${bookingId}/reschedule-quote`, {
    method: 'POST',
    token,
    body: JSON.stringify({ newCapacityWindowId }),
  });
}

export function cancelCampRegistration(token: string, campId: string, regId: string) {
  return userApiFetch<{ status: string; promotedId: string | null }>(
    `/api/v1/camps/${campId}/registrations/${regId}/cancel`,
    { method: 'POST', token },
  );
}

export function submitDoctorReview(token: string, appointmentId: string, rating: number, comment = '') {
  return userApiFetch<{ id: string; rating: number }>(
    `/api/v1/appointments/${appointmentId}/reviews`,
    { method: 'POST', token, body: JSON.stringify({ rating, comment }) },
  );
}

export function fetchCapacityWindows(enrollmentId: string) {
  return userApiFetch<{
    items: Array<{ id: string; resourceKey: string; startAt: string; endAt: string; availableUnits: number }>;
  }>(`/api/v1/capacity-windows?enrollmentId=${enrollmentId}`);
}

export function createPaymentIntent(
  token: string,
  bookingId: string,
  method: 'online' | 'cod',
  idempotencyKey: string,
) {
  return userApiFetch<{ id: string; status: string; amountMinor: number; currency: string; provider: string }>(
    '/api/v1/payments/intents',
    { method: 'POST', token, body: JSON.stringify({ bookingId, method, idempotencyKey }) },
  );
}

export function fetchCancelQuote(token: string, bookingId: string) {
  return userApiFetch<{
    policyVersion: number;
    beforeCutoff: boolean;
    refundPercent: number;
    refundMinor: number;
    penaltyMinor: number;
  }>(`/api/v1/bookings/${bookingId}/cancel-quote`, { method: 'POST', token });
}

export function rescheduleBooking(token: string, bookingId: string, newCapacityWindowId: string) {
  return userApiFetch<{ id: string; capacityWindowId: string | null; scheduledStartAt: string | null; version: number }>(
    `/api/v1/bookings/${bookingId}/reschedule`,
    { method: 'POST', token, body: JSON.stringify({ newCapacityWindowId }) },
  );
}

export function fetchBookingHandshakes(token: string, bookingId: string) {
  return userApiFetch<{
    items: Array<{
      challengeId: string;
      jobId: string;
      stageId: string;
      holderAccountId: string;
      verifierContext: 'partner' | 'rider';
      status: string;
      expiresAt: string;
    }>;
  }>(`/api/v1/bookings/${bookingId}/handshakes`, { token });
}

export function createPharmacyQuoteRequest(
  token: string,
  payload: { patientId: string; organizationIds: string[]; note?: string },
) {
  return userApiFetch<{ requestGroupId: string; notifiedCount: number }>(
    '/api/v1/pharmacy/quote-requests',
    { method: 'POST', token, body: JSON.stringify(payload) },
  );
}

export function fetchPharmacyQuotes(token: string, patientId: string, requestGroupId?: string) {
  const qs = requestGroupId ? `&requestGroupId=${encodeURIComponent(requestGroupId)}` : '';
  return userApiFetch<{
    items: Array<{ id: string; requestGroupId: string; organizationId: string; totalMinor: number; currency: string; status: string; validUntil: string }>;
  }>(`/api/v1/pharmacy/quotes?patientId=${patientId}${qs}`, { token });
}

export function acceptPharmacyQuote(token: string, quoteId: string) {
  return userApiFetch<{ id: string; status: string; bookingId: string; displayRef: string; pharmacyOrderId: string | null }>(
    `/api/v1/pharmacy/quotes/${quoteId}/accept`,
    { method: 'POST', token },
  );
}

export function respondToSubstitution(
  token: string,
  orderId: string,
  replacementOfferingId: string,
  approved: boolean,
) {
  return userApiFetch<{ id: string; approved: boolean; version: number }>(
    `/api/v1/pharmacy/orders/${orderId}/substitute/respond`,
    { method: 'POST', token, body: JSON.stringify({ replacementOfferingId, approved }) },
  );
}
