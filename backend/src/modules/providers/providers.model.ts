import mongoose, { Schema, type InferSchemaType, type Model } from 'mongoose';
import { ALL_SERVICE_CATEGORIES } from '../../shared/contracts.js';

const providerOrgSchema = new Schema(
  {
    ownerAccountId: { type: Schema.Types.ObjectId, ref: 'Account', required: true },
    legalName: { type: String, required: true, trim: true },
    displayName: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: ['draft', 'active', 'suspended', 'closed'],
      default: 'draft',
      required: true,
    },
    suspensionReason: { type: String, default: '' },
    // Plain org-level KYC fields auto-prefilled across all 17 service forms via field.sharedKey.
    sharedKyc: { type: Schema.Types.Mixed, default: {} },
    version: { type: Number, default: 1, required: true },
  },
  {
    timestamps: true,
    collection: 'provider_orgs',
  },
);

providerOrgSchema.index({ ownerAccountId: 1 });
providerOrgSchema.index({ status: 1 });

export type ProviderOrgDocument = InferSchemaType<typeof providerOrgSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const ProviderOrg: Model<ProviderOrgDocument> =
  (mongoose.models.ProviderOrg as Model<ProviderOrgDocument> | undefined) ??
  mongoose.model<ProviderOrgDocument>('ProviderOrg', providerOrgSchema);

const branchSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'ProviderOrg', required: true },
    name: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true },
    state: { type: String, required: true, trim: true },
    postalCode: { type: String, required: true, trim: true },
    addressLine: { type: String, required: true, trim: true },
    timeZone: { type: String, default: 'Asia/Kolkata', required: true },
    location: {
      type: { type: String, enum: ['Point'] },
      coordinates: { type: [Number] },
    },
    online: { type: Boolean, default: false, required: true },
    suspended: { type: Boolean, default: false, required: true },
    suspensionReason: { type: String, default: '' },
    serviceAreas: { type: [String], default: [] },
  },
  {
    timestamps: true,
    collection: 'provider_branches',
  },
);

branchSchema.index({ organizationId: 1 });
branchSchema.index({ city: 1, online: 1, suspended: 1 });

export type BranchDocument = InferSchemaType<typeof branchSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const Branch: Model<BranchDocument> =
  (mongoose.models.Branch as Model<BranchDocument> | undefined) ??
  mongoose.model<BranchDocument>('Branch', branchSchema);

// Category enrollment NEVER sets approved=true upon creation/selection (fixes A10).
const serviceEnrollmentSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'ProviderOrg', required: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch', required: true },
    category: { type: String, enum: ALL_SERVICE_CATEGORIES, required: true },
    verificationStatus: {
      type: String,
      enum: ['draft', 'submitted', 'under_review', 'changes_requested', 'approved', 'rejected', 'expired'],
      default: 'draft',
      required: true,
    },
    licenceExpiryDate: { type: String, default: null }, // date-only YYYY-MM-DD
    suspended: { type: Boolean, default: false, required: true },
    suspensionReason: { type: String, default: '' },
    online: { type: Boolean, default: false, required: true },
    ruleVersion: { type: String, default: 'v1', required: true },
    version: { type: Number, default: 1, required: true },
  },
  {
    timestamps: true,
    collection: 'service_enrollments',
  },
);

serviceEnrollmentSchema.index({ branchId: 1, category: 1 }, { unique: true });
serviceEnrollmentSchema.index({ organizationId: 1, category: 1, verificationStatus: 1 });

export type ServiceEnrollmentDocument = InferSchemaType<typeof serviceEnrollmentSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const ServiceEnrollment: Model<ServiceEnrollmentDocument> =
  (mongoose.models.ServiceEnrollment as Model<ServiceEnrollmentDocument> | undefined) ??
  mongoose.model<ServiceEnrollmentDocument>('ServiceEnrollment', serviceEnrollmentSchema);

const vehicleSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'ProviderOrg', required: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch', required: true },
    registrationNumber: { type: String, required: true, trim: true, uppercase: true },
    vehicleType: { type: String, enum: ['bls', 'als', 'icu', 'two_wheeler', 'van'], required: true },
    capabilities: { type: [String], default: [] },
    verificationStatus: {
      type: String,
      enum: ['draft', 'submitted', 'approved', 'rejected', 'expired'],
      default: 'draft',
      required: true,
    },
    fitnessExpiryDate: { type: String, default: null }, // date-only YYYY-MM-DD
    insuranceExpiryDate: { type: String, default: null }, // date-only YYYY-MM-DD
    assignedDriverAccountId: { type: Schema.Types.ObjectId, ref: 'Account', default: null },
    suspended: { type: Boolean, default: false, required: true },
    active: { type: Boolean, default: true, required: true },
  },
  {
    timestamps: true,
    collection: 'vehicles',
  },
);

vehicleSchema.index({ organizationId: 1, registrationNumber: 1 }, { unique: true });
vehicleSchema.index({ branchId: 1, vehicleType: 1, verificationStatus: 1 });

export type VehicleDocument = InferSchemaType<typeof vehicleSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const Vehicle: Model<VehicleDocument> =
  (mongoose.models.Vehicle as Model<VehicleDocument> | undefined) ??
  mongoose.model<VehicleDocument>('Vehicle', vehicleSchema);
