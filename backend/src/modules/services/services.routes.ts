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
  dateOnlySchema,
  nonNegativeMinorSchema,
  objectIdSchema,
} from '../../shared/contracts.js';
import { Booking, PricingPolicy } from '../bookings/bookings.model.js';
import { computeQuoteTotals } from '../bookings/pricing.js';
import { FinancialObligation } from '../finance/finance.model.js';
import {
  assertOrgMember,
  getAuth,
  requireAuth,
  requireOrgScope,
  requirePermission,
} from '../identity/auth.middleware.js';
import { OrgMembership } from '../identity/identity.model.js';
import { Job, NotificationInbox } from '../jobs/jobs.model.js';
import { assertPatientAccess } from '../patients/patients.access.js';
import { FamilyLink, PatientProfile } from '../patients/patients.model.js';
import { checkVehicleEligibility } from '../providers/eligibility.js';
import { Branch, ProviderOrg, ServiceEnrollment, Vehicle } from '../providers/providers.model.js';
import { HealthRecord } from '../records/records.model.js';
import { closeVisitGrants } from '../records/records.routes.js';
import {
  AmbulanceTrip,
  Appointment,
  CONSULTATION_MODES,
  DoctorReview,
  LabOrder,
  PharmacyOrder,
  PharmacyQuote,
  PharmacyStock,
  RefillReminder,
  SosIncident,
  SpecimenBarcode,
  releaseReservedPharmacyStock,
} from './services.model.js';
import {
  canTransitionAppointment,
  canTransitionLab,
  canTransitionPharmacy,
  canTransitionTrip,
  completesLabBooking,
  completesPharmacyBooking,
  completesTripBooking,
} from './transitions.js';

const router = Router();

async function assertBookingActorAccess(
  auth: { accountId: string; context: string },
  booking: { bookerAccountId: { toString(): string }; patientId: { toString(): string }; organizationId: { toString(): string } },
) {
  if (auth.context === 'patient') {
    if (booking.bookerAccountId.toString() !== auth.accountId) {
      await assertPatientAccess(auth.accountId, booking.patientId.toString(), 'booking');
    }
    return;
  }
  await assertOrgMember(auth.accountId, booking.organizationId.toString());
}

async function assertFulfillmentActorAccess(
  auth: { accountId: string; context: string },
  organizationId: string,
  bookingId: string,
) {
  if (auth.context === 'partner') {
    await assertOrgMember(auth.accountId, organizationId);
    return;
  }
  const assignedJob = await Job.exists({
    bookingId,
    assignedWorkerId: auth.accountId,
    status: { $in: ['accepted', 'in_progress'] },
  });
  if (!assignedJob) {
    throw new HttpError(403, 'Caller is not assigned to this fulfillment job', undefined, 'FORBIDDEN');
  }
}

async function markObligationEligibleOnce(
  bookingId: string,
  session: Parameters<Parameters<typeof withTransaction>[0]>[0],
) {
  await Booking.updateOne(
    { _id: bookingId, status: { $in: ['confirmed', 'in_progress'] } },
    { $set: { status: 'completed' }, $inc: { version: 1 } },
    { session },
  );
  await FinancialObligation.updateOne(
    { bookingId, kind: 'partner_payout', status: 'not_eligible' },
    { $set: { status: 'eligible' }, $inc: { version: 1 } },
    { session },
  );
}

// ---------- C8A: Doctors ----------
const createAppointmentSchema = {
  body: z.object({
    bookingId: objectIdSchema,
    practitionerAccountId: objectIdSchema,
    mode: z.enum(CONSULTATION_MODES),
  }),
};

router.post(
  '/appointments',
  requireAuth(['patient', 'partner']),
  validate(createAppointmentSchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { body } = getValidated<typeof createAppointmentSchema>(res);
    const booking = await Booking.findById(body.bookingId).lean();
    if (!booking || booking.category !== 'doctor') {
      throw new HttpError(400, 'Doctor booking not found', undefined, 'BAD_REQUEST');
    }
    await assertBookingActorAccess(auth, booking);
    const isTeleconsult = body.mode === 'video' || body.mode === 'audio' || body.mode === 'chat';
    const appt = await Appointment.create({
      bookingId: booking._id,
      organizationId: booking.organizationId,
      branchId: booking.branchId,
      patientId: booking.patientId,
      practitionerAccountId: body.practitionerAccountId,
      mode: body.mode,
      status: 'scheduled',
      mediaStatus: isTeleconsult ? 'unconfigured' : 'not_applicable',
    });
    res.status(201).json({
      id: appt._id.toString(),
      mode: appt.mode,
      status: appt.status,
      mediaStatus: appt.mediaStatus,
    });
  },
);

const apptTransitionSchema = {
  params: z.object({ appointmentId: objectIdSchema }),
  body: z.object({
    nextStatus: z.enum(['checked_in', 'in_consultation', 'completed', 'no_show', 'cancelled']),
    prescriptionRecordId: objectIdSchema.optional(),
  }),
};

router.post(
  '/appointments/:appointmentId/transition',
  requireAuth(['partner']),
  validate(apptTransitionSchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { params, body } = getValidated<typeof apptTransitionSchema>(res);

    const updated = await withTransaction(async session => {
      const appt = await Appointment.findById(params.appointmentId).session(session);
      if (!appt) throw new HttpError(404, 'Appointment not found', undefined, 'NOT_FOUND');
      if (appt.practitionerAccountId.toString() !== auth.accountId) {
        throw new HttpError(403, 'Only the assigned practitioner can update this appointment', undefined, 'FORBIDDEN');
      }
      if (!canTransitionAppointment(appt.status, body.nextStatus)) {
        throw new HttpError(
          409,
          `Invalid appointment transition from ${appt.status} to ${body.nextStatus}`,
          undefined,
          'CONFLICT',
        );
      }

      appt.status = body.nextStatus;
      appt.version += 1;
      if (body.prescriptionRecordId) {
        const rec = await HealthRecord.findById(body.prescriptionRecordId).session(session).lean();
        if (!rec || rec.patientId.toString() !== appt.patientId.toString()) {
          throw new HttpError(400, 'Prescription record must belong to this patient', undefined, 'BAD_REQUEST');
        }
        appt.prescriptionRecordId = rec._id;
      }
      if (body.nextStatus === 'completed') {
        appt.completedAt = now();
        await markObligationEligibleOnce(appt.bookingId.toString(), session);
      }
      await appt.save({ session });
      return appt;
    });

    if (body.nextStatus === 'completed') {
      await closeVisitGrants(updated.bookingId.toString());
    }

    res.status(200).json({ id: updated._id.toString(), status: updated.status, version: updated.version });
  },
);

// ---------- C8B: Retail Pharmacy (strict quantity-decrement reservation) ----------
const upsertStockSchema = {
  params: z.object({ orgId: objectIdSchema, offeringId: objectIdSchema }),
  body: z.object({
    branchId: objectIdSchema,
    batchCode: z.string().min(1).max(60),
    expiryDate: dateOnlySchema,
    quantityOnHand: z.number().int().min(0),
  }),
};

router.put(
  '/providers/orgs/:orgId/pharmacy/stock/:offeringId',
  requireAuth(['partner']),
  requireOrgScope(req => req.params.orgId as string | undefined, ['owner', 'manager', 'pharmacist']),
  validate(upsertStockSchema),
  async (_req, res) => {
    const { params, body } = getValidated<typeof upsertStockSchema>(res);
    const stock = await PharmacyStock.findOneAndUpdate(
      { offeringId: params.offeringId, organizationId: params.orgId },
      {
        $set: {
          branchId: body.branchId,
          batchCode: body.batchCode,
          expiryDate: body.expiryDate,
          quantityOnHand: body.quantityOnHand,
        },
        $setOnInsert: { quantityReserved: 0 },
      },
      { upsert: true, new: true },
    );
    res.status(200).json({
      offeringId: stock.offeringId.toString(),
      quantityOnHand: stock.quantityOnHand,
      quantityReserved: stock.quantityReserved,
    });
  },
);

const reserveOrderSchema = {
  body: z.object({
    bookingId: objectIdSchema,
    rxRequired: z.boolean().default(false),
    items: z
      .array(z.object({ offeringId: objectIdSchema, qty: z.number().int().min(1).max(100) }))
      .min(1),
  }),
};

router.post(
  '/pharmacy/orders',
  requireAuth(['patient', 'partner']),
  validate(reserveOrderSchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { body } = getValidated<typeof reserveOrderSchema>(res);

    const bookingCheck = await Booking.findById(body.bookingId).lean();
    if (!bookingCheck || bookingCheck.category !== 'pharmacy') {
      throw new HttpError(400, 'Pharmacy booking not found', undefined, 'BAD_REQUEST');
    }
    await assertBookingActorAccess(auth, bookingCheck);

    const order = await withTransaction(async session => {
      const booking = await Booking.findById(body.bookingId).session(session).lean();
      if (!booking || booking.category !== 'pharmacy') {
        throw new HttpError(400, 'Pharmacy booking not found', undefined, 'BAD_REQUEST');
      }

      // Strict atomic quantity reservation per line item.
      for (const item of body.items) {
        const reserved = await PharmacyStock.findOneAndUpdate(
          {
            offeringId: item.offeringId,
            organizationId: booking.organizationId,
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

      const [created] = await PharmacyOrder.create(
        [
          {
            bookingId: booking._id,
            organizationId: booking.organizationId,
            branchId: booking.branchId,
            patientId: booking.patientId,
            rxStatus: body.rxRequired ? 'pending_review' : 'not_required',
            fulfillmentStatus: 'accepted',
            items: body.items.map(i => ({ offeringId: i.offeringId, qty: i.qty, reserved: true })),
          },
        ],
        { session },
      );
      if (!created) throw new HttpError(500, 'Failed to create pharmacy order');
      return created;
    });

    res.status(201).json({
      id: order._id.toString(),
      rxStatus: order.rxStatus,
      fulfillmentStatus: order.fulfillmentStatus,
    });
  },
);

const acceptPharmacyQuoteSchema = { params: z.object({ quoteId: objectIdSchema }) };

router.post(
  '/pharmacy/quotes/:quoteId/accept',
  requireAuth(['patient']),
  validate(acceptPharmacyQuoteSchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { params } = getValidated<typeof acceptPharmacyQuoteSchema>(res);

    const result = await withTransaction(async session => {
      const current = now();
      const target = await PharmacyQuote.findById(params.quoteId).session(session);
      if (!target || target.status !== 'open' || target.validUntil <= current) {
        throw new HttpError(409, 'Pharmacy quote is expired or unavailable', undefined, 'CONFLICT');
      }
      await assertPatientAccess(auth.accountId, target.patientId.toString(), 'booking');

      const enrollment = await ServiceEnrollment.findOne({
        organizationId: target.organizationId,
        branchId: target.branchId,
        category: 'pharmacy',
      })
        .session(session)
        .lean();
      if (!enrollment) {
        throw new HttpError(409, 'Pharmacy enrollment not found', undefined, 'CONFLICT');
      }

      // Reserve stock immediately inside the accept transaction (confirmed decision #3).
      for (const item of target.items) {
        const reserved = await PharmacyStock.findOneAndUpdate(
          {
            offeringId: item.offeringId,
            organizationId: target.organizationId,
            $expr: {
              $gte: [{ $subtract: ['$quantityOnHand', '$quantityReserved'] }, item.qty],
            },
          },
          { $inc: { quantityReserved: item.qty } },
          { new: true, session },
        );
        if (!reserved) {
          throw new HttpError(409, 'Insufficient pharmacy stock to accept quote', undefined, 'CONFLICT');
        }
      }

      target.status = 'accepted';
      target.version += 1;
      await target.save({ session });

      await PharmacyQuote.updateMany(
        { requestGroupId: target.requestGroupId, _id: { $ne: target._id }, status: 'open' },
        { $set: { status: 'rejected' }, $inc: { version: 1 } },
        { session },
      );

      const policy = await PricingPolicy.findOne({
        category: 'pharmacy',
        active: true,
        effectiveAt: { $lte: current },
      })
        .sort({ version: -1 })
        .session(session)
        .lean();
      if (!policy) {
        throw new HttpError(501, 'Pricing policy is not configured for pharmacy', undefined, 'NOT_CONFIGURED');
      }

      const totals = target.items.length > 0
        ? computeQuoteTotals(
            target.items.map(i => ({
              offeringId: i.offeringId.toString(),
              titleSnapshot: 'Quoted medicine',
              unitPriceMinor: i.unitPriceMinor,
              qty: i.qty,
            })),
            {
              version: policy.version,
              platformFeeMinor: policy.platformFeeMinor,
              platformFeeBps: policy.platformFeeBps,
              deliveryFeeMinor: policy.deliveryFeeMinor,
              taxBps: policy.taxBps,
              currency: policy.currency,
            },
          )
        : {
            items: [],
            subtotalMinor: target.totalMinor,
            platformFeeMinor: 0,
            deliveryFeeMinor: 0,
            taxMinor: 0,
            totalMinor: target.totalMinor,
            currency: 'INR' as const,
            pricingPolicyVersion: policy.version,
          };

      const displayRef = `HH24-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
      const [booking] = await Booking.create(
        [
          {
            displayRef,
            bookerAccountId: target.bookerAccountId ?? auth.accountId,
            patientId: target.patientId,
            organizationId: target.organizationId,
            branchId: target.branchId,
            enrollmentId: enrollment._id,
            category: 'pharmacy',
            quoteId: target._id,
            capacityWindowId: null,
            scheduledStartAt: null,
            items: totals.items,
            amounts: {
              subtotalMinor: totals.subtotalMinor,
              platformFeeMinor: totals.platformFeeMinor,
              deliveryFeeMinor: totals.deliveryFeeMinor,
              taxMinor: totals.taxMinor,
              totalMinor: totals.totalMinor,
              currency: totals.currency,
              pricingPolicyVersion: totals.pricingPolicyVersion,
            },
            status: 'confirmed',
            paymentStatus: 'unpaid',
          },
        ],
        { session },
      );
      if (!booking) throw new HttpError(500, 'Failed to create booking from quote');

      const [order] = await PharmacyOrder.create(
        [
          {
            bookingId: booking._id,
            organizationId: target.organizationId,
            branchId: target.branchId,
            patientId: target.patientId,
            rxStatus: 'not_required',
            fulfillmentStatus: 'accepted',
            items: target.items.map(i => ({ offeringId: i.offeringId, qty: i.qty, reserved: true })),
          },
        ],
        { session },
      );

      await enqueueOutbox(
        {
          type: 'booking.created',
          aggregateType: 'booking',
          aggregateId: booking._id.toString(),
          aggregateVersion: booking.version,
          payload: { category: 'pharmacy', displayRef: booking.displayRef, source: 'pharmacy_quote' },
        },
        session,
      );

      return { target, booking, order };
    });

    res.status(200).json({
      id: result.target._id.toString(),
      status: result.target.status,
      bookingId: result.booking._id.toString(),
      displayRef: result.booking.displayRef,
      pharmacyOrderId: result.order?._id.toString() ?? null,
    });
  },
);

const pharmacyTransitionSchema = {
  params: z.object({ orderId: objectIdSchema }),
  body: z.object({
    nextStatus: z.enum([
      'packed',
      'ready',
      'assigned',
      'picked_up',
      'delivered',
      'self_picked_up',
      'returned',
    ]),
  }),
};

// Partner 'picked_up' does NOT complete the booking or trigger payout eligibility (fixes A13).
router.post(
  '/pharmacy/orders/:orderId/transition',
  requireAuth(['partner', 'rider']),
  validate(pharmacyTransitionSchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { params, body } = getValidated<typeof pharmacyTransitionSchema>(res);

    const orderCheck = await PharmacyOrder.findById(params.orderId).lean();
    if (!orderCheck) throw new HttpError(404, 'Pharmacy order not found', undefined, 'NOT_FOUND');
    await assertFulfillmentActorAccess(auth, orderCheck.organizationId.toString(), orderCheck.bookingId.toString());

    const updated = await withTransaction(async session => {
      const order = await PharmacyOrder.findById(params.orderId).session(session);
      if (!order) throw new HttpError(404, 'Pharmacy order not found', undefined, 'NOT_FOUND');
      if (!canTransitionPharmacy(order.fulfillmentStatus, body.nextStatus)) {
        throw new HttpError(
          409,
          `Invalid pharmacy transition from ${order.fulfillmentStatus} to ${body.nextStatus}`,
          undefined,
          'CONFLICT',
        );
      }
      if (
        ['packed', 'ready', 'assigned'].includes(body.nextStatus) &&
        ['pending_review', 'rejected', 'clarification_requested'].includes(order.rxStatus)
      ) {
        throw new HttpError(
          409,
          `Cannot advance order to ${body.nextStatus} while prescription status is ${order.rxStatus}`,
          undefined,
          'CONFLICT',
        );
      }
      if (
        completesPharmacyBooking(body.nextStatus) &&
        order.items.some(i => i.approvedByPatient === false)
      ) {
        throw new HttpError(
          409,
          'Cannot complete order while a medicine substitution awaits patient approval',
          undefined,
          'CONFLICT',
        );
      }
      order.fulfillmentStatus = body.nextStatus;
      order.version += 1;
      await order.save({ session });

      if (completesPharmacyBooking(body.nextStatus)) {
        // Deduct reserved stock from on-hand inventory on final fulfillment.
        for (const item of order.items) {
          if (item.reserved) {
            await PharmacyStock.updateOne(
              { offeringId: item.offeringId, quantityReserved: { $gte: item.qty } },
              { $inc: { quantityOnHand: -item.qty, quantityReserved: -item.qty } },
              { session },
            );
          }
        }
        await markObligationEligibleOnce(order.bookingId.toString(), session);
      } else if (body.nextStatus === 'returned') {
        await releaseReservedPharmacyStock(order, session);
        await order.save({ session });
      }
      return order;
    });

    res.status(200).json({
      id: updated._id.toString(),
      fulfillmentStatus: updated.fulfillmentStatus,
      completedBooking: completesPharmacyBooking(updated.fulfillmentStatus),
    });
  },
);

// ---------- C8C: Laboratory ----------
const createLabOrderSchema = {
  body: z.object({
    bookingId: objectIdSchema,
    collectionMode: z.enum(['home', 'centre']),
    codAmountMinor: nonNegativeMinorSchema.default(0),
  }),
};

router.post(
  '/lab/orders',
  requireAuth(['patient', 'partner']),
  validate(createLabOrderSchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { body } = getValidated<typeof createLabOrderSchema>(res);
    const booking = await Booking.findById(body.bookingId).lean();
    if (!booking || booking.category !== 'laboratory') {
      throw new HttpError(400, 'Laboratory booking not found', undefined, 'BAD_REQUEST');
    }
    await assertBookingActorAccess(auth, booking);

    const existing = await LabOrder.exists({ bookingId: booking._id, parentOrderId: null });
    if (existing) {
      throw new HttpError(409, 'Lab order already exists for this booking', undefined, 'CONFLICT');
    }

    const order = await LabOrder.create({
      bookingId: booking._id,
      organizationId: booking.organizationId,
      branchId: booking.branchId,
      patientId: booking.patientId,
      collectionMode: body.collectionMode,
      codAmountMinor: body.codAmountMinor,
      status: 'booked',
      parentOrderId: null,
    });
    res.status(201).json({
      id: order._id.toString(),
      bookingId: order.bookingId.toString(),
      collectionMode: order.collectionMode,
      status: order.status,
    });
  },
);

const specimenSchema = {
  params: z.object({ labOrderId: objectIdSchema }),
  body: z.object({ barcode: z.string().min(3).max(60) }),
};

router.post(
  '/lab/orders/:labOrderId/specimens',
  requireAuth(['partner', 'rider']),
  validate(specimenSchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { params, body } = getValidated<typeof specimenSchema>(res);
    const order = await LabOrder.findById(params.labOrderId).lean();
    if (!order) throw new HttpError(404, 'Lab order not found', undefined, 'NOT_FOUND');
    await assertFulfillmentActorAccess(auth, order.organizationId.toString(), order.bookingId.toString());

    const specimen = await SpecimenBarcode.create({
      organizationId: order.organizationId,
      labOrderId: order._id,
      patientId: order.patientId,
      barcode: body.barcode,
      collectedBy: auth.accountId,
      collectedAt: now(),
      custodyStatus: 'collected',
    });
    res.status(201).json({
      id: specimen._id.toString(),
      barcode: specimen.barcode,
      custodyStatus: specimen.custodyStatus,
    });
  },
);

const labTransitionSchema = {
  params: z.object({ labOrderId: objectIdSchema }),
  body: z.object({
    nextStatus: z.enum([
      'assigned',
      'collected',
      'received_at_lab',
      'sample_rejected',
      'recollection_required',
      'processing',
      'report_published',
    ]),
    reportRecordId: objectIdSchema.optional(),
  }),
};

// Payout eligible ONLY when report_published (never on sample pickup/receipt).
router.post(
  '/lab/orders/:labOrderId/transition',
  requireAuth(['partner', 'rider']),
  validate(labTransitionSchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { params, body } = getValidated<typeof labTransitionSchema>(res);

    const orderCheck = await LabOrder.findById(params.labOrderId).lean();
    if (!orderCheck) throw new HttpError(404, 'Lab order not found', undefined, 'NOT_FOUND');
    await assertFulfillmentActorAccess(auth, orderCheck.organizationId.toString(), orderCheck.bookingId.toString());

    const updated = await withTransaction(async session => {
      const order = await LabOrder.findById(params.labOrderId).session(session);
      if (!order) throw new HttpError(404, 'Lab order not found', undefined, 'NOT_FOUND');
      if (!canTransitionLab(order.status, body.nextStatus)) {
        throw new HttpError(
          409,
          `Invalid lab transition from ${order.status} to ${body.nextStatus}`,
          undefined,
          'CONFLICT',
        );
      }
      if (body.nextStatus === 'report_published') {
        if (!body.reportRecordId) {
          throw new HttpError(400, 'reportRecordId is required to publish report', undefined, 'VALIDATION_FAILED');
        }
        const reportRec = await HealthRecord.findById(body.reportRecordId).session(session).lean();
        if (!reportRec || reportRec.patientId.toString() !== order.patientId.toString()) {
          throw new HttpError(400, 'Report record must belong to this patient', undefined, 'BAD_REQUEST');
        }
        order.reportRecordId = reportRec._id;
        order.reportPublishedAt = now();
        await markObligationEligibleOnce(order.bookingId.toString(), session);
      }
      order.status = body.nextStatus;
      order.version += 1;
      await order.save({ session });
      return order;
    });

    res.status(200).json({
      id: updated._id.toString(),
      status: updated.status,
      completedBooking: completesLabBooking(updated.status),
    });
  },
);

// ---------- C8D: Ambulance Trips & Family SOS ----------
const createTripSchema = {
  body: z.object({
    bookingId: objectIdSchema,
    requestKind: z.enum(['immediate', 'scheduled']),
    pickupCoordinates: z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]),
    dropCoordinates: z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]),
    fareEstimateMinor: nonNegativeMinorSchema,
  }),
};

// Emergency trips never block on payment response.
router.post('/trips', requireAuth(['patient']), validate(createTripSchema), async (_req, res) => {
  const auth = getAuth(res);
  const { body } = getValidated<typeof createTripSchema>(res);
  const booking = await Booking.findById(body.bookingId).lean();
  if (!booking || booking.category !== 'ambulance') {
    throw new HttpError(400, 'Ambulance booking not found', undefined, 'BAD_REQUEST');
  }
  await assertBookingActorAccess(auth, booking);
  const trip = await AmbulanceTrip.create({
    bookingId: body.bookingId,
    requestKind: body.requestKind,
    status: 'requested',
    pickupCoordinates: body.pickupCoordinates,
    dropCoordinates: body.dropCoordinates,
    fareEstimateMinor: body.fareEstimateMinor,
    paymentIndependent: true,
  });
  res.status(201).json({
    id: trip._id.toString(),
    status: trip.status,
    paymentIndependent: trip.paymentIndependent,
  });
});

const acceptDispatchSchema = {
  params: z.object({ tripId: objectIdSchema }),
  body: z.object({
    organizationId: objectIdSchema,
    vehicleId: objectIdSchema,
  }),
};

router.post(
  '/rider/trips/:tripId/accept',
  requireAuth(['rider']),
  validate(acceptDispatchSchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { params, body } = getValidated<typeof acceptDispatchSchema>(res);

    await assertOrgMember(auth.accountId, body.organizationId);
    const ownsVehicle = await Vehicle.exists({ _id: body.vehicleId, organizationId: body.organizationId });
    if (!ownsVehicle) {
      throw new HttpError(403, 'Vehicle does not belong to organization', undefined, 'FORBIDDEN');
    }

    const eligible = await checkVehicleEligibility(body.vehicleId);
    if (!eligible.eligible) {
      throw new HttpError(409, 'Vehicle is not eligible for dispatch', { reasons: eligible.reasons }, 'CONFLICT');
    }

    // Atomic single-winner dispatch claim.
    const claimed = await AmbulanceTrip.findOneAndUpdate(
      { _id: params.tripId, status: 'requested' },
      {
        $set: {
          status: 'dispatched',
          organizationId: body.organizationId,
          vehicleId: body.vehicleId,
          driverAccountId: auth.accountId,
        },
        $inc: { version: 1 },
      },
      { new: true },
    );
    if (!claimed) {
      throw new HttpError(409, 'Trip was already claimed or cancelled', undefined, 'CONFLICT');
    }

    res.status(200).json({ id: claimed._id.toString(), status: claimed.status, version: claimed.version });
  },
);

const tripTransitionSchema = {
  params: z.object({ tripId: objectIdSchema }),
  body: z.object({
    nextStatus: z.enum(['en_route', 'arrived', 'boarded', 'in_transit', 'dropped', 'completed', 'cancelled']),
    finalFareMinor: nonNegativeMinorSchema.optional(),
  }),
};

router.post(
  '/trips/:tripId/transition',
  requireAuth(['rider', 'partner']),
  validate(tripTransitionSchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { params, body } = getValidated<typeof tripTransitionSchema>(res);

    const tripCheck = await AmbulanceTrip.findById(params.tripId).lean();
    if (!tripCheck) throw new HttpError(404, 'Trip not found', undefined, 'NOT_FOUND');
    if (auth.context === 'rider') {
      if (tripCheck.driverAccountId?.toString() !== auth.accountId) {
        throw new HttpError(403, 'Only the assigned driver can update this trip', undefined, 'FORBIDDEN');
      }
    } else if (tripCheck.organizationId) {
      await assertOrgMember(auth.accountId, tripCheck.organizationId.toString());
    } else {
      throw new HttpError(403, 'Trip has no assigned organization', undefined, 'FORBIDDEN');
    }

    const updated = await withTransaction(async session => {
      const trip = await AmbulanceTrip.findById(params.tripId).session(session);
      if (!trip) throw new HttpError(404, 'Trip not found', undefined, 'NOT_FOUND');
      if (!canTransitionTrip(trip.status, body.nextStatus)) {
        throw new HttpError(
          409,
          `Invalid trip transition from ${trip.status} to ${body.nextStatus}`,
          undefined,
          'CONFLICT',
        );
      }
      trip.status = body.nextStatus;
      if (body.finalFareMinor !== undefined) {
        trip.finalFareMinor = body.finalFareMinor;
        trip.fareStatus = 'pending_review';
      }
      trip.version += 1;
      await trip.save({ session });

      if (completesTripBooking(body.nextStatus)) {
        await markObligationEligibleOnce(trip.bookingId.toString(), session);
      }
      return trip;
    });

    res.status(200).json({
      id: updated._id.toString(),
      status: updated.status,
      completedBooking: completesTripBooking(updated.status),
    });
  },
);

const createSosSchema = {
  body: z.object({
    patientId: objectIdSchema,
    coordinates: z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]).optional(),
    accuracyMeters: z.number().min(0).optional(),
  }),
};

router.post('/sos', requireAuth(['patient']), validate(createSosSchema), async (_req, res) => {
  const auth = getAuth(res);
  const { body } = getValidated<typeof createSosSchema>(res);
  await assertPatientAccess(auth.accountId, body.patientId, 'sos');

  const links = await FamilyLink.find({
    patientId: body.patientId,
    status: 'active',
    'scopes.sos': true,
  }).lean();

  const current = now();
  const incident = await SosIncident.create({
    patientId: body.patientId,
    createdByAccountId: auth.accountId,
    status: 'open',
    lastLocation: body.coordinates
      ? {
          lng: body.coordinates[0],
          lat: body.coordinates[1],
          accuracyMeters: body.accuracyMeters ?? null,
          recordedAt: current,
        }
      : { lng: null, lat: null, accuracyMeters: null, recordedAt: null },
    // External push/SMS is unconfigured until I1; inbox entry never claims phone delivery.
    recipients: links.map(l => ({
      accountId: l.delegateAccountId,
      deliveryStatus: 'inbox_created',
      acknowledgedAt: null,
    })),
  });

  if (links.length > 0) {
    await NotificationInbox.insertMany(
      links.map(l => ({
        recipientAccountId: l.delegateAccountId,
        title: 'SOS alert opened',
        body: 'A family SOS incident was created. External SMS/push delivery is not configured yet.',
        type: 'sos.opened',
        entityType: 'sos_incident',
        entityId: incident._id.toString(),
        createdAt: current,
      })),
    );
  }

  await enqueueOutbox({
    type: 'sos.opened',
    aggregateType: 'sos_incident',
    aggregateId: incident._id.toString(),
    aggregateVersion: 1,
    payload: { patientId: body.patientId, recipientCount: links.length },
  });

  await recordAudit({
    actorId: auth.accountId,
    actorContext: auth.context,
    action: 'sos.opened',
    targetType: 'sos_incident',
    targetId: incident._id.toString(),
    requestId: getRequestId(res),
  });

  res.status(201).json({
    id: incident._id.toString(),
    status: incident.status,
    recipientCount: links.length,
    externalDeliveryStatus: 'unconfigured',
  });
});

const acknowledgeSosSchema = { params: z.object({ incidentId: objectIdSchema }) };

router.post(
  '/sos/:incidentId/acknowledge',
  requireAuth(['patient', 'admin']),
  validate(acknowledgeSosSchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { params } = getValidated<typeof acknowledgeSosSchema>(res);
    const incident = await SosIncident.findOneAndUpdate(
      { _id: params.incidentId, status: 'open', 'recipients.accountId': auth.accountId },
      {
        $set: {
          status: 'acknowledged',
          'recipients.$.acknowledgedAt': now(),
        },
      },
      { new: true },
    );
    if (!incident) {
      throw new HttpError(404, 'Open SOS incident for recipient not found', undefined, 'NOT_FOUND');
    }
    res.status(200).json({ id: incident._id.toString(), status: incident.status });
  },
);

router.post('/sos/:incidentId/mark-safe', requireAuth(['patient']), async (req, res) => {
  const auth = getAuth(res);
  const incidentId = objectIdSchema.parse(req.params.incidentId);
  const incident = await SosIncident.findOneAndUpdate(
    { _id: incidentId, createdByAccountId: auth.accountId, status: { $in: ['open', 'acknowledged'] } },
    { $set: { status: 'safe', closedAt: now() } },
    { new: true },
  );
  if (!incident) throw new HttpError(404, 'Active SOS incident not found', undefined, 'NOT_FOUND');
  res.status(200).json({ id: incident._id.toString(), status: incident.status });
});

const rxReviewSchema = {
  params: z.object({ orderId: objectIdSchema }),
  body: z.object({ decision: z.enum(['approved', 'rejected', 'clarification_requested']) }),
};

router.post(
  '/pharmacy/orders/:orderId/rx-review',
  requireAuth(['partner']),
  validate(rxReviewSchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { params, body } = getValidated<typeof rxReviewSchema>(res);
    const order = await PharmacyOrder.findById(params.orderId);
    if (!order) throw new HttpError(404, 'Pharmacy order not found', undefined, 'NOT_FOUND');
    await assertOrgMember(auth.accountId, order.organizationId.toString(), ['owner', 'manager', 'pharmacist']);
    order.rxStatus = body.decision;
    if (body.decision === 'rejected') {
      await releaseReservedPharmacyStock(order);
    }
    order.version += 1;
    await order.save();
    res.status(200).json({ id: order._id.toString(), rxStatus: order.rxStatus });
  },
);

router.get('/appointments', requireAuth(['patient', 'partner']), async (_req, res) => {
  const auth = getAuth(res);
  let rows;
  if (auth.context === 'patient') {
    const bookings = await Booking.find({ bookerAccountId: auth.accountId, category: 'doctor' })
      .select('_id')
      .limit(100)
      .lean();
    rows = await Appointment.find({ bookingId: { $in: bookings.map(b => b._id) } })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
  } else {
    const memberships = await OrgMembership.find({ accountId: auth.accountId, status: 'active' }).lean();
    const adminOrgIds = memberships
      .filter(m => m.role === 'owner' || m.role === 'manager')
      .map(m => m.organizationId);
    const filter =
      adminOrgIds.length > 0
        ? { $or: [{ practitionerAccountId: auth.accountId }, { organizationId: { $in: adminOrgIds } }] }
        : { practitionerAccountId: auth.accountId };
    rows = await Appointment.find(filter).sort({ createdAt: -1 }).limit(100).lean();
  }
  res.status(200).json({
    items: rows.map(a => ({ id: a._id.toString(), bookingId: a.bookingId.toString(), mode: a.mode, status: a.status, mediaStatus: a.mediaStatus })),
  });
});

router.get('/sos', requireAuth(['patient']), async (_req, res) => {
  const auth = getAuth(res);
  const rows = await SosIncident.find({
    $or: [{ createdByAccountId: auth.accountId }, { 'recipients.accountId': auth.accountId }],
  })
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();
  res.status(200).json({
    items: rows.map(i => ({ id: i._id.toString(), patientId: i.patientId.toString(), status: i.status, createdAt: i.createdAt.toISOString() })),
  });
});

router.get('/pharmacy/orders', requireAuth(['patient', 'partner']), async (_req, res) => {
  const auth = getAuth(res);
  let rows;
  if (auth.context === 'patient') {
    const bookings = await Booking.find({ bookerAccountId: auth.accountId, category: 'pharmacy' }).select('_id').limit(100).lean();
    rows = await PharmacyOrder.find({ bookingId: { $in: bookings.map(b => b._id) } }).sort({ createdAt: -1 }).limit(100).lean();
  } else {
    const memberships = await (await import('../identity/identity.model.js')).OrgMembership.find({ accountId: auth.accountId, status: 'active' }).lean();
    rows = await PharmacyOrder.find({ organizationId: { $in: memberships.map(m => m.organizationId) } }).sort({ createdAt: -1 }).limit(100).lean();
  }
  res.status(200).json({
    items: rows.map(o => ({
      id: o._id.toString(),
      bookingId: o.bookingId.toString(),
      rxStatus: o.rxStatus,
      fulfillmentStatus: o.fulfillmentStatus,
      version: o.version,
    })),
  });
});

router.get('/lab/orders', requireAuth(['patient', 'partner']), async (_req, res) => {
  const auth = getAuth(res);
  let rows;
  if (auth.context === 'patient') {
    const bookings = await Booking.find({ bookerAccountId: auth.accountId, category: 'laboratory' }).select('_id').limit(100).lean();
    rows = await LabOrder.find({ bookingId: { $in: bookings.map(b => b._id) } }).sort({ createdAt: -1 }).limit(100).lean();
  } else {
    const memberships = await (await import('../identity/identity.model.js')).OrgMembership.find({ accountId: auth.accountId, status: 'active' }).lean();
    rows = await LabOrder.find({ organizationId: { $in: memberships.map(m => m.organizationId) } }).sort({ createdAt: -1 }).limit(100).lean();
  }
  res.status(200).json({
    items: rows.map(o => ({
      id: o._id.toString(),
      bookingId: o.bookingId.toString(),
      collectionMode: o.collectionMode,
      status: o.status,
      parentOrderId: o.parentOrderId ? o.parentOrderId.toString() : null,
      version: o.version,
    })),
  });
});

router.post('/lab/orders/:labOrderId/recollection', requireAuth(['partner']), async (req, res) => {
  const auth = getAuth(res);
  const labOrderId = objectIdSchema.parse(req.params.labOrderId);
  const parent = await LabOrder.findById(labOrderId).lean();
  if (!parent || parent.status !== 'sample_rejected') {
    throw new HttpError(409, 'Only rejected lab orders can trigger recollection', undefined, 'CONFLICT');
  }
  await assertOrgMember(auth.accountId, parent.organizationId.toString(), ['owner', 'manager', 'lab_staff']);
  const child = await LabOrder.create({
    bookingId: parent.bookingId,
    organizationId: parent.organizationId,
    branchId: parent.branchId,
    patientId: parent.patientId,
    collectionMode: parent.collectionMode,
    status: 'booked',
    parentOrderId: parent._id,
  });
  await LabOrder.updateOne({ _id: parent._id }, { $set: { status: 'recollection_required' }, $inc: { version: 1 } });
  res.status(201).json({ id: child._id.toString(), parentOrderId: parent._id.toString(), status: child.status });
});

router.get('/trips', requireAuth(['patient', 'rider', 'partner']), async (_req, res) => {
  const auth = getAuth(res);
  let rows;
  if (auth.context === 'rider') {
    rows = await AmbulanceTrip.find({ driverAccountId: auth.accountId }).sort({ createdAt: -1 }).limit(100).lean();
  } else if (auth.context === 'patient') {
    const bookings = await Booking.find({ bookerAccountId: auth.accountId, category: 'ambulance' }).select('_id').limit(100).lean();
    rows = await AmbulanceTrip.find({ bookingId: { $in: bookings.map(b => b._id) } }).sort({ createdAt: -1 }).limit(100).lean();
  } else {
    const memberships = await (await import('../identity/identity.model.js')).OrgMembership.find({ accountId: auth.accountId, status: 'active' }).lean();
    rows = await AmbulanceTrip.find({ organizationId: { $in: memberships.map(m => m.organizationId) } }).sort({ createdAt: -1 }).limit(100).lean();
  }
  res.status(200).json({
    items: rows.map(t => ({
      id: t._id.toString(),
      bookingId: t.bookingId.toString(),
      requestKind: t.requestKind,
      status: t.status,
      fareEstimateMinor: t.fareEstimateMinor,
      finalFareMinor: t.finalFareMinor,
    })),
  });
});

// Broadcast feed for unassigned immediate ambulance trips: visible only to riders in approved/online ambulance orgs.
router.get('/rider/trips/available', requireAuth(['rider']), async (_req, res) => {
  const auth = getAuth(res);
  const memberships = await OrgMembership.find({ accountId: auth.accountId, status: 'active' }).lean();
  if (memberships.length === 0) {
    res.status(200).json({ items: [] });
    return;
  }
  const orgIds = memberships.map(m => m.organizationId);
  const activeOrgs = await ProviderOrg.find({ _id: { $in: orgIds }, status: 'active' }).select('_id').lean();
  if (activeOrgs.length === 0) {
    res.status(200).json({ items: [] });
    return;
  }
  const enrollments = await ServiceEnrollment.find({
    organizationId: { $in: activeOrgs.map(o => o._id) },
    category: 'ambulance',
    verificationStatus: 'approved',
    suspended: false,
    online: true,
  })
    .select('branchId')
    .lean();
  if (enrollments.length === 0) {
    res.status(200).json({ items: [] });
    return;
  }
  const onlineBranch = await Branch.exists({
    _id: { $in: enrollments.map(e => e.branchId) },
    online: true,
    suspended: false,
  });
  if (!onlineBranch) {
    res.status(200).json({ items: [] });
    return;
  }

  const trips = await AmbulanceTrip.find({ status: 'requested', organizationId: null })
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();
  res.status(200).json({
    items: trips.map(t => ({
      id: t._id.toString(),
      bookingId: t.bookingId.toString(),
      requestKind: t.requestKind,
      status: t.status,
      pickupCoordinates: t.pickupCoordinates,
      dropCoordinates: t.dropCoordinates,
      fareEstimateMinor: t.fareEstimateMinor,
      createdAt: t.createdAt.toISOString(),
    })),
  });
});

const createPharmacyQuoteSchema = {
  body: z.object({
    requestGroupId: z.string().min(3).max(80),
    organizationId: objectIdSchema,
    branchId: objectIdSchema,
    patientId: objectIdSchema,
    totalMinor: nonNegativeMinorSchema,
    items: z
      .array(
        z.object({
          offeringId: objectIdSchema,
          qty: z.number().int().min(1).max(100),
          unitPriceMinor: nonNegativeMinorSchema,
        }),
      )
      .default([]),
    validMinutes: z.number().int().min(5).max(1440).default(60),
  }),
};

router.post(
  '/pharmacy/quotes',
  requireAuth(['partner']),
  validate(createPharmacyQuoteSchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { body } = getValidated<typeof createPharmacyQuoteSchema>(res);
    await assertOrgMember(auth.accountId, body.organizationId, ['owner', 'manager', 'pharmacist'], body.branchId);
    const patient = await PatientProfile.findById(body.patientId).select('createdByAccountId').lean();
    const validUntil = new Date(now().getTime() + body.validMinutes * 60_000);
    const quote = await PharmacyQuote.create({
      requestGroupId: body.requestGroupId,
      organizationId: body.organizationId,
      branchId: body.branchId,
      patientId: body.patientId,
      bookerAccountId: patient?.createdByAccountId ?? null,
      totalMinor: body.totalMinor,
      items: body.items,
      currency: 'INR',
      status: 'open',
      validUntil,
    });
    res.status(201).json({
      id: quote._id.toString(),
      requestGroupId: quote.requestGroupId,
      totalMinor: quote.totalMinor,
      status: quote.status,
      validUntil: validUntil.toISOString(),
    });
  },
);

router.get('/pharmacy/quote-requests', requireAuth(['partner']), async (_req, res) => {
  const auth = getAuth(res);
  const items = await NotificationInbox.find({
    recipientAccountId: auth.accountId,
    type: 'pharmacy_quote_request',
  })
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();
  res.status(200).json({
    items: items.map(n => ({
      id: n._id.toString(),
      requestGroupId: n.entityId,
      title: n.title,
      body: n.body,
      readAt: n.readAt ? n.readAt.toISOString() : null,
      createdAt: n.createdAt.toISOString(),
    })),
  });
});

router.get('/appointments/:appointmentId/reviews', async (req, res) => {
  const appointmentId = objectIdSchema.parse(req.params.appointmentId);
  const reviews = await DoctorReview.find({ appointmentId }).sort({ createdAt: -1 }).limit(50).lean();
  res.status(200).json({
    items: reviews.map(r => ({
      id: r._id.toString(),
      rating: r.rating,
      comment: r.comment,
      reply: r.reply,
      repliedAt: r.repliedAt ? r.repliedAt.toISOString() : null,
      createdAt: r.createdAt.toISOString(),
    })),
  });
});

router.get('/pharmacy/quotes', requireAuth(['patient', 'partner']), async (req, res) => {
  const auth = getAuth(res);
  const requestGroupId = typeof req.query.requestGroupId === 'string' ? req.query.requestGroupId : undefined;
  let filter: Record<string, unknown> = requestGroupId ? { requestGroupId } : {};
  if (auth.context === 'patient') {
    const patientId = objectIdSchema.parse(req.query.patientId);
    await assertPatientAccess(auth.accountId, patientId, 'booking');
    filter = { ...filter, patientId };
  } else {
    const memberships = await (await import('../identity/identity.model.js')).OrgMembership.find({ accountId: auth.accountId, status: 'active' }).lean();
    filter = { ...filter, organizationId: { $in: memberships.map(m => m.organizationId) } };
  }
  const rows = await PharmacyQuote.find(filter).sort({ createdAt: -1 }).limit(100).lean();
  res.status(200).json({
    items: rows.map(q => ({
      id: q._id.toString(),
      requestGroupId: q.requestGroupId,
      organizationId: q.organizationId.toString(),
      totalMinor: q.totalMinor,
      currency: q.currency,
      status: q.status,
      validUntil: q.validUntil.toISOString(),
    })),
  });
});

// ---------- P1.7 remaining service routes ----------

router.get('/appointments/:appointmentId', requireAuth(['patient', 'partner', 'admin']), async (req, res) => {
  const auth = getAuth(res);
  const appointmentId = objectIdSchema.parse(req.params.appointmentId);
  const appt = await Appointment.findById(appointmentId).lean();
  if (!appt) throw new HttpError(404, 'Appointment not found', undefined, 'NOT_FOUND');
  if (auth.context === 'patient') {
    await assertPatientAccess(auth.accountId, appt.patientId.toString(), 'booking');
  } else if (auth.context === 'partner') {
    await assertOrgMember(auth.accountId, appt.organizationId.toString(), undefined, appt.branchId.toString());
  } else if (!auth.permissions.includes('bookings.read')) {
    throw new HttpError(403, 'Insufficient permission', undefined, 'FORBIDDEN');
  }
  res.status(200).json({
    id: appt._id.toString(),
    bookingId: appt.bookingId.toString(),
    organizationId: appt.organizationId.toString(),
    branchId: appt.branchId.toString(),
    patientId: appt.patientId.toString(),
    practitionerAccountId: appt.practitionerAccountId.toString(),
    mode: appt.mode,
    status: appt.status,
    mediaStatus: appt.mediaStatus,
    completedAt: appt.completedAt ? appt.completedAt.toISOString() : null,
  });
});

const createReviewSchema = {
  params: z.object({ appointmentId: objectIdSchema }),
  body: z.object({
    rating: z.number().int().min(1).max(5),
    comment: z.string().max(1000).default(''),
  }),
};

router.post(
  '/appointments/:appointmentId/reviews',
  requireAuth(['patient']),
  validate(createReviewSchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { params, body } = getValidated<typeof createReviewSchema>(res);
    const appt = await Appointment.findById(params.appointmentId).lean();
    if (!appt || appt.status !== 'completed') {
      throw new HttpError(409, 'Only completed appointments can be reviewed', undefined, 'CONFLICT');
    }
    await assertPatientAccess(auth.accountId, appt.patientId.toString(), 'booking');
    const review = await DoctorReview.create({
      appointmentId: appt._id,
      bookingId: appt.bookingId,
      organizationId: appt.organizationId,
      practitionerAccountId: appt.practitionerAccountId,
      patientAccountId: auth.accountId,
      rating: body.rating,
      comment: body.comment,
    });
    res.status(201).json({ id: review._id.toString(), rating: review.rating });
  },
);

const replyReviewSchema = {
  params: z.object({ reviewId: objectIdSchema }),
  body: z.object({ reply: z.string().min(2).max(1000) }),
};

router.post(
  '/reviews/:reviewId/reply',
  requireAuth(['partner']),
  validate(replyReviewSchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { params, body } = getValidated<typeof replyReviewSchema>(res);
    const review = await DoctorReview.findById(params.reviewId);
    if (!review) throw new HttpError(404, 'Review not found', undefined, 'NOT_FOUND');
    if (review.practitionerAccountId.toString() !== auth.accountId) {
      await assertOrgMember(auth.accountId, review.organizationId.toString(), ['owner', 'manager']);
    }
    review.reply = body.reply;
    review.repliedAt = now();
    await review.save();
    res.status(200).json({ id: review._id.toString(), repliedAt: review.repliedAt.toISOString() });
  },
);

const createQuoteRequestSchema = {
  body: z.object({
    patientId: objectIdSchema,
    organizationIds: z.array(objectIdSchema).min(1).max(10),
    note: z.string().max(500).default(''),
  }),
};

router.post(
  '/pharmacy/quote-requests',
  requireAuth(['patient']),
  validate(createQuoteRequestSchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { body } = getValidated<typeof createQuoteRequestSchema>(res);
    await assertPatientAccess(auth.accountId, body.patientId, 'booking');
    const requestGroupId = `PQR-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    const members = await OrgMembership.find({
      organizationId: { $in: body.organizationIds },
      role: { $in: ['owner', 'manager', 'pharmacist'] },
      status: 'active',
    }).lean();
    if (members.length > 0) {
      await NotificationInbox.insertMany(
        members.map(m => ({
          recipientAccountId: m.accountId,
          title: 'New pharmacy quote request',
          body: `Request ${requestGroupId}${body.note ? `: ${body.note}` : ''}`,
          type: 'pharmacy_quote_request',
          entityType: 'pharmacy_quote_request',
          entityId: requestGroupId,
          createdAt: now(),
        })),
      );
    }
    res.status(201).json({ requestGroupId, notifiedCount: members.length });
  },
);

const substituteSchema = {
  params: z.object({ orderId: objectIdSchema }),
  body: z.object({
    originalOfferingId: objectIdSchema,
    replacementOfferingId: objectIdSchema,
    qty: z.number().int().min(1).max(100),
  }),
};

router.post(
  '/pharmacy/orders/:orderId/substitute',
  requireAuth(['partner']),
  validate(substituteSchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { params, body } = getValidated<typeof substituteSchema>(res);
    const order = await PharmacyOrder.findById(params.orderId);
    if (!order) throw new HttpError(404, 'Pharmacy order not found', undefined, 'NOT_FOUND');
    await assertOrgMember(auth.accountId, order.organizationId.toString(), ['owner', 'manager', 'pharmacist'], order.branchId.toString());
    const idx = order.items.findIndex(i => i.offeringId.toString() === body.originalOfferingId);
    if (idx < 0) throw new HttpError(404, 'Original item not found in order', undefined, 'NOT_FOUND');
    const item = order.items[idx]!;
    item.substitutedFromOfferingId = item.offeringId;
    item.offeringId = body.replacementOfferingId as unknown as typeof item.offeringId;
    item.qty = body.qty;
    item.approvedByPatient = false;
    order.version += 1;
    await order.save();
    res.status(200).json({ id: order._id.toString(), version: order.version, approvedByPatient: false });
  },
);

const substituteRespondSchema = {
  params: z.object({ orderId: objectIdSchema }),
  body: z.object({
    replacementOfferingId: objectIdSchema,
    approved: z.boolean(),
  }),
};

router.post(
  '/pharmacy/orders/:orderId/substitute/respond',
  requireAuth(['patient']),
  validate(substituteRespondSchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { params, body } = getValidated<typeof substituteRespondSchema>(res);
    const order = await PharmacyOrder.findById(params.orderId);
    if (!order) throw new HttpError(404, 'Pharmacy order not found', undefined, 'NOT_FOUND');
    await assertPatientAccess(auth.accountId, order.patientId.toString(), 'booking');
    const item = order.items.find(i => i.offeringId.toString() === body.replacementOfferingId && i.substitutedFromOfferingId);
    if (!item) throw new HttpError(404, 'Pending substitution not found', undefined, 'NOT_FOUND');
    if (body.approved) {
      item.approvedByPatient = true;
    } else if (item.substitutedFromOfferingId) {
      item.offeringId = item.substitutedFromOfferingId;
      item.substitutedFromOfferingId = null;
      item.approvedByPatient = true;
    }
    order.version += 1;
    await order.save();
    res.status(200).json({ id: order._id.toString(), approved: body.approved, version: order.version });
  },
);

router.get('/pharmacy/refill-reminders', requireAuth(['patient']), async (_req, res) => {
  const auth = getAuth(res);
  const rows = await RefillReminder.find({ accountId: auth.accountId }).sort({ daysLeft: 1 }).limit(100).lean();
  res.status(200).json({
    items: rows.map(r => ({
      id: r._id.toString(),
      patientId: r.patientId.toString(),
      medicineName: r.medicineName,
      dosageNote: r.dosageNote,
      daysLeft: r.daysLeft,
      enabled: r.enabled,
    })),
  });
});

const createReminderSchema = {
  body: z.object({
    patientId: objectIdSchema,
    medicineName: z.string().min(2).max(160),
    dosageNote: z.string().max(200).default(''),
    daysLeft: z.number().int().min(0).max(365),
    enabled: z.boolean().default(true),
  }),
};

router.post(
  '/pharmacy/refill-reminders',
  requireAuth(['patient']),
  validate(createReminderSchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { body } = getValidated<typeof createReminderSchema>(res);
    await assertPatientAccess(auth.accountId, body.patientId, 'booking');
    const created = await RefillReminder.create({
      accountId: auth.accountId,
      patientId: body.patientId,
      medicineName: body.medicineName,
      dosageNote: body.dosageNote,
      daysLeft: body.daysLeft,
      enabled: body.enabled,
      nextRemindAt: body.enabled ? new Date(now().getTime() + Math.max(0, body.daysLeft - 3) * 86_400_000) : null,
    });
    res.status(201).json({ id: created._id.toString(), enabled: created.enabled });
  },
);

const updateReminderSchema = {
  params: z.object({ reminderId: objectIdSchema }),
  body: z.object({ enabled: z.boolean().optional(), daysLeft: z.number().int().min(0).max(365).optional() }),
};

router.patch(
  '/pharmacy/refill-reminders/:reminderId',
  requireAuth(['patient']),
  validate(updateReminderSchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { params, body } = getValidated<typeof updateReminderSchema>(res);
    const updated = await RefillReminder.findOneAndUpdate(
      { _id: params.reminderId, accountId: auth.accountId },
      { $set: body },
      { new: true },
    );
    if (!updated) throw new HttpError(404, 'Refill reminder not found', undefined, 'NOT_FOUND');
    res.status(200).json({ id: updated._id.toString(), enabled: updated.enabled, daysLeft: updated.daysLeft });
  },
);

router.get('/lab/orders/:labOrderId/specimens', requireAuth(['patient', 'partner', 'rider']), async (req, res) => {
  const auth = getAuth(res);
  const labOrderId = objectIdSchema.parse(req.params.labOrderId);
  const order = await LabOrder.findById(labOrderId).lean();
  if (!order) throw new HttpError(404, 'Lab order not found', undefined, 'NOT_FOUND');
  if (auth.context === 'patient') {
    await assertPatientAccess(auth.accountId, order.patientId.toString(), 'booking');
  } else {
    await assertOrgMember(auth.accountId, order.organizationId.toString(), undefined, order.branchId.toString());
  }
  const specimens = await SpecimenBarcode.find({ labOrderId }).sort({ collectedAt: -1 }).lean();
  res.status(200).json({
    items: specimens.map(s => ({
      id: s._id.toString(),
      barcode: s.barcode,
      custodyStatus: s.custodyStatus,
      collectedAt: s.collectedAt.toISOString(),
    })),
  });
});

router.get('/trips/:tripId', requireAuth(['patient', 'rider', 'partner', 'admin']), async (req, res) => {
  const auth = getAuth(res);
  const tripId = objectIdSchema.parse(req.params.tripId);
  const trip = await AmbulanceTrip.findById(tripId).lean();
  if (!trip) throw new HttpError(404, 'Trip not found', undefined, 'NOT_FOUND');
  if (auth.context === 'patient') {
    const booking = await Booking.findOne({ _id: trip.bookingId, bookerAccountId: auth.accountId }).lean();
    if (!booking) throw new HttpError(403, 'Trip access denied', undefined, 'FORBIDDEN');
  } else if (auth.context === 'rider') {
    if (trip.driverAccountId?.toString() !== auth.accountId) {
      throw new HttpError(403, 'Trip is not assigned to this driver', undefined, 'FORBIDDEN');
    }
  } else if (auth.context === 'partner') {
    if (!trip.organizationId) throw new HttpError(403, 'Trip is not assigned to an organization', undefined, 'FORBIDDEN');
    await assertOrgMember(auth.accountId, trip.organizationId.toString());
  } else if (!auth.permissions.includes('bookings.read')) {
    throw new HttpError(403, 'Insufficient permission', undefined, 'FORBIDDEN');
  }
  res.status(200).json({
    id: trip._id.toString(),
    bookingId: trip.bookingId.toString(),
    requestKind: trip.requestKind,
    status: trip.status,
    organizationId: trip.organizationId ? trip.organizationId.toString() : null,
    vehicleId: trip.vehicleId ? trip.vehicleId.toString() : null,
    driverAccountId: trip.driverAccountId ? trip.driverAccountId.toString() : null,
    fareEstimateMinor: trip.fareEstimateMinor,
    finalFareMinor: trip.finalFareMinor,
    fareStatus: trip.fareStatus,
  });
});

const fareReviewSchema = {
  params: z.object({ tripId: objectIdSchema }),
  body: z.object({
    finalFareMinor: nonNegativeMinorSchema,
    reason: z.string().min(3).max(300),
  }),
};

router.post(
  '/admin/trips/:tripId/fare-review',
  requireAuth(['admin']),
  requirePermission('finance.manage'),
  validate(fareReviewSchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { params, body } = getValidated<typeof fareReviewSchema>(res);
    const trip = await AmbulanceTrip.findByIdAndUpdate(
      params.tripId,
      { $set: { finalFareMinor: body.finalFareMinor, fareStatus: 'approved' }, $inc: { version: 1 } },
      { new: true },
    );
    if (!trip) throw new HttpError(404, 'Trip not found', undefined, 'NOT_FOUND');
    await recordAudit({
      actorId: auth.accountId,
      actorContext: 'admin',
      action: 'trip.fare_approved',
      targetType: 'ambulance_trip',
      targetId: trip._id.toString(),
      reason: body.reason,
      requestId: getRequestId(res),
      metadata: { finalFareMinor: body.finalFareMinor },
    });
    res.status(200).json({ id: trip._id.toString(), finalFareMinor: trip.finalFareMinor, fareStatus: trip.fareStatus });
  },
);

const adminReassignTripSchema = {
  params: z.object({ tripId: objectIdSchema }),
  body: z.object({
    organizationId: objectIdSchema,
    vehicleId: objectIdSchema,
    driverAccountId: objectIdSchema,
    reason: z.string().min(3).max(300),
  }),
};

router.post(
  '/admin/trips/:tripId/reassign',
  requireAuth(['admin']),
  requirePermission('bookings.read'),
  validate(adminReassignTripSchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { params, body } = getValidated<typeof adminReassignTripSchema>(res);
    await checkVehicleEligibility(body.vehicleId);
    const trip = await AmbulanceTrip.findByIdAndUpdate(
      params.tripId,
      {
        $set: {
          organizationId: body.organizationId,
          vehicleId: body.vehicleId,
          driverAccountId: body.driverAccountId,
          status: 'dispatched',
        },
        $inc: { dispatchRound: 1, version: 1 },
      },
      { new: true },
    );
    if (!trip) throw new HttpError(404, 'Trip not found', undefined, 'NOT_FOUND');
    await recordAudit({
      actorId: auth.accountId,
      actorContext: 'admin',
      action: 'trip.reassigned',
      targetType: 'ambulance_trip',
      targetId: trip._id.toString(),
      reason: body.reason,
      requestId: getRequestId(res),
      metadata: { vehicleId: body.vehicleId, driverAccountId: body.driverAccountId },
    });
    res.status(200).json({ id: trip._id.toString(), status: trip.status, dispatchRound: trip.dispatchRound });
  },
);

router.post('/sos/:incidentId/close', requireAuth(['patient', 'admin']), async (req, res) => {
  const auth = getAuth(res);
  const incidentId = objectIdSchema.parse(req.params.incidentId);
  const filter: Record<string, unknown> = {
    _id: incidentId,
    status: { $in: ['open', 'acknowledged', 'safe'] },
  };
  if (auth.context === 'patient') {
    filter.createdByAccountId = auth.accountId;
  } else if (!auth.permissions.includes('support.manage')) {
    throw new HttpError(403, 'Insufficient permission', undefined, 'FORBIDDEN');
  }
  const incident = await SosIncident.findOneAndUpdate(
    filter,
    { $set: { status: 'closed', closedAt: now() } },
    { new: true },
  );
  if (!incident) throw new HttpError(404, 'Active SOS incident not found', undefined, 'NOT_FOUND');
  res.status(200).json({ id: incident._id.toString(), status: incident.status });
});

const escalateSosSchema = {
  params: z.object({ incidentId: objectIdSchema }),
  body: z.object({ reason: z.string().min(3).max(300) }),
};

router.post(
  '/admin/sos/:incidentId/escalate',
  requireAuth(['admin']),
  requirePermission('support.manage'),
  validate(escalateSosSchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { params, body } = getValidated<typeof escalateSosSchema>(res);
    const incident = await SosIncident.findById(params.incidentId).lean();
    if (!incident) throw new HttpError(404, 'SOS incident not found', undefined, 'NOT_FOUND');
    await recordAudit({
      actorId: auth.accountId,
      actorContext: 'admin',
      action: 'sos.escalated',
      targetType: 'sos_incident',
      targetId: params.incidentId,
      reason: body.reason,
      requestId: getRequestId(res),
    });
    await enqueueOutbox({
      type: 'sos.escalated',
      aggregateType: 'sos_incident',
      aggregateId: params.incidentId,
      aggregateVersion: 1,
      payload: { incidentId: params.incidentId, reason: body.reason },
    });
    res.status(200).json({ id: params.incidentId, escalated: true });
  },
);

router.get('/admin/trips', requireAuth(['admin']), requirePermission('trips.read'), async (_req, res) => {
  const rows = await AmbulanceTrip.find({}).sort({ _id: -1 }).limit(100).lean();
  res.status(200).json({
    items: rows.map(t => ({
      id: t._id.toString(),
      bookingId: t.bookingId.toString(),
      requestKind: t.requestKind,
      status: t.status,
      organizationId: t.organizationId ? t.organizationId.toString() : null,
      vehicleId: t.vehicleId ? t.vehicleId.toString() : null,
      driverAccountId: t.driverAccountId ? t.driverAccountId.toString() : null,
      fareEstimateMinor: t.fareEstimateMinor,
      finalFareMinor: t.finalFareMinor,
      fareStatus: t.fareStatus,
      createdAt: t.createdAt.toISOString(),
    })),
  });
});

router.get('/admin/sos', requireAuth(['admin']), requirePermission('support.read'), async (_req, res) => {
  const rows = await SosIncident.find({}).sort({ _id: -1 }).limit(100).lean();
  res.status(200).json({
    items: rows.map(i => ({
      id: i._id.toString(),
      patientId: i.patientId.toString(),
      status: i.status,
      recipientCount: i.recipients.length,
      createdAt: i.createdAt.toISOString(),
      closedAt: i.closedAt ? i.closedAt.toISOString() : null,
    })),
  });
});

export default router;
