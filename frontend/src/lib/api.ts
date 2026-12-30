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
  return API_BASE.length > 0;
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

export function logoutSession(): Promise<void> {
  return apiFetch<void>('/api/v1/auth/sessions/logout', { method: 'POST' });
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

export function fetchHealth(signal?: AbortSignal): Promise<HealthResponse> {
  return apiFetch<HealthResponse>('/api/v1/health', { signal });
}

export function fetchPlatformConfig(signal?: AbortSignal): Promise<PlatformConfig> {
  return apiFetch<PlatformConfig>('/api/v1/platform/config', { signal });
}
