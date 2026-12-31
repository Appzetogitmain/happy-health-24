import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';

const baseEnv = { ...process.env };
delete baseEnv.MONGODB_URI;
delete baseEnv.CORS_ORIGIN;
baseEnv.DOTENV_CONFIG_PATH = './__no_such_env_file__';

function loadEnv(env) {
  return spawnSync(process.execPath, ['--input-type=module', '--eval', "import('./dist/config/env.js')"], {
    cwd: process.cwd(),
    env,
    encoding: 'utf8',
  });
}

test('production requires explicit database and CORS configuration', () => {
  const missing = loadEnv({ ...baseEnv, NODE_ENV: 'production' });
  assert.notEqual(missing.status, 0);
  assert.match(missing.stderr, /Production requires explicit MONGODB_URI and CORS_ORIGIN/);

  const blankOrigin = loadEnv({
    ...baseEnv,
    NODE_ENV: 'production',
    MONGODB_URI: 'mongodb://127.0.0.1:27017/happyhealth24',
    CORS_ORIGIN: ' ',
  });
  assert.notEqual(blankOrigin.status, 0);

  const configured = loadEnv({
    ...baseEnv,
    NODE_ENV: 'production',
    MONGODB_URI: 'mongodb://127.0.0.1:27017/happyhealth24',
    CORS_ORIGIN: 'https://example.com',
    OTP_HASH_SECRET: 'a'.repeat(32),
    HEALTH_DATA_ENCRYPTION_KEY: '0'.repeat(64),
  });
  assert.equal(configured.status, 0, configured.stderr);

  const missingEncryptionKey = loadEnv({
    ...baseEnv,
    NODE_ENV: 'production',
    MONGODB_URI: 'mongodb://127.0.0.1:27017/happyhealth24',
    CORS_ORIGIN: 'https://example.com',
    OTP_HASH_SECRET: 'a'.repeat(32),
  });
  assert.notEqual(missingEncryptionKey.status, 0);
  assert.match(missingEncryptionKey.stderr, /HEALTH_DATA_ENCRYPTION_KEY/);

  const missingOtpSecret = loadEnv({
    ...baseEnv,
    NODE_ENV: 'production',
    MONGODB_URI: 'mongodb://127.0.0.1:27017/happyhealth24',
    CORS_ORIGIN: 'https://example.com',
  });
  assert.notEqual(missingOtpSecret.status, 0);
  assert.match(missingOtpSecret.stderr, /OTP_HASH_SECRET/);

  const testSinkInProd = loadEnv({
    ...baseEnv,
    NODE_ENV: 'production',
    MONGODB_URI: 'mongodb://127.0.0.1:27017/happyhealth24',
    CORS_ORIGIN: 'https://example.com',
    OTP_HASH_SECRET: 'a'.repeat(32),
    ALLOW_TEST_AUTH_SINK: 'true',
  });
  assert.notEqual(testSinkInProd.status, 0);
  assert.match(testSinkInProd.stderr, /ALLOW_TEST_AUTH_SINK/);
});

test('development keeps local defaults', () => {
  const result = loadEnv({ ...baseEnv, NODE_ENV: 'development' });
  assert.equal(result.status, 0, result.stderr);
});
