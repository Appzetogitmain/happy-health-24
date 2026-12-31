import mongoose, { Schema, type InferSchemaType, type Model } from 'mongoose';
import { ACTOR_CONTEXTS } from '../../shared/contracts.js';

export const JOB_TYPES = [
  'pharmacy_delivery',
  'lab_collection',
  'doctor_visit',
  'ambulance_trip',
] as const;
export type JobType = (typeof JOB_TYPES)[number];

const stageEvidenceSchema = new Schema(
  {
    stageId: { type: String, required: true, trim: true },
    kind: { type: String, enum: ['checklist', 'barcode', 'photo', 'vitals', 'cash'], required: true },
    value: { type: Schema.Types.Mixed, required: true },
    unit: { type: String, default: null },
    recordedBy: { type: Schema.Types.ObjectId, ref: 'Account', required: true },
    recordedAt: { type: Date, required: true },
  },
  { _id: false },
);

const jobSchema = new Schema(
  {
    bookingId: { type: Schema.Types.ObjectId, ref: 'Booking', required: true },
    organizationId: { type: Schema.Types.ObjectId, ref: 'ProviderOrg', required: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch', required: true },
    jobType: { type: String, enum: JOB_TYPES, required: true },
    status: {
      type: String,
      enum: ['offered', 'accepted', 'in_progress', 'completed', 'declined', 'expired', 'reassigned', 'cancelled'],
      default: 'offered',
      required: true,
    },
    assignedWorkerId: { type: Schema.Types.ObjectId, ref: 'Account', default: null },
    vehicleId: { type: Schema.Types.ObjectId, ref: 'Vehicle', default: null },
    assignmentVersion: { type: Number, default: 1, required: true },
    currentStageId: { type: String, default: 'assigned', required: true },
    stageEvidence: { type: [stageEvidenceSchema], default: [] },
    codAmountMinor: { type: Number, default: 0, min: 0, required: true },
    codCollectedMinor: { type: Number, default: 0, min: 0, required: true },
    offerExpiresAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'jobs' },
);

jobSchema.index({ bookingId: 1, status: 1 });
jobSchema.index({ assignedWorkerId: 1, status: 1 });
jobSchema.index({ organizationId: 1, branchId: 1, status: 1 });

export type JobDocument = InferSchemaType<typeof jobSchema> & { _id: mongoose.Types.ObjectId };

export const Job: Model<JobDocument> =
  (mongoose.models.Job as Model<JobDocument> | undefined) ??
  mongoose.model<JobDocument>('Job', jobSchema);

const handshakeChallengeSchema = new Schema(
  {
    jobId: { type: Schema.Types.ObjectId, ref: 'Job', required: true },
    bookingId: { type: Schema.Types.ObjectId, ref: 'Booking', required: true },
    stageId: { type: String, required: true, trim: true },
    assignmentVersion: { type: Number, required: true },
    issuerContext: { type: String, enum: ACTOR_CONTEXTS, required: true },
    holderAccountId: { type: Schema.Types.ObjectId, ref: 'Account', required: true },
    verifierContext: { type: String, enum: ['partner', 'rider'], required: true },
    codeHash: { type: String, required: true, select: false },
    status: { type: String, enum: ['pending', 'consumed', 'invalidated'], default: 'pending', required: true },
    attempts: { type: Number, default: 0, required: true },
    maxAttempts: { type: Number, default: 5, required: true },
    expiresAt: { type: Date, required: true },
    consumedAt: { type: Date, default: null },
    createdAt: { type: Date, required: true },
  },
  { collection: 'handshake_challenges', versionKey: false },
);

handshakeChallengeSchema.index({ jobId: 1, stageId: 1, assignmentVersion: 1, status: 1 });

export type HandshakeChallengeDocument = InferSchemaType<typeof handshakeChallengeSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const HandshakeChallenge: Model<HandshakeChallengeDocument> =
  (mongoose.models.HandshakeChallenge as Model<HandshakeChallengeDocument> | undefined) ??
  mongoose.model<HandshakeChallengeDocument>('HandshakeChallenge', handshakeChallengeSchema);

const notificationInboxSchema = new Schema(
  {
    recipientAccountId: { type: Schema.Types.ObjectId, ref: 'Account', required: true },
    title: { type: String, required: true, trim: true },
    body: { type: String, required: true, trim: true },
    type: { type: String, required: true, trim: true },
    entityType: { type: String, default: null },
    entityId: { type: String, default: null },
    eventId: { type: String, default: undefined },
    readAt: { type: Date, default: null },
    createdAt: { type: Date, required: true },
  },
  { collection: 'notification_inbox', versionKey: false },
);

notificationInboxSchema.index({ recipientAccountId: 1, readAt: 1, createdAt: -1 });
notificationInboxSchema.index(
  { recipientAccountId: 1, eventId: 1 },
  { unique: true, partialFilterExpression: { eventId: { $type: 'string' } } },
);

export type NotificationInboxDocument = InferSchemaType<typeof notificationInboxSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const NotificationInbox: Model<NotificationInboxDocument> =
  (mongoose.models.NotificationInbox as Model<NotificationInboxDocument> | undefined) ??
  mongoose.model<NotificationInboxDocument>('NotificationInbox', notificationInboxSchema);
