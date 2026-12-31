import assert from 'node:assert/strict';
import http from 'node:http';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.DOTENV_CONFIG_PATH = './__no_such_env_file__';

const { computeCancellationQuote, computeQuoteTotals } = await import(
  '../dist/modules/bookings/pricing.js'
);
const {
  assertBalancedJournalLines,
  computeAvailableRefundMinor,
  evaluateCodExposure,
} = await import('../dist/modules/finance/ledger.js');

test('quote totals compute deterministically in integer paise', () => {
  const quote = computeQuoteTotals(
    [
      { offeringId: 'a', titleSnapshot: 'Consult', unitPriceMinor: 50000, qty: 1 },
      { offeringId: 'b', titleSnapshot: 'Lab', unitPriceMinor: 25050, qty: 2 },
    ],
    {
      version: 2,
      platformFeeMinor: 1000,
      platformFeeBps: 500, // 5%
      deliveryFeeMinor: 0,
      taxBps: 1800, // 18%
      currency: 'INR',
    },
  );
  assert.equal(quote.subtotalMinor, 100100);
  assert.equal(quote.platformFeeMinor, 6005); // 1000 + round(100100*500/10000)
  assert.equal(quote.taxMinor, 19099); // round(106105*1800/10000)
  assert.equal(quote.totalMinor, 125204);
  assert.equal(quote.pricingPolicyVersion, 2);
});

test('cancellation quote applies explicit policy cutoff and refund percentages', () => {
  const policy = {
    version: 1,
    cutoffMinutesBeforeStart: 120,
    refundPercentBeforeCutoff: 100,
    refundPercentAfterCutoff: 50,
  };
  const start = new Date('2026-12-30T14:00:00Z');
  const early = computeCancellationQuote({
    totalMinor: 10000,
    scheduledStartAt: start,
    policy,
    asOf: new Date('2026-12-30T11:30:00Z'),
  });
  assert.equal(early.beforeCutoff, true);
  assert.equal(early.refundMinor, 10000);
  assert.equal(early.penaltyMinor, 0);

  const late = computeCancellationQuote({
    totalMinor: 10000,
    scheduledStartAt: start,
    policy,
    asOf: new Date('2026-12-30T13:00:00Z'),
  });
  assert.equal(late.beforeCutoff, false);
  assert.equal(late.refundMinor, 5000);
  assert.equal(late.penaltyMinor, 5000);
});

test('journal validator rejects unbalanced, single-line, and non-integer entries', () => {
  const ok = assertBalancedJournalLines([
    { accountCode: 'customer_clearing', direction: 'debit', amountMinor: 5000 },
    { accountCode: 'partner_payable', direction: 'credit', amountMinor: 4500 },
    { accountCode: 'platform_revenue', direction: 'credit', amountMinor: 500 },
  ]);
  assert.equal(ok.totalDebitMinor, 5000);
  assert.equal(ok.totalCreditMinor, 5000);

  assert.throws(() =>
    assertBalancedJournalLines([
      { accountCode: 'customer_clearing', direction: 'debit', amountMinor: 5000 },
      { accountCode: 'partner_payable', direction: 'credit', amountMinor: 4999 },
    ]),
  );
  assert.throws(() =>
    assertBalancedJournalLines([
      { accountCode: 'customer_clearing', direction: 'debit', amountMinor: 50.5 },
      { accountCode: 'partner_payable', direction: 'credit', amountMinor: 50.5 },
    ]),
  );
  assert.throws(() =>
    assertBalancedJournalLines([
      { accountCode: 'customer_clearing', direction: 'debit', amountMinor: 100 },
    ]),
  );
});

test('COD exposure check includes prospective collection and unconfigured limits', () => {
  assert.equal(
    evaluateCodExposure({
      enabled: false,
      maxExposureMinor: 500000,
      heldMinor: 0,
      outstandingAssignedMinor: 0,
      proposedCollectionMinor: 1000,
    }).reason,
    'cod_disabled_for_category',
  );
  assert.equal(
    evaluateCodExposure({
      enabled: true,
      maxExposureMinor: null,
      heldMinor: 0,
      outstandingAssignedMinor: 0,
      proposedCollectionMinor: 1000,
    }).reason,
    'cod_limit_not_configured',
  );
  const blocked = evaluateCodExposure({
    enabled: true,
    maxExposureMinor: 300000,
    heldMinor: 150000,
    outstandingAssignedMinor: 100000,
    proposedCollectionMinor: 60000,
  });
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.prospectiveExposureMinor, 310000);
  assert.equal(blocked.reason, 'cod_exposure_limit_exceeded');

  assert.equal(computeAvailableRefundMinor(5000, 3200), 1800);
  assert.equal(computeAvailableRefundMinor(5000, 6000), 0);
});

test('C5 and C6 mutating endpoints fail closed without authentication', async () => {
  const { createApp } = await import('../dist/app.js');
  const server = http.createServer(createApp());
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    const port = server.address().port;
    for (const path of ['/api/v1/booking-quotes', '/api/v1/bookings', '/api/v1/payments/intents', '/api/v1/admin/finance/refunds']) {
      const res = await fetch(`http://127.0.0.1:${port}${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      });
      assert.equal(res.status, 401);
    }
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});
