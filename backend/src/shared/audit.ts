import crypto from 'node:crypto';
import mongoose, { Schema, type ClientSession, type InferSchemaType, type Model } from 'mongoose';
import { now } from './clock.js';
import { ACTOR_CONTEXTS, type ActorContext } from './contracts.js';

const auditLogSchema = new Schema(
  {
    actorId: { type: String, required: true, trim: true },
    actorContext: { type: String, enum: ACTOR_CONTEXTS, required: true },
    action: { type: String, required: true, trim: true },
    targetType: { type: String, required: true, trim: true },
    targetId: { type: String, required: true, trim: true },
    reason: { type: String, default: '', trim: true },
    requestId: { type: String, default: 'unknown', trim: true },
    metadata: { type: Schema.Types.Mixed, default: {} },
    occurredAt: { type: Date, required: true },
  },
  {
    collection: 'audit_logs',
    versionKey: false,
  },
);

auditLogSchema.index({ targetType: 1, targetId: 1, occurredAt: -1 });
auditLogSchema.index({ actorId: 1, occurredAt: -1 });

export type AuditLogDocument = InferSchemaType<typeof auditLogSchema>;

export const AuditLog: Model<AuditLogDocument> =
  (mongoose.models.AuditLog as Model<AuditLogDocument> | undefined) ??
  mongoose.model<AuditLogDocument>('AuditLog', auditLogSchema);

const outboxEventSchema = new Schema(
  {
    eventId: { type: String, required: true, unique: true, trim: true },
    type: { type: String, required: true, trim: true },
    aggregateType: { type: String, required: true, trim: true },
    aggregateId: { type: String, required: true, trim: true },
    aggregateVersion: { type: Number, required: true, min: 1 },
    payload: { type: Schema.Types.Mixed, required: true },
    status: {
      type: String,
      enum: ['pending', 'processing', 'processed', 'failed'],
      default: 'pending',
      required: true,
    },
    attempts: { type: Number, default: 0, required: true },
    availableAt: { type: Date, required: true },
    lockedAt: { type: Date, default: null },
    lastError: { type: String, default: null },
    createdAt: { type: Date, required: true },
  },
  {
    collection: 'outbox_events',
    versionKey: false,
  },
);

outboxEventSchema.index({ status: 1, availableAt: 1, _id: 1 });
outboxEventSchema.index({ aggregateType: 1, aggregateId: 1, aggregateVersion: 1 });

export type OutboxEventDocument = InferSchemaType<typeof outboxEventSchema>;

export const OutboxEvent: Model<OutboxEventDocument> =
  (mongoose.models.OutboxEvent as Model<OutboxEventDocument> | undefined) ??
  mongoose.model<OutboxEventDocument>('OutboxEvent', outboxEventSchema);

export type AuditInput = {
  actorId: string;
  actorContext: ActorContext;
  action: string;
  targetType: string;
  targetId: string;
  reason?: string;
  requestId?: string;
  metadata?: Record<string, unknown>;
};

export async function recordAudit(input: AuditInput, session?: ClientSession): Promise<void> {
  await AuditLog.create(
    [
      {
        actorId: input.actorId,
        actorContext: input.actorContext,
        action: input.action,
        targetType: input.targetType,
        targetId: input.targetId,
        reason: input.reason ?? '',
        requestId: input.requestId ?? 'unknown',
        metadata: input.metadata ?? {},
        occurredAt: now(),
      },
    ],
    session ? { session } : undefined,
  );
}

export type OutboxInput = {
  eventId?: string;
  type: string;
  aggregateType: string;
  aggregateId: string;
  aggregateVersion: number;
  payload: Record<string, unknown>;
  availableAt?: Date;
};

export async function enqueueOutbox(input: OutboxInput, session?: ClientSession): Promise<string> {
  const eventId = input.eventId ?? crypto.randomUUID();
  const timestamp = now();
  await OutboxEvent.create(
    [
      {
        eventId,
        type: input.type,
        aggregateType: input.aggregateType,
        aggregateId: input.aggregateId,
        aggregateVersion: input.aggregateVersion,
        payload: input.payload,
        status: 'pending',
        attempts: 0,
        availableAt: input.availableAt ?? timestamp,
        createdAt: timestamp,
      },
    ],
    session ? { session } : undefined,
  );
  return eventId;
}
