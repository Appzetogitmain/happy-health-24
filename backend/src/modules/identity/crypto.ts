import crypto from 'node:crypto';
import { promisify } from 'node:util';
import { env } from '../../config/env.js';

const scrypt = promisify(crypto.scrypt);
const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const SCRYPT_KEYLEN = 64;

let fallbackOtpSecret: string | null = null;

function getOtpSecret(): string {
  if (env.OTP_HASH_SECRET && env.OTP_HASH_SECRET.length >= 16) {
    return env.OTP_HASH_SECRET;
  }
  if (env.isProduction) {
    throw new Error('OTP_HASH_SECRET is required in production');
  }
  if (!fallbackOtpSecret) {
    fallbackOtpSecret = crypto.randomBytes(32).toString('hex');
  }
  return fallbackOtpSecret;
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = (await scrypt(password, salt, SCRYPT_KEYLEN)) as Buffer;
  return `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt}$${derived.toString('hex')}`;
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.split('$');
  if (parts.length !== 6 || parts[0] !== 'scrypt') {
    return false;
  }
  const salt = parts[4];
  const expectedHex = parts[5];
  if (!salt || !expectedHex) {
    return false;
  }
  const expected = Buffer.from(expectedHex, 'hex');
  if (expected.length !== SCRYPT_KEYLEN) {
    return false;
  }
  const derived = (await scrypt(password, salt, SCRYPT_KEYLEN)) as Buffer;
  return crypto.timingSafeEqual(expected, derived);
}

// Precomputed dummy scrypt hash to keep timing closer when account lookup misses.
let dummyHashPromise: Promise<string> | null = null;
export async function consumeDummyPasswordCheck(password: string): Promise<void> {
  dummyHashPromise ??= hashPassword(crypto.randomBytes(16).toString('hex'));
  await verifyPassword(password, await dummyHashPromise);
}

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString('base64url');
}

export function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function generateOtpCode(): string {
  // shortcut: fixed dev OTP 123456 only when SMSIndia isn't configured in development.
  if (env.NODE_ENV === 'development' && !(process.env.SMSINDIA_API_KEY && process.env.SMSINDIA_SENDER_ID)) {
    return '123456';
  }
  return crypto.randomInt(0, 1_000_000).toString().padStart(6, '0');
}

export function hashOtpCode(challengeScope: string, code: string): string {
  return crypto
    .createHmac('sha256', getOtpSecret())
    .update(`${challengeScope}:${code}`)
    .digest('hex');
}

export function verifyOtpCode(challengeScope: string, code: string, expectedHash: string): boolean {
  const actual = Buffer.from(hashOtpCode(challengeScope, code), 'hex');
  const expected = Buffer.from(expectedHash, 'hex');
  if (actual.length !== expected.length) {
    return false;
  }
  return crypto.timingSafeEqual(actual, expected);
}

export function normalizePhone(raw: string): string | null {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 10) {
    return `+91${digits}`;
  }
  if (digits.length >= 11 && digits.length <= 15) {
    return `+${digits}`;
  }
  return null;
}

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}
