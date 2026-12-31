import { Router } from 'express';
import { z } from 'zod';
import { withTransaction } from '../../config/db.js';
import { HttpError } from '../../middleware/errorHandler.js';
import { getValidated, validate } from '../../middleware/validate.js';
import { OutboxEvent, enqueueOutbox } from '../../shared/audit.js';
import { now } from '../../shared/clock.js';
import { isoDateTimeSchema, objectIdSchema } from '../../shared/contracts.js';
import { Booking } from '../bookings/bookings.model.js';
import {
  assertOrgMember,
  getAuth,
  requireAuth,
  requireOrgScope,
  requirePermission,
} from '../identity/auth.middleware.js';
import { OrgMembership } from '../identity/identity.model.js';
import { assertPatientAccess } from '../patients/patients.access.js';
import { checkVehicleEligibility } from '../providers/eligibility.js';
import { Vehicle } from '../providers/providers.model.js';
import {
  generateHandshakeCode,
  hashHandshakeCode,
  verifyHandshakeCode,
} from './handshakes.js';
import {
  HandshakeChallenge,
  JOB_TYPES,
  Job,
  NotificationInbox,
} from './jobs.model.js';

const router = Router();
const HANDSHAKE_TTL_MS = 1000 * 60 * 30;

const createJobSchema = {
  params: z.object({ orgId: objectIdSchema }),
  body: z.object({
    bookingId: objectIdSchema,
    branchId: objectIdSchema,
    jobType: z.enum(JOB_TYPES),
    assignedWorkerId: objectIdSchema.optional(),
    vehicleId: objectIdSchema.optional(),
    codAmountMinor: z.number().int().min(0).default(0),
    offerMinutes: z.number().int().min(1).max(120).default(15),
  }),
};

router.post(
  '/providers/orgs/:orgId/jobs',
  requireAuth(['partner']),
  requireOrgScope(req => req.params.orgId as string | undefined, ['owner', 'manager']),
  validate(createJobSchema),
  async (_req, res) => {
    const { params, body } = getValidated<typeof createJobSchema>(res);

    const booking = await Booking.findOne({
      _id: body.bookingId,
      organizationId: params.orgId,
      branchId: body.branchId,
      status: { $in: ['confirmed', 'in_progress'] },
    }).lean();
    if (!booking) {
      throw new HttpError(404, 'Active booking not found for organization and branch', undefined, 'NOT_FOUND');
    }

    if (body.assignedWorkerId) {
      const member = await OrgMembership.exists({
        accountId: body.assignedWorkerId,
        organizationId: params.orgId,
        status: 'active',
      });
      if (!member) {
        throw new HttpError(403, 'Assigned worker does not belong to this organization', undefined, 'FORBIDDEN');
      }
    }

    if (body.vehicleId) {
      const ownsVehicle = await Vehicle.exists({ _id: body.vehicleId, organizationId: params.orgId });
      if (!ownsVehicle) {
        throw new HttpError(403, 'Vehicle does not belong to this organization', undefined, 'FORBIDDEN');
      }
      const eligible = await checkVehicleEligibility(body.vehicleId);
      if (!eligible.eligible) {
        throw new HttpError(409, 'Vehicle is not eligible for dispatch', { reasons: eligible.reasons }, 'CONFLICT');
      }
    }

    const activeDuplicate = await Job.exists({
      bookingId: body.bookingId,
      jobType: body.jobType,
      status: { $in: ['offered', 'accepted', 'in_progress'] },
    });
    if (activeDuplicate) {
      throw new HttpError(409, 'An active job of this type already exists for this booking', undefined, 'CONFLICT');
    }

    const offerExpiresAt = new Date(now().getTime() + body.offerMinutes * 60_000);
    const job = await Job.create({
      bookingId: body.bookingId,
      organizationId: params.orgId,
      branchId: body.branchId,
      jobType: body.jobType,
      status: 'offered',
      assignedWorkerId: body.assignedWorkerId ?? null,
      vehicleId: body.vehicleId ?? null,
      codAmountMinor: body.codAmountMinor,
      offerExpiresAt,
    });
    res.status(201).json({
      id: job._id.toString(),
      status: job.status,
      assignmentVersion: job.assignmentVersion,
      offerExpiresAt: offerExpiresAt.toISOString(),
    });
  },
);

const acceptJobSchema = { params: z.object({ jobId: objectIdSchema }) };

router.post(
  '/rider/jobs/:jobId/accept',
  requireAuth(['rider']),
  validate(acceptJobSchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { params } = getValidated<typeof acceptJobSchema>(res);

    const updated = await withTransaction(async session => {
      const current = now();
      const job = await Job.findOne({
        _id: params.jobId,
        status: 'offered',
        $or: [{ offerExpiresAt: null }, { offerExpiresAt: { $gt: current } }],
        $and: [{ $or: [{ assignedWorkerId: null }, { assignedWorkerId: auth.accountId }] }],
      }).session(session);
      if (!job) {
        throw new HttpError(409, 'Job offer is unavailable or expired', undefined, 'CONFLICT');
      }

      // Partner-owned workforce check (D11): rider must hold active membership in the job's org.
      const membership = await OrgMembership.findOne({
        accountId: auth.accountId,
        organizationId: job.organizationId,
        status: 'active',
      })
        .session(session)
        .lean();
      if (!membership) {
        throw new HttpError(403, 'Rider does not belong to this partner organization', undefined, 'FORBIDDEN');
      }

      const claimed = await Job.findOneAndUpdate(
        {
          _id: job._id,
          status: 'offered',
          assignmentVersion: job.assignmentVersion,
        },
        {
          $set: { status: 'accepted', assignedWorkerId: auth.accountId },
          $inc: { assignmentVersion: 1 },
        },
        { new: true, session },
      );
      if (!claimed) {
        throw new HttpError(409, 'Job offer was claimed by another worker', undefined, 'CONFLICT');
      }

      await enqueueOutbox(
        {
          type: 'job.assigned',
          aggregateType: 'job',
          aggregateId: claimed._id.toString(),
          aggregateVersion: claimed.assignmentVersion,
          payload: { bookingId: claimed.bookingId.toString(), workerId: auth.accountId },
        },
        session,
      );
      return claimed;
    });

    res.status(200).json({
      id: updated._id.toString(),
      status: updated.status,
      assignmentVersion: updated.assignmentVersion,
    });
  },
);

const issueHandshakeSchema = {
  params: z.object({ jobId: objectIdSchema }),
  body: z.object({
    stageId: z.string().min(2).max(60),
    holderAccountId: objectIdSchema,
    verifierContext: z.enum(['partner', 'rider']),
  }),
};

router.post(
  '/jobs/:jobId/handshakes',
  requireAuth(['partner', 'patient']),
  validate(issueHandshakeSchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { params, body } = getValidated<typeof issueHandshakeSchema>(res);
    const job = await Job.findById(params.jobId).lean();
    if (!job || (job.status !== 'accepted' && job.status !== 'in_progress')) {
      throw new HttpError(409, 'Job is not active for handshake issuance', undefined, 'CONFLICT');
    }
    if (auth.context === 'partner') {
      await assertOrgMember(auth.accountId, job.organizationId.toString());
    } else {
      const booking = await Booking.findById(job.bookingId).lean();
      if (!booking) {
        throw new HttpError(404, 'Booking not found', undefined, 'NOT_FOUND');
      }
      if (booking.bookerAccountId.toString() !== auth.accountId) {
        await assertPatientAccess(auth.accountId, booking.patientId.toString(), 'booking');
      }
    }

    const code = generateHandshakeCode();
    const expiresAt = new Date(now().getTime() + HANDSHAKE_TTL_MS);

    await HandshakeChallenge.updateMany(
      { jobId: job._id, stageId: body.stageId, status: 'pending' },
      { $set: { status: 'invalidated' } },
    );

    const challenge = await HandshakeChallenge.create({
      jobId: job._id,
      bookingId: job.bookingId,
      stageId: body.stageId,
      assignmentVersion: job.assignmentVersion,
      issuerContext: auth.context,
      holderAccountId: body.holderAccountId,
      verifierContext: body.verifierContext,
      codeHash: hashHandshakeCode(job._id.toString(), body.stageId, job.assignmentVersion, code),
      status: 'pending',
      attempts: 0,
      maxAttempts: 5,
      expiresAt,
      createdAt: now(),
    });

    // Plaintext code is returned ONLY to the issuer/holder path; verifiers never receive expected codes.
    res.status(201).json({
      challengeId: challenge._id.toString(),
      stageId: challenge.stageId,
      assignmentVersion: challenge.assignmentVersion,
      expiresAt: expiresAt.toISOString(),
      ...(body.holderAccountId === auth.accountId ? { code } : {}),
    });
  },
);

const verifyHandshakeSchema = {
  params: z.object({ challengeId: objectIdSchema }),
  body: z.object({ code: z.string().regex(/^\d{4}$/, 'Handshake code must be 4 digits') }),
};

router.post(
  '/handshakes/:challengeId/verify',
  requireAuth(['partner', 'rider']),
  validate(verifyHandshakeSchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { params, body } = getValidated<typeof verifyHandshakeSchema>(res);
    const current = now();

    const challenge = await HandshakeChallenge.findOneAndUpdate(
      {
        _id: params.challengeId,
        status: 'pending',
        verifierContext: auth.context as 'partner' | 'rider',
        expiresAt: { $gt: current },
        $expr: { $lt: ['$attempts', '$maxAttempts'] },
      },
      { $inc: { attempts: 1 } },
      { new: true },
    );

    if (!challenge) {
      throw new HttpError(401, 'Handshake challenge invalid or expired', undefined, 'UNAUTHORIZED');
    }

    const withHash = await HandshakeChallenge.findById(challenge._id).select('+codeHash').lean();
    if (!withHash?.codeHash) {
      throw new HttpError(401, 'Handshake challenge invalid or expired', undefined, 'UNAUTHORIZED');
    }

    const job = await Job.findById(challenge.jobId).lean();
    if (!job || job.assignmentVersion !== challenge.assignmentVersion) {
      throw new HttpError(409, 'Handshake belongs to a stale assignment', undefined, 'STALE_VERSION');
    }
    if (auth.context === 'rider' && job.assignedWorkerId?.toString() !== auth.accountId) {
      throw new HttpError(403, 'Only the assigned rider can verify this handshake', undefined, 'FORBIDDEN');
    }
    if (auth.context === 'partner') {
      await assertOrgMember(auth.accountId, job.organizationId.toString());
    }

    const valid = verifyHandshakeCode(
      job._id.toString(),
      challenge.stageId,
      challenge.assignmentVersion,
      body.code,
      withHash.codeHash,
    );
    if (!valid) {
      if (challenge.attempts >= challenge.maxAttempts) {
        await HandshakeChallenge.updateOne({ _id: challenge._id }, { $set: { status: 'invalidated' } });
      }
      throw new HttpError(401, 'Handshake code does not match', undefined, 'UNAUTHORIZED');
    }

    const consumed = await HandshakeChallenge.findOneAndUpdate(
      { _id: challenge._id, status: 'pending' },
      { $set: { status: 'consumed', consumedAt: current } },
      { new: true },
    );
    if (!consumed) {
      throw new HttpError(409, 'Handshake already consumed', undefined, 'CONFLICT');
    }

    await Job.updateOne(
      { _id: job._id },
      {
        $push: {
          stageEvidence: {
            stageId: consumed.stageId,
            kind: 'checklist',
            value: { handshakeVerified: true, challengeId: consumed._id.toString() },
            unit: null,
            recordedBy: auth.accountId,
            recordedAt: current,
          },
        },
        $set: { currentStageId: consumed.stageId },
      },
    );

    res.status(200).json({ verified: true, stageId: consumed.stageId });
  },
);

const replayEventsSchema = {
  query: z.object({
    aggregateId: objectIdSchema.optional(),
    since: isoDateTimeSchema.optional(),
  }),
};

router.get(
  '/events',
  requireAuth(['admin']),
  requirePermission('bookings.read'),
  validate(replayEventsSchema),
  async (_req, res) => {
  const { query } = getValidated<typeof replayEventsSchema>(res);
  const filter: Record<string, unknown> = {};
  if (query.aggregateId) filter.aggregateId = query.aggregateId;
  if (query.since) filter.createdAt = { $gt: new Date(query.since) };

  const events = await OutboxEvent.find(filter)
    .sort({ createdAt: 1, _id: 1 })
    .limit(100)
    .lean();

  res.status(200).json({
    items: events.map(e => ({
      eventId: e.eventId,
      type: e.type,
      aggregateType: e.aggregateType,
      aggregateId: e.aggregateId,
      aggregateVersion: e.aggregateVersion,
      createdAt: e.createdAt.toISOString(),
    })),
  });
});

router.get('/notifications', requireAuth(), async (_req, res) => {
  const auth = getAuth(res);
  const items = await NotificationInbox.find({ recipientAccountId: auth.accountId })
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();

  res.status(200).json({
    items: items.map(n => ({
      id: n._id.toString(),
      title: n.title,
      body: n.body,
      type: n.type,
      entityType: n.entityType,
      entityId: n.entityId,
      readAt: n.readAt ? n.readAt.toISOString() : null,
      createdAt: n.createdAt.toISOString(),
    })),
  });
});

router.get('/jobs/:jobId', requireAuth(['rider', 'partner', 'admin']), async (req, res) => {
  const auth = getAuth(res);
  const jobId = objectIdSchema.parse(req.params.jobId);
  const job = await Job.findById(jobId).lean();
  if (!job) throw new HttpError(404, 'Job not found', undefined, 'NOT_FOUND');
  if (auth.context === 'rider' && job.assignedWorkerId?.toString() !== auth.accountId) {
    throw new HttpError(403, 'Job is not assigned to this rider', undefined, 'FORBIDDEN');
  }
  if (auth.context === 'partner') {
    await assertOrgMember(auth.accountId, job.organizationId.toString(), undefined, job.branchId.toString());
  }
  if (auth.context === 'admin' && !auth.permissions.includes('bookings.read')) {
    throw new HttpError(403, 'Insufficient permission', undefined, 'FORBIDDEN');
  }
  res.status(200).json({
    id: job._id.toString(),
    bookingId: job.bookingId.toString(),
    organizationId: job.organizationId.toString(),
    branchId: job.branchId.toString(),
    jobType: job.jobType,
    status: job.status,
    assignedWorkerId: job.assignedWorkerId ? job.assignedWorkerId.toString() : null,
    assignmentVersion: job.assignmentVersion,
    currentStageId: job.currentStageId,
    stageEvidence: job.stageEvidence,
    codAmountMinor: job.codAmountMinor,
    codCollectedMinor: job.codCollectedMinor,
  });
});

const jobEvidenceSchema = {
  params: z.object({ jobId: objectIdSchema }),
  body: z.object({
    stageId: z.string().min(1).max(60),
    kind: z.enum(['checklist', 'barcode', 'photo', 'vitals', 'cash']),
    value: z.unknown(),
    unit: z.string().max(40).optional(),
  }),
};

router.post(
  '/jobs/:jobId/evidence',
  requireAuth(['rider', 'partner']),
  validate(jobEvidenceSchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { params, body } = getValidated<typeof jobEvidenceSchema>(res);
    const job = await Job.findById(params.jobId);
    if (!job) throw new HttpError(404, 'Job not found', undefined, 'NOT_FOUND');
    if (auth.context === 'rider' && job.assignedWorkerId?.toString() !== auth.accountId) {
      throw new HttpError(403, 'Job is not assigned to this rider', undefined, 'FORBIDDEN');
    }
    if (auth.context === 'partner') {
      await assertOrgMember(auth.accountId, job.organizationId.toString(), undefined, job.branchId.toString());
    }
    const recordedAt = now();
    job.stageEvidence.push({
      stageId: body.stageId,
      kind: body.kind,
      value: body.value ?? {},
      unit: body.unit ?? null,
      recordedBy: auth.accountId,
      recordedAt,
    });
    await job.save();
    res.status(201).json({ id: job._id.toString(), evidenceCount: job.stageEvidence.length });
  },
);

router.get('/bookings/:bookingId/handshakes', requireAuth(['patient', 'partner', 'rider']), async (req, res) => {
  const auth = getAuth(res);
  const bookingId = objectIdSchema.parse(req.params.bookingId);
  const booking = await Booking.findById(bookingId).lean();
  if (!booking) throw new HttpError(404, 'Booking not found', undefined, 'NOT_FOUND');

  if (auth.context === 'patient') {
    if (booking.bookerAccountId.toString() !== auth.accountId) {
      await assertPatientAccess(auth.accountId, booking.patientId.toString(), 'booking');
    }
  } else if (auth.context === 'partner') {
    await assertOrgMember(auth.accountId, booking.organizationId.toString(), undefined, booking.branchId.toString());
  } else {
    const assigned = await Job.exists({ bookingId: booking._id, assignedWorkerId: auth.accountId });
    if (!assigned) throw new HttpError(403, 'Rider is not assigned to this booking', undefined, 'FORBIDDEN');
  }

  const rows = await HandshakeChallenge.find({ bookingId: booking._id })
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();

  res.status(200).json({
    items: rows.map(c => ({
      challengeId: c._id.toString(),
      jobId: c.jobId.toString(),
      stageId: c.stageId,
      assignmentVersion: c.assignmentVersion,
      holderAccountId: c.holderAccountId.toString(),
      verifierContext: c.verifierContext,
      status: c.status,
      expiresAt: c.expiresAt.toISOString(),
    })),
  });
});

router.get('/rider/jobs', requireAuth(['rider']), async (_req, res) => {
  const auth = getAuth(res);
  const memberships = await OrgMembership.find({ accountId: auth.accountId, status: 'active' }).lean();
  const orgIds = memberships.map(m => m.organizationId);
  const rows = await Job.find({
    $or: [
      { assignedWorkerId: auth.accountId },
      { organizationId: { $in: orgIds }, status: 'offered', assignedWorkerId: null },
    ],
  })
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();

  const bookingIds = [...new Set(rows.map(j => j.bookingId.toString()))];
  const bookings = await Booking.find({ _id: { $in: bookingIds } })
    .select('displayRef category status paymentStatus amounts')
    .lean();
  const bookingMap = new Map(bookings.map(b => [b._id.toString(), b]));

  res.status(200).json({
    items: rows.map(j => {
      const booking = bookingMap.get(j.bookingId.toString());
      return {
        id: j._id.toString(),
        bookingId: j.bookingId.toString(),
        bookingDisplayRef: booking?.displayRef ?? null,
        category: booking?.category ?? null,
        bookingStatus: booking?.status ?? null,
        organizationId: j.organizationId.toString(),
        branchId: j.branchId.toString(),
        jobType: j.jobType,
        status: j.status,
        assignmentVersion: j.assignmentVersion,
        currentStageId: j.currentStageId,
        codAmountMinor: j.codAmountMinor,
        codCollectedMinor: j.codCollectedMinor,
        offerExpiresAt: j.offerExpiresAt ? j.offerExpiresAt.toISOString() : null,
      };
    }),
  });
});

router.post('/rider/jobs/:jobId/decline', requireAuth(['rider']), async (req, res) => {
  const auth = getAuth(res);
  const jobId = objectIdSchema.parse(req.params.jobId);
  const updated = await Job.findOneAndUpdate(
    { _id: jobId, status: 'offered', $or: [{ assignedWorkerId: null }, { assignedWorkerId: auth.accountId }] },
    { $set: { status: 'declined' }, $inc: { assignmentVersion: 1 } },
    { new: true },
  );
  if (!updated) throw new HttpError(409, 'Job offer cannot be declined', undefined, 'CONFLICT');
  res.status(200).json({ id: updated._id.toString(), status: updated.status });
});

router.post('/notifications/:id/read', requireAuth(), async (req, res) => {
  const auth = getAuth(res);
  const id = objectIdSchema.parse(req.params.id);
  const updated = await NotificationInbox.findOneAndUpdate(
    { _id: id, recipientAccountId: auth.accountId },
    { $set: { readAt: now() } },
    { new: true },
  );
  if (!updated) throw new HttpError(404, 'Notification not found', undefined, 'NOT_FOUND');
  res.status(200).json({ id: updated._id.toString(), readAt: updated.readAt?.toISOString() ?? null });
});

const reassignJobSchema = {
  params: z.object({ orgId: objectIdSchema, jobId: objectIdSchema }),
  body: z.object({ nextWorkerId: objectIdSchema }),
};

router.post(
  '/providers/orgs/:orgId/jobs/:jobId/reassign',
  requireAuth(['partner']),
  requireOrgScope(req => req.params.orgId as string | undefined, ['owner', 'manager']),
  validate(reassignJobSchema),
  async (_req, res) => {
    const { params, body } = getValidated<typeof reassignJobSchema>(res);
    const updated = await withTransaction(async session => {
      const member = await OrgMembership.findOne({
        accountId: body.nextWorkerId,
        organizationId: params.orgId,
        status: 'active',
      })
        .session(session)
        .lean();
      if (!member) {
        throw new HttpError(403, 'Target worker does not belong to this organization', undefined, 'FORBIDDEN');
      }

      const job = await Job.findOneAndUpdate(
        {
          _id: params.jobId,
          organizationId: params.orgId,
          status: { $in: ['offered', 'accepted', 'in_progress'] },
        },
        {
          $set: { assignedWorkerId: body.nextWorkerId, status: 'accepted' },
          $inc: { assignmentVersion: 1 },
        },
        { new: true, session },
      );
      if (!job) throw new HttpError(404, 'Reassignable job not found', undefined, 'NOT_FOUND');

      // Invalidate stale pending handshakes from the previous assignment immediately.
      await HandshakeChallenge.updateMany(
        { jobId: job._id, status: 'pending' },
        { $set: { status: 'invalidated' } },
        { session },
      );
      return job;
    });

    res.status(200).json({
      id: updated._id.toString(),
      assignedWorkerId: updated.assignedWorkerId?.toString() ?? null,
      assignmentVersion: updated.assignmentVersion,
    });
  },
);

export default router;
