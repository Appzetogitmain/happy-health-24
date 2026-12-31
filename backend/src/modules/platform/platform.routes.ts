import { Router } from 'express';
import { getDatabaseState } from '../../config/db.js';
import { env } from '../../config/env.js';
import { HttpError } from '../../middleware/errorHandler.js';
import { INITIAL_CATEGORIES } from '../../shared/contracts.js';
import { readRazorpayConfig } from '../finance/razorpay.js';
import { requireAuth } from '../identity/auth.middleware.js';
import { isOtpDeliveryConfigured } from '../identity/otp.js';
import { isFirebaseConfigured } from './firebase.js';
import { geocodeAddress, getRoadDistance, readGoogleMapsKey } from './maps.js';
import { PlatformSetting } from './platform.model.js';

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
    capabilities: {
      initialCategories: [...INITIAL_CATEGORIES],
      authMethods: {
        patient: 'otp_6',
        partner: 'otp_6',
        rider: 'credentials',
        admin: 'credentials',
      },
      integrations: {
        otpDelivery: isOtpDeliveryConfigured() ? 'active' : 'unconfigured',
        payments: readRazorpayConfig() ? 'active' : 'unconfigured',
        fileStorage: 'active',
        maps: readGoogleMapsKey() ? 'active' : 'unconfigured',
        pushNotifications: isFirebaseConfigured() ? 'active' : 'unconfigured',
        realtimeTracking: isFirebaseConfigured() ? 'active' : 'unconfigured',
      },
    },
    source,
  });
});

router.get('/maps/geocode', requireAuth(), async (req, res) => {
  const apiKey = readGoogleMapsKey();
  if (!apiKey) {
    throw new HttpError(501, 'Google Maps API is not configured', undefined, 'NOT_CONFIGURED');
  }
  const address = typeof req.query.address === 'string' ? req.query.address.trim() : '';
  if (address.length < 3) {
    throw new HttpError(400, 'address query parameter is required', undefined, 'VALIDATION_FAILED');
  }
  const result = await geocodeAddress(apiKey, address);
  res.status(200).json({ result });
});

router.get('/maps/distance', requireAuth(), async (req, res) => {
  const apiKey = readGoogleMapsKey();
  if (!apiKey) {
    throw new HttpError(501, 'Google Maps API is not configured', undefined, 'NOT_CONFIGURED');
  }
  const parsePair = (raw: unknown): [number, number] | null => {
    if (typeof raw !== 'string') return null;
    const parts = raw.split(',').map(Number);
    if (parts.length !== 2 || !parts.every(Number.isFinite)) return null;
    return [parts[0]!, parts[1]!];
  };
  const origin = parsePair(req.query.origin);
  const destination = parsePair(req.query.destination);
  if (!origin || !destination) {
    throw new HttpError(400, 'origin and destination (lng,lat) are required', undefined, 'VALIDATION_FAILED');
  }
  const result = await getRoadDistance(apiKey, origin, destination);
  res.status(200).json({ result });
});

export default router;
