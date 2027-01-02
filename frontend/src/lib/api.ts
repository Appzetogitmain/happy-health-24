export type DatabaseState = 'connected' | 'connecting' | 'disconnecting' | 'disconnected';

export type HealthResponse = {
  status: 'ok' | 'degraded';
  service: string;
  version: string;
  environment: string;
  uptimeSeconds: number;
  timestamp: string;
  database: {
    state: DatabaseState;
  };
};

export type IntegrationStatus = 'unconfigured' | 'active';

export type PlatformConfig = {
  name: string;
  apiVersion: string;
  features: {
    webLiveTrackingEnabled: boolean;
  };
  capabilities?: {
    initialCategories: string[];
    authMethods: Record<'patient' | 'partner' | 'rider' | 'admin', string>;
    integrations: Record<'otpDelivery' | 'payments' | 'fileStorage' | 'maps', IntegrationStatus>;
  };
  source: 'database' | 'env';
};

export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly requestId?: string;
  readonly details?: unknown;

  constructor(
    status: number,
    message: string,
    opts?: { code?: string; requestId?: string; details?: unknown },
  ) {
    super(message);
    this.status = status;
    this.code = opts?.code;
    this.requestId = opts?.requestId;
    this.details = opts?.details;
  }
}

const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '');
const DEFAULT_TIMEOUT_MS = 15_000;

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS);

  const forwardAbort = () => controller.abort(init?.signal?.reason);
  if (init?.signal) {
    if (init.signal.aborted) {
      clearTimeout(timeout);
      throw init.signal.reason ?? new DOMException('Aborted', 'AbortError');
    }
    init.signal.addEventListener('abort', forwardAbort, { once: true });
  }

  try {
    const { headers, signal: _signal, ...rest } = init ?? {};
    const hasBody = rest.body !== undefined && !(rest.body instanceof FormData);

    const response = await fetch(`${API_BASE}${path}`, {
      ...rest,
      signal: controller.signal,
      credentials: rest.credentials ?? 'include',
      headers: {
        ...(hasBody ? { 'Content-Type': 'application/json' } : {}),
        ...headers,
      },
    });

    if (!response.ok) {
      let message = `Request failed (${response.status})`;
      let code: string | undefined;
      let requestId = response.headers.get('x-request-id') ?? undefined;
      let details: unknown;
      try {
        const body = (await response.json()) as {
          error?: string;
          code?: string;
          requestId?: string;
          details?: unknown;
        };
        if (body.error) message = body.error;
        code = body.code;
        requestId = body.requestId ?? requestId;
        details = body.details;
      } catch {
        // keep default message
      }
      throw new ApiError(response.status, message, { code, requestId, details });
    }

    if (response.status === 204 || response.headers.get('content-length') === '0') {
      return undefined as T;
    }

    return (await response.json()) as T;
  } finally {
    clearTimeout(timeout);
    init?.signal?.removeEventListener('abort', forwardAbort);
  }
}

export function isApiConfigured(): boolean {
  return Boolean(import.meta.env.VITE_API_BASE_URL);
}

export type SessionAccount = {
  id: string;
  context: 'patient' | 'partner' | 'rider' | 'admin';
  email: string | null;
  phone: string | null;
  username: string | null;
  displayName: string;
  status: 'active' | 'suspended' | 'deactivated';
  staffRole?: string;
  permissions: string[];
};

export type AuthSessionResponse = {
  account: SessionAccount;
  session: { id: string; expiresAt: string };
};

export function loginAdmin(email: string, password: string): Promise<AuthSessionResponse> {
  return apiFetch<AuthSessionResponse>('/api/v1/auth/sessions/credentials', {
    method: 'POST',
    body: JSON.stringify({ context: 'admin', loginId: email, password, clientType: 'web' }),
  });
}

export function fetchMe(signal?: AbortSignal): Promise<{ account: SessionAccount }> {
  return apiFetch<{ account: SessionAccount }>('/api/v1/me', { signal });
}

export function registerFcmToken(token: string, platform: 'android' | 'ios' | 'web' = 'web'): Promise<{ saved: boolean }> {
  return apiFetch<{ saved: boolean }>('/api/v1/auth/fcm-token', {
    method: 'POST',
    body: JSON.stringify({ token, platform }),
  });
}

export function deleteFcmToken(token?: string): Promise<void> {
  return apiFetch<void>('/api/v1/auth/fcm-token', {
    method: 'DELETE',
    ...(token ? { body: JSON.stringify({ token }) } : {}),
  });
}

export function logoutSession(fcmToken?: string): Promise<void> {
  return apiFetch<void>('/api/v1/auth/sessions/logout', {
    method: 'POST',
    ...(fcmToken ? { body: JSON.stringify({ fcmToken }) } : {}),
  });
}

export type CursorListResponse<T> = { items: T[]; nextCursor: string | null; hasMore: boolean };

export type AdminSummaryResponse = {
  currency: string;
  dataFreshness: string;
  generatedAt: string;
  bookingsByStatus: Record<string, { count: number; totalMinor: number }>;
  obligationsByStatusMinor: Record<string, number>;
};

export type AdminReconciliationResponse = {
  currency: string;
  generatedAt: string;
  capturedPaymentsMinor: number;
  journalCustomerDebitMinor: number;
  refundsCommittedMinor: number;
  discrepancyMinor: number;
  balanced: boolean;
};

export type AdminAuditItem = {
  id: string;
  actorId: string;
  actorContext: string;
  action: string;
  targetType: string;
  targetId: string;
  reason: string;
  occurredAt: string;
};

export type AdminVerificationItem = {
  id: string;
  organizationId: string;
  subjectType: string;
  subjectId: string;
  documentType: string;
  reviewStatus: string;
  externalCheckStatus: string;
  version: number;
  submittedAt: string;
};

export type AdminBookingItem = {
  id: string;
  displayRef: string;
  category: string;
  status: string;
  paymentStatus: string;
  totalMinor: number;
  currency: string;
};

export function fetchAdminSummary(signal?: AbortSignal): Promise<AdminSummaryResponse> {
  return apiFetch<AdminSummaryResponse>('/api/v1/admin/reports/summary', { signal });
}

export function fetchAdminReconciliation(signal?: AbortSignal): Promise<AdminReconciliationResponse> {
  return apiFetch<AdminReconciliationResponse>('/api/v1/admin/finance/reconciliation', { signal });
}

export function fetchAdminStaff(signal?: AbortSignal): Promise<CursorListResponse<SessionAccount>> {
  return apiFetch<CursorListResponse<SessionAccount>>('/api/v1/admin/staff', { signal });
}

export function createAdminStaff(payload: {
  email: string;
  displayName: string;
  password: string;
  staffRole: string;
}): Promise<{ account: SessionAccount }> {
  return apiFetch<{ account: SessionAccount }>('/api/v1/admin/staff', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function deactivateAdminStaff(accountId: string, reason: string): Promise<{ account: SessionAccount }> {
  return apiFetch<{ account: SessionAccount }>(`/api/v1/admin/staff/${accountId}/deactivate`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });
}

export function fetchAdminAudit(signal?: AbortSignal): Promise<CursorListResponse<AdminAuditItem>> {
  return apiFetch<CursorListResponse<AdminAuditItem>>('/api/v1/admin/audit', { signal });
}

export function fetchAdminVerificationQueue(signal?: AbortSignal): Promise<CursorListResponse<AdminVerificationItem>> {
  return apiFetch<CursorListResponse<AdminVerificationItem>>('/api/v1/admin/verification/queue', { signal });
}

export function reviewAdminDocument(
  submissionId: string,
  decision: 'under_review' | 'changes_requested' | 'approved' | 'rejected',
  notes = '',
): Promise<{ id: string; reviewStatus: string; externalCheckStatus: string }> {
  return apiFetch(`/api/v1/admin/verification/documents/${submissionId}/review`, {
    method: 'POST',
    body: JSON.stringify({ decision, notes }),
  });
}

export function fetchAdminBookings(signal?: AbortSignal): Promise<CursorListResponse<AdminBookingItem>> {
  return apiFetch<CursorListResponse<AdminBookingItem>>('/api/v1/admin/bookings', { signal });
}

export type AdminObligationItem = {
  id: string;
  bookingId: string;
  organizationId: string;
  kind: string;
  amountMinor: number;
  currency: string;
  status: string;
  holdReason: string;
};

export type AdminCaseItem = {
  id: string;
  kind: string;
  status: string;
  subject: string;
  bookingId: string | null;
  obligationId: string | null;
};

export type AdminPrivacyRequestItem = {
  id: string;
  accountId: string;
  type: string;
  status: string;
  reason: string;
  holdReason: string;
  requestedAt: string;
};

export function fetchAdminObligations(signal?: AbortSignal): Promise<{ items: AdminObligationItem[] }> {
  return apiFetch<{ items: AdminObligationItem[] }>('/api/v1/admin/finance/obligations', { signal });
}

export function releaseAdminObligation(id: string, reason: string): Promise<{ id: string; status: string }> {
  return apiFetch(`/api/v1/admin/finance/obligations/${id}/release`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });
}

export function scheduleAdminObligation(id: string): Promise<{ id: string; status: string }> {
  return apiFetch(`/api/v1/admin/finance/obligations/${id}/schedule`, { method: 'POST' });
}

export function fetchAdminCases(signal?: AbortSignal): Promise<{ items: AdminCaseItem[] }> {
  return apiFetch<{ items: AdminCaseItem[] }>('/api/v1/admin/cases', { signal });
}

export function resolveAdminCase(id: string, resolutionNote: string): Promise<{ id: string; status: string }> {
  return apiFetch(`/api/v1/admin/cases/${id}/resolve`, {
    method: 'POST',
    body: JSON.stringify({ resolutionNote }),
  });
}

export function fetchAdminPrivacyRequests(signal?: AbortSignal): Promise<{ items: AdminPrivacyRequestItem[] }> {
  return apiFetch<{ items: AdminPrivacyRequestItem[] }>('/api/v1/admin/privacy-requests', { signal });
}

export type AdminContentItem = {
  id: string;
  slug: string;
  locale: string;
  version: number;
  title: string;
  status: string;
};

export type AdminFailedOutboxItem = {
  eventId: string;
  type: string;
  aggregateType: string;
  aggregateId: string;
  attempts: number;
  lastError: string | null;
};

export function fetchAdminContent(signal?: AbortSignal): Promise<{ items: AdminContentItem[] }> {
  return apiFetch<{ items: AdminContentItem[] }>('/api/v1/admin/content', { signal });
}

export function createAdminContent(payload: { slug: string; locale: string; title: string; body: string }) {
  return apiFetch<{ id: string; slug: string; version: number; status: string }>('/api/v1/admin/content', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function publishAdminContent(contentId: string) {
  return apiFetch<{ id: string; status: string; version: number }>(`/api/v1/admin/content/${contentId}/publish`, {
    method: 'POST',
  });
}

export function fetchAdminPolicies(kind: 'pricing' | 'cancellation' | 'cod', signal?: AbortSignal) {
  return apiFetch<{ items: Array<Record<string, unknown>> }>(`/api/v1/admin/policies/${kind}`, { signal });
}

export function createAdminPricingPolicy(payload: {
  category: string;
  platformFeeMinor: number;
  platformFeeBps: number;
  deliveryFeeMinor: number;
  taxBps: number;
}) {
  return apiFetch<{ id: string; category: string; version: number }>('/api/v1/admin/policies/pricing', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function createAdminCancellationPolicy(payload: {
  category: string;
  cutoffMinutesBeforeStart: number;
  refundPercentBeforeCutoff: number;
  refundPercentAfterCutoff: number;
}) {
  return apiFetch<{ id: string; category: string; version: number }>('/api/v1/admin/policies/cancellation', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function createAdminCodPolicy(payload: {
  category: string;
  enabled: boolean;
  maxExposureMinor: number | null;
}) {
  return apiFetch<{ id: string; category: string; version: number }>('/api/v1/admin/policies/cod', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function fetchFailedOutbox(signal?: AbortSignal): Promise<{ items: AdminFailedOutboxItem[] }> {
  return apiFetch<{ items: AdminFailedOutboxItem[] }>('/api/v1/admin/outbox/failed', { signal });
}

export function retryFailedOutbox(eventId: string) {
  return apiFetch<{ eventId: string; status: string }>(`/api/v1/admin/outbox/${eventId}/retry`, { method: 'POST' });
}

export type CatalogApiItem = {
  id: string;
  category: string;
  code: string;
  name: string;
  description: string;
};

export function fetchCatalogItems(signal?: AbortSignal): Promise<{ items: CatalogApiItem[] }> {
  return apiFetch<{ items: CatalogApiItem[] }>('/api/v1/catalog', { signal });
}

export function createCatalogItem(payload: { category: string; code: string; name: string; description?: string }) {
  return apiFetch<CatalogApiItem>('/api/v1/admin/catalog', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function fetchHealth(signal?: AbortSignal): Promise<HealthResponse> {
  return apiFetch<HealthResponse>('/api/v1/health', { signal });
}

export function fetchPlatformConfig(signal?: AbortSignal): Promise<PlatformConfig> {
  return apiFetch<PlatformConfig>('/api/v1/platform/config', { signal });
}

export type AdminProviderOrgItem = {
  id: string;
  legalName: string;
  displayName: string;
  status: string;
  suspensionReason: string;
  version: number;
  createdAt: string | null;
  updatedAt: string | null;
  owner: {
    id: string;
    displayName: string;
    phone: string | null;
    email: string | null;
    status: string;
  } | null;
  branchSummary: {
    count: number;
    onlineCount: number;
    suspendedCount: number;
    locations: string[];
  };
  services: Array<{
    category: string;
    count: number;
    approvedCount: number;
    rejectedCount: number;
    onlineCount: number;
  }>;
  documentSummary: {
    total: number;
    approved: number;
    pending: number;
    rejected: number;
  };
  vehicleCount: number;
};

export function fetchAdminProviders(
  params?: { status?: string; cursor?: string },
  signal?: AbortSignal,
): Promise<CursorListResponse<AdminProviderOrgItem>> {
  const qs = new URLSearchParams();
  if (params?.status) qs.set('status', params.status);
  if (params?.cursor) qs.set('cursor', params.cursor);
  const query = qs.toString();
  return apiFetch<CursorListResponse<AdminProviderOrgItem>>(
    `/api/v1/admin/providers${query ? `?${query}` : ''}`,
    { signal },
  );
}

export function assignAdminCase(caseId: string, staffAccountId: string) {
  return apiFetch<{ id: string; assignedStaffId: string; status: string }>(
    `/api/v1/admin/cases/${caseId}/assign`,
    { method: 'POST', body: JSON.stringify({ staffAccountId }) },
  );
}

export function createAdminReportExport(reportType: 'bookings' | 'obligations' | 'audit') {
  return apiFetch<{ id: string; reportType: string; status: string; rowCount: number }>(
    '/api/v1/admin/reports/exports',
    { method: 'POST', body: JSON.stringify({ reportType }) },
  );
}

export function getAdminReportExportUrl(exportId: string): string {
  return `${API_BASE}/api/v1/admin/reports/exports/${exportId}`;
}

export function reviewAdminTripFare(tripId: string, finalFareMinor: number, reason: string) {
  return apiFetch<{ id: string; finalFareMinor: number; fareStatus: string }>(
    `/api/v1/admin/trips/${tripId}/fare-review`,
    { method: 'POST', body: JSON.stringify({ finalFareMinor, reason }) },
  );
}

export function escalateAdminSos(incidentId: string, reason: string) {
  return apiFetch<{ id: string; escalated: boolean }>(`/api/v1/admin/sos/${incidentId}/escalate`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });
}

export type AdminTripItem = {
  id: string;
  bookingId: string;
  requestKind: string;
  status: string;
  organizationId: string | null;
  vehicleId: string | null;
  driverAccountId: string | null;
  fareEstimateMinor: number;
  finalFareMinor: number | null;
  fareStatus: string;
  createdAt: string;
};

export type AdminSosItem = {
  id: string;
  patientId: string;
  status: string;
  recipientCount: number;
  createdAt: string;
  closedAt: string | null;
};

export type AdminUserItem = SessionAccount & {
  deactivationReason: string;
  createdAt: string | null;
  updatedAt: string | null;
  profile: {
    gender: string | null;
    dob: string | null;
    bloodGroup: string | null;
    hasEmergencyContact: boolean;
  } | null;
  familyMemberCount: number;
  addressSummary: {
    count: number;
    locations: string[];
  };
  bookingSummary: {
    total: number;
    active: number;
    completed: number;
    cancelled: number;
    totalSpentMinor: number;
    lastBookingAt: string | null;
  };
  sosSummary: {
    total: number;
    open: number;
  };
};

export type AdminRiderItem = SessionAccount & {
  deactivationReason: string;
  createdAt: string | null;
  updatedAt: string | null;
  memberships: Array<{
    organizationId: string;
    orgName: string;
    role: string;
    status: string;
    branchCount: number;
  }>;
  vehicles: Array<{
    id: string;
    registrationNumber: string;
    vehicleType: string;
    verificationStatus: string;
    active: boolean;
    suspended: boolean;
  }>;
  jobSummary: {
    total: number;
    active: number;
    completed: number;
    codCollectedMinor: number;
    lastJobAt: string | null;
  };
  tripSummary: {
    total: number;
    active: number;
    completed: number;
  };
  documentSummary: {
    total: number;
    approved: number;
    pending: number;
    rejected: number;
  };
};

export function fetchAdminUsers(signal?: AbortSignal): Promise<CursorListResponse<AdminUserItem>> {
  return apiFetch<CursorListResponse<AdminUserItem>>('/api/v1/admin/users', { signal });
}

export function fetchAdminRiders(signal?: AbortSignal): Promise<CursorListResponse<AdminRiderItem>> {
  return apiFetch<CursorListResponse<AdminRiderItem>>('/api/v1/admin/riders', { signal });
}

export type AdminUserDetail = {
  id: string;
  displayName: string;
  phone: string | null;
  email: string | null;
  username: string | null;
  status: 'active' | 'suspended' | 'deactivated';
  deactivationReason: string;
  deactivatedAt: string | null;
  version: number;
  createdAt: string | null;
  updatedAt: string | null;
  stats: {
    totalBookings: number;
    activeBookings: number;
    completedBookings: number;
    cancelledBookings: number;
    grossSpentMinor: number;
    refundsTotalMinor: number;
    openSosCount: number;
    openCasesCount: number;
    pendingPrivacyCount: number;
  };
  profile: {
    id: string;
    fullName: string;
    dob: string | null;
    gender: string | null;
    contactPhone: string | null;
    bloodGroup: string | null;
    isMinor: boolean;
    emergencyContact: { name: string; phone: string; relation: string };
  } | null;
  familyMembers: Array<{ id: string; kind: string; fullName: string; dob: string | null; gender: string | null; bloodGroup: string | null; isMinor: boolean }>;
  familyLinks: Array<{ id: string; relationship: string; status: string; ownerName: string; delegateName: string; isMinorGuardian: boolean; scopes: string[] }>;
  addresses: Array<{ id: string; label: string; line1: string; line2: string; city: string; state: string; postalCode: string; isDefault: boolean }>;
  bookings: Array<{
    id: string;
    displayRef: string;
    category: string;
    status: string;
    paymentStatus: string;
    orgName: string;
    branchName: string;
    patientName: string;
    items: Array<{ name: string; qty: number; unitPriceMinor: number }>;
    amounts: { subtotalMinor: number; platformFeeMinor: number; deliveryFeeMinor: number; taxMinor: number; totalMinor: number };
    scheduledStartAt: string | null;
    cancellationReason: string;
    refundAmountMinor: number;
    createdAt: string | null;
  }>;
  payments: Array<{ id: string; bookingRef: string; method: string; provider: string; status: string; amountMinor: number; externalRef: string | null; capturedAt: string | null; createdAt: string | null }>;
  refunds: Array<{ id: string; bookingRef: string; amountMinor: number; status: string; reason: string; createdAt: string | null }>;
  sosIncidents: Array<{ id: string; status: string; recipientCount: number; hasLocation: boolean; createdAt: string | null; closedAt: string | null }>;
  reviews: Array<{ id: string; bookingRef: string; orgName: string; practitionerName: string; rating: number; comment: string; reply: string; createdAt: string | null }>;
  supportCases: Array<{ id: string; kind: string; status: string; subject: string; bookingRef: string | null; messageCount: number; resolutionNote: string; createdAt: string | null }>;
  privacyRequests: Array<{ id: string; type: string; status: string; reason: string; holdReason: string; requestedAt: string; resolvedAt: string | null }>;
  auditLogs: Array<{ id: string; actorContext: string; actorId: string; action: string; reason: string; occurredAt: string }>;
};

export type AdminRiderDetail = {
  id: string;
  displayName: string;
  phone: string | null;
  email: string | null;
  username: string | null;
  status: 'active' | 'suspended' | 'deactivated';
  deactivationReason: string;
  deactivatedAt: string | null;
  version: number;
  createdAt: string | null;
  updatedAt: string | null;
  stats: {
    totalJobs: number;
    activeJobs: number;
    completedJobs: number;
    codCollectedMinor: number;
    codDueMinor: number;
    totalTrips: number;
    activeTrips: number;
    completedTrips: number;
    approvedDocs: number;
    pendingDocs: number;
    rejectedDocs: number;
  };
  memberships: Array<{
    id: string;
    organizationId: string;
    orgName: string;
    orgStatus: string;
    role: string;
    status: string;
    branchNames: string[];
    permissions: string[];
    createdAt: string | null;
  }>;
  vehicles: Array<{
    id: string;
    orgName: string;
    branchName: string;
    registrationNumber: string;
    vehicleType: string;
    capabilities: string[];
    verificationStatus: string;
    fitnessExpiryDate: string | null;
    insuranceExpiryDate: string | null;
    active: boolean;
    suspended: boolean;
  }>;
  documents: Array<{
    id: string;
    documentType: string;
    documentNumber: string;
    externalCheckStatus: string;
    attachmentId: string | null;
    downloadUrl: string | null;
    expiryDate: string | null;
    reviewStatus: string;
    reviewNotes: string;
    version: number;
    submittedAt: string;
    reviewedAt: string | null;
  }>;
  jobs: Array<{
    id: string;
    bookingRef: string;
    orgName: string;
    jobType: string;
    status: string;
    currentStageId: string;
    vehicleReg: string | null;
    codAmountMinor: number;
    codCollectedMinor: number;
    evidenceCount: number;
    completedAt: string | null;
    createdAt: string | null;
  }>;
  trips: Array<{
    id: string;
    bookingRef: string;
    orgName: string;
    requestKind: string;
    status: string;
    vehicleReg: string | null;
    fareEstimateMinor: number;
    finalFareMinor: number | null;
    fareStatus: string;
    createdAt: string | null;
  }>;
  auditLogs: Array<{ id: string; actorContext: string; actorId: string; action: string; reason: string; occurredAt: string }>;
};

export function fetchAdminUserDetail(accountId: string, signal?: AbortSignal): Promise<AdminUserDetail> {
  return apiFetch<AdminUserDetail>(`/api/v1/admin/users/${accountId}`, { signal });
}

export function fetchAdminRiderDetail(accountId: string, signal?: AbortSignal): Promise<AdminRiderDetail> {
  return apiFetch<AdminRiderDetail>(`/api/v1/admin/riders/${accountId}`, { signal });
}

export function fetchAdminTrips(signal?: AbortSignal): Promise<{ items: AdminTripItem[] }> {
  return apiFetch<{ items: AdminTripItem[] }>('/api/v1/admin/trips', { signal });
}

export function fetchAdminSos(signal?: AbortSignal): Promise<{ items: AdminSosItem[] }> {
  return apiFetch<{ items: AdminSosItem[] }>('/api/v1/admin/sos', { signal });
}

export type AdminBookingDetail = AdminBookingItem & {
  patientName?: string | null;
  orgDisplayName?: string | null;
  branchName?: string | null;
  serviceEntity?: { type: string; id: string; status: string } | null;
  activeJob?: { id: string; status: string; currentStageId: string; codAmountMinor: number; codCollectedMinor: number } | null;
  latestPayment?: { id: string; method: string; status: string; provider: string } | null;
  amounts?: { subtotalMinor: number; platformFeeMinor: number; deliveryFeeMinor: number; taxMinor: number; totalMinor: number; currency: string };
};

export function fetchAdminBookingDetail(bookingId: string, signal?: AbortSignal): Promise<AdminBookingDetail> {
  return apiFetch<AdminBookingDetail>(`/api/v1/bookings/${bookingId}`, { signal });
}

export function reserveAdminRefund(payload: {
  paymentAttemptId: string;
  amountMinor: number;
  reason: string;
  idempotencyKey: string;
}): Promise<{ id: string; status: string; amountMinor: number }> {
  return apiFetch('/api/v1/admin/finance/refunds', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export type AdminProviderDetail = {
  id: string;
  legalName: string;
  displayName: string;
  status: string;
  suspensionReason: string;
  version: number;
  createdAt: string;
  owner: { id: string; displayName: string; phone: string | null; email: string | null; status: string } | null;
  branches: Array<{ id: string; name: string; city: string; state: string; postalCode: string; addressLine: string; online: boolean; suspended: boolean }>;
  enrollments: Array<{ id: string; branchId: string; category: string; verificationStatus: string; online: boolean; suspended: boolean; licenceExpiryDate: string | null }>;
  vehicles: Array<{ id: string; registrationNumber: string; vehicleType: string; verificationStatus: string; active: boolean; suspended: boolean }>;
  documents: Array<{
    id: string;
    subjectType: string;
    subjectId: string;
    documentType: string;
    attachmentId: string | null;
    downloadUrl: string | null;
    expiryDate: string | null;
    reviewStatus: string;
    reviewNotes: string;
    version: number;
    submittedAt: string;
  }>;
};

export type AdminProviderFullDetail = {
  id: string;
  legalName: string;
  displayName: string;
  status: string;
  suspensionReason: string;
  version: number;
  createdAt: string | null;
  updatedAt: string | null;
  owner: {
    id: string;
    displayName: string;
    phone: string | null;
    email: string | null;
    username: string | null;
    status: string;
  } | null;
  limits: {
    maxRowsPerSection: number;
    bookingsTotalCount: number;
    jobsTotalCount: number;
  };
  stats: {
    totalBookings: number;
    bookingsByStatus: Record<string, number>;
    grossBookingMinor: number;
    onlineCapturedMinor: number;
    cashCollectedMinor: number;
    totalCollectedMinor: number;
    failedPaymentsCount: number;
    refundsTotalMinor: number;
    refundsSettledMinor: number;
    payoutsByStatusMinor: Record<string, number>;
    codFeeReceivableMinor: number;
    jobCodCollectedMinor: number;
    activeJobsCount: number;
    completedJobsCount: number;
    reviewCount: number;
    averageRating: number | null;
    openCasesCount: number;
    disputesCount: number;
  };
  branches: Array<{
    id: string;
    name: string;
    city: string;
    state: string;
    postalCode: string;
    addressLine: string;
    timeZone: string;
    serviceAreas: string[];
    online: boolean;
    suspended: boolean;
    suspensionReason: string;
    createdAt: string | null;
  }>;
  enrollments: Array<{
    id: string;
    branchId: string;
    branchName: string;
    category: string;
    verificationStatus: string;
    online: boolean;
    suspended: boolean;
    suspensionReason: string;
    licenceExpiryDate: string | null;
    ruleVersion: string;
    version: number;
  }>;
  vehicles: Array<{
    id: string;
    branchId: string;
    branchName: string;
    registrationNumber: string;
    vehicleType: string;
    capabilities: string[];
    verificationStatus: string;
    fitnessExpiryDate: string | null;
    insuranceExpiryDate: string | null;
    assignedDriverName: string | null;
    active: boolean;
    suspended: boolean;
  }>;
  documents: Array<{
    id: string;
    subjectType: string;
    subjectId: string;
    documentType: string;
    documentNumber: string;
    externalCheckStatus: string;
    attachmentId: string | null;
    downloadUrl: string | null;
    expiryDate: string | null;
    reviewStatus: string;
    reviewNotes: string;
    version: number;
    submittedAt: string;
    reviewedAt: string | null;
  }>;
  formSubmissions?: AdminFormSubmissionItem[];
  offerings: Array<{
    id: string;
    branchId: string;
    branchName: string;
    category: string;
    catalogCode: string | null;
    title: string;
    priceMinor: number;
    currency: string;
    available: boolean;
    serviceAreas: string[];
    stock: {
      batchCode: string;
      expiryDate: string;
      quantityOnHand: number;
      quantityReserved: number;
    } | null;
  }>;
  team: Array<{
    id: string;
    accountId: string;
    displayName: string;
    phone: string | null;
    email: string | null;
    username: string | null;
    accountStatus: string;
    role: string;
    status: string;
    branchNames: string[];
    permissions: string[];
    createdAt: string | null;
  }>;
  bookings: Array<{
    id: string;
    displayRef: string;
    category: string;
    status: string;
    paymentStatus: string;
    branchName: string;
    patientName: string;
    bookerName: string;
    bookerPhone: string | null;
    itemCount: number;
    items: Array<{ name: string; qty: number; unitPriceMinor: number }>;
    amounts: {
      subtotalMinor: number;
      platformFeeMinor: number;
      deliveryFeeMinor: number;
      taxMinor: number;
      totalMinor: number;
      currency: string;
    };
    scheduledStartAt: string | null;
    cancellationReason: string;
    refundAmountMinor: number;
    createdAt: string | null;
  }>;
  jobs: Array<{
    id: string;
    bookingId: string;
    bookingRef: string;
    jobType: string;
    status: string;
    currentStageId: string;
    workerName: string | null;
    vehicleReg: string | null;
    codAmountMinor: number;
    codCollectedMinor: number;
    evidenceCount: number;
    completedAt: string | null;
    createdAt: string | null;
  }>;
  appointments: Array<{
    id: string;
    bookingId: string;
    bookingRef: string;
    practitionerName: string;
    patientName: string;
    mode: string;
    status: string;
    mediaStatus: string;
    completedAt: string | null;
    createdAt: string | null;
  }>;
  pharmacyOrders: Array<{
    id: string;
    bookingId: string;
    bookingRef: string;
    patientName: string;
    rxStatus: string;
    fulfillmentStatus: string;
    itemCount: number;
    createdAt: string | null;
  }>;
  pharmacyQuotes: Array<{
    id: string;
    requestGroupId: string;
    patientName: string;
    status: string;
    totalMinor: number;
    itemCount: number;
    validUntil: string;
    createdAt: string | null;
  }>;
  labOrders: Array<{
    id: string;
    bookingId: string;
    bookingRef: string;
    patientName: string;
    collectionMode: string;
    status: string;
    codAmountMinor: number;
    reportPublishedAt: string | null;
    createdAt: string | null;
  }>;
  ambulanceTrips: Array<{
    id: string;
    bookingId: string;
    bookingRef: string;
    requestKind: string;
    status: string;
    driverName: string | null;
    vehicleReg: string | null;
    fareEstimateMinor: number;
    finalFareMinor: number | null;
    fareStatus: string;
    createdAt: string | null;
  }>;
  payments: Array<{
    id: string;
    bookingId: string;
    bookingRef: string;
    payerName: string;
    method: string;
    provider: string;
    status: string;
    amountMinor: number;
    gatewayOrderId: string | null;
    externalRef: string | null;
    capturedAt: string | null;
    createdAt: string | null;
  }>;
  refunds: Array<{
    id: string;
    bookingId: string;
    bookingRef: string;
    paymentAttemptId: string;
    amountMinor: number;
    status: string;
    reason: string;
    createdAt: string | null;
  }>;
  obligations: Array<{
    id: string;
    bookingId: string;
    bookingRef: string;
    kind: string;
    amountMinor: number;
    status: string;
    holdReason: string;
    disputeId: string | null;
    updatedAt: string | null;
  }>;
  transactions: Array<{
    id: string;
    entryKey: string;
    referenceType: string;
    referenceId: string;
    description: string;
    reversalOfEntryId: string | null;
    postedAt: string;
    lines: Array<{
      accountCode: string;
      direction: string;
      amountMinor: number;
      entityId: string | null;
    }>;
  }>;
  reviews: Array<{
    id: string;
    bookingId: string;
    bookingRef: string;
    practitionerName: string;
    patientName: string;
    rating: number;
    comment: string;
    reply: string;
    repliedAt: string | null;
    createdAt: string | null;
  }>;
  supportCases: Array<{
    id: string;
    kind: string;
    status: string;
    subject: string;
    bookingRef: string | null;
    createdByName: string;
    messageCount: number;
    resolutionNote: string;
    resolvedAt: string | null;
    createdAt: string | null;
  }>;
  auditLogs: Array<{
    id: string;
    actorId: string;
    actorContext: string;
    action: string;
    targetType: string;
    targetId: string;
    reason: string;
    requestId: string;
    occurredAt: string;
  }>;
};

export function fetchAdminProviderDetail(orgId: string, signal?: AbortSignal): Promise<AdminProviderDetail> {
  return apiFetch<AdminProviderDetail>(`/api/v1/admin/providers/${orgId}`, { signal });
}

export function fetchAdminProviderFullDetail(orgId: string, signal?: AbortSignal): Promise<AdminProviderFullDetail> {
  return apiFetch<AdminProviderFullDetail>(`/api/v1/admin/providers/${orgId}/full`, { signal });
}

export function reviewAdminProvider(
  orgId: string,
  decision: 'approved' | 'rejected' | 'changes_requested',
  notes = '',
): Promise<{ id: string; status: string; decision: string }> {
  return apiFetch(`/api/v1/admin/providers/${orgId}/review`, {
    method: 'POST',
    body: JSON.stringify({ decision, notes }),
  });
}

export function suspendAdminProviderOrg(
  orgId: string,
  suspended: boolean,
  reason: string,
): Promise<{ subjectType: string; subjectId: string; suspended: boolean }> {
  return apiFetch(`/api/v1/admin/providers/org/${orgId}/suspend`, {
    method: 'POST',
    body: JSON.stringify({ suspended, reason }),
  });
}

export function reviewAdminEnrollment(
  enrollmentId: string,
  decision: 'approved' | 'rejected' | 'changes_requested',
  notes = '',
): Promise<{ id: string; verificationStatus: string }> {
  return apiFetch(`/api/v1/admin/verification/enrollments/${enrollmentId}/review`, {
    method: 'POST',
    body: JSON.stringify({ decision, notes }),
  });
}

export function getAttachmentDownloadUrl(attachmentId: string): string {
  return `${API_BASE}/api/v1/attachments/${attachmentId}/download`;
}

export type ServiceDocumentItem = {
  key: string;
  label: string;
  required: boolean;
  requiresExpiry: boolean;
  requiresNumber: boolean;
  description: string;
};

export type ServiceDocumentRule = {
  category: string;
  configured: boolean;
  version: number;
  documents: ServiceDocumentItem[];
};

export function fetchServiceDocumentRules(categories?: string[]): Promise<{ items: ServiceDocumentRule[] }> {
  const qs = categories?.length ? `?categories=${encodeURIComponent(categories.join(','))}` : '';
  return apiFetch<{ items: ServiceDocumentRule[] }>(`/api/v1/service-document-rules${qs}`);
}

export function saveServiceDocumentRule(
  category: string,
  documents: ServiceDocumentItem[],
): Promise<ServiceDocumentRule> {
  return apiFetch<ServiceDocumentRule>(`/api/v1/admin/service-document-rules/${encodeURIComponent(category)}`, {
    method: 'PUT',
    body: JSON.stringify({ documents }),
  });
}

// ---------- Dynamic Service Onboarding Form Builder ----------

export type ServiceFormFieldType =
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

export type FormFieldOption = { value: string; label: string };

export type FormFieldCondition = {
  fieldKey: string;
  operator: 'eq' | 'neq' | 'in' | 'truthy';
  value?: string | number | boolean | string[];
};

export type FormFieldFileConfig = {
  acceptedMime?: ('application/pdf' | 'image/jpeg' | 'image/png' | 'image/webp')[];
  maxSizeMb?: number;
  allowCamera?: boolean;
  allowGallery?: boolean;
  requiresDocNumber?: boolean;
  requiresExpiry?: boolean;
};

export type FormFieldValidation = {
  minLength?: number;
  maxLength?: number;
  min?: number;
  max?: number;
  pattern?: string;
  patternMessage?: string;
  noPastDate?: boolean;
};

export type ServiceFormFieldDef = {
  key: string;
  label: string;
  type: ServiceFormFieldType;
  required: boolean;
  order: number;
  placeholder?: string;
  helperText?: string;
  sharedKey?: string | null;
  options?: FormFieldOption[];
  fileConfig?: FormFieldFileConfig | null;
  validation?: FormFieldValidation | null;
  showWhen?: FormFieldCondition | null;
};

export type ServiceFormPhaseDef = {
  id: string;
  title: string;
  description?: string;
  order: number;
  kind: 'shared_kyc' | 'custom';
  fields: ServiceFormFieldDef[];
};

export type ServiceFormSchemaPayload = {
  title: string;
  subtitle: string;
  complianceNote: string;
  adminChecklist: string[];
  phases: ServiceFormPhaseDef[];
};

export type ServiceFormSchemaDto = ServiceFormSchemaPayload & {
  id?: string;
  category: string;
  version: number;
  status: 'draft' | 'published' | 'default';
  publishedAt?: string | null;
  updatedAt?: string | null;
};

export type AdminServiceFormDetail = {
  category: string;
  published: ServiceFormSchemaDto | null;
  draft: ServiceFormSchemaDto | null;
  defaultTemplate: ServiceFormSchemaDto | null;
  versions: Array<{
    id: string;
    version: number;
    status: string;
    phaseCount: number;
    fieldCount: number;
    publishedAt: string | null;
    updatedAt: string | null;
  }>;
};

export type AdminFormSubmissionItem = {
  id: string;
  branchId: string;
  branchName: string;
  enrollmentId: string;
  category: string;
  schemaVersion: number;
  schemaSnapshot: ServiceFormSchemaPayload;
  values: Record<string, unknown>;
  status: string;
  reviewNotes: string;
  reviewAttachmentId: string | null;
  reviewAttachmentDownloadUrl: string | null;
  submittedAt: string | null;
  reviewedAt: string | null;
  updatedAt: string | null;
};

export function fetchAdminServiceForm(category: string): Promise<AdminServiceFormDetail> {
  return apiFetch<AdminServiceFormDetail>(`/api/v1/admin/service-forms/${encodeURIComponent(category)}`);
}

export function saveAdminServiceFormDraft(
  category: string,
  payload: ServiceFormSchemaPayload,
): Promise<ServiceFormSchemaDto> {
  return apiFetch<ServiceFormSchemaDto>(`/api/v1/admin/service-forms/${encodeURIComponent(category)}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export function publishAdminServiceForm(category: string): Promise<ServiceFormSchemaDto> {
  return apiFetch<ServiceFormSchemaDto>(`/api/v1/admin/service-forms/${encodeURIComponent(category)}/publish`, {
    method: 'POST',
  });
}

export function seedAdminServiceFormDefaults(category: string): Promise<ServiceFormSchemaDto> {
  return apiFetch<ServiceFormSchemaDto>(`/api/v1/admin/service-forms/${encodeURIComponent(category)}/seed-defaults`, {
    method: 'POST',
  });
}

export function reviewAdminServiceFormSubmission(
  submissionId: string,
  payload: {
    decision: 'approved' | 'changes_requested' | 'rejected';
    reason?: string;
    attachmentId?: string | null;
  },
): Promise<{ id: string; status: string; reviewNotes: string; reviewAttachmentId: string | null; reviewedAt: string | null }> {
  return apiFetch(`/api/v1/admin/service-forms/submissions/${encodeURIComponent(submissionId)}/review`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function uploadAdminAttachment(file: File): Promise<{ id: string; downloadUrl: string }> {
  const mimeType = (['application/pdf', 'image/jpeg', 'image/png', 'image/webp'].includes(file.type)
    ? file.type
    : 'image/jpeg') as 'application/pdf' | 'image/jpeg' | 'image/png' | 'image/webp';
  const base64Data = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.readAsDataURL(file);
  });
  const intent = await apiFetch<{ id: string }>('/api/v1/attachments/intents', {
    method: 'POST',
    body: JSON.stringify({
      purpose: 'kyc',
      fileName: file.name || `review-${Date.now()}`,
      mimeType,
      sizeBytes: Math.max(1, file.size),
    }),
  });
  return apiFetch<{ id: string; downloadUrl: string }>(`/api/v1/attachments/${intent.id}/upload`, {
    method: 'POST',
    body: JSON.stringify({ base64Data }),
  });
}
