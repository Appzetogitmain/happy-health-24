import { Router } from 'express';
import { z } from 'zod';
import { HttpError } from '../../middleware/errorHandler.js';
import { getRequestId } from '../../middleware/requestContext.js';
import { getValidated, validate } from '../../middleware/validate.js';
import { recordAudit } from '../../shared/audit.js';
import { now } from '../../shared/clock.js';
import { dateOnlySchema, objectIdSchema } from '../../shared/contracts.js';
import { Account } from '../identity/identity.model.js';
import { getAuth, requireAuth } from '../identity/auth.middleware.js';
import { assertPatientAccess } from './patients.access.js';
import {
  ConsentReceipt,
  FamilyLink,
  PatientAddress,
  PatientProfile,
  PrivacyRequest,
} from './patients.model.js';

const router = Router();

const createPatientSchema = {
  body: z.object({
    kind: z.enum(['self', 'family', 'other']),
    fullName: z.string().min(2).max(120),
    dob: dateOnlySchema.optional(),
    gender: z.enum(['female', 'male', 'other', 'prefer_not_to_say']).optional(),
    contactPhone: z.string().min(10).max(20).optional(),
    bloodGroup: z.string().max(8).optional(),
    emergencyContact: z
      .object({
        name: z.string().max(120),
        phone: z.string().max(20),
        relation: z.string().max(40),
      })
      .optional(),
    isMinor: z.boolean().default(false),
    guardianConfirmed: z.boolean().default(false),
  }),
};

router.post('/patients', requireAuth(['patient']), validate(createPatientSchema), async (_req, res) => {
  const auth = getAuth(res);
  const { body } = getValidated<typeof createPatientSchema>(res);

  if (body.kind === 'family' && body.isMinor && !body.guardianConfirmed) {
    throw new HttpError(
      400,
      'Guardian authority must be explicitly confirmed for a minor patient',
      undefined,
      'VALIDATION_FAILED',
    );
  }

  const current = now();
  const patient = await PatientProfile.create({
    accountId: body.kind === 'self' ? auth.accountId : undefined,
    createdByAccountId: auth.accountId,
    kind: body.kind,
    fullName: body.fullName,
    dob: body.dob ?? null,
    gender: body.gender ?? 'prefer_not_to_say',
    contactPhone: body.contactPhone ?? null,
    bloodGroup: body.bloodGroup ?? null,
    emergencyContact: body.emergencyContact,
    isMinor: body.isMinor,
    guardianConfirmedAt: body.isMinor && body.guardianConfirmed ? current : null,
  });

  // Minor created by guardian establishes an active guardian link; "Other" NEVER enrolls into family.
  if (body.kind === 'family' && body.isMinor && body.guardianConfirmed) {
    await FamilyLink.create({
      patientId: patient._id,
      ownerAccountId: auth.accountId,
      delegateAccountId: auth.accountId,
      relationship: 'guardian',
      status: 'active',
      scopes: { booking: true, records: true, payments: true, sos: true },
      isMinorGuardian: true,
      guardianConfirmedAt: current,
      invitedByAccountId: auth.accountId,
      respondedAt: current,
    });
  }

  res.status(201).json({
    patient: {
      id: patient._id.toString(),
      kind: patient.kind,
      fullName: patient.fullName,
      dob: patient.dob,
      gender: patient.gender,
      isMinor: patient.isMinor,
      version: patient.version,
    },
  });
});

router.get('/patients', requireAuth(['patient']), async (_req, res) => {
  const auth = getAuth(res);
  const activeLinks = await FamilyLink.find({
    delegateAccountId: auth.accountId,
    status: 'active',
  }).lean();
  const linkedIds = activeLinks.map(l => l.patientId);

  const patients = await PatientProfile.find({
    $or: [
      { kind: 'self', accountId: auth.accountId },
      { kind: 'other', createdByAccountId: auth.accountId },
      { _id: { $in: linkedIds } },
    ],
  })
    .limit(100)
    .lean();

  res.status(200).json({
    items: patients.map(p => ({
      id: p._id.toString(),
      kind: p.kind,
      fullName: p.fullName,
      dob: p.dob,
      gender: p.gender,
      isMinor: p.isMinor,
      version: p.version,
    })),
  });
});

const addressSchema = {
  params: z.object({ patientId: objectIdSchema }),
  body: z.object({
    label: z.string().min(1).max(60),
    line1: z.string().min(3).max(200),
    line2: z.string().max(200).optional(),
    city: z.string().min(2).max(80),
    state: z.string().min(2).max(80),
    postalCode: z.string().min(4).max(16),
    country: z.string().length(2).default('IN'),
    isDefault: z.boolean().default(false),
    coordinates: z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]).optional(),
  }),
};

router.post(
  '/patients/:patientId/addresses',
  requireAuth(['patient']),
  validate(addressSchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { params, body } = getValidated<typeof addressSchema>(res);
    const patient = await assertPatientAccess(auth.accountId, params.patientId, 'booking');

    if (body.isDefault) {
      await PatientAddress.updateMany({ patientId: patient._id }, { $set: { isDefault: false } });
    }

    const address = await PatientAddress.create({
      patientId: patient._id,
      ownerAccountId: auth.accountId,
      label: body.label,
      line1: body.line1,
      line2: body.line2 ?? '',
      city: body.city,
      state: body.state,
      postalCode: body.postalCode,
      country: body.country.toUpperCase(),
      isDefault: body.isDefault,
      ...(body.coordinates ? { location: { type: 'Point', coordinates: body.coordinates } } : {}),
    });

    res.status(201).json({ id: address._id.toString(), label: address.label, isDefault: address.isDefault });
  },
);

const inviteFamilySchema = {
  params: z.object({ patientId: objectIdSchema }),
  body: z.object({
    delegateAccountId: objectIdSchema,
    relationship: z.string().min(2).max(60),
    scopes: z.object({
      booking: z.boolean(),
      records: z.boolean(),
      payments: z.boolean(),
      sos: z.boolean(),
    }),
  }),
};

router.post(
  '/patients/:patientId/family-invitations',
  requireAuth(['patient']),
  validate(inviteFamilySchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { params, body } = getValidated<typeof inviteFamilySchema>(res);
    const patient = await PatientProfile.findById(params.patientId).lean();
    if (!patient) {
      throw new HttpError(404, 'Patient not found', undefined, 'NOT_FOUND');
    }
    if (patient.kind === 'other') {
      throw new HttpError(400, 'Other patients cannot be enrolled in family links', undefined, 'BAD_REQUEST');
    }
    const isOwner =
      (patient.kind === 'self' && patient.accountId?.toString() === auth.accountId) ||
      (patient.kind === 'family' && patient.createdByAccountId.toString() === auth.accountId);
    if (!isOwner) {
      throw new HttpError(403, 'Only the patient owner can invite delegates', undefined, 'FORBIDDEN');
    }
    const delegate = await Account.findOne({
      _id: body.delegateAccountId,
      context: 'patient',
      status: 'active',
    }).lean();
    if (!delegate) {
      throw new HttpError(404, 'Active patient delegate account not found', undefined, 'NOT_FOUND');
    }

    const link = await FamilyLink.create({
      patientId: patient._id,
      ownerAccountId: auth.accountId,
      delegateAccountId: body.delegateAccountId,
      relationship: body.relationship,
      status: 'pending',
      scopes: body.scopes,
      isMinorGuardian: false,
      invitedByAccountId: auth.accountId,
    });

    res.status(201).json({
      id: link._id.toString(),
      status: link.status,
      scopes: link.scopes,
    });
  },
);

const respondInviteSchema = {
  params: z.object({ linkId: objectIdSchema }),
  body: z.object({ decision: z.enum(['accept', 'decline']) }),
};

router.post(
  '/family-invitations/:linkId/respond',
  requireAuth(['patient']),
  validate(respondInviteSchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { params, body } = getValidated<typeof respondInviteSchema>(res);
    const link = await FamilyLink.findOneAndUpdate(
      { _id: params.linkId, delegateAccountId: auth.accountId, status: 'pending' },
      {
        $set: {
          status: body.decision === 'accept' ? 'active' : 'declined',
          respondedAt: now(),
        },
        $inc: { version: 1 },
      },
      { new: true },
    );
    if (!link) {
      throw new HttpError(404, 'Pending invitation not found', undefined, 'NOT_FOUND');
    }
    res.status(200).json({ id: link._id.toString(), status: link.status, scopes: link.scopes });
  },
);

const revokeLinkSchema = {
  params: z.object({ linkId: objectIdSchema }),
};

router.post(
  '/family-links/:linkId/revoke',
  requireAuth(['patient']),
  validate(revokeLinkSchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { params } = getValidated<typeof revokeLinkSchema>(res);
    const link = await FamilyLink.findOneAndUpdate(
      {
        _id: params.linkId,
        status: { $in: ['pending', 'active'] },
        $or: [{ ownerAccountId: auth.accountId }, { delegateAccountId: auth.accountId }],
      },
      { $set: { status: 'revoked', revokedAt: now() }, $inc: { version: 1 } },
      { new: true },
    );
    if (!link) {
      throw new HttpError(404, 'Active family link not found', undefined, 'NOT_FOUND');
    }
    await recordAudit({
      actorId: auth.accountId,
      actorContext: auth.context,
      action: 'family_link.revoked',
      targetType: 'family_link',
      targetId: link._id.toString(),
      requestId: getRequestId(res),
    });
    res.status(200).json({ id: link._id.toString(), status: link.status });
  },
);

const consentSchema = {
  body: z.object({
    patientId: objectIdSchema.optional(),
    purpose: z.string().min(2).max(80),
    documentVersion: z.string().min(1).max(40),
    status: z.enum(['granted', 'withdrawn']),
  }),
};

router.post('/consents', requireAuth(['patient']), validate(consentSchema), async (_req, res) => {
  const auth = getAuth(res);
  const { body } = getValidated<typeof consentSchema>(res);
  if (body.patientId) {
    await assertPatientAccess(auth.accountId, body.patientId, 'records');
  }

  // Append-only receipt: withdrawal never deletes prior grant history.
  const receipt = await ConsentReceipt.create({
    subjectAccountId: auth.accountId,
    patientId: body.patientId ?? null,
    actorAccountId: auth.accountId,
    purpose: body.purpose,
    documentVersion: body.documentVersion,
    status: body.status,
    recordedAt: now(),
    requestId: getRequestId(res),
  });

  res.status(201).json({
    id: receipt._id.toString(),
    purpose: receipt.purpose,
    documentVersion: receipt.documentVersion,
    status: receipt.status,
    recordedAt: receipt.recordedAt.toISOString(),
  });
});

router.get('/consents', requireAuth(['patient']), async (_req, res) => {
  const auth = getAuth(res);
  const receipts = await ConsentReceipt.find({ subjectAccountId: auth.accountId })
    .sort({ recordedAt: -1 })
    .limit(100)
    .lean();
  res.status(200).json({
    items: receipts.map(r => ({
      id: r._id.toString(),
      patientId: r.patientId ? r.patientId.toString() : null,
      purpose: r.purpose,
      documentVersion: r.documentVersion,
      status: r.status,
      recordedAt: r.recordedAt.toISOString(),
    })),
  });
});

const privacyRequestSchema = {
  body: z.object({
    type: z.enum(['export', 'deletion']),
    reason: z.string().max(400).optional(),
  }),
};

router.post(
  '/privacy-requests',
  requireAuth(['patient']),
  validate(privacyRequestSchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { body } = getValidated<typeof privacyRequestSchema>(res);
    const reqDoc = await PrivacyRequest.create({
      accountId: auth.accountId,
      type: body.type,
      status: 'requested',
      reason: body.reason ?? '',
      requestedAt: now(),
    });
    res.status(201).json({
      id: reqDoc._id.toString(),
      type: reqDoc.type,
      status: reqDoc.status,
      requestedAt: reqDoc.requestedAt.toISOString(),
    });
  },
);

export default router;
