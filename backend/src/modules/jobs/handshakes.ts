import crypto from 'node:crypto';
import { hashOtpCode, verifyOtpCode } from '../identity/crypto.js';

export function generateHandshakeCode(): string {
  return crypto.randomInt(0, 10_000).toString().padStart(4, '0');
}

export function handshakeScope(jobId: string, stageId: string, assignmentVersion: number): string {
  return `handshake:${jobId}:${stageId}:v${assignmentVersion}`;
}

export function hashHandshakeCode(
  jobId: string,
  stageId: string,
  assignmentVersion: number,
  code: string,
): string {
  return hashOtpCode(handshakeScope(jobId, stageId, assignmentVersion), code);
}

export function verifyHandshakeCode(
  jobId: string,
  stageId: string,
  assignmentVersion: number,
  code: string,
  expectedHash: string,
): boolean {
  return verifyOtpCode(handshakeScope(jobId, stageId, assignmentVersion), code, expectedHash);
}

const JOB_TRANSITIONS: Record<string, readonly string[]> = {
  offered: ['accepted', 'declined', 'expired', 'reassigned', 'cancelled'],
  accepted: ['in_progress', 'reassigned', 'cancelled'],
  in_progress: ['completed', 'reassigned'],
  completed: [],
  declined: ['reassigned'],
  expired: ['reassigned'],
  reassigned: [],
  cancelled: [],
};

export function canTransitionJob(from: string, to: string): boolean {
  return JOB_TRANSITIONS[from]?.includes(to) ?? false;
}

// D12 confirmed: pharmacy pickup code is held by pharmacy and verified by rider.
export const PHARMACY_PICKUP_HANDSHAKE = {
  issuerContext: 'partner' as const,
  verifierContext: 'rider' as const,
};
