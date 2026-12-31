import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { isUserApiConfigured, userApiFetch } from './api';

const USER_FCM_KEY = 'hh24.fcm_token.user';

export function getUserRtdbUrl(): string {
  return (process.env.EXPO_PUBLIC_FIREBASE_DATABASE_URL ?? '').replace(/\/+$/, '');
}

function getUserPlatform(): 'android' | 'ios' | 'web' {
  if (Platform.OS === 'ios') return 'ios';
  if (Platform.OS === 'web') return 'web';
  return 'android';
}

export async function getCachedUserFcmToken(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(USER_FCM_KEY);
  } catch {
    return null;
  }
}

export async function registerUserFcmToken(authToken: string, fcmToken: string): Promise<boolean> {
  if (!isUserApiConfigured() || !authToken || !fcmToken) return false;
  try {
    await userApiFetch<{ saved: boolean }>('/api/v1/auth/fcm-token', {
      method: 'POST',
      token: authToken,
      body: JSON.stringify({ token: fcmToken, platform: getUserPlatform() }),
    });
    await AsyncStorage.setItem(USER_FCM_KEY, fcmToken);
    return true;
  } catch {
    return false;
  }
}

export async function unregisterUserFcmToken(authToken?: string): Promise<string | null> {
  const cached = await getCachedUserFcmToken();
  try {
    if (isUserApiConfigured() && authToken) {
      await userApiFetch<void>('/api/v1/auth/fcm-token', {
        method: 'DELETE',
        token: authToken,
        ...(cached ? { body: JSON.stringify({ token: cached }) } : {}),
      });
    }
  } catch {
    // logout also clears session-bound tokens server-side
  } finally {
    await AsyncStorage.removeItem(USER_FCM_KEY).catch(() => {});
  }
  return cached;
}

export type LiveTrackingPoint = {
  riderId: string;
  lat: number;
  lng: number;
  heading: number | null;
  speedMps: number | null;
  distanceMeters: number | null;
  etaSeconds: number | null;
  updatedAt: string;
};

export function subscribeUserLiveTracking(
  bookingId: string,
  onUpdate: (point: LiveTrackingPoint | null) => void,
  intervalMs = 4_000,
): () => void {
  const base = getUserRtdbUrl();
  if (!base || !bookingId) return () => {};
  let stopped = false;

  const poll = async () => {
    try {
      const res = await fetch(`${base}/live_tracking/${encodeURIComponent(bookingId)}.json`);
      if (!res.ok || stopped) return;
      const data = (await res.json()) as LiveTrackingPoint | null;
      if (!stopped) onUpdate(data && typeof data.lat === 'number' ? data : null);
    } catch {
      // ignore transient network errors
    }
  };

  void poll();
  const timer = setInterval(() => void poll(), intervalMs);
  return () => {
    stopped = true;
    clearInterval(timer);
  };
}
