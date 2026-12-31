import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.DOTENV_CONFIG_PATH = './__no_such_env_file__';

const { readSmsIndiaConfig } = await import('../dist/modules/identity/smsIndia.js');
const { resolveSafeStoragePath, saveLocalUpload, readLocalUpload } = await import('../dist/modules/records/storage.js');
const { verifyRazorpayPaymentSignature, verifyRazorpayWebhookSignature, readRazorpayConfig } = await import('../dist/modules/finance/razorpay.js');
const { readGoogleMapsKey } = await import('../dist/modules/platform/maps.js');

test('vendor config readers return null when env vars are unset', () => {
  assert.equal(readSmsIndiaConfig({}), null);
  assert.equal(readRazorpayConfig({}), null);
  assert.equal(readGoogleMapsKey({}), null);
  assert.deepEqual(
    readSmsIndiaConfig({ SMSINDIA_API_KEY: 'k', SMSINDIA_SENDER_ID: 'HH24IN' }),
    {
      apiKey: 'k',
      senderId: 'HH24IN',
      baseUrl: 'https://cloud.smsindiahub.in/api/mt/SendSMS',
      templateId: undefined,
    },
  );
});

test('local storage driver blocks path traversal, rejects bad MIME, and round-trips uploads', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'hh24-upload-'));
  try {
    assert.throws(() => resolveSafeStoragePath(dir, '../escape.pdf'));
    assert.throws(() => resolveSafeStoragePath(dir, 'sub/file.pdf'));
    await assert.rejects(() => saveLocalUpload({ rootDir: dir, mimeType: 'text/html', buffer: Buffer.from('<x>') }));

    const payload = Buffer.from('%PDF-1.4 sample');
    const saved = await saveLocalUpload({ rootDir: dir, mimeType: 'application/pdf', buffer: payload });
    assert.equal(saved.sizeBytes, payload.byteLength);
    const loaded = await readLocalUpload(saved.storageKey, dir);
    assert.deepEqual(loaded, payload);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test('Razorpay HMAC payment and webhook signature verification', () => {
  const secret = 'rzp_test_secret_123';
  const orderId = 'order_123';
  const paymentId = 'pay_456';
  const goodSig = crypto.createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest('hex');

  assert.equal(verifyRazorpayPaymentSignature({ orderId, paymentId, signature: goodSig, keySecret: secret }), true);
  assert.equal(verifyRazorpayPaymentSignature({ orderId, paymentId, signature: goodSig, keySecret: 'wrong' }), false);
  assert.equal(verifyRazorpayPaymentSignature({ orderId, paymentId, signature: 'bad', keySecret: secret }), false);

  const rawBody = JSON.stringify({ event: 'payment.captured' });
  const whSecret = 'whsec_789';
  const whSig = crypto.createHmac('sha256', whSecret).update(rawBody).digest('hex');
  assert.equal(verifyRazorpayWebhookSignature({ rawBody, signature: whSig, webhookSecret: whSecret }), true);
  assert.equal(verifyRazorpayWebhookSignature({ rawBody: rawBody + ' ', signature: whSig, webhookSecret: whSecret }), false);
});

test('Phase 6 wired vendor HTTP routes fail closed without auth or vendor keys', async () => {
  const { createApp } = await import('../dist/app.js');
  const server = http.createServer(createApp());
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    const port = server.address().port;
    const base = `http://127.0.0.1:${port}`;
    assert.equal((await fetch(`${base}/api/v1/attachments/507f1f77bcf86cd799439011/upload`, { method: 'POST' })).status, 401);
    assert.equal((await fetch(`${base}/api/v1/attachments/507f1f77bcf86cd799439011/download`)).status, 401);
    assert.equal((await fetch(`${base}/api/v1/payments/razorpay/verify`, { method: 'POST' })).status, 401);
    assert.equal((await fetch(`${base}/api/v1/webhooks/razorpay`, { method: 'POST' })).status, 501);
    assert.equal((await fetch(`${base}/api/v1/platform/maps/geocode?address=Vadodara`)).status, 401);
    assert.equal((await fetch(`${base}/api/v1/platform/maps/distance?origin=73.1,22.3&destination=73.2,22.3`)).status, 401);
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});
