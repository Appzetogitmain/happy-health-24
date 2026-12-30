import { Router } from 'express';
import { z } from 'zod';
import { withTransaction } from '../../config/db.js';
import { HttpError } from '../../middleware/errorHandler.js';
import { getRequestId } from '../../middleware/requestContext.js';
import { getValidated, validate } from '../../middleware/validate.js';
import { recordAudit } from '../../shared/audit.js';
import { now } from '../../shared/clock.js';
import {
  INITIAL_CATEGORIES,
  buildCursorPage,
  dateOnlySchema,
  nonNegativeMinorSchema,
  objectIdSchema,
  paginationQuerySchema,
} from '../../shared/contracts.js';
import {
  getAuth,
  requireAuth,
  requireOrgScope,
  requirePermission,
} from '../identity/auth.middleware.js';
import { OrgMembership } from '../identity/identity.model.js';
import { Attachment } from '../records/records.model.js';
import { CatalogItem, ProviderOffering } from './catalog.model.js';
import { checkEnrollmentEligibility, evaluateEnrollmentEligibility } from './eligibility.js';
import { Branch, ProviderOrg, ServiceEnrollment, Vehicle } from './providers.model.js';
import { DocumentSubmission, getRequiredDocuments } from './verification.model.js';

const router = Router();

const createOrgSchema = {
  body: z.object({
    legalName: z.string().min(2).max(160),
    displayName: z.string().min(2).max(120),
  }),
};

router.post('/providers/orgs', requireAuth(['partner']), validate(createOrgSchema), async (_req, res) => {
  const auth = getAuth(res);
  const { body } = getValidated<typeof createOrgSchema>(res);

  const created = await withTransaction(async session => {
    const [org] = await ProviderOrg.create(
      [
        {
          ownerAccountId: auth.accountId,
          legalName: body.legalName,
          displayName: body.displayName,
          status: 'draft',
        },
      ],
      { session },
    );
    if (!org) throw new HttpError(500, 'Failed to create provider organization');

    await OrgMembership.create(
      [
        {
          accountId: auth.accountId,
          organizationId: org._id,
          branchIds: [],
          role: 'owner',
          status: 'active',
        },
      ],
      { session },
    );
    return org;
  });

  res.status(201).json({
    id: created._id.toString(),
    legalName: created.legalName,
    displayName: created.displayName,
    status: created.status,
  });
});

const createBranchSchema = {
  params: z.object({ orgId: objectIdSchema }),
  body: z.object({
    name: z.string().min(2).max(120),
    city: z.string().min(2).max(80),
    state: z.string().min(2).max(80),
    postalCode: z.string().min(4).max(16),
    addressLine: z.string().min(3).max(200),
    timeZone: z.string().default('Asia/Kolkata'),
    serviceAreas: z.array(z.string().max(40)).default([]),
  }),
};

router.post(
  '/providers/orgs/:orgId/branches',
  requireAuth(['partner']),
  requireOrgScope(req => req.params.orgId as string | undefined, ['owner', 'manager']),
  validate(createBranchSchema),
  async (_req, res) => {
    const { params, body } = getValidated<typeof createBranchSchema>(res);
    const branch = await Branch.create({
      organizationId: params.orgId,
      name: body.name,
      city: body.city,
      state: body.state,
      postalCode: body.postalCode,
      addressLine: body.addressLine,
      timeZone: body.timeZone,
      serviceAreas: body.serviceAreas,
      online: false,
      suspended: false,
    });
    res.status(201).json({ id: branch._id.toString(), name: branch.name, online: branch.online });
  },
);

const enrollSchema = {
  params: z.object({ orgId: objectIdSchema, branchId: objectIdSchema }),
  body: z.object({
    category: z.enum(INITIAL_CATEGORIES),
  }),
};

// Selecting a category creates a DRAFT enrollment; it never auto-approves (fixes A10).
router.post(
  '/providers/orgs/:orgId/branches/:branchId/enrollments',
  requireAuth(['partner']),
  requireOrgScope(req => req.params.orgId as string | undefined, ['owner', 'manager']),
  validate(enrollSchema),
  async (_req, res) => {
    const { params, body } = getValidated<typeof enrollSchema>(res);
    const branch = await Branch.findOne({ _id: params.branchId, organizationId: params.orgId }).lean();
    if (!branch) {
      throw new HttpError(404, 'Branch not found for organization', undefined, 'NOT_FOUND');
    }

    const enrollment = await ServiceEnrollment.create({
      organizationId: params.orgId,
      branchId: params.branchId,
      category: body.category,
      verificationStatus: 'draft',
      online: false,
      suspended: false,
      ruleVersion: 'v1',
    });

    res.status(201).json({
      id: enrollment._id.toString(),
      category: enrollment.category,
      verificationStatus: enrollment.verificationStatus,
      requiredDocuments: getRequiredDocuments(enrollment.category),
    });
  },
);

const submitDocSchema = {
  params: z.object({ orgId: objectIdSchema }),
  body: z.object({
    subjectType: z.enum(['organization', 'branch', 'enrollment', 'person', 'vehicle']),
    subjectId: objectIdSchema,
    documentType: z.string().min(2).max(80),
    attachmentId: objectIdSchema.optional(),
    documentNumber: z.string().max(80).optional(),
    expiryDate: dateOnlySchema.optional(),
  }),
};

router.post(
  '/providers/orgs/:orgId/documents',
  requireAuth(['partner']),
  requireOrgScope(req => req.params.orgId as string | undefined, ['owner', 'manager']),
  validate(submitDocSchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { params, body } = getValidated<typeof submitDocSchema>(res);

    // Verify submitted subject and attachment belong to this organization.
    if (body.subjectType === 'organization' && body.subjectId !== params.orgId) {
      throw new HttpError(403, 'Subject does not belong to organization', undefined, 'FORBIDDEN');
    }
    if (body.subjectType === 'branch') {
      const ownsBranch = await Branch.exists({ _id: body.subjectId, organizationId: params.orgId });
      if (!ownsBranch) throw new HttpError(403, 'Branch does not belong to organization', undefined, 'FORBIDDEN');
    }
    if (body.subjectType === 'enrollment') {
      const ownsEnrollment = await ServiceEnrollment.exists({ _id: body.subjectId, organizationId: params.orgId });
      if (!ownsEnrollment) throw new HttpError(403, 'Enrollment does not belong to organization', undefined, 'FORBIDDEN');
    }
    if (body.subjectType === 'vehicle') {
      const ownsVehicle = await Vehicle.exists({ _id: body.subjectId, organizationId: params.orgId });
      if (!ownsVehicle) throw new HttpError(403, 'Vehicle does not belong to organization', undefined, 'FORBIDDEN');
    }
    if (body.attachmentId) {
      const attachment = await Attachment.findById(body.attachmentId).lean();
      if (!attachment || attachment.ownerAccountId.toString() !== auth.accountId) {
        throw new HttpError(403, 'Attachment not owned by caller', undefined, 'FORBIDDEN');
      }
    }

    const priorCount = await DocumentSubmission.countDocuments({
      organizationId: params.orgId,
      subjectType: body.subjectType,
      subjectId: body.subjectId,
      documentType: body.documentType,
    });

    // External checks stay 'unavailable' until I2 provider adapters are connected.
    const submission = await DocumentSubmission.create({
      organizationId: params.orgId,
      subjectType: body.subjectType,
      subjectId: body.subjectId,
      documentType: body.documentType,
      attachmentId: body.attachmentId ?? null,
      documentNumber: body.documentNumber ?? '',
      expiryDate: body.expiryDate ?? null,
      version: priorCount + 1,
      reviewStatus: 'submitted',
      externalCheckStatus: 'unavailable',
      submittedBy: auth.accountId,
      submittedAt: now(),
    });

    if (body.subjectType === 'enrollment') {
      await ServiceEnrollment.updateOne(
        {
          _id: body.subjectId,
          organizationId: params.orgId,
          verificationStatus: { $in: ['draft', 'changes_requested', 'rejected', 'expired'] },
        },
        { $set: { verificationStatus: 'submitted' }, $inc: { version: 1 } },
      );
    }

    res.status(201).json({
      id: submission._id.toString(),
      version: submission.version,
      reviewStatus: submission.reviewStatus,
      externalCheckStatus: submission.externalCheckStatus,
    });
  },
);

const createVehicleSchema = {
  params: z.object({ orgId: objectIdSchema, branchId: objectIdSchema }),
  body: z.object({
    registrationNumber: z.string().min(4).max(20),
    vehicleType: z.enum(['bls', 'als', 'icu', 'two_wheeler', 'van']),
    capabilities: z.array(z.string().max(40)).default([]),
    fitnessExpiryDate: dateOnlySchema.optional(),
    insuranceExpiryDate: dateOnlySchema.optional(),
  }),
};

router.post(
  '/providers/orgs/:orgId/branches/:branchId/vehicles',
  requireAuth(['partner']),
  requireOrgScope(req => req.params.orgId as string | undefined, ['owner', 'manager']),
  validate(createVehicleSchema),
  async (_req, res) => {
    const { params, body } = getValidated<typeof createVehicleSchema>(res);
    const ownsBranch = await Branch.exists({ _id: params.branchId, organizationId: params.orgId });
    if (!ownsBranch) {
      throw new HttpError(404, 'Branch not found for organization', undefined, 'NOT_FOUND');
    }
    const vehicle = await Vehicle.create({
      organizationId: params.orgId,
      branchId: params.branchId,
      registrationNumber: body.registrationNumber,
      vehicleType: body.vehicleType,
      capabilities: body.capabilities,
      verificationStatus: 'draft',
      fitnessExpiryDate: body.fitnessExpiryDate ?? null,
      insuranceExpiryDate: body.insuranceExpiryDate ?? null,
    });
    res.status(201).json({
      id: vehicle._id.toString(),
      registrationNumber: vehicle.registrationNumber,
      verificationStatus: vehicle.verificationStatus,
    });
  },
);

const reviewDocSchema = {
  params: z.object({ submissionId: objectIdSchema }),
  body: z.object({
    decision: z.enum(['under_review', 'changes_requested', 'approved', 'rejected']),
    notes: z.string().max(500).default(''),
  }),
};

router.post(
  '/admin/verification/documents/:submissionId/review',
  requireAuth(['admin']),
  requirePermission('verification.review'),
  validate(reviewDocSchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { params, body } = getValidated<typeof reviewDocSchema>(res);
    const submission = await DocumentSubmission.findByIdAndUpdate(
      params.submissionId,
      {
        $set: {
          reviewStatus: body.decision,
          reviewNotes: body.notes,
          reviewedBy: auth.accountId,
          reviewedAt: now(),
        },
      },
      { new: true },
    );
    if (!submission) {
      throw new HttpError(404, 'Document submission not found', undefined, 'NOT_FOUND');
    }

    await recordAudit({
      actorId: auth.accountId,
      actorContext: 'admin',
      action: `document.${body.decision}`,
      targetType: 'document_submission',
      targetId: submission._id.toString(),
      reason: body.notes,
      requestId: getRequestId(res),
      metadata: {
        subjectType: submission.subjectType,
        subjectId: submission.subjectId.toString(),
        externalCheckStatus: submission.externalCheckStatus,
      },
    });

    res.status(200).json({
      id: submission._id.toString(),
      reviewStatus: submission.reviewStatus,
      externalCheckStatus: submission.externalCheckStatus,
    });
  },
);

const reviewEnrollmentSchema = {
  params: z.object({ enrollmentId: objectIdSchema }),
  body: z.object({
    decision: z.enum(['under_review', 'changes_requested', 'approved', 'rejected']),
    licenceExpiryDate: dateOnlySchema.optional(),
    reason: z.string().max(500).default(''),
  }),
};

router.post(
  '/admin/verification/enrollments/:enrollmentId/review',
  requireAuth(['admin']),
  requirePermission('verification.review'),
  validate(reviewEnrollmentSchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { params, body } = getValidated<typeof reviewEnrollmentSchema>(res);

    const updated = await withTransaction(async session => {
      const enrollment = await ServiceEnrollment.findByIdAndUpdate(
        params.enrollmentId,
        {
          $set: {
            verificationStatus: body.decision,
            ...(body.licenceExpiryDate !== undefined ? { licenceExpiryDate: body.licenceExpiryDate } : {}),
          },
          $inc: { version: 1 },
        },
        { new: true, session },
      );
      if (!enrollment) {
        throw new HttpError(404, 'Enrollment not found', undefined, 'NOT_FOUND');
      }
      if (body.decision === 'approved') {
        await ProviderOrg.updateOne(
          { _id: enrollment.organizationId, status: 'draft' },
          { $set: { status: 'active' } },
          { session },
        );
      }
      await recordAudit(
        {
          actorId: auth.accountId,
          actorContext: 'admin',
          action: `enrollment.${body.decision}`,
          targetType: 'service_enrollment',
          targetId: enrollment._id.toString(),
          reason: body.reason,
          requestId: getRequestId(res),
        },
        session,
      );
      return enrollment;
    });

    res.status(200).json({
      id: updated._id.toString(),
      verificationStatus: updated.verificationStatus,
      licenceExpiryDate: updated.licenceExpiryDate,
    });
  },
);

const createCatalogSchema = {
  body: z.object({
    category: z.enum(INITIAL_CATEGORIES),
    code: z.string().min(2).max(40),
    name: z.string().min(2).max(160),
    description: z.string().max(1000).optional(),
    attributes: z.record(z.string(), z.unknown()).optional(),
  }),
};

router.post(
  '/admin/catalog',
  requireAuth(['admin']),
  requirePermission('catalog.manage'),
  validate(createCatalogSchema),
  async (_req, res) => {
    const { body } = getValidated<typeof createCatalogSchema>(res);
    const item = await CatalogItem.create({
      category: body.category,
      code: body.code,
      name: body.name,
      description: body.description ?? '',
      attributes: body.attributes ?? {},
      active: true,
    });
    res.status(201).json({
      id: item._id.toString(),
      category: item.category,
      code: item.code,
      name: item.name,
    });
  },
);

const createOfferingSchema = {
  params: z.object({ orgId: objectIdSchema, branchId: objectIdSchema }),
  body: z.object({
    enrollmentId: objectIdSchema,
    catalogItemId: objectIdSchema,
    title: z.string().min(2).max(160),
    priceMinor: nonNegativeMinorSchema,
    serviceAreas: z.array(z.string().max(40)).default([]),
    available: z.boolean().default(true),
  }),
};

router.post(
  '/providers/orgs/:orgId/branches/:branchId/offerings',
  requireAuth(['partner']),
  requireOrgScope(req => req.params.orgId as string | undefined, ['owner', 'manager']),
  validate(createOfferingSchema),
  async (_req, res) => {
    const { params, body } = getValidated<typeof createOfferingSchema>(res);
    const [enrollment, catalogItem] = await Promise.all([
      ServiceEnrollment.findOne({
        _id: body.enrollmentId,
        organizationId: params.orgId,
        branchId: params.branchId,
      }).lean(),
      CatalogItem.findOne({ _id: body.catalogItemId, active: true }).lean(),
    ]);
    if (!enrollment || !catalogItem || enrollment.category !== catalogItem.category) {
      throw new HttpError(400, 'Enrollment and catalog item must match', undefined, 'BAD_REQUEST');
    }

    const offering = await ProviderOffering.create({
      organizationId: params.orgId,
      branchId: params.branchId,
      enrollmentId: enrollment._id,
      catalogItemId: catalogItem._id,
      category: enrollment.category,
      title: body.title,
      priceMinor: body.priceMinor,
      currency: 'INR',
      serviceAreas: body.serviceAreas,
      available: body.available,
    });

    res.status(201).json({
      id: offering._id.toString(),
      title: offering.title,
      priceMinor: offering.priceMinor,
      currency: offering.currency,
      version: offering.version,
    });
  },
);

const searchCatalogSchema = {
  query: paginationQuerySchema.extend({
    category: z.enum(INITIAL_CATEGORIES).optional(),
  }),
};

router.get('/catalog', validate(searchCatalogSchema), async (_req, res) => {
  const { query } = getValidated<typeof searchCatalogSchema>(res);
  const filter: Record<string, unknown> = { active: true };
  if (query.category) filter.category = query.category;
  if (query.cursor) filter._id = { $lt: query.cursor };

  const rows = await CatalogItem.find(filter)
    .sort({ _id: -1 })
    .limit(query.limit + 1)
    .lean();
  const page = buildCursorPage(rows, query.limit, row => row._id.toString());

  res.status(200).json({
    items: page.items.map(r => ({
      id: r._id.toString(),
      category: r.category,
      code: r.code,
      name: r.name,
      description: r.description,
      attributes: r.attributes,
    })),
    nextCursor: page.nextCursor,
    hasMore: page.hasMore,
  });
});

const searchOfferingsSchema = {
  query: paginationQuerySchema.extend({
    category: z.enum(INITIAL_CATEGORIES),
  }),
};

// Discovery filters offerings through the SAME eligibility rule used at booking time.
router.get('/offerings', validate(searchOfferingsSchema), async (_req, res) => {
  const { query } = getValidated<typeof searchOfferingsSchema>(res);
  const filter: Record<string, unknown> = { category: query.category, available: true };
  if (query.cursor) filter._id = { $lt: query.cursor };

  const rows = await ProviderOffering.find(filter)
    .sort({ _id: -1 })
    .limit(query.limit + 1)
    .lean();

  const enrollmentIds = [...new Set(rows.map(r => r.enrollmentId.toString()))];
  const enrollments = await ServiceEnrollment.find({ _id: { $in: enrollmentIds } }).lean();
  const orgIds = [...new Set(enrollments.map(e => e.organizationId.toString()))];
  const branchIds = [...new Set(enrollments.map(e => e.branchId.toString()))];

  const [orgs, branches] = await Promise.all([
    ProviderOrg.find({ _id: { $in: orgIds } }).lean(),
    Branch.find({ _id: { $in: branchIds } }).lean(),
  ]);

  const orgById = new Map(orgs.map(o => [o._id.toString(), o]));
  const branchById = new Map(branches.map(b => [b._id.toString(), b]));
  const eligibleEnrollments = new Set<string>();

  for (const e of enrollments) {
    const org = orgById.get(e.organizationId.toString());
    const branch = branchById.get(e.branchId.toString());
    if (!org || !branch) continue;
    const resCheck = evaluateEnrollmentEligibility({
      orgStatus: org.status,
      branchOnline: branch.online,
      branchSuspended: branch.suspended,
      verificationStatus: e.verificationStatus,
      enrollmentSuspended: e.suspended,
      enrollmentOnline: e.online,
      licenceExpiryDate: e.licenceExpiryDate,
    });
    if (resCheck.eligible) eligibleEnrollments.add(e._id.toString());
  }

  const page = buildCursorPage(rows, query.limit, r => r._id.toString());
  res.status(200).json({
    items: page.items
      .filter(r => eligibleEnrollments.has(r.enrollmentId.toString()))
      .map(r => ({
        id: r._id.toString(),
        organizationId: r.organizationId.toString(),
        branchId: r.branchId.toString(),
        enrollmentId: r.enrollmentId.toString(),
        catalogItemId: r.catalogItemId.toString(),
        category: r.category,
        title: r.title,
        priceMinor: r.priceMinor,
        currency: r.currency,
        version: r.version,
      })),
    nextCursor: page.nextCursor,
    hasMore: page.hasMore,
  });
});

const eligibilityParamsSchema = {
  params: z.object({ enrollmentId: objectIdSchema }),
};

router.get(
  '/providers/enrollments/:enrollmentId/eligibility',
  requireAuth(['partner', 'admin']),
  validate(eligibilityParamsSchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { params } = getValidated<typeof eligibilityParamsSchema>(res);
    if (auth.context === 'partner') {
      const enrollment = await ServiceEnrollment.findById(params.enrollmentId).lean();
      if (!enrollment) {
        throw new HttpError(404, 'Enrollment not found', undefined, 'NOT_FOUND');
      }
      const member = await OrgMembership.findOne({
        accountId: auth.accountId,
        organizationId: enrollment.organizationId,
        status: 'active',
      }).lean();
      if (!member) {
        throw new HttpError(403, 'Organization access denied', undefined, 'FORBIDDEN');
      }
    }
    const result = await checkEnrollmentEligibility(params.enrollmentId, {
      requireOnline: false,
    });
    res.status(200).json(result);
  },
);

export default router;
