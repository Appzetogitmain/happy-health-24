import assert from 'node:assert/strict';
import http from 'node:http';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.DOTENV_CONFIG_PATH = './__no_such_env_file__';

test('all newly patched IDOR/lifecycle endpoints fail closed with 401 when unauthenticated', async () => {
  const { createApp } = await import('../dist/app.js');
  const server = http.createServer(createApp());
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const id = '507f1f77bcf86cd799439011';
  try {
    const port = server.address().port;
    const routes = [
      ['POST', '/api/v1/cases'],
      ['POST', `/api/v1/jobs/${id}/handshakes`],
      ['POST', `/api/v1/handshakes/${id}/verify`],
      ['POST', '/api/v1/appointments'],
      ['POST', '/api/v1/pharmacy/orders'],
      ['POST', `/api/v1/pharmacy/orders/${id}/transition`],
      ['POST', `/api/v1/lab/orders/${id}/specimens`],
      ['POST', `/api/v1/lab/orders/${id}/transition`],
      ['POST', '/api/v1/trips'],
      ['POST', `/api/v1/rider/trips/${id}/accept`],
      ['POST', `/api/v1/trips/${id}/transition`],
      ['POST', `/api/v1/providers/orgs/${id}/riders`],
      ['POST', `/api/v1/providers/orgs/${id}/riders/${id}/revoke`],
      ['POST', '/api/v1/auth/password/change'],
    ];

    for (const [method, path] of routes) {
      const res = await fetch(`http://127.0.0.1:${port}${path}`, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      });
      assert.equal(res.status, 401, `${method} ${path} must return 401`);
    }
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});

test('bootstrapAdmin refuses to run without explicit email and strong password', async () => {
  const { spawnSync } = await import('node:child_process');
  const env = { ...process.env, DOTENV_CONFIG_PATH: './__no_such_env_file__' };
  delete env.BOOTSTRAP_ADMIN_EMAIL;
  delete env.BOOTSTRAP_ADMIN_PASSWORD;
  const result = spawnSync(process.execPath, ['dist/db/bootstrapAdmin.js'], {
    cwd: process.cwd(),
    env,
    encoding: 'utf8',
  });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /BOOTSTRAP_ADMIN_EMAIL/);
});
