import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.DOTENV_CONFIG_PATH = './__no_such_env_file__';

test('checkPartnerLoginEligibility blocks draft/suspended/closed orgs and allows onboarding or active', async () => {
  const { checkPartnerLoginEligibility } = await import('../dist/modules/identity/identity.service.js');

  assert.deepEqual(checkPartnerLoginEligibility([]), { allowed: true });
  assert.deepEqual(checkPartnerLoginEligibility(['active']), { allowed: true });
  assert.deepEqual(checkPartnerLoginEligibility(['suspended', 'active']), { allowed: true });

  const draft = checkPartnerLoginEligibility(['draft']);
  assert.equal(draft.allowed, false);
  assert.equal(draft.code, 'PARTNER_PENDING_APPROVAL');

  const draftAndSuspended = checkPartnerLoginEligibility(['suspended', 'draft']);
  assert.equal(draftAndSuspended.allowed, false);
  assert.equal(draftAndSuspended.code, 'PARTNER_PENDING_APPROVAL');

  const suspended = checkPartnerLoginEligibility(['suspended']);
  assert.equal(suspended.allowed, false);
  assert.equal(suspended.code, 'PARTNER_SUSPENDED');

  const closed = checkPartnerLoginEligibility(['closed']);
  assert.equal(closed.allowed, false);
  assert.equal(closed.code, 'PARTNER_SUSPENDED');
});

test('checkPartnerChallengeEligibility rejects unregistered signin and duplicate register', async () => {
  const { checkPartnerChallengeEligibility } = await import('../dist/modules/identity/identity.service.js');

  assert.deepEqual(checkPartnerChallengeEligibility(undefined, false, []), { allowed: true });

  const unregAccount = checkPartnerChallengeEligibility('signin', false, []);
  assert.equal(unregAccount.allowed, false);
  assert.equal(unregAccount.httpStatus, 404);

  const unregOrg = checkPartnerChallengeEligibility('signin', true, []);
  assert.equal(unregOrg.allowed, false);
  assert.equal(unregOrg.httpStatus, 404);

  const draftSignin = checkPartnerChallengeEligibility('signin', true, ['draft']);
  assert.equal(draftSignin.allowed, false);
  assert.equal(draftSignin.httpStatus, 403);
  assert.equal(draftSignin.reason, 'PARTNER_PENDING_APPROVAL');

  assert.deepEqual(checkPartnerChallengeEligibility('signin', true, ['active']), { allowed: true });

  assert.deepEqual(checkPartnerChallengeEligibility('register', false, []), { allowed: true });
  assert.deepEqual(checkPartnerChallengeEligibility('register', true, []), { allowed: true });

  const dupActive = checkPartnerChallengeEligibility('register', true, ['active']);
  assert.equal(dupActive.allowed, false);
  assert.equal(dupActive.httpStatus, 409);

  const dupDraft = checkPartnerChallengeEligibility('register', true, ['draft']);
  assert.equal(dupDraft.allowed, false);
  assert.equal(dupDraft.httpStatus, 403);
  assert.equal(dupDraft.reason, 'PARTNER_PENDING_APPROVAL');
});
