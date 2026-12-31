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
import { assertOrgMember, getAuth, requireAuth, requirePermission } from '../identity/auth.middleware.js';
import { Job } from '../jobs/jobs.model.js';
import { SupportCase } from '../ops/ops.model.js';
import {
  CodPolicy,
  FinancialObligation,
  JournalEntry,
  PaymentAttempt,
  RefundRequest,
} from './finance.model.js';
import {
  assertBalancedJournalLines,
  computeAvailableRefundMinor,
  computePartnerPayableMinor,
  ensurePartnerObligation,
  evaluateCodExposure,
} from './ledger.js';
import {
  createRazorpayOrder,
  createRazorpayRefund,
  readRazorpayConfig,
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
} from './razorpay.js';

async function finalizeCapturedAttempt(
  attemptId: string,
  expectedProvider: 'test_fixture' | 'razorpay',
  externalRef: string,
) {
  return withTransaction(async session => {
    const attempt = await PaymentAttempt.findOneAndUpdate(
      { _id: attemptId, provider: expectedProvider, status: 'pending' },
      { $set: { status: 'captured', externalRef, capturedAt: now() } },
      { new: true, session },
    );
    if (!attempt) {
      return null;
    }

    const booking = await Booking.findById(attempt.bookingId).session(session);
    if (!booking || !booking.amounts) {
      throw new HttpError(404, 'Booking not found', undefined, 'NOT_FOUND');
    }

    const totalMinor = attempt.amountMinor;
    const taxMinor = booking.amounts.taxMinor;
    const platformMinor = booking.amounts.platformFeeMinor;
    const partnerMinor = computePartnerPayableMinor({
      totalMinor,
      platformFeeMinor: platformMinor,
      taxMinor,
    });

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
          description: `Payment capture (${expectedProvider}) for ${booking.displayRef}`,
          postedAt: now(),
        },
      ],
      { session },
    );

    booking.paymentStatus = 'captured';
    booking.version += 1;
    await booking.save({ session });

    await ensurePartnerObligation(booking, session);
    return { attempt, partnerMinor };
  });
}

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

    const rzpConfig = body.method === 'online' ? readRazorpayConfig() : null;
    let provider: 'razorpay' | 'test_fixture' | 'unconfigured' = rzpConfig
      ? 'razorpay'
      : env.isProduction
        ? 'unconfigured'
        : 'test_fixture';
    let gatewayOrderId: string | undefined;

    if (body.method === 'online' && rzpConfig) {
      const order = await createRazorpayOrder(rzpConfig, {
        amountMinor: booking.amounts?.totalMinor ?? 0,
        currency: 'INR',
        receipt: booking.displayRef,
        notes: { bookingId: booking._id.toString() },
      });
      gatewayOrderId = order.id;
    }

    const attempt = await withTransaction(async session => {
      const [created] = await PaymentAttempt.create(
        [
          {
            bookingId: booking._id,
            payerAccountId: auth.accountId,
            provider,
            ...(gatewayOrderId ? { gatewayOrderId } : {}),
            method: body.method,
            amountMinor: booking.amounts?.totalMinor ?? 0,
            currency: 'INR',
            status: 'pending',
            idempotencyKey: body.idempotencyKey,
          },
        ],
        { session },
      );
      if (!created) throw new HttpError(500, 'Failed to create payment attempt');
      if (body.method === 'cod') {
        await ensurePartnerObligation(booking, session);
      }
      return created;
    });

    res.status(201).json({
      id: attempt._id.toString(),
      status: attempt.status,
      amountMinor: attempt.amountMinor,
      currency: attempt.currency,
      provider: attempt.provider,
      ...(gatewayOrderId && rzpConfig
        ? { razorpay: { orderId: gatewayOrderId, keyId: rzpConfig.keyId, amountMinor: attempt.amountMinor, currency: attempt.currency } }
        : {}),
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

    const result = await finalizeCapturedAttempt(params.paymentAttemptId, 'test_fixture', body.externalRef);
    if (!result) {
      throw new HttpError(409, 'Payment attempt cannot be captured', undefined, 'CONFLICT');
    }

    res.status(200).json({
      id: result.attempt._id.toString(),
      status: result.attempt.status,
      partnerPayableMinor: result.partnerMinor,
    });
  },
);

const verifyRazorpaySchema = {
  body: z.object({
    paymentAttemptId: objectIdSchema,
    orderId: z.string().min(4).max(120),
    paymentId: z.string().min(4).max(120),
    signature: z.string().min(16).max(256),
  }),
};

router.post(
  '/payments/razorpay/verify',
  requireAuth(['patient']),
  validate(verifyRazorpaySchema),
  async (_req, res) => {
    const cfg = readRazorpayConfig();
    if (!cfg) {
      throw new HttpError(501, 'Razorpay is not configured', undefined, 'NOT_CONFIGURED');
    }
    const auth = getAuth(res);
    const { body } = getValidated<typeof verifyRazorpaySchema>(res);
    const attempt = await PaymentAttempt.findOne({
      _id: body.paymentAttemptId,
      payerAccountId: auth.accountId,
      provider: 'razorpay',
    }).lean();
    if (!attempt || attempt.gatewayOrderId !== body.orderId) {
      throw new HttpError(404, 'Matching Razorpay payment attempt not found', undefined, 'NOT_FOUND');
    }
    const ok = verifyRazorpayPaymentSignature({
      orderId: body.orderId,
      paymentId: body.paymentId,
      signature: body.signature,
      keySecret: cfg.keySecret,
    });
    if (!ok) {
      throw new HttpError(401, 'Invalid Razorpay signature', undefined, 'UNAUTHORIZED');
    }
    const result = await finalizeCapturedAttempt(attempt._id.toString(), 'razorpay', body.paymentId);
    res.status(200).json({
      id: attempt._id.toString(),
      status: result ? result.attempt.status : attempt.status,
      replayed: !result,
    });
  },
);

router.post('/webhooks/razorpay', async (req, res) => {
  const cfg = readRazorpayConfig();
  if (!cfg?.webhookSecret) {
    throw new HttpError(501, 'Razorpay webhook secret is not configured', undefined, 'NOT_CONFIGURED');
  }
  const signature = req.header('x-razorpay-signature') ?? '';
  const rawBody = (req as typeof req & { rawBody?: Buffer }).rawBody ?? Buffer.from(JSON.stringify(req.body ?? {}));
  if (!verifyRazorpayWebhookSignature({ rawBody, signature, webhookSecret: cfg.webhookSecret })) {
    throw new HttpError(401, 'Invalid Razorpay webhook signature', undefined, 'UNAUTHORIZED');
  }

  const event = req.body as {
    event?: string;
    payload?: { payment?: { entity?: { id?: string; order_id?: string } } };
  };
  const paymentEntity = event.payload?.payment?.entity;
  if (event.event === 'payment.captured' && paymentEntity?.order_id && paymentEntity.id) {
    const attempt = await PaymentAttempt.findOne({
      provider: 'razorpay',
      gatewayOrderId: paymentEntity.order_id,
    }).lean();
    if (attempt && attempt.status === 'pending') {
      await finalizeCapturedAttempt(attempt._id.toString(), 'razorpay', paymentEntity.id);
    }
  } else if (event.event === 'payment.failed' && paymentEntity?.order_id) {
    await PaymentAttempt.updateOne(
      { provider: 'razorpay', gatewayOrderId: paymentEntity.order_id, status: 'pending' },
      { $set: { status: 'failed' } },
    );
  }
  res.status(200).json({ received: true });
});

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

router.post(
  '/admin/finance/obligations/:obligationId/release',
  requireAuth(['admin']),
  requirePermission('finance.manage'),
  validate({ params: z.object({ obligationId: objectIdSchema }), body: z.object({ reason: z.string().min(3).max(300) }) }),
  async (_req, res) => {
    const auth = getAuth(res);
    const { params, body } = getValidated<{ params: typeof holdSchema.params; body: typeof holdSchema.body }>(res);
    const updated = await FinancialObligation.findOneAndUpdate(
      { _id: params.obligationId, status: 'held' },
      { $set: { status: 'eligible', holdReason: '' }, $inc: { version: 1 } },
      { new: true },
    );
    if (!updated) throw new HttpError(409, 'Only held obligations can be released', undefined, 'CONFLICT');
    await recordAudit({
      actorId: auth.accountId,
      actorContext: 'admin',
      action: 'obligation.released',
      targetType: 'financial_obligation',
      targetId: updated._id.toString(),
      reason: body.reason,
      requestId: getRequestId(res),
    });
    res.status(200).json({ id: updated._id.toString(), status: updated.status });
  },
);

router.post(
  '/admin/finance/obligations/:obligationId/schedule',
  requireAuth(['admin']),
  requirePermission('finance.manage'),
  async (req, res) => {
    const obligationId = objectIdSchema.parse(req.params.obligationId);
    const updated = await FinancialObligation.findOneAndUpdate(
      { _id: obligationId, status: 'eligible' },
      { $set: { status: 'scheduled' }, $inc: { version: 1 } },
      { new: true },
    );
    if (!updated) throw new HttpError(409, 'Obligation is not eligible for payout scheduling', undefined, 'CONFLICT');
    res.status(200).json({ id: updated._id.toString(), status: updated.status });
  },
);

router.get('/payments/:paymentAttemptId', requireAuth(['patient', 'admin']), async (req, res) => {
  const auth = getAuth(res);
  const id = objectIdSchema.parse(req.params.paymentAttemptId);
  const attempt = await PaymentAttempt.findById(id).lean();
  if (!attempt) throw new HttpError(404, 'Payment attempt not found', undefined, 'NOT_FOUND');
  if (auth.context === 'patient' && attempt.payerAccountId.toString() !== auth.accountId) {
    throw new HttpError(403, 'Payment access denied', undefined, 'FORBIDDEN');
  }
  if (auth.context === 'admin' && !auth.permissions.includes('finance.read')) {
    throw new HttpError(403, 'Insufficient permission', undefined, 'FORBIDDEN');
  }
  res.status(200).json({
    id: attempt._id.toString(),
    bookingId: attempt.bookingId.toString(),
    method: attempt.method,
    amountMinor: attempt.amountMinor,
    currency: attempt.currency,
    status: attempt.status,
    provider: attempt.provider,
  });
});

router.get('/providers/orgs/:orgId/statements', requireAuth(['partner']), async (req, res) => {
  const auth = getAuth(res);
  const orgId = objectIdSchema.parse(req.params.orgId);
  await assertOrgMember(auth.accountId, orgId, ['owner']);
  const obligations = await FinancialObligation.find({ organizationId: orgId }).lean();
  const byStatus: Record<string, number> = {};
  for (const ob of obligations) {
    byStatus[ob.status] = (byStatus[ob.status] ?? 0) + ob.amountMinor;
  }
  res.status(200).json({ organizationId: orgId, currency: 'INR', totalsByStatusMinor: byStatus });
});

router.post('/rider/cod/:jobId/collect', requireAuth(['rider']), async (req, res) => {
  const auth = getAuth(res);
  const jobId = objectIdSchema.parse(req.params.jobId);
  const result = await withTransaction(async session => {
    const job = await Job.findOne({ _id: jobId, assignedWorkerId: auth.accountId }).session(session);
    if (!job || job.codAmountMinor <= 0) {
      throw new HttpError(404, 'COD job not found for rider', undefined, 'NOT_FOUND');
    }
    if (job.codCollectedMinor > 0) {
      throw new HttpError(409, 'COD already collected for this job', undefined, 'CONFLICT');
    }
    const booking = await Booking.findById(job.bookingId).session(session);
    if (!booking) throw new HttpError(404, 'Booking not found', undefined, 'NOT_FOUND');
    const policy = await CodPolicy.findOne({ category: booking.category, active: true })
      .sort({ version: -1 })
      .session(session)
      .lean();
    if (!policy) {
      throw new HttpError(501, 'COD policy is not configured', undefined, 'NOT_CONFIGURED');
    }
    const heldAgg = await Job.find({ assignedWorkerId: auth.accountId, codCollectedMinor: { $gt: 0 } })
      .session(session)
      .lean();
    const heldMinor = heldAgg.reduce((s, j) => s + j.codCollectedMinor, 0);
    const check = evaluateCodExposure({
      enabled: policy.enabled,
      maxExposureMinor: policy.maxExposureMinor ?? null,
      heldMinor,
      outstandingAssignedMinor: 0,
      proposedCollectionMinor: job.codAmountMinor,
    });
    if (!check.allowed) {
      throw new HttpError(409, 'COD collection blocked by policy', { reason: check.reason }, 'CONFLICT');
    }

    job.codCollectedMinor = job.codAmountMinor;
    await job.save({ session });
    booking.paymentStatus = 'cash_collected';
    await booking.save({ session });

    const lines = [
      { accountCode: 'cod_custody' as const, direction: 'debit' as const, amountMinor: job.codAmountMinor, entityId: auth.accountId },
      { accountCode: 'customer_clearing' as const, direction: 'credit' as const, amountMinor: job.codAmountMinor },
    ];
    assertBalancedJournalLines(lines);
    await JournalEntry.create(
      [
        {
          entryKey: `cod_collect:${job._id.toString()}`,
          currency: 'INR',
          lines,
          referenceType: 'job',
          referenceId: job._id.toString(),
          description: `COD collected for booking ${booking.displayRef}`,
          postedAt: now(),
        },
      ],
      { session },
    );
    return job;
  });
  res.status(200).json({ jobId: result._id.toString(), codCollectedMinor: result.codCollectedMinor });
});

router.post('/providers/orgs/:orgId/cod/:jobId/confirm-receipt', requireAuth(['partner']), async (req, res) => {
  const auth = getAuth(res);
  const orgId = objectIdSchema.parse(req.params.orgId);
  const jobId = objectIdSchema.parse(req.params.jobId);
  await assertOrgMember(auth.accountId, orgId, ['owner', 'manager']);

  const entry = await withTransaction(async session => {
    const job = await Job.findOne({ _id: jobId, organizationId: orgId }).session(session);
    if (!job || job.codCollectedMinor <= 0) {
      throw new HttpError(404, 'Collected COD job not found for organization', undefined, 'NOT_FOUND');
    }
    const amountMinor = job.codCollectedMinor;
    const lines = [
      { accountCode: 'settlement_clearing' as const, direction: 'debit' as const, amountMinor, entityId: orgId },
      { accountCode: 'cod_custody' as const, direction: 'credit' as const, amountMinor, entityId: job.assignedWorkerId?.toString() ?? null },
    ];
    assertBalancedJournalLines(lines);
    const [journal] = await JournalEntry.create(
      [
        {
          entryKey: `cod_receipt:${job._id.toString()}`,
          currency: 'INR',
          lines,
          referenceType: 'job',
          referenceId: job._id.toString(),
          description: `COD custody received by partner org ${orgId}`,
          postedAt: now(),
        },
      ],
      { session },
    );
    await recordAudit(
      {
        actorId: auth.accountId,
        actorContext: 'partner',
        action: 'cod.receipt_confirmed',
        targetType: 'job',
        targetId: job._id.toString(),
        requestId: getRequestId(res),
        metadata: { amountMinor },
      },
      session,
    );
    return journal;
  });

  res.status(200).json({ confirmed: true, journalEntryId: entry?._id.toString() ?? null });
});

router.post(
  '/admin/finance/refunds/:refundId/settle',
  requireAuth(['admin']),
  requirePermission('finance.manage'),
  async (req, res) => {
    const auth = getAuth(res);
    const refundId = objectIdSchema.parse(req.params.refundId);
    const refundDoc = await RefundRequest.findById(refundId).lean();
    if (!refundDoc || refundDoc.status !== 'reserved') {
      throw new HttpError(409, 'Reserved refund not found', undefined, 'CONFLICT');
    }
    const rzpCfg = readRazorpayConfig();
    if (rzpCfg) {
      const attempt = await PaymentAttempt.findById(refundDoc.paymentAttemptId).lean();
      if (attempt?.provider === 'razorpay' && attempt.externalRef) {
        await createRazorpayRefund(rzpCfg, attempt.externalRef, refundDoc.amountMinor, {
          refundRequestId: refundDoc._id.toString(),
        });
      }
    }

    const settled = await withTransaction(async session => {
      const refund = await RefundRequest.findOneAndUpdate(
        { _id: refundId, status: 'reserved' },
        { $set: { status: 'settled' } },
        { new: true, session },
      );
      if (!refund) {
        throw new HttpError(409, 'Reserved refund not found', undefined, 'CONFLICT');
      }
      const lines = [
        { accountCode: 'refund_payable' as const, direction: 'debit' as const, amountMinor: refund.amountMinor },
        { accountCode: 'customer_clearing' as const, direction: 'credit' as const, amountMinor: refund.amountMinor },
      ];
      assertBalancedJournalLines(lines);
      await JournalEntry.create(
        [
          {
            entryKey: `refund_settle:${refund._id.toString()}`,
            currency: 'INR',
            lines,
            referenceType: 'refund_request',
            referenceId: refund._id.toString(),
            description: `Refund settled: ${refund.reason}`,
            postedAt: now(),
          },
        ],
        { session },
      );
      await recordAudit(
        {
          actorId: auth.accountId,
          actorContext: 'admin',
          action: 'refund.settled',
          targetType: 'refund_request',
          targetId: refund._id.toString(),
          reason: refund.reason,
          requestId: getRequestId(res),
          metadata: { amountMinor: refund.amountMinor },
        },
        session,
      );
      return refund;
    });
    res.status(200).json({ id: settled._id.toString(), status: settled.status });
  },
);

router.get(
  '/admin/finance/obligations',
  requireAuth(['admin']),
  requirePermission('finance.read'),
  async (_req, res) => {
    const rows = await FinancialObligation.find({}).sort({ _id: -1 }).limit(100).lean();
    res.status(200).json({
      items: rows.map(o => ({
        id: o._id.toString(),
        bookingId: o.bookingId.toString(),
        organizationId: o.organizationId.toString(),
        kind: o.kind,
        amountMinor: o.amountMinor,
        currency: o.currency,
        status: o.status,
        holdReason: o.holdReason,
      })),
    });
  },
);

router.get('/bookings/:bookingId/invoice', requireAuth(['patient', 'partner', 'admin']), async (req, res) => {
  const auth = getAuth(res);
  const bookingId = objectIdSchema.parse(req.params.bookingId);
  const booking = await Booking.findById(bookingId).lean();
  if (!booking) throw new HttpError(404, 'Booking not found', undefined, 'NOT_FOUND');

  if (auth.context === 'patient' && booking.bookerAccountId.toString() !== auth.accountId) {
    throw new HttpError(403, 'Invoice access denied', undefined, 'FORBIDDEN');
  }
  if (auth.context === 'partner') {
    await assertOrgMember(auth.accountId, booking.organizationId.toString());
  }
  if (auth.context === 'admin' && !auth.permissions.includes('finance.read')) {
    throw new HttpError(403, 'Insufficient permission', undefined, 'FORBIDDEN');
  }

  res.status(200).json({
    invoiceRef: `INV-${booking.displayRef}`,
    bookingId: booking._id.toString(),
    displayRef: booking.displayRef,
    category: booking.category,
    paymentStatus: booking.paymentStatus,
    items: booking.items,
    amounts: booking.amounts,
    issuedAt: booking.createdAt.toISOString(),
  });
});

const codDiscrepancySchema = {
  params: z.object({ jobId: objectIdSchema }),
  body: z.object({
    observedAmountMinor: nonNegativeMinorSchema,
    reason: z.string().min(3).max(400),
  }),
};

router.post(
  '/cod/:jobId/discrepancy',
  requireAuth(['partner', 'admin']),
  validate(codDiscrepancySchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { params, body } = getValidated<typeof codDiscrepancySchema>(res);
    const job = await Job.findById(params.jobId).lean();
    if (!job) throw new HttpError(404, 'Job not found', undefined, 'NOT_FOUND');
    if (auth.context === 'partner') {
      await assertOrgMember(auth.accountId, job.organizationId.toString(), ['owner', 'manager'], job.branchId.toString());
    } else if (!auth.permissions.includes('finance.manage')) {
      throw new HttpError(403, 'Insufficient permission', undefined, 'FORBIDDEN');
    }
    const created = await SupportCase.create({
      kind: 'dispute',
      status: 'open',
      bookingId: job.bookingId,
      createdByAccountId: auth.accountId,
      subject: `COD discrepancy on job ${job._id.toString()}`,
      messages: [
        {
          authorId: auth.accountId,
          authorContext: auth.context,
          visibility: 'internal',
          body: `Expected ${job.codAmountMinor}, collected ${job.codCollectedMinor}, observed ${body.observedAmountMinor}. ${body.reason}`,
          createdAt: now(),
        },
      ],
    });
    await recordAudit({
      actorId: auth.accountId,
      actorContext: auth.context,
      action: 'cod.discrepancy_reported',
      targetType: 'job',
      targetId: job._id.toString(),
      reason: body.reason,
      requestId: getRequestId(res),
      metadata: {
        expectedMinor: job.codAmountMinor,
        collectedMinor: job.codCollectedMinor,
        observedMinor: body.observedAmountMinor,
        caseId: created._id.toString(),
      },
    });
    res.status(201).json({ caseId: created._id.toString(), status: created.status });
  },
);

export default router;
