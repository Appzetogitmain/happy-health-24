import { getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { getDatabase, onValue, ref, type Database } from 'firebase/database';
import { getMessaging, getToken, isSupported, onMessage, type Messaging } from 'firebase/messaging';
import { deleteFcmToken, registerFcmToken } from './api';

const FCM_CACHE_KEY = 'hh24_admin_fcm_token';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY ?? '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ?? '',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID ?? '',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET ?? '',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID ?? '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID ?? '',
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID ?? '',
  databaseURL: import.meta.env.VITE_FIREBASE_DATABASE_URL ?? '',
};

const VAPID_KEY = import.meta.env.VITE_FIREBASE_VAPID_KEY ?? '';

export function isFirebaseWebConfigured(): boolean {
  return Boolean(firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.messagingSenderId && firebaseConfig.appId);
}

let cachedApp: FirebaseApp | null = null;
function getFirebaseApp(): FirebaseApp | null {
  if (!isFirebaseWebConfigured()) return null;
  if (cachedApp) return cachedApp;
  cachedApp = getApps()[0] ?? initializeApp(firebaseConfig);
  return cachedApp;
}

async function getWebMessaging(): Promise<Messaging | null> {
  const app = getFirebaseApp();
  if (!app || typeof window === 'undefined') return null;
  const supported = await isSupported().catch(() => false);
  if (!supported) return null;
  return getMessaging(app);
}

export function getCachedAdminFcmToken(): string | null {
  try {
    return localStorage.getItem(FCM_CACHE_KEY);
  } catch {
    return null;
  }
}

export async function registerAdminFcmToken(): Promise<string | null> {
  if (!VAPID_KEY || typeof Notification === 'undefined') return null;
  try {
    const perm = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
    if (perm !== 'granted') return null;
    const messaging = await getWebMessaging();
    if (!messaging) return null;
    const registration =
      'serviceWorker' in navigator
        ? await navigator.serviceWorker.register('/firebase-messaging-sw.js').catch(() => undefined)
        : undefined;
    const token = await getToken(messaging, {
      vapidKey: VAPID_KEY,
      ...(registration ? { serviceWorkerRegistration: registration } : {}),
    });
    if (!token) return null;
    localStorage.setItem(FCM_CACHE_KEY, token);
    await registerFcmToken(token, 'web');
    return token;
  } catch {
    return null;
  }
}

export async function unregisterAdminFcmToken(): Promise<void> {
  const token = getCachedAdminFcmToken();
  try {
    await deleteFcmToken(token ?? undefined);
  } catch {
    // best effort cleanup; logout also deletes session-bound tokens on backend
  } finally {
    try {
      localStorage.removeItem(FCM_CACHE_KEY);
    } catch {
      // ignore storage errors
    }
  }
}

export async function subscribeAdminForegroundPush(
  handler: (payload: { title?: string; body?: string; data?: Record<string, string> }) => void,
): Promise<(() => void) | null> {
  const messaging = await getWebMessaging();
  if (!messaging) return null;
  return onMessage(messaging, msg => {
    handler({
      title: msg.notification?.title,
      body: msg.notification?.body,
      data: msg.data,
    });
  });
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

let cachedDb: Database | null = null;
export function subscribeLiveTracking(
  bookingId: string,
  onUpdate: (point: LiveTrackingPoint | null) => void,
): (() => void) | null {
  const app = getFirebaseApp();
  if (!app || !firebaseConfig.databaseURL) return null;
  cachedDb ??= getDatabase(app);
  const trackingRef = ref(cachedDb, `live_tracking/${bookingId}`);
  return onValue(trackingRef, snap => {
    onUpdate(snap.exists() ? (snap.val() as LiveTrackingPoint) : null);
  });
}
