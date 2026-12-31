import assert from 'node:assert/strict';
import http from 'node:http';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.DOTENV_CONFIG_PATH = './__no_such_env_file__';

const { BookingQuote } = await import('../dist/modules/bookings/bookings.model.js');
const { NotificationInbox } = await import('../dist/modules/jobs/jobs.model.js');
const { deduplicateServiceDocuments } = await import('../dist/modules/providers/verification.model.js');
const { PharmacyQuote } = await import('../dist/modules/services/services.model.js');

test('Phase 1 schemas include serviceMeta, eventId, bookerAccountId, and quote line items', () => {
  assert.ok(BookingQuote.schema.path('serviceMeta'));
  assert.ok(NotificationInbox.schema.path('eventId'));
  assert.ok(PharmacyQuote.schema.path('bookerAccountId'));
  assert.ok(PharmacyQuote.schema.path('items'));
});

test('deduplicateServiceDocuments asks shared documents only once across services', () => {
  const merged = deduplicateServiceDocuments([
    {
      category: 'doctor',
      documents: [
        { key: 'pan_card', label: 'PAN Card', required: false, requiresExpiry: false, requiresNumber: true, description: '' },
        { key: 'medical_reg', label: 'Medical Registration', required: true, requiresExpiry: true, requiresNumber: true, description: '' },
      ],
    },
    {
      category: 'pharmacy',
      documents: [
        { key: 'pharmacy_pan', label: 'PAN Card', required: true, requiresExpiry: false, requiresNumber: true, description: 'Business PAN' },
        { key: 'drug_license', label: 'Drug License', required: true, requiresExpiry: true, requiresNumber: true, description: '' },
      ],
    },
  ]);
  assert.equal(merged.length, 3);
  const pan = merged.find(d => d.key === 'pan_card');
  assert.deepEqual(pan.categories, ['doctor', 'pharmacy']);
  assert.deepEqual(pan.aliases, ['pharmacy_pan']);
  assert.equal(pan.required, true);
  assert.equal(pan.description, 'Business PAN');
});

test('Phase 1 routes are mounted and protected endpoints fail closed without auth', async () => {
  const { createApp } = await import('../dist/app.js');
  const server = http.createServer(createApp());
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    const port = server.address().port;
    const protectedChecks = [
      `/api/v1/bookings/507f1f77bcf86cd799439011/handshakes`,
      `/api/v1/rider/trips/available`,
      `/api/v1/pharmacy/quote-requests`,
      `/api/v1/providers/orgs/507f1f77bcf86cd799439011/branches`,
      `/api/v1/providers/orgs/507f1f77bcf86cd799439011/enrollments`,
      `/api/v1/providers/orgs/507f1f77bcf86cd799439011/vehicles`,
      `/api/v1/providers/orgs/507f1f77bcf86cd799439011/documents`,
      `/api/v1/admin/providers/507f1f77bcf86cd799439011`,
    ];
    for (const path of protectedChecks) {
      const res = await fetch(`http://127.0.0.1:${port}${path}`);
      assert.equal(res.status, 401, `${path} should return 401`);
    }
    const rulesPut = await fetch(`http://127.0.0.1:${port}/api/v1/admin/service-document-rules/doctor`, { method: 'PUT' });
    assert.equal(rulesPut.status, 401);
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});
