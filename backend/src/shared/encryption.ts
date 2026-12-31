import crypto from 'node:crypto';
import { env } from '../config/env.js';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;
const VERSION = 'v1';

function parseKey(raw: string): Buffer {
  if (/^[a-fA-F0-9]{64}$/.test(raw)) {
    return Buffer.from(raw, 'hex');
  }
  const buf = Buffer.from(raw, 'base64');
  if (buf.length === 32) {
    return buf;
  }
  throw new Error('HEALTH_DATA_ENCRYPTION_KEY must be 32 bytes (64 hex chars or base64)');
}

let cachedKey: { raw: string; key: Buffer } | null = null;

function getActiveKey(): Buffer {
  const raw = env.HEALTH_DATA_ENCRYPTION_KEY;
  if (!raw) {
    if (env.isProduction) {
      throw new Error('HEALTH_DATA_ENCRYPTION_KEY is required in production');
    }
    // shortcut: ephemeral dev-only key when unset outside production; set a persistent key for cross-restart reads.
    if (!cachedKey) {
      cachedKey = { raw: '__ephemeral__', key: crypto.randomBytes(32) };
    }
    return cachedKey.key;
  }
  if (!cachedKey || cachedKey.raw !== raw) {
    cachedKey = { raw, key: parseKey(raw) };
  }
  return cachedKey.key;
}

function getKeyByVersion(version: string): Buffer | null {
  if (version === VERSION && env.HEALTH_DATA_ENCRYPTION_KEY) {
    return parseKey(env.HEALTH_DATA_ENCRYPTION_KEY);
  }
  const previous = process.env.HEALTH_DATA_ENCRYPTION_KEYS_PREVIOUS;
  if (previous) {
    for (const pair of previous.split(',')) {
      const [ver, keyStr] = pair.split(':').map(s => s.trim());
      if (ver === version && keyStr) {
        return parseKey(keyStr);
      }
    }
  }
  return version === VERSION ? getActiveKey() : null;
}

export function isEncryptedEnvelope(value: string): boolean {
  const parts = value.split(':');
  return parts.length === 4 && /^v\d+$/.test(parts[0] ?? '');
}

export function encryptField(plaintext: string): string {
  if (!plaintext) return plaintext;
  const key = getActiveKey();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${VERSION}:${iv.toString('base64')}:${tag.toString('base64')}:${ciphertext.toString('base64')}`;
}

export function decryptField(value: string): string {
  if (!value || !isEncryptedEnvelope(value)) return value;
  const [version, ivB64, tagB64, ctB64] = value.split(':');
  const key = getKeyByVersion(version!);
  if (!key || !ivB64 || !tagB64 || !ctB64) {
    throw new Error(`Unable to decrypt field envelope version ${version}`);
  }
  const decipher = crypto.createDecipheriv(ALGORITHM, key, Buffer.from(ivB64, 'base64'));
  decipher.setAuthTag(Buffer.from(tagB64, 'base64'));
  return Buffer.concat([decipher.update(Buffer.from(ctB64, 'base64')), decipher.final()]).toString('utf8');
}
