import mongoose, { Schema, type InferSchemaType, type Model } from 'mongoose';
import { ACTOR_CONTEXTS } from '../../shared/contracts.js';
import { ADMIN_STAFF_ROLES, ORG_ROLES } from './permissions.js';

const accountSchema = new Schema(
  {
    context: { type: String, enum: ACTOR_CONTEXTS, required: true },
    phone: { type: String, trim: true, default: undefined },
    email: { type: String, trim: true, lowercase: true, default: undefined },
    username: { type: String, trim: true, lowercase: true, default: undefined },
    displayName: { type: String, trim: true, default: '' },
    status: {
      type: String,
      enum: ['active', 'suspended', 'deactivated'],
      default: 'active',
      required: true,
    },
    staffRole: { type: String, enum: ADMIN_STAFF_ROLES, default: undefined },
    permissions: { type: [String], default: [] },
    passwordHash: { type: String, select: false, default: null },
    version: { type: Number, default: 1, required: true },
    deactivatedAt: { type: Date, default: null },
    deactivationReason: { type: String, default: '' },
  },
  {
    timestamps: true,
    collection: 'accounts',
  },
);

// Unique contact scoped per actor context (same phone/email allowed across contexts).
accountSchema.index(
  { context: 1, phone: 1 },
  { unique: true, partialFilterExpression: { phone: { $type: 'string' } } },
);
accountSchema.index(
  { context: 1, email: 1 },
  { unique: true, partialFilterExpression: { email: { $type: 'string' } } },
);
accountSchema.index(
  { context: 1, username: 1 },
  { unique: true, partialFilterExpression: { username: { $type: 'string' } } },
);

export type AccountDocument = InferSchemaType<typeof accountSchema> & { _id: mongoose.Types.ObjectId };

export const Account: Model<AccountDocument> =
  (mongoose.models.Account as Model<AccountDocument> | undefined) ??
  mongoose.model<AccountDocument>('Account', accountSchema);

const orgMembershipSchema = new Schema(
  {
    accountId: { type: Schema.Types.ObjectId, ref: 'Account', required: true },
    organizationId: { type: Schema.Types.ObjectId, required: true },
    branchIds: { type: [Schema.Types.ObjectId], default: [] },
    role: { type: String, enum: ORG_ROLES, required: true },
    permissions: { type: [String], default: [] },
    status: { type: String, enum: ['active', 'invited', 'suspended', 'revoked'], default: 'active', required: true },
  },
  {
    timestamps: true,
    collection: 'org_memberships',
  },
);

orgMembershipSchema.index({ accountId: 1, organizationId: 1 }, { unique: true });
orgMembershipSchema.index({ organizationId: 1, status: 1 });

export type OrgMembershipDocument = InferSchemaType<typeof orgMembershipSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const OrgMembership: Model<OrgMembershipDocument> =
  (mongoose.models.OrgMembership as Model<OrgMembershipDocument> | undefined) ??
  mongoose.model<OrgMembershipDocument>('OrgMembership', orgMembershipSchema);

const sessionSchema = new Schema(
  {
    accountId: { type: Schema.Types.ObjectId, ref: 'Account', required: true },
    context: { type: String, enum: ACTOR_CONTEXTS, required: true },
    tokenHash: { type: String, required: true, unique: true },
    clientType: { type: String, enum: ['web', 'mobile'], required: true },
    deviceLabel: { type: String, default: '', trim: true },
    expiresAt: { type: Date, required: true },
    lastSeenAt: { type: Date, required: true },
    revokedAt: { type: Date, default: null },
    revokedReason: { type: String, default: '' },
  },
  {
    timestamps: true,
    collection: 'sessions',
  },
);

sessionSchema.index({ accountId: 1, revokedAt: 1, expiresAt: 1 });

export type SessionDocument = InferSchemaType<typeof sessionSchema> & { _id: mongoose.Types.ObjectId };

export const Session: Model<SessionDocument> =
  (mongoose.models.Session as Model<SessionDocument> | undefined) ??
  mongoose.model<SessionDocument>('Session', sessionSchema);

const otpChallengeSchema = new Schema(
  {
    context: { type: String, enum: ACTOR_CONTEXTS, required: true },
    destination: { type: String, required: true, trim: true },
    purpose: { type: String, enum: ['login', 'password_reset'], default: 'login', required: true },
    codeHash: { type: String, required: true },
    status: { type: String, enum: ['pending', 'consumed', 'invalidated'], default: 'pending', required: true },
    attempts: { type: Number, default: 0, required: true },
    maxAttempts: { type: Number, default: 5, required: true },
    expiresAt: { type: Date, required: true },
    consumedAt: { type: Date, default: null },
    createdAt: { type: Date, required: true },
  },
  {
    collection: 'otp_challenges',
    versionKey: false,
  },
);

otpChallengeSchema.index({ context: 1, destination: 1, status: 1, createdAt: -1 });

export type OtpChallengeDocument = InferSchemaType<typeof otpChallengeSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const OtpChallenge: Model<OtpChallengeDocument> =
  (mongoose.models.OtpChallenge as Model<OtpChallengeDocument> | undefined) ??
  mongoose.model<OtpChallengeDocument>('OtpChallenge', otpChallengeSchema);

// Device FCM tokens tied to login session: saved on login, deleted on logout / revocation / invalid FCM response.
const deviceTokenSchema = new Schema(
  {
    accountId: { type: Schema.Types.ObjectId, ref: 'Account', required: true },
    sessionId: { type: Schema.Types.ObjectId, ref: 'Session', default: null },
    context: { type: String, enum: ACTOR_CONTEXTS, required: true },
    token: { type: String, required: true, unique: true, trim: true },
    platform: { type: String, enum: ['android', 'ios', 'web'], required: true },
  },
  { timestamps: true, collection: 'device_tokens' },
);

deviceTokenSchema.index({ accountId: 1, context: 1 });
deviceTokenSchema.index({ sessionId: 1 });

export type DeviceTokenDocument = InferSchemaType<typeof deviceTokenSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const DeviceToken: Model<DeviceTokenDocument> =
  (mongoose.models.DeviceToken as Model<DeviceTokenDocument> | undefined) ??
  mongoose.model<DeviceTokenDocument>('DeviceToken', deviceTokenSchema);
