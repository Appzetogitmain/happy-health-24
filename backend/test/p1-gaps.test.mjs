import assert from 'node:assert/strict';
import http from 'node:http';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.DOTENV_CONFIG_PATH = './__no_such_env_file__';

test('all newly implemented P1 routes fail closed with 401 when unauthenticated', async () => {
  const { createApp } = await import('../dist/app.js');
  const server = http.createServer(createApp());
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const id = '507f1f77bcf86cd799439011';
  try {
    const port = server.address().port;
    const routes = [
      ['PATCH', `/api/v1/patients/${id}/addresses/${id}`],
      ['DELETE', `/api/v1/patients/${id}/addresses/${id}`],
      ['GET', `/api/v1/records?patientId=${id}`],
      ['POST', `/api/v1/records/${id}/publish`],
      ['PATCH', `/api/v1/providers/orgs/${id}/branches/${id}`],
      ['PATCH', `/api/v1/providers/orgs/${id}/vehicles/${id}`],
      ['POST', `/api/v1/providers/orgs/${id}/staff/invite`],
      ['GET', `/api/v1/providers/orgs/${id}/riders`],
      ['PATCH', `/api/v1/providers/orgs/${id}/riders/${id}`],
      ['GET', '/api/v1/admin/providers'],
      ['PATCH', `/api/v1/admin/catalog/${id}`],
      ['POST', `/api/v1/providers/orgs/${id}/capacity-windows`],
      ['POST', `/api/v1/bookings/${id}/reschedule-quote`],
      ['POST', `/api/v1/cod/${id}/discrepancy`],
      ['GET', `/api/v1/jobs/${id}`],
      ['POST', `/api/v1/jobs/${id}/evidence`],
      ['GET', `/api/v1/appointments/${id}`],
      ['POST', `/api/v1/appointments/${id}/reviews`],
      ['POST', `/api/v1/reviews/${id}/reply`],
      ['POST', '/api/v1/pharmacy/quote-requests'],
      ['POST', `/api/v1/pharmacy/orders/${id}/substitute`],
      ['POST', `/api/v1/pharmacy/orders/${id}/substitute/respond`],
      ['GET', '/api/v1/pharmacy/refill-reminders'],
      ['POST', '/api/v1/pharmacy/refill-reminders'],
      ['PATCH', `/api/v1/pharmacy/refill-reminders/${id}`],
      ['GET', `/api/v1/lab/orders/${id}/specimens`],
      ['GET', `/api/v1/trips/${id}`],
      ['POST', `/api/v1/admin/trips/${id}/fare-review`],
      ['POST', `/api/v1/admin/trips/${id}/reassign`],
      ['POST', `/api/v1/sos/${id}/close`],
      ['POST', `/api/v1/admin/sos/${id}/escalate`],
      ['GET', '/api/v1/cases'],
      ['POST', `/api/v1/admin/cases/${id}/assign`],
      ['POST', `/api/v1/camps/${id}/registrations/${id}/cancel`],
      ['POST', '/api/v1/admin/reports/exports'],
      ['GET', `/api/v1/admin/reports/exports/${id}`],
      ['GET', '/api/v1/admin/users'],
      ['GET', '/api/v1/admin/riders'],
      ['GET', '/api/v1/admin/trips'],
      ['GET', '/api/v1/admin/sos'],
    ];

    for (const [method, path] of routes) {
      const hasBody = method === 'POST' || method === 'PATCH';
      const res = await fetch(`http://127.0.0.1:${port}${path}`, {
        method,
        ...(hasBody ? { headers: { 'Content-Type': 'application/json' }, body: '{}' } : {}),
      });
      assert.equal(res.status, 401, `${method} ${path} must return 401`);
    }
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});

test('POST /api/v1/auth/password/forgot returns 501 NOT_CONFIGURED without an OTP adapter', async () => {
  const { createApp } = await import('../dist/app.js');
  const server = http.createServer(createApp());
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    const port = server.address().port;
    const res = await fetch(`http://127.0.0.1:${port}/api/v1/auth/password/forgot`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ context: 'admin', loginId: 'admin@example.com' }),
    });
    assert.equal(res.status, 501);
    const body = await res.json();
    assert.equal(body.code, 'NOT_CONFIGURED');
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});

test('escapeCsvCell neutralizes formula injection and escapes quotes', async () => {
  const { escapeCsvCell } = await import('../dist/modules/ops/ops.routes.js');
  assert.equal(escapeCsvCell('=SUM(A1:A2)'), `'=SUM(A1:A2)`);
  assert.equal(escapeCsvCell('hello "world"'), `"hello ""world"""`);
  assert.equal(escapeCsvCell(null), '');
});
