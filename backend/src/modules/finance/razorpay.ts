import crypto from 'node:crypto';

export type RazorpayConfig = {
  keyId: string;
  keySecret: string;
  webhookSecret?: string;
};

export function readRazorpayConfig(source: NodeJS.ProcessEnv = process.env): RazorpayConfig | null {
  const keyId = source.RAZORPAY_KEY_ID?.trim();
  const keySecret = source.RAZORPAY_KEY_SECRET?.trim();
  if (!keyId || !keySecret) return null;
  return {
    keyId,
    keySecret,
    webhookSecret: source.RAZORPAY_WEBHOOK_SECRET?.trim() || undefined,
  };
}

function basicAuth(config: RazorpayConfig): string {
  return `Basic ${Buffer.from(`${config.keyId}:${config.keySecret}`).toString('base64')}`;
}

export async function createRazorpayOrder(
  config: RazorpayConfig,
  payload: { amountMinor: number; currency: 'INR'; receipt: string; notes?: Record<string, string> },
): Promise<{ id: string; amount: number; currency: string; status: string }> {
  const res = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      Authorization: basicAuth(config),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount: payload.amountMinor,
      currency: payload.currency,
      receipt: payload.receipt,
      notes: payload.notes ?? {},
    }),
  });
  if (!res.ok) {
    throw new Error(`Razorpay order creation failed with HTTP ${res.status}`);
  }
  return (await res.json()) as { id: string; amount: number; currency: string; status: string };
}

export function verifyRazorpayPaymentSignature(opts: {
  orderId: string;
  paymentId: string;
  signature: string;
  keySecret: string;
}): boolean {
  const expected = crypto
    .createHmac('sha256', opts.keySecret)
    .update(`${opts.orderId}|${opts.paymentId}`)
    .digest('hex');
  const a = Buffer.from(expected, 'hex');
  const b = Buffer.from(opts.signature, 'hex');
  if (a.length === 0 || a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function verifyRazorpayWebhookSignature(opts: {
  rawBody: string | Buffer;
  signature: string;
  webhookSecret: string;
}): boolean {
  const expected = crypto
    .createHmac('sha256', opts.webhookSecret)
    .update(opts.rawBody)
    .digest('hex');
  const a = Buffer.from(expected, 'hex');
  const b = Buffer.from(opts.signature, 'hex');
  if (a.length === 0 || a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function createRazorpayRefund(
  config: RazorpayConfig,
  paymentId: string,
  amountMinor: number,
  notes?: Record<string, string>,
): Promise<{ id: string; status: string; amount: number }> {
  const res = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}/refund`, {
    method: 'POST',
    headers: {
      Authorization: basicAuth(config),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ amount: amountMinor, notes: notes ?? {} }),
  });
  if (!res.ok) {
    throw new Error(`Razorpay refund failed with HTTP ${res.status}`);
  }
  return (await res.json()) as { id: string; status: string; amount: number };
}
