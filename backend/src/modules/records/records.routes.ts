import { Router } from 'express';
import { z } from 'zod';
import { HttpError } from '../../middleware/errorHandler.js';
import { getValidated, validate } from '../../middleware/validate.js';
import { now } from '../../shared/clock.js';
import { decryptField, encryptField } from '../../shared/encryption.js';
import { isoDateTimeSchema, objectIdSchema } from '../../shared/contracts.js';
import { getAuth, requireAuth } from '../identity/auth.middleware.js';
import { OrgMembership } from '../identity/identity.model.js';
import { assertPatientAccess } from '../patients/patients.access.js';
import { ServiceFormSubmission } from '../providers/serviceForms.model.js';
import {
  Attachment,
  HealthRecord,
  RecordAccessEvent,
  RecordGrant,
} from './records.model.js';
import { readLocalUpload, saveLocalUpload } from './storage.js';

const router = Router();

const MAX_UPLOAD_BYTES = 15 * 1024 * 1024; // 15 MB metadata guard
const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
]);

const uploadIntentSchema = {
  body: z.object({
    patientId: objectIdSchema.optional(),
    purpose: z.enum(['prescription', 'lab_report', 'scan', 'kyc', 'evidence', 'other']),
    fileName: z.string().min(1).max(160),
    mimeType: z.string().min(3).max(80),
    sizeBytes: z.number().int().min(1).max(MAX_UPLOAD_BYTES),
  }),
};

router.post('/attachments/intents', requireAuth(), validate(uploadIntentSchema), async (_req, res) => {
  const auth = getAuth(res);
  const { body } = getValidated<typeof uploadIntentSchema>(res);

  if (!ALLOWED_MIME_TYPES.has(body.mimeType)) {
    throw new HttpError(400, 'Unsupported file type', undefined, 'VALIDATION_FAILED');
  }
  if (body.patientId) {
    if (auth.context === 'patient') {
      await assertPatientAccess(auth.accountId, body.patientId, 'records');
    } else if (auth.context === 'partner') {
      const grant = await RecordGrant.findOne({
        patientId: body.patientId,
        recipientAccountId: auth.accountId,
        status: 'active',
        expiresAt: { $gt: now() },
      }).lean();
      if (!grant) {
        throw new HttpError(403, 'Active patient grant is required for patient attachment', undefined, 'FORBIDDEN');
      }
    } else {
      throw new HttpError(403, 'Actor context cannot attach files to a patient record', undefined, 'FORBIDDEN');
    }
  }

  // Real object-storage signing/scanning is deferred to I2; metadata stays upload_pending/unavailable.
  const attachment = await Attachment.create({
    ownerAccountId: auth.accountId,
    patientId: body.patientId ?? null,
    purpose: body.purpose,
    fileName: body.fileName,
    mimeType: body.mimeType,
    sizeBytes: body.sizeBytes,
    status: 'upload_pending',
    scanStatus: 'unavailable',
  });

  res.status(201).json({
    id: attachment._id.toString(),
    status: attachment.status,
    scanStatus: attachment.scanStatus,
    storageConfigured: true,
    uploadUrl: `/api/v1/attachments/${attachment._id.toString()}/upload`,
  });
});

const uploadContentSchema = {
  params: z.object({ attachmentId: objectIdSchema }),
  body: z.object({
    base64Data: z.string().min(4),
  }),
};

router.post(
  '/attachments/:attachmentId/upload',
  requireAuth(),
  validate(uploadContentSchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { params, body } = getValidated<typeof uploadContentSchema>(res);
    const attachment = await Attachment.findById(params.attachmentId);
    if (!attachment || attachment.ownerAccountId.toString() !== auth.accountId) {
      throw new HttpError(404, 'Attachment not found', undefined, 'NOT_FOUND');
    }
    if (attachment.status !== 'upload_pending') {
      throw new HttpError(409, 'Attachment was already uploaded', undefined, 'CONFLICT');
    }
    const clean = body.base64Data.includes(',') ? body.base64Data.split(',')[1]! : body.base64Data;
    const buffer = Buffer.from(clean, 'base64');
    let saved;
    try {
      saved = await saveLocalUpload({ mimeType: attachment.mimeType, buffer });
    } catch (err) {
      throw new HttpError(400, err instanceof Error ? err.message : 'Invalid upload', undefined, 'VALIDATION_FAILED');
    }
    attachment.storageKey = saved.storageKey;
    attachment.sizeBytes = saved.sizeBytes;
    attachment.status = 'available';
    attachment.uploadedAt = now();
    await attachment.save();

    res.status(200).json({
      id: attachment._id.toString(),
      status: attachment.status,
      sizeBytes: saved.sizeBytes,
      sha256: saved.sha256,
      downloadUrl: `/api/v1/attachments/${attachment._id.toString()}/download`,
    });
  },
);

router.get('/attachments/:attachmentId/download', requireAuth(), async (req, res) => {
  const auth = getAuth(res);
  const attachmentId = objectIdSchema.parse(req.params.attachmentId);
  const attachment = await Attachment.findById(attachmentId).lean();
  if (!attachment || !attachment.storageKey || attachment.status !== 'available') {
    throw new HttpError(404, 'Uploaded attachment not found', undefined, 'NOT_FOUND');
  }

  const isOwner = attachment.ownerAccountId.toString() === auth.accountId;
  if (!isOwner) {
    if (auth.context === 'admin' && (auth.permissions.includes('verification.read') || auth.permissions.includes('patients.read'))) {
      // allowed for admin review
    } else if (auth.context === 'patient' && attachment.patientId) {
      await assertPatientAccess(auth.accountId, attachment.patientId.toString(), 'records');
    } else if (auth.context === 'partner' && attachment.patientId) {
      const grant = await RecordGrant.exists({
        patientId: attachment.patientId,
        recipientAccountId: auth.accountId,
        status: 'active',
        expiresAt: { $gt: now() },
      });
      if (!grant) {
        throw new HttpError(403, 'Active patient grant is required', undefined, 'FORBIDDEN');
      }
    } else if (auth.context === 'partner') {
      // Allow partners to download optional rejection attachments on their own service form submissions.
      const sub = await ServiceFormSubmission.findOne({ reviewAttachmentId: attachmentId })
        .select('organizationId')
        .lean();
      const member = sub
        ? await OrgMembership.exists({ accountId: auth.accountId, organizationId: sub.organizationId, status: 'active' })
        : null;
      if (!member) {
        throw new HttpError(403, 'Attachment access denied', undefined, 'FORBIDDEN');
      }
    } else {
      throw new HttpError(403, 'Attachment access denied', undefined, 'FORBIDDEN');
    }
  }

  const data = await readLocalUpload(attachment.storageKey);
  const safeName = attachment.fileName.replace(/[^\w.-]/g, '_');
  res.setHeader('Content-Type', attachment.mimeType);
  res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.status(200).send(data);
});

const createRecordSchema = {
  body: z.object({
    patientId: objectIdSchema,
    recordType: z.enum(['prescription', 'lab_report', 'scan', 'vaccination', 'document']),
    title: z.string().min(2).max(160),
    attachmentId: objectIdSchema.optional(),
    clinicalNote: z.string().max(4000).optional(),
    originBookingId: objectIdSchema.optional(),
  }),
};

router.post(
  '/records',
  requireAuth(['patient', 'partner']),
  validate(createRecordSchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { body } = getValidated<typeof createRecordSchema>(res);

    if (auth.context === 'patient') {
      await assertPatientAccess(auth.accountId, body.patientId, 'records');
    } else {
      // Provider recording requires an active grant for this patient.
      const grant = await RecordGrant.findOne({
        patientId: body.patientId,
        recipientAccountId: auth.accountId,
        status: 'active',
        expiresAt: { $gt: now() },
      }).lean();
      if (!grant) {
        throw new HttpError(403, 'Active patient grant is required to add records', undefined, 'FORBIDDEN');
      }
    }

    if (body.attachmentId) {
      const attachment = await Attachment.findById(body.attachmentId).lean();
      if (!attachment || attachment.ownerAccountId.toString() !== auth.accountId) {
        throw new HttpError(403, 'Attachment is unavailable or not owned by caller', undefined, 'FORBIDDEN');
      }
      if (attachment.status === 'rejected' || attachment.status === 'deleted') {
        throw new HttpError(400, 'Attachment cannot be linked to a record', undefined, 'BAD_REQUEST');
      }
    }

    const record = await HealthRecord.create({
      patientId: body.patientId,
      ownerAccountId: auth.accountId,
      recordType: body.recordType,
      title: body.title,
      authorAccountId: auth.accountId,
      authorContext: auth.context,
      originBookingId: body.originBookingId ?? null,
      attachmentId: body.attachmentId ?? null,
      version: 1,
      reviewStatus: auth.context === 'patient' ? 'published' : 'draft',
      provenance: auth.context === 'patient' ? 'patient_reported' : 'provider_recorded',
      clinicalNote: body.clinicalNote ? encryptField(body.clinicalNote) : '',
      publishedAt: auth.context === 'patient' ? now() : null,
    });

    res.status(201).json({
      id: record._id.toString(),
      version: record.version,
      reviewStatus: record.reviewStatus,
      provenance: record.provenance,
    });
  },
);

const grantSchema = {
  body: z.object({
    patientId: objectIdSchema,
    recipientAccountId: objectIdSchema,
    recordIds: z.array(objectIdSchema).default([]),
    scopeMode: z.enum(['selected', 'all_records']).default('selected'),
    purpose: z.string().min(2).max(120),
    originBookingId: objectIdSchema.optional(),
    expiresAt: isoDateTimeSchema,
  }),
};

router.post(
  '/record-grants',
  requireAuth(['patient']),
  validate(grantSchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { body } = getValidated<typeof grantSchema>(res);
    await assertPatientAccess(auth.accountId, body.patientId, 'records');

    const expiresAt = new Date(body.expiresAt);
    if (expiresAt <= now()) {
      throw new HttpError(400, 'Grant expiration must be in the future', undefined, 'VALIDATION_FAILED');
    }

    const grant = await RecordGrant.create({
      patientId: body.patientId,
      ownerAccountId: auth.accountId,
      recipientAccountId: body.recipientAccountId,
      recordIds: body.recordIds,
      scopeMode: body.scopeMode,
      purpose: body.purpose,
      originBookingId: body.originBookingId ?? null,
      status: 'active',
      expiresAt,
      grantedAt: now(),
    });

    res.status(201).json({
      id: grant._id.toString(),
      status: grant.status,
      expiresAt: grant.expiresAt.toISOString(),
    });
  },
);

const revokeGrantSchema = {
  params: z.object({ grantId: objectIdSchema }),
};

router.post(
  '/record-grants/:grantId/revoke',
  requireAuth(['patient']),
  validate(revokeGrantSchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { params } = getValidated<typeof revokeGrantSchema>(res);
    const grant = await RecordGrant.findOneAndUpdate(
      { _id: params.grantId, ownerAccountId: auth.accountId, status: 'active' },
      { $set: { status: 'revoked', revokedAt: now() } },
      { new: true },
    );
    if (!grant) {
      throw new HttpError(404, 'Active record grant not found', undefined, 'NOT_FOUND');
    }
    res.status(200).json({ id: grant._id.toString(), status: grant.status });
  },
);

const readRecordSchema = {
  params: z.object({ recordId: objectIdSchema }),
};

router.get(
  '/records/:recordId',
  requireAuth(['patient', 'partner']),
  validate(readRecordSchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { params } = getValidated<typeof readRecordSchema>(res);
    const record = await HealthRecord.findById(params.recordId).lean();
    if (!record) {
      throw new HttpError(404, 'Record not found', undefined, 'NOT_FOUND');
    }

    let grantedById: string | null = null;
    if (auth.context === 'patient') {
      await assertPatientAccess(auth.accountId, record.patientId.toString(), 'records');
    } else if (record.authorAccountId.toString() !== auth.accountId) {
      // Check live expiry against current clock; never rely on background TTL cleanup.
      const grant = await RecordGrant.findOne({
        patientId: record.patientId,
        recipientAccountId: auth.accountId,
        status: 'active',
        expiresAt: { $gt: now() },
        $or: [{ scopeMode: 'all_records' }, { recordIds: record._id }],
      }).lean();
      if (!grant) {
        throw new HttpError(403, 'Record access denied or grant expired', undefined, 'FORBIDDEN');
      }
      grantedById = grant._id.toString();
    }

    await RecordAccessEvent.create({
      recordId: record._id,
      patientId: record.patientId,
      actorAccountId: auth.accountId,
      actorContext: auth.context,
      grantId: grantedById,
      accessedAt: now(),
    });

    res.status(200).json({
      id: record._id.toString(),
      patientId: record.patientId.toString(),
      recordType: record.recordType,
      title: record.title,
      version: record.version,
      reviewStatus: record.reviewStatus,
      provenance: record.provenance,
      clinicalNote: decryptField(record.clinicalNote ?? ''),
      attachmentId: record.attachmentId ? record.attachmentId.toString() : null,
      publishedAt: record.publishedAt ? record.publishedAt.toISOString() : null,
    });
  },
);

router.get('/records', requireAuth(['patient', 'partner']), async (req, res) => {
  const auth = getAuth(res);
  const patientId = objectIdSchema.parse(req.query.patientId);
  const filter: Record<string, unknown> = { patientId, reviewStatus: { $ne: 'superseded' } };
  if (auth.context === 'patient') {
    await assertPatientAccess(auth.accountId, patientId, 'records');
  } else {
    const grants = await RecordGrant.find({
      patientId,
      recipientAccountId: auth.accountId,
      status: 'active',
      expiresAt: { $gt: now() },
    }).lean();
    if (grants.length === 0) {
      throw new HttpError(403, 'No active record grant for this patient', undefined, 'FORBIDDEN');
    }
    if (!grants.some(g => g.scopeMode === 'all_records')) {
      const allowedIds = grants.flatMap(g => g.recordIds);
      if (allowedIds.length === 0) {
        res.status(200).json({ items: [] });
        return;
      }
      filter._id = { $in: allowedIds };
    }
  }
  const rows = await HealthRecord.find(filter)
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();
  res.status(200).json({
    items: rows.map(r => ({
      id: r._id.toString(),
      recordType: r.recordType,
      title: r.title,
      version: r.version,
      reviewStatus: r.reviewStatus,
      provenance: r.provenance,
      publishedAt: r.publishedAt ? r.publishedAt.toISOString() : null,
    })),
  });
});

router.post('/records/:recordId/publish', requireAuth(['partner']), async (req, res) => {
  const auth = getAuth(res);
  const recordId = objectIdSchema.parse(req.params.recordId);
  const updated = await HealthRecord.findOneAndUpdate(
    { _id: recordId, authorAccountId: auth.accountId, reviewStatus: { $in: ['draft', 'reviewed'] } },
    { $set: { reviewStatus: 'published', publishedAt: now() } },
    { new: true },
  );
  if (!updated) {
    throw new HttpError(404, 'Draft record authored by caller not found', undefined, 'NOT_FOUND');
  }
  res.status(200).json({
    id: updated._id.toString(),
    reviewStatus: updated.reviewStatus,
    publishedAt: updated.publishedAt?.toISOString() ?? null,
  });
});

router.get('/record-grants', requireAuth(['patient']), async (_req, res) => {
  const auth = getAuth(res);
  const rows = await RecordGrant.find({ ownerAccountId: auth.accountId })
    .sort({ grantedAt: -1 })
    .limit(100)
    .lean();
  res.status(200).json({
    items: rows.map(g => ({
      id: g._id.toString(),
      patientId: g.patientId.toString(),
      recipientAccountId: g.recipientAccountId.toString(),
      scopeMode: g.scopeMode,
      purpose: g.purpose,
      status: g.status,
      expiresAt: g.expiresAt.toISOString(),
    })),
  });
});

router.get('/records/:recordId/access-history', requireAuth(['patient']), async (req, res) => {
  const auth = getAuth(res);
  const recordId = objectIdSchema.parse(req.params.recordId);
  const record = await HealthRecord.findById(recordId).lean();
  if (!record) throw new HttpError(404, 'Record not found', undefined, 'NOT_FOUND');
  await assertPatientAccess(auth.accountId, record.patientId.toString(), 'records');
  const events = await RecordAccessEvent.find({ recordId })
    .sort({ accessedAt: -1 })
    .limit(100)
    .lean();
  res.status(200).json({
    items: events.map(e => ({
      actorAccountId: e.actorAccountId.toString(),
      actorContext: e.actorContext,
      grantId: e.grantId ? e.grantId.toString() : null,
      accessedAt: e.accessedAt.toISOString(),
    })),
  });
});

const correctRecordSchema = {
  params: z.object({ recordId: objectIdSchema }),
  body: z.object({
    title: z.string().min(2).max(160).optional(),
    clinicalNote: z.string().max(4000).optional(),
    attachmentId: objectIdSchema.optional(),
  }),
};

router.post(
  '/records/:recordId/correct',
  requireAuth(['partner']),
  validate(correctRecordSchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { params, body } = getValidated<typeof correctRecordSchema>(res);
    const prior = await HealthRecord.findById(params.recordId);
    if (!prior || prior.authorAccountId.toString() !== auth.accountId) {
      throw new HttpError(403, 'Only the record author can issue a correction', undefined, 'FORBIDDEN');
    }
    const next = await HealthRecord.create({
      patientId: prior.patientId,
      ownerAccountId: auth.accountId,
      recordType: prior.recordType,
      title: body.title ?? prior.title,
      authorAccountId: auth.accountId,
      authorContext: auth.context,
      originBookingId: prior.originBookingId,
      attachmentId: body.attachmentId ?? prior.attachmentId,
      version: prior.version + 1,
      supersedesRecordId: prior._id,
      reviewStatus: 'published',
      provenance: 'provider_recorded',
      clinicalNote: body.clinicalNote !== undefined ? encryptField(body.clinicalNote) : prior.clinicalNote,
      publishedAt: now(),
    });
    prior.reviewStatus = 'superseded';
    await prior.save();
    res.status(201).json({
      id: next._id.toString(),
      version: next.version,
      supersedesRecordId: prior._id.toString(),
    });
  },
);

export async function closeVisitGrants(originBookingId: string): Promise<number> {
  const result = await RecordGrant.updateMany(
    { originBookingId, status: 'active' },
    { $set: { status: 'revoked', revokedAt: now() } },
  );
  return result.modifiedCount;
}

export default router;
