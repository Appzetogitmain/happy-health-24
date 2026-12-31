import assert from 'node:assert/strict';
import http from 'node:http';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.DOTENV_CONFIG_PATH = './__no_such_env_file__';

const {
  generateOtpCode,
  generateSessionToken,
  hashOtpCode,
  hashPassword,
  hashSessionToken,
  normalizePhone,
  verifyOtpCode,
  verifyPassword,
} = await import('../dist/modules/identity/crypto.js');
const {
  clearCapturedOtps,
  deliverOtp,
  enableTestOtpSink,
  getCapturedOtps,
  setOtpDeliveryAdapter,
} = await import('../dist/modules/identity/otp.js');
const {
  ADMIN_STAFF_ROLES,
  DEFAULT_ROLE_PERMISSIONS,
  isKnownPermission,
} = await import('../dist/modules/identity/permissions.js');
const { rateLimit, requirePermission } = await import(
  '../dist/modules/identity/auth.middleware.js'
);

test('password hashing round-trips and rejects wrong/malformed hashes', async () => {
  const hash = await hashPassword('StrongPass!2026');
  assert.notEqual(hash, 'StrongPass!2026');
  assert.ok(hash.startsWith('scrypt$'));
  assert.equal(await verifyPassword('StrongPass!2026', hash), true);
  assert.equal(await verifyPassword('WrongPass!2026', hash), false);
  assert.equal(await verifyPassword('StrongPass!2026', 'invalid-hash'), false);
});

test('6-digit OTP hashing is scope-bound and session tokens hash deterministically', async () => {
  const code = generateOtpCode();
  assert.match(code, /^\d{6}$/);

  // Verify development uses fixed default 123456, while test/production keep CSPRNG codes.
  const { spawnSync } = await import('node:child_process');
  const devCode = spawnSync(
    process.execPath,
    [
      '--input-type=module',
      '--eval',
      "import { generateOtpCode } from './dist/modules/identity/crypto.js'; console.log(generateOtpCode());",
    ],
    {
      cwd: process.cwd(),
      env: { ...process.env, NODE_ENV: 'development', DOTENV_CONFIG_PATH: './__no_such_env_file__' },
      encoding: 'utf8',
    },
  );
  assert.equal(devCode.status, 0, devCode.stderr);
  assert.equal(devCode.stdout.trim(), '123456');

  const scope = 'patient:+919876543210:login';
  const hash = hashOtpCode(scope, code);
  assert.equal(verifyOtpCode(scope, code, hash), true);
  assert.equal(verifyOtpCode(scope, code === '000000' ? '000001' : '000000', hash), false);
  assert.equal(verifyOtpCode('partner:+919876543210:login', code, hash), false);

  const token = generateSessionToken();
  assert.ok(token.length >= 32);
  assert.notEqual(hashSessionToken(token), token);
  assert.equal(hashSessionToken(token), hashSessionToken(token));
});

test('phone normalization handles 10-digit Indian and international numbers', () => {
  assert.equal(normalizePhone('98765 43210'), '+919876543210');
  assert.equal(normalizePhone('+91 98765-43210'), '+919876543210');
  assert.equal(normalizePhone('12345'), null);
});

test('OTP adapter fails with NOT_CONFIGURED by default and captures only via test sink', async () => {
  setOtpDeliveryAdapter(null);
  await assert.rejects(
    () =>
      deliverOtp({
        destination: '+919876543210',
        code: '123456',
        actorContext: 'patient',
        purpose: 'login',
        expiresInSeconds: 300,
      }),
    err => err && err.statusCode === 501 && err.code === 'NOT_CONFIGURED',
  );

  enableTestOtpSink();
  clearCapturedOtps();
  await deliverOtp({
    destination: '+919876543210',
    code: '654321',
    actorContext: 'patient',
    purpose: 'login',
    expiresInSeconds: 300,
  });
  assert.equal(getCapturedOtps().length, 1);
  assert.equal(getCapturedOtps()[0].code, '654321');
  setOtpDeliveryAdapter(null);
});

test('permissions cover all 7 admin roles and deny unknown or ungranted permissions', () => {
  assert.equal(ADMIN_STAFF_ROLES.length, 7);
  for (const role of ADMIN_STAFF_ROLES) {
    assert.ok(Array.isArray(DEFAULT_ROLE_PERMISSIONS[role]));
    assert.ok(DEFAULT_ROLE_PERMISSIONS[role].length > 0);
  }
  assert.equal(isKnownPermission('staff.manage'), true);
  assert.equal(isKnownPermission('*'), false);

  const mw = requirePermission('staff.manage');
  let err1;
  mw({}, { locals: {} }, e => {
    err1 = e;
  });
  assert.equal(err1.statusCode, 401);

  let err2;
  mw({}, { locals: { auth: { permissions: ['support.read'] } } }, e => {
    err2 = e;
  });
  assert.equal(err2.statusCode, 403);

  let err3;
  mw({}, { locals: { auth: { permissions: ['staff.manage'] } } }, e => {
    err3 = e;
  });
  assert.equal(err3, undefined);
});

test('rateLimit rejects requests past max within window', async () => {
  const mw = rateLimit({ windowMs: 60_000, max: 2, keyFn: () => 'same' });
  const call = () =>
    new Promise(resolve => {
      mw({}, {}, e => resolve(e));
    });
  assert.equal(await call(), undefined);
  assert.equal(await call(), undefined);
  const blocked = await call();
  assert.equal(blocked.statusCode, 429);
  assert.equal(blocked.code, 'RATE_LIMITED');
});

test('unauthenticated request to /api/v1/me and /api/v1/admin/staff fails closed with 401', async () => {
  const { createApp } = await import('../dist/app.js');
  const server = http.createServer(createApp());
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    const port = server.address().port;
    const me = await fetch(`http://127.0.0.1:${port}/api/v1/me`);
    assert.equal(me.status, 401);
    assert.equal((await me.json()).code, 'UNAUTHORIZED');

    const staff = await fetch(`http://127.0.0.1:${port}/api/v1/admin/staff`);
    assert.equal(staff.status, 401);
    assert.equal((await staff.json()).code, 'UNAUTHORIZED');
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});

test('rider credential lookup supports email-shaped username and phone without opening admin phone login', async () => {
  const { Account } = await import('../dist/modules/identity/identity.model.js');
  const { authenticateWithCredentials } = await import('../dist/modules/identity/identity.service.js');
  const seen = [];
  const origFindOne = Account.findOne;
  Account.findOne = query => {
    seen.push(query);
    return { select: async () => null };
  };
  try {
    await assert.rejects(() =>
      authenticateWithCredentials({ context: 'rider', loginId: 'Mohit@Gmail.com', password: 'x', clientType: 'mobile' }),
    );
    await assert.rejects(() =>
      authenticateWithCredentials({ context: 'rider', loginId: '9630938487', password: 'x', clientType: 'mobile' }),
    );
    await assert.rejects(() =>
      authenticateWithCredentials({ context: 'admin', loginId: '9630938487', password: 'x', clientType: 'web' }),
    );
    assert.deepEqual(seen[0].$or, [{ email: 'mohit@gmail.com' }, { username: 'mohit@gmail.com' }]);
    assert.deepEqual(seen[1].$or, [{ username: '9630938487' }, { phone: '+919630938487' }]);
    assert.deepEqual(seen[2].$or, [{ username: '9630938487' }]);
  } finally {
    Account.findOne = origFindOne;
  }
});

test(
  'MongoDB identity lifecycle (runs only when TEST_MONGODB_URI is set)',
  { skip: !process.env.TEST_MONGODB_URI },
  async () => {
    const { connectDatabase, disconnectDatabase } = await import('../dist/config/db.js');
    const { Account, OtpChallenge, Session } = await import(
      '../dist/modules/identity/identity.model.js'
    );
    const {
      authenticateWithCredentials,
      createStaffAccount,
      deactivateAccount,
      requestOtpChallenge,
      verifyOtpChallengeAndCreateSession,
    } = await import('../dist/modules/identity/identity.service.js');
    const { AuditLog } = await import('../dist/shared/audit.js');

    await connectDatabase(process.env.TEST_MONGODB_URI);
    try {
      await Promise.all([
        Account.deleteMany({}),
        OtpChallenge.deleteMany({}),
        Session.deleteMany({}),
        AuditLog.deleteMany({}),
      ]);
      await Promise.all([Account.createIndexes(), Session.createIndexes(), OtpChallenge.createIndexes()]);

      enableTestOtpSink();
      clearCapturedOtps();

      const c1 = await requestOtpChallenge({ context: 'patient', phone: '9876543210' });
      const otp1 = getCapturedOtps()[0].code;
      const login1 = await verifyOtpChallengeAndCreateSession({
        challengeId: c1.challengeId,
        code: otp1,
        clientType: 'mobile',
      });
      assert.equal(login1.account.context, 'patient');

      // Replay must fail.
      await assert.rejects(() =>
        verifyOtpChallengeAndCreateSession({
          challengeId: c1.challengeId,
          code: otp1,
          clientType: 'mobile',
        }),
      );

      // Same phone permitted in partner context.
      clearCapturedOtps();
      const c2 = await requestOtpChallenge({ context: 'partner', phone: '9876543210' });
      const otp2 = getCapturedOtps()[0].code;
      const login2 = await verifyOtpChallengeAndCreateSession({
        challengeId: c2.challengeId,
        code: otp2,
        clientType: 'mobile',
      });
      assert.equal(login2.account.context, 'partner');
      assert.notEqual(login2.account.id, login1.account.id);

      // Admin staff credentials + deactivation revokes sessions immediately.
      const staff = await createStaffAccount({
        email: 'ops@example.com',
        displayName: 'Ops Tester',
        password: 'VeryStrongPassword#1',
        staffRole: 'operations',
        actorId: 'bootstrap',
        requestId: 'test-1',
      });
      const authRes = await authenticateWithCredentials({
        context: 'admin',
        loginId: 'ops@example.com',
        password: 'VeryStrongPassword#1',
        clientType: 'web',
      });
      assert.equal(authRes.account.id, staff.id);

      await deactivateAccount({
        targetAccountId: staff.id,
        reason: 'test deactivation',
        actorId: 'bootstrap',
        requestId: 'test-2',
      });
      const activeSessions = await Session.countDocuments({ accountId: staff.id, revokedAt: null });
      assert.equal(activeSessions, 0);
    } finally {
      setOtpDeliveryAdapter(null);
      await disconnectDatabase();
    }
  },
);
