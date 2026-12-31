import mongoose, { type ClientSession } from 'mongoose';
import { env } from './env.js';

export type DatabaseState = 'connected' | 'connecting' | 'disconnecting' | 'disconnected';

const STATE_MAP: Record<number, DatabaseState> = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

export function getDatabaseState(): DatabaseState {
  return STATE_MAP[mongoose.connection.readyState] ?? 'disconnected';
}

let pendingConnect: Promise<typeof mongoose> | null = null;

export async function connectDatabase(uri: string = env.MONGODB_URI): Promise<void> {
  if (mongoose.connection.readyState === 1) {
    return;
  }
  if (pendingConnect) {
    await pendingConnect;
    return;
  }

  mongoose.set('strictQuery', true);
  mongoose.set('autoIndex', !env.isProduction);

  if (mongoose.connection.listenerCount('connected') === 0) {
    mongoose.connection.on('connected', () => {
      if (!env.isTest) {
        console.log('[mongo] Connected to MongoDB');
      }
    });

    mongoose.connection.on('error', err => {
      console.error('[mongo] Connection error:', err.message);
    });

    mongoose.connection.on('disconnected', () => {
      if (!env.isTest) {
        console.warn('[mongo] Disconnected from MongoDB');
      }
    });
  }

  pendingConnect = mongoose
    .connect(uri, {
      serverSelectionTimeoutMS: 5000,
    })
    .finally(() => {
      pendingConnect = null;
    });
  await pendingConnect;
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

export async function withTransaction<T>(fn: (session: ClientSession) => Promise<T>): Promise<T> {
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(async () => fn(session));
  } finally {
    await session.endSession();
  }
}
