import { Router } from 'express';
import { z } from 'zod';
import { withTransaction } from '../../config/db.js';
import { env } from '../../config/env.js';
import { HttpError } from '../../middleware/errorHandler.js';
import { getRequestId } from '../../middleware/requestContext.js';
import { getValidated, validate } from '../../middleware/validate.js';
import { recordAudit } from '../../shared/audit.js';
import { now } from '../../shared/clock.js';
import {
  INITIAL_CATEGORIES,
  nonNegativeMinorSchema,
  objectIdSchema,
} from '../../shared/contracts.js';
import { Booking } from '../bookings/bookings.model.js';
import { getAuth, requireAuth, requirePermission } from '../identity/auth.middleware.js';
import {
  CodPolicy,
  FinancialObligation,
  JournalEntry,
  PaymentAttempt,
  RefundRequest,
} from './finance.model.js';
import { assertBalancedJournalLines, computeAvailableRefundMinor } from './ledger.js';

const router = Router();

const codPolicySchema = {
  body: z.object({
    category: z.enum(INITIAL_CATEGORIES),
    enabled: z.boolean(),
    maxExposureMinor: nonNegativeMinorSchema.nullable(),
  }),
};

router.post(
  '/admin/policies/cod',
  requireAuth(['admin']),
  requirePermission('finance.manage'),
  validate(codPolicySchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { body } = getValidated<typeof codPolicySchema>(res);
    const latest = await CodPolicy.findOne({ category: body.category }).sort({ version: -1 }).lean();
    const version = (latest?.version ?? 0) + 1;

    const policy = await CodPolicy.create({
      category: body.category,
      version,
      active: true,
      enabled: body.enabled,
      maxExposureMinor: body.maxExposureMinor,
      currency: 'INR',
      approvedBy: auth.accountId,
      effectiveAt: now(),
    });

    res.status(201).json({
      id: policy._id.toString(),
      category: policy.category,
      version: policy.version,
      enabled: policy.enabled,
      maxExposureMinor: policy.maxExposureMinor,
    });
  },
);

const intentSchema = {
  body: z.object({
    bookingId: objectIdSchema,
    method: z.enum(['online', 'cod']),
    idempotencyKey: z.string().min(4).max(120),
  }),
};

router.post(
  '/payments/intents',
  requireAuth(['patient']),
  validate(intentSchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { body } = getValidated<typeof intentSchema>(res);

    const existing = await PaymentAttempt.findOne({
      payerAccountId: auth.accountId,
      idempotencyKey: body.idempotencyKey,
    }).lean();
    if (existing) {
      res.status(200).json({
        id: existing._id.toString(),
        status: existing.status,
        amountMinor: existing.amountMinor,
        currency: existing.currency,
        provider: existing.provider,
        replayed: true,
      });
      return;
    }

    const booking = await Booking.findOne({
      _id: body.bookingId,
      bookerAccountId: auth.accountId,
    }).lean();
    if (!booking) {
      throw new HttpError(404, 'Booking not found', undefined, 'NOT_FOUND');
    }

    if (body.method === 'cod') {
      const codPolicy = await CodPolicy.findOne({
        category: booking.category,
        active: true,
      })
        .sort({ version: -1 })
        .lean();
      if (!codPolicy || !codPolicy.enabled || codPolicy.maxExposureMinor === null) {
        throw new HttpError(
          501,
          'COD policy is not enabled or configured for this category',
          undefined,
          'NOT_CONFIGURED',
        );
      }
    }

    // Live gateway is deferred to I3; online attempts stay 'unconfigured' in production.
    const provider = env.isProduction ? 'unconfigured' : 'test_fixture';
    const attempt = await PaymentAttempt.create({
      bookingId: booking._id,
      payerAccountId: auth.accountId,
      provider,
      method: body.method,
      amountMinor: booking.amounts?.totalMinor ?? 0,
      currency: 'INR',
      status: 'pending',
      idempotencyKey: body.idempotencyKey,
    });

    res.status(201).json({
      id: attempt._id.toString(),
      status: attempt.status,
      amountMinor: attempt.amountMinor,
      currency: attempt.currency,
      provider: attempt.provider,
    });
  },
);

const testCaptureSchema = {
  params: z.object({ paymentAttemptId: objectIdSchema }),
  body: z.object({ externalRef: z.string().min(4).max(120) }),
};

// Non-production synthetic capture path only; production rejects unconditionally until I3.
router.post(
  '/payments/test-fixtures/:paymentAttemptId/capture',
  requireAuth(['admin']),
  requirePermission('finance.manage'),
  validate(testCaptureSchema),
  async (_req, res) => {
    if (env.isProduction) {
      throw new HttpError(
        501,
        'Test payment fixture cannot be used in production',
        undefined,
        'NOT_CONFIGURED',
      );
    }
    const { params, body } = getValidated<typeof testCaptureSchema>(res);

    const result = await withTransaction(async session => {
      const attempt = await PaymentAttempt.findOneAndUpdate(
        { _id: params.paymentAttemptId, provider: 'test_fixture', status: 'pending' },
        { $set: { status: 'captured', externalRef: body.externalRef, capturedAt: now() } },
        { new: true, session },
      );
      if (!attempt) {
        throw new HttpError(409, 'Payment attempt cannot be captured', undefined, 'CONFLICT');
      }

      const booking = await Booking.findById(attempt.bookingId).session(session);
      if (!booking || !booking.amounts) {
        throw new HttpError(404, 'Booking not found', undefined, 'NOT_FOUND');
      }

      const totalMinor = attempt.amountMinor;
      const taxMinor = booking.amounts.taxMinor;
      const platformMinor = booking.amounts.platformFeeMinor;
      const partnerMinor = totalMinor - taxMinor - platformMinor;

      const lines = [
        { accountCode: 'customer_clearing' as const, direction: 'debit' as const, amountMinor: totalMinor },
        ...(partnerMinor > 0
          ? [{
              accountCode: 'partner_payable' as const,
              direction: 'credit' as const,
              amountMinor: partnerMinor,
              entityId: booking.organizationId.toString(),
            }]
          : []),
        ...(platformMinor > 0
          ? [{ accountCode: 'platform_revenue' as const, direction: 'credit' as const, amountMinor: platformMinor }]
          : []),
        ...(taxMinor > 0
          ? [{ accountCode: 'tax_liability' as const, direction: 'credit' as const, amountMinor: taxMinor }]
          : []),
      ];
      assertBalancedJournalLines(lines);

      await JournalEntry.create(
        [
          {
            entryKey: `capture:${attempt._id.toString()}`,
            currency: 'INR',
            lines,
            referenceType: 'payment_attempt',
            referenceId: attempt._id.toString(),
            description: `Synthetic test capture for ${booking.displayRef}`,
            postedAt: now(),
          },
        ],
        { session },
      );

      booking.paymentStatus = 'captured';
      booking.version += 1;
      await booking.save({ session });

      await FinancialObligation.findOneAndUpdate(
        { bookingId: booking._id, kind: 'partner_payout' },
        {
          $setOnInsert: {
            organizationId: booking.organizationId,
            amountMinor: partnerMinor,
            currency: 'INR',
            status: 'not_eligible',
          },
        },
        { upsert: true, session },
      );

      return { attempt, partnerMinor };
    });

    res.status(200).json({
      id: result.attempt._id.toString(),
      status: result.attempt.status,
      partnerPayableMinor: result.partnerMinor,
    });
  },
);

const refundSchema = {
  body: z.object({
    paymentAttemptId: objectIdSchema,
    amountMinor: z.number().int().min(1),
    reason: z.string().min(3).max(300),
    idempotencyKey: z.string().min(4).max(120),
  }),
};

router.post(
  '/admin/finance/refunds',
  requireAuth(['admin']),
  requirePermission('finance.manage'),
  validate(refundSchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { body } = getValidated<typeof refundSchema>(res);

    const existing = await RefundRequest.findOne({ idempotencyKey: body.idempotencyKey }).lean();
    if (existing) {
      res.status(200).json({ id: existing._id.toString(), status: existing.status, replayed: true });
      return;
    }

    const refund = await withTransaction(async session => {
      const attempt = await PaymentAttempt.findOne({
        _id: body.paymentAttemptId,
        status: 'captured',
      }).session(session);
      if (!attempt) {
        throw new HttpError(409, 'Captured payment attempt not found', undefined, 'CONFLICT');
      }

      const priorRefunds = await RefundRequest.find({
        paymentAttemptId: attempt._id,
        status: { $in: ['reserved', 'settled'] },
      })
        .session(session)
        .lean();
      const committed = priorRefunds.reduce((sum, r) => sum + r.amountMinor, 0);
      const available = computeAvailableRefundMinor(attempt.amountMinor, committed);
      if (body.amountMinor > available) {
        throw new HttpError(409, 'Requested refund exceeds available captured balance', undefined, 'CONFLICT');
      }

      const [created] = await RefundRequest.create(
        [
          {
            bookingId: attempt.bookingId,
            paymentAttemptId: attempt._id,
            requestedBy: auth.accountId,
            amountMinor: body.amountMinor,
            currency: 'INR',
            status: 'reserved',
            reason: body.reason,
            idempotencyKey: body.idempotencyKey,
          },
        ],
        { session },
      );
      if (!created) throw new HttpError(500, 'Failed to reserve refund');

      await recordAudit(
        {
          actorId: auth.accountId,
          actorContext: 'admin',
          action: 'refund.reserved',
          targetType: 'refund_request',
          targetId: created._id.toString(),
          reason: body.reason,
          requestId: getRequestId(res),
          metadata: { amountMinor: body.amountMinor },
        },
        session,
      );
      return created;
    });

    res.status(201).json({
      id: refund._id.toString(),
      status: refund.status,
      amountMinor: refund.amountMinor,
    });
  },
);

const holdSchema = {
  params: z.object({ obligationId: objectIdSchema }),
  body: z.object({
    reason: z.string().min(3).max(300),
    disputeId: z.string().max(120).optional(),
  }),
};

router.post(
  '/admin/finance/obligations/:obligationId/hold',
  requireAuth(['admin']),
  requirePermission('disputes.resolve'),
  validate(holdSchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { params, body } = getValidated<typeof holdSchema>(res);

    // Coordinates with payout scheduling on the same status field so payout cannot race past a hold.
    const updated = await FinancialObligation.findOneAndUpdate(
      { _id: params.obligationId, status: { $in: ['not_eligible', 'eligible'] } },
      {
        $set: {
          status: 'held',
          holdReason: body.reason,
          disputeId: body.disputeId ?? null,
        },
        $inc: { version: 1 },
      },
      { new: true },
    );
    if (!updated) {
      throw new HttpError(409, 'Obligation cannot be held in its current state', undefined, 'CONFLICT');
    }

    await recordAudit({
      actorId: auth.accountId,
      actorContext: 'admin',
      action: 'obligation.held',
      targetType: 'financial_obligation',
      targetId: updated._id.toString(),
      reason: body.reason,
      requestId: getRequestId(res),
    });

    res.status(200).json({ id: updated._id.toString(), status: updated.status });
  },
);

export default router;
