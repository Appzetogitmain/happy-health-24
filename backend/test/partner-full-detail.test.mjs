import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.DOTENV_CONFIG_PATH = './__no_such_env_file__';

test('computePartnerOverviewStats aggregates bookings, payments, refunds, payouts, COD, and ratings', async () => {
  const { computePartnerOverviewStats } = await import('../dist/modules/providers/partnerDetail.js');

  const stats = computePartnerOverviewStats({
    bookings: [
      { status: 'confirmed', amounts: { totalMinor: 50000 } },
      { status: 'completed', amounts: { totalMinor: 120000 } },
      { status: 'cancelled', amounts: { totalMinor: 90000 } },
    ],
    payments: [
      { status: 'captured', method: 'online', amountMinor: 50000 },
      { status: 'cash_collected', method: 'cod', amountMinor: 120000 },
      { status: 'failed', method: 'online', amountMinor: 10000 },
    ],
    refunds: [
      { status: 'reserved', amountMinor: 15000 },
      { status: 'settled', amountMinor: 25000 },
      { status: 'failed', amountMinor: 99999 },
    ],
    obligations: [
      { kind: 'partner_payout', status: 'eligible', amountMinor: 40000 },
      { kind: 'partner_payout', status: 'settled', amountMinor: 80000 },
      { kind: 'cod_fee_receivable', status: 'eligible', amountMinor: 5000 },
      { kind: 'cod_fee_receivable', status: 'voided', amountMinor: 9000 },
    ],
    jobs: [
      { status: 'in_progress', codCollectedMinor: 20000 },
      { status: 'completed', codCollectedMinor: 100000 },
    ],
    reviews: [{ rating: 5 }, { rating: 4 }, { rating: 5 }],
    supportCases: [
      { status: 'open', kind: 'dispute' },
      { status: 'in_review', kind: 'support' },
      { status: 'resolved', kind: 'dispute' },
    ],
  });

  assert.equal(stats.totalBookings, 3);
  assert.deepEqual(stats.bookingsByStatus, { confirmed: 1, completed: 1, cancelled: 1 });
  assert.equal(stats.grossBookingMinor, 170000);
  assert.equal(stats.onlineCapturedMinor, 50000);
  assert.equal(stats.cashCollectedMinor, 120000);
  assert.equal(stats.totalCollectedMinor, 170000);
  assert.equal(stats.failedPaymentsCount, 1);
  assert.equal(stats.refundsTotalMinor, 40000);
  assert.equal(stats.refundsSettledMinor, 25000);
  assert.deepEqual(stats.payoutsByStatusMinor, { eligible: 40000, settled: 80000 });
  assert.equal(stats.codFeeReceivableMinor, 5000);
  assert.equal(stats.jobCodCollectedMinor, 120000);
  assert.equal(stats.activeJobsCount, 1);
  assert.equal(stats.completedJobsCount, 1);
  assert.equal(stats.reviewCount, 3);
  assert.equal(stats.averageRating, 4.7);
  assert.equal(stats.openCasesCount, 2);
  assert.equal(stats.disputesCount, 2);

  const empty = computePartnerOverviewStats({
    bookings: [],
    payments: [],
    refunds: [],
    obligations: [],
    jobs: [],
    reviews: [],
    supportCases: [],
  });
  assert.equal(empty.averageRating, null);
  assert.equal(empty.grossBookingMinor, 0);
});
