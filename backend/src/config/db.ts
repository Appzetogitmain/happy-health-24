import mongoose from 'mongoose';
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

export async function connectDatabase(): Promise<void> {
  mongoose.set('strictQuery', true);

  mongoose.connection.on('connected', () => {
    console.log('[mongo] Connected to MongoDB');
  });

  mongoose.connection.on('error', err => {
    console.error('[mongo] Connection error:', err.message);
  });

  mongoose.connection.on('disconnected', () => {
    console.warn('[mongo] Disconnected from MongoDB');
  });

  await mongoose.connect(env.MONGODB_URI, {
    serverSelectionTimeoutMS: 5000,
  });
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}
