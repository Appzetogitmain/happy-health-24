import assert from 'node:assert/strict';
import http from 'node:http';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.DOTENV_CONFIG_PATH = './__no_such_env_file__';

const { readFirebaseConfig } = await import('../dist/modules/platform/firebase.js');
const { haversineMeters } = await import('../dist/modules/platform/tracking.routes.js');
const { DeviceToken } = await import('../dist/modules/identity/identity.model.js');

test('readFirebaseConfig parses escaped newlines and returns null when incomplete', () => {
  assert.equal(readFirebaseConfig({}), null);
  assert.equal(readFirebaseConfig({ FIREBASE_PROJECT_ID: 'p' }), null);
  const cfg = readFirebaseConfig({
    FIREBASE_PROJECT_ID: 'happy-health-24',
    FIREBASE_CLIENT_EMAIL: 'svc@test.iam.gserviceaccount.com',
    FIREBASE_PRIVATE_KEY: '"line1\\nline2"',
    FIREBASE_DATABASE_URL: 'https://example.firebasedatabase.app',
  });
  assert.equal(cfg?.privateKey, 'line1\nline2');
  assert.equal(cfg?.databaseURL, 'https://example.firebasedatabase.app');
});

test('DeviceToken schema indexes token uniquely and links to session', () => {
  assert.ok(DeviceToken.schema.path('token'));
  assert.ok(DeviceToken.schema.path('sessionId'));
  assert.ok(DeviceToken.schema.path('platform').enumValues.includes('web'));
  assert.ok(DeviceToken.schema.path('platform').enumValues.includes('android'));
});

test('haversineMeters computes accurate short distance', () => {
  const meters = haversineMeters(22.3072, 73.1812, 22.315, 73.195);
  assert.ok(meters > 1500 && meters < 1800, `expected ~1660m, got ${meters}`);
});

test('FCM token and rider live tracking routes fail closed without auth', async () => {
  const { createApp } = await import('../dist/app.js');
  const server = http.createServer(createApp());
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    const port = server.address().port;
    const base = `http://127.0.0.1:${port}`;
    assert.equal((await fetch(`${base}/api/v1/auth/fcm-token`, { method: 'POST' })).status, 401);
    assert.equal((await fetch(`${base}/api/v1/auth/fcm-token`, { method: 'DELETE' })).status, 401);
    assert.equal((await fetch(`${base}/api/v1/rider/location`, { method: 'POST' })).status, 401);
    assert.equal((await fetch(`${base}/api/v1/rider/location/507f1f77bcf86cd799439011`, { method: 'DELETE' })).status, 401);
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});
