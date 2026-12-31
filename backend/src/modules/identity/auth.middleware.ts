import type { NextFunction, Request, Response } from 'express';
import { env } from '../../config/env.js';
import { HttpError } from '../../middleware/errorHandler.js';
import { now } from '../../shared/clock.js';
import type { ActorContext } from '../../shared/contracts.js';
import { hashSessionToken } from './crypto.js';
import { Account, OrgMembership, Session } from './identity.model.js';
import type { OrgRole, Permission } from './permissions.js';

export const SESSION_COOKIE_NAME = 'hh24_session';
export const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 14; // 14 days

const UNSAFE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export type AuthContext = {
  accountId: string;
  sessionId: string;
  context: ActorContext;
  displayName: string;
  staffRole?: string;
  permissions: readonly string[];
  transport: 'cookie' | 'bearer';
};

export function getAuth(res: Response): AuthContext {
  const auth = res.locals.auth as AuthContext | undefined;
  if (!auth) {
    throw new HttpError(401, 'Authentication required', undefined, 'UNAUTHORIZED');
  }
  return auth;
}

export function setSessionCookie(res: Response, token: string, expiresAt: Date): void {
  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: 'lax',
    path: '/api/v1',
    expires: expiresAt,
  });
}

export function clearSessionCookie(res: Response): void {
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: 'lax',
    path: '/api/v1',
  });
}

export function extractToken(req: Request): { token: string; transport: 'cookie' | 'bearer' } | null {
  const authHeader = req.header('authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) {
      return { token, transport: 'bearer' };
    }
  }
  const cookies = req.cookies as Record<string, unknown> | undefined;
  const cookieToken = cookies?.[SESSION_COOKIE_NAME];
  if (typeof cookieToken === 'string' && cookieToken.trim()) {
    return { token: cookieToken.trim(), transport: 'cookie' };
  }
  return null;
}

export function requireAuth(allowedContexts?: readonly ActorContext[]) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const extracted = extractToken(req);
      if (!extracted) {
        throw new HttpError(401, 'Authentication required', undefined, 'UNAUTHORIZED');
      }

      if (extracted.transport === 'cookie' && UNSAFE_METHODS.has(req.method)) {
        const origin = req.header('origin');
        if (env.isProduction && (!origin || !env.corsOrigins.includes(origin))) {
          throw new HttpError(403, 'Cross-origin request rejected', undefined, 'FORBIDDEN');
        }
        if (!env.isProduction && origin && !env.corsOrigins.includes(origin)) {
          throw new HttpError(403, 'Cross-origin request rejected', undefined, 'FORBIDDEN');
        }
      }

      const tokenHash = hashSessionToken(extracted.token);
      const current = now();
      const session = await Session.findOne({
        tokenHash,
        revokedAt: null,
        expiresAt: { $gt: current },
      }).lean();

      if (!session) {
        throw new HttpError(401, 'Session is invalid or expired', undefined, 'UNAUTHORIZED');
      }

      // Check live account state so suspension/deactivation/role changes take effect immediately.
      const account = await Account.findById(session.accountId).lean();
      if (!account || account.status !== 'active') {
        throw new HttpError(401, 'Account is no longer active', undefined, 'UNAUTHORIZED');
      }

      if (allowedContexts && !allowedContexts.includes(account.context)) {
        throw new HttpError(403, 'Actor context is not permitted', undefined, 'FORBIDDEN');
      }

      res.locals.auth = {
        accountId: account._id.toString(),
        sessionId: session._id.toString(),
        context: account.context,
        displayName: account.displayName,
        staffRole: account.staffRole ?? undefined,
        permissions: account.permissions ?? [],
        transport: extracted.transport,
      } satisfies AuthContext;

      next();
    } catch (err) {
      next(err);
    }
  };
}

export function requirePermission(permission: Permission) {
  return (_req: Request, res: Response, next: NextFunction): void => {
    const auth = res.locals.auth as AuthContext | undefined;
    if (!auth) {
      next(new HttpError(401, 'Authentication required', undefined, 'UNAUTHORIZED'));
      return;
    }
    if (!auth.permissions.includes(permission)) {
      next(new HttpError(403, 'Insufficient permission', undefined, 'FORBIDDEN'));
      return;
    }
    next();
  };
}

export function isBranchAllowed(
  membership: { role: OrgRole; branchIds?: ReadonlyArray<{ toString(): string }> | null },
  branchId?: string | null,
): boolean {
  if (!branchId || membership.role === 'owner') {
    return true;
  }
  const assigned = membership.branchIds ?? [];
  if (assigned.length === 0) {
    return true;
  }
  return assigned.some(id => id.toString() === branchId);
}

export async function assertOrgMember(
  accountId: string,
  organizationId: string,
  allowedRoles?: readonly OrgRole[],
  branchId?: string | null,
) {
  const membership = await OrgMembership.findOne({
    accountId,
    organizationId,
    status: 'active',
  }).lean();

  if (!membership) {
    throw new HttpError(403, 'Organization access denied', undefined, 'FORBIDDEN');
  }
  if (allowedRoles && !allowedRoles.includes(membership.role)) {
    throw new HttpError(403, 'Insufficient organization role', undefined, 'FORBIDDEN');
  }
  if (!isBranchAllowed(membership, branchId)) {
    throw new HttpError(403, 'Branch access denied', undefined, 'FORBIDDEN');
  }
  return membership;
}

export function requireOrgScope(
  getOrganizationId: (req: Request, res: Response) => string | undefined,
  allowedRoles?: readonly OrgRole[],
) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const auth = getAuth(res);
      const organizationId = getOrganizationId(req, res);
      if (!organizationId) {
        throw new HttpError(400, 'Organization identifier is required', undefined, 'BAD_REQUEST');
      }

      const membership = await assertOrgMember(auth.accountId, organizationId, allowedRoles);
      res.locals.orgMembership = membership;
      next();
    } catch (err) {
      next(err);
    }
  };
}

export interface RateLimitStore {
  increment(key: string, windowMs: number, nowMs: number): Promise<number>;
}

// shortcut: in-memory fixed-window limiter; plug in RedisRateLimitStore before multi-instance production (I5).
type Bucket = { count: number; resetAt: number };
const MAX_BUCKETS = 10_000;

export function createMemoryRateLimitStore(): RateLimitStore {
  const buckets = new Map<string, Bucket>();
  return {
    async increment(key, windowMs, nowMs) {
      const existing = buckets.get(key);
      if (!existing || existing.resetAt <= nowMs) {
        if (buckets.size >= MAX_BUCKETS) {
          buckets.clear();
        }
        buckets.set(key, { count: 1, resetAt: nowMs + windowMs });
        return 1;
      }
      existing.count += 1;
      return existing.count;
    },
  };
}

let defaultRateLimitStore: RateLimitStore = createMemoryRateLimitStore();

export function setRateLimitStore(store: RateLimitStore): void {
  defaultRateLimitStore = store;
}

export function rateLimit(opts: { windowMs: number; max: number; keyFn?: (req: Request) => string }) {
  const store = opts.keyFn ? createMemoryRateLimitStore() : defaultRateLimitStore;

  return (req: Request, _res: Response, next: NextFunction): void => {
    const key = opts.keyFn ? opts.keyFn(req) : `${req.ip ?? 'unknown'}:${req.baseUrl}${req.path}`;
    store
      .increment(key, opts.windowMs, now().getTime())
      .then(count => {
        if (count > opts.max) {
          next(new HttpError(429, 'Too many requests, please try again later', undefined, 'RATE_LIMITED'));
          return;
        }
        next();
      })
      .catch(next);
  };
}
