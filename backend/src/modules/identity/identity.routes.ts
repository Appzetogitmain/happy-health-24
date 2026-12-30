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
import { Account, OrgMembership, Session } from './identity.model.js';
import {
  authenticateWithCredentials,
  changeOwnPassword,
  createStaffAccount,
  deactivateAccount,
  provisionPartnerRider,
  requestOtpChallenge,
  revokeAllSessionsForAccount,
  revokeSession,
  rotateSession,
  toPublicAccount,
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

router.post('/auth/sessions/logout', requireAuth(), async (_req, res) => {
  const auth = getAuth(res);
  await revokeSession(auth.sessionId, 'logout');
  clearSessionCookie(res);
  res.status(204).end();
});

router.post('/auth/sessions/logout-all', requireAuth(), async (_req, res) => {
  const auth = getAuth(res);
  await revokeAllSessionsForAccount(auth.accountId, 'logout_all');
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

export default router;
