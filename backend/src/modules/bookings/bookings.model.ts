import mongoose, { Schema, type InferSchemaType, type Model } from 'mongoose';
import { INITIAL_CATEGORIES } from '../../shared/contracts.js';

const pricingPolicySchema = new Schema(
  {
    category: { type: String, enum: INITIAL_CATEGORIES, required: true },
    version: { type: Number, required: true, min: 1 },
    active: { type: Boolean, default: true, required: true },
    platformFeeMinor: { type: Number, default: 0, min: 0, required: true },
    platformFeeBps: { type: Number, default: 0, min: 0, max: 10_000, required: true },
    deliveryFeeMinor: { type: Number, default: 0, min: 0, required: true },
    taxBps: { type: Number, default: 0, min: 0, max: 10_000, required: true },
    currency: { type: String, enum: ['INR'], default: 'INR', required: true },
    approvedBy: { type: Schema.Types.ObjectId, ref: 'Account', required: true },
    effectiveAt: { type: Date, required: true },
  },
  { timestamps: true, collection: 'pricing_policies' },
);

pricingPolicySchema.index({ category: 1, version: 1 }, { unique: true });
pricingPolicySchema.index({ category: 1, active: 1, effectiveAt: -1 });

export type PricingPolicyDocument = InferSchemaType<typeof pricingPolicySchema> & {
  _id: mongoose.Types.ObjectId;
};

export const PricingPolicy: Model<PricingPolicyDocument> =
  (mongoose.models.PricingPolicy as Model<PricingPolicyDocument> | undefined) ??
  mongoose.model<PricingPolicyDocument>('PricingPolicy', pricingPolicySchema);

const cancellationPolicySchema = new Schema(
  {
    category: { type: String, enum: INITIAL_CATEGORIES, required: true },
    version: { type: Number, required: true, min: 1 },
    active: { type: Boolean, default: true, required: true },
    cutoffMinutesBeforeStart: { type: Number, required: true, min: 0 },
    refundPercentBeforeCutoff: { type: Number, required: true, min: 0, max: 100 },
    refundPercentAfterCutoff: { type: Number, required: true, min: 0, max: 100 },
    approvedBy: { type: Schema.Types.ObjectId, ref: 'Account', required: true },
    effectiveAt: { type: Date, required: true },
  },
  { timestamps: true, collection: 'cancellation_policies' },
);

cancellationPolicySchema.index({ category: 1, version: 1 }, { unique: true });
cancellationPolicySchema.index({ category: 1, active: 1, effectiveAt: -1 });

export type CancellationPolicyDocument = InferSchemaType<typeof cancellationPolicySchema> & {
  _id: mongoose.Types.ObjectId;
};

export const CancellationPolicy: Model<CancellationPolicyDocument> =
  (mongoose.models.CancellationPolicy as Model<CancellationPolicyDocument> | undefined) ??
  mongoose.model<CancellationPolicyDocument>('CancellationPolicy', cancellationPolicySchema);

const capacityWindowSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'ProviderOrg', required: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch', required: true },
    enrollmentId: { type: Schema.Types.ObjectId, ref: 'ServiceEnrollment', required: true },
    category: { type: String, enum: INITIAL_CATEGORIES, required: true },
    resourceKey: { type: String, required: true, trim: true },
    startAt: { type: Date, required: true },
    endAt: { type: Date, required: true },
    maxUnits: { type: Number, required: true, min: 1 },
    reservedUnits: { type: Number, default: 0, min: 0, required: true },
  },
  { timestamps: true, collection: 'capacity_windows' },
);

capacityWindowSchema.index({ branchId: 1, resourceKey: 1, startAt: 1, endAt: 1 }, { unique: true });
capacityWindowSchema.index({ enrollmentId: 1, startAt: 1 });

export type CapacityWindowDocument = InferSchemaType<typeof capacityWindowSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const CapacityWindow: Model<CapacityWindowDocument> =
  (mongoose.models.CapacityWindow as Model<CapacityWindowDocument> | undefined) ??
  mongoose.model<CapacityWindowDocument>('CapacityWindow', capacityWindowSchema);

const quoteItemSchema = new Schema(
  {
    offeringId: { type: Schema.Types.ObjectId, ref: 'ProviderOffering', required: true },
    titleSnapshot: { type: String, required: true },
    unitPriceMinor: { type: Number, required: true, min: 0 },
    qty: { type: Number, required: true, min: 1 },
    lineTotalMinor: { type: Number, required: true, min: 0 },
  },
  { _id: false },
);

const bookingQuoteSchema = new Schema(
  {
    bookerAccountId: { type: Schema.Types.ObjectId, ref: 'Account', required: true },
    patientId: { type: Schema.Types.ObjectId, ref: 'PatientProfile', required: true },
    organizationId: { type: Schema.Types.ObjectId, ref: 'ProviderOrg', required: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch', required: true },
    enrollmentId: { type: Schema.Types.ObjectId, ref: 'ServiceEnrollment', required: true },
    category: { type: String, enum: INITIAL_CATEGORIES, required: true },
    capacityWindowId: { type: Schema.Types.ObjectId, ref: 'CapacityWindow', default: null },
    scheduledStartAt: { type: Date, default: null },
    items: { type: [quoteItemSchema], required: true },
    subtotalMinor: { type: Number, required: true, min: 0 },
    platformFeeMinor: { type: Number, required: true, min: 0 },
    deliveryFeeMinor: { type: Number, required: true, min: 0 },
    taxMinor: { type: Number, required: true, min: 0 },
    totalMinor: { type: Number, required: true, min: 0 },
    currency: { type: String, enum: ['INR'], default: 'INR', required: true },
    pricingPolicyVersion: { type: Number, required: true },
    serviceMeta: { type: Schema.Types.Mixed, default: {} },
    status: { type: String, enum: ['open', 'accepted', 'expired'], default: 'open', required: true },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true, collection: 'booking_quotes' },
);

export type BookingQuoteDocument = InferSchemaType<typeof bookingQuoteSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const BookingQuote: Model<BookingQuoteDocument> =
  (mongoose.models.BookingQuote as Model<BookingQuoteDocument> | undefined) ??
  mongoose.model<BookingQuoteDocument>('BookingQuote', bookingQuoteSchema);

const bookingSchema = new Schema(
  {
    displayRef: { type: String, required: true, unique: true, trim: true },
    bookerAccountId: { type: Schema.Types.ObjectId, ref: 'Account', required: true },
    patientId: { type: Schema.Types.ObjectId, ref: 'PatientProfile', required: true },
    organizationId: { type: Schema.Types.ObjectId, ref: 'ProviderOrg', required: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch', required: true },
    enrollmentId: { type: Schema.Types.ObjectId, ref: 'ServiceEnrollment', required: true },
    category: { type: String, enum: INITIAL_CATEGORIES, required: true },
    quoteId: { type: Schema.Types.ObjectId, ref: 'BookingQuote', required: true },
    capacityWindowId: { type: Schema.Types.ObjectId, ref: 'CapacityWindow', default: null },
    scheduledStartAt: { type: Date, default: null },
    items: { type: [quoteItemSchema], required: true },
    amounts: {
      subtotalMinor: { type: Number, required: true, min: 0 },
      platformFeeMinor: { type: Number, required: true, min: 0 },
      deliveryFeeMinor: { type: Number, required: true, min: 0 },
      taxMinor: { type: Number, required: true, min: 0 },
      totalMinor: { type: Number, required: true, min: 0 },
      currency: { type: String, enum: ['INR'], default: 'INR', required: true },
      pricingPolicyVersion: { type: Number, required: true },
    },
    status: {
      type: String,
      enum: ['confirmed', 'in_progress', 'completed', 'cancelled'],
      default: 'confirmed',
      required: true,
    },
    paymentStatus: {
      type: String,
      enum: ['unpaid', 'pending', 'captured', 'cash_collected', 'partially_refunded', 'refunded'],
      default: 'unpaid',
      required: true,
    },
    idempotencyKey: { type: String, default: undefined, trim: true },
    cancellationReason: { type: String, default: '' },
    cancelledAt: { type: Date, default: null },
    refundAmountMinor: { type: Number, default: 0, min: 0 },
    version: { type: Number, default: 1, required: true },
  },
  { timestamps: true, collection: 'bookings' },
);

bookingSchema.index(
  { bookerAccountId: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } },
);
bookingSchema.index({ bookerAccountId: 1, createdAt: -1 });
bookingSchema.index({ organizationId: 1, branchId: 1, status: 1, scheduledStartAt: 1 });

export type BookingDocument = InferSchemaType<typeof bookingSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const Booking: Model<BookingDocument> =
  (mongoose.models.Booking as Model<BookingDocument> | undefined) ??
  mongoose.model<BookingDocument>('Booking', bookingSchema);
