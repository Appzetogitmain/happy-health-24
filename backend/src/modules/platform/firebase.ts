import { cert, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getDatabase } from 'firebase-admin/database';
import { getMessaging } from 'firebase-admin/messaging';

export type FirebaseEnvConfig = {
  projectId: string;
  clientEmail: string;
  privateKey: string;
  databaseURL?: string;
};

export function readFirebaseConfig(source: NodeJS.ProcessEnv = process.env): FirebaseEnvConfig | null {
  const projectId = source.FIREBASE_PROJECT_ID?.trim();
  const clientEmail = source.FIREBASE_CLIENT_EMAIL?.trim();
  const rawKey = source.FIREBASE_PRIVATE_KEY?.trim();
  if (!projectId || !clientEmail || !rawKey) return null;
  const privateKey = rawKey.replace(/^"|"$/g, '').replace(/\\n/g, '\n');
  return {
    projectId,
    clientEmail,
    privateKey,
    databaseURL: source.FIREBASE_DATABASE_URL?.trim() || undefined,
  };
}

let cachedApp: App | null | undefined;

export function getFirebaseApp(): App | null {
  if (cachedApp !== undefined) return cachedApp;
  const cfg = readFirebaseConfig();
  if (!cfg) {
    cachedApp = null;
    return null;
  }
  const existing = getApps();
  if (existing.length > 0 && existing[0]) {
    cachedApp = existing[0];
    return cachedApp;
  }
  cachedApp = initializeApp({
    credential: cert({
      projectId: cfg.projectId,
      clientEmail: cfg.clientEmail,
      privateKey: cfg.privateKey,
    }),
    ...(cfg.databaseURL ? { databaseURL: cfg.databaseURL } : {}),
  });
  return cachedApp;
}

export function isFirebaseConfigured(): boolean {
  return readFirebaseConfig() !== null;
}

export type FcmPayload = {
  title: string;
  body: string;
  data?: Record<string, string>;
};

const INVALID_TOKEN_CODES = new Set([
  'messaging/registration-token-not-registered',
  'messaging/invalid-registration-token',
  'messaging/mismatched-credential',
]);

export async function sendFcmMulticast(
  tokens: string[],
  payload: FcmPayload,
): Promise<{ sentCount: number; failedCount: number; invalidTokens: string[] }> {
  const uniqueTokens = [...new Set(tokens.filter(Boolean))];
  if (uniqueTokens.length === 0) {
    return { sentCount: 0, failedCount: 0, invalidTokens: [] };
  }
  const app = getFirebaseApp();
  if (!app) {
    return { sentCount: 0, failedCount: uniqueTokens.length, invalidTokens: [] };
  }

  const messaging = getMessaging(app);
  let sentCount = 0;
  let failedCount = 0;
  const invalidTokens: string[] = [];

  // FCM multicast accepts max 500 tokens per batch.
  for (let i = 0; i < uniqueTokens.length; i += 500) {
    const batch = uniqueTokens.slice(i, i + 500);
    const res = await messaging.sendEachForMulticast({
      tokens: batch,
      notification: { title: payload.title, body: payload.body },
      data: payload.data ?? {},
      android: { priority: 'high' },
      webpush: {
        notification: {
          title: payload.title,
          body: payload.body,
          icon: '/favicon.ico',
        },
      },
    });
    sentCount += res.successCount;
    failedCount += res.failureCount;
    res.responses.forEach((resp, idx) => {
      if (!resp.success && resp.error?.code && INVALID_TOKEN_CODES.has(resp.error.code)) {
        const badToken = batch[idx];
        if (badToken) invalidTokens.push(badToken);
      }
    });
  }

  return { sentCount, failedCount, invalidTokens };
}

export async function writeRtdbTracking(rtdbPath: string, data: Record<string, unknown>): Promise<boolean> {
  const app = getFirebaseApp();
  const cfg = readFirebaseConfig();
  if (!app || !cfg?.databaseURL) return false;
  await getDatabase(app).ref(rtdbPath).set(data);
  return true;
}

export async function removeRtdbTracking(rtdbPath: string): Promise<boolean> {
  const app = getFirebaseApp();
  const cfg = readFirebaseConfig();
  if (!app || !cfg?.databaseURL) return false;
  await getDatabase(app).ref(rtdbPath).remove();
  return true;
}
