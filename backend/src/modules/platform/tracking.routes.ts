import { Router } from 'express';
import { z } from 'zod';
import { HttpError } from '../../middleware/errorHandler.js';
import { getValidated, validate } from '../../middleware/validate.js';
import { objectIdSchema } from '../../shared/contracts.js';
import { assertOrgMember, getAuth, requireAuth } from '../identity/auth.middleware.js';
import { Job } from '../jobs/jobs.model.js';
import { AmbulanceTrip } from '../services/services.model.js';
import { isFirebaseConfigured, removeRtdbTracking, writeRtdbTracking } from './firebase.js';
import { getRoadDistance, readGoogleMapsKey } from './maps.js';

const router = Router();

// Efficient Maps API caching: call Distance Matrix only after >= 250m movement or >= 90s elapsed.
const MIN_ETA_REFRESH_METERS = 250;
const MIN_ETA_REFRESH_MS = 90_000;
const etaCache = new Map<
  string,
  { lat: number; lng: number; distanceMeters: number; durationSeconds: number; updatedAtMs: number }
>();

export function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6_371_000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

const locationSchema = {
  body: z.object({
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
    heading: z.number().min(0).max(360).optional(),
    speedMps: z.number().min(0).max(100).optional(),
    bookingId: objectIdSchema.optional(),
    tripId: objectIdSchema.optional(),
    jobId: objectIdSchema.optional(),
    destLat: z.number().min(-90).max(90).optional(),
    destLng: z.number().min(-180).max(180).optional(),
  }),
};

router.post('/rider/location', requireAuth(['rider']), validate(locationSchema), async (_req, res) => {
  if (!isFirebaseConfigured()) {
    throw new HttpError(501, 'Firebase Realtime Database is not configured', undefined, 'NOT_CONFIGURED');
  }
  const auth = getAuth(res);
  const { body } = getValidated<typeof locationSchema>(res);

  let targetBookingId = body.bookingId ?? null;
  let destCoords: [number, number] | null =
    body.destLng !== undefined && body.destLat !== undefined ? [body.destLng, body.destLat] : null;

  if (body.tripId) {
    const trip = await AmbulanceTrip.findOne({ _id: body.tripId, driverAccountId: auth.accountId }).lean();
    if (!trip) throw new HttpError(403, 'Trip is not assigned to this driver', undefined, 'FORBIDDEN');
    targetBookingId = trip.bookingId.toString();
    if (!destCoords && trip.dropCoordinates?.length === 2) {
      destCoords = [trip.dropCoordinates[0]!, trip.dropCoordinates[1]!];
    }
  } else if (body.jobId) {
    const job = await Job.findOne({ _id: body.jobId, assignedWorkerId: auth.accountId }).lean();
    if (!job) throw new HttpError(403, 'Job is not assigned to this rider', undefined, 'FORBIDDEN');
    targetBookingId = job.bookingId.toString();
  }

  let etaSeconds: number | null = null;
  let distanceMeters: number | null = null;
  const cacheKey = targetBookingId ?? auth.accountId;
  const mapsKey = readGoogleMapsKey();
  if (mapsKey && destCoords) {
    const cached = etaCache.get(cacheKey);
    const nowMs = Date.now();
    const moved = cached ? haversineMeters(cached.lat, cached.lng, body.lat, body.lng) : Infinity;
    const stale = !cached || nowMs - cached.updatedAtMs >= MIN_ETA_REFRESH_MS;
    if (!cached || (moved >= MIN_ETA_REFRESH_METERS && stale)) {
      const road = await getRoadDistance(mapsKey, [body.lng, body.lat], destCoords).catch(() => null);
      if (road) {
        etaCache.set(cacheKey, {
          lat: body.lat,
          lng: body.lng,
          distanceMeters: road.distanceMeters,
          durationSeconds: road.durationSeconds,
          updatedAtMs: nowMs,
        });
        etaSeconds = road.durationSeconds;
        distanceMeters = road.distanceMeters;
      }
    } else if (cached) {
      etaSeconds = cached.durationSeconds;
      distanceMeters = cached.distanceMeters;
    }
  }

  const record = {
    riderId: auth.accountId,
    lat: body.lat,
    lng: body.lng,
    heading: body.heading ?? null,
    speedMps: body.speedMps ?? null,
    distanceMeters,
    etaSeconds,
    updatedAt: new Date().toISOString(),
  };

  await writeRtdbTracking(`rider_locations/${auth.accountId}`, record);
  if (targetBookingId) {
    await writeRtdbTracking(`live_tracking/${targetBookingId}`, record);
  }

  res.status(200).json({ ok: true, trackingKey: targetBookingId, etaSeconds, distanceMeters });
});

router.delete('/rider/location/:bookingId', requireAuth(['rider', 'partner', 'admin']), async (req, res) => {
  const auth = getAuth(res);
  const bookingId = objectIdSchema.parse(req.params.bookingId);
  if (auth.context === 'rider') {
    const assigned =
      (await AmbulanceTrip.exists({ bookingId, driverAccountId: auth.accountId })) ||
      (await Job.exists({ bookingId, assignedWorkerId: auth.accountId }));
    if (!assigned) throw new HttpError(403, 'Not assigned to this booking', undefined, 'FORBIDDEN');
  } else if (auth.context === 'partner') {
    const job = await Job.findOne({ bookingId }).select('organizationId').lean();
    if (job) await assertOrgMember(auth.accountId, job.organizationId.toString());
  }
  etaCache.delete(bookingId);
  await removeRtdbTracking(`live_tracking/${bookingId}`);
  res.status(200).json({ cleared: true });
});

export default router;
