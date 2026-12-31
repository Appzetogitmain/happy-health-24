import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { deleteFcmTokenApi, isMobileApiConfigured, registerFcmTokenApi } from './api';

const FCM_KEY_PREFIX = 'hh24.fcm_token.';

export function getFirebaseRtdbUrl(): string {
  return (process.env.EXPO_PUBLIC_FIREBASE_DATABASE_URL ?? '').replace(/\/+$/, '');
}

export function getMobilePlatform(): 'android' | 'ios' | 'web' {
  if (Platform.OS === 'ios') return 'ios';
  if (Platform.OS === 'web') return 'web';
  return 'android';
}

export async function getCachedFcmToken(scope: 'partner' | 'rider'): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(`${FCM_KEY_PREFIX}${scope}`);
  } catch {
    return null;
  }
}

export async function saveAndRegisterFcmToken(
  scope: 'partner' | 'rider',
  authToken: string,
  fcmToken: string,
): Promise<boolean> {
  if (!isMobileApiConfigured() || !authToken || !fcmToken) return false;
  try {
    await registerFcmTokenApi(authToken, fcmToken, getMobilePlatform());
    await AsyncStorage.setItem(`${FCM_KEY_PREFIX}${scope}`, fcmToken);
    return true;
  } catch {
    return false;
  }
}

export async function removeAndUnregisterFcmToken(
  scope: 'partner' | 'rider',
  authToken?: string,
): Promise<string | null> {
  const cached = await getCachedFcmToken(scope);
  try {
    if (isMobileApiConfigured() && authToken) {
      await deleteFcmTokenApi(authToken, cached ?? undefined);
    }
  } catch {
    // logout also deletes all session-bound tokens on the backend
  } finally {
    await AsyncStorage.removeItem(`${FCM_KEY_PREFIX}${scope}`).catch(() => {});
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

/** Subscribes to Firebase Realtime Database over REST (works in Expo Go, iOS, Android, and Web). */
export function subscribeRtdbTracking(
  bookingId: string,
  onUpdate: (point: LiveTrackingPoint | null) => void,
  intervalMs = 4_000,
): () => void {
  const base = getFirebaseRtdbUrl();
  if (!base || !bookingId) return () => {};
  let stopped = false;

  const poll = async () => {
    try {
      const res = await fetch(`${base}/live_tracking/${encodeURIComponent(bookingId)}.json`);
      if (!res.ok || stopped) return;
      const data = (await res.json()) as LiveTrackingPoint | null;
      if (!stopped) onUpdate(data && typeof data.lat === 'number' ? data : null);
    } catch {
      // keep last known point on transient network drop
    }
  };

  void poll();
  const timer = setInterval(() => void poll(), intervalMs);
  return () => {
    stopped = true;
    clearInterval(timer);
  };
}
