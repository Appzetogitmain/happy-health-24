import assert from 'node:assert/strict';
import http from 'node:http';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.DOTENV_CONFIG_PATH = './__no_such_env_file__';
process.env.HEALTH_DATA_ENCRYPTION_KEY = '11'.repeat(32);

const { decryptField, encryptField, isEncryptedEnvelope } = await import(
  '../dist/shared/encryption.js'
);
const { isBranchAllowed } = await import('../dist/modules/identity/auth.middleware.js');
const { computeBackoffMs } = await import('../dist/entry/worker.js');

test('AES-256-GCM field encryption round-trips and detects tampering', () => {
  const secret = 'Patient allergy: penicillin';
  const enc = encryptField(secret);
  assert.equal(isEncryptedEnvelope(enc), true);
  assert.equal(enc.includes('penicillin'), false);
  assert.equal(decryptField(enc), secret);
  // Plain legacy text passes through unchanged.
  assert.equal(decryptField('unencrypted legacy'), 'unencrypted legacy');

  // Tampering with ciphertext must throw authentication error.
  const parts = enc.split(':');
  parts[3] = Buffer.from('tampered').toString('base64');
  assert.throws(() => decryptField(parts.join(':')));
});

test('isBranchAllowed enforces branch scoping for non-owner staff', () => {
  assert.equal(isBranchAllowed({ role: 'owner', branchIds: ['b1'] }, 'b2'), true);
  assert.equal(isBranchAllowed({ role: 'manager', branchIds: [] }, 'b2'), true);
  assert.equal(isBranchAllowed({ role: 'manager', branchIds: ['b1'] }, 'b1'), true);
  assert.equal(isBranchAllowed({ role: 'manager', branchIds: ['b1'] }, 'b2'), false);
});

test('worker backoff scales exponentially and caps at 15 minutes', () => {
  assert.ok(computeBackoffMs(1) < computeBackoffMs(3));
  assert.equal(computeBackoffMs(50), 60_000 * 15);
});

test('new P1 and P3 protected endpoints fail closed with 401 when unauthenticated', async () => {
  const { createApp } = await import('../dist/app.js');
  const server = http.createServer(createApp());
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const id = '507f1f77bcf86cd799439011';
  try {
    const port = server.address().port;
    const checks = [
      ['DELETE', `/api/v1/me/sessions/${id}`],
      ['GET', '/api/v1/records?patientId=' + id],
      ['GET', '/api/v1/record-grants'],
      ['GET', '/api/v1/providers/orgs'],
      ['GET', '/api/v1/bookings'],
      ['GET', `/api/v1/bookings/${id}`],
      ['GET', '/api/v1/rider/jobs'],
      ['POST', `/api/v1/rider/cod/${id}/collect`],
      ['GET', '/api/v1/appointments'],
      ['GET', '/api/v1/sos'],
      ['GET', '/api/v1/admin/cases'],
      ['GET', '/api/v1/admin/content'],
      ['GET', '/api/v1/admin/outbox/failed'],
      ['POST', '/api/v1/admin/outbox/evt-1/retry'],
      ['POST', `/api/v1/providers/orgs/${id}/cod/${id}/confirm-receipt`],
      ['POST', `/api/v1/admin/finance/refunds/${id}/settle`],
      ['GET', '/api/v1/admin/finance/obligations'],
      ['POST', `/api/v1/providers/orgs/${id}/jobs/${id}/reassign`],
      ['GET', '/api/v1/pharmacy/orders'],
      ['GET', '/api/v1/lab/orders'],
      ['POST', `/api/v1/lab/orders/${id}/recollection`],
      ['GET', '/api/v1/trips'],
      ['GET', '/api/v1/admin/policies/pricing'],
      ['GET', '/api/v1/admin/privacy-requests'],
      ['POST', `/api/v1/admin/privacy-requests/${id}/resolve`],
      ['GET', `/api/v1/bookings/${id}/invoice`],
      ['PATCH', `/api/v1/providers/orgs/${id}/offerings/${id}`],
      ['GET', '/api/v1/pharmacy/quotes'],
      ['POST', '/api/v1/pharmacy/quotes'],
    ];
    for (const [method, path] of checks) {
      const res = await fetch(`http://127.0.0.1:${port}${path}`, { method });
      assert.equal(res.status, 401, `${method} ${path} must return 401`);
    }
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});
