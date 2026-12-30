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

export function fetchOfferings(category: 'doctor' | 'pharmacy' | 'laboratory' | 'ambulance') {
  return userApiFetch<{
    items: Array<{ id: string; organizationId: string; branchId: string; enrollmentId: string; title: string; priceMinor: number; currency: string }>;
  }>(`/api/v1/offerings?category=${category}`);
}

export function fetchPatients(token: string) {
  return userApiFetch<{ items: Array<{ id: string; kind: string; fullName: string; dob: string | null; gender: string }> }>(
    '/api/v1/patients',
    { token },
  );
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

export function createBookingQuote(
  token: string,
  payload: { patientId: string; enrollmentId: string; items: Array<{ offeringId: string; qty: number }> },
) {
  return userApiFetch<{ id: string; totalMinor: number; currency: string; expiresAt: string }>(
    '/api/v1/booking-quotes',
    { method: 'POST', token, body: JSON.stringify(payload) },
  );
}

export function createBooking(token: string, quoteId: string, idempotencyKey?: string) {
  return userApiFetch<{ id: string; displayRef: string; status: string; paymentStatus: string }>(
    '/api/v1/bookings',
    { method: 'POST', token, body: JSON.stringify({ quoteId, ...(idempotencyKey ? { idempotencyKey } : {}) }) },
  );
}

export function openSosIncident(token: string, patientId: string, coordinates?: [number, number]) {
  return userApiFetch<{ id: string; status: string; recipientCount: number; externalDeliveryStatus: string }>(
    '/api/v1/sos',
    { method: 'POST', token, body: JSON.stringify({ patientId, ...(coordinates ? { coordinates } : {}) }) },
  );
}
