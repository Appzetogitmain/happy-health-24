import mongoose, { Schema, type InferSchemaType, type Model } from 'mongoose';
import { INITIAL_CATEGORIES } from '../../shared/contracts.js';

const catalogItemSchema = new Schema(
  {
    category: { type: String, enum: INITIAL_CATEGORIES, required: true },
    code: { type: String, required: true, trim: true, uppercase: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, default: '', trim: true },
    attributes: { type: Schema.Types.Mixed, default: {} }, // salt/strength/prep/mode/vehicle spec
    active: { type: Boolean, default: true, required: true },
    version: { type: Number, default: 1, required: true },
  },
  {
    timestamps: true,
    collection: 'catalog_items',
  },
);

catalogItemSchema.index({ category: 1, code: 1 }, { unique: true });
catalogItemSchema.index({ category: 1, active: 1, name: 1 });

export type CatalogItemDocument = InferSchemaType<typeof catalogItemSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const CatalogItem: Model<CatalogItemDocument> =
  (mongoose.models.CatalogItem as Model<CatalogItemDocument> | undefined) ??
  mongoose.model<CatalogItemDocument>('CatalogItem', catalogItemSchema);

const providerOfferingSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'ProviderOrg', required: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch', required: true },
    enrollmentId: { type: Schema.Types.ObjectId, ref: 'ServiceEnrollment', required: true },
    catalogItemId: { type: Schema.Types.ObjectId, ref: 'CatalogItem', required: true },
    category: { type: String, enum: INITIAL_CATEGORIES, required: true },
    title: { type: String, required: true, trim: true },
    priceMinor: { type: Number, required: true, min: 0 },
    currency: { type: String, enum: ['INR'], default: 'INR', required: true },
    serviceAreas: { type: [String], default: [] },
    available: { type: Boolean, default: true, required: true },
    version: { type: Number, default: 1, required: true },
  },
  {
    timestamps: true,
    collection: 'provider_offerings',
  },
);

providerOfferingSchema.index({ branchId: 1, catalogItemId: 1 }, { unique: true });
providerOfferingSchema.index({ category: 1, available: 1, _id: -1 });

export type ProviderOfferingDocument = InferSchemaType<typeof providerOfferingSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const ProviderOffering: Model<ProviderOfferingDocument> =
  (mongoose.models.ProviderOffering as Model<ProviderOfferingDocument> | undefined) ??
  mongoose.model<ProviderOfferingDocument>('ProviderOffering', providerOfferingSchema);
