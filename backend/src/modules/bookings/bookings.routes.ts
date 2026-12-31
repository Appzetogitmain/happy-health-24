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
import { FinancialObligation, PaymentAttempt, RefundRequest } from '../finance/finance.model.js';
import { assertOrgMember, getAuth, requireAuth, requirePermission } from '../identity/auth.middleware.js';
import { OrgMembership } from '../identity/identity.model.js';
import { HandshakeChallenge, Job } from '../jobs/jobs.model.js';
import { assertPatientAccess } from '../patients/patients.access.js';
import { PatientProfile } from '../patients/patients.model.js';
import { ProviderOffering } from '../providers/catalog.model.js';
import { checkEnrollmentEligibility } from '../providers/eligibility.js';
import { Branch, ProviderOrg, ServiceEnrollment } from '../providers/providers.model.js';
import {
  AmbulanceTrip,
  Appointment,
  CONSULTATION_MODES,
  LabOrder,
  PharmacyOrder,
  PharmacyStock,
  releaseReservedPharmacyStock,
} from '../services/services.model.js';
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

const serviceMetaSchema = z
  .object({
    mode: z.enum(CONSULTATION_MODES).optional(),
    practitionerAccountId: objectIdSchema.optional(),
    rxRequired: z.boolean().optional(),
    rxRecordId: objectIdSchema.optional(),
    collectionMode: z.enum(['home', 'centre']).optional(),
    requestKind: z.enum(['immediate', 'scheduled']).optional(),
    pickupCoordinates: z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]).optional(),
    dropCoordinates: z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]).optional(),
  })
  .optional();

const createQuoteSchema = {
  body: z.object({
    patientId: objectIdSchema,
    enrollmentId: objectIdSchema,
    capacityWindowId: objectIdSchema.optional(),
    serviceMeta: serviceMetaSchema,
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
      serviceMeta: body.serviceMeta ?? {},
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

      const eligibility = await checkEnrollmentEligibility(quote.enrollmentId.toString(), { session });
      if (!eligibility.eligible) {
        throw new HttpError(409, 'Provider is no longer eligible for booking', { reasons: eligibility.reasons }, 'CONFLICT');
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

      // Orchestrate category-specific child record atomically with the booking.
      const meta = (quote.serviceMeta ?? {}) as {
        mode?: (typeof CONSULTATION_MODES)[number];
        practitionerAccountId?: string;
        rxRequired?: boolean;
        collectionMode?: 'home' | 'centre';
        requestKind?: 'immediate' | 'scheduled';
        pickupCoordinates?: [number, number];
        dropCoordinates?: [number, number];
      };
      let serviceEntity: { type: string; id: string; status: string } | null = null;

      if (created.category === 'doctor') {
        const org = await ProviderOrg.findById(created.organizationId).select('ownerAccountId').session(session).lean();
        const practitionerAccountId = meta.practitionerAccountId ?? org?.ownerAccountId;
        if (practitionerAccountId) {
          const mode = meta.mode ?? 'clinic';
          const isTeleconsult = mode === 'video' || mode === 'audio' || mode === 'chat';
          const [appt] = await Appointment.create(
            [
              {
                bookingId: created._id,
                organizationId: created.organizationId,
                branchId: created.branchId,
                patientId: created.patientId,
                practitionerAccountId,
                mode,
                status: 'scheduled',
                mediaStatus: isTeleconsult ? 'unconfigured' : 'not_applicable',
              },
            ],
            { session },
          );
          if (appt) serviceEntity = { type: 'appointment', id: appt._id.toString(), status: appt.status };
        }
      } else if (created.category === 'pharmacy') {
        for (const item of created.items) {
          const reserved = await PharmacyStock.findOneAndUpdate(
            {
              offeringId: item.offeringId,
              organizationId: created.organizationId,
              $expr: {
                $gte: [{ $subtract: ['$quantityOnHand', '$quantityReserved'] }, item.qty],
              },
            },
            { $inc: { quantityReserved: item.qty } },
            { new: true, session },
          );
          if (!reserved) {
            throw new HttpError(409, 'Insufficient pharmacy stock for requested quantity', undefined, 'CONFLICT');
          }
        }
        const [order] = await PharmacyOrder.create(
          [
            {
              bookingId: created._id,
              organizationId: created.organizationId,
              branchId: created.branchId,
              patientId: created.patientId,
              rxStatus: meta.rxRequired ? 'pending_review' : 'not_required',
              fulfillmentStatus: 'accepted',
              items: created.items.map(i => ({ offeringId: i.offeringId, qty: i.qty, reserved: true })),
            },
          ],
          { session },
        );
        if (order) serviceEntity = { type: 'pharmacy_order', id: order._id.toString(), status: order.fulfillmentStatus };
      } else if (created.category === 'laboratory') {
        const [labOrder] = await LabOrder.create(
          [
            {
              bookingId: created._id,
              organizationId: created.organizationId,
              branchId: created.branchId,
              patientId: created.patientId,
              collectionMode: meta.collectionMode ?? 'home',
              status: 'booked',
              parentOrderId: null,
            },
          ],
          { session },
        );
        if (labOrder) serviceEntity = { type: 'lab_order', id: labOrder._id.toString(), status: labOrder.status };
      } else if (created.category === 'ambulance' && meta.pickupCoordinates && meta.dropCoordinates) {
        const requestKind = meta.requestKind ?? 'immediate';
        const [trip] = await AmbulanceTrip.create(
          [
            {
              bookingId: created._id,
              requestKind,
              status: 'requested',
              pickupCoordinates: meta.pickupCoordinates,
              dropCoordinates: meta.dropCoordinates,
              fareEstimateMinor: created.amounts?.totalMinor ?? 0,
              paymentIndependent: true,
            },
          ],
          { session },
        );
        if (trip) {
          serviceEntity = { type: 'ambulance_trip', id: trip._id.toString(), status: trip.status };
          await enqueueOutbox(
            {
              type: 'ambulance.dispatch',
              aggregateType: 'ambulance_trip',
              aggregateId: trip._id.toString(),
              aggregateVersion: trip.version,
              payload: { bookingId: created._id.toString(), displayRef: created.displayRef, requestKind },
            },
            session,
          );
        }
      }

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
      return { booking: created, serviceEntity };
    });

    res.status(201).json({
      id: booking.booking._id.toString(),
      displayRef: booking.booking.displayRef,
      status: booking.booking.status,
      paymentStatus: booking.booking.paymentStatus,
      amounts: booking.booking.amounts,
      serviceEntity: booking.serviceEntity,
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

      // Guard against cancelling after clinical/physical fulfillment has started.
      if (booking.category === 'doctor') {
        const appt = await Appointment.findOne({ bookingId: booking._id }).session(session);
        if (appt) {
          if (appt.status === 'in_consultation' || appt.status === 'completed') {
            throw new HttpError(409, 'Cannot cancel an appointment already in consultation or completed', undefined, 'CONFLICT');
          }
          if (appt.status === 'scheduled' || appt.status === 'checked_in') {
            appt.status = 'cancelled';
            appt.version += 1;
            await appt.save({ session });
          }
        }
      } else if (booking.category === 'pharmacy') {
        const order = await PharmacyOrder.findOne({ bookingId: booking._id }).session(session);
        if (order) {
          if (order.fulfillmentStatus === 'picked_up' || order.fulfillmentStatus === 'delivered' || order.fulfillmentStatus === 'self_picked_up') {
            throw new HttpError(409, 'Cannot cancel a pharmacy order already picked up or delivered', undefined, 'CONFLICT');
          }
          if (await releaseReservedPharmacyStock(order, session)) {
            order.version += 1;
            await order.save({ session });
          }
        }
      } else if (booking.category === 'laboratory') {
        const labOrder = await LabOrder.findOne({ bookingId: booking._id }).session(session).lean();
        if (labOrder && ['collected', 'received_at_lab', 'processing', 'report_published'].includes(labOrder.status)) {
          throw new HttpError(409, 'Cannot cancel a lab order after sample collection', undefined, 'CONFLICT');
        }
      } else if (booking.category === 'ambulance') {
        const trip = await AmbulanceTrip.findOne({ bookingId: booking._id }).session(session);
        if (trip) {
          if (['boarded', 'in_transit', 'dropped', 'completed'].includes(trip.status)) {
            throw new HttpError(409, 'Cannot cancel an ambulance trip after boarding', undefined, 'CONFLICT');
          }
          if (['requested', 'dispatched', 'en_route', 'arrived'].includes(trip.status)) {
            trip.status = 'cancelled';
            trip.version += 1;
            await trip.save({ session });
          }
        }
      }

      // Cancel open/accepted jobs and invalidate all pending handshakes on this booking.
      const activeJobs = await Job.find({
        bookingId: booking._id,
        status: { $in: ['offered', 'accepted'] },
      })
        .select('_id')
        .session(session)
        .lean();
      if (activeJobs.length > 0) {
        const jobIds = activeJobs.map(j => j._id);
        await Job.updateMany(
          { _id: { $in: jobIds } },
          { $set: { status: 'cancelled' }, $inc: { assignmentVersion: 1 } },
          { session },
        );
        await HandshakeChallenge.updateMany(
          { jobId: { $in: jobIds }, status: 'pending' },
          { $set: { status: 'invalidated' } },
          { session },
        );
      }

      // Reserve refund automatically if online payment was already captured.
      if (booking.paymentStatus === 'captured' && quote.refundMinor > 0) {
        const captured = await PaymentAttempt.findOne({
          bookingId: booking._id,
          status: 'captured',
        })
          .sort({ capturedAt: -1, _id: -1 })
          .session(session)
          .lean();
        if (captured) {
          const idemKey = `cancel:${booking._id.toString()}`;
          await RefundRequest.findOneAndUpdate(
            { idempotencyKey: idemKey },
            {
              $setOnInsert: {
                bookingId: booking._id,
                paymentAttemptId: captured._id,
                requestedBy: auth.accountId,
                amountMinor: Math.min(quote.refundMinor, captured.amountMinor),
                currency: 'INR',
                status: 'reserved',
                reason: body.reason,
              },
            },
            { upsert: true, session },
          );
        }
      } else {
        await FinancialObligation.updateMany(
          { bookingId: booking._id, status: 'not_eligible' },
          { $set: { status: 'voided', holdReason: 'booking_cancelled' }, $inc: { version: 1 } },
          { session },
        );
      }

      booking.status = 'cancelled';
      booking.cancellationReason = body.reason;
      booking.cancelledAt = now();
      booking.refundAmountMinor = quote.refundMinor;
      booking.version += 1;
      await booking.save({ session });

      await enqueueOutbox(
        {
          type: 'booking.cancelled',
          aggregateType: 'booking',
          aggregateId: booking._id.toString(),
          aggregateVersion: booking.version,
          payload: { category: booking.category, displayRef: booking.displayRef, reason: body.reason },
        },
        session,
      );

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

router.get('/bookings', requireAuth(['patient', 'partner']), async (req, res) => {
  const auth = getAuth(res);
  let filter: Record<string, unknown>;
  if (auth.context === 'patient') {
    filter = { bookerAccountId: auth.accountId };
  } else {
    const memberships = await OrgMembership.find({ accountId: auth.accountId, status: 'active' }).lean();
    filter = { organizationId: { $in: memberships.map(m => m.organizationId) } };
  }
  if (typeof req.query.status === 'string' && ['confirmed', 'in_progress', 'completed', 'cancelled'].includes(req.query.status)) {
    filter.status = req.query.status;
  }
  if (typeof req.query.category === 'string' && (INITIAL_CATEGORIES as readonly string[]).includes(req.query.category)) {
    filter.category = req.query.category;
  }
  if (typeof req.query.branchId === 'string' && /^[a-fA-F0-9]{24}$/.test(req.query.branchId)) {
    filter.branchId = req.query.branchId;
  }

  const rows = await Booking.find(filter).sort({ createdAt: -1 }).limit(100).lean();
  const bookingIds = rows.map(r => r._id);
  const orgIds = [...new Set(rows.map(r => r.organizationId.toString()))];
  const branchIds = [...new Set(rows.map(r => r.branchId.toString()))];
  const patientIds = [...new Set(rows.map(r => r.patientId.toString()))];

  const [orgs, branches, patients, appts, pharmOrders, labOrders, trips, jobs] = await Promise.all([
    ProviderOrg.find({ _id: { $in: orgIds } }).select('displayName').lean(),
    Branch.find({ _id: { $in: branchIds } }).select('name').lean(),
    PatientProfile.find({ _id: { $in: patientIds } }).select('fullName').lean(),
    Appointment.find({ bookingId: { $in: bookingIds } }).select('bookingId status mode mediaStatus').lean(),
    PharmacyOrder.find({ bookingId: { $in: bookingIds } }).select('bookingId fulfillmentStatus rxStatus').lean(),
    LabOrder.find({ bookingId: { $in: bookingIds }, parentOrderId: null }).select('bookingId status collectionMode reportRecordId').lean(),
    AmbulanceTrip.find({ bookingId: { $in: bookingIds } }).select('bookingId status requestKind').lean(),
    Job.find({ bookingId: { $in: bookingIds }, status: { $in: ['offered', 'accepted', 'in_progress'] } })
      .select('bookingId status assignedWorkerId currentStageId codAmountMinor codCollectedMinor')
      .lean(),
  ]);

  const orgMap = new Map(orgs.map(o => [o._id.toString(), o.displayName]));
  const branchMap = new Map(branches.map(b => [b._id.toString(), b.name]));
  const patientMap = new Map(patients.map(p => [p._id.toString(), p.fullName]));
  const apptMap = new Map(appts.map(a => [a.bookingId.toString(), { type: 'appointment', id: a._id.toString(), status: a.status, mode: a.mode, mediaStatus: a.mediaStatus }]));
  const pharmMap = new Map(pharmOrders.map(o => [o.bookingId.toString(), { type: 'pharmacy_order', id: o._id.toString(), status: o.fulfillmentStatus, rxStatus: o.rxStatus }]));
  const labMap = new Map(labOrders.map(o => [o.bookingId.toString(), { type: 'lab_order', id: o._id.toString(), status: o.status, collectionMode: o.collectionMode, reportRecordId: o.reportRecordId?.toString() ?? null }]));
  const tripMap = new Map(trips.map(t => [t.bookingId.toString(), { type: 'ambulance_trip', id: t._id.toString(), status: t.status, requestKind: t.requestKind }]));
  const jobMap = new Map(jobs.map(j => [j.bookingId.toString(), { id: j._id.toString(), status: j.status, assignedWorkerId: j.assignedWorkerId?.toString() ?? null, currentStageId: j.currentStageId, codAmountMinor: j.codAmountMinor, codCollectedMinor: j.codCollectedMinor }]));

  res.status(200).json({
    items: rows.map(b => {
      const id = b._id.toString();
      const serviceEntity =
        b.category === 'doctor' ? apptMap.get(id) ?? null
        : b.category === 'pharmacy' ? pharmMap.get(id) ?? null
        : b.category === 'laboratory' ? labMap.get(id) ?? null
        : tripMap.get(id) ?? null;
      return {
        id,
        displayRef: b.displayRef,
        category: b.category,
        status: b.status,
        paymentStatus: b.paymentStatus,
        scheduledStartAt: b.scheduledStartAt?.toISOString() ?? null,
        amounts: b.amounts,
        orgDisplayName: orgMap.get(b.organizationId.toString()) ?? null,
        branchName: branchMap.get(b.branchId.toString()) ?? null,
        patientName: patientMap.get(b.patientId.toString()) ?? null,
        serviceEntity,
        activeJob: jobMap.get(id) ?? null,
        version: b.version,
      };
    }),
  });
});

router.get('/bookings/:bookingId', requireAuth(['patient', 'partner', 'admin']), async (req, res) => {
  const auth = getAuth(res);
  const bookingId = objectIdSchema.parse(req.params.bookingId);
  const b = await Booking.findById(bookingId).lean();
  if (!b) throw new HttpError(404, 'Booking not found', undefined, 'NOT_FOUND');

  if (auth.context === 'patient') {
    if (b.bookerAccountId.toString() !== auth.accountId) {
      await assertPatientAccess(auth.accountId, b.patientId.toString(), 'booking');
    }
  } else if (auth.context === 'partner') {
    await assertOrgMember(auth.accountId, b.organizationId.toString(), undefined, b.branchId.toString());
  } else if (!auth.permissions.includes('bookings.read')) {
    throw new HttpError(403, 'Insufficient permission', undefined, 'FORBIDDEN');
  }

  const [org, branch, patient, appt, pharmOrder, labOrder, trip, activeJob, latestPayment] = await Promise.all([
    ProviderOrg.findById(b.organizationId).select('displayName').lean(),
    Branch.findById(b.branchId).select('name addressLine city postalCode').lean(),
    PatientProfile.findById(b.patientId).select('fullName').lean(),
    b.category === 'doctor' ? Appointment.findOne({ bookingId: b._id }).lean() : null,
    b.category === 'pharmacy' ? PharmacyOrder.findOne({ bookingId: b._id }).lean() : null,
    b.category === 'laboratory' ? LabOrder.findOne({ bookingId: b._id }).sort({ createdAt: -1 }).lean() : null,
    b.category === 'ambulance' ? AmbulanceTrip.findOne({ bookingId: b._id }).lean() : null,
    Job.findOne({ bookingId: b._id, status: { $in: ['offered', 'accepted', 'in_progress'] } }).lean(),
    PaymentAttempt.findOne({ bookingId: b._id }).sort({ createdAt: -1 }).lean(),
  ]);

  const serviceEntity = appt
    ? { type: 'appointment', id: appt._id.toString(), status: appt.status, mode: appt.mode, mediaStatus: appt.mediaStatus, prescriptionRecordId: appt.prescriptionRecordId?.toString() ?? null }
    : pharmOrder
      ? {
          type: 'pharmacy_order',
          id: pharmOrder._id.toString(),
          status: pharmOrder.fulfillmentStatus,
          rxStatus: pharmOrder.rxStatus,
          items: pharmOrder.items.map(i => ({
            offeringId: i.offeringId.toString(),
            qty: i.qty,
            reserved: i.reserved,
            substitutedFromOfferingId: i.substitutedFromOfferingId?.toString() ?? null,
            approvedByPatient: i.approvedByPatient,
          })),
        }
      : labOrder
        ? { type: 'lab_order', id: labOrder._id.toString(), status: labOrder.status, collectionMode: labOrder.collectionMode, reportRecordId: labOrder.reportRecordId?.toString() ?? null }
        : trip
          ? {
              type: 'ambulance_trip',
              id: trip._id.toString(),
              status: trip.status,
              requestKind: trip.requestKind,
              vehicleId: trip.vehicleId?.toString() ?? null,
              driverAccountId: trip.driverAccountId?.toString() ?? null,
              fareEstimateMinor: trip.fareEstimateMinor,
              finalFareMinor: trip.finalFareMinor,
              fareStatus: trip.fareStatus,
            }
          : null;

  res.status(200).json({
    id: b._id.toString(),
    displayRef: b.displayRef,
    patientId: b.patientId.toString(),
    patientName: patient?.fullName ?? null,
    organizationId: b.organizationId.toString(),
    orgDisplayName: org?.displayName ?? null,
    branchId: b.branchId.toString(),
    branchName: branch?.name ?? null,
    branchAddress: branch ? `${branch.addressLine}, ${branch.city} ${branch.postalCode}` : null,
    enrollmentId: b.enrollmentId.toString(),
    category: b.category,
    status: b.status,
    paymentStatus: b.paymentStatus,
    latestPayment: latestPayment
      ? { id: latestPayment._id.toString(), method: latestPayment.method, status: latestPayment.status, provider: latestPayment.provider }
      : null,
    items: b.items,
    amounts: b.amounts,
    scheduledStartAt: b.scheduledStartAt?.toISOString() ?? null,
    serviceEntity,
    activeJob: activeJob
      ? {
          id: activeJob._id.toString(),
          jobType: activeJob.jobType,
          status: activeJob.status,
          assignedWorkerId: activeJob.assignedWorkerId?.toString() ?? null,
          assignmentVersion: activeJob.assignmentVersion,
          currentStageId: activeJob.currentStageId,
          codAmountMinor: activeJob.codAmountMinor,
          codCollectedMinor: activeJob.codCollectedMinor,
        }
      : null,
    version: b.version,
  });
});

router.get('/capacity-windows', async (req, res) => {
  const enrollmentId = objectIdSchema.parse(req.query.enrollmentId);
  const rows = await CapacityWindow.find({
    enrollmentId,
    startAt: { $gte: now() },
    $expr: { $lt: ['$reservedUnits', '$maxUnits'] },
  })
    .sort({ startAt: 1 })
    .limit(100)
    .lean();
  res.status(200).json({
    items: rows.map(w => ({
      id: w._id.toString(),
      resourceKey: w.resourceKey,
      startAt: w.startAt.toISOString(),
      endAt: w.endAt.toISOString(),
      availableUnits: w.maxUnits - w.reservedUnits,
    })),
  });
});

const createCapacityWindowsSchema = {
  params: z.object({ orgId: objectIdSchema }),
  body: z.object({
    branchId: objectIdSchema,
    enrollmentId: objectIdSchema,
    resourceKey: z.string().min(1).max(80),
    windows: z
      .array(
        z.object({
          startAt: isoDateTimeSchema,
          endAt: isoDateTimeSchema,
          maxUnits: z.number().int().min(1).max(500),
        }),
      )
      .min(1)
      .max(100),
  }),
};

router.post(
  '/providers/orgs/:orgId/capacity-windows',
  requireAuth(['partner']),
  validate(createCapacityWindowsSchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { params, body } = getValidated<typeof createCapacityWindowsSchema>(res);
    await assertOrgMember(auth.accountId, params.orgId, ['owner', 'manager'], body.branchId);
    const enrollment = await ServiceEnrollment.findOne({
      _id: body.enrollmentId,
      organizationId: params.orgId,
      branchId: body.branchId,
    }).lean();
    if (!enrollment) {
      throw new HttpError(404, 'Enrollment not found for organization and branch', undefined, 'NOT_FOUND');
    }
    const created: string[] = [];
    for (const w of body.windows) {
      const startAt = new Date(w.startAt);
      const endAt = new Date(w.endAt);
      if (endAt <= startAt) {
        throw new HttpError(400, 'Window endAt must be after startAt', undefined, 'VALIDATION_FAILED');
      }
      const doc = await CapacityWindow.findOneAndUpdate(
        {
          branchId: body.branchId,
          resourceKey: body.resourceKey,
          startAt,
          endAt,
        },
        {
          $setOnInsert: {
            organizationId: params.orgId,
            enrollmentId: body.enrollmentId,
            category: enrollment.category,
            reservedUnits: 0,
          },
          $set: { maxUnits: w.maxUnits },
        },
        { upsert: true, new: true },
      );
      created.push(doc._id.toString());
    }
    res.status(201).json({ ids: created, count: created.length });
  },
);

const rescheduleQuoteSchema = {
  params: z.object({ bookingId: objectIdSchema }),
  body: z.object({ newCapacityWindowId: objectIdSchema }),
};

router.post(
  '/bookings/:bookingId/reschedule-quote',
  requireAuth(['patient']),
  validate(rescheduleQuoteSchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { params, body } = getValidated<typeof rescheduleQuoteSchema>(res);
    const booking = await Booking.findOne({
      _id: params.bookingId,
      bookerAccountId: auth.accountId,
      status: 'confirmed',
    }).lean();
    if (!booking) {
      throw new HttpError(404, 'Confirmed booking not found', undefined, 'NOT_FOUND');
    }
    const target = await CapacityWindow.findOne({
      _id: body.newCapacityWindowId,
      enrollmentId: booking.enrollmentId,
    }).lean();
    if (!target) {
      throw new HttpError(404, 'Target capacity window not found for this booking', undefined, 'NOT_FOUND');
    }
    const availableUnits = Math.max(0, target.maxUnits - target.reservedUnits);
    const policy = await CancellationPolicy.findOne({
      category: booking.category,
      active: true,
      effectiveAt: { $lte: now() },
    })
      .sort({ version: -1 })
      .lean();
    const penaltyEstimate = policy
      ? computeCancellationQuote({
          totalMinor: booking.amounts?.totalMinor ?? 0,
          scheduledStartAt: booking.scheduledStartAt ?? null,
          policy,
          asOf: now(),
        })
      : null;
    res.status(200).json({
      bookingId: booking._id.toString(),
      newCapacityWindowId: target._id.toString(),
      startAt: target.startAt.toISOString(),
      endAt: target.endAt.toISOString(),
      available: availableUnits > 0 && target.startAt > now(),
      availableUnits,
      feeMinor: 0,
      cancellationPolicyVersion: penaltyEstimate?.policyVersion ?? null,
      policyConfigured: penaltyEstimate !== null,
    });
  },
);

export default router;
