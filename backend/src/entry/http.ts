import http from 'node:http';
import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { env } from '../config/env.js';
import { enableTestOtpSink } from '../modules/identity/otp.js';

async function bootstrap() {
  if (!env.isProduction && (env.ALLOW_TEST_AUTH_SINK || env.NODE_ENV === 'development')) {
    enableTestOtpSink();
    console.warn('[auth] Non-production OTP sink enabled (development default code: 123456)');
  }
  const app = createApp();
  const server = http.createServer(app);

  try {
    await connectDatabase();
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (env.NODE_ENV === 'production') {
      console.error(`[mongo] Failed to connect in production: ${message}`);
      process.exit(1);
    }
    console.warn(`[mongo] Could not connect on startup (${message}). Continuing in degraded mode.`);
  }

  server.listen(env.PORT, () => {
    console.log(`[api] Happy Health 24 backend listening on http://localhost:${env.PORT}`);
    console.log(`[api] Health check: http://localhost:${env.PORT}/api/v1/health`);
  });

  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) {
      return;
    }
    shuttingDown = true;
    console.log(`[api] Received ${signal}, shutting down...`);

    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });

    setTimeout(() => process.exit(1), 10_000).unref();
  };

  process.on('SIGINT', () => {
    void shutdown('SIGINT');
  });
  process.on('SIGTERM', () => {
    void shutdown('SIGTERM');
  });
}

void bootstrap();
