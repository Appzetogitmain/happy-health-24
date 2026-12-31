import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.DOTENV_CONFIG_PATH = './__no_such_env_file__';

test('summarizeProviderOrgs aggregates owner, branches, services, documents, and vehicles', async () => {
  const { summarizeProviderOrgs } = await import('../dist/modules/providers/providers.routes.js');

  const result = summarizeProviderOrgs(
    [
      {
        _id: 'org1',
        ownerAccountId: 'acc1',
        legalName: 'Apex Health Pvt Ltd',
        displayName: 'Apex Clinic',
        status: 'active',
        suspensionReason: '',
        version: 2,
        createdAt: new Date('2026-12-01T10:00:00.000Z'),
        updatedAt: new Date('2026-12-10T10:00:00.000Z'),
      },
      {
        _id: 'org2',
        ownerAccountId: null,
        legalName: 'Solo Org',
        displayName: 'Solo Org',
        status: 'draft',
        suspensionReason: 'Missing KYC',
        version: 1,
        createdAt: null,
        updatedAt: null,
      },
    ],
    {
      owners: [
        { _id: 'acc1', displayName: 'Dr. Sharma', phone: '+919876543210', email: null, status: 'active' },
      ],
      branches: [
        { organizationId: 'org1', city: 'Indore', state: 'MP', online: true, suspended: false },
        { organizationId: 'org1', city: 'Indore', state: 'MP', online: true, suspended: true },
        { organizationId: 'org1', city: 'Bhopal', state: 'MP', online: false, suspended: false },
      ],
      enrollments: [
        { organizationId: 'org1', category: 'pharmacy', verificationStatus: 'approved', online: true, suspended: false },
        { organizationId: 'org1', category: 'pharmacy', verificationStatus: 'submitted', online: true, suspended: true },
        { organizationId: 'org1', category: 'doctor', verificationStatus: 'rejected', online: false, suspended: false },
      ],
      docs: [
        { organizationId: 'org1', reviewStatus: 'approved' },
        { organizationId: 'org1', reviewStatus: 'submitted' },
        { organizationId: 'org1', reviewStatus: 'changes_requested' },
        { organizationId: 'org1', reviewStatus: 'rejected' },
      ],
      vehicles: [{ organizationId: 'org1' }, { organizationId: 'org1' }],
    },
  );

  assert.equal(result.length, 2);

  const apex = result[0];
  assert.equal(apex.id, 'org1');
  assert.equal(apex.createdAt, '2026-12-01T10:00:00.000Z');
  assert.deepEqual(apex.owner, {
    id: 'acc1',
    displayName: 'Dr. Sharma',
    phone: '+919876543210',
    email: null,
    status: 'active',
  });
  assert.deepEqual(apex.branchSummary, {
    count: 3,
    onlineCount: 1,
    suspendedCount: 1,
    locations: ['Indore, MP', 'Bhopal, MP'],
  });
  assert.deepEqual(apex.services, [
    { category: 'pharmacy', count: 2, approvedCount: 1, rejectedCount: 0, onlineCount: 1 },
    { category: 'doctor', count: 1, approvedCount: 0, rejectedCount: 1, onlineCount: 0 },
  ]);
  assert.deepEqual(apex.documentSummary, { total: 4, approved: 1, pending: 2, rejected: 1 });
  assert.equal(apex.vehicleCount, 2);

  const solo = result[1];
  assert.equal(solo.owner, null);
  assert.equal(solo.createdAt, null);
  assert.deepEqual(solo.branchSummary, { count: 0, onlineCount: 0, suspendedCount: 0, locations: [] });
  assert.deepEqual(solo.services, []);
  assert.deepEqual(solo.documentSummary, { total: 0, approved: 0, pending: 0, rejected: 0 });
  assert.equal(solo.vehicleCount, 0);
});
