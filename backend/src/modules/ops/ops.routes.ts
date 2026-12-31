import { Router } from 'express';
import { z } from 'zod';
import { withTransaction } from '../../config/db.js';
import { HttpError } from '../../middleware/errorHandler.js';
import { getRequestId } from '../../middleware/requestContext.js';
import { getValidated, validate } from '../../middleware/validate.js';
import { AuditLog, OutboxEvent, recordAudit } from '../../shared/audit.js';
import { now } from '../../shared/clock.js';
import {
  buildCursorPage,
  objectIdSchema,
  paginationQuerySchema,
} from '../../shared/contracts.js';
import { Booking, CancellationPolicy, PricingPolicy } from '../bookings/bookings.model.js';
import {
  CodPolicy,
  FinancialObligation,
  JournalEntry,
  PaymentAttempt,
  RefundRequest,
} from '../finance/finance.model.js';
import { assertOrgMember, getAuth, requireAuth, requirePermission } from '../identity/auth.middleware.js';
import { assertPatientAccess } from '../patients/patients.access.js';
import { PrivacyRequest } from '../patients/patients.model.js';
import { DocumentSubmission } from '../providers/verification.model.js';
import {
  CampRegistration,
  ContentVersion,
  HealthCamp,
  ReportExport,
  SupportCase,
} from './ops.model.js';

const router = Router();

export function filterVisibleMessages<T extends { visibility: string }>(
  messages: T[],
  isAdmin: boolean,
): T[] {
  return isAdmin ? messages : messages.filter(m => m.visibility === 'public');
}

export function computeReconciliationDelta(opts: {
  capturedPaymentsMinor: number;
  journalCustomerDebitMinor: number;
  refundsCommittedMinor: number;
}) {
  const discrepancyMinor = opts.capturedPaymentsMinor - opts.journalCustomerDebitMinor;
  return {
    capturedPaymentsMinor: opts.capturedPaymentsMinor,
    journalCustomerDebitMinor: opts.journalCustomerDebitMinor,
    refundsCommittedMinor: opts.refundsCommittedMinor,
    discrepancyMinor,
    balanced: discrepancyMinor === 0,
  };
}

// Neutralize CSV formula injection (matches existing frontend rule).
export function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

const createCaseSchema = {
  body: z.object({
    kind: z.enum(['support', 'dispute', 'concierge']),
    subject: z.string().min(3).max(160),
    message: z.string().min(1).max(2000),
    bookingId: objectIdSchema.optional(),
    obligationId: objectIdSchema.optional(),
  }),
};

router.post(
  '/cases',
  requireAuth(['patient', 'partner']),
  validate(createCaseSchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { body } = getValidated<typeof createCaseSchema>(res);

    // Verify caller owns the referenced booking and/or obligation before creating a case or holding funds.
    let authorizedBookingOrgId: string | null = null;
    if (body.bookingId) {
      const booking = await Booking.findById(body.bookingId).lean();
      if (!booking) {
        throw new HttpError(404, 'Booking not found', undefined, 'NOT_FOUND');
      }
      if (auth.context === 'patient') {
        if (booking.bookerAccountId.toString() !== auth.accountId) {
          await assertPatientAccess(auth.accountId, booking.patientId.toString(), 'booking');
        }
      } else {
        await assertOrgMember(auth.accountId, booking.organizationId.toString());
      }
      authorizedBookingOrgId = booking.organizationId.toString();
    }
    if (body.obligationId) {
      const obligation = await FinancialObligation.findById(body.obligationId).lean();
      if (!obligation) {
        throw new HttpError(404, 'Financial obligation not found', undefined, 'NOT_FOUND');
      }
      if (auth.context === 'partner') {
        await assertOrgMember(auth.accountId, obligation.organizationId.toString());
      } else {
        const linkedBooking = await Booking.findById(obligation.bookingId).lean();
        if (!linkedBooking || linkedBooking.bookerAccountId.toString() !== auth.accountId) {
          throw new HttpError(403, 'Obligation access denied', undefined, 'FORBIDDEN');
        }
        if (authorizedBookingOrgId && authorizedBookingOrgId !== obligation.organizationId.toString()) {
          throw new HttpError(400, 'Obligation does not match booking', undefined, 'BAD_REQUEST');
        }
      }
      if (body.bookingId && obligation.bookingId.toString() !== body.bookingId) {
        throw new HttpError(400, 'Obligation does not belong to specified booking', undefined, 'BAD_REQUEST');
      }
    }

    const created = await withTransaction(async session => {
      const [supportCase] = await SupportCase.create(
        [
          {
            kind: body.kind,
            status: 'open',
            bookingId: body.bookingId ?? null,
            obligationId: body.obligationId ?? null,
            createdByAccountId: auth.accountId,
            subject: body.subject,
            messages: [
              {
                authorId: auth.accountId,
                authorContext: auth.context,
                visibility: 'public',
                body: body.message,
                createdAt: now(),
              },
            ],
          },
        ],
        { session },
      );
      if (!supportCase) throw new HttpError(500, 'Failed to create case');

      // Opening a dispute places an atomic hold on the linked obligation so payout cannot race past it.
      if (body.kind === 'dispute' && body.obligationId) {
        const held = await FinancialObligation.findOneAndUpdate(
          { _id: body.obligationId, status: { $in: ['not_eligible', 'eligible'] } },
          {
            $set: {
              status: 'held',
              holdReason: `dispute:${supportCase._id.toString()}`,
              disputeId: supportCase._id.toString(),
            },
            $inc: { version: 1 },
          },
          { new: true, session },
        );
        if (!held) {
          throw new HttpError(409, 'Linked obligation cannot be held for dispute', undefined, 'CONFLICT');
        }
      }

      return supportCase;
    });

    res.status(201).json({
      id: created._id.toString(),
      kind: created.kind,
      status: created.status,
    });
  },
);

const caseIdSchema = { params: z.object({ caseId: objectIdSchema }) };

router.get('/cases/:caseId', requireAuth(), validate(caseIdSchema), async (_req, res) => {
  const auth = getAuth(res);
  const { params } = getValidated<typeof caseIdSchema>(res);
  const item = await SupportCase.findById(params.caseId).lean();
  if (!item) throw new HttpError(404, 'Case not found', undefined, 'NOT_FOUND');

  const isAdmin = auth.context === 'admin' && auth.permissions.includes('support.read');
  if (!isAdmin && item.createdByAccountId.toString() !== auth.accountId) {
    throw new HttpError(403, 'Case access denied', undefined, 'FORBIDDEN');
  }

  res.status(200).json({
    id: item._id.toString(),
    kind: item.kind,
    status: item.status,
    subject: item.subject,
    messages: filterVisibleMessages(item.messages, isAdmin).map(m => ({
      authorContext: m.authorContext,
      visibility: m.visibility,
      body: m.body,
      createdAt: m.createdAt.toISOString(),
    })),
    resolutionNote: item.resolutionNote,
  });
});

const adminMessageSchema = {
  params: z.object({ caseId: objectIdSchema }),
  body: z.object({
    visibility: z.enum(['public', 'internal']).default('public'),
    body: z.string().min(1).max(2000),
  }),
};

router.post(
  '/admin/cases/:caseId/messages',
  requireAuth(['admin']),
  requirePermission('support.manage'),
  validate(adminMessageSchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { params, body } = getValidated<typeof adminMessageSchema>(res);
    const updated = await SupportCase.findByIdAndUpdate(
      params.caseId,
      {
        $push: {
          messages: {
            authorId: auth.accountId,
            authorContext: 'admin',
            visibility: body.visibility,
            body: body.body,
            createdAt: now(),
          },
        },
        $set: { status: 'in_review' },
      },
      { new: true },
    );
    if (!updated) throw new HttpError(404, 'Case not found', undefined, 'NOT_FOUND');
    res.status(200).json({ id: updated._id.toString(), status: updated.status });
  },
);

const resolveCaseSchema = {
  params: z.object({ caseId: objectIdSchema }),
  body: z.object({ resolutionNote: z.string().min(3).max(500) }),
};

router.post(
  '/admin/cases/:caseId/resolve',
  requireAuth(['admin']),
  requirePermission('disputes.resolve'),
  validate(resolveCaseSchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { params, body } = getValidated<typeof resolveCaseSchema>(res);
    const updated = await SupportCase.findOneAndUpdate(
      { _id: params.caseId, status: { $in: ['open', 'in_review'] } },
      {
        $set: {
          status: 'resolved',
          resolutionNote: body.resolutionNote,
          resolvedAt: now(),
        },
      },
      { new: true },
    );
    if (!updated) throw new HttpError(409, 'Case cannot be resolved in current state', undefined, 'CONFLICT');

    await recordAudit({
      actorId: auth.accountId,
      actorContext: 'admin',
      action: 'case.resolved',
      targetType: 'support_case',
      targetId: updated._id.toString(),
      reason: body.resolutionNote,
      requestId: getRequestId(res),
    });

    res.status(200).json({ id: updated._id.toString(), status: updated.status });
  },
);

router.get(
  '/admin/audit',
  requireAuth(['admin']),
  requirePermission('audit.read'),
  validate({ query: paginationQuerySchema }),
  async (_req, res) => {
    const { query } = getValidated<{ query: typeof paginationQuerySchema }>(res);
    const filter: Record<string, unknown> = query.cursor ? { _id: { $lt: query.cursor } } : {};
    const rows = await AuditLog.find(filter)
      .sort({ _id: -1 })
      .limit(query.limit + 1)
      .lean();
    const page = buildCursorPage(rows, query.limit, r => r._id.toString());
    res.status(200).json({
      items: page.items.map(r => ({
        id: r._id.toString(),
        actorId: r.actorId,
        actorContext: r.actorContext,
        action: r.action,
        targetType: r.targetType,
        targetId: r.targetId,
        reason: r.reason,
        occurredAt: r.occurredAt.toISOString(),
      })),
      nextCursor: page.nextCursor,
      hasMore: page.hasMore,
    });
  },
);

router.get(
  '/admin/verification/queue',
  requireAuth(['admin']),
  requirePermission('verification.read'),
  validate({ query: paginationQuerySchema }),
  async (_req, res) => {
    const { query } = getValidated<{ query: typeof paginationQuerySchema }>(res);
    const filter: Record<string, unknown> = {
      reviewStatus: { $in: ['submitted', 'under_review'] },
      ...(query.cursor ? { _id: { $lt: query.cursor } } : {}),
    };
    const rows = await DocumentSubmission.find(filter)
      .sort({ _id: -1 })
      .limit(query.limit + 1)
      .lean();
    const page = buildCursorPage(rows, query.limit, r => r._id.toString());
    res.status(200).json({
      items: page.items.map(r => ({
        id: r._id.toString(),
        organizationId: r.organizationId.toString(),
        subjectType: r.subjectType,
        subjectId: r.subjectId.toString(),
        documentType: r.documentType,
        reviewStatus: r.reviewStatus,
        externalCheckStatus: r.externalCheckStatus,
        version: r.version,
        submittedAt: r.submittedAt.toISOString(),
      })),
      nextCursor: page.nextCursor,
      hasMore: page.hasMore,
    });
  },
);

router.get(
  '/admin/bookings',
  requireAuth(['admin']),
  requirePermission('bookings.read'),
  validate({ query: paginationQuerySchema }),
  async (_req, res) => {
    const { query } = getValidated<{ query: typeof paginationQuerySchema }>(res);
    const filter: Record<string, unknown> = query.cursor ? { _id: { $lt: query.cursor } } : {};
    const rows = await Booking.find(filter)
      .sort({ _id: -1 })
      .limit(query.limit + 1)
      .lean();
    const page = buildCursorPage(rows, query.limit, r => r._id.toString());
    res.status(200).json({
      items: page.items.map(r => ({
        id: r._id.toString(),
        displayRef: r.displayRef,
        category: r.category,
        status: r.status,
        paymentStatus: r.paymentStatus,
        totalMinor: r.amounts?.totalMinor ?? 0,
        currency: r.amounts?.currency ?? 'INR',
      })),
      nextCursor: page.nextCursor,
      hasMore: page.hasMore,
    });
  },
);

// Live aggregates strictly from persisted records & journal entries (fixes A22).
router.get(
  '/admin/reports/summary',
  requireAuth(['admin']),
  requirePermission('reports.read'),
  async (_req, res) => {
    const [statusAgg, obligationAgg] = await Promise.all([
      Booking.aggregate<{ _id: string; count: number; totalMinor: number }>([
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
            totalMinor: { $sum: '$amounts.totalMinor' },
          },
        },
      ]),
      FinancialObligation.aggregate<{ _id: string; totalMinor: number }>([
        { $group: { _id: '$status', totalMinor: { $sum: '$amountMinor' } } },
      ]),
    ]);

    res.status(200).json({
      currency: 'INR',
      dataFreshness: 'live_query',
      generatedAt: now().toISOString(),
      bookingsByStatus: Object.fromEntries(
        statusAgg.map(s => [s._id, { count: s.count, totalMinor: s.totalMinor }]),
      ),
      obligationsByStatusMinor: Object.fromEntries(
        obligationAgg.map(o => [o._id, o.totalMinor]),
      ),
    });
  },
);

router.get(
  '/admin/finance/reconciliation',
  requireAuth(['admin']),
  requirePermission('finance.read'),
  async (_req, res) => {
    const [capturedAgg, journalAgg, refundAgg] = await Promise.all([
      PaymentAttempt.aggregate<{ total: number }>([
        { $match: { status: 'captured' } },
        { $group: { _id: null, total: { $sum: '$amountMinor' } } },
      ]),
      JournalEntry.aggregate<{ total: number }>([
        { $unwind: '$lines' },
        { $match: { 'lines.accountCode': 'customer_clearing', 'lines.direction': 'debit' } },
        { $group: { _id: null, total: { $sum: '$lines.amountMinor' } } },
      ]),
      RefundRequest.aggregate<{ total: number }>([
        { $match: { status: { $in: ['reserved', 'settled'] } } },
        { $group: { _id: null, total: { $sum: '$amountMinor' } } },
      ]),
    ]);

    res.status(200).json({
      currency: 'INR',
      generatedAt: now().toISOString(),
      ...computeReconciliationDelta({
        capturedPaymentsMinor: capturedAgg[0]?.total ?? 0,
        journalCustomerDebitMinor: journalAgg[0]?.total ?? 0,
        refundsCommittedMinor: refundAgg[0]?.total ?? 0,
      }),
    });
  },
);

// Content & legal versions (publish distinct from edit).
const createContentSchema = {
  body: z.object({
    slug: z.string().min(2).max(80),
    locale: z.string().min(2).max(16).default('en'),
    title: z.string().min(2).max(160),
    body: z.string().min(1).max(20_000),
  }),
};

router.post(
  '/admin/content',
  requireAuth(['admin']),
  requirePermission('content.manage'),
  validate(createContentSchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { body } = getValidated<typeof createContentSchema>(res);
    const latest = await ContentVersion.findOne({
      slug: body.slug.toLowerCase(),
      locale: body.locale,
    })
      .sort({ version: -1 })
      .lean();
    const doc = await ContentVersion.create({
      slug: body.slug.toLowerCase(),
      locale: body.locale,
      version: (latest?.version ?? 0) + 1,
      title: body.title,
      body: body.body,
      status: 'draft',
      createdBy: auth.accountId,
    });
    res.status(201).json({ id: doc._id.toString(), slug: doc.slug, version: doc.version, status: doc.status });
  },
);

const publishContentSchema = { params: z.object({ contentId: objectIdSchema }) };

router.post(
  '/admin/content/:contentId/publish',
  requireAuth(['admin']),
  requirePermission('content.manage'),
  validate(publishContentSchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { params } = getValidated<typeof publishContentSchema>(res);
    const doc = await ContentVersion.findByIdAndUpdate(
      params.contentId,
      { $set: { status: 'published', approvedBy: auth.accountId, publishedAt: now() } },
      { new: true },
    );
    if (!doc) throw new HttpError(404, 'Content version not found', undefined, 'NOT_FOUND');
    res.status(200).json({ id: doc._id.toString(), status: doc.status, version: doc.version });
  },
);

router.get('/content/:slug', async (req, res) => {
  const locale = typeof req.query.locale === 'string' ? req.query.locale : 'en';
  const doc = await ContentVersion.findOne({
    slug: String(req.params.slug).toLowerCase(),
    locale,
    status: 'published',
  })
    .sort({ version: -1 })
    .lean();
  if (!doc) throw new HttpError(404, 'Published content not found', undefined, 'NOT_FOUND');
  res.status(200).json({
    slug: doc.slug,
    locale: doc.locale,
    version: doc.version,
    title: doc.title,
    body: doc.body,
    publishedAt: doc.publishedAt?.toISOString() ?? null,
  });
});

// Health camp registration (atomic last seat vs waitlist, deduplicated by patientId).
const campRegisterSchema = {
  params: z.object({ campId: objectIdSchema }),
  body: z.object({ patientId: objectIdSchema }),
};

router.post(
  '/camps/:campId/register',
  requireAuth(['patient']),
  validate(campRegisterSchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { params, body } = getValidated<typeof campRegisterSchema>(res);
    await assertPatientAccess(auth.accountId, body.patientId, 'booking');

    const reg = await withTransaction(async session => {
      const seat = await HealthCamp.findOneAndUpdate(
        {
          _id: params.campId,
          status: 'open',
          $expr: { $lt: ['$registeredCount', '$capacity'] },
        },
        { $inc: { registeredCount: 1 } },
        { new: true, session },
      );

      if (!seat) {
        const exists = await HealthCamp.findById(params.campId).session(session).lean();
        if (!exists || exists.status !== 'open') {
          throw new HttpError(404, 'Open health camp not found', undefined, 'NOT_FOUND');
        }
      }

      const [created] = await CampRegistration.create(
        [
          {
            campId: params.campId,
            accountId: auth.accountId,
            patientId: body.patientId,
            status: seat ? 'registered' : 'waitlisted',
            registeredAt: now(),
          },
        ],
        { session },
      );
      if (!created) throw new HttpError(500, 'Failed to register for camp');
      return created;
    });

    res.status(201).json({ id: reg._id.toString(), status: reg.status });
  },
);

router.get('/admin/cases', requireAuth(['admin']), requirePermission('support.read'), async (_req, res) => {
  const rows = await SupportCase.find({}).sort({ _id: -1 }).limit(100).lean();
  res.status(200).json({
    items: rows.map(c => ({
      id: c._id.toString(),
      kind: c.kind,
      status: c.status,
      subject: c.subject,
      bookingId: c.bookingId ? c.bookingId.toString() : null,
      obligationId: c.obligationId ? c.obligationId.toString() : null,
    })),
  });
});

router.get('/camps', async (_req, res) => {
  const rows = await HealthCamp.find({ status: 'open' }).sort({ startsAt: 1 }).limit(50).lean();
  res.status(200).json({
    items: rows.map(c => ({
      id: c._id.toString(),
      title: c.title,
      city: c.city,
      startsAt: c.startsAt.toISOString(),
      capacity: c.capacity,
      registeredCount: c.registeredCount,
    })),
  });
});

const createCampSchema = {
  body: z.object({
    title: z.string().min(3).max(160),
    city: z.string().min(2).max(80),
    startsAt: z.iso.datetime({ offset: true }),
    capacity: z.number().int().min(1).max(10_000),
  }),
};

router.post(
  '/admin/camps',
  requireAuth(['admin']),
  requirePermission('content.manage'),
  validate(createCampSchema),
  async (_req, res) => {
    const { body } = getValidated<typeof createCampSchema>(res);
    const camp = await HealthCamp.create({
      title: body.title,
      city: body.city,
      startsAt: new Date(body.startsAt),
      capacity: body.capacity,
      registeredCount: 0,
      status: 'open',
    });
    res.status(201).json({ id: camp._id.toString(), title: camp.title, capacity: camp.capacity });
  },
);

router.get('/admin/content', requireAuth(['admin']), requirePermission('content.read'), async (_req, res) => {
  const rows = await ContentVersion.find({}).sort({ slug: 1, version: -1 }).limit(100).lean();
  res.status(200).json({
    items: rows.map(d => ({
      id: d._id.toString(),
      slug: d.slug,
      locale: d.locale,
      version: d.version,
      title: d.title,
      status: d.status,
    })),
  });
});

router.get(
  '/admin/outbox/failed',
  requireAuth(['admin']),
  requirePermission('settings.manage'),
  async (_req, res) => {
    const rows = await OutboxEvent.find({ status: 'failed' })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    res.status(200).json({
      items: rows.map(e => ({
        eventId: e.eventId,
        type: e.type,
        aggregateType: e.aggregateType,
        aggregateId: e.aggregateId,
        attempts: e.attempts,
        lastError: e.lastError,
      })),
    });
  },
);

router.post(
  '/admin/outbox/:eventId/retry',
  requireAuth(['admin']),
  requirePermission('settings.manage'),
  async (req, res) => {
    const auth = getAuth(res);
    const eventId = String(req.params.eventId);
    const updated = await OutboxEvent.findOneAndUpdate(
      { eventId, status: 'failed' },
      { $set: { status: 'pending', attempts: 0, availableAt: now(), lockedAt: null, lastError: null } },
      { new: true },
    );
    if (!updated) throw new HttpError(404, 'Failed outbox event not found', undefined, 'NOT_FOUND');
    await recordAudit({
      actorId: auth.accountId,
      actorContext: 'admin',
      action: 'outbox.retried',
      targetType: 'outbox_event',
      targetId: eventId,
      requestId: getRequestId(res),
    });
    res.status(200).json({ eventId, status: updated.status });
  },
);

router.get(
  '/admin/policies/:kind',
  requireAuth(['admin']),
  requirePermission('settings.manage'),
  async (req, res) => {
    const kind = req.params.kind;
    if (kind === 'pricing') {
      const items = await PricingPolicy.find({}).sort({ category: 1, version: -1 }).limit(100).lean();
      res.status(200).json({ items });
      return;
    }
    if (kind === 'cancellation') {
      const items = await CancellationPolicy.find({}).sort({ category: 1, version: -1 }).limit(100).lean();
      res.status(200).json({ items });
      return;
    }
    if (kind === 'cod') {
      const items = await CodPolicy.find({}).sort({ category: 1, version: -1 }).limit(100).lean();
      res.status(200).json({ items });
      return;
    }
    throw new HttpError(400, 'Unknown policy kind', undefined, 'BAD_REQUEST');
  },
);

router.get(
  '/admin/privacy-requests',
  requireAuth(['admin']),
  requirePermission('privacy.manage'),
  async (_req, res) => {
    const rows = await PrivacyRequest.find({}).sort({ requestedAt: -1 }).limit(100).lean();
    res.status(200).json({
      items: rows.map(r => ({
        id: r._id.toString(),
        accountId: r.accountId.toString(),
        type: r.type,
        status: r.status,
        reason: r.reason,
        holdReason: r.holdReason,
        requestedAt: r.requestedAt.toISOString(),
      })),
    });
  },
);

const resolvePrivacySchema = {
  params: z.object({ requestId: objectIdSchema }),
  body: z.object({ status: z.enum(['in_review', 'held', 'completed']), holdReason: z.string().max(400).default('') }),
};

router.post(
  '/admin/privacy-requests/:requestId/resolve',
  requireAuth(['admin']),
  requirePermission('privacy.manage'),
  validate(resolvePrivacySchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { params, body } = getValidated<typeof resolvePrivacySchema>(res);
    const updated = await PrivacyRequest.findByIdAndUpdate(
      params.requestId,
      {
        $set: {
          status: body.status,
          holdReason: body.holdReason,
          ...(body.status === 'completed' ? { resolvedAt: now(), resolvedBy: auth.accountId } : {}),
        },
      },
      { new: true },
    );
    if (!updated) throw new HttpError(404, 'Privacy request not found', undefined, 'NOT_FOUND');
    await recordAudit({
      actorId: auth.accountId,
      actorContext: 'admin',
      action: `privacy.${body.status}`,
      targetType: 'privacy_request',
      targetId: updated._id.toString(),
      reason: body.holdReason,
      requestId: getRequestId(res),
    });
    res.status(200).json({ id: updated._id.toString(), status: updated.status });
  },
);

router.get('/cases', requireAuth(['patient', 'partner', 'rider']), async (_req, res) => {
  const auth = getAuth(res);
  const rows = await SupportCase.find({ createdByAccountId: auth.accountId })
    .sort({ _id: -1 })
    .limit(100)
    .lean();
  res.status(200).json({
    items: rows.map(c => ({
      id: c._id.toString(),
      kind: c.kind,
      status: c.status,
      subject: c.subject,
      bookingId: c.bookingId ? c.bookingId.toString() : null,
      createdAt: c.createdAt.toISOString(),
    })),
  });
});

const assignCaseSchema = {
  params: z.object({ caseId: objectIdSchema }),
  body: z.object({ staffAccountId: objectIdSchema }),
};

router.post(
  '/admin/cases/:caseId/assign',
  requireAuth(['admin']),
  requirePermission('support.manage'),
  validate(assignCaseSchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { params, body } = getValidated<typeof assignCaseSchema>(res);
    const updated = await SupportCase.findByIdAndUpdate(
      params.caseId,
      { $set: { assignedStaffId: body.staffAccountId, status: 'in_review' } },
      { new: true },
    );
    if (!updated) throw new HttpError(404, 'Case not found', undefined, 'NOT_FOUND');
    await recordAudit({
      actorId: auth.accountId,
      actorContext: 'admin',
      action: 'case.assigned',
      targetType: 'support_case',
      targetId: updated._id.toString(),
      requestId: getRequestId(res),
      metadata: { assignedStaffId: body.staffAccountId },
    });
    res.status(200).json({ id: updated._id.toString(), assignedStaffId: body.staffAccountId, status: updated.status });
  },
);

router.post(
  '/camps/:campId/registrations/:regId/cancel',
  requireAuth(['patient']),
  async (req, res) => {
    const auth = getAuth(res);
    const campId = objectIdSchema.parse(req.params.campId);
    const regId = objectIdSchema.parse(req.params.regId);
    const result = await withTransaction(async session => {
      const reg = await CampRegistration.findOne({
        _id: regId,
        campId,
        accountId: auth.accountId,
        status: { $in: ['registered', 'waitlisted'] },
      }).session(session);
      if (!reg) throw new HttpError(404, 'Active camp registration not found', undefined, 'NOT_FOUND');
      const wasRegistered = reg.status === 'registered';
      reg.status = 'cancelled';
      await reg.save({ session });

      let promotedId: string | null = null;
      if (wasRegistered) {
        const nextWaitlisted = await CampRegistration.findOneAndUpdate(
          { campId, status: 'waitlisted' },
          { $set: { status: 'registered' } },
          { sort: { registeredAt: 1 }, new: true, session },
        );
        if (nextWaitlisted) {
          promotedId = nextWaitlisted._id.toString();
        } else {
          await HealthCamp.updateOne(
            { _id: campId, registeredCount: { $gt: 0 } },
            { $inc: { registeredCount: -1 } },
            { session },
          );
        }
      }
      return { status: reg.status, promotedId };
    });
    res.status(200).json(result);
  },
);

const createExportSchema = {
  body: z.object({
    reportType: z.enum(['bookings', 'obligations', 'audit']),
  }),
};

router.post(
  '/admin/reports/exports',
  requireAuth(['admin']),
  requirePermission('reports.export'),
  validate(createExportSchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { body } = getValidated<typeof createExportSchema>(res);
    let csvLines: string[];
    if (body.reportType === 'bookings') {
      const rows = await Booking.find({}).sort({ _id: -1 }).limit(1000).lean();
      csvLines = [
        'id,displayRef,category,status,paymentStatus,totalMinor,createdAt',
        ...rows.map(b =>
          [b._id, b.displayRef, b.category, b.status, b.paymentStatus, b.amounts?.totalMinor ?? 0, b.createdAt.toISOString()]
            .map(escapeCsvCell)
            .join(','),
        ),
      ];
    } else if (body.reportType === 'obligations') {
      const rows = await FinancialObligation.find({}).sort({ _id: -1 }).limit(1000).lean();
      csvLines = [
        'id,bookingId,organizationId,kind,status,amountMinor,currency',
        ...rows.map(o =>
          [o._id, o.bookingId, o.organizationId, o.kind, o.status, o.amountMinor, o.currency]
            .map(escapeCsvCell)
            .join(','),
        ),
      ];
    } else {
      const rows = await AuditLog.find({}).sort({ _id: -1 }).limit(1000).lean();
      csvLines = [
        'id,action,actorContext,targetType,targetId,occurredAt',
        ...rows.map(a =>
          [a._id, a.action, a.actorContext, a.targetType, a.targetId, a.occurredAt?.toISOString?.() ?? '']
            .map(escapeCsvCell)
            .join(','),
        ),
      ];
    }
    const created = await ReportExport.create({
      reportType: body.reportType,
      requestedBy: auth.accountId,
      status: 'ready',
      rowCount: Math.max(0, csvLines.length - 1),
      csvContent: csvLines.join('\n'),
      createdAt: now(),
    });
    res.status(201).json({
      id: created._id.toString(),
      reportType: created.reportType,
      status: created.status,
      rowCount: created.rowCount,
    });
  },
);

router.get(
  '/admin/reports/exports/:exportId',
  requireAuth(['admin']),
  requirePermission('reports.export'),
  async (req, res) => {
    const exportId = objectIdSchema.parse(req.params.exportId);
    const exp = await ReportExport.findById(exportId).lean();
    if (!exp) throw new HttpError(404, 'Report export not found', undefined, 'NOT_FOUND');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${exp.reportType}-${exp._id.toString()}.csv"`);
    res.status(200).send(exp.csvContent);
  },
);

export default router;
