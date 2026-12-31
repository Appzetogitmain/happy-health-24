import { Router } from 'express';
import { getDatabaseState } from '../../config/db.js';
import { env } from '../../config/env.js';

const router = Router();

router.get('/', (_req, res) => {
  const dbState = getDatabaseState();
  const isHealthy = dbState === 'connected';

  res.status(200).json({
    status: isHealthy ? 'ok' : 'degraded',
    service: 'happyhealth24-backend',
    version: '0.1.0',
    environment: env.NODE_ENV,
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
    database: {
      state: dbState,
    },
  });
});

router.get('/ready', (_req, res) => {
  const dbState = getDatabaseState();
  const ready = dbState === 'connected';

  res.status(ready ? 200 : 503).json({
    ready,
    database: { state: dbState },
    timestamp: new Date().toISOString(),
  });
});

export default router;
