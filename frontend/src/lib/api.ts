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

export type PlatformConfig = {
  name: string;
  apiVersion: string;
  features: {
    webLiveTrackingEnabled: boolean;
  };
  source: 'database' | 'env';
};

const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '');

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...init?.headers,
    },
    ...init,
  });

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const body = (await response.json()) as { error?: string };
      if (body.error) {
        message = body.error;
      }
    } catch {
      // keep default message
    }
    throw new Error(message);
  }

  return (await response.json()) as T;
}

export function fetchHealth(signal?: AbortSignal): Promise<HealthResponse> {
  return apiFetch<HealthResponse>('/api/v1/health', { signal });
}

export function fetchPlatformConfig(signal?: AbortSignal): Promise<PlatformConfig> {
  return apiFetch<PlatformConfig>('/api/v1/platform/config', { signal });
}
