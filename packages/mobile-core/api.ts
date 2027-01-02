export type ApiErrorInfo = {
  status: number;
  message: string;
  code?: string;
  requestId?: string;
  details?: unknown;
};

export class MobileApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly requestId?: string;
  readonly details?: unknown;

  constructor(info: ApiErrorInfo) {
    super(info.message);
    this.status = info.status;
    this.code = info.code;
    this.requestId = info.requestId;
    this.details = info.details;
  }
}

export function getMobileApiBase(): string {
  return (process.env.EXPO_PUBLIC_API_URL ?? '').replace(/\/+$/, '');
}

export function isMobileApiConfigured(): boolean {
  return getMobileApiBase().length > 0;
}

export async function mobileApiFetch<T>(
  path: string,
  init?: RequestInit & { token?: string; timeoutMs?: number },
): Promise<T> {
  const base = getMobileApiBase();
  if (!base) {
    throw new MobileApiError({ status: 0, message: 'EXPO_PUBLIC_API_URL is not configured', code: 'NOT_CONFIGURED' });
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
      let details: unknown;
      let requestId = response.headers.get('x-request-id') ?? undefined;
      try {
        const body = (await response.json()) as { error?: string; code?: string; requestId?: string; details?: unknown };
        if (body.error) message = body.error;
        code = body.code;
        details = body.details;
        requestId = body.requestId ?? requestId;
      } catch {
        // keep default message
      }
      throw new MobileApiError({ status: response.status, message, code, requestId, details });
    }

    if (response.status === 204 || response.headers.get('content-length') === '0') {
      return undefined as T;
    }
    return (await response.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

export type OtpChallengeResponse = { challengeId: string; expiresAt: string };
export type OtpSessionResponse = {
  account: { id: string; context: string; phone: string | null; displayName: string; status: string; permissions: string[] };
  session: { id: string; token: string; expiresAt: string };
};

export function requestOtpChallenge(
  context: 'patient' | 'partner',
  phone: string,
  intent?: 'signin' | 'register',
): Promise<OtpChallengeResponse> {
  return mobileApiFetch<OtpChallengeResponse>('/api/v1/auth/challenges', {
    method: 'POST',
    body: JSON.stringify({ context, phone, ...(intent ? { intent } : {}) }),
  });
}

export function verifyOtpSession(challengeId: string, code: string): Promise<OtpSessionResponse> {
  return mobileApiFetch<OtpSessionResponse>('/api/v1/auth/sessions/otp', {
    method: 'POST',
    body: JSON.stringify({ challengeId, code, clientType: 'mobile' }),
  });
}

export function registerFcmTokenApi(token: string, fcmToken: string, platform: 'android' | 'ios' | 'web'): Promise<{ saved: boolean }> {
  return mobileApiFetch<{ saved: boolean }>('/api/v1/auth/fcm-token', {
    method: 'POST',
    token,
    body: JSON.stringify({ token: fcmToken, platform }),
  });
}

export function deleteFcmTokenApi(token: string, fcmToken?: string): Promise<void> {
  return mobileApiFetch<void>('/api/v1/auth/fcm-token', {
    method: 'DELETE',
    token,
    ...(fcmToken ? { body: JSON.stringify({ token: fcmToken }) } : {}),
  });
}

export function reportRiderLocationApi(
  token: string,
  payload: {
    lat: number;
    lng: number;
    heading?: number;
    speedMps?: number;
    bookingId?: string;
    tripId?: string;
    jobId?: string;
    destLat?: number;
    destLng?: number;
  },
) {
  return mobileApiFetch<{ ok: boolean; trackingKey: string | null; etaSeconds: number | null; distanceMeters: number | null }>(
    '/api/v1/rider/location',
    { method: 'POST', token, body: JSON.stringify(payload) },
  );
}

export function logoutMobileSession(token: string, fcmToken?: string): Promise<void> {
  return mobileApiFetch<void>('/api/v1/auth/sessions/logout', {
    method: 'POST',
    token,
    ...(fcmToken ? { body: JSON.stringify({ fcmToken }) } : {}),
  });
}

export function fetchMobileMe(token: string) {
  return mobileApiFetch<{
    account: OtpSessionResponse['account'];
    memberships: Array<{ id: string; organizationId: string; branchIds: string[]; role: string }>;
  }>('/api/v1/me', { token });
}

export function acceptJobApi(token: string, jobId: string) {
  return mobileApiFetch<{ id: string; status: string; assignmentVersion: number }>(
    `/api/v1/rider/jobs/${jobId}/accept`,
    { method: 'POST', token },
  );
}

export function verifyHandshakeApi(token: string, challengeId: string, code: string) {
  return mobileApiFetch<{ verified: boolean; stageId: string }>(
    `/api/v1/handshakes/${challengeId}/verify`,
    { method: 'POST', token, body: JSON.stringify({ code }) },
  );
}

export function transitionPharmacyOrderApi(token: string, orderId: string, nextStatus: string) {
  return mobileApiFetch<{ id: string; fulfillmentStatus: string; completedBooking: boolean }>(
    `/api/v1/pharmacy/orders/${orderId}/transition`,
    { method: 'POST', token, body: JSON.stringify({ nextStatus }) },
  );
}

export function transitionLabOrderApi(token: string, labOrderId: string, nextStatus: string, reportRecordId?: string) {
  return mobileApiFetch<{ id: string; status: string; completedBooking: boolean }>(
    `/api/v1/lab/orders/${labOrderId}/transition`,
    { method: 'POST', token, body: JSON.stringify({ nextStatus, ...(reportRecordId ? { reportRecordId } : {}) }) },
  );
}

export function acceptTripApi(token: string, tripId: string, organizationId: string, vehicleId: string) {
  return mobileApiFetch<{ id: string; status: string; version: number }>(
    `/api/v1/rider/trips/${tripId}/accept`,
    { method: 'POST', token, body: JSON.stringify({ organizationId, vehicleId }) },
  );
}

export function transitionTripApi(token: string, tripId: string, nextStatus: string, finalFareMinor?: number) {
  return mobileApiFetch<{ id: string; status: string; completedBooking: boolean }>(
    `/api/v1/trips/${tripId}/transition`,
    { method: 'POST', token, body: JSON.stringify({ nextStatus, ...(finalFareMinor !== undefined ? { finalFareMinor } : {}) }) },
  );
}

export function changePasswordApi(token: string, currentPassword: string, newPassword: string) {
  return mobileApiFetch<void>('/api/v1/auth/password/change', {
    method: 'POST',
    token,
    body: JSON.stringify({ currentPassword, newPassword }),
  });
}

export function createProviderOrgApi(token: string, legalName: string, displayName: string, ownerName?: string) {
  const trimmedOwner = ownerName?.trim();
  return mobileApiFetch<{ id: string; legalName: string; displayName: string; status: string }>(
    '/api/v1/providers/orgs',
    {
      method: 'POST',
      token,
      body: JSON.stringify({ legalName, displayName, ...(trimmedOwner ? { ownerName: trimmedOwner } : {}) }),
    },
  );
}

export function fetchPartnerOrgsApi(token: string) {
  return mobileApiFetch<{
    items: Array<{
      id: string;
      legalName: string;
      displayName: string;
      status: string;
      version: number;
      ownerName?: string | null;
      ownerPhone?: string | null;
    }>;
  }>('/api/v1/providers/orgs', { token });
}

export function provisionRiderApi(
  token: string,
  orgId: string,
  payload: { username?: string; email?: string; phone?: string; displayName: string; password: string; branchIds?: string[] },
) {
  return mobileApiFetch<{ account: OtpSessionResponse['account'] }>(
    `/api/v1/providers/orgs/${orgId}/riders`,
    { method: 'POST', token, body: JSON.stringify(payload) },
  );
}

export function updatePartnerRiderApi(
  token: string,
  orgId: string,
  riderAccountId: string,
  payload: { username?: string; password?: string; active?: boolean },
) {
  return mobileApiFetch<{ account: OtpSessionResponse['account'] & { username?: string | null } }>(
    `/api/v1/providers/orgs/${orgId}/riders/${riderAccountId}`,
    { method: 'PATCH', token, body: JSON.stringify(payload) },
  );
}

export function fetchRiderJobsApi(token: string) {
  return mobileApiFetch<{
    items: Array<{
      id: string;
      bookingId: string;
      organizationId: string;
      jobType: string;
      status: string;
      assignmentVersion: number;
      currentStageId: string;
      codAmountMinor: number;
      codCollectedMinor: number;
      offerExpiresAt: string | null;
    }>;
  }>('/api/v1/rider/jobs', { token });
}

export function declineJobApi(token: string, jobId: string) {
  return mobileApiFetch<{ id: string; status: string }>(`/api/v1/rider/jobs/${jobId}/decline`, {
    method: 'POST',
    token,
  });
}

export function collectCodApi(token: string, jobId: string) {
  return mobileApiFetch<{ jobId: string; codCollectedMinor: number }>(`/api/v1/rider/cod/${jobId}/collect`, {
    method: 'POST',
    token,
  });
}

export function fetchNotificationsApi(token: string) {
  return mobileApiFetch<{
    items: Array<{ id: string; title: string; body: string; type: string; readAt: string | null; createdAt: string }>;
  }>('/api/v1/notifications', { token });
}

export function markNotificationReadApi(token: string, id: string) {
  return mobileApiFetch<{ id: string; readAt: string | null }>(`/api/v1/notifications/${id}/read`, {
    method: 'POST',
    token,
  });
}

export function fetchOrgRidersApi(token: string, orgId: string) {
  return mobileApiFetch<{
    items: Array<{ id: string; displayName: string; username: string | null; phone: string | null; status: string; branchIds: string[] }>;
  }>(`/api/v1/providers/orgs/${orgId}/riders`, { token });
}

export function upsertCapacityWindowsApi(
  token: string,
  orgId: string,
  payload: { branchId: string; enrollmentId: string; resourceKey: string; windows: Array<{ startAt: string; endAt: string; maxUnits: number }> },
) {
  return mobileApiFetch<{ ids: string[]; count: number }>(
    `/api/v1/providers/orgs/${orgId}/capacity-windows`,
    { method: 'POST', token, body: JSON.stringify(payload) },
  );
}

export function updateBranchApi(
  token: string,
  orgId: string,
  branchId: string,
  payload: { online?: boolean; addressLine?: string; serviceAreas?: string[] },
) {
  return mobileApiFetch<{ id: string; online: boolean }>(
    `/api/v1/providers/orgs/${orgId}/branches/${branchId}`,
    { method: 'PATCH', token, body: JSON.stringify(payload) },
  );
}

export function updateVehicleApi(
  token: string,
  orgId: string,
  vehicleId: string,
  payload: { active?: boolean; assignedDriverAccountId?: string | null },
) {
  return mobileApiFetch<{ id: string; active: boolean }>(
    `/api/v1/providers/orgs/${orgId}/vehicles/${vehicleId}`,
    { method: 'PATCH', token, body: JSON.stringify(payload) },
  );
}

export function recordJobEvidenceApi(
  token: string,
  jobId: string,
  payload: { stageId: string; kind: 'checklist' | 'barcode' | 'photo' | 'vitals' | 'cash'; value: unknown; unit?: string },
) {
  return mobileApiFetch<{ id: string; evidenceCount: number }>(
    `/api/v1/jobs/${jobId}/evidence`,
    { method: 'POST', token, body: JSON.stringify(payload) },
  );
}

// ---------- Enriched booking, fulfillment & dispatch APIs (Phases 2, 4, 5) ----------

export type MobileBookingSummary = {
  id: string;
  displayRef: string;
  category: 'doctor' | 'pharmacy' | 'laboratory' | 'ambulance';
  status: 'confirmed' | 'in_progress' | 'completed' | 'cancelled';
  paymentStatus: string;
  scheduledStartAt: string | null;
  amounts: {
    subtotalMinor: number;
    platformFeeMinor: number;
    deliveryFeeMinor: number;
    taxMinor: number;
    totalMinor: number;
    currency: string;
  };
  orgDisplayName: string | null;
  branchName: string | null;
  patientName: string | null;
  serviceEntity: {
    type: string;
    id: string;
    status: string;
    mode?: string;
    mediaStatus?: string;
    rxStatus?: string;
    collectionMode?: string;
    reportRecordId?: string | null;
    requestKind?: string;
    prescriptionRecordId?: string | null;
    items?: Array<{ offeringId: string; qty: number; reserved: boolean; substitutedFromOfferingId: string | null; approvedByPatient: boolean }>;
    vehicleId?: string | null;
    driverAccountId?: string | null;
    fareEstimateMinor?: number;
    finalFareMinor?: number | null;
    fareStatus?: string;
  } | null;
  activeJob: {
    id: string;
    jobType?: string;
    status: string;
    assignedWorkerId: string | null;
    assignmentVersion?: number;
    currentStageId: string;
    codAmountMinor: number;
    codCollectedMinor: number;
  } | null;
  version: number;
};

export function fetchOrgBookingsApi(
  token: string,
  params?: { status?: string; category?: string; branchId?: string },
) {
  const qs = new URLSearchParams();
  if (params?.status) qs.set('status', params.status);
  if (params?.category) qs.set('category', params.category);
  if (params?.branchId) qs.set('branchId', params.branchId);
  const q = qs.toString();
  return mobileApiFetch<{ items: MobileBookingSummary[] }>(`/api/v1/bookings${q ? `?${q}` : ''}`, { token });
}

export function fetchBookingDetailApi(token: string, bookingId: string) {
  return mobileApiFetch<
    MobileBookingSummary & {
      patientId: string;
      organizationId: string;
      branchId: string;
      branchAddress: string | null;
      items: Array<{ offeringId: string; titleSnapshot: string; unitPriceMinor: number; qty: number; lineTotalMinor: number }>;
      latestPayment: { id: string; method: string; status: string; provider: string } | null;
    }
  >(`/api/v1/bookings/${bookingId}`, { token });
}

export function transitionAppointmentApi(
  token: string,
  appointmentId: string,
  nextStatus: 'checked_in' | 'in_consultation' | 'completed' | 'no_show' | 'cancelled',
  prescriptionRecordId?: string,
) {
  return mobileApiFetch<{ id: string; status: string; version: number }>(
    `/api/v1/appointments/${appointmentId}/transition`,
    { method: 'POST', token, body: JSON.stringify({ nextStatus, ...(prescriptionRecordId ? { prescriptionRecordId } : {}) }) },
  );
}

export function reviewPharmacyRxApi(
  token: string,
  orderId: string,
  decision: 'approved' | 'rejected' | 'clarification_requested',
) {
  return mobileApiFetch<{ id: string; rxStatus: string }>(
    `/api/v1/pharmacy/orders/${orderId}/rx-review`,
    { method: 'POST', token, body: JSON.stringify({ decision }) },
  );
}

export function proposeSubstitutionApi(
  token: string,
  orderId: string,
  payload: { originalOfferingId: string; replacementOfferingId: string; qty: number },
) {
  return mobileApiFetch<{ id: string; version: number; approvedByPatient: boolean }>(
    `/api/v1/pharmacy/orders/${orderId}/substitute`,
    { method: 'POST', token, body: JSON.stringify(payload) },
  );
}

export function createPharmacyQuoteApi(
  token: string,
  payload: {
    requestGroupId: string;
    organizationId: string;
    branchId: string;
    patientId: string;
    totalMinor: number;
    items: Array<{ offeringId: string; qty: number; unitPriceMinor: number }>;
    validMinutes?: number;
  },
) {
  return mobileApiFetch<{ id: string; requestGroupId: string; totalMinor: number; status: string; validUntil: string }>(
    '/api/v1/pharmacy/quotes',
    { method: 'POST', token, body: JSON.stringify(payload) },
  );
}

export function fetchPharmacyQuoteRequestsApi(token: string) {
  return mobileApiFetch<{
    items: Array<{ id: string; requestGroupId: string | null; title: string; body: string; readAt: string | null; createdAt: string }>;
  }>('/api/v1/pharmacy/quote-requests', { token });
}

export function addLabSpecimenApi(token: string, labOrderId: string, barcode: string) {
  return mobileApiFetch<{ id: string; barcode: string; custodyStatus: string }>(
    `/api/v1/lab/orders/${labOrderId}/specimens`,
    { method: 'POST', token, body: JSON.stringify({ barcode }) },
  );
}

export function createLabRecollectionApi(token: string, labOrderId: string) {
  return mobileApiFetch<{ id: string; parentOrderId: string; status: string }>(
    `/api/v1/lab/orders/${labOrderId}/recollection`,
    { method: 'POST', token },
  );
}

export function createJobApi(
  token: string,
  orgId: string,
  payload: {
    bookingId: string;
    branchId: string;
    jobType: 'pharmacy_delivery' | 'lab_collection' | 'doctor_visit' | 'ambulance_trip';
    assignedWorkerId?: string;
    vehicleId?: string;
    codAmountMinor?: number;
    offerMinutes?: number;
  },
) {
  return mobileApiFetch<{ id: string; status: string; assignmentVersion: number; offerExpiresAt: string }>(
    `/api/v1/providers/orgs/${orgId}/jobs`,
    { method: 'POST', token, body: JSON.stringify(payload) },
  );
}

export function reassignJobApi(token: string, orgId: string, jobId: string, nextWorkerId: string) {
  return mobileApiFetch<{ id: string; assignedWorkerId: string | null; assignmentVersion: number }>(
    `/api/v1/providers/orgs/${orgId}/jobs/${jobId}/reassign`,
    { method: 'POST', token, body: JSON.stringify({ nextWorkerId }) },
  );
}

export function issueHandshakeApi(
  token: string,
  jobId: string,
  payload: { stageId: string; holderAccountId: string; verifierContext: 'partner' | 'rider' },
) {
  return mobileApiFetch<{
    challengeId: string;
    stageId: string;
    assignmentVersion: number;
    expiresAt: string;
    code?: string;
  }>(`/api/v1/jobs/${jobId}/handshakes`, {
    method: 'POST',
    token,
    body: JSON.stringify(payload),
  });
}

export function fetchBookingHandshakesApi(token: string, bookingId: string) {
  return mobileApiFetch<{
    items: Array<{
      challengeId: string;
      jobId: string;
      stageId: string;
      assignmentVersion: number;
      holderAccountId: string;
      verifierContext: 'partner' | 'rider';
      status: string;
      expiresAt: string;
    }>;
  }>(`/api/v1/bookings/${bookingId}/handshakes`, { token });
}

export function confirmCodReceiptApi(token: string, orgId: string, jobId: string) {
  return mobileApiFetch<{ confirmed: boolean; journalEntryId: string | null }>(
    `/api/v1/providers/orgs/${orgId}/cod/${jobId}/confirm-receipt`,
    { method: 'POST', token },
  );
}

export function fetchOrgStatementsApi(token: string, orgId: string) {
  return mobileApiFetch<{ organizationId: string; currency: string; totalsByStatusMinor: Record<string, number> }>(
    `/api/v1/providers/orgs/${orgId}/statements`,
    { token },
  );
}

export function createHealthRecordApi(
  token: string,
  payload: {
    patientId: string;
    recordType: 'prescription' | 'lab_report' | 'scan' | 'vaccination' | 'document';
    title: string;
    clinicalNote?: string;
  },
) {
  return mobileApiFetch<{ id: string; version: number; reviewStatus: string }>('/api/v1/records', {
    method: 'POST',
    token,
    body: JSON.stringify(payload),
  });
}

export function publishHealthRecordApi(token: string, recordId: string) {
  return mobileApiFetch<{ id: string; reviewStatus: string; publishedAt: string | null }>(
    `/api/v1/records/${recordId}/publish`,
    { method: 'POST', token },
  );
}

export function fetchRiderTripsAvailableApi(token: string) {
  return mobileApiFetch<{
    items: Array<{
      id: string;
      bookingId: string;
      requestKind: string;
      status: string;
      pickupCoordinates: [number, number];
      dropCoordinates: [number, number];
      fareEstimateMinor: number;
      createdAt: string;
    }>;
  }>('/api/v1/rider/trips/available', { token });
}

export function fetchRiderTripsApi(token: string) {
  return mobileApiFetch<{
    items: Array<{
      id: string;
      bookingId: string;
      requestKind: string;
      status: string;
      fareEstimateMinor: number;
      finalFareMinor: number | null;
    }>;
  }>('/api/v1/trips', { token });
}

export function fetchJobDetailApi(token: string, jobId: string) {
  return mobileApiFetch<{
    id: string;
    bookingId: string;
    organizationId: string;
    branchId: string;
    jobType: string;
    status: string;
    assignedWorkerId: string | null;
    assignmentVersion: number;
    currentStageId: string;
    stageEvidence: Array<{ stageId: string; kind: string; value: unknown; recordedAt: string }>;
    codAmountMinor: number;
    codCollectedMinor: number;
  }>(`/api/v1/jobs/${jobId}`, { token });
}

export function fetchOrgBranchesApi(token: string, orgId: string) {
  return mobileApiFetch<{
    items: Array<{
      id: string;
      name: string;
      city: string;
      addressLine?: string;
      postalCode?: string;
      online: boolean;
      suspended: boolean;
    }>;
  }>(`/api/v1/providers/orgs/${orgId}/branches`, { token });
}

export function fetchOrgEnrollmentsApi(token: string, orgId: string) {
  return mobileApiFetch<{
    items: Array<{ id: string; branchId: string; category: string; verificationStatus: string; online: boolean; suspended: boolean; licenceExpiryDate: string | null }>;
  }>(`/api/v1/providers/orgs/${orgId}/enrollments`, { token });
}

export function createOrgBranchApi(
  token: string,
  orgId: string,
  payload: { name: string; city: string; state: string; postalCode: string; addressLine: string; serviceAreas?: string[] },
) {
  return mobileApiFetch<{ id: string; name: string; online: boolean }>(
    `/api/v1/providers/orgs/${orgId}/branches`,
    { method: 'POST', token, body: JSON.stringify(payload) },
  );
}

export function createEnrollmentApi(
  token: string,
  orgId: string,
  payload: { branchId: string; category: string; licenceExpiryDate?: string },
) {
  return mobileApiFetch<{ id: string; category: string; verificationStatus: string; requiredDocuments?: string[] }>(
    `/api/v1/providers/orgs/${orgId}/branches/${payload.branchId}/enrollments`,
    { method: 'POST', token, body: JSON.stringify({ category: payload.category }) },
  );
}

export function deleteEnrollmentApi(token: string, orgId: string, enrollmentId: string) {
  return mobileApiFetch<{ deleted: boolean; id: string }>(
    `/api/v1/providers/orgs/${orgId}/enrollments/${enrollmentId}`,
    { method: 'DELETE', token },
  );
}

export function updateEnrollmentApi(
  token: string,
  orgId: string,
  enrollmentId: string,
  payload: { online?: boolean; licenceExpiryDate?: string },
) {
  return mobileApiFetch<{ id: string; online: boolean }>(
    `/api/v1/providers/orgs/${orgId}/enrollments/${enrollmentId}`,
    { method: 'PATCH', token, body: JSON.stringify(payload) },
  );
}

export function createOfferingApi(
  token: string,
  orgId: string,
  branchId: string,
  payload: { enrollmentId: string; catalogItemId: string; title: string; priceMinor: number; available?: boolean },
) {
  return mobileApiFetch<{ id: string; title: string; priceMinor: number }>(
    `/api/v1/providers/orgs/${orgId}/branches/${branchId}/offerings`,
    { method: 'POST', token, body: JSON.stringify(payload) },
  );
}

export function upsertPharmacyStockApi(
  token: string,
  orgId: string,
  offeringId: string,
  payload: { branchId: string; batchCode: string; expiryDate: string; quantityOnHand: number },
) {
  return mobileApiFetch<{ offeringId: string; quantityOnHand: number; quantityReserved: number }>(
    `/api/v1/providers/orgs/${orgId}/pharmacy/stock/${offeringId}`,
    { method: 'PUT', token, body: JSON.stringify(payload) },
  );
}

export function fetchCatalogApi(category?: 'doctor' | 'pharmacy' | 'laboratory' | 'ambulance') {
  const qs = category ? `?category=${category}` : '';
  return mobileApiFetch<{ items: Array<{ id: string; category: string; code: string; name: string; description: string }> }>(
    `/api/v1/catalog${qs}`,
  );
}

export function fetchOrgVehiclesApi(token: string, orgId: string) {
  return mobileApiFetch<{
    items: Array<{ id: string; registrationNumber: string; vehicleType: string; verificationStatus: string; active: boolean; suspended: boolean }>;
  }>(`/api/v1/providers/orgs/${orgId}/vehicles`, { token });
}

export function createOrgVehicleApi(
  token: string,
  orgId: string,
  payload: {
    branchId: string;
    registrationNumber: string;
    vehicleType: 'bls' | 'als' | 'icu' | 'two_wheeler' | 'van';
    capabilities?: string[];
    fitnessExpiryDate?: string;
    insuranceExpiryDate?: string;
  },
) {
  const { branchId, ...body } = payload;
  return mobileApiFetch<{ id: string; registrationNumber: string; verificationStatus: string }>(
    `/api/v1/providers/orgs/${orgId}/branches/${branchId}/vehicles`,
    { method: 'POST', token, body: JSON.stringify(body) },
  );
}

export function createAttachmentIntentApi(
  token: string,
  payload: { purpose: 'prescription' | 'lab_report' | 'scan' | 'kyc' | 'evidence' | 'other'; fileName: string; mimeType: string; sizeBytes: number },
) {
  return mobileApiFetch<{ id: string; status: string; uploadUrl: string }>(
    '/api/v1/attachments/intents',
    { method: 'POST', token, body: JSON.stringify(payload) },
  );
}

export function uploadAttachmentContentApi(token: string, attachmentId: string, base64Data: string) {
  return mobileApiFetch<{ id: string; status: string; sizeBytes: number; downloadUrl: string }>(
    `/api/v1/attachments/${attachmentId}/upload`,
    { method: 'POST', token, body: JSON.stringify({ base64Data }) },
  );
}

export function submitProviderDocumentApi(
  token: string,
  orgId: string,
  payload: {
    subjectType: 'organization' | 'branch' | 'enrollment' | 'vehicle';
    subjectId: string;
    documentType: string;
    attachmentId?: string;
    documentNumber?: string;
    expiryDate?: string;
  },
) {
  return mobileApiFetch<{ id: string; version: number; reviewStatus: string }>(
    `/api/v1/providers/orgs/${orgId}/documents`,
    { method: 'POST', token, body: JSON.stringify(payload) },
  );
}

export function fetchOrgDocumentsApi(token: string, orgId: string) {
  return mobileApiFetch<{
    items: Array<{
      id: string;
      subjectType: string;
      subjectId: string;
      documentType: string;
      attachmentId: string | null;
      expiryDate: string | null;
      reviewStatus: string;
      reviewNotes: string;
      version: number;
      submittedAt: string;
    }>;
  }>(`/api/v1/providers/orgs/${orgId}/documents`, { token });
}

export type DynamicServiceDocDef = {
  key: string;
  label: string;
  required: boolean;
  requiresExpiry: boolean;
  requiresNumber: boolean;
  description: string;
  categories?: string[];
  aliases?: string[];
};

export function fetchServiceDocumentRulesApi(categories?: string[]) {
  const qs = categories?.length ? `?categories=${encodeURIComponent(categories.join(','))}` : '';
  return mobileApiFetch<{
    items: Array<{ category: string; configured: boolean; version: number; documents: DynamicServiceDocDef[] }>;
    deduplicatedDocuments?: DynamicServiceDocDef[];
  }>(`/api/v1/service-document-rules${qs}`);
}

// ---------- Dynamic Service Onboarding Forms ----------

export type DynamicFormFieldType =
  | 'text'
  | 'textarea'
  | 'number'
  | 'phone'
  | 'email'
  | 'date'
  | 'dropdown'
  | 'radio'
  | 'checkbox'
  | 'multiselect'
  | 'toggle'
  | 'file'
  | 'document_card';

export type DynamicFormFieldDef = {
  key: string;
  label: string;
  type: DynamicFormFieldType;
  required: boolean;
  order: number;
  placeholder?: string;
  helperText?: string;
  sharedKey?: string | null;
  options?: Array<{ value: string; label: string }>;
  fileConfig?: {
    acceptedMime?: string[];
    maxSizeMb?: number;
    allowCamera?: boolean;
    allowGallery?: boolean;
    requiresDocNumber?: boolean;
    requiresExpiry?: boolean;
  } | null;
  validation?: {
    minLength?: number;
    maxLength?: number;
    min?: number;
    max?: number;
    pattern?: string;
    patternMessage?: string;
    noPastDate?: boolean;
  } | null;
  showWhen?: {
    fieldKey: string;
    operator: 'eq' | 'neq' | 'in' | 'truthy';
    value?: string | number | boolean | string[];
  } | null;
};

export type DynamicFormPhaseDef = {
  id: string;
  title: string;
  description?: string;
  order: number;
  kind: 'shared_kyc' | 'custom';
  fields: DynamicFormFieldDef[];
};

export type DynamicFormSnapshot = {
  title: string;
  subtitle: string;
  complianceNote: string;
  adminChecklist: string[];
  phases: DynamicFormPhaseDef[];
};

export type DynamicFormDocRow = {
  id: string;
  subjectType: string;
  subjectId: string;
  documentType: string;
  attachmentId: string | null;
  downloadUrl: string | null;
  documentNumber: string;
  expiryDate: string | null;
  reviewStatus: string;
  reviewNotes: string;
  version: number;
  submittedAt: string;
};

export type DynamicFormCompletion = {
  done: number;
  total: number;
  phases: Array<{ id: string; title: string; done: number; total: number }>;
};

export type PartnerServiceFormResponse = {
  category: string;
  schemaVersion: number;
  latestPublishedVersion: number;
  configured: boolean;
  schema: DynamicFormSnapshot;
  enrollmentId: string | null;
  enrollmentStatus?: string | null;
  submission: {
    id: string;
    status: string;
    schemaVersion: number;
    reviewNotes: string;
    reviewAttachmentId: string | null;
    reviewAttachmentDownloadUrl: string | null;
    submittedAt: string | null;
    reviewedAt: string | null;
    updatedAt: string | null;
  } | null;
  sharedKyc: Record<string, unknown>;
  values: Record<string, unknown>;
  documents: DynamicFormDocRow[];
  completion: DynamicFormCompletion;
};

export function fetchPartnerServiceFormApi(
  token: string,
  category: string,
  params?: { orgId?: string; branchId?: string },
) {
  const qs = new URLSearchParams();
  if (params?.orgId) qs.set('orgId', params.orgId);
  if (params?.branchId) qs.set('branchId', params.branchId);
  const q = qs.toString();
  return mobileApiFetch<PartnerServiceFormResponse>(
    `/api/v1/service-forms/${encodeURIComponent(category)}${q ? `?${q}` : ''}`,
    { token },
  );
}

export function savePartnerServiceFormDraftApi(
  token: string,
  orgId: string,
  branchId: string,
  enrollmentId: string,
  values: Record<string, unknown>,
) {
  return mobileApiFetch<{
    id: string;
    status: string;
    schemaVersion: number;
    values: Record<string, unknown>;
    fieldErrors: Record<string, string>;
    completion: DynamicFormCompletion;
  }>(
    `/api/v1/providers/orgs/${orgId}/branches/${branchId}/enrollments/${enrollmentId}/form`,
    { method: 'PUT', token, body: JSON.stringify({ values }) },
  );
}

export function submitPartnerServiceFormApi(
  token: string,
  orgId: string,
  branchId: string,
  enrollmentId: string,
  values: Record<string, unknown>,
) {
  return mobileApiFetch<{
    id: string;
    status: string;
    schemaVersion: number;
    submittedAt: string | null;
    completion: DynamicFormCompletion;
  }>(
    `/api/v1/providers/orgs/${orgId}/branches/${branchId}/enrollments/${enrollmentId}/form/submit`,
    { method: 'POST', token, body: JSON.stringify({ values }) },
  );
}
