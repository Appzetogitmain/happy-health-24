import { Router } from 'express';
import { z } from 'zod';
import { HttpError } from '../../middleware/errorHandler.js';
import { getValidated, validate } from '../../middleware/validate.js';
import { now } from '../../shared/clock.js';
import { isoDateTimeSchema, objectIdSchema } from '../../shared/contracts.js';
import { getAuth, requireAuth } from '../identity/auth.middleware.js';
import { assertPatientAccess } from '../patients/patients.access.js';
import {
  Attachment,
  HealthRecord,
  RecordAccessEvent,
  RecordGrant,
} from './records.model.js';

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
    storageConfigured: false,
  });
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
      clinicalNote: body.clinicalNote ?? '',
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
      clinicalNote: record.clinicalNote,
      attachmentId: record.attachmentId ? record.attachmentId.toString() : null,
      publishedAt: record.publishedAt ? record.publishedAt.toISOString() : null,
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
