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
import { Booking } from '../bookings/bookings.model.js';
import { FinancialObligation } from '../finance/finance.model.js';
import {
  assertOrgMember,
  getAuth,
  requireAuth,
  requireOrgScope,
} from '../identity/auth.middleware.js';
import { Job, NotificationInbox } from '../jobs/jobs.model.js';
import { assertPatientAccess } from '../patients/patients.access.js';
import { FamilyLink } from '../patients/patients.model.js';
import { checkVehicleEligibility } from '../providers/eligibility.js';
import { Vehicle } from '../providers/providers.model.js';
import { HealthRecord } from '../records/records.model.js';
import { closeVisitGrants } from '../records/records.routes.js';
import {
  AmbulanceTrip,
  Appointment,
  CONSULTATION_MODES,
  LabOrder,
  PharmacyOrder,
  PharmacyQuote,
  PharmacyStock,
  SosIncident,
  SpecimenBarcode,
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

    const winner = await withTransaction(async session => {
      const current = now();
      const target = await PharmacyQuote.findById(params.quoteId).session(session);
      if (!target || target.status !== 'open' || target.validUntil <= current) {
        throw new HttpError(409, 'Pharmacy quote is expired or unavailable', undefined, 'CONFLICT');
      }
      await assertPatientAccess(auth.accountId, target.patientId.toString(), 'booking');

      target.status = 'accepted';
      target.version += 1;
      await target.save({ session });

      await PharmacyQuote.updateMany(
        { requestGroupId: target.requestGroupId, _id: { $ne: target._id }, status: 'open' },
        { $set: { status: 'rejected' }, $inc: { version: 1 } },
        { session },
      );
      return target;
    });

    res.status(200).json({ id: winner._id.toString(), status: winner.status });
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

export default router;
