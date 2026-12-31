import assert from 'node:assert/strict';
import http from 'node:http';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.DOTENV_CONFIG_PATH = './__no_such_env_file__';

const { hasPatientScope } = await import('../dist/modules/patients/patients.access.js');
const { evaluateEnrollmentEligibility, evaluateVehicleEligibility } = await import(
  '../dist/modules/providers/eligibility.js'
);
const { getRequiredDocuments } = await import('../dist/modules/providers/verification.model.js');

test('hasPatientScope enforces strict self, family, and other boundaries', () => {
  const selfPatient = { accountId: 'acc1', createdByAccountId: 'acc1', kind: 'self' };
  assert.equal(hasPatientScope(selfPatient, 'acc1', null, 'records'), true);
  assert.equal(hasPatientScope(selfPatient, 'acc2', null, 'records'), false);

  // Paying for an adult does NOT grant clinical record access.
  const payerLink = {
    status: 'active',
    scopes: { booking: true, records: false, payments: true, sos: false },
  };
  assert.equal(hasPatientScope(selfPatient, 'acc2', payerLink, 'payments'), true);
  assert.equal(hasPatientScope(selfPatient, 'acc2', payerLink, 'records'), false);

  // Pending/revoked links grant nothing.
  const pendingLink = {
    status: 'pending',
    scopes: { booking: true, records: true, payments: true, sos: true },
  };
  assert.equal(hasPatientScope(selfPatient, 'acc2', pendingLink, 'records'), false);

  // "Other" patient allows booking/payments by creator, never records/sos.
  const otherPatient = { accountId: undefined, createdByAccountId: 'acc1', kind: 'other' };
  assert.equal(hasPatientScope(otherPatient, 'acc1', null, 'booking'), true);
  assert.equal(hasPatientScope(otherPatient, 'acc1', null, 'payments'), true);
  assert.equal(hasPatientScope(otherPatient, 'acc1', null, 'records'), false);
  assert.equal(hasPatientScope(otherPatient, 'acc1', null, 'sos'), false);
});

test('enrollment and vehicle eligibility block unapproved, suspended, and expired records', () => {
  const asOf = new Date('2026-12-30T10:00:00Z');
  const valid = evaluateEnrollmentEligibility({
    orgStatus: 'active',
    branchOnline: true,
    branchSuspended: false,
    verificationStatus: 'approved',
    enrollmentSuspended: false,
    enrollmentOnline: true,
    licenceExpiryDate: '2027-01-15',
    asOfDate: asOf,
  });
  assert.equal(valid.eligible, true);
  assert.deepEqual(valid.reasons, []);

  const draft = evaluateEnrollmentEligibility({
    orgStatus: 'draft',
    branchOnline: true,
    branchSuspended: false,
    verificationStatus: 'draft',
    enrollmentSuspended: false,
    enrollmentOnline: true,
    licenceExpiryDate: null,
    asOfDate: asOf,
  });
  assert.equal(draft.eligible, false);
  assert.ok(draft.reasons.includes('org_not_active'));
  assert.ok(draft.reasons.includes('enrollment_not_approved'));

  const expiredAndSuspended = evaluateEnrollmentEligibility({
    orgStatus: 'active',
    branchOnline: true,
    branchSuspended: false,
    verificationStatus: 'approved',
    enrollmentSuspended: true,
    enrollmentOnline: true,
    licenceExpiryDate: '2026-12-29',
    asOfDate: asOf,
  });
  assert.equal(expiredAndSuspended.eligible, false);
  assert.ok(expiredAndSuspended.reasons.includes('licence_expired'));
  assert.ok(expiredAndSuspended.reasons.includes('enrollment_suspended'));

  const vehicle = evaluateVehicleEligibility({
    verificationStatus: 'approved',
    suspended: false,
    active: true,
    fitnessExpiryDate: '2026-12-01',
    insuranceExpiryDate: '2027-06-01',
    asOfDate: asOf,
  });
  assert.equal(vehicle.eligible, false);
  assert.deepEqual(vehicle.reasons, ['fitness_expired']);
});

test('required documents exist for all four core categories', () => {
  for (const cat of ['doctor', 'pharmacy', 'laboratory', 'ambulance']) {
    assert.ok(getRequiredDocuments(cat).length >= 3);
  }
});

test('C3 and C4 protected endpoints fail closed when unauthenticated', async () => {
  const { createApp } = await import('../dist/app.js');
  const server = http.createServer(createApp());
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    const port = server.address().port;
    for (const path of ['/api/v1/patients', '/api/v1/consents']) {
      const res = await fetch(`http://127.0.0.1:${port}${path}`);
      assert.equal(res.status, 401);
    }
    const review = await fetch(
      `http://127.0.0.1:${port}/api/v1/admin/verification/documents/507f1f77bcf86cd799439011/review`,
      { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' },
    );
    assert.equal(review.status, 401);
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});
