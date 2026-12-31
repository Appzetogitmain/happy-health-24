import { env } from '../../config/env.js';
import { HttpError } from '../../middleware/errorHandler.js';
import type { ActorContext } from '../../shared/contracts.js';
import { createSmsIndiaAdapter, readSmsIndiaConfig } from './smsIndia.js';

export type OtpDeliveryMessage = {
  destination: string;
  code: string;
  actorContext: ActorContext;
  purpose: 'login' | 'password_reset';
  expiresInSeconds: number;
};

export interface OtpDeliveryAdapter {
  sendOtp(message: OtpDeliveryMessage): Promise<void>;
}

const unconfiguredAdapter: OtpDeliveryAdapter = {
  async sendOtp() {
    throw new HttpError(
      501,
      'OTP delivery provider is not configured',
      undefined,
      'NOT_CONFIGURED',
    );
  },
};

let activeAdapter: OtpDeliveryAdapter = unconfiguredAdapter;

export function setOtpDeliveryAdapter(adapter: OtpDeliveryAdapter | null): void {
  if (env.isProduction && adapter !== null && adapter !== unconfiguredAdapter) {
    throw new Error('Cannot override OTP adapter dynamically in production');
  }
  activeAdapter = adapter ?? unconfiguredAdapter;
}

export function isOtpDeliveryConfigured(): boolean {
  return activeAdapter !== unconfiguredAdapter;
}

export function bootstrapOtpAdapter(): 'smsindia' | null {
  const cfg = readSmsIndiaConfig();
  if (!cfg) return null;
  activeAdapter = createSmsIndiaAdapter(cfg);
  return 'smsindia';
}

export async function deliverOtp(message: OtpDeliveryMessage): Promise<void> {
  await activeAdapter.sendOtp(message);
}

// Dev/test-only capture sink; never enabled in production.
const capturedOtps: OtpDeliveryMessage[] = [];

export function enableTestOtpSink(): void {
  if (env.isProduction) {
    throw new Error('Test OTP sink is forbidden in production');
  }
  activeAdapter = {
    async sendOtp(message) {
      capturedOtps.push(message);
      if (capturedOtps.length > 100) {
        capturedOtps.shift();
      }
    },
  };
}

export function getCapturedOtps(): readonly OtpDeliveryMessage[] {
  return capturedOtps;
}

export function clearCapturedOtps(): void {
  capturedOtps.length = 0;
}
