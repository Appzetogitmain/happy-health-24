import http from 'node:http';
import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase, getDatabaseState } from '../config/db.js';
import { env } from '../config/env.js';
import { readRazorpayConfig } from '../modules/finance/razorpay.js';
import { bootstrapOtpAdapter, enableTestOtpSink } from '../modules/identity/otp.js';
import { getFirebaseApp, readFirebaseConfig } from '../modules/platform/firebase.js';
import { readGoogleMapsKey } from '../modules/platform/maps.js';
import { getUploadRoot } from '../modules/records/storage.js';

function logServiceStatuses(liveOtp: 'smsindia' | null) {
  const dbState = getDatabaseState();
  const fbCfg = readFirebaseConfig();
  let fbStatus = 'not configured';
  if (fbCfg) {
    try {
      const app = getFirebaseApp();
      fbStatus = app
        ? `connected (FCM${fbCfg.databaseURL ? ' + RTDB' : ', no RTDB URL'})`
        : 'not configured';
    } catch (err) {
      fbStatus = `error (${err instanceof Error ? err.message : String(err)})`;
    }
  }
  const rzp = readRazorpayConfig();
  const rzpStatus = rzp
    ? `configured${rzp.webhookSecret ? ' (webhook ready)' : ' (no webhook secret)'}`
    : 'not configured';
  const otpStatus = liveOtp
    ? liveOtp
    : !env.isProduction && (env.ALLOW_TEST_AUTH_SINK || env.NODE_ENV === 'development')
      ? 'dev sink (123456)'
      : 'not configured';

  console.log('[services] Status:');
  console.log(`  - MongoDB:      ${dbState}`);
  console.log(`  - Firebase:     ${fbStatus}`);
  console.log(`  - OTP/SMS:      ${otpStatus}`);
  console.log(`  - Razorpay:     ${rzpStatus}`);
  console.log(`  - Google Maps:  ${readGoogleMapsKey() ? 'configured' : 'not configured'}`);
  console.log(`  - File Storage: local (${getUploadRoot()})`);
}

async function bootstrap() {
  const liveOtp = bootstrapOtpAdapter();
  if (liveOtp) {
    console.log(`[auth] OTP delivery enabled via ${liveOtp}`);
  } else if (!env.isProduction && (env.ALLOW_TEST_AUTH_SINK || env.NODE_ENV === 'development')) {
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

  logServiceStatuses(liveOtp);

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
