import { Router } from 'express';
import { getDatabaseState } from '../config/db.js';
import { env } from '../config/env.js';
import { PlatformSetting } from '../models/PlatformSetting.js';

const router = Router();

const LIVE_TRACKING_KEY = 'webLiveTrackingEnabled';

router.get('/config', async (_req, res) => {
  let webLiveTrackingEnabled = env.WEB_LIVE_TRACKING_ENABLED;
  let source: 'database' | 'env' = 'env';

  if (getDatabaseState() === 'connected') {
    const setting = await PlatformSetting.findOne({ key: LIVE_TRACKING_KEY }).lean();
    if (setting && typeof setting.value === 'boolean') {
      webLiveTrackingEnabled = setting.value;
      source = 'database';
    }
  }

  res.status(200).json({
    name: 'Happy Health 24',
    apiVersion: 'v1',
    features: {
      webLiveTrackingEnabled,
    },
    source,
  });
});

export default router;
