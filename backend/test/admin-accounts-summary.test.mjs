import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.DOTENV_CONFIG_PATH = './__no_such_env_file__';

test('summarizeAdminUsers aggregates profile, family, addresses, bookings, spend, and SOS', async () => {
  const { summarizeAdminUsers } = await import('../dist/modules/identity/identity.routes.js');

  const result = summarizeAdminUsers(
    [
      {
        _id: 'u1',
        context: 'patient',
        phone: '+919876543210',
        email: null,
        username: null,
        displayName: 'Priya Patel',
        status: 'active',
        deactivationReason: '',
        createdAt: new Date('2026-12-01T10:00:00.000Z'),
        updatedAt: new Date('2026-12-02T10:00:00.000Z'),
      },
      {
        _id: 'u2',
        context: 'patient',
        phone: '+919000000000',
        email: null,
        username: null,
        displayName: '',
        status: 'suspended',
        deactivationReason: 'Fraud review',
        createdAt: null,
        updatedAt: null,
      },
    ],
    {
      profiles: [
        {
          accountId: 'u1',
          createdByAccountId: 'u1',
          kind: 'self',
          gender: 'female',
          dob: '1994-05-12',
          bloodGroup: 'O+',
          emergencyContact: { name: 'Ramesh', phone: '+919999999999', relation: 'Spouse' },
        },
        { accountId: null, createdByAccountId: 'u1', kind: 'family' },
        { accountId: null, createdByAccountId: 'u1', kind: 'family' },
      ],
      addresses: [
        { ownerAccountId: 'u1', city: 'Vadodara', state: 'Gujarat' },
        { ownerAccountId: 'u1', city: 'Vadodara', state: 'Gujarat' },
        { ownerAccountId: 'u1', city: 'Surat', state: 'Gujarat' },
      ],
      bookings: [
        { bookerAccountId: 'u1', status: 'confirmed', amounts: { totalMinor: 50000 }, createdAt: new Date('2026-12-10T00:00:00.000Z') },
        { bookerAccountId: 'u1', status: 'completed', amounts: { totalMinor: 120000 }, createdAt: new Date('2026-12-12T00:00:00.000Z') },
        { bookerAccountId: 'u1', status: 'cancelled', amounts: { totalMinor: 99999 }, createdAt: new Date('2026-12-08T00:00:00.000Z') },
      ],
      sosIncidents: [
        { createdByAccountId: 'u1', status: 'open' },
        { createdByAccountId: 'u1', status: 'acknowledged' },
        { createdByAccountId: 'u1', status: 'closed' },
      ],
    },
  );

  assert.equal(result.length, 2);
  assert.deepEqual(result[0].profile, {
    gender: 'female',
    dob: '1994-05-12',
    bloodGroup: 'O+',
    hasEmergencyContact: true,
  });
  assert.equal(result[0].familyMemberCount, 2);
  assert.deepEqual(result[0].addressSummary, { count: 3, locations: ['Vadodara, Gujarat', 'Surat, Gujarat'] });
  assert.deepEqual(result[0].bookingSummary, {
    total: 3,
    active: 1,
    completed: 1,
    cancelled: 1,
    totalSpentMinor: 170000,
    lastBookingAt: '2026-12-12T00:00:00.000Z',
  });
  assert.deepEqual(result[0].sosSummary, { total: 3, open: 2 });

  assert.equal(result[1].profile, null);
  assert.equal(result[1].createdAt, null);
  assert.equal(result[1].deactivationReason, 'Fraud review');
  assert.deepEqual(result[1].addressSummary, { count: 0, locations: [] });
  assert.deepEqual(result[1].bookingSummary, {
    total: 0,
    active: 0,
    completed: 0,
    cancelled: 0,
    totalSpentMinor: 0,
    lastBookingAt: null,
  });
  assert.deepEqual(result[1].sosSummary, { total: 0, open: 0 });
});

test('summarizeAdminRiders aggregates memberships, vehicles, jobs, trips, COD, and documents', async () => {
  const { summarizeAdminRiders } = await import('../dist/modules/identity/identity.routes.js');

  const result = summarizeAdminRiders(
    [
      {
        _id: 'r1',
        context: 'rider',
        phone: '+919111111111',
        email: null,
        username: 'rider_one',
        displayName: 'Arjun Singh',
        status: 'active',
        deactivationReason: '',
        createdAt: new Date('2026-12-05T10:00:00.000Z'),
        updatedAt: new Date('2026-12-05T10:00:00.000Z'),
      },
      {
        _id: 'r2',
        context: 'rider',
        phone: null,
        email: null,
        username: 'rider_two',
        displayName: '',
        status: 'deactivated',
        deactivationReason: 'Left fleet',
        createdAt: null,
        updatedAt: null,
      },
    ],
    {
      memberships: [
        { accountId: 'r1', organizationId: 'org1', role: 'driver', status: 'active', branchIds: ['b1', 'b2'] },
      ],
      orgs: [{ _id: 'org1', displayName: 'Palak Care', legalName: 'Palak Care Pvt Ltd' }],
      vehicles: [
        {
          _id: 'v1',
          assignedDriverAccountId: 'r1',
          registrationNumber: 'GJ06AB1234',
          vehicleType: 'als',
          verificationStatus: 'approved',
          active: true,
          suspended: false,
        },
      ],
      jobs: [
        { assignedWorkerId: 'r1', status: 'in_progress', codCollectedMinor: 0, createdAt: new Date('2026-12-10T00:00:00.000Z') },
        { assignedWorkerId: 'r1', status: 'completed', codCollectedMinor: 45000, createdAt: new Date('2026-12-11T00:00:00.000Z') },
      ],
      trips: [
        { driverAccountId: 'r1', status: 'in_transit' },
        { driverAccountId: 'r1', status: 'completed' },
        { driverAccountId: 'r1', status: 'cancelled' },
      ],
      docs: [
        { subjectId: 'r1', reviewStatus: 'approved' },
        { subjectId: 'r1', reviewStatus: 'submitted' },
        { subjectId: 'r1', reviewStatus: 'rejected' },
      ],
    },
  );

  assert.equal(result.length, 2);
  assert.deepEqual(result[0].memberships, [
    { organizationId: 'org1', orgName: 'Palak Care', role: 'driver', status: 'active', branchCount: 2 },
  ]);
  assert.deepEqual(result[0].vehicles, [
    {
      id: 'v1',
      registrationNumber: 'GJ06AB1234',
      vehicleType: 'als',
      verificationStatus: 'approved',
      active: true,
      suspended: false,
    },
  ]);
  assert.deepEqual(result[0].jobSummary, {
    total: 2,
    active: 1,
    completed: 1,
    codCollectedMinor: 45000,
    lastJobAt: '2026-12-11T00:00:00.000Z',
  });
  assert.deepEqual(result[0].tripSummary, { total: 3, active: 1, completed: 1 });
  assert.deepEqual(result[0].documentSummary, { total: 3, approved: 1, pending: 1, rejected: 1 });

  assert.deepEqual(result[1].memberships, []);
  assert.deepEqual(result[1].vehicles, []);
  assert.deepEqual(result[1].jobSummary, { total: 0, active: 0, completed: 0, codCollectedMinor: 0, lastJobAt: null });
  assert.deepEqual(result[1].tripSummary, { total: 0, active: 0, completed: 0 });
  assert.deepEqual(result[1].documentSummary, { total: 0, approved: 0, pending: 0, rejected: 0 });
});
