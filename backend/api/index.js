import { createApp } from '../dist/app.js';
import { connectDatabase } from '../dist/config/db.js';
import { env } from '../dist/config/env.js';
import { bootstrapOtpAdapter, enableTestOtpSink } from '../dist/modules/identity/otp.js';

const liveOtp = bootstrapOtpAdapter();
if (!liveOtp && !env.isProduction && (env.ALLOW_TEST_AUTH_SINK || env.NODE_ENV === 'development')) {
  enableTestOtpSink();
}

const app = createApp();

export default async function handler(req, res) {
  try {
    await connectDatabase();
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[mongo] Connection failed: ${message}`);
    const url = typeof req.url === 'string' ? req.url : '';
    if (env.isProduction && !url.startsWith('/api/v1/health')) {
      res.statusCode = 503;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ error: 'Database unavailable', code: 'SERVICE_UNAVAILABLE' }));
      return;
    }
  }
  return app(req, res);
}
