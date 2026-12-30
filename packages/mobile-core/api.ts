export type ApiErrorInfo = {
  status: number;
  message: string;
  code?: string;
  requestId?: string;
};

export class MobileApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly requestId?: string;

  constructor(info: ApiErrorInfo) {
    super(info.message);
    this.status = info.status;
    this.code = info.code;
    this.requestId = info.requestId;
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
      let requestId = response.headers.get('x-request-id') ?? undefined;
      try {
        const body = (await response.json()) as { error?: string; code?: string; requestId?: string };
        if (body.error) message = body.error;
        code = body.code;
        requestId = body.requestId ?? requestId;
      } catch {
        // keep default message
      }
      throw new MobileApiError({ status: response.status, message, code, requestId });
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

export function requestOtpChallenge(context: 'patient' | 'partner', phone: string): Promise<OtpChallengeResponse> {
  return mobileApiFetch<OtpChallengeResponse>('/api/v1/auth/challenges', {
    method: 'POST',
    body: JSON.stringify({ context, phone }),
  });
}

export function verifyOtpSession(challengeId: string, code: string): Promise<OtpSessionResponse> {
  return mobileApiFetch<OtpSessionResponse>('/api/v1/auth/sessions/otp', {
    method: 'POST',
    body: JSON.stringify({ challengeId, code, clientType: 'mobile' }),
  });
}

export function logoutMobileSession(token: string): Promise<void> {
  return mobileApiFetch<void>('/api/v1/auth/sessions/logout', { method: 'POST', token });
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

export function createProviderOrgApi(token: string, legalName: string, displayName: string) {
  return mobileApiFetch<{ id: string; legalName: string; displayName: string; status: string }>(
    '/api/v1/providers/orgs',
    { method: 'POST', token, body: JSON.stringify({ legalName, displayName }) },
  );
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
