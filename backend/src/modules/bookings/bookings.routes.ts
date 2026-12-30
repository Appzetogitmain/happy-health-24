import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { withTransaction } from '../../config/db.js';
import { HttpError } from '../../middleware/errorHandler.js';
import { getRequestId } from '../../middleware/requestContext.js';
import { getValidated, validate } from '../../middleware/validate.js';
import { enqueueOutbox, recordAudit } from '../../shared/audit.js';
import { now } from '../../shared/clock.js';
import {
  INITIAL_CATEGORIES,
  isoDateTimeSchema,
  nonNegativeMinorSchema,
  objectIdSchema,
} from '../../shared/contracts.js';
import { getAuth, requireAuth, requirePermission } from '../identity/auth.middleware.js';
import { assertPatientAccess } from '../patients/patients.access.js';
import { ProviderOffering } from '../providers/catalog.model.js';
import { checkEnrollmentEligibility } from '../providers/eligibility.js';
import {
  Booking,
  BookingQuote,
  CancellationPolicy,
  CapacityWindow,
  PricingPolicy,
} from './bookings.model.js';
import { computeCancellationQuote, computeQuoteTotals } from './pricing.js';

const router = Router();
const QUOTE_TTL_MS = 1000 * 60 * 15;

const pricingPolicySchema = {
  body: z.object({
    category: z.enum(INITIAL_CATEGORIES),
    platformFeeMinor: nonNegativeMinorSchema.default(0),
    platformFeeBps: z.number().int().min(0).max(10_000).default(0),
    deliveryFeeMinor: nonNegativeMinorSchema.default(0),
    taxBps: z.number().int().min(0).max(10_000).default(0),
    effectiveAt: isoDateTimeSchema.optional(),
  }),
};

router.post(
  '/admin/policies/pricing',
  requireAuth(['admin']),
  requirePermission('settings.manage'),
  validate(pricingPolicySchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { body } = getValidated<typeof pricingPolicySchema>(res);
    const latest = await PricingPolicy.findOne({ category: body.category })
      .sort({ version: -1 })
      .lean();
    const version = (latest?.version ?? 0) + 1;

    const policy = await PricingPolicy.create({
      category: body.category,
      version,
      active: true,
      platformFeeMinor: body.platformFeeMinor,
      platformFeeBps: body.platformFeeBps,
      deliveryFeeMinor: body.deliveryFeeMinor,
      taxBps: body.taxBps,
      currency: 'INR',
      approvedBy: auth.accountId,
      effectiveAt: body.effectiveAt ? new Date(body.effectiveAt) : now(),
    });

    await recordAudit({
      actorId: auth.accountId,
      actorContext: 'admin',
      action: 'policy.pricing_created',
      targetType: 'pricing_policy',
      targetId: policy._id.toString(),
      requestId: getRequestId(res),
      metadata: { category: body.category, version },
    });

    res.status(201).json({
      id: policy._id.toString(),
      category: policy.category,
      version: policy.version,
      currency: policy.currency,
    });
  },
);

const cancellationPolicySchema = {
  body: z.object({
    category: z.enum(INITIAL_CATEGORIES),
    cutoffMinutesBeforeStart: z.number().int().min(0),
    refundPercentBeforeCutoff: z.number().int().min(0).max(100),
    refundPercentAfterCutoff: z.number().int().min(0).max(100),
    effectiveAt: isoDateTimeSchema.optional(),
  }),
};

router.post(
  '/admin/policies/cancellation',
  requireAuth(['admin']),
  requirePermission('settings.manage'),
  validate(cancellationPolicySchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { body } = getValidated<typeof cancellationPolicySchema>(res);
    const latest = await CancellationPolicy.findOne({ category: body.category })
      .sort({ version: -1 })
      .lean();
    const version = (latest?.version ?? 0) + 1;

    const policy = await CancellationPolicy.create({
      category: body.category,
      version,
      active: true,
      cutoffMinutesBeforeStart: body.cutoffMinutesBeforeStart,
      refundPercentBeforeCutoff: body.refundPercentBeforeCutoff,
      refundPercentAfterCutoff: body.refundPercentAfterCutoff,
      approvedBy: auth.accountId,
      effectiveAt: body.effectiveAt ? new Date(body.effectiveAt) : now(),
    });

    await recordAudit({
      actorId: auth.accountId,
      actorContext: 'admin',
      action: 'policy.cancellation_created',
      targetType: 'cancellation_policy',
      targetId: policy._id.toString(),
      requestId: getRequestId(res),
      metadata: { category: body.category, version },
    });

    res.status(201).json({
      id: policy._id.toString(),
      category: policy.category,
      version: policy.version,
    });
  },
);

const createQuoteSchema = {
  body: z.object({
    patientId: objectIdSchema,
    enrollmentId: objectIdSchema,
    capacityWindowId: objectIdSchema.optional(),
    items: z
      .array(
        z.object({
          offeringId: objectIdSchema,
          qty: z.number().int().min(1).max(100),
        }),
      )
      .min(1)
      .max(50),
  }),
};

router.post(
  '/booking-quotes',
  requireAuth(['patient']),
  validate(createQuoteSchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { body } = getValidated<typeof createQuoteSchema>(res);
    await assertPatientAccess(auth.accountId, body.patientId, 'booking');

    const eligibility = await checkEnrollmentEligibility(body.enrollmentId);
    if (!eligibility.eligible) {
      throw new HttpError(409, 'Provider is not eligible for booking', { reasons: eligibility.reasons }, 'CONFLICT');
    }

    const offeringIds = body.items.map(i => i.offeringId);
    const offerings = await ProviderOffering.find({
      _id: { $in: offeringIds },
      enrollmentId: body.enrollmentId,
      available: true,
    }).lean();
    if (offerings.length !== offeringIds.length) {
      throw new HttpError(400, 'One or more offerings are unavailable', undefined, 'BAD_REQUEST');
    }

    const first = offerings[0]!;
    const policy = await PricingPolicy.findOne({
      category: first.category,
      active: true,
      effectiveAt: { $lte: now() },
    })
      .sort({ version: -1 })
      .lean();
    if (!policy) {
      throw new HttpError(
        501,
        'Pricing policy is not configured for this category',
        undefined,
        'NOT_CONFIGURED',
      );
    }

    const offeringById = new Map(offerings.map(o => [o._id.toString(), o]));
    const quoteItems = body.items.map(i => {
      const off = offeringById.get(i.offeringId)!;
      return {
        offeringId: off._id.toString(),
        titleSnapshot: off.title,
        unitPriceMinor: off.priceMinor,
        qty: i.qty,
      };
    });

    let scheduledStartAt: Date | null = null;
    if (body.capacityWindowId) {
      const win = await CapacityWindow.findOne({
        _id: body.capacityWindowId,
        enrollmentId: body.enrollmentId,
      }).lean();
      if (!win || win.reservedUnits >= win.maxUnits) {
        throw new HttpError(409, 'Selected slot is unavailable', undefined, 'CONFLICT');
      }
      scheduledStartAt = win.startAt;
    }

    const totals = computeQuoteTotals(quoteItems, {
      version: policy.version,
      platformFeeMinor: policy.platformFeeMinor,
      platformFeeBps: policy.platformFeeBps,
      deliveryFeeMinor: policy.deliveryFeeMinor,
      taxBps: policy.taxBps,
      currency: policy.currency,
    });

    const expiresAt = new Date(now().getTime() + QUOTE_TTL_MS);
    const quote = await BookingQuote.create({
      bookerAccountId: auth.accountId,
      patientId: body.patientId,
      organizationId: first.organizationId,
      branchId: first.branchId,
      enrollmentId: first.enrollmentId,
      category: first.category,
      capacityWindowId: body.capacityWindowId ?? null,
      scheduledStartAt,
      ...totals,
      status: 'open',
      expiresAt,
    });

    res.status(201).json({
      id: quote._id.toString(),
      ...totals,
      expiresAt: expiresAt.toISOString(),
    });
  },
);

const createBookingSchema = {
  body: z.object({
    quoteId: objectIdSchema,
    idempotencyKey: z.string().min(4).max(120).optional(),
  }),
};

router.post(
  '/bookings',
  requireAuth(['patient']),
  validate(createBookingSchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { body } = getValidated<typeof createBookingSchema>(res);

    if (body.idempotencyKey) {
      const existing = await Booking.findOne({
        bookerAccountId: auth.accountId,
        idempotencyKey: body.idempotencyKey,
      }).lean();
      if (existing) {
        res.status(200).json({
          id: existing._id.toString(),
          displayRef: existing.displayRef,
          status: existing.status,
          paymentStatus: existing.paymentStatus,
          amounts: existing.amounts,
          replayed: true,
        });
        return;
      }
    }

    const booking = await withTransaction(async session => {
      const current = now();
      const quote = await BookingQuote.findOneAndUpdate(
        {
          _id: body.quoteId,
          bookerAccountId: auth.accountId,
          status: 'open',
          expiresAt: { $gt: current },
        },
        { $set: { status: 'accepted' } },
        { new: true, session },
      );
      if (!quote) {
        throw new HttpError(409, 'Quote is invalid, expired, or already used', undefined, 'CONFLICT');
      }

      if (quote.capacityWindowId) {
        // Atomic final-slot claim: prevents double-booking under concurrency.
        const claimed = await CapacityWindow.findOneAndUpdate(
          {
            _id: quote.capacityWindowId,
            $expr: { $lt: ['$reservedUnits', '$maxUnits'] },
          },
          { $inc: { reservedUnits: 1 } },
          { new: true, session },
        );
        if (!claimed) {
          throw new HttpError(409, 'Selected capacity window is full', undefined, 'CONFLICT');
        }
      }

      const displayRef = `HH24-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
      const [created] = await Booking.create(
        [
          {
            displayRef,
            bookerAccountId: quote.bookerAccountId,
            patientId: quote.patientId,
            organizationId: quote.organizationId,
            branchId: quote.branchId,
            enrollmentId: quote.enrollmentId,
            category: quote.category,
            quoteId: quote._id,
            capacityWindowId: quote.capacityWindowId,
            scheduledStartAt: quote.scheduledStartAt,
            items: quote.items,
            amounts: {
              subtotalMinor: quote.subtotalMinor,
              platformFeeMinor: quote.platformFeeMinor,
              deliveryFeeMinor: quote.deliveryFeeMinor,
              taxMinor: quote.taxMinor,
              totalMinor: quote.totalMinor,
              currency: quote.currency,
              pricingPolicyVersion: quote.pricingPolicyVersion,
            },
            status: 'confirmed',
            paymentStatus: 'unpaid',
            ...(body.idempotencyKey ? { idempotencyKey: body.idempotencyKey } : {}),
          },
        ],
        { session },
      );
      if (!created) throw new HttpError(500, 'Failed to create booking');

      await enqueueOutbox(
        {
          type: 'booking.created',
          aggregateType: 'booking',
          aggregateId: created._id.toString(),
          aggregateVersion: created.version,
          payload: { category: created.category, displayRef: created.displayRef },
        },
        session,
      );
      return created;
    });

    res.status(201).json({
      id: booking._id.toString(),
      displayRef: booking.displayRef,
      status: booking.status,
      paymentStatus: booking.paymentStatus,
      amounts: booking.amounts,
    });
  },
);

const bookingIdSchema = { params: z.object({ bookingId: objectIdSchema }) };

router.post(
  '/bookings/:bookingId/cancel-quote',
  requireAuth(['patient']),
  validate(bookingIdSchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { params } = getValidated<typeof bookingIdSchema>(res);
    const booking = await Booking.findOne({
      _id: params.bookingId,
      bookerAccountId: auth.accountId,
    }).lean();
    if (!booking || booking.status === 'cancelled' || booking.status === 'completed') {
      throw new HttpError(404, 'Cancellable booking not found', undefined, 'NOT_FOUND');
    }

    const policy = await CancellationPolicy.findOne({
      category: booking.category,
      active: true,
      effectiveAt: { $lte: now() },
    })
      .sort({ version: -1 })
      .lean();
    if (!policy) {
      throw new HttpError(
        501,
        'Cancellation policy is not configured for this category',
        undefined,
        'NOT_CONFIGURED',
      );
    }

    res.status(200).json(
      computeCancellationQuote({
        totalMinor: booking.amounts?.totalMinor ?? 0,
        scheduledStartAt: booking.scheduledStartAt ?? null,
        policy,
        asOf: now(),
      }),
    );
  },
);

const cancelBookingSchema = {
  params: z.object({ bookingId: objectIdSchema }),
  body: z.object({
    reason: z.string().min(2).max(300).default('user_cancelled'),
  }),
};

router.post(
  '/bookings/:bookingId/cancel',
  requireAuth(['patient']),
  validate(cancelBookingSchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { params, body } = getValidated<typeof cancelBookingSchema>(res);

    const updated = await withTransaction(async session => {
      const booking = await Booking.findOne({
        _id: params.bookingId,
        bookerAccountId: auth.accountId,
        status: 'confirmed',
      }).session(session);
      if (!booking) {
        throw new HttpError(409, 'Booking cannot be cancelled in its current state', undefined, 'CONFLICT');
      }

      const policy = await CancellationPolicy.findOne({
        category: booking.category,
        active: true,
        effectiveAt: { $lte: now() },
      })
        .sort({ version: -1 })
        .session(session)
        .lean();
      if (!policy) {
        throw new HttpError(
          501,
          'Cancellation policy is not configured for this category',
          undefined,
          'NOT_CONFIGURED',
        );
      }

      const quote = computeCancellationQuote({
        totalMinor: booking.amounts?.totalMinor ?? 0,
        scheduledStartAt: booking.scheduledStartAt ?? null,
        policy,
        asOf: now(),
      });

      if (booking.capacityWindowId) {
        await CapacityWindow.updateOne(
          { _id: booking.capacityWindowId, reservedUnits: { $gt: 0 } },
          { $inc: { reservedUnits: -1 } },
          { session },
        );
      }

      booking.status = 'cancelled';
      booking.cancellationReason = body.reason;
      booking.cancelledAt = now();
      booking.refundAmountMinor = quote.refundMinor;
      booking.version += 1;
      await booking.save({ session });

      await recordAudit(
        {
          actorId: auth.accountId,
          actorContext: auth.context,
          action: 'booking.cancelled',
          targetType: 'booking',
          targetId: booking._id.toString(),
          reason: body.reason,
          requestId: getRequestId(res),
          metadata: { policyVersion: quote.policyVersion, refundMinor: quote.refundMinor },
        },
        session,
      );
      return { booking, quote };
    });

    res.status(200).json({
      id: updated.booking._id.toString(),
      status: updated.booking.status,
      refundQuote: updated.quote,
    });
  },
);

const rescheduleSchema = {
  params: z.object({ bookingId: objectIdSchema }),
  body: z.object({ newCapacityWindowId: objectIdSchema }),
};

// Reserve replacement window BEFORE releasing original slot so failure never drops the booking.
router.post(
  '/bookings/:bookingId/reschedule',
  requireAuth(['patient']),
  validate(rescheduleSchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { params, body } = getValidated<typeof rescheduleSchema>(res);

    const updated = await withTransaction(async session => {
      const booking = await Booking.findOne({
        _id: params.bookingId,
        bookerAccountId: auth.accountId,
        status: 'confirmed',
      }).session(session);
      if (!booking) {
        throw new HttpError(409, 'Booking cannot be rescheduled', undefined, 'CONFLICT');
      }

      const nextWindow = await CapacityWindow.findOneAndUpdate(
        {
          _id: body.newCapacityWindowId,
          enrollmentId: booking.enrollmentId,
          $expr: { $lt: ['$reservedUnits', '$maxUnits'] },
        },
        { $inc: { reservedUnits: 1 } },
        { new: true, session },
      );
      if (!nextWindow) {
        throw new HttpError(409, 'Replacement slot is unavailable', undefined, 'CONFLICT');
      }

      if (booking.capacityWindowId) {
        await CapacityWindow.updateOne(
          { _id: booking.capacityWindowId, reservedUnits: { $gt: 0 } },
          { $inc: { reservedUnits: -1 } },
          { session },
        );
      }

      booking.capacityWindowId = nextWindow._id;
      booking.scheduledStartAt = nextWindow.startAt;
      booking.version += 1;
      await booking.save({ session });
      return booking;
    });

    res.status(200).json({
      id: updated._id.toString(),
      capacityWindowId: updated.capacityWindowId?.toString() ?? null,
      scheduledStartAt: updated.scheduledStartAt?.toISOString() ?? null,
      version: updated.version,
    });
  },
);

export default router;
