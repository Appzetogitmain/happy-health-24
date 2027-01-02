import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { requestContext } from './middleware/requestContext.js';
import bookingRoutes from './modules/bookings/bookings.routes.js';
import financeRoutes from './modules/finance/finance.routes.js';
import identityRoutes from './modules/identity/identity.routes.js';
import jobRoutes from './modules/jobs/jobs.routes.js';
import opsRoutes from './modules/ops/ops.routes.js';
import patientRoutes from './modules/patients/patients.routes.js';
import platformRoutes from './modules/platform/platform.routes.js';
import trackingRoutes from './modules/platform/tracking.routes.js';
import providerRoutes from './modules/providers/providers.routes.js';
import serviceFormRoutes from './modules/providers/serviceForms.routes.js';
import recordRoutes from './modules/records/records.routes.js';
import serviceRoutes from './modules/services/services.routes.js';
import healthRoutes from './modules/system/health.routes.js';

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  if (env.TRUST_PROXY > 0) {
    app.set('trust proxy', env.TRUST_PROXY);
  }
  app.use(requestContext);
  app.use(helmet());
  app.use(
    cors({
      origin: env.corsOrigins,
      credentials: true,
    }),
  );
  app.use(
    express.json({
      limit: '15mb',
      verify: (req, _res, buf) => {
        (req as express.Request & { rawBody?: Buffer }).rawBody = buf;
      },
    }),
  );
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser());

  app.get('/', (_req, res) => {
    res.json({
      service: 'Happy Health 24 API',
      health: '/api/v1/health',
      config: '/api/v1/platform/config',
    });
  });

  app.use('/api/v1/health', healthRoutes);
  app.use('/api/v1/platform', platformRoutes);
  app.use('/api/v1', trackingRoutes);
  app.use('/api/v1', identityRoutes);
  app.use('/api/v1', patientRoutes);
  app.use('/api/v1', recordRoutes);
  app.use('/api/v1', providerRoutes);
  app.use('/api/v1', serviceFormRoutes);
  app.use('/api/v1', bookingRoutes);
  app.use('/api/v1', financeRoutes);
  app.use('/api/v1', jobRoutes);
  app.use('/api/v1', serviceRoutes);
  app.use('/api/v1', opsRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
