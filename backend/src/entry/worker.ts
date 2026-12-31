import type mongoose from 'mongoose';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { OutboxEvent } from '../shared/audit.js';
import { now } from '../shared/clock.js';
import { Booking, BookingQuote } from '../modules/bookings/bookings.model.js';
import { OrgMembership } from '../modules/identity/identity.model.js';
import { Job, NotificationInbox } from '../modules/jobs/jobs.model.js';
import { sendPushToAccounts } from '../modules/jobs/push.js';
import { Branch, ProviderOrg, ServiceEnrollment } from '../modules/providers/providers.model.js';
import { RecordGrant } from '../modules/records/records.model.js';
import { PharmacyQuote, SosIncident } from '../modules/services/services.model.js';
import { Account } from '../modules/identity/identity.model.js';

async function notifyOnce(
  entries: Array<{
    recipientAccountId: mongoose.Types.ObjectId;
    eventId: string;
    title: string;
    body: string;
    type: string;
    entityType: string;
    entityId: string;
  }>,
  createdAt: Date,
) {
  for (const entry of entries) {
    try {
      await NotificationInbox.updateOne(
        { recipientAccountId: entry.recipientAccountId, eventId: entry.eventId },
        {
          $setOnInsert: {
            title: entry.title,
            body: entry.body,
            type: entry.type,
            entityType: entry.entityType,
            entityId: entry.entityId,
            readAt: null,
            createdAt,
          },
        },
        { upsert: true },
      );
    } catch {
      // duplicate key on concurrent worker retry is safe to ignore
    }
  }
}

export async function handleOutboxEvent(event: {
  eventId: string;
  type: string;
  aggregateType: string;
  aggregateId: string;
  payload?: unknown;
}): Promise<number> {
  const createdAt = now();
  const payload = (event.payload ?? {}) as Record<string, unknown>;

  if (event.type === 'booking.created' || event.type === 'booking.cancelled') {
    const booking = await Booking.findById(event.aggregateId).lean();
    if (!booking) return 0;
    const members = await OrgMembership.find({
      organizationId: booking.organizationId,
      role: { $in: ['owner', 'manager', 'practitioner', 'pharmacist', 'lab_staff'] },
      status: 'active',
    })
      .select('accountId')
      .lean();
    const isCancel = event.type === 'booking.cancelled';
    const recipients = [
      ...members.map(m => m.accountId),
      booking.bookerAccountId,
    ];
    const title = isCancel ? `Booking cancelled: ${booking.displayRef}` : `New ${booking.category} booking: ${booking.displayRef}`;
    const body = isCancel
      ? `Booking ${booking.displayRef} was cancelled.`
      : `Booking ${booking.displayRef} (${booking.category}) is confirmed.`;
    await notifyOnce(
      recipients.map(recipientAccountId => ({
        recipientAccountId,
        eventId: event.eventId,
        title,
        body,
        type: event.type,
        entityType: 'booking',
        entityId: booking._id.toString(),
      })),
      createdAt,
    );
    await sendPushToAccounts(recipients, {
      title,
      body,
      data: { type: event.type, entityType: 'booking', entityId: booking._id.toString(), category: booking.category },
    });
    return recipients.length;
  }

  if (event.type === 'job.assigned') {
    const job = await Job.findById(event.aggregateId).lean();
    if (!job || !job.assignedWorkerId) return 0;
    const booking = await Booking.findById(job.bookingId).select('bookerAccountId displayRef').lean();
    const recipients = [job.assignedWorkerId, ...(booking ? [booking.bookerAccountId] : [])];
    const title = 'Job assigned';
    const body = booking ? `Assigned to ${job.jobType} for ${booking.displayRef}.` : `Assigned to ${job.jobType}.`;
    await notifyOnce(
      recipients.map(recipientAccountId => ({
        recipientAccountId,
        eventId: event.eventId,
        title,
        body,
        type: event.type,
        entityType: 'job',
        entityId: job._id.toString(),
      })),
      createdAt,
    );
    await sendPushToAccounts(recipients, {
      title,
      body,
      data: { type: event.type, entityType: 'job', entityId: job._id.toString(), bookingId: job.bookingId.toString() },
    });
    return recipients.length;
  }

  // Broadcast unassigned immediate ambulance requests to ALL approved, active, online ambulance orgs.
  if (event.type === 'ambulance.dispatch') {
    const enrollments = await ServiceEnrollment.find({
      category: 'ambulance',
      verificationStatus: 'approved',
      suspended: false,
      online: true,
    })
      .select('organizationId branchId')
      .lean();
    if (enrollments.length === 0) return 0;
    const orgIds = [...new Set(enrollments.map(e => e.organizationId))];
    const branchIds = [...new Set(enrollments.map(e => e.branchId))];
    const [activeOrgs, onlineBranches] = await Promise.all([
      ProviderOrg.find({ _id: { $in: orgIds }, status: 'active' }).select('_id').lean(),
      Branch.find({ _id: { $in: branchIds }, online: true, suspended: false }).select('_id').lean(),
    ]);
    const activeOrgSet = new Set(activeOrgs.map(o => o._id.toString()));
    const onlineBranchSet = new Set(onlineBranches.map(b => b._id.toString()));
    const eligibleOrgIds = [
      ...new Set(
        enrollments
          .filter(e => activeOrgSet.has(e.organizationId.toString()) && onlineBranchSet.has(e.branchId.toString()))
          .map(e => e.organizationId),
      ),
    ];
    if (eligibleOrgIds.length === 0) return 0;
    const recipients = await OrgMembership.find({
      organizationId: { $in: eligibleOrgIds },
      role: { $in: ['owner', 'manager', 'staff'] },
      status: 'active',
    })
      .select('accountId')
      .lean();
    const title = 'Emergency ambulance request';
    const body = `New ambulance trip available${payload.displayRef ? ` (${String(payload.displayRef)})` : ''}. First eligible driver wins.`;
    await notifyOnce(
      recipients.map(m => ({
        recipientAccountId: m.accountId,
        eventId: event.eventId,
        title,
        body,
        type: 'ambulance.dispatch',
        entityType: 'ambulance_trip',
        entityId: event.aggregateId,
      })),
      createdAt,
    );
    await sendPushToAccounts(
      recipients.map(m => m.accountId),
      { title, body, data: { type: 'ambulance.dispatch', entityType: 'ambulance_trip', entityId: event.aggregateId } },
    );
    return recipients.length;
  }

  if (event.type === 'sos.opened' || event.type === 'sos.escalated') {
    const incident = await SosIncident.findById(event.aggregateId).lean();
    if (!incident) return 0;
    const recipientIds = incident.recipients.map(r => r.accountId);
    const admins = event.type === 'sos.escalated'
      ? await Account.find({ context: 'admin', status: 'active' }).select('_id').lean()
      : [];
    const allIds = [...recipientIds, ...admins.map(a => a._id)];
    await sendPushToAccounts(allIds, {
      title: event.type === 'sos.escalated' ? 'SOS escalated' : 'Family SOS alert',
      body: 'An emergency SOS alert was triggered. Open Happy Health 24 immediately.',
      data: { type: event.type, entityType: 'sos_incident', entityId: event.aggregateId },
    });
    return allIds.length;
  }

  return 0;
}

export const WORKER_MAX_ATTEMPTS = 5;
export const WORKER_LEASE_MS = 30_000;
export const WORKER_POLL_MS = 2_000;

export function computeBackoffMs(attempts: number): number {
  const base = Math.min(60_000 * 15, 1_000 * 2 ** Math.min(attempts, 10));
  return base;
}

export async function processNextOutboxBatch(batchSize = 20): Promise<number> {
  let processed = 0;
  for (let i = 0; i < batchSize; i++) {
    const current = now();
    const staleLeaseCutoff = new Date(current.getTime() - WORKER_LEASE_MS);

    // Atomic lease claim with stale-lock recovery after worker crash.
    const event = await OutboxEvent.findOneAndUpdate(
      {
        $or: [
          { status: 'pending', availableAt: { $lte: current } },
          { status: 'processing', lockedAt: { $lte: staleLeaseCutoff } },
        ],
      },
      {
        $set: { status: 'processing', lockedAt: current },
        $inc: { attempts: 1 },
      },
      { sort: { availableAt: 1, _id: 1 }, new: true },
    );

    if (!event) break;

    try {
      await handleOutboxEvent(event);
      await OutboxEvent.updateOne(
        { _id: event._id },
        { $set: { status: 'processed', lockedAt: null, lastError: null } },
      );
      processed += 1;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const terminal = event.attempts >= WORKER_MAX_ATTEMPTS;
      await OutboxEvent.updateOne(
        { _id: event._id },
        {
          $set: {
            status: terminal ? 'failed' : 'pending',
            lockedAt: null,
            lastError: msg.slice(0, 500),
            availableAt: terminal ? current : new Date(current.getTime() + computeBackoffMs(event.attempts)),
          },
        },
      );
    }
  }
  return processed;
}

export async function runExpirySweeps(): Promise<{
  bookingQuotes: number;
  pharmacyQuotes: number;
  jobOffers: number;
  recordGrants: number;
}> {
  const current = now();
  const [bq, pq, jo, rg] = await Promise.all([
    BookingQuote.updateMany(
      { status: 'open', expiresAt: { $lte: current } },
      { $set: { status: 'expired' } },
    ),
    PharmacyQuote.updateMany(
      { status: 'open', validUntil: { $lte: current } },
      { $set: { status: 'expired' } },
    ),
    Job.updateMany(
      { status: 'offered', offerExpiresAt: { $ne: null, $lte: current } },
      { $set: { status: 'expired' }, $inc: { assignmentVersion: 1 } },
    ),
    RecordGrant.updateMany(
      { status: 'active', expiresAt: { $lte: current } },
      { $set: { status: 'expired' } },
    ),
  ]);
  return {
    bookingQuotes: bq.modifiedCount,
    pharmacyQuotes: pq.modifiedCount,
    jobOffers: jo.modifiedCount,
    recordGrants: rg.modifiedCount,
  };
}

const isCli =
  typeof process.argv[1] === 'string' &&
  (process.argv[1].endsWith('worker.js') || process.argv[1].endsWith('worker.ts'));

if (isCli) {
  let stopping = false;
  let lastSweepMs = 0;

  const stop = (signal: string) => {
    console.log(`[worker] Received ${signal}, draining...`);
    stopping = true;
  };
  process.on('SIGINT', () => stop('SIGINT'));
  process.on('SIGTERM', () => stop('SIGTERM'));

  connectDatabase()
    .then(async () => {
      console.log('[worker] Started outbox & expiry worker');
      while (!stopping) {
        const count = await processNextOutboxBatch();
        const nowMs = Date.now();
        if (nowMs - lastSweepMs >= 60_000) {
          lastSweepMs = nowMs;
          const swept = await runExpirySweeps();
          if (swept.bookingQuotes + swept.pharmacyQuotes + swept.jobOffers + swept.recordGrants > 0) {
            console.log(JSON.stringify({ ts: new Date().toISOString(), level: 'info', msg: 'expiry_sweep', ...swept }));
          }
        }
        if (count === 0) {
          await new Promise(resolve => setTimeout(resolve, WORKER_POLL_MS));
        }
      }
    })
    .finally(() => disconnectDatabase())
    .catch(err => {
      console.error('[worker] Fatal error:', err instanceof Error ? err.message : err);
      process.exitCode = 1;
    });
}
