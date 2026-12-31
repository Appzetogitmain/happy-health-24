import { Router } from 'express';
import { z } from 'zod';
import { withTransaction } from '../../config/db.js';
import { HttpError } from '../../middleware/errorHandler.js';
import { getRequestId } from '../../middleware/requestContext.js';
import { getValidated, validate } from '../../middleware/validate.js';
import { recordAudit } from '../../shared/audit.js';
import { now } from '../../shared/clock.js';
import { encryptField } from '../../shared/encryption.js';
import {
  ALL_SERVICE_CATEGORIES,
  INITIAL_CATEGORIES,
  buildCursorPage,
  dateOnlySchema,
  nonNegativeMinorSchema,
  normalizeServiceCategory,
  objectIdSchema,
  paginationQuerySchema,
} from '../../shared/contracts.js';
import {
  getAuth,
  requireAuth,
  requireOrgScope,
  requirePermission,
} from '../identity/auth.middleware.js';
import { Account, OrgMembership } from '../identity/identity.model.js';
import { revokeAllSessionsForAccount } from '../identity/identity.service.js';
import { NotificationInbox } from '../jobs/jobs.model.js';
import { sendPushToAccounts } from '../jobs/push.js';
import { Attachment } from '../records/records.model.js';
import { Booking, CapacityWindow } from '../bookings/bookings.model.js';
import { PharmacyStock } from '../services/services.model.js';
import { CatalogItem, ProviderOffering } from './catalog.model.js';
import { checkEnrollmentEligibility, evaluateEnrollmentEligibility } from './eligibility.js';
import { fetchAdminProviderFullDetail } from './partnerDetail.js';
import { Branch, ProviderOrg, ServiceEnrollment, Vehicle } from './providers.model.js';
import {
  DocumentSubmission,
  ServiceDocumentRule,
  deduplicateServiceDocuments,
  getDefaultServiceDocItems,
  getRequiredDocuments,
} from './verification.model.js';

const router = Router();

const createOrgSchema = {
  body: z.object({
    legalName: z.string().min(2).max(160),
    displayName: z.string().min(2).max(120),
    ownerName: z.string().trim().min(1).max(120).optional(),
  }),
};

router.post('/providers/orgs', requireAuth(['partner']), validate(createOrgSchema), async (_req, res) => {
  const auth = getAuth(res);
  const { body } = getValidated<typeof createOrgSchema>(res);

  const created = await withTransaction(async session => {
    if (body.ownerName) {
      await Account.updateOne(
        { _id: auth.accountId },
        { $set: { displayName: body.ownerName } },
        { session },
      );
    }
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
    category: z.string().min(2).max(40),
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
    const category = normalizeServiceCategory(body.category);
    if (!category) {
      throw new HttpError(400, 'Unsupported service category', undefined, 'VALIDATION_FAILED');
    }

    const branch = await Branch.findOne({ _id: params.branchId, organizationId: params.orgId }).lean();
    if (!branch) {
      throw new HttpError(404, 'Branch not found for organization', undefined, 'NOT_FOUND');
    }

    const ruleDoc = await ServiceDocumentRule.findOne({ category }).lean();
    const requiredDocuments = ruleDoc
      ? ruleDoc.documents.filter(d => d.required).map(d => d.key)
      : getRequiredDocuments(category);

    const existing = await ServiceEnrollment.findOne({
      branchId: params.branchId,
      category,
    }).lean();
    if (existing) {
      res.status(200).json({
        id: existing._id.toString(),
        category: existing.category,
        verificationStatus: existing.verificationStatus,
        requiredDocuments,
      });
      return;
    }

    const enrollment = await ServiceEnrollment.create({
      organizationId: params.orgId,
      branchId: params.branchId,
      category,
      verificationStatus: 'draft',
      online: false,
      suspended: false,
      ruleVersion: ruleDoc ? `v${ruleDoc.version}` : 'v1',
    });

    res.status(201).json({
      id: enrollment._id.toString(),
      category: enrollment.category,
      verificationStatus: enrollment.verificationStatus,
      requiredDocuments,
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
      documentNumber: body.documentNumber ? encryptField(body.documentNumber) : '',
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

  // Filter eligible enrollments BEFORE cursor pagination so pages never come back falsely empty.
  const enrollments = await ServiceEnrollment.find({
    category: query.category,
    verificationStatus: 'approved',
    suspended: false,
    online: true,
  }).lean();
  const orgIds = [...new Set(enrollments.map(e => e.organizationId.toString()))];
  const branchIds = [...new Set(enrollments.map(e => e.branchId.toString()))];

  const [orgs, branches] = await Promise.all([
    ProviderOrg.find({ _id: { $in: orgIds }, status: 'active' }).lean(),
    Branch.find({ _id: { $in: branchIds }, online: true, suspended: false }).lean(),
  ]);

  const orgById = new Map(orgs.map(o => [o._id.toString(), o]));
  const branchById = new Map(branches.map(b => [b._id.toString(), b]));
  const eligibleEnrollmentIds = enrollments
    .filter(e => {
      const org = orgById.get(e.organizationId.toString());
      const branch = branchById.get(e.branchId.toString());
      if (!org || !branch) return false;
      return evaluateEnrollmentEligibility({
        orgStatus: org.status,
        branchOnline: branch.online,
        branchSuspended: branch.suspended,
        verificationStatus: e.verificationStatus,
        enrollmentSuspended: e.suspended,
        enrollmentOnline: e.online,
        licenceExpiryDate: e.licenceExpiryDate,
      }).eligible;
    })
    .map(e => e._id);

  if (eligibleEnrollmentIds.length === 0) {
    res.status(200).json({ items: [], nextCursor: null, hasMore: false });
    return;
  }

  const filter: Record<string, unknown> = {
    category: query.category,
    available: true,
    enrollmentId: { $in: eligibleEnrollmentIds },
  };
  if (query.cursor) filter._id = { $lt: query.cursor };

  const rows = await ProviderOffering.find(filter)
    .sort({ _id: -1 })
    .limit(query.limit + 1)
    .lean();

  const page = buildCursorPage(rows, query.limit, r => r._id.toString());
  const catalogIds = [...new Set(page.items.map(r => r.catalogItemId.toString()))];
  const offeringIds = page.items.map(r => r._id);
  const pageEnrollmentIds = [...new Set(page.items.map(r => r.enrollmentId.toString()))];

  const [catalogItems, stocks, openSlots] = await Promise.all([
    CatalogItem.find({ _id: { $in: catalogIds } }).select('name code attributes').lean(),
    query.category === 'pharmacy'
      ? PharmacyStock.find({ offeringId: { $in: offeringIds } }).select('offeringId quantityOnHand quantityReserved').lean()
      : [],
    query.category === 'doctor' || query.category === 'laboratory'
      ? CapacityWindow.aggregate<{ _id: string; count: number }>([
          {
            $match: {
              enrollmentId: { $in: pageEnrollmentIds.map(id => enrollments.find(e => e._id.toString() === id)!._id) },
              startAt: { $gte: now() },
              $expr: { $lt: ['$reservedUnits', '$maxUnits'] },
            },
          },
          { $group: { _id: { $toString: '$enrollmentId' }, count: { $sum: 1 } } },
        ])
      : [],
  ]);

  const catalogMap = new Map(catalogItems.map(c => [c._id.toString(), c]));
  const stockMap = new Map(stocks.map(s => [s.offeringId.toString(), s.quantityOnHand - s.quantityReserved]));
  const slotMap = new Map(openSlots.map(s => [s._id, s.count]));

  res.status(200).json({
    items: page.items.map(r => {
      const org = orgById.get(r.organizationId.toString());
      const branch = branchById.get(r.branchId.toString());
      const cat = catalogMap.get(r.catalogItemId.toString());
      const availableQty = stockMap.get(r._id.toString());
      return {
        id: r._id.toString(),
        organizationId: r.organizationId.toString(),
        orgDisplayName: org?.displayName ?? null,
        branchId: r.branchId.toString(),
        branchName: branch?.name ?? null,
        branchAddress: branch ? `${branch.addressLine}, ${branch.city} ${branch.postalCode}` : null,
        enrollmentId: r.enrollmentId.toString(),
        catalogItemId: r.catalogItemId.toString(),
        catalogItemName: cat?.name ?? null,
        category: r.category,
        title: r.title,
        priceMinor: r.priceMinor,
        currency: r.currency,
        availableSlotsCount: slotMap.get(r.enrollmentId.toString()) ?? null,
        inStock: availableQty !== undefined ? availableQty > 0 : null,
        version: r.version,
      };
    }),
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

router.get('/providers/orgs', requireAuth(['partner']), async (_req, res) => {
  const auth = getAuth(res);
  const memberships = await OrgMembership.find({ accountId: auth.accountId, status: 'active' }).lean();
  const orgs = await ProviderOrg.find({ _id: { $in: memberships.map(m => m.organizationId) } }).lean();
  const ownerIds = [...new Set(orgs.map(o => o.ownerAccountId.toString()))];
  const owners = ownerIds.length
    ? await Account.find({ _id: { $in: ownerIds } }).select('displayName phone').lean()
    : [];
  const ownerById = new Map(owners.map(a => [a._id.toString(), a]));
  res.status(200).json({
    items: orgs.map(o => {
      const owner = ownerById.get(o.ownerAccountId.toString());
      return {
        id: o._id.toString(),
        legalName: o.legalName,
        displayName: o.displayName,
        status: o.status,
        version: o.version,
        ownerName: owner?.displayName || null,
        ownerPhone: owner?.phone ?? null,
      };
    }),
  });
});

router.get(
  '/providers/orgs/:orgId',
  requireAuth(['partner']),
  requireOrgScope(req => req.params.orgId as string | undefined),
  async (req, res) => {
    const orgId = objectIdSchema.parse(req.params.orgId);
    const [org, branches, enrollments, vehicles] = await Promise.all([
      ProviderOrg.findById(orgId).lean(),
      Branch.find({ organizationId: orgId }).lean(),
      ServiceEnrollment.find({ organizationId: orgId }).lean(),
      Vehicle.find({ organizationId: orgId }).lean(),
    ]);
    if (!org) throw new HttpError(404, 'Organization not found', undefined, 'NOT_FOUND');
    res.status(200).json({
      id: org._id.toString(),
      legalName: org.legalName,
      displayName: org.displayName,
      status: org.status,
      branches: branches.map(b => ({ id: b._id.toString(), name: b.name, city: b.city, online: b.online, suspended: b.suspended })),
      enrollments: enrollments.map(e => ({ id: e._id.toString(), branchId: e.branchId.toString(), category: e.category, verificationStatus: e.verificationStatus, online: e.online, suspended: e.suspended, licenceExpiryDate: e.licenceExpiryDate })),
      vehicles: vehicles.map(v => ({ id: v._id.toString(), registrationNumber: v.registrationNumber, vehicleType: v.vehicleType, verificationStatus: v.verificationStatus, active: v.active, suspended: v.suspended })),
    });
  },
);

router.get(
  '/providers/orgs/:orgId/branches',
  requireAuth(['partner']),
  requireOrgScope(req => req.params.orgId as string | undefined),
  async (req, res) => {
    const orgId = objectIdSchema.parse(req.params.orgId);
    const branches = await Branch.find({ organizationId: orgId }).sort({ createdAt: -1 }).lean();
    res.status(200).json({
      items: branches.map(b => ({
        id: b._id.toString(),
        name: b.name,
        city: b.city,
        addressLine: b.addressLine,
        postalCode: b.postalCode,
        online: b.online,
        suspended: b.suspended,
      })),
    });
  },
);

router.get(
  '/providers/orgs/:orgId/enrollments',
  requireAuth(['partner']),
  requireOrgScope(req => req.params.orgId as string | undefined),
  async (req, res) => {
    const orgId = objectIdSchema.parse(req.params.orgId);
    const enrollments = await ServiceEnrollment.find({ organizationId: orgId }).sort({ createdAt: -1 }).lean();
    res.status(200).json({
      items: enrollments.map(e => ({
        id: e._id.toString(),
        branchId: e.branchId.toString(),
        category: e.category,
        verificationStatus: e.verificationStatus,
        online: e.online,
        suspended: e.suspended,
        licenceExpiryDate: e.licenceExpiryDate,
      })),
    });
  },
);

router.get(
  '/providers/orgs/:orgId/vehicles',
  requireAuth(['partner']),
  requireOrgScope(req => req.params.orgId as string | undefined),
  async (req, res) => {
    const orgId = objectIdSchema.parse(req.params.orgId);
    const vehicles = await Vehicle.find({ organizationId: orgId }).sort({ createdAt: -1 }).lean();
    res.status(200).json({
      items: vehicles.map(v => ({
        id: v._id.toString(),
        registrationNumber: v.registrationNumber,
        vehicleType: v.vehicleType,
        verificationStatus: v.verificationStatus,
        active: v.active,
        suspended: v.suspended,
      })),
    });
  },
);

router.get(
  '/providers/orgs/:orgId/documents',
  requireAuth(['partner']),
  requireOrgScope(req => req.params.orgId as string | undefined),
  async (req, res) => {
    const orgId = objectIdSchema.parse(req.params.orgId);
    const docs = await DocumentSubmission.find({ organizationId: orgId })
      .sort({ submittedAt: -1 })
      .lean();
    res.status(200).json({
      items: docs.map(d => ({
        id: d._id.toString(),
        subjectType: d.subjectType,
        subjectId: d.subjectId.toString(),
        documentType: d.documentType,
        attachmentId: d.attachmentId?.toString() ?? null,
        expiryDate: d.expiryDate ?? null,
        reviewStatus: d.reviewStatus,
        reviewNotes: d.reviewNotes ?? '',
        version: d.version,
        submittedAt: d.submittedAt.toISOString(),
      })),
    });
  },
);

router.get(
  '/admin/providers/:orgId/full',
  requireAuth(['admin']),
  requirePermission('providers.read'),
  async (req, res) => {
    const orgId = objectIdSchema.parse(req.params.orgId);
    const detail = await fetchAdminProviderFullDetail(orgId);
    res.status(200).json(detail);
  },
);

router.get(
  '/admin/providers/:orgId',
  requireAuth(['admin']),
  requirePermission('providers.read'),
  async (req, res) => {
    const orgId = objectIdSchema.parse(req.params.orgId);
    const org = await ProviderOrg.findById(orgId).lean();
    if (!org) throw new HttpError(404, 'Organization not found', undefined, 'NOT_FOUND');

    const [owner, branches, enrollments, vehicles, docs] = await Promise.all([
      Account.findById(org.ownerAccountId).select('displayName phone email status').lean(),
      Branch.find({ organizationId: orgId }).sort({ createdAt: -1 }).lean(),
      ServiceEnrollment.find({ organizationId: orgId }).sort({ createdAt: -1 }).lean(),
      Vehicle.find({ organizationId: orgId }).sort({ createdAt: -1 }).lean(),
      DocumentSubmission.find({ organizationId: orgId }).sort({ submittedAt: -1 }).lean(),
    ]);

    res.status(200).json({
      id: org._id.toString(),
      legalName: org.legalName,
      displayName: org.displayName,
      status: org.status,
      suspensionReason: org.suspensionReason ?? '',
      version: org.version,
      createdAt: org.createdAt.toISOString(),
      owner: owner
        ? { id: owner._id.toString(), displayName: owner.displayName, phone: owner.phone ?? null, email: owner.email ?? null, status: owner.status }
        : null,
      branches: branches.map(b => ({
        id: b._id.toString(),
        name: b.name,
        city: b.city,
        state: b.state,
        postalCode: b.postalCode,
        addressLine: b.addressLine,
        online: b.online,
        suspended: b.suspended,
      })),
      enrollments: enrollments.map(e => ({
        id: e._id.toString(),
        branchId: e.branchId.toString(),
        category: e.category,
        verificationStatus: e.verificationStatus,
        online: e.online,
        suspended: e.suspended,
        licenceExpiryDate: e.licenceExpiryDate ?? null,
      })),
      vehicles: vehicles.map(v => ({
        id: v._id.toString(),
        registrationNumber: v.registrationNumber,
        vehicleType: v.vehicleType,
        verificationStatus: v.verificationStatus,
        active: v.active,
        suspended: v.suspended,
      })),
      documents: docs.map(d => ({
        id: d._id.toString(),
        subjectType: d.subjectType,
        subjectId: d.subjectId.toString(),
        documentType: d.documentType,
        attachmentId: d.attachmentId?.toString() ?? null,
        downloadUrl: d.attachmentId ? `/api/v1/attachments/${d.attachmentId.toString()}/download` : null,
        expiryDate: d.expiryDate ?? null,
        reviewStatus: d.reviewStatus,
        reviewNotes: d.reviewNotes ?? '',
        version: d.version,
        submittedAt: d.submittedAt.toISOString(),
      })),
    });
  },
);

const reviewOrgSchema = {
  params: z.object({ orgId: objectIdSchema }),
  body: z.object({
    decision: z.enum(['approved', 'rejected', 'changes_requested']),
    notes: z.string().max(400).default(''),
  }),
};

router.post(
  '/admin/providers/:orgId/review',
  requireAuth(['admin']),
  requirePermission('verification.review'),
  validate(reviewOrgSchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { params, body } = getValidated<typeof reviewOrgSchema>(res);
    const org = await ProviderOrg.findById(params.orgId);
    if (!org) throw new HttpError(404, 'Organization not found', undefined, 'NOT_FOUND');

    const current = now();
    const prevStatus = org.status;
    if (body.decision === 'approved') {
      org.status = 'active';
      org.suspensionReason = '';
      org.version += 1;
      await org.save();

      const enrollmentStatuses =
        prevStatus === 'suspended' || prevStatus === 'closed'
          ? (['draft', 'submitted', 'under_review', 'changes_requested', 'rejected'] as const)
          : (['draft', 'submitted', 'under_review', 'changes_requested'] as const);
      await Promise.all([
        ServiceEnrollment.updateMany(
          { organizationId: org._id, verificationStatus: { $in: enrollmentStatuses } },
          { $set: { verificationStatus: 'approved', online: true }, $inc: { version: 1 } },
        ),
        ServiceEnrollment.updateMany(
          { organizationId: org._id, verificationStatus: 'approved', suspended: false },
          { $set: { online: true } },
        ),
        Branch.updateMany({ organizationId: org._id, suspended: false }, { $set: { online: true } }),
        DocumentSubmission.updateMany(
          { organizationId: org._id, reviewStatus: { $in: ['submitted', 'under_review'] } },
          { $set: { reviewStatus: 'approved', reviewNotes: body.notes, reviewedBy: auth.accountId, reviewedAt: current } },
        ),
      ]);
    } else if (body.decision === 'rejected') {
      org.status = 'suspended';
      org.suspensionReason = body.notes || 'Rejected during verification review';
      org.version += 1;
      await org.save();

      const members = await OrgMembership.find({ organizationId: org._id, status: 'active' })
        .select('accountId')
        .lean();
      const accountIdsToRevoke = [
        ...new Set([org.ownerAccountId.toString(), ...members.map(m => m.accountId.toString())]),
      ];

      await Promise.all([
        ServiceEnrollment.updateMany(
          { organizationId: org._id, verificationStatus: { $in: ['draft', 'submitted', 'under_review'] } },
          { $set: { verificationStatus: 'rejected', online: false }, $inc: { version: 1 } },
        ),
        ServiceEnrollment.updateMany({ organizationId: org._id }, { $set: { online: false } }),
        Branch.updateMany({ organizationId: org._id }, { $set: { online: false } }),
        DocumentSubmission.updateMany(
          { organizationId: org._id, reviewStatus: { $in: ['submitted', 'under_review'] } },
          { $set: { reviewStatus: 'rejected', reviewNotes: body.notes, reviewedBy: auth.accountId, reviewedAt: current } },
        ),
        ...accountIdsToRevoke.map(id => revokeAllSessionsForAccount(id, 'provider_org_rejected')),
      ]);
    } else {
      org.suspensionReason = body.notes;
      org.version += 1;
      await org.save();
    }

    await recordAudit({
      actorId: auth.accountId,
      actorContext: 'admin',
      action: `provider.org_${body.decision}`,
      targetType: 'organization',
      targetId: org._id.toString(),
      reason: body.notes,
      requestId: getRequestId(res),
    });

    const title =
      body.decision === 'approved'
        ? 'Partner account approved'
        : body.decision === 'rejected'
          ? 'Partner verification rejected'
          : 'Verification changes requested';
    const msg = body.notes || `Your organization "${org.displayName}" status is now ${body.decision}.`;
    await NotificationInbox.create({
      recipientAccountId: org.ownerAccountId,
      title,
      body: msg,
      type: `provider.org_${body.decision}`,
      entityType: 'organization',
      entityId: org._id.toString(),
      createdAt: current,
    });
    await sendPushToAccounts([org.ownerAccountId], {
      title,
      body: msg,
      data: { type: `provider.org_${body.decision}`, organizationId: org._id.toString() },
    });

    res.status(200).json({ id: org._id.toString(), status: org.status, decision: body.decision });
  },
);

const suspendSchema = {
  params: z.object({
    subjectType: z.enum(['org', 'branch', 'enrollment', 'vehicle']),
    subjectId: objectIdSchema,
  }),
  body: z.object({ suspended: z.boolean(), reason: z.string().min(3).max(300) }),
};

router.post(
  '/admin/providers/:subjectType/:subjectId/suspend',
  requireAuth(['admin']),
  requirePermission('providers.suspend'),
  validate(suspendSchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { params, body } = getValidated<typeof suspendSchema>(res);
    if (params.subjectType === 'org') {
      const updated = await ProviderOrg.findByIdAndUpdate(
        params.subjectId,
        {
          $set: {
            status: body.suspended ? 'suspended' : 'active',
            suspensionReason: body.suspended ? body.reason : '',
          },
          $inc: { version: 1 },
        },
        { new: true },
      );
      if (!updated) throw new HttpError(404, 'Organization not found', undefined, 'NOT_FOUND');

      if (body.suspended) {
        const members = await OrgMembership.find({ organizationId: updated._id, status: 'active' })
          .select('accountId')
          .lean();
        const accountIdsToRevoke = [
          ...new Set([updated.ownerAccountId.toString(), ...members.map(m => m.accountId.toString())]),
        ];
        await Promise.all([
          Branch.updateMany({ organizationId: updated._id }, { $set: { online: false } }),
          ServiceEnrollment.updateMany({ organizationId: updated._id }, { $set: { online: false } }),
          ...accountIdsToRevoke.map(id => revokeAllSessionsForAccount(id, 'provider_org_suspended')),
        ]);
      } else {
        await Promise.all([
          Branch.updateMany({ organizationId: updated._id, suspended: false }, { $set: { online: true } }),
          ServiceEnrollment.updateMany(
            { organizationId: updated._id, verificationStatus: 'approved', suspended: false },
            { $set: { online: true } },
          ),
        ]);
      }
    } else if (params.subjectType === 'branch') {
      await Branch.updateOne(
        { _id: params.subjectId },
        { $set: { suspended: body.suspended, suspensionReason: body.reason } },
      );
    } else if (params.subjectType === 'enrollment') {
      await ServiceEnrollment.updateOne(
        { _id: params.subjectId },
        { $set: { suspended: body.suspended, suspensionReason: body.reason } },
      );
    } else {
      await Vehicle.updateOne({ _id: params.subjectId }, { $set: { suspended: body.suspended } });
    }
    await recordAudit({
      actorId: auth.accountId,
      actorContext: 'admin',
      action: body.suspended ? `provider.${params.subjectType}_suspended` : `provider.${params.subjectType}_restored`,
      targetType: params.subjectType,
      targetId: params.subjectId,
      reason: body.reason,
      requestId: getRequestId(res),
    });
    res.status(200).json({ ok: true, suspended: body.suspended });
  },
);

const toggleEnrollmentSchema = {
  params: z.object({ orgId: objectIdSchema, enrollmentId: objectIdSchema }),
  body: z.object({ online: z.boolean() }),
};

router.patch(
  '/providers/orgs/:orgId/enrollments/:enrollmentId',
  requireAuth(['partner']),
  requireOrgScope(req => req.params.orgId as string | undefined, ['owner', 'manager']),
  validate(toggleEnrollmentSchema),
  async (_req, res) => {
    const { params, body } = getValidated<typeof toggleEnrollmentSchema>(res);
    const updated = await ServiceEnrollment.findOneAndUpdate(
      { _id: params.enrollmentId, organizationId: params.orgId },
      { $set: { online: body.online }, $inc: { version: 1 } },
      { new: true },
    );
    if (!updated) throw new HttpError(404, 'Enrollment not found', undefined, 'NOT_FOUND');
    res.status(200).json({ id: updated._id.toString(), online: updated.online });
  },
);

router.delete(
  '/providers/orgs/:orgId/enrollments/:enrollmentId',
  requireAuth(['partner']),
  requireOrgScope(req => req.params.orgId as string | undefined, ['owner', 'manager']),
  async (req, res) => {
    const orgId = objectIdSchema.parse(req.params.orgId);
    const enrollmentId = objectIdSchema.parse(req.params.enrollmentId);
    const enrollment = await ServiceEnrollment.findOne({ _id: enrollmentId, organizationId: orgId }).lean();
    if (!enrollment) throw new HttpError(404, 'Enrollment not found', undefined, 'NOT_FOUND');
    if (enrollment.verificationStatus === 'approved') {
      throw new HttpError(409, 'Approved service cannot be removed; switch it offline instead', undefined, 'CONFLICT');
    }
    const hasBookings = await Booking.exists({ enrollmentId: enrollment._id });
    if (hasBookings) {
      throw new HttpError(409, 'Service has existing bookings and cannot be removed', undefined, 'CONFLICT');
    }
    await ServiceEnrollment.deleteOne({ _id: enrollment._id, organizationId: orgId });
    res.status(200).json({ deleted: true, id: enrollmentId });
  },
);

const updateOfferingSchema = {
  params: z.object({ orgId: objectIdSchema, offeringId: objectIdSchema }),
  body: z.object({
    priceMinor: nonNegativeMinorSchema.optional(),
    available: z.boolean().optional(),
    expectedVersion: z.number().int().min(1),
  }),
};

router.patch(
  '/providers/orgs/:orgId/offerings/:offeringId',
  requireAuth(['partner']),
  requireOrgScope(req => req.params.orgId as string | undefined, ['owner', 'manager']),
  validate(updateOfferingSchema),
  async (_req, res) => {
    const { params, body } = getValidated<typeof updateOfferingSchema>(res);
    const updated = await ProviderOffering.findOneAndUpdate(
      { _id: params.offeringId, organizationId: params.orgId, version: body.expectedVersion },
      {
        $set: {
          ...(body.priceMinor !== undefined ? { priceMinor: body.priceMinor } : {}),
          ...(body.available !== undefined ? { available: body.available } : {}),
        },
        $inc: { version: 1 },
      },
      { new: true },
    );
    if (!updated) {
      throw new HttpError(409, 'Offering not found or version conflict', undefined, 'STALE_VERSION');
    }
    res.status(200).json({
      id: updated._id.toString(),
      priceMinor: updated.priceMinor,
      available: updated.available,
      version: updated.version,
    });
  },
);

const updateBranchSchema = {
  params: z.object({ orgId: objectIdSchema, branchId: objectIdSchema }),
  body: z.object({
    online: z.boolean().optional(),
    addressLine: z.string().min(3).max(200).optional(),
    serviceAreas: z.array(z.string().min(2).max(80)).max(50).optional(),
  }),
};

router.patch(
  '/providers/orgs/:orgId/branches/:branchId',
  requireAuth(['partner']),
  requireOrgScope(req => req.params.orgId as string | undefined, ['owner', 'manager']),
  validate(updateBranchSchema),
  async (_req, res) => {
    const { params, body } = getValidated<typeof updateBranchSchema>(res);
    const updated = await Branch.findOneAndUpdate(
      { _id: params.branchId, organizationId: params.orgId },
      { $set: body },
      { new: true },
    );
    if (!updated) throw new HttpError(404, 'Branch not found', undefined, 'NOT_FOUND');
    res.status(200).json({ id: updated._id.toString(), online: updated.online });
  },
);

const updateVehicleSchema = {
  params: z.object({ orgId: objectIdSchema, vehicleId: objectIdSchema }),
  body: z.object({
    active: z.boolean().optional(),
    assignedDriverAccountId: objectIdSchema.nullable().optional(),
  }),
};

router.patch(
  '/providers/orgs/:orgId/vehicles/:vehicleId',
  requireAuth(['partner']),
  requireOrgScope(req => req.params.orgId as string | undefined, ['owner', 'manager']),
  validate(updateVehicleSchema),
  async (_req, res) => {
    const { params, body } = getValidated<typeof updateVehicleSchema>(res);
    if (body.assignedDriverAccountId) {
      const driver = await OrgMembership.findOne({
        accountId: body.assignedDriverAccountId,
        organizationId: params.orgId,
        status: 'active',
      }).lean();
      if (!driver) {
        throw new HttpError(403, 'Driver does not belong to this organization', undefined, 'FORBIDDEN');
      }
    }
    const updated = await Vehicle.findOneAndUpdate(
      { _id: params.vehicleId, organizationId: params.orgId },
      { $set: body },
      { new: true },
    );
    if (!updated) throw new HttpError(404, 'Vehicle not found', undefined, 'NOT_FOUND');
    res.status(200).json({ id: updated._id.toString(), active: updated.active });
  },
);

const inviteStaffSchema = {
  params: z.object({ orgId: objectIdSchema }),
  body: z.object({
    accountId: objectIdSchema,
    role: z.enum(['manager', 'pharmacist', 'practitioner', 'lab_staff', 'staff']),
    branchIds: z.array(objectIdSchema).default([]),
  }),
};

router.post(
  '/providers/orgs/:orgId/staff/invite',
  requireAuth(['partner']),
  requireOrgScope(req => req.params.orgId as string | undefined, ['owner', 'manager']),
  validate(inviteStaffSchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { params, body } = getValidated<typeof inviteStaffSchema>(res);
    const target = await Account.findOne({ _id: body.accountId, context: 'partner', status: 'active' }).lean();
    if (!target) throw new HttpError(404, 'Partner account not found', undefined, 'NOT_FOUND');
    const membership = await OrgMembership.findOneAndUpdate(
      { accountId: body.accountId, organizationId: params.orgId },
      {
        $setOnInsert: { status: 'invited' },
        $set: { role: body.role, branchIds: body.branchIds },
      },
      { upsert: true, new: true },
    );
    await recordAudit({
      actorId: auth.accountId,
      actorContext: 'partner',
      action: 'provider.staff_invited',
      targetType: 'org_membership',
      targetId: membership._id.toString(),
      requestId: getRequestId(res),
      metadata: { organizationId: params.orgId, role: body.role },
    });
    res.status(201).json({
      id: membership._id.toString(),
      accountId: membership.accountId.toString(),
      role: membership.role,
      status: membership.status,
    });
  },
);

router.get(
  '/providers/orgs/:orgId/riders',
  requireAuth(['partner']),
  requireOrgScope(req => req.params.orgId as string | undefined, ['owner', 'manager']),
  async (req, res) => {
    const orgId = objectIdSchema.parse(req.params.orgId);
    const memberships = await OrgMembership.find({ organizationId: orgId, status: 'active' }).lean();
    const riders = await Account.find({
      _id: { $in: memberships.map(m => m.accountId) },
      context: 'rider',
    }).lean();
    const byId = new Map(riders.map(r => [r._id.toString(), r]));
    const items = memberships
      .filter(m => byId.has(m.accountId.toString()))
      .map(m => {
        const r = byId.get(m.accountId.toString())!;
        return {
          id: r._id.toString(),
          displayName: r.displayName,
          username: r.username ?? null,
          phone: r.phone ?? null,
          email: r.email ?? null,
          status: r.status,
          branchIds: m.branchIds.map(id => id.toString()),
        };
      });
    res.status(200).json({ items });
  },
);

const listAdminProvidersSchema = {
  query: paginationQuerySchema.extend({
    status: z.enum(['draft', 'active', 'suspended', 'closed']).optional(),
  }),
};

type OrgSummaryInput = {
  _id: { toString(): string };
  ownerAccountId?: { toString(): string } | null;
  legalName: string;
  displayName: string;
  status: string;
  suspensionReason: string;
  version: number;
  createdAt?: Date | null;
  updatedAt?: Date | null;
};

export function summarizeProviderOrgs(
  orgs: OrgSummaryInput[],
  related: {
    owners: Array<{ _id: { toString(): string }; displayName: string; phone?: string | null; email?: string | null; status: string }>;
    branches: Array<{ organizationId: { toString(): string }; city: string; state: string; online: boolean; suspended: boolean }>;
    enrollments: Array<{ organizationId: { toString(): string }; category: string; verificationStatus: string; online: boolean; suspended: boolean }>;
    docs: Array<{ organizationId: { toString(): string }; reviewStatus: string }>;
    vehicles: Array<{ organizationId: { toString(): string } }>;
  },
) {
  const ownerById = new Map(related.owners.map(a => [a._id.toString(), a]));

  const branchByOrg = new Map<string, { count: number; onlineCount: number; suspendedCount: number; locations: Set<string> }>();
  for (const b of related.branches) {
    const key = b.organizationId.toString();
    let entry = branchByOrg.get(key);
    if (!entry) {
      entry = { count: 0, onlineCount: 0, suspendedCount: 0, locations: new Set() };
      branchByOrg.set(key, entry);
    }
    entry.count += 1;
    if (b.suspended) entry.suspendedCount += 1;
    else if (b.online) entry.onlineCount += 1;
    const loc = [b.city, b.state].map(s => s.trim()).filter(Boolean).join(', ');
    if (loc) entry.locations.add(loc);
  }

  const servicesByOrg = new Map<
    string,
    Map<string, { category: string; count: number; approvedCount: number; rejectedCount: number; onlineCount: number }>
  >();
  for (const e of related.enrollments) {
    const key = e.organizationId.toString();
    let byCat = servicesByOrg.get(key);
    if (!byCat) {
      byCat = new Map();
      servicesByOrg.set(key, byCat);
    }
    let cat = byCat.get(e.category);
    if (!cat) {
      cat = { category: e.category, count: 0, approvedCount: 0, rejectedCount: 0, onlineCount: 0 };
      byCat.set(e.category, cat);
    }
    cat.count += 1;
    if (e.verificationStatus === 'approved') cat.approvedCount += 1;
    else if (e.verificationStatus === 'rejected') cat.rejectedCount += 1;
    if (e.online && !e.suspended) cat.onlineCount += 1;
  }

  const docsByOrg = new Map<string, { total: number; approved: number; pending: number; rejected: number }>();
  for (const d of related.docs) {
    const key = d.organizationId.toString();
    let entry = docsByOrg.get(key);
    if (!entry) {
      entry = { total: 0, approved: 0, pending: 0, rejected: 0 };
      docsByOrg.set(key, entry);
    }
    entry.total += 1;
    if (d.reviewStatus === 'approved') entry.approved += 1;
    else if (d.reviewStatus === 'rejected') entry.rejected += 1;
    else entry.pending += 1;
  }

  const vehicleCountByOrg = new Map<string, number>();
  for (const v of related.vehicles) {
    const key = v.organizationId.toString();
    vehicleCountByOrg.set(key, (vehicleCountByOrg.get(key) ?? 0) + 1);
  }

  return orgs.map(o => {
    const id = o._id.toString();
    const owner = o.ownerAccountId ? ownerById.get(o.ownerAccountId.toString()) : undefined;
    const branch = branchByOrg.get(id);
    const services = servicesByOrg.get(id);
    const doc = docsByOrg.get(id);

    return {
      id,
      legalName: o.legalName,
      displayName: o.displayName,
      status: o.status,
      suspensionReason: o.suspensionReason,
      version: o.version,
      createdAt: o.createdAt ? o.createdAt.toISOString() : null,
      updatedAt: o.updatedAt ? o.updatedAt.toISOString() : null,
      owner: owner
        ? {
            id: owner._id.toString(),
            displayName: owner.displayName,
            phone: owner.phone ?? null,
            email: owner.email ?? null,
            status: owner.status,
          }
        : null,
      branchSummary: {
        count: branch?.count ?? 0,
        onlineCount: branch?.onlineCount ?? 0,
        suspendedCount: branch?.suspendedCount ?? 0,
        locations: branch ? [...branch.locations] : [],
      },
      services: services ? [...services.values()] : [],
      documentSummary: doc ?? { total: 0, approved: 0, pending: 0, rejected: 0 },
      vehicleCount: vehicleCountByOrg.get(id) ?? 0,
    };
  });
}

router.get(
  '/admin/providers',
  requireAuth(['admin']),
  requirePermission('providers.read'),
  validate(listAdminProvidersSchema),
  async (_req, res) => {
    const { query } = getValidated<typeof listAdminProvidersSchema>(res);
    const filter: Record<string, unknown> = {};
    if (query.status) filter.status = query.status;
    if (query.cursor) filter._id = { $lt: objectIdSchema.parse(query.cursor) };
    const rows = await ProviderOrg.find(filter)
      .sort({ _id: -1 })
      .limit(query.limit + 1)
      .lean();
    const page = buildCursorPage(rows, query.limit, r => r._id.toString());

    if (page.items.length === 0) {
      res.status(200).json({ items: [], nextCursor: page.nextCursor, hasMore: page.hasMore });
      return;
    }

    const orgIds = page.items.map(o => o._id);
    const ownerIds = [...new Set(page.items.map(o => o.ownerAccountId?.toString()).filter((x): x is string => Boolean(x)))];

    // Batch-fetch related records in one round-trip to avoid N+1 queries.
    const [owners, branches, enrollments, docs, vehicles] = await Promise.all([
      Account.find({ _id: { $in: ownerIds } }).select('displayName phone email status').lean(),
      Branch.find({ organizationId: { $in: orgIds } }).select('organizationId city state online suspended').lean(),
      ServiceEnrollment.find({ organizationId: { $in: orgIds } })
        .select('organizationId category verificationStatus online suspended')
        .lean(),
      DocumentSubmission.find({ organizationId: { $in: orgIds } }).select('organizationId reviewStatus').lean(),
      Vehicle.find({ organizationId: { $in: orgIds } }).select('organizationId').lean(),
    ]);

    res.status(200).json({
      items: summarizeProviderOrgs(page.items, { owners, branches, enrollments, docs, vehicles }),
      nextCursor: page.nextCursor,
      hasMore: page.hasMore,
    });
  },
);

const updateCatalogItemSchema = {
  params: z.object({ itemId: objectIdSchema }),
  body: z.object({
    name: z.string().min(2).max(160).optional(),
    description: z.string().max(400).optional(),
    active: z.boolean().optional(),
  }),
};

router.patch(
  '/admin/catalog/:itemId',
  requireAuth(['admin']),
  requirePermission('catalog.manage'),
  validate(updateCatalogItemSchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { params, body } = getValidated<typeof updateCatalogItemSchema>(res);
    const updated = await CatalogItem.findByIdAndUpdate(
      params.itemId,
      { $set: body, $inc: { version: 1 } },
      { new: true },
    );
    if (!updated) throw new HttpError(404, 'Catalog item not found', undefined, 'NOT_FOUND');
    await recordAudit({
      actorId: auth.accountId,
      actorContext: 'admin',
      action: 'catalog.updated',
      targetType: 'catalog_item',
      targetId: updated._id.toString(),
      requestId: getRequestId(res),
    });
    res.status(200).json({
      id: updated._id.toString(),
      code: updated.code,
      name: updated.name,
      active: updated.active,
      version: updated.version,
    });
  },
);

const serviceDocItemZod = z.object({
  key: z.string().regex(/^[a-z0-9_]{2,60}$/, 'Use lowercase letters, numbers, and underscores'),
  label: z.string().min(2).max(120),
  required: z.boolean().default(true),
  requiresExpiry: z.boolean().default(true),
  requiresNumber: z.boolean().default(true),
  description: z.string().max(300).default(''),
});

const upsertServiceDocRuleSchema = {
  params: z.object({ category: z.enum(ALL_SERVICE_CATEGORIES) }),
  body: z.object({
    documents: z.array(serviceDocItemZod).max(30),
  }),
};

// Public/partner read: returns DB-configured required docs per category (falls back to built-in 17-service rules if unconfigured).
router.get('/service-document-rules', async (req, res) => {
  const raw = typeof req.query.categories === 'string' ? req.query.categories : '';
  const requested = [
    ...new Set(
      raw
        .split(',')
        .map(c => normalizeServiceCategory(c))
        .filter((c): c is NonNullable<typeof c> => c !== null),
    ),
  ];
  const filter = requested.length > 0 ? { category: { $in: requested } } : {};
  const rows = await ServiceDocumentRule.find(filter).lean();
  const byCategory = new Map(rows.map(r => [r.category, r]));

  const categoriesToReturn = requested.length > 0 ? requested : [...ALL_SERVICE_CATEGORIES];
  const items = categoriesToReturn.map(category => {
    const saved = byCategory.get(category);
    if (saved) {
      return {
        category,
        configured: true,
        version: saved.version,
        documents: saved.documents.map(d => ({
          key: d.key,
          label: d.label,
          required: d.required,
          requiresExpiry: d.requiresExpiry,
          requiresNumber: d.requiresNumber,
          description: d.description ?? '',
        })),
      };
    }
    return {
      category,
      configured: false,
      version: 0,
      documents: getDefaultServiceDocItems(category),
    };
  });

  res.status(200).json({
    items,
    deduplicatedDocuments: deduplicateServiceDocuments(items),
  });
});

router.put(
  '/admin/service-document-rules/:category',
  requireAuth(['admin']),
  requirePermission('settings.manage'),
  validate(upsertServiceDocRuleSchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { params, body } = getValidated<typeof upsertServiceDocRuleSchema>(res);
    const seen = new Set<string>();
    for (const doc of body.documents) {
      if (seen.has(doc.key)) {
        throw new HttpError(400, `Duplicate document key: ${doc.key}`, undefined, 'VALIDATION_FAILED');
      }
      seen.add(doc.key);
    }

    const updated = await ServiceDocumentRule.findOneAndUpdate(
      { category: params.category },
      {
        $set: { documents: body.documents, updatedBy: auth.accountId },
        $inc: { version: 1 },
      },
      { upsert: true, new: true },
    );

    await recordAudit({
      actorId: auth.accountId,
      actorContext: 'admin',
      action: 'service_document_rule.updated',
      targetType: 'service_document_rule',
      targetId: params.category,
      requestId: getRequestId(res),
      metadata: { count: body.documents.length, version: updated.version },
    });

    res.status(200).json({
      category: updated.category,
      configured: true,
      version: updated.version,
      documents: updated.documents,
    });
  },
);

export default router;
