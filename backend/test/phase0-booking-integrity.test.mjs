import assert from 'node:assert/strict';
import http from 'node:http';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.DOTENV_CONFIG_PATH = './__no_such_env_file__';

const { canTransitionJob } = await import('../dist/modules/jobs/handshakes.js');
const { computePartnerPayableMinor } = await import('../dist/modules/finance/ledger.js');
const { FinancialObligation } = await import('../dist/modules/finance/finance.model.js');
const { Job } = await import('../dist/modules/jobs/jobs.model.js');

test('job cancellation transitions and schemas support cancelled and voided states', () => {
  assert.equal(canTransitionJob('offered', 'cancelled'), true);
  assert.equal(canTransitionJob('accepted', 'cancelled'), true);
  assert.equal(canTransitionJob('in_progress', 'cancelled'), false);
  assert.equal(canTransitionJob('cancelled', 'accepted'), false);
  assert.equal(canTransitionJob('completed', 'cancelled'), false);

  assert.ok(Job.schema.path('status').enumValues.includes('cancelled'));
  assert.ok(FinancialObligation.schema.path('status').enumValues.includes('voided'));
});

test('computePartnerPayableMinor deducts platform fee and tax and clamps at zero', () => {
  assert.equal(
    computePartnerPayableMinor({ totalMinor: 120_000, platformFeeMinor: 5_000, taxMinor: 15_000 }),
    100_000,
  );
  assert.equal(
    computePartnerPayableMinor({ totalMinor: 10_000, platformFeeMinor: 8_000, taxMinor: 5_000 }),
    0,
  );
});

test('POST /api/v1/lab/orders is mounted and fails closed without auth', async () => {
  const { createApp } = await import('../dist/app.js');
  const server = http.createServer(createApp());
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    const port = server.address().port;
    const res = await fetch(`http://127.0.0.1:${port}/api/v1/lab/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    assert.equal(res.status, 401);
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});
