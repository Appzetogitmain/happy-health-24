import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, test } from 'node:test';
import { z } from 'zod';

process.env.NODE_ENV = 'test';
process.env.DOTENV_CONFIG_PATH = './__no_such_env_file__';

const { createApp } = await import('../dist/app.js');
const { validate } = await import('../dist/middleware/validate.js');
const { buildCursorPage } = await import('../dist/shared/contracts.js');
const { redactForLog } = await import('../dist/middleware/requestContext.js');

let server;
let baseUrl;

before(async () => {
  const app = createApp();
  server = http.createServer(app);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  baseUrl = `http://127.0.0.1:${addr.port}`;
});

after(async () => {
  if (server) {
    await new Promise(resolve => server.close(resolve));
  }
});

test('health, readiness, and safe platform config respond with request ID', async () => {
  const health = await fetch(`${baseUrl}/api/v1/health`, {
    headers: { 'x-request-id': 'req-check-1' },
  });
  assert.equal(health.status, 200);
  assert.equal(health.headers.get('x-request-id'), 'req-check-1');
  const healthBody = await health.json();
  assert.equal(healthBody.status, 'degraded');

  const ready = await fetch(`${baseUrl}/api/v1/health/ready`);
  assert.equal(ready.status, 503);

  const config = await fetch(`${baseUrl}/api/v1/platform/config`);
  assert.equal(config.status, 200);
  const configBody = await config.json();
  assert.equal(configBody.name, 'Happy Health 24');
  assert.equal(configBody.source, 'env');
  assert.deepEqual(configBody.capabilities.initialCategories, [
    'doctor',
    'pharmacy',
    'laboratory',
    'ambulance',
  ]);
  assert.equal(configBody.capabilities.integrations.otpDelivery, 'unconfigured');
  assert.equal(configBody.capabilities.integrations.payments, 'unconfigured');
});

test('malformed JSON and unknown routes return structured error codes', async () => {
  const badJson = await fetch(`${baseUrl}/api/v1/platform/config`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{bad',
  });
  assert.equal(badJson.status, 400);
  const badBody = await badJson.json();
  assert.equal(badBody.code, 'MALFORMED_JSON');
  assert.ok(badBody.requestId);

  const notFound = await fetch(`${baseUrl}/api/v1/nope`);
  assert.equal(notFound.status, 404);
  const nfBody = await notFound.json();
  assert.equal(nfBody.code, 'NOT_FOUND');
  assert.ok(nfBody.requestId);
});

test('validation middleware returns VALIDATION_FAILED without echoing submitted values', async () => {
  const express = (await import('express')).default;
  const { errorHandler } = await import('../dist/middleware/errorHandler.js');
  const { requestContext } = await import('../dist/middleware/requestContext.js');
  const sub = express();
  sub.use(requestContext);
  sub.use(express.json());
  sub.post(
    '/check',
    validate({ body: z.object({ phone: z.string().regex(/^\d{10}$/) }) }),
    (_req, res) => res.json({ ok: true }),
  );
  sub.use(errorHandler);
  const subServer = http.createServer(sub);
  await new Promise(resolve => subServer.listen(0, '127.0.0.1', resolve));
  try {
    const port = subServer.address().port;
    const res = await fetch(`http://127.0.0.1:${port}/check`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: 'SUPER_SECRET_BAD_VALUE' }),
    });
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.equal(body.code, 'VALIDATION_FAILED');
    assert.equal(JSON.stringify(body).includes('SUPER_SECRET_BAD_VALUE'), false);
  } finally {
    await new Promise(resolve => subServer.close(resolve));
  }

  const redacted = redactForLog({ password: 'secret', otp: '123456', nested: { token: 'abc', ok: 1 } });
  assert.equal(redacted.password, '[REDACTED]');
  assert.equal(redacted.otp, '[REDACTED]');
  assert.equal(redacted.nested.token, '[REDACTED]');
  assert.equal(redacted.nested.ok, 1);

  const page = buildCursorPage([{ id: '1' }, { id: '2' }, { id: '3' }], 2, x => x.id);
  assert.equal(page.hasMore, true);
  assert.equal(page.items.length, 2);
  assert.equal(page.nextCursor, '2');
});
