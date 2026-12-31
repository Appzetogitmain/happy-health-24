import { Router } from 'express';
import { z } from 'zod';
import { HttpError } from '../../middleware/errorHandler.js';
import { getRequestId } from '../../middleware/requestContext.js';
import { getValidated, validate } from '../../middleware/validate.js';
import { recordAudit } from '../../shared/audit.js';
import {
  buildCursorPage,
  objectIdSchema,
  paginationQuerySchema,
} from '../../shared/contracts.js';
import {
  clearSessionCookie,
  getAuth,
  rateLimit,
  requireAuth,
  requireOrgScope,
  requirePermission,
  setSessionCookie,
} from './auth.middleware.js';
import { Booking } from '../bookings/bookings.model.js';
import { Job } from '../jobs/jobs.model.js';
import { PatientAddress, PatientProfile } from '../patients/patients.model.js';
import { ProviderOrg, Vehicle } from '../providers/providers.model.js';
import { DocumentSubmission } from '../providers/verification.model.js';
import { AmbulanceTrip, SosIncident } from '../services/services.model.js';
import { fetchAdminRiderDetail, fetchAdminUserDetail } from './accountDetail.js';
import { Account, DeviceToken, OrgMembership, Session } from './identity.model.js';
import {
  authenticateWithCredentials,
  changeOwnPassword,
  createStaffAccount,
  deactivateAccount,
  provisionPartnerRider,
  requestOtpChallenge,
  requestPasswordReset,
  resetPasswordWithOtp,
  revokeAllSessionsForAccount,
  revokeSession,
  rotateSession,
  toPublicAccount,
  updatePartnerRider,
  verifyOtpChallengeAndCreateSession,
} from './identity.service.js';
import {
  ADMIN_STAFF_ROLES,
  DEFAULT_ROLE_PERMISSIONS,
  PERMISSIONS,
} from './permissions.js';

const router = Router();

const authRateLimit = rateLimit({ windowMs: 60_000, max: 20 });

const requestChallengeSchema = {
  body: z.object({
    context: z.enum(['patient', 'partner']),
    phone: z.string().min(10).max(20),
    intent: z.enum(['signin', 'register']).optional(),
  }),
};

const verifyOtpSchema = {
  body: z.object({
    challengeId: objectIdSchema,
    code: z.string().regex(/^\d{6}$/, 'Verification code must be 6 digits'),
    clientType: z.enum(['web', 'mobile']).default('mobile'),
    deviceLabel: z.string().max(120).optional(),
  }),
};

const credentialsLoginSchema = {
  body: z.object({
    context: z.enum(['rider', 'admin']),
    loginId: z.string().min(3).max(160),
    password: z.string().min(1).max(200),
    clientType: z.enum(['web', 'mobile']).default('web'),
    deviceLabel: z.string().max(120).optional(),
  }),
};

const riderLegacyLoginSchema = {
  body: z.object({
    loginId: z.string().min(3).max(160),
    password: z.string().min(1).max(200),
    deviceLabel: z.string().max(120).optional(),
  }),
};

router.post('/auth/challenges', authRateLimit, validate(requestChallengeSchema), async (_req, res) => {
  const { body } = getValidated<typeof requestChallengeSchema>(res);
  const result = await requestOtpChallenge(body);
  res.status(202).json(result);
});

router.post('/auth/sessions/otp', authRateLimit, validate(verifyOtpSchema), async (_req, res) => {
  const { body } = getValidated<typeof verifyOtpSchema>(res);
  const { account, session } = await verifyOtpChallengeAndCreateSession(body);

  if (body.clientType === 'web') {
    setSessionCookie(res, session.token, session.expiresAt);
  }

  res.status(201).json({
    account,
    session: {
      id: session.sessionId,
      expiresAt: session.expiresAt.toISOString(),
      ...(body.clientType === 'mobile' ? { token: session.token } : {}),
    },
  });
});

router.post(
  '/auth/sessions/credentials',
  authRateLimit,
  validate(credentialsLoginSchema),
  async (_req, res) => {
    const { body } = getValidated<typeof credentialsLoginSchema>(res);
    const { account, session } = await authenticateWithCredentials(body);

    if (body.clientType === 'web') {
      setSessionCookie(res, session.token, session.expiresAt);
    }

    res.status(201).json({
      account,
      session: {
        id: session.sessionId,
        expiresAt: session.expiresAt.toISOString(),
        ...(body.clientType === 'mobile' ? { token: session.token } : {}),
      },
    });
  },
);

// Matches existing apps/rider caller; strictly server-backed with no fabricated jobs or verification records.
router.post(
  '/rider/auth/login',
  authRateLimit,
  validate(riderLegacyLoginSchema),
  async (_req, res) => {
    const { body } = getValidated<typeof riderLegacyLoginSchema>(res);
    const { account, session } = await authenticateWithCredentials({
      context: 'rider',
      loginId: body.loginId,
      password: body.password,
      clientType: 'mobile',
      deviceLabel: body.deviceLabel,
    });

    const memberships = await OrgMembership.find({
      accountId: account.id,
      status: 'active',
    }).lean();

    res.status(200).json({
      account,
      memberships: memberships.map(m => ({
        id: m._id.toString(),
        organizationId: m.organizationId.toString(),
        branchIds: m.branchIds.map(id => id.toString()),
        role: m.role,
      })),
      session: {
        id: session.sessionId,
        token: session.token,
        expiresAt: session.expiresAt.toISOString(),
      },
    });
  },
);

router.post('/auth/sessions/refresh', requireAuth(), async (_req, res) => {
  const auth = getAuth(res);
  const rotated = await rotateSession(auth.sessionId, auth.accountId);

  if (auth.transport === 'cookie') {
    setSessionCookie(res, rotated.token, rotated.expiresAt);
  }

  res.status(200).json({
    session: {
      id: rotated.sessionId,
      expiresAt: rotated.expiresAt.toISOString(),
      ...(auth.transport === 'bearer' ? { token: rotated.token } : {}),
    },
  });
});

const fcmTokenSchema = {
  body: z.object({
    token: z.string().min(10).max(4096),
    platform: z.enum(['android', 'ios', 'web']),
  }),
};

router.post('/auth/fcm-token', requireAuth(), validate(fcmTokenSchema), async (_req, res) => {
  const auth = getAuth(res);
  const { body } = getValidated<typeof fcmTokenSchema>(res);
  await DeviceToken.findOneAndUpdate(
    { token: body.token },
    {
      $set: {
        accountId: auth.accountId,
        sessionId: auth.sessionId,
        context: auth.context,
        platform: body.platform,
      },
    },
    { upsert: true, new: true },
  );
  res.status(200).json({ saved: true });
});

router.delete('/auth/fcm-token', requireAuth(), async (req, res) => {
  const auth = getAuth(res);
  const token = typeof req.body?.token === 'string' ? req.body.token.trim() : '';
  if (token) {
    await DeviceToken.deleteOne({ token, accountId: auth.accountId });
  } else {
    await DeviceToken.deleteMany({ sessionId: auth.sessionId });
  }
  res.status(204).end();
});

router.post('/auth/sessions/logout', requireAuth(), async (req, res) => {
  const auth = getAuth(res);
  const token = typeof req.body?.fcmToken === 'string' ? req.body.fcmToken.trim() : '';
  await Promise.all([
    revokeSession(auth.sessionId, 'logout'),
    DeviceToken.deleteMany(token ? { $or: [{ sessionId: auth.sessionId }, { token, accountId: auth.accountId }] } : { sessionId: auth.sessionId }),
  ]);
  clearSessionCookie(res);
  res.status(204).end();
});

router.post('/auth/sessions/logout-all', requireAuth(), async (_req, res) => {
  const auth = getAuth(res);
  await Promise.all([
    revokeAllSessionsForAccount(auth.accountId, 'logout_all'),
    DeviceToken.deleteMany({ accountId: auth.accountId }),
  ]);
  clearSessionCookie(res);
  res.status(204).end();
});

const changePasswordSchema = {
  body: z.object({
    currentPassword: z.string().min(1).max(200),
    newPassword: z.string().min(12).max(200),
  }),
};

router.post(
  '/auth/password/change',
  requireAuth(['rider', 'admin']),
  validate(changePasswordSchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { body } = getValidated<typeof changePasswordSchema>(res);
    await changeOwnPassword({
      accountId: auth.accountId,
      currentSessionId: auth.sessionId,
      currentPassword: body.currentPassword,
      newPassword: body.newPassword,
      actorContext: auth.context,
      requestId: getRequestId(res),
    });
    res.status(204).end();
  },
);

const forgotPasswordSchema = {
  body: z.object({
    context: z.enum(['rider', 'admin']),
    loginId: z.string().min(3).max(160),
  }),
};

router.post(
  '/auth/password/forgot',
  authRateLimit,
  validate(forgotPasswordSchema),
  async (_req, res) => {
    const { body } = getValidated<typeof forgotPasswordSchema>(res);
    const result = await requestPasswordReset(body);
    res.status(202).json(result);
  },
);

const resetPasswordSchema = {
  body: z.object({
    context: z.enum(['rider', 'admin']),
    loginId: z.string().min(3).max(160),
    code: z.string().regex(/^\d{6}$/, 'Verification code must be 6 digits'),
    newPassword: z.string().min(12).max(200),
  }),
};

router.post(
  '/auth/password/reset',
  authRateLimit,
  validate(resetPasswordSchema),
  async (_req, res) => {
    const { body } = getValidated<typeof resetPasswordSchema>(res);
    await resetPasswordWithOtp({ ...body, requestId: getRequestId(res) });
    res.status(204).end();
  },
);

const provisionRiderSchema = {
  params: z.object({ orgId: objectIdSchema }),
  body: z.object({
    username: z.string().min(3).max(80).optional(),
    email: z.email().optional(),
    phone: z.string().min(10).max(20).optional(),
    displayName: z.string().min(2).max(120),
    password: z.string().min(12).max(200),
    branchIds: z.array(objectIdSchema).default([]),
  }),
};

// Replaces plaintext staff loginPassword storage; never returns password.
router.post(
  '/providers/orgs/:orgId/riders',
  requireAuth(['partner']),
  requireOrgScope(req => req.params.orgId as string | undefined, ['owner', 'manager']),
  validate(provisionRiderSchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { params, body } = getValidated<typeof provisionRiderSchema>(res);
    const account = await provisionPartnerRider({
      organizationId: params.orgId,
      ...body,
      actorId: auth.accountId,
      requestId: getRequestId(res),
    });
    res.status(201).json({ account });
  },
);

const updateRiderSchema = {
  params: z.object({ orgId: objectIdSchema, riderAccountId: objectIdSchema }),
  body: z
    .object({
      username: z.string().min(3).max(80).optional(),
      password: z.string().min(12).max(200).optional(),
      active: z.boolean().optional(),
    })
    .refine(
      v => v.username !== undefined || v.password !== undefined || v.active !== undefined,
      'At least one field must be updated',
    ),
};

router.patch(
  '/providers/orgs/:orgId/riders/:riderAccountId',
  requireAuth(['partner']),
  requireOrgScope(req => req.params.orgId as string | undefined, ['owner', 'manager']),
  validate(updateRiderSchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { params, body } = getValidated<typeof updateRiderSchema>(res);
    const account = await updatePartnerRider({
      organizationId: params.orgId,
      riderAccountId: params.riderAccountId,
      ...body,
      actorId: auth.accountId,
      requestId: getRequestId(res),
    });
    res.status(200).json({ account });
  },
);

const revokeRiderSchema = {
  params: z.object({ orgId: objectIdSchema, riderAccountId: objectIdSchema }),
};

router.post(
  '/providers/orgs/:orgId/riders/:riderAccountId/revoke',
  requireAuth(['partner']),
  requireOrgScope(req => req.params.orgId as string | undefined, ['owner', 'manager']),
  validate(revokeRiderSchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { params } = getValidated<typeof revokeRiderSchema>(res);
    const membership = await OrgMembership.findOneAndUpdate(
      { accountId: params.riderAccountId, organizationId: params.orgId, status: 'active' },
      { $set: { status: 'revoked' } },
      { new: true },
    );
    if (!membership) {
      throw new HttpError(404, 'Active rider membership not found', undefined, 'NOT_FOUND');
    }
    await revokeAllSessionsForAccount(params.riderAccountId, 'rider_revoked');
    await recordAudit({
      actorId: auth.accountId,
      actorContext: 'partner',
      action: 'rider.revoked',
      targetType: 'account',
      targetId: params.riderAccountId,
      requestId: getRequestId(res),
      metadata: { organizationId: params.orgId },
    });
    res.status(200).json({ revoked: true });
  },
);

router.get('/me', requireAuth(), async (_req, res) => {
  const auth = getAuth(res);
  const account = await Account.findById(auth.accountId).lean();
  if (!account) {
    throw new HttpError(404, 'Account not found', undefined, 'NOT_FOUND');
  }
  const memberships = await OrgMembership.find({
    accountId: account._id,
    status: 'active',
  }).lean();

  res.status(200).json({
    account: toPublicAccount(account),
    memberships: memberships.map(m => ({
      id: m._id.toString(),
      organizationId: m.organizationId.toString(),
      branchIds: m.branchIds.map(id => id.toString()),
      role: m.role,
      permissions: m.permissions,
    })),
  });
});

router.get('/me/sessions', requireAuth(), async (_req, res) => {
  const auth = getAuth(res);
  const sessions = await Session.find({
    accountId: auth.accountId,
    revokedAt: null,
  })
    .sort({ lastSeenAt: -1 })
    .limit(50)
    .lean();

  res.status(200).json({
    sessions: sessions.map(s => ({
      id: s._id.toString(),
      clientType: s.clientType,
      deviceLabel: s.deviceLabel,
      lastSeenAt: s.lastSeenAt.toISOString(),
      expiresAt: s.expiresAt.toISOString(),
      current: s._id.toString() === auth.sessionId,
    })),
  });
});

const revokeSingleSessionSchema = { params: z.object({ sessionId: objectIdSchema }) };

router.delete(
  '/me/sessions/:sessionId',
  requireAuth(),
  validate(revokeSingleSessionSchema),
  async (_req, res) => {
    const auth = getAuth(res);
    const { params } = getValidated<typeof revokeSingleSessionSchema>(res);
    const updated = await Session.findOneAndUpdate(
      { _id: params.sessionId, accountId: auth.accountId, revokedAt: null },
      { $set: { revokedAt: new Date(), revokedReason: 'user_revoked_device' } },
      { new: true },
    );
    if (!updated) {
      throw new HttpError(404, 'Active session not found', undefined, 'NOT_FOUND');
    }
    await DeviceToken.deleteMany({ sessionId: updated._id });
    res.status(204).end();
  },
);

const listStaffSchema = {
  query: paginationQuerySchema,
};

router.get(
  '/admin/staff',
  requireAuth(['admin']),
  requirePermission('staff.read'),
  validate(listStaffSchema),
  async (_req, res) => {
    const { query } = getValidated<typeof listStaffSchema>(res);
    const filter: Record<string, unknown> = { context: 'admin' };
    if (query.cursor) {
      filter._id = { $lt: query.cursor };
    }
    const rows = await Account.find(filter)
      .sort({ _id: -1 })
      .limit(query.limit + 1)
      .lean();

    const page = buildCursorPage(rows, query.limit, row => row._id.toString());
    res.status(200).json({
      items: page.items.map(toPublicAccount),
      nextCursor: page.nextCursor,
      hasMore: page.hasMore,
    });
  },
);

const createStaffSchema = {
  body: z.object({
    email: z.email(),
    displayName: z.string().min(2).max(120),
    password: z.string().min(12).max(200),
    staffRole: z.enum(ADMIN_STAFF_ROLES),
    permissions: z.array(z.enum(PERMISSIONS)).optional(),
  }),
};

router.post(
  '/admin/staff',
  requireAuth(['admin']),
  requirePermission('staff.manage'),
  validate(createStaffSchema),
  async (_req, res) => {
    const { body } = getValidated<typeof createStaffSchema>(res);
    const auth = getAuth(res);
    const created = await createStaffAccount({
      ...body,
      actorId: auth.accountId,
      requestId: getRequestId(res),
    });
    res.status(201).json({ account: created });
  },
);

const deactivateSchema = {
  params: z.object({ accountId: objectIdSchema }),
  body: z.object({ reason: z.string().min(3).max(300) }),
};

router.post(
  '/admin/staff/:accountId/deactivate',
  requireAuth(['admin']),
  requirePermission('staff.manage'),
  validate(deactivateSchema),
  async (_req, res) => {
    const { params, body } = getValidated<typeof deactivateSchema>(res);
    const auth = getAuth(res);
    const updated = await deactivateAccount({
      targetAccountId: params.accountId,
      reason: body.reason,
      actorId: auth.accountId,
      requestId: getRequestId(res),
    });
    res.status(200).json({ account: updated });
  },
);

const updatePermissionsSchema = {
  params: z.object({ accountId: objectIdSchema }),
  body: z.object({
    staffRole: z.enum(ADMIN_STAFF_ROLES),
    permissions: z.array(z.enum(PERMISSIONS)).optional(),
  }),
};

router.post(
  '/admin/staff/:accountId/permissions',
  requireAuth(['admin']),
  requirePermission('staff.manage'),
  validate(updatePermissionsSchema),
  async (_req, res) => {
    const { params, body } = getValidated<typeof updatePermissionsSchema>(res);
    const auth = getAuth(res);
    const permissions = body.permissions ?? [...DEFAULT_ROLE_PERMISSIONS[body.staffRole]];

    const updated = await Account.findOneAndUpdate(
      { _id: params.accountId, context: 'admin' },
      { $set: { staffRole: body.staffRole, permissions }, $inc: { version: 1 } },
      { new: true },
    );

    if (!updated) {
      throw new HttpError(404, 'Staff account not found', undefined, 'NOT_FOUND');
    }

    await recordAudit({
      actorId: auth.accountId,
      actorContext: 'admin',
      action: 'staff.permissions_updated',
      targetType: 'account',
      targetId: updated._id.toString(),
      requestId: getRequestId(res),
      metadata: { staffRole: body.staffRole, permissionCount: permissions.length },
    });

    res.status(200).json({ account: toPublicAccount(updated) });
  },
);

const listAccountsByContextSchema = {
  query: paginationQuerySchema,
};

type AccountSummaryInput = {
  _id: { toString(): string };
  context: 'patient' | 'partner' | 'rider' | 'admin';
  phone?: string | null;
  email?: string | null;
  username?: string | null;
  displayName: string;
  status: 'active' | 'suspended' | 'deactivated';
  staffRole?: string | null;
  permissions?: string[];
  deactivationReason?: string;
  createdAt?: Date | null;
  updatedAt?: Date | null;
};

export function summarizeAdminUsers(
  accounts: AccountSummaryInput[],
  related: {
    profiles: Array<{
      accountId?: { toString(): string } | null;
      createdByAccountId?: { toString(): string } | null;
      kind: string;
      gender?: string | null;
      dob?: string | null;
      bloodGroup?: string | null;
      emergencyContact?: { name?: string | null; phone?: string | null; relation?: string | null } | null;
    }>;
    addresses: Array<{ ownerAccountId: { toString(): string }; city: string; state: string }>;
    bookings: Array<{
      bookerAccountId: { toString(): string };
      status: string;
      amounts?: { totalMinor?: number } | null;
      createdAt?: Date | null;
    }>;
    sosIncidents: Array<{ createdByAccountId: { toString(): string }; status: string }>;
  },
) {
  const selfProfileByAcc = new Map<string, (typeof related.profiles)[number]>();
  const familyCountByAcc = new Map<string, number>();
  for (const p of related.profiles) {
    if (p.kind === 'self' && p.accountId) {
      selfProfileByAcc.set(p.accountId.toString(), p);
    } else if (p.kind !== 'self' && p.createdByAccountId) {
      const k = p.createdByAccountId.toString();
      familyCountByAcc.set(k, (familyCountByAcc.get(k) ?? 0) + 1);
    }
  }

  const addressByAcc = new Map<string, { count: number; locations: Set<string> }>();
  for (const a of related.addresses) {
    const k = a.ownerAccountId.toString();
    let entry = addressByAcc.get(k);
    if (!entry) {
      entry = { count: 0, locations: new Set() };
      addressByAcc.set(k, entry);
    }
    entry.count += 1;
    const loc = [a.city, a.state].map(s => s.trim()).filter(Boolean).join(', ');
    if (loc) entry.locations.add(loc);
  }

  const bookingByAcc = new Map<
    string,
    { total: number; active: number; completed: number; cancelled: number; totalSpentMinor: number; lastBookingAt: number }
  >();
  for (const b of related.bookings) {
    const k = b.bookerAccountId.toString();
    let entry = bookingByAcc.get(k);
    if (!entry) {
      entry = { total: 0, active: 0, completed: 0, cancelled: 0, totalSpentMinor: 0, lastBookingAt: 0 };
      bookingByAcc.set(k, entry);
    }
    entry.total += 1;
    if (b.status === 'confirmed' || b.status === 'in_progress') entry.active += 1;
    else if (b.status === 'completed') entry.completed += 1;
    else if (b.status === 'cancelled') entry.cancelled += 1;
    if (b.status !== 'cancelled') entry.totalSpentMinor += b.amounts?.totalMinor ?? 0;
    const ts = b.createdAt ? b.createdAt.getTime() : 0;
    if (ts > entry.lastBookingAt) entry.lastBookingAt = ts;
  }

  const sosByAcc = new Map<string, { total: number; open: number }>();
  for (const s of related.sosIncidents) {
    const k = s.createdByAccountId.toString();
    let entry = sosByAcc.get(k);
    if (!entry) {
      entry = { total: 0, open: 0 };
      sosByAcc.set(k, entry);
    }
    entry.total += 1;
    if (s.status === 'open' || s.status === 'acknowledged') entry.open += 1;
  }

  return accounts.map(acc => {
    const id = acc._id.toString();
    const self = selfProfileByAcc.get(id);
    const addr = addressByAcc.get(id);
    const bk = bookingByAcc.get(id);
    const sos = sosByAcc.get(id);
    const hasEmergency = Boolean(self?.emergencyContact?.phone?.trim() || self?.emergencyContact?.name?.trim());

    return {
      id,
      context: acc.context,
      phone: acc.phone ?? null,
      email: acc.email ?? null,
      username: acc.username ?? null,
      displayName: acc.displayName,
      status: acc.status,
      ...(acc.staffRole ? { staffRole: acc.staffRole } : {}),
      permissions: acc.permissions ?? [],
      deactivationReason: acc.deactivationReason ?? '',
      createdAt: acc.createdAt ? acc.createdAt.toISOString() : null,
      updatedAt: acc.updatedAt ? acc.updatedAt.toISOString() : null,
      profile: self
        ? {
            gender: self.gender ?? null,
            dob: self.dob ?? null,
            bloodGroup: self.bloodGroup ?? null,
            hasEmergencyContact: hasEmergency,
          }
        : null,
      familyMemberCount: familyCountByAcc.get(id) ?? 0,
      addressSummary: {
        count: addr?.count ?? 0,
        locations: addr ? [...addr.locations] : [],
      },
      bookingSummary: {
        total: bk?.total ?? 0,
        active: bk?.active ?? 0,
        completed: bk?.completed ?? 0,
        cancelled: bk?.cancelled ?? 0,
        totalSpentMinor: bk?.totalSpentMinor ?? 0,
        lastBookingAt: bk && bk.lastBookingAt > 0 ? new Date(bk.lastBookingAt).toISOString() : null,
      },
      sosSummary: sos ?? { total: 0, open: 0 },
    };
  });
}

export function summarizeAdminRiders(
  accounts: AccountSummaryInput[],
  related: {
    memberships: Array<{
      accountId: { toString(): string };
      organizationId: { toString(): string };
      role: string;
      status: string;
      branchIds?: Array<{ toString(): string }>;
    }>;
    orgs: Array<{ _id: { toString(): string }; displayName: string; legalName: string }>;
    vehicles: Array<{
      _id: { toString(): string };
      assignedDriverAccountId?: { toString(): string } | null;
      registrationNumber: string;
      vehicleType: string;
      verificationStatus: string;
      active: boolean;
      suspended: boolean;
    }>;
    jobs: Array<{
      assignedWorkerId?: { toString(): string } | null;
      status: string;
      codCollectedMinor?: number;
      createdAt?: Date | null;
    }>;
    trips: Array<{ driverAccountId?: { toString(): string } | null; status: string }>;
    docs: Array<{ subjectId: { toString(): string }; reviewStatus: string }>;
  },
) {
  const orgById = new Map(related.orgs.map(o => [o._id.toString(), o]));

  const membershipsByAcc = new Map<
    string,
    Array<{ organizationId: string; orgName: string; role: string; status: string; branchCount: number }>
  >();
  for (const m of related.memberships) {
    const k = m.accountId.toString();
    const orgId = m.organizationId.toString();
    const org = orgById.get(orgId);
    const list = membershipsByAcc.get(k) ?? [];
    list.push({
      organizationId: orgId,
      orgName: org?.displayName || org?.legalName || `#${orgId.slice(-6)}`,
      role: m.role,
      status: m.status,
      branchCount: m.branchIds?.length ?? 0,
    });
    membershipsByAcc.set(k, list);
  }

  const vehiclesByAcc = new Map<
    string,
    Array<{
      id: string;
      registrationNumber: string;
      vehicleType: string;
      verificationStatus: string;
      active: boolean;
      suspended: boolean;
    }>
  >();
  for (const v of related.vehicles) {
    if (!v.assignedDriverAccountId) continue;
    const k = v.assignedDriverAccountId.toString();
    const list = vehiclesByAcc.get(k) ?? [];
    list.push({
      id: v._id.toString(),
      registrationNumber: v.registrationNumber,
      vehicleType: v.vehicleType,
      verificationStatus: v.verificationStatus,
      active: v.active,
      suspended: v.suspended,
    });
    vehiclesByAcc.set(k, list);
  }

  const jobByAcc = new Map<
    string,
    { total: number; active: number; completed: number; codCollectedMinor: number; lastJobAt: number }
  >();
  for (const j of related.jobs) {
    if (!j.assignedWorkerId) continue;
    const k = j.assignedWorkerId.toString();
    let entry = jobByAcc.get(k);
    if (!entry) {
      entry = { total: 0, active: 0, completed: 0, codCollectedMinor: 0, lastJobAt: 0 };
      jobByAcc.set(k, entry);
    }
    entry.total += 1;
    if (j.status === 'offered' || j.status === 'accepted' || j.status === 'in_progress') entry.active += 1;
    else if (j.status === 'completed') entry.completed += 1;
    entry.codCollectedMinor += j.codCollectedMinor ?? 0;
    const ts = j.createdAt ? j.createdAt.getTime() : 0;
    if (ts > entry.lastJobAt) entry.lastJobAt = ts;
  }

  const tripByAcc = new Map<string, { total: number; active: number; completed: number }>();
  for (const t of related.trips) {
    if (!t.driverAccountId) continue;
    const k = t.driverAccountId.toString();
    let entry = tripByAcc.get(k);
    if (!entry) {
      entry = { total: 0, active: 0, completed: 0 };
      tripByAcc.set(k, entry);
    }
    entry.total += 1;
    if (t.status === 'completed') entry.completed += 1;
    else if (t.status !== 'no_supply' && t.status !== 'cancelled') entry.active += 1;
  }

  const docsByAcc = new Map<string, { total: number; approved: number; pending: number; rejected: number }>();
  for (const d of related.docs) {
    const k = d.subjectId.toString();
    let entry = docsByAcc.get(k);
    if (!entry) {
      entry = { total: 0, approved: 0, pending: 0, rejected: 0 };
      docsByAcc.set(k, entry);
    }
    entry.total += 1;
    if (d.reviewStatus === 'approved') entry.approved += 1;
    else if (d.reviewStatus === 'rejected') entry.rejected += 1;
    else entry.pending += 1;
  }

  return accounts.map(acc => {
    const id = acc._id.toString();
    const job = jobByAcc.get(id);
    return {
      id,
      context: acc.context,
      phone: acc.phone ?? null,
      email: acc.email ?? null,
      username: acc.username ?? null,
      displayName: acc.displayName,
      status: acc.status,
      ...(acc.staffRole ? { staffRole: acc.staffRole } : {}),
      permissions: acc.permissions ?? [],
      deactivationReason: acc.deactivationReason ?? '',
      createdAt: acc.createdAt ? acc.createdAt.toISOString() : null,
      updatedAt: acc.updatedAt ? acc.updatedAt.toISOString() : null,
      memberships: membershipsByAcc.get(id) ?? [],
      vehicles: vehiclesByAcc.get(id) ?? [],
      jobSummary: {
        total: job?.total ?? 0,
        active: job?.active ?? 0,
        completed: job?.completed ?? 0,
        codCollectedMinor: job?.codCollectedMinor ?? 0,
        lastJobAt: job && job.lastJobAt > 0 ? new Date(job.lastJobAt).toISOString() : null,
      },
      tripSummary: tripByAcc.get(id) ?? { total: 0, active: 0, completed: 0 },
      documentSummary: docsByAcc.get(id) ?? { total: 0, approved: 0, pending: 0, rejected: 0 },
    };
  });
}

router.get(
  '/admin/users',
  requireAuth(['admin']),
  requirePermission('patients.read'),
  validate(listAccountsByContextSchema),
  async (_req, res) => {
    const { query } = getValidated<typeof listAccountsByContextSchema>(res);
    const filter: Record<string, unknown> = { context: 'patient' };
    if (query.cursor) {
      filter._id = { $lt: objectIdSchema.parse(query.cursor) };
    }
    const rows = await Account.find(filter)
      .sort({ _id: -1 })
      .limit(query.limit + 1)
      .lean();
    const page = buildCursorPage(rows, query.limit, row => row._id.toString());

    if (page.items.length === 0) {
      res.status(200).json({ items: [], nextCursor: page.nextCursor, hasMore: page.hasMore });
      return;
    }

    const ids = page.items.map(r => r._id);
    // Batch-fetch related records in one round-trip to avoid N+1 queries.
    const [profiles, addresses, bookings, sosIncidents] = await Promise.all([
      PatientProfile.find({
        $or: [
          { accountId: { $in: ids }, kind: 'self' },
          { createdByAccountId: { $in: ids }, kind: { $ne: 'self' } },
        ],
      })
        .select('accountId createdByAccountId kind gender dob bloodGroup emergencyContact')
        .lean(),
      PatientAddress.find({ ownerAccountId: { $in: ids } }).select('ownerAccountId city state').lean(),
      Booking.find({ bookerAccountId: { $in: ids } })
        .select('bookerAccountId status amounts.totalMinor createdAt')
        .lean(),
      SosIncident.find({ createdByAccountId: { $in: ids } }).select('createdByAccountId status').lean(),
    ]);

    res.status(200).json({
      items: summarizeAdminUsers(page.items, { profiles, addresses, bookings, sosIncidents }),
      nextCursor: page.nextCursor,
      hasMore: page.hasMore,
    });
  },
);

router.get(
  '/admin/riders',
  requireAuth(['admin']),
  requirePermission('providers.read'),
  validate(listAccountsByContextSchema),
  async (_req, res) => {
    const { query } = getValidated<typeof listAccountsByContextSchema>(res);
    const filter: Record<string, unknown> = { context: 'rider' };
    if (query.cursor) {
      filter._id = { $lt: objectIdSchema.parse(query.cursor) };
    }
    const rows = await Account.find(filter)
      .sort({ _id: -1 })
      .limit(query.limit + 1)
      .lean();
    const page = buildCursorPage(rows, query.limit, row => row._id.toString());

    if (page.items.length === 0) {
      res.status(200).json({ items: [], nextCursor: page.nextCursor, hasMore: page.hasMore });
      return;
    }

    const ids = page.items.map(r => r._id);
    // Batch-fetch related records in one round-trip to avoid N+1 queries.
    const [memberships, vehicles, jobs, trips, docs] = await Promise.all([
      OrgMembership.find({ accountId: { $in: ids } })
        .select('accountId organizationId role status branchIds')
        .lean(),
      Vehicle.find({ assignedDriverAccountId: { $in: ids } })
        .select('assignedDriverAccountId registrationNumber vehicleType verificationStatus active suspended')
        .lean(),
      Job.find({ assignedWorkerId: { $in: ids } })
        .select('assignedWorkerId status codCollectedMinor createdAt')
        .lean(),
      AmbulanceTrip.find({ driverAccountId: { $in: ids } }).select('driverAccountId status').lean(),
      DocumentSubmission.find({ subjectType: 'person', subjectId: { $in: ids } })
        .select('subjectId reviewStatus')
        .lean(),
    ]);

    const orgIds = [...new Set(memberships.map(m => m.organizationId.toString()))];
    const orgs = orgIds.length
      ? await ProviderOrg.find({ _id: { $in: orgIds } }).select('displayName legalName').lean()
      : [];

    res.status(200).json({
      items: summarizeAdminRiders(page.items, { memberships, orgs, vehicles, jobs, trips, docs }),
      nextCursor: page.nextCursor,
      hasMore: page.hasMore,
    });
  },
);

router.get(
  '/admin/users/:accountId',
  requireAuth(['admin']),
  requirePermission('patients.read'),
  async (req, res) => {
    const accountId = objectIdSchema.parse(req.params.accountId);
    res.status(200).json(await fetchAdminUserDetail(accountId));
  },
);

router.get(
  '/admin/riders/:accountId',
  requireAuth(['admin']),
  requirePermission('providers.read'),
  async (req, res) => {
    const accountId = objectIdSchema.parse(req.params.accountId);
    res.status(200).json(await fetchAdminRiderDetail(accountId));
  },
);

export default router;
