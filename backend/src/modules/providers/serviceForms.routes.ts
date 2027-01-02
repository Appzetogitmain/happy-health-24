import { Router } from 'express';
import { z } from 'zod';
import { withTransaction } from '../../config/db.js';
import { HttpError } from '../../middleware/errorHandler.js';
import { getRequestId } from '../../middleware/requestContext.js';
import { getValidated, validate } from '../../middleware/validate.js';
import { recordAudit } from '../../shared/audit.js';
import { now } from '../../shared/clock.js';
import {
  ALL_SERVICE_CATEGORIES,
  normalizeServiceCategory,
  objectIdSchema,
  type ServiceCategory,
} from '../../shared/contracts.js';
import { getAuth, requireAuth, requireOrgScope, requirePermission } from '../identity/auth.middleware.js';
import { NotificationInbox } from '../jobs/jobs.model.js';
import { sendPushToAccounts } from '../jobs/push.js';
import { Attachment } from '../records/records.model.js';
import { getDefaultServiceForm } from './defaultServiceForms.js';
import { Branch, ProviderOrg, ServiceEnrollment } from './providers.model.js';
import {
  SERVICE_FORM_FIELD_TYPES,
  ServiceFormSchema,
  ServiceFormSubmission,
  type ServiceFormPhaseDef,
} from './serviceForms.model.js';
import {
  validateSchemaStructure,
  validateSubmissionValues,
  type SubmittedDocLookup,
} from './serviceForms.validator.js';
import { DocumentSubmission } from './verification.model.js';

const router = Router();

const optionZod = z.object({
  value: z.string().min(1).max(80),
  label: z.string().min(1).max(120),
});

const conditionZod = z
  .object({
    fieldKey: z.string().min(1).max(60),
    operator: z.enum(['eq', 'neq', 'in', 'truthy']),
    value: z.union([z.string(), z.number(), z.boolean(), z.array(z.string())]).optional(),
  })
  .nullable()
  .optional();

const fileConfigZod = z
  .object({
    acceptedMime: z
      .array(z.enum(['application/pdf', 'image/jpeg', 'image/png', 'image/webp']))
      .optional(),
    maxSizeMb: z.number().min(1).max(15).optional(),
    allowCamera: z.boolean().optional(),
    allowGallery: z.boolean().optional(),
    requiresDocNumber: z.boolean().optional(),
    requiresExpiry: z.boolean().optional(),
  })
  .nullable()
  .optional();

const validationZod = z
  .object({
    minLength: z.number().int().min(0).max(5000).optional(),
    maxLength: z.number().int().min(1).max(10000).optional(),
    min: z.number().optional(),
    max: z.number().optional(),
    pattern: z.string().max(300).optional(),
    patternMessage: z.string().max(200).optional(),
    noPastDate: z.boolean().optional(),
  })
  .nullable()
  .optional();

const fieldZod = z.object({
  key: z.string().min(2).max(60),
  label: z.string().min(1).max(160),
  type: z.enum(SERVICE_FORM_FIELD_TYPES),
  required: z.boolean().default(false),
  order: z.number().int().min(0).default(0),
  placeholder: z.string().max(200).default(''),
  helperText: z.string().max(400).default(''),
  sharedKey: z.string().max(60).nullable().optional(),
  options: z.array(optionZod).max(100).default([]),
  fileConfig: fileConfigZod,
  validation: validationZod,
  showWhen: conditionZod,
});

const phaseZod = z.object({
  id: z.string().min(2).max(60),
  title: z.string().min(1).max(120),
  description: z.string().max(300).default(''),
  order: z.number().int().min(0).default(0),
  kind: z.enum(['shared_kyc', 'custom']).default('custom'),
  fields: z.array(fieldZod).max(60).default([]),
});

const saveDraftFormSchema = {
  params: z.object({ category: z.string().min(2).max(40) }),
  body: z.object({
    title: z.string().max(160).default(''),
    subtitle: z.string().max(240).default(''),
    complianceNote: z.string().max(500).default(''),
    adminChecklist: z.array(z.string().max(300)).max(30).default([]),
    phases: z.array(phaseZod).min(1).max(15),
  }),
};

type SchemaSnapshot = {
  title: string;
  subtitle: string;
  complianceNote: string;
  adminChecklist: string[];
  phases: ServiceFormPhaseDef[];
};

function normalizePhases(phases: ServiceFormPhaseDef[]): ServiceFormPhaseDef[] {
  return [...phases]
    .sort((a, b) => a.order - b.order)
    .map((p, pIdx) => ({
      id: p.id.trim().toLowerCase(),
      title: p.title.trim(),
      description: p.description?.trim() ?? '',
      order: pIdx,
      kind: p.kind ?? 'custom',
      fields: [...(p.fields ?? [])]
        .sort((a, b) => a.order - b.order)
        .map((f, fIdx) => ({
          key: f.key.trim().toLowerCase(),
          label: f.label.trim(),
          type: f.type,
          required: Boolean(f.required),
          order: fIdx,
          placeholder: f.placeholder?.trim() ?? '',
          helperText: f.helperText?.trim() ?? '',
          sharedKey: f.sharedKey?.trim() ? f.sharedKey.trim().toLowerCase() : null,
          options: f.options ?? [],
          fileConfig: f.fileConfig ?? null,
          validation: f.validation ?? null,
          showWhen: f.showWhen ?? null,
        })),
    }));
}

function resolveCategory(raw: string): ServiceCategory {
  const cat = normalizeServiceCategory(raw);
  if (!cat) throw new HttpError(400, 'Unsupported service category', undefined, 'VALIDATION_FAILED');
  return cat;
}

async function getPublishedOrDefault(category: ServiceCategory): Promise<{
  id: string | null;
  category: ServiceCategory;
  version: number;
  configured: boolean;
  publishedAt: string | null;
  snapshot: SchemaSnapshot;
}> {
  const published = await ServiceFormSchema.findOne({ category, status: 'published' })
    .sort({ version: -1 })
    .lean();
  if (published) {
    return {
      id: published._id.toString(),
      category,
      version: published.version,
      configured: true,
      publishedAt: published.publishedAt ? published.publishedAt.toISOString() : null,
      snapshot: {
        title: published.title ?? '',
        subtitle: published.subtitle ?? '',
        complianceNote: published.complianceNote ?? '',
        adminChecklist: published.adminChecklist ?? [],
        phases: normalizePhases(published.phases as unknown as ServiceFormPhaseDef[]),
      },
    };
  }
  const fallback = getDefaultServiceForm(category);
  return {
    id: null,
    category,
    version: 1,
    configured: false,
    publishedAt: null,
    snapshot: {
      title: fallback.title,
      subtitle: fallback.subtitle,
      complianceNote: fallback.complianceNote,
      adminChecklist: fallback.adminChecklist,
      phases: normalizePhases(fallback.phases),
    },
  };
}

function serializeSchema(doc: {
  _id: { toString(): string };
  category: string;
  version: number;
  status: string;
  title?: string;
  subtitle?: string;
  complianceNote?: string;
  adminChecklist?: string[];
  phases: unknown;
  publishedAt?: Date | null;
  updatedAt?: Date | null;
}) {
  return {
    id: doc._id.toString(),
    category: doc.category,
    version: doc.version,
    status: doc.status,
    title: doc.title ?? '',
    subtitle: doc.subtitle ?? '',
    complianceNote: doc.complianceNote ?? '',
    adminChecklist: doc.adminChecklist ?? [],
    phases: normalizePhases(doc.phases as ServiceFormPhaseDef[]),
    publishedAt: doc.publishedAt ? doc.publishedAt.toISOString() : null,
    updatedAt: doc.updatedAt ? doc.updatedAt.toISOString() : null,
  };
}

async function buildDocsLookup(orgId: string, enrollmentId?: string): Promise<{
  byType: Map<string, SubmittedDocLookup>;
  items: Array<{
    id: string;
    subjectType: string;
    subjectId: string;
    documentType: string;
    attachmentId: string | null;
    downloadUrl: string | null;
    documentNumber: string;
    expiryDate: string | null;
    reviewStatus: string;
    reviewNotes: string;
    version: number;
    submittedAt: string;
  }>;
}> {
  const docs = await DocumentSubmission.find({ organizationId: orgId })
    .sort({ submittedAt: -1 })
    .lean();

  const byType = new Map<string, SubmittedDocLookup>();
  // First pass: enrollment-scoped docs win over org-wide shared docs.
  const ordered = enrollmentId
    ? [
        ...docs.filter(d => d.subjectType === 'enrollment' && d.subjectId.toString() === enrollmentId),
        ...docs.filter(d => !(d.subjectType === 'enrollment' && d.subjectId.toString() === enrollmentId)),
      ]
    : docs;

  for (const d of ordered) {
    if (!byType.has(d.documentType)) {
      byType.set(d.documentType, {
        documentType: d.documentType,
        attachmentId: d.attachmentId?.toString() ?? null,
        documentNumber: d.documentNumber ?? '',
        expiryDate: d.expiryDate ?? null,
        reviewStatus: d.reviewStatus,
      });
    }
  }

  return {
    byType,
    items: ordered.map(d => ({
      id: d._id.toString(),
      subjectType: d.subjectType,
      subjectId: d.subjectId.toString(),
      documentType: d.documentType,
      attachmentId: d.attachmentId?.toString() ?? null,
      downloadUrl: d.attachmentId ? `/api/v1/attachments/${d.attachmentId.toString()}/download` : null,
      documentNumber: d.documentNumber ?? '',
      expiryDate: d.expiryDate ?? null,
      reviewStatus: d.reviewStatus,
      reviewNotes: d.reviewNotes ?? '',
      version: d.version,
      submittedAt: d.submittedAt.toISOString(),
    })),
  };
}

function mergeSharedKycValues(
  phases: ServiceFormPhaseDef[],
  sharedKyc: Record<string, unknown>,
  formValues: Record<string, unknown>,
): Record<string, unknown> {
  const merged: Record<string, unknown> = {};
  for (const phase of phases) {
    for (const field of phase.fields) {
      if (field.sharedKey && sharedKyc[field.sharedKey] !== undefined && sharedKyc[field.sharedKey] !== '') {
        merged[field.key] = sharedKyc[field.sharedKey];
      }
    }
  }
  return { ...merged, ...formValues };
}

async function syncSharedKycToOrg(
  orgId: string,
  phases: ServiceFormPhaseDef[],
  values: Record<string, unknown>,
) {
  const updates: Record<string, unknown> = {};
  for (const phase of phases) {
    for (const field of phase.fields) {
      if (
        field.sharedKey &&
        field.type !== 'file' &&
        field.type !== 'document_card' &&
        Object.prototype.hasOwnProperty.call(values, field.key)
      ) {
        const val = values[field.key];
        if (val !== undefined && val !== null) {
          updates[`sharedKyc.${field.sharedKey}`] = val;
        }
      }
    }
  }
  if (Object.keys(updates).length > 0) {
    await ProviderOrg.updateOne({ _id: orgId }, { $set: updates });
  }
}

// ---------- Admin Form Builder APIs (super_admin via settings.manage) ----------

router.get(
  '/admin/service-forms',
  requireAuth(['admin']),
  requirePermission('settings.manage'),
  async (_req, res) => {
    const rows = await ServiceFormSchema.find().sort({ category: 1, version: -1 }).lean();
    const items = ALL_SERVICE_CATEGORIES.map(category => {
      const catRows = rows.filter(r => r.category === category);
      const published = catRows.find(r => r.status === 'published');
      const draft = catRows.find(r => r.status === 'draft');
      const active = published ?? draft;
      const phases = active ? (active.phases as unknown as ServiceFormPhaseDef[]) : getDefaultServiceForm(category).phases;
      const fieldCount = phases.reduce((sum, p) => sum + (p.fields?.length ?? 0), 0);
      return {
        category,
        configured: Boolean(published),
        publishedVersion: published?.version ?? 0,
        draftVersion: draft?.version ?? null,
        phaseCount: phases.length,
        fieldCount,
        publishedAt: published?.publishedAt ? published.publishedAt.toISOString() : null,
      };
    });
    res.status(200).json({ items });
  },
);

router.get(
  '/admin/service-forms/:category',
  requireAuth(['admin']),
  requirePermission('settings.manage'),
  async (req, res) => {
    const category = resolveCategory(String(req.params.category));
    const rows = await ServiceFormSchema.find({ category }).sort({ version: -1 }).lean();
    const published = rows.find(r => r.status === 'published') ?? null;
    const draft = rows.find(r => r.status === 'draft') ?? null;
    const fallback = published || draft ? null : getDefaultServiceForm(category);

    res.status(200).json({
      category,
      published: published ? serializeSchema(published) : null,
      draft: draft ? serializeSchema(draft) : null,
      defaultTemplate: fallback
        ? {
            category,
            version: 1,
            status: 'default',
            title: fallback.title,
            subtitle: fallback.subtitle,
            complianceNote: fallback.complianceNote,
            adminChecklist: fallback.adminChecklist,
            phases: normalizePhases(fallback.phases),
          }
        : null,
      versions: rows.map(r => ({
        id: r._id.toString(),
        version: r.version,
        status: r.status,
        phaseCount: r.phases.length,
        fieldCount: r.phases.reduce((sum, p) => sum + (p.fields?.length ?? 0), 0),
        publishedAt: r.publishedAt ? r.publishedAt.toISOString() : null,
        updatedAt: r.updatedAt ? r.updatedAt.toISOString() : null,
      })),
    });
  },
);

router.put(
  '/admin/service-forms/:category',
  requireAuth(['admin']),
  requirePermission('settings.manage'),
  validate(saveDraftFormSchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { params, body } = getValidated<typeof saveDraftFormSchema>(res);
    const category = resolveCategory(params.category);
    const normalizedPhases = normalizePhases(body.phases as ServiceFormPhaseDef[]);
    const structErrors = validateSchemaStructure(normalizedPhases);
    if (structErrors.length > 0) {
      throw new HttpError(400, structErrors[0]!, { errors: structErrors }, 'VALIDATION_FAILED');
    }

    let draft = await ServiceFormSchema.findOne({ category, status: 'draft' });
    if (draft) {
      draft.title = body.title;
      draft.subtitle = body.subtitle;
      draft.complianceNote = body.complianceNote;
      draft.adminChecklist = body.adminChecklist;
      draft.set('phases', normalizedPhases);
      draft.updatedBy = auth.accountId as unknown as typeof draft.updatedBy;
      await draft.save();
    } else {
      const latest = await ServiceFormSchema.findOne({ category }).sort({ version: -1 }).lean();
      draft = await ServiceFormSchema.create({
        category,
        version: (latest?.version ?? 0) + 1,
        status: 'draft',
        title: body.title,
        subtitle: body.subtitle,
        complianceNote: body.complianceNote,
        adminChecklist: body.adminChecklist,
        phases: normalizedPhases,
        updatedBy: auth.accountId,
      });
    }

    await recordAudit({
      actorId: auth.accountId,
      actorContext: 'admin',
      action: 'service_form.draft_saved',
      targetType: 'service_form_schema',
      targetId: `${category}@v${draft.version}`,
      requestId: getRequestId(res),
    });

    res.status(200).json(serializeSchema(draft));
  },
);

router.post(
  '/admin/service-forms/:category/publish',
  requireAuth(['admin']),
  requirePermission('settings.manage'),
  async (req, res) => {
    const auth = getAuth(res);
    const category = resolveCategory(String(req.params.category));
    const draft = await ServiceFormSchema.findOne({ category, status: 'draft' });
    if (!draft) {
      throw new HttpError(404, 'No draft form to publish. Save a draft first.', undefined, 'NOT_FOUND');
    }
    const normalizedPhases = normalizePhases(draft.phases as unknown as ServiceFormPhaseDef[]);
    const structErrors = validateSchemaStructure(normalizedPhases);
    if (structErrors.length > 0) {
      throw new HttpError(400, structErrors[0]!, { errors: structErrors }, 'VALIDATION_FAILED');
    }

    draft.status = 'published';
    draft.publishedAt = now();
    draft.set('phases', normalizedPhases);
    draft.updatedBy = auth.accountId as unknown as typeof draft.updatedBy;
    await draft.save();

    await recordAudit({
      actorId: auth.accountId,
      actorContext: 'admin',
      action: 'service_form.published',
      targetType: 'service_form_schema',
      targetId: `${category}@v${draft.version}`,
      requestId: getRequestId(res),
      metadata: { category, version: draft.version },
    });

    res.status(200).json(serializeSchema(draft));
  },
);

router.post(
  '/admin/service-forms/:category/seed-defaults',
  requireAuth(['admin']),
  requirePermission('settings.manage'),
  async (req, res) => {
    const auth = getAuth(res);
    const category = resolveCategory(String(req.params.category));
    const def = getDefaultServiceForm(category);
    const normalizedPhases = normalizePhases(def.phases);

    let draft = await ServiceFormSchema.findOne({ category, status: 'draft' });
    if (draft) {
      draft.title = def.title;
      draft.subtitle = def.subtitle;
      draft.complianceNote = def.complianceNote;
      draft.adminChecklist = def.adminChecklist;
      draft.set('phases', normalizedPhases);
      draft.updatedBy = auth.accountId as unknown as typeof draft.updatedBy;
      await draft.save();
    } else {
      const latest = await ServiceFormSchema.findOne({ category }).sort({ version: -1 }).lean();
      draft = await ServiceFormSchema.create({
        category,
        version: (latest?.version ?? 0) + 1,
        status: 'draft',
        title: def.title,
        subtitle: def.subtitle,
        complianceNote: def.complianceNote,
        adminChecklist: def.adminChecklist,
        phases: normalizedPhases,
        updatedBy: auth.accountId,
      });
    }

    res.status(200).json(serializeSchema(draft));
  },
);

// ---------- Admin Whole-Service Submission Review ----------

const reviewSubmissionSchema = {
  params: z.object({ submissionId: objectIdSchema }),
  body: z.object({
    decision: z.enum(['approved', 'changes_requested', 'rejected']),
    reason: z.string().max(1000).default(''),
    attachmentId: objectIdSchema.nullable().optional(),
  }),
};

router.post(
  '/admin/service-forms/submissions/:submissionId/review',
  requireAuth(['admin']),
  requirePermission('verification.review'),
  validate(reviewSubmissionSchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { params, body } = getValidated<typeof reviewSubmissionSchema>(res);
    const reason = body.reason.trim();
    if ((body.decision === 'rejected' || body.decision === 'changes_requested') && reason.length < 3) {
      throw new HttpError(400, 'A reason is required when rejecting or requesting changes', undefined, 'VALIDATION_FAILED');
    }

    if (body.attachmentId) {
      const att = await Attachment.findById(body.attachmentId).lean();
      if (!att || att.status !== 'available') {
        throw new HttpError(400, 'Review attachment not found or not uploaded', undefined, 'BAD_REQUEST');
      }
    }

    const current = now();
    const { submission, ownerAccountId, displayName } = await withTransaction(async session => {
      const sub = await ServiceFormSubmission.findById(params.submissionId).session(session);
      if (!sub) throw new HttpError(404, 'Form submission not found', undefined, 'NOT_FOUND');

      sub.status = body.decision;
      sub.reviewNotes = reason;
      sub.reviewAttachmentId = (body.attachmentId ?? null) as unknown as typeof sub.reviewAttachmentId;
      sub.reviewedBy = auth.accountId as unknown as typeof sub.reviewedBy;
      sub.reviewedAt = current;
      await sub.save({ session });

      await ServiceEnrollment.updateOne(
        { _id: sub.enrollmentId },
        {
          $set: {
            verificationStatus: body.decision,
            online: body.decision === 'approved',
          },
          $inc: { version: 1 },
        },
        { session },
      );

      if (body.decision === 'approved') {
        await ProviderOrg.updateOne(
          { _id: sub.organizationId, status: 'draft' },
          { $set: { status: 'active' } },
          { session },
        );
        await Branch.updateOne(
          { _id: sub.branchId, suspended: false },
          { $set: { online: true } },
          { session },
        );
      }

      const org = await ProviderOrg.findById(sub.organizationId).select('ownerAccountId displayName').session(session).lean();

      await recordAudit(
        {
          actorId: auth.accountId,
          actorContext: 'admin',
          action: `service_form.${body.decision}`,
          targetType: 'service_form_submission',
          targetId: sub._id.toString(),
          reason,
          requestId: getRequestId(res),
          metadata: {
            category: sub.category,
            enrollmentId: sub.enrollmentId.toString(),
            hasAttachment: Boolean(body.attachmentId),
          },
        },
        session,
      );

      return {
        submission: sub,
        ownerAccountId: org?.ownerAccountId ?? null,
        displayName: org?.displayName ?? sub.category,
      };
    });

    if (ownerAccountId) {
      const title =
        body.decision === 'approved'
          ? `${submission.category.toUpperCase()} service approved`
          : body.decision === 'changes_requested'
            ? `Changes requested for ${submission.category.toUpperCase()}`
            : `${submission.category.toUpperCase()} service rejected`;
      const msg = reason || `Your ${submission.category} submission for ${displayName} was ${body.decision}.`;
      await NotificationInbox.create({
        recipientAccountId: ownerAccountId,
        title,
        body: msg,
        type: `service_form.${body.decision}`,
        entityType: 'service_form_submission',
        entityId: submission._id.toString(),
        createdAt: current,
      });
      await sendPushToAccounts([ownerAccountId], {
        title,
        body: msg,
        data: {
          type: `service_form.${body.decision}`,
          enrollmentId: submission.enrollmentId.toString(),
          category: submission.category,
        },
      });
    }

    res.status(200).json({
      id: submission._id.toString(),
      status: submission.status,
      reviewNotes: submission.reviewNotes,
      reviewAttachmentId: submission.reviewAttachmentId ? submission.reviewAttachmentId.toString() : null,
      reviewedAt: submission.reviewedAt?.toISOString() ?? null,
    });
  },
);

// ---------- Partner Form Fetch / Draft Save / Submit APIs ----------

router.get(
  '/service-forms/:category',
  requireAuth(['partner']),
  async (req, res) => {
    const auth = getAuth(res);
    const category = resolveCategory(String(req.params.category));
    const orgId = typeof req.query.orgId === 'string' && /^[a-fA-F0-9]{24}$/.test(req.query.orgId)
      ? req.query.orgId
      : null;
    const branchId = typeof req.query.branchId === 'string' && /^[a-fA-F0-9]{24}$/.test(req.query.branchId)
      ? req.query.branchId
      : null;

    const latestPublished = await getPublishedOrDefault(category);

    if (!orgId) {
      res.status(200).json({
        category,
        schemaVersion: latestPublished.version,
        latestPublishedVersion: latestPublished.version,
        configured: latestPublished.configured,
        schema: latestPublished.snapshot,
        enrollmentId: null,
        submission: null,
        sharedKyc: {},
        values: {},
        documents: [],
        completion: validateSubmissionValues(latestPublished.snapshot.phases, {}, new Map(), 'draft').completion,
      });
      return;
    }

    const org = await ProviderOrg.findById(orgId).lean();
    if (!org) throw new HttpError(404, 'Organization not found', undefined, 'NOT_FOUND');
    // Verify caller owns/belongs to org.
    const owns = org.ownerAccountId.toString() === auth.accountId;
    if (!owns) {
      const { OrgMembership } = await import('../identity/identity.model.js');
      const member = await OrgMembership.exists({ accountId: auth.accountId, organizationId: orgId, status: 'active' });
      if (!member) throw new HttpError(403, 'Organization access denied', undefined, 'FORBIDDEN');
    }

    const enrollment = branchId
      ? await ServiceEnrollment.findOne({ organizationId: orgId, branchId, category }).lean()
      : await ServiceEnrollment.findOne({ organizationId: orgId, category }).sort({ createdAt: -1 }).lean();

    const existingSub = enrollment
      ? await ServiceFormSubmission.findOne({ enrollmentId: enrollment._id }).lean()
      : null;

    // Draft/submitted records stay locked on their own schemaVersion snapshot (per requirement #5).
    const activeSnapshot: SchemaSnapshot = existingSub?.schemaSnapshot
      ? (existingSub.schemaSnapshot as SchemaSnapshot)
      : latestPublished.snapshot;
    const activeVersion = existingSub?.schemaVersion ?? latestPublished.version;

    const docsResult = await buildDocsLookup(orgId, enrollment?._id.toString());
    const sharedKyc = (org.sharedKyc as Record<string, unknown> | undefined) ?? {};
    const savedValues = (existingSub?.values as Record<string, unknown> | undefined) ?? {};
    const mergedValues = mergeSharedKycValues(activeSnapshot.phases, sharedKyc, savedValues);
    const completion = validateSubmissionValues(activeSnapshot.phases, mergedValues, docsResult.byType, 'draft').completion;

    res.status(200).json({
      category,
      schemaVersion: activeVersion,
      latestPublishedVersion: latestPublished.version,
      configured: latestPublished.configured,
      schema: activeSnapshot,
      enrollmentId: enrollment?._id.toString() ?? null,
      enrollmentStatus: enrollment?.verificationStatus ?? null,
      submission: existingSub
        ? {
            id: existingSub._id.toString(),
            status: existingSub.status,
            schemaVersion: existingSub.schemaVersion,
            reviewNotes: existingSub.reviewNotes ?? '',
            reviewAttachmentId: existingSub.reviewAttachmentId?.toString() ?? null,
            reviewAttachmentDownloadUrl: existingSub.reviewAttachmentId
              ? `/api/v1/attachments/${existingSub.reviewAttachmentId.toString()}/download`
              : null,
            submittedAt: existingSub.submittedAt ? existingSub.submittedAt.toISOString() : null,
            reviewedAt: existingSub.reviewedAt ? existingSub.reviewedAt.toISOString() : null,
            updatedAt: existingSub.updatedAt ? existingSub.updatedAt.toISOString() : null,
          }
        : null,
      sharedKyc,
      values: mergedValues,
      documents: docsResult.items,
      completion,
    });
  },
);

const savePartnerFormSchema = {
  params: z.object({
    orgId: objectIdSchema,
    branchId: objectIdSchema,
    enrollmentId: objectIdSchema,
  }),
  body: z.object({
    values: z.record(z.string(), z.unknown()).default({}),
  }),
};

router.put(
  '/providers/orgs/:orgId/branches/:branchId/enrollments/:enrollmentId/form',
  requireAuth(['partner']),
  requireOrgScope(req => req.params.orgId as string | undefined, ['owner', 'manager']),
  validate(savePartnerFormSchema),
  async (_req, res) => {
    const { params, body } = getValidated<typeof savePartnerFormSchema>(res);
    const enrollment = await ServiceEnrollment.findOne({
      _id: params.enrollmentId,
      organizationId: params.orgId,
      branchId: params.branchId,
    }).lean();
    if (!enrollment) {
      throw new HttpError(404, 'Service enrollment not found for branch', undefined, 'NOT_FOUND');
    }
    const category = resolveCategory(enrollment.category);

    let sub = await ServiceFormSubmission.findOne({ enrollmentId: enrollment._id });
    if (!sub) {
      const latest = await getPublishedOrDefault(category);
      sub = await ServiceFormSubmission.create({
        organizationId: params.orgId,
        branchId: params.branchId,
        enrollmentId: enrollment._id,
        category,
        schemaId: latest.id,
        schemaVersion: latest.version,
        schemaSnapshot: latest.snapshot,
        values: body.values,
        status: 'draft',
      });
    } else {
      const nextValues = {
        ...((sub.values as Record<string, unknown> | undefined) ?? {}),
        ...body.values,
      };
      sub.set('values', nextValues);
      if (sub.status === 'rejected' || sub.status === 'changes_requested') {
        sub.status = 'draft';
      }
      await sub.save();
    }

    const snapshot = sub.schemaSnapshot as SchemaSnapshot;
    const values = (sub.values as Record<string, unknown> | undefined) ?? {};
    await syncSharedKycToOrg(params.orgId, snapshot.phases, values);

    const docsResult = await buildDocsLookup(params.orgId, enrollment._id.toString());
    const validation = validateSubmissionValues(snapshot.phases, values, docsResult.byType, 'draft');

    res.status(200).json({
      id: sub._id.toString(),
      status: sub.status,
      schemaVersion: sub.schemaVersion,
      values,
      fieldErrors: validation.fieldErrors,
      completion: validation.completion,
    });
  },
);

router.post(
  '/providers/orgs/:orgId/branches/:branchId/enrollments/:enrollmentId/form/submit',
  requireAuth(['partner']),
  requireOrgScope(req => req.params.orgId as string | undefined, ['owner', 'manager']),
  validate(savePartnerFormSchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { params, body } = getValidated<typeof savePartnerFormSchema>(res);
    const enrollment = await ServiceEnrollment.findOne({
      _id: params.enrollmentId,
      organizationId: params.orgId,
      branchId: params.branchId,
    }).lean();
    if (!enrollment) {
      throw new HttpError(404, 'Service enrollment not found for branch', undefined, 'NOT_FOUND');
    }
    const category = resolveCategory(enrollment.category);

    const org = await ProviderOrg.findById(params.orgId).lean();
    const sharedKyc = (org?.sharedKyc as Record<string, unknown> | undefined) ?? {};

    let sub = await ServiceFormSubmission.findOne({ enrollmentId: enrollment._id });
    let snapshot: SchemaSnapshot;
    let schemaId: string | null = null;
    let schemaVersion: number;

    if (sub) {
      snapshot = sub.schemaSnapshot as SchemaSnapshot;
      schemaId = sub.schemaId?.toString() ?? null;
      schemaVersion = sub.schemaVersion;
    } else {
      const latest = await getPublishedOrDefault(category);
      snapshot = latest.snapshot;
      schemaId = latest.id;
      schemaVersion = latest.version;
    }

    const existingValues = (sub?.values as Record<string, unknown> | undefined) ?? {};
    const mergedValues = mergeSharedKycValues(snapshot.phases, sharedKyc, {
      ...existingValues,
      ...body.values,
    });

    const docsResult = await buildDocsLookup(params.orgId, enrollment._id.toString());
    const validation = validateSubmissionValues(snapshot.phases, mergedValues, docsResult.byType, 'submit');
    if (!validation.valid) {
      throw new HttpError(
        400,
        'Please complete all required fields before submitting',
        { fieldErrors: validation.fieldErrors, completion: validation.completion },
        'VALIDATION_FAILED',
      );
    }

    const current = now();
    await syncSharedKycToOrg(params.orgId, snapshot.phases, mergedValues);

    const saved = await withTransaction(async session => {
      if (!sub) {
        const [created] = await ServiceFormSubmission.create(
          [
            {
              organizationId: params.orgId,
              branchId: params.branchId,
              enrollmentId: enrollment._id,
              category,
              schemaId,
              schemaVersion,
              schemaSnapshot: snapshot,
              values: mergedValues,
              status: 'submitted',
              submittedBy: auth.accountId,
              submittedAt: current,
            },
          ],
          { session },
        );
        sub = created!;
      } else {
        sub.set('values', mergedValues);
        sub.status = 'submitted';
        sub.reviewNotes = '';
        sub.reviewAttachmentId = null as unknown as typeof sub.reviewAttachmentId;
        sub.submittedBy = auth.accountId as unknown as typeof sub.submittedBy;
        sub.submittedAt = current;
        await sub.save({ session });
      }

      await ServiceEnrollment.updateOne(
        {
          _id: enrollment._id,
          verificationStatus: { $in: ['draft', 'changes_requested', 'rejected', 'expired'] },
        },
        {
          $set: {
            verificationStatus: 'submitted',
            ruleVersion: `v${schemaVersion}`,
          },
          $inc: { version: 1 },
        },
        { session },
      );

      await recordAudit(
        {
          actorId: auth.accountId,
          actorContext: 'partner',
          action: 'service_form.submitted',
          targetType: 'service_form_submission',
          targetId: sub._id.toString(),
          requestId: getRequestId(res),
          metadata: { category, branchId: params.branchId, schemaVersion },
        },
        session,
      );

      return sub;
    });

    res.status(200).json({
      id: saved._id.toString(),
      status: saved.status,
      schemaVersion: saved.schemaVersion,
      submittedAt: saved.submittedAt?.toISOString() ?? null,
      completion: validation.completion,
    });
  },
);

export default router;
