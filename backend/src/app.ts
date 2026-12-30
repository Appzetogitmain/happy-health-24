import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import platformRoutes from './modules/platform/platform.routes.js';
import healthRoutes from './modules/system/health.routes.js';

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(
    cors({
      origin: env.corsOrigins,
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser());

  if (env.NODE_ENV !== 'test') {
    app.use(morgan(env.NODE_ENV === 'production' ? 'combined' : 'dev'));
  }

  app.get('/', (_req, res) => {
    res.json({
      service: 'Happy Health 24 API',
      health: '/api/v1/health',
      config: '/api/v1/platform/config',
    });
  });

  app.use('/api/v1/health', healthRoutes);
  app.use('/api/v1/platform', platformRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
