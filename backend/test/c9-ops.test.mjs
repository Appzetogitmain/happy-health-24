import assert from 'node:assert/strict';
import http from 'node:http';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.DOTENV_CONFIG_PATH = './__no_such_env_file__';

const {
  computeReconciliationDelta,
  escapeCsvCell,
  filterVisibleMessages,
} = await import('../dist/modules/ops/ops.routes.js');

test('internal support messages stay hidden from non-admin callers', () => {
  const messages = [
    { visibility: 'public', body: 'Hello' },
    { visibility: 'internal', body: 'Fraud check pending' },
    { visibility: 'public', body: 'We are reviewing' },
  ];
  assert.equal(filterVisibleMessages(messages, false).length, 2);
  assert.equal(filterVisibleMessages(messages, true).length, 3);
});

test('reconciliation delta detects mismatches and CSV escaping neutralizes formulas', () => {
  const ok = computeReconciliationDelta({
    capturedPaymentsMinor: 10000,
    journalCustomerDebitMinor: 10000,
    refundsCommittedMinor: 2000,
  });
  assert.equal(ok.balanced, true);
  assert.equal(ok.discrepancyMinor, 0);

  const bad = computeReconciliationDelta({
    capturedPaymentsMinor: 10000,
    journalCustomerDebitMinor: 9500,
    refundsCommittedMinor: 0,
  });
  assert.equal(bad.balanced, false);
  assert.equal(bad.discrepancyMinor, 500);

  assert.equal(escapeCsvCell('=SUM(A1:A2)'), "'=SUM(A1:A2)");
  assert.equal(escapeCsvCell('a,b'), '"a,b"');
  assert.equal(escapeCsvCell('plain'), 'plain');
});

test('C9 admin ops, reporting, audit, and reconciliation endpoints fail closed with 401', async () => {
  const { createApp } = await import('../dist/app.js');
  const server = http.createServer(createApp());
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    const port = server.address().port;
    for (const path of [
      '/api/v1/admin/audit',
      '/api/v1/admin/verification/queue',
      '/api/v1/admin/bookings',
      '/api/v1/admin/reports/summary',
      '/api/v1/admin/finance/reconciliation',
    ]) {
      const res = await fetch(`http://127.0.0.1:${port}${path}`);
      assert.equal(res.status, 401, `${path} must require authentication`);
    }
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});
