import mongoose, { Schema, type InferSchemaType, type Model } from 'mongoose';
import { ACTOR_CONTEXTS } from '../../shared/contracts.js';

const attachmentSchema = new Schema(
  {
    ownerAccountId: { type: Schema.Types.ObjectId, ref: 'Account', required: true },
    patientId: { type: Schema.Types.ObjectId, ref: 'PatientProfile', default: null },
    purpose: {
      type: String,
      enum: ['prescription', 'lab_report', 'scan', 'kyc', 'evidence', 'other'],
      required: true,
    },
    fileName: { type: String, required: true, trim: true },
    mimeType: { type: String, required: true, trim: true },
    sizeBytes: { type: Number, required: true, min: 1 },
    status: {
      type: String,
      enum: ['upload_pending', 'uploaded', 'scan_pending', 'available', 'rejected', 'deleted'],
      default: 'upload_pending',
      required: true,
    },
    scanStatus: {
      type: String,
      enum: ['pending', 'clean', 'rejected', 'unavailable'],
      default: 'unavailable',
      required: true,
    },
    storageKey: { type: String, default: null }, // External bucket integration deferred to I2.
    uploadedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    collection: 'attachments',
  },
);

attachmentSchema.index({ ownerAccountId: 1, purpose: 1, status: 1 });
attachmentSchema.index({ patientId: 1, status: 1 });

export type AttachmentDocument = InferSchemaType<typeof attachmentSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const Attachment: Model<AttachmentDocument> =
  (mongoose.models.Attachment as Model<AttachmentDocument> | undefined) ??
  mongoose.model<AttachmentDocument>('Attachment', attachmentSchema);

const healthRecordSchema = new Schema(
  {
    patientId: { type: Schema.Types.ObjectId, ref: 'PatientProfile', required: true },
    ownerAccountId: { type: Schema.Types.ObjectId, ref: 'Account', required: true },
    recordType: {
      type: String,
      enum: ['prescription', 'lab_report', 'scan', 'vaccination', 'document'],
      required: true,
    },
    title: { type: String, required: true, trim: true },
    authorAccountId: { type: Schema.Types.ObjectId, ref: 'Account', required: true },
    authorContext: { type: String, enum: ACTOR_CONTEXTS, required: true },
    originBookingId: { type: Schema.Types.ObjectId, default: null },
    attachmentId: { type: Schema.Types.ObjectId, ref: 'Attachment', default: null },
    version: { type: Number, default: 1, required: true },
    supersedesRecordId: { type: Schema.Types.ObjectId, ref: 'HealthRecord', default: null },
    reviewStatus: {
      type: String,
      enum: ['draft', 'reviewed', 'published', 'superseded'],
      default: 'draft',
      required: true,
    },
    provenance: {
      type: String,
      enum: ['patient_reported', 'provider_recorded'],
      required: true,
    },
    clinicalNote: { type: String, default: '' },
    publishedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    collection: 'health_records',
  },
);

healthRecordSchema.index({ patientId: 1, recordType: 1, reviewStatus: 1, createdAt: -1 });
healthRecordSchema.index({ originBookingId: 1 });

export type HealthRecordDocument = InferSchemaType<typeof healthRecordSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const HealthRecord: Model<HealthRecordDocument> =
  (mongoose.models.HealthRecord as Model<HealthRecordDocument> | undefined) ??
  mongoose.model<HealthRecordDocument>('HealthRecord', healthRecordSchema);

const recordGrantSchema = new Schema(
  {
    patientId: { type: Schema.Types.ObjectId, ref: 'PatientProfile', required: true },
    ownerAccountId: { type: Schema.Types.ObjectId, ref: 'Account', required: true },
    recipientAccountId: { type: Schema.Types.ObjectId, ref: 'Account', required: true },
    recordIds: { type: [Schema.Types.ObjectId], default: [] },
    scopeMode: { type: String, enum: ['selected', 'all_records'], default: 'selected', required: true },
    purpose: { type: String, required: true, trim: true },
    originBookingId: { type: Schema.Types.ObjectId, default: null },
    status: { type: String, enum: ['active', 'revoked', 'expired'], default: 'active', required: true },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date, default: null },
    grantedAt: { type: Date, required: true },
  },
  {
    collection: 'record_grants',
    versionKey: false,
  },
);

recordGrantSchema.index({ patientId: 1, recipientAccountId: 1, status: 1, expiresAt: 1 });
recordGrantSchema.index({ originBookingId: 1, status: 1 });

export type RecordGrantDocument = InferSchemaType<typeof recordGrantSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const RecordGrant: Model<RecordGrantDocument> =
  (mongoose.models.RecordGrant as Model<RecordGrantDocument> | undefined) ??
  mongoose.model<RecordGrantDocument>('RecordGrant', recordGrantSchema);

const recordAccessEventSchema = new Schema(
  {
    recordId: { type: Schema.Types.ObjectId, ref: 'HealthRecord', required: true },
    patientId: { type: Schema.Types.ObjectId, ref: 'PatientProfile', required: true },
    actorAccountId: { type: Schema.Types.ObjectId, ref: 'Account', required: true },
    actorContext: { type: String, enum: ACTOR_CONTEXTS, required: true },
    grantId: { type: Schema.Types.ObjectId, ref: 'RecordGrant', default: null },
    reason: { type: String, default: '', trim: true },
    accessedAt: { type: Date, required: true },
  },
  {
    collection: 'record_access_events',
    versionKey: false,
  },
);

recordAccessEventSchema.index({ recordId: 1, accessedAt: -1 });
recordAccessEventSchema.index({ patientId: 1, accessedAt: -1 });

export type RecordAccessEventDocument = InferSchemaType<typeof recordAccessEventSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const RecordAccessEvent: Model<RecordAccessEventDocument> =
  (mongoose.models.RecordAccessEvent as Model<RecordAccessEventDocument> | undefined) ??
  mongoose.model<RecordAccessEventDocument>('RecordAccessEvent', recordAccessEventSchema);
