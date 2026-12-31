import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

export const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

export function getUploadRoot(source: NodeJS.ProcessEnv = process.env): string {
  const configured = source.UPLOAD_DIR?.trim();
  if (configured) {
    return path.resolve(configured);
  }
  // shortcut: Vercel filesystem is read-only outside /tmp (ephemeral); switch to S3/R2/Blob for persistent uploads.
  if (source.VERCEL) {
    return path.join(os.tmpdir(), 'happyhealth24-uploads');
  }
  return path.resolve(path.join(process.cwd(), 'storage', 'uploads'));
}

export function resolveSafeStoragePath(rootDir: string, storageKey: string): string {
  if (!/^[a-f0-9-]+\.[a-z0-9]+$/i.test(storageKey)) {
    throw new Error('Invalid storage key format');
  }
  const resolvedRoot = path.resolve(rootDir);
  const fullPath = path.resolve(resolvedRoot, storageKey);
  if (!fullPath.startsWith(resolvedRoot + path.sep)) {
    throw new Error('Storage path traversal blocked');
  }
  return fullPath;
}

const MIME_EXT: Record<string, string> = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

export async function saveLocalUpload(opts: {
  rootDir?: string;
  mimeType: string;
  buffer: Buffer;
}): Promise<{ storageKey: string; sizeBytes: number; sha256: string }> {
  if (!ALLOWED_MIME_TYPES.has(opts.mimeType)) {
    throw new Error(`Unsupported file type: ${opts.mimeType}`);
  }
  if (opts.buffer.byteLength === 0 || opts.buffer.byteLength > MAX_UPLOAD_BYTES) {
    throw new Error('File size exceeds allowed limit');
  }
  const rootDir = opts.rootDir ?? getUploadRoot();
  await fs.mkdir(rootDir, { recursive: true });
  const ext = MIME_EXT[opts.mimeType] ?? 'bin';
  const storageKey = `${crypto.randomUUID()}.${ext}`;
  const fullPath = resolveSafeStoragePath(rootDir, storageKey);
  await fs.writeFile(fullPath, opts.buffer, { flag: 'wx' });
  const sha256 = crypto.createHash('sha256').update(opts.buffer).digest('hex');
  return { storageKey, sizeBytes: opts.buffer.byteLength, sha256 };
}

export async function readLocalUpload(storageKey: string, rootDir?: string): Promise<Buffer> {
  const fullPath = resolveSafeStoragePath(rootDir ?? getUploadRoot(), storageKey);
  return fs.readFile(fullPath);
}
