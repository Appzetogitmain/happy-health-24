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

export default router;
