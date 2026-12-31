import { withTransaction } from '../../config/db.js';
import { HttpError } from '../../middleware/errorHandler.js';
import { recordAudit } from '../../shared/audit.js';
import { now } from '../../shared/clock.js';
import type { ActorContext } from '../../shared/contracts.js';
import { SESSION_TTL_MS } from './auth.middleware.js';
import {
  consumeDummyPasswordCheck,
  generateOtpCode,
  generateSessionToken,
  hashOtpCode,
  hashPassword,
  hashSessionToken,
  normalizeEmail,
  normalizePhone,
  verifyOtpCode,
  verifyPassword,
} from './crypto.js';
import { ProviderOrg } from '../providers/providers.model.js';
import {
  Account,
  OrgMembership,
  OtpChallenge,
  Session,
  type AccountDocument,
} from './identity.model.js';
import { deliverOtp, isOtpDeliveryConfigured } from './otp.js';
import {
  DEFAULT_ROLE_PERMISSIONS,
  type AdminStaffRole,
  type Permission,
} from './permissions.js';

export const OTP_TTL_MS = 1000 * 60 * 5;
export const OTP_RESEND_COOLDOWN_MS = 1000 * 60;
export const OTP_MAX_ATTEMPTS = 5;

export function toPublicAccount(account: Pick<
  AccountDocument,
  '_id' | 'context' | 'phone' | 'email' | 'username' | 'displayName' | 'status' | 'staffRole' | 'permissions'
>) {
  return {
    id: account._id.toString(),
    context: account.context,
    phone: account.phone ?? null,
    email: account.email ?? null,
    username: account.username ?? null,
    displayName: account.displayName,
    status: account.status,
    ...(account.staffRole ? { staffRole: account.staffRole } : {}),
    permissions: account.permissions ?? [],
  };
}

export async function createSession(opts: {
  accountId: AccountDocument['_id'];
  context: ActorContext;
  clientType: 'web' | 'mobile';
  deviceLabel?: string;
}) {
  const token = generateSessionToken();
  const current = now();
  const expiresAt = new Date(current.getTime() + SESSION_TTL_MS);

  const session = await Session.create({
    accountId: opts.accountId,
    context: opts.context,
    tokenHash: hashSessionToken(token),
    clientType: opts.clientType,
    deviceLabel: opts.deviceLabel ?? '',
    expiresAt,
    lastSeenAt: current,
  });

  return {
    token,
    sessionId: session._id.toString(),
    expiresAt,
  };
}

async function getPartnerOrgStatuses(accountId: AccountDocument['_id']): Promise<string[]> {
  const memberships = await OrgMembership.find({ accountId, status: 'active' })
    .select('organizationId')
    .lean();
  const memberOrgIds = memberships.map(m => m.organizationId);
  const orgs = await ProviderOrg.find({
    $or: [
      { ownerAccountId: accountId },
      ...(memberOrgIds.length ? [{ _id: { $in: memberOrgIds } }] : []),
    ],
  })
    .select('status')
    .lean();
  return orgs.map(o => o.status);
}

export function checkPartnerChallengeEligibility(
  intent: 'signin' | 'register' | undefined,
  accountExists: boolean,
  orgStatuses: string[],
):
  | { allowed: true }
  | { allowed: false; httpStatus: 403 | 404 | 409; errorCode: 'FORBIDDEN' | 'NOT_FOUND' | 'CONFLICT'; reason: string; message: string } {
  if (!intent) return { allowed: true };
  if (intent === 'signin') {
    if (!accountExists || orgStatuses.length === 0) {
      return {
        allowed: false,
        httpStatus: 404,
        errorCode: 'NOT_FOUND',
        reason: 'PARTNER_NOT_REGISTERED',
        message: 'No partner account is registered with this number. Please register first.',
      };
    }
    const login = checkPartnerLoginEligibility(orgStatuses);
    if (!login.allowed) {
      return {
        allowed: false,
        httpStatus: 403,
        errorCode: 'FORBIDDEN',
        reason: login.code,
        message: login.message,
      };
    }
    return { allowed: true };
  }
  if (accountExists && orgStatuses.length > 0) {
    const login = checkPartnerLoginEligibility(orgStatuses);
    if (!login.allowed) {
      return {
        allowed: false,
        httpStatus: 403,
        errorCode: 'FORBIDDEN',
        reason: login.code,
        message: login.message,
      };
    }
    return {
      allowed: false,
      httpStatus: 409,
      errorCode: 'CONFLICT',
      reason: 'PARTNER_ALREADY_REGISTERED',
      message: 'This number is already registered. Please sign in.',
    };
  }
  return { allowed: true };
}

export async function requestOtpChallenge(opts: {
  context: 'patient' | 'partner';
  phone: string;
  intent?: 'signin' | 'register';
}) {
  const destination = normalizePhone(opts.phone);
  if (!destination) {
    throw new HttpError(400, 'Invalid phone number', undefined, 'VALIDATION_FAILED');
  }

  if (opts.context === 'partner' && opts.intent) {
    const existing = await Account.findOne({ context: 'partner', phone: destination })
      .select('_id status')
      .lean();
    if (existing && existing.status !== 'active') {
      throw new HttpError(403, 'Account is not active', undefined, 'FORBIDDEN');
    }
    const orgStatuses = existing ? await getPartnerOrgStatuses(existing._id) : [];
    const eligibility = checkPartnerChallengeEligibility(opts.intent, Boolean(existing), orgStatuses);
    if (!eligibility.allowed) {
      throw new HttpError(eligibility.httpStatus, eligibility.message, { reason: eligibility.reason }, eligibility.errorCode);
    }
  }

  const current = now();
  const cooldownCutoff = new Date(current.getTime() - OTP_RESEND_COOLDOWN_MS);
  const recent = await OtpChallenge.findOne({
    context: opts.context,
    destination,
    purpose: 'login',
    createdAt: { $gt: cooldownCutoff },
  }).lean();

  if (recent) {
    throw new HttpError(
      429,
      'Please wait before requesting another verification code',
      undefined,
      'RATE_LIMITED',
    );
  }

  // Invalidate prior pending challenges for this destination so only the latest code works.
  await OtpChallenge.updateMany(
    { context: opts.context, destination, purpose: 'login', status: 'pending' },
    { $set: { status: 'invalidated' } },
  );

  const code = generateOtpCode();
  const challengeScope = `${opts.context}:${destination}:login`;
  const expiresAt = new Date(current.getTime() + OTP_TTL_MS);

  const challenge = await OtpChallenge.create({
    context: opts.context,
    destination,
    purpose: 'login',
    codeHash: hashOtpCode(challengeScope, code),
    status: 'pending',
    attempts: 0,
    maxAttempts: OTP_MAX_ATTEMPTS,
    expiresAt,
    createdAt: current,
  });

  try {
    await deliverOtp({
      destination,
      code,
      actorContext: opts.context,
      purpose: 'login',
      expiresInSeconds: OTP_TTL_MS / 1000,
    });
  } catch (err) {
    // Invalidate the undelivered challenge so an unconfigured/failed provider never leaves a live code.
    await OtpChallenge.updateOne({ _id: challenge._id }, { $set: { status: 'invalidated' } });
    throw err;
  }

  return {
    challengeId: challenge._id.toString(),
    expiresAt: expiresAt.toISOString(),
  };
}

export function checkPartnerLoginEligibility(orgStatuses: string[]):
  | { allowed: true }
  | { allowed: false; code: 'PARTNER_PENDING_APPROVAL' | 'PARTNER_SUSPENDED'; message: string } {
  // No org yet means first-time registration still needs a session to create the org.
  if (orgStatuses.length === 0 || orgStatuses.some(s => s === 'active')) {
    return { allowed: true };
  }
  if (orgStatuses.some(s => s === 'draft')) {
    return {
      allowed: false,
      code: 'PARTNER_PENDING_APPROVAL',
      message: 'Your partner request is under review by our admin team. You can sign in once approved.',
    };
  }
  return {
    allowed: false,
    code: 'PARTNER_SUSPENDED',
    message: 'Your partner account has been rejected or suspended. Please contact support.',
  };
}

export async function verifyOtpChallengeAndCreateSession(opts: {
  challengeId: string;
  code: string;
  clientType: 'web' | 'mobile';
  deviceLabel?: string;
}) {
  const current = now();

  // Atomically increment attempts before checking hash to guard against parallel brute force.
  const challenge = await OtpChallenge.findOneAndUpdate(
    {
      _id: opts.challengeId,
      status: 'pending',
      expiresAt: { $gt: current },
      $expr: { $lt: ['$attempts', '$maxAttempts'] },
    },
    { $inc: { attempts: 1 } },
    { new: true },
  );

  if (!challenge) {
    throw new HttpError(401, 'Verification code is invalid or expired', undefined, 'UNAUTHORIZED');
  }

  const challengeScope = `${challenge.context}:${challenge.destination}:${challenge.purpose}`;
  const valid = verifyOtpCode(challengeScope, opts.code, challenge.codeHash);
  if (!valid) {
    if (challenge.attempts >= challenge.maxAttempts) {
      await OtpChallenge.updateOne({ _id: challenge._id }, { $set: { status: 'invalidated' } });
    }
    throw new HttpError(401, 'Verification code is invalid or expired', undefined, 'UNAUTHORIZED');
  }

  const consumed = await OtpChallenge.findOneAndUpdate(
    { _id: challenge._id, status: 'pending' },
    { $set: { status: 'consumed', consumedAt: current } },
    { new: true },
  );
  if (!consumed) {
    throw new HttpError(401, 'Verification code has already been used', undefined, 'UNAUTHORIZED');
  }

  let account = await Account.findOne({
    context: challenge.context,
    phone: challenge.destination,
  });

  if (!account) {
    account = await Account.create({
      context: challenge.context,
      phone: challenge.destination,
      status: 'active',
    });
  } else if (account.status !== 'active') {
    throw new HttpError(403, 'Account is not active', undefined, 'FORBIDDEN');
  } else if (challenge.context === 'partner') {
    const orgStatuses = await getPartnerOrgStatuses(account._id);
    const eligibility = checkPartnerLoginEligibility(orgStatuses);
    if (!eligibility.allowed) {
      throw new HttpError(403, eligibility.message, { reason: eligibility.code }, 'FORBIDDEN');
    }
  }

  const session = await createSession({
    accountId: account._id,
    context: account.context,
    clientType: opts.clientType,
    deviceLabel: opts.deviceLabel,
  });

  return { account: toPublicAccount(account), session };
}

export async function authenticateWithCredentials(opts: {
  context: 'rider' | 'admin';
  loginId: string;
  password: string;
  clientType: 'web' | 'mobile';
  deviceLabel?: string;
}) {
  const normalized = normalizeEmail(opts.loginId);
  const phone = opts.context === 'rider' ? normalizePhone(opts.loginId) : null;
  const query = {
    context: opts.context,
    $or: [
      ...(normalized.includes('@')
        ? [{ email: normalized }, { username: normalized }]
        : [{ username: normalized }]),
      ...(phone ? [{ phone }] : []),
    ],
  };

  const account = await Account.findOne(query).select('+passwordHash');

  if (!account || !account.passwordHash || account.status !== 'active') {
    await consumeDummyPasswordCheck(opts.password);
    throw new HttpError(401, 'Invalid credentials', undefined, 'UNAUTHORIZED');
  }

  const valid = await verifyPassword(opts.password, account.passwordHash);
  if (!valid) {
    throw new HttpError(401, 'Invalid credentials', undefined, 'UNAUTHORIZED');
  }

  const session = await createSession({
    accountId: account._id,
    context: account.context,
    clientType: opts.clientType,
    deviceLabel: opts.deviceLabel,
  });

  return { account: toPublicAccount(account), session };
}

export async function rotateSession(sessionId: string, accountId: string) {
  const current = now();
  const nextToken = generateSessionToken();
  const nextExpiresAt = new Date(current.getTime() + SESSION_TTL_MS);

  const updated = await Session.findOneAndUpdate(
    { _id: sessionId, accountId, revokedAt: null, expiresAt: { $gt: current } },
    {
      $set: {
        tokenHash: hashSessionToken(nextToken),
        expiresAt: nextExpiresAt,
        lastSeenAt: current,
      },
    },
    { new: true },
  );

  if (!updated) {
    throw new HttpError(401, 'Session is invalid or expired', undefined, 'UNAUTHORIZED');
  }

  return { token: nextToken, sessionId: updated._id.toString(), expiresAt: nextExpiresAt };
}

export async function revokeSession(sessionId: string, reason = 'logout'): Promise<void> {
  await Session.updateOne(
    { _id: sessionId, revokedAt: null },
    { $set: { revokedAt: now(), revokedReason: reason } },
  );
}

export async function revokeAllSessionsForAccount(accountId: string, reason = 'logout_all'): Promise<void> {
  await Session.updateMany(
    { accountId, revokedAt: null },
    { $set: { revokedAt: now(), revokedReason: reason } },
  );
}

export async function createStaffAccount(opts: {
  email: string;
  displayName: string;
  password: string;
  staffRole: AdminStaffRole;
  permissions?: Permission[];
  actorId: string;
  requestId: string;
}) {
  const passwordHash = await hashPassword(opts.password);
  const permissions = opts.permissions ?? [...DEFAULT_ROLE_PERMISSIONS[opts.staffRole]];

  return withTransaction(async session => {
    const [created] = await Account.create(
      [
        {
          context: 'admin',
          email: normalizeEmail(opts.email),
          displayName: opts.displayName.trim(),
          status: 'active',
          staffRole: opts.staffRole,
          permissions,
          passwordHash,
        },
      ],
      { session },
    );

    if (!created) {
      throw new HttpError(500, 'Failed to create staff account');
    }

    await recordAudit(
      {
        actorId: opts.actorId,
        actorContext: 'admin',
        action: 'staff.created',
        targetType: 'account',
        targetId: created._id.toString(),
        requestId: opts.requestId,
        metadata: { staffRole: opts.staffRole, permissionCount: permissions.length },
      },
      session,
    );

    return toPublicAccount(created);
  });
}

export async function deactivateAccount(opts: {
  targetAccountId: string;
  reason: string;
  actorId: string;
  requestId: string;
}) {
  return withTransaction(async session => {
    const updated = await Account.findOneAndUpdate(
      { _id: opts.targetAccountId, status: { $ne: 'deactivated' } },
      {
        $set: {
          status: 'deactivated',
          deactivatedAt: now(),
          deactivationReason: opts.reason,
        },
        $inc: { version: 1 },
      },
      { new: true, session },
    );

    if (!updated) {
      throw new HttpError(404, 'Account not found or already deactivated', undefined, 'NOT_FOUND');
    }

    await Session.updateMany(
      { accountId: updated._id, revokedAt: null },
      { $set: { revokedAt: now(), revokedReason: 'account_deactivated' } },
      { session },
    );

    await OrgMembership.updateMany(
      { accountId: updated._id, status: 'active' },
      { $set: { status: 'revoked' } },
      { session },
    );

    await recordAudit(
      {
        actorId: opts.actorId,
        actorContext: 'admin',
        action: 'account.deactivated',
        targetType: 'account',
        targetId: updated._id.toString(),
        reason: opts.reason,
        requestId: opts.requestId,
      },
      session,
    );

    return toPublicAccount(updated);
  });
}

export async function provisionPartnerRider(opts: {
  organizationId: string;
  username?: string;
  email?: string;
  phone?: string;
  displayName: string;
  password: string;
  branchIds?: string[];
  role?: 'staff' | 'practitioner' | 'pharmacist' | 'lab_staff';
  actorId: string;
  requestId: string;
}) {
  if (!opts.username && !opts.email) {
    throw new HttpError(400, 'Rider requires username or email login ID', undefined, 'VALIDATION_FAILED');
  }
  const passwordHash = await hashPassword(opts.password);

  return withTransaction(async session => {
    const [created] = await Account.create(
      [
        {
          context: 'rider',
          username: opts.username ? normalizeEmail(opts.username) : undefined,
          email: opts.email ? normalizeEmail(opts.email) : undefined,
          phone: opts.phone ? normalizePhone(opts.phone) ?? undefined : undefined,
          displayName: opts.displayName.trim(),
          status: 'active',
          permissions: ['jobs.view', 'jobs.accept', 'otp.verify'],
          passwordHash,
        },
      ],
      { session },
    );
    if (!created) throw new HttpError(500, 'Failed to provision rider account');

    await OrgMembership.create(
      [
        {
          accountId: created._id,
          organizationId: opts.organizationId,
          branchIds: opts.branchIds ?? [],
          role: opts.role ?? 'staff',
          status: 'active',
        },
      ],
      { session },
    );

    await recordAudit(
      {
        actorId: opts.actorId,
        actorContext: 'partner',
        action: 'rider.provisioned',
        targetType: 'account',
        targetId: created._id.toString(),
        requestId: opts.requestId,
        metadata: { organizationId: opts.organizationId },
      },
      session,
    );

    return toPublicAccount(created);
  });
}

export async function updatePartnerRider(opts: {
  organizationId: string;
  riderAccountId: string;
  username?: string;
  password?: string;
  active?: boolean;
  actorId: string;
  requestId: string;
}) {
  return withTransaction(async session => {
    const membership = await OrgMembership.findOne({
      accountId: opts.riderAccountId,
      organizationId: opts.organizationId,
      status: { $ne: 'revoked' },
    }).session(session);
    if (!membership) {
      throw new HttpError(404, 'Rider membership not found', undefined, 'NOT_FOUND');
    }

    const account = await Account.findOne({
      _id: opts.riderAccountId,
      context: 'rider',
      status: { $ne: 'deactivated' },
    }).session(session);
    if (!account) {
      throw new HttpError(404, 'Rider account not found', undefined, 'NOT_FOUND');
    }

    if (opts.username !== undefined) {
      account.username = normalizeEmail(opts.username);
    }
    if (opts.password !== undefined) {
      account.passwordHash = await hashPassword(opts.password);
    }
    if (opts.active !== undefined) {
      account.status = opts.active ? 'active' : 'suspended';
    }
    account.version += 1;
    await account.save({ session });

    if (opts.password !== undefined || opts.active === false) {
      await Session.updateMany(
        { accountId: account._id, revokedAt: null },
        {
          $set: {
            revokedAt: now(),
            revokedReason: opts.active === false ? 'rider_paused' : 'password_reset',
          },
        },
        { session },
      );
    }

    await recordAudit(
      {
        actorId: opts.actorId,
        actorContext: 'partner',
        action: 'rider.updated',
        targetType: 'account',
        targetId: account._id.toString(),
        requestId: opts.requestId,
        metadata: {
          organizationId: opts.organizationId,
          passwordChanged: opts.password !== undefined,
          active: opts.active,
        },
      },
      session,
    );

    return toPublicAccount(account);
  });
}

export async function changeOwnPassword(opts: {
  accountId: string;
  currentSessionId: string;
  currentPassword: string;
  newPassword: string;
  actorContext: ActorContext;
  requestId: string;
}) {
  const account = await Account.findById(opts.accountId).select('+passwordHash');
  if (!account || !account.passwordHash || account.status !== 'active') {
    throw new HttpError(401, 'Invalid credentials', undefined, 'UNAUTHORIZED');
  }
  const valid = await verifyPassword(opts.currentPassword, account.passwordHash);
  if (!valid) {
    throw new HttpError(401, 'Current password is incorrect', undefined, 'UNAUTHORIZED');
  }

  const nextHash = await hashPassword(opts.newPassword);
  account.passwordHash = nextHash;
  account.version += 1;
  await account.save();

  // Revoke all other sessions so stolen tokens stop working after password change.
  await Session.updateMany(
    { accountId: account._id, _id: { $ne: opts.currentSessionId }, revokedAt: null },
    { $set: { revokedAt: now(), revokedReason: 'password_changed' } },
  );

  await recordAudit({
    actorId: opts.accountId,
    actorContext: opts.actorContext,
    action: 'account.password_changed',
    targetType: 'account',
    targetId: opts.accountId,
    requestId: opts.requestId,
  });
}

export async function requestPasswordReset(opts: {
  context: 'rider' | 'admin';
  loginId: string;
}) {
  if (!isOtpDeliveryConfigured()) {
    throw new HttpError(501, 'OTP delivery provider is not configured', undefined, 'NOT_CONFIGURED');
  }
  const normalized = opts.loginId.trim().toLowerCase();
  const phone = normalizePhone(opts.loginId);
  const account = await Account.findOne({
    context: opts.context,
    status: 'active',
    $or: [
      { email: normalizeEmail(opts.loginId) ?? '__none__' },
      { username: normalized },
      ...(phone ? [{ phone }] : []),
    ],
  }).lean();
  if (!account) {
    return { accepted: true };
  }
  const destination = account.email ?? account.phone ?? account.username ?? '';
  if (!destination) return { accepted: true };

  const current = now();
  await OtpChallenge.updateMany(
    { context: opts.context, destination, purpose: 'password_reset', status: 'pending' },
    { $set: { status: 'invalidated' } },
  );
  const code = generateOtpCode();
  const challengeScope = `${opts.context}:${destination}:password_reset`;
  const expiresAt = new Date(current.getTime() + OTP_TTL_MS);
  const challenge = await OtpChallenge.create({
    context: opts.context,
    destination,
    purpose: 'password_reset',
    codeHash: hashOtpCode(challengeScope, code),
    status: 'pending',
    attempts: 0,
    maxAttempts: OTP_MAX_ATTEMPTS,
    expiresAt,
    createdAt: current,
  });
  try {
    await deliverOtp({
      destination,
      code,
      actorContext: opts.context,
      purpose: 'password_reset',
      expiresInSeconds: OTP_TTL_MS / 1000,
    });
  } catch (err) {
    await OtpChallenge.updateOne({ _id: challenge._id }, { $set: { status: 'invalidated' } });
    throw err;
  }
  return { accepted: true };
}

export async function resetPasswordWithOtp(opts: {
  context: 'rider' | 'admin';
  loginId: string;
  code: string;
  newPassword: string;
  requestId: string;
}) {
  const normalized = opts.loginId.trim().toLowerCase();
  const phone = normalizePhone(opts.loginId);
  const account = await Account.findOne({
    context: opts.context,
    status: 'active',
    $or: [
      { email: normalizeEmail(opts.loginId) ?? '__none__' },
      { username: normalized },
      ...(phone ? [{ phone }] : []),
    ],
  }).select('+passwordHash');
  const destination = account ? (account.email ?? account.phone ?? account.username ?? '') : '';
  if (!account || !destination) {
    await consumeDummyPasswordCheck(opts.newPassword);
    throw new HttpError(401, 'Verification code is invalid or expired', undefined, 'UNAUTHORIZED');
  }
  const current = now();
  const challenge = await OtpChallenge.findOneAndUpdate(
    {
      context: opts.context,
      destination,
      purpose: 'password_reset',
      status: 'pending',
      expiresAt: { $gt: current },
      $expr: { $lt: ['$attempts', '$maxAttempts'] },
    },
    { $inc: { attempts: 1 } },
    { new: true },
  );
  if (!challenge) {
    throw new HttpError(401, 'Verification code is invalid or expired', undefined, 'UNAUTHORIZED');
  }
  const challengeScope = `${challenge.context}:${challenge.destination}:${challenge.purpose}`;
  if (!verifyOtpCode(challengeScope, opts.code, challenge.codeHash)) {
    if (challenge.attempts >= challenge.maxAttempts) {
      await OtpChallenge.updateOne({ _id: challenge._id }, { $set: { status: 'invalidated' } });
    }
    throw new HttpError(401, 'Verification code is invalid or expired', undefined, 'UNAUTHORIZED');
  }
  await OtpChallenge.updateOne(
    { _id: challenge._id },
    { $set: { status: 'consumed', consumedAt: current } },
  );
  account.passwordHash = await hashPassword(opts.newPassword);
  account.version += 1;
  await account.save();
  await revokeAllSessionsForAccount(account._id.toString(), 'password_reset');
  await recordAudit({
    actorId: account._id.toString(),
    actorContext: opts.context,
    action: 'account.password_reset',
    targetType: 'account',
    targetId: account._id.toString(),
    requestId: opts.requestId,
  });
}

