import mongoose, { Schema, type InferSchemaType, type Model } from 'mongoose';

export const FAMILY_SCOPES = ['booking', 'records', 'payments', 'sos'] as const;
export type FamilyScope = (typeof FAMILY_SCOPES)[number];

const patientProfileSchema = new Schema(
  {
    accountId: { type: Schema.Types.ObjectId, ref: 'Account', default: undefined },
    createdByAccountId: { type: Schema.Types.ObjectId, ref: 'Account', required: true },
    kind: { type: String, enum: ['self', 'family', 'other'], required: true },
    fullName: { type: String, required: true, trim: true },
    dob: { type: String, default: null }, // date-only YYYY-MM-DD
    gender: {
      type: String,
      enum: ['female', 'male', 'other', 'prefer_not_to_say'],
      default: 'prefer_not_to_say',
    },
    contactPhone: { type: String, default: null, trim: true },
    bloodGroup: { type: String, default: null, trim: true },
    emergencyContact: {
      name: { type: String, default: '' },
      phone: { type: String, default: '' },
      relation: { type: String, default: '' },
    },
    isMinor: { type: Boolean, default: false, required: true },
    guardianConfirmedAt: { type: Date, default: null },
    version: { type: Number, default: 1, required: true },
  },
  {
    timestamps: true,
    collection: 'patients',
  },
);

patientProfileSchema.index(
  { accountId: 1, kind: 1 },
  { unique: true, partialFilterExpression: { kind: 'self', accountId: { $type: 'objectId' } } },
);
patientProfileSchema.index({ createdByAccountId: 1, kind: 1 });

export type PatientProfileDocument = InferSchemaType<typeof patientProfileSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const PatientProfile: Model<PatientProfileDocument> =
  (mongoose.models.PatientProfile as Model<PatientProfileDocument> | undefined) ??
  mongoose.model<PatientProfileDocument>('PatientProfile', patientProfileSchema);

const patientAddressSchema = new Schema(
  {
    patientId: { type: Schema.Types.ObjectId, ref: 'PatientProfile', required: true },
    ownerAccountId: { type: Schema.Types.ObjectId, ref: 'Account', required: true },
    label: { type: String, required: true, trim: true },
    line1: { type: String, required: true, trim: true },
    line2: { type: String, default: '', trim: true },
    city: { type: String, required: true, trim: true },
    state: { type: String, required: true, trim: true },
    postalCode: { type: String, required: true, trim: true },
    country: { type: String, default: 'IN', required: true, trim: true },
    location: {
      type: { type: String, enum: ['Point'] },
      coordinates: { type: [Number] },
    },
    isDefault: { type: Boolean, default: false, required: true },
  },
  {
    timestamps: true,
    collection: 'patient_addresses',
  },
);

patientAddressSchema.index({ patientId: 1, isDefault: -1 });
patientAddressSchema.index({ ownerAccountId: 1 });

export type PatientAddressDocument = InferSchemaType<typeof patientAddressSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const PatientAddress: Model<PatientAddressDocument> =
  (mongoose.models.PatientAddress as Model<PatientAddressDocument> | undefined) ??
  mongoose.model<PatientAddressDocument>('PatientAddress', patientAddressSchema);

const familyLinkSchema = new Schema(
  {
    patientId: { type: Schema.Types.ObjectId, ref: 'PatientProfile', required: true },
    ownerAccountId: { type: Schema.Types.ObjectId, ref: 'Account', required: true },
    delegateAccountId: { type: Schema.Types.ObjectId, ref: 'Account', required: true },
    relationship: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: ['pending', 'active', 'declined', 'revoked'],
      default: 'pending',
      required: true,
    },
    scopes: {
      booking: { type: Boolean, default: false, required: true },
      records: { type: Boolean, default: false, required: true },
      payments: { type: Boolean, default: false, required: true },
      sos: { type: Boolean, default: false, required: true },
    },
    isMinorGuardian: { type: Boolean, default: false, required: true },
    guardianConfirmedAt: { type: Date, default: null },
    invitedByAccountId: { type: Schema.Types.ObjectId, ref: 'Account', required: true },
    respondedAt: { type: Date, default: null },
    revokedAt: { type: Date, default: null },
    version: { type: Number, default: 1, required: true },
  },
  {
    timestamps: true,
    collection: 'family_links',
  },
);

familyLinkSchema.index({ patientId: 1, delegateAccountId: 1 }, { unique: true });
familyLinkSchema.index({ delegateAccountId: 1, status: 1 });

export type FamilyLinkDocument = InferSchemaType<typeof familyLinkSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const FamilyLink: Model<FamilyLinkDocument> =
  (mongoose.models.FamilyLink as Model<FamilyLinkDocument> | undefined) ??
  mongoose.model<FamilyLinkDocument>('FamilyLink', familyLinkSchema);

const consentReceiptSchema = new Schema(
  {
    subjectAccountId: { type: Schema.Types.ObjectId, ref: 'Account', required: true },
    patientId: { type: Schema.Types.ObjectId, ref: 'PatientProfile', default: null },
    actorAccountId: { type: Schema.Types.ObjectId, ref: 'Account', required: true },
    purpose: { type: String, required: true, trim: true },
    documentVersion: { type: String, required: true, trim: true },
    status: { type: String, enum: ['granted', 'withdrawn'], required: true },
    recordedAt: { type: Date, required: true },
    requestId: { type: String, default: 'unknown', trim: true },
  },
  {
    collection: 'consent_receipts',
    versionKey: false,
  },
);

consentReceiptSchema.index({ subjectAccountId: 1, purpose: 1, recordedAt: -1 });
consentReceiptSchema.index({ patientId: 1, purpose: 1, recordedAt: -1 });

export type ConsentReceiptDocument = InferSchemaType<typeof consentReceiptSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const ConsentReceipt: Model<ConsentReceiptDocument> =
  (mongoose.models.ConsentReceipt as Model<ConsentReceiptDocument> | undefined) ??
  mongoose.model<ConsentReceiptDocument>('ConsentReceipt', consentReceiptSchema);

const privacyRequestSchema = new Schema(
  {
    accountId: { type: Schema.Types.ObjectId, ref: 'Account', required: true },
    type: { type: String, enum: ['export', 'deletion'], required: true },
    status: {
      type: String,
      enum: ['requested', 'in_review', 'held', 'completed'],
      default: 'requested',
      required: true,
    },
    reason: { type: String, default: '', trim: true },
    holdReason: { type: String, default: '', trim: true },
    requestedAt: { type: Date, required: true },
    resolvedAt: { type: Date, default: null },
    resolvedBy: { type: Schema.Types.ObjectId, ref: 'Account', default: null },
  },
  {
    timestamps: true,
    collection: 'privacy_requests',
  },
);

privacyRequestSchema.index({ accountId: 1, type: 1, status: 1 });

export type PrivacyRequestDocument = InferSchemaType<typeof privacyRequestSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const PrivacyRequest: Model<PrivacyRequestDocument> =
  (mongoose.models.PrivacyRequest as Model<PrivacyRequestDocument> | undefined) ??
  mongoose.model<PrivacyRequestDocument>('PrivacyRequest', privacyRequestSchema);
