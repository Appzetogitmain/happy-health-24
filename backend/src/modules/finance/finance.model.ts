import mongoose, { Schema, type InferSchemaType, type Model } from 'mongoose';
import { INITIAL_CATEGORIES } from '../../shared/contracts.js';

export const LEDGER_ACCOUNTS = [
  'customer_clearing',
  'partner_payable',
  'platform_revenue',
  'tax_liability',
  'refund_payable',
  'cod_custody',
  'cod_receivable',
  'settlement_clearing',
] as const;
export type LedgerAccountCode = (typeof LEDGER_ACCOUNTS)[number];

const journalLineSchema = new Schema(
  {
    accountCode: { type: String, enum: LEDGER_ACCOUNTS, required: true },
    direction: { type: String, enum: ['debit', 'credit'], required: true },
    amountMinor: { type: Number, required: true, min: 1 },
    entityId: { type: String, default: null },
  },
  { _id: false },
);

const journalEntrySchema = new Schema(
  {
    entryKey: { type: String, required: true, unique: true, trim: true },
    currency: { type: String, enum: ['INR'], default: 'INR', required: true },
    lines: { type: [journalLineSchema], required: true },
    referenceType: { type: String, required: true, trim: true },
    referenceId: { type: String, required: true, trim: true },
    reversalOfEntryId: { type: Schema.Types.ObjectId, ref: 'JournalEntry', default: null },
    description: { type: String, default: '', trim: true },
    postedAt: { type: Date, required: true },
  },
  { collection: 'journal_entries', versionKey: false },
);

journalEntrySchema.index({ referenceType: 1, referenceId: 1 });
journalEntrySchema.index({ 'lines.accountCode': 1, 'lines.entityId': 1, postedAt: -1 });

export type JournalEntryDocument = InferSchemaType<typeof journalEntrySchema> & {
  _id: mongoose.Types.ObjectId;
};

export const JournalEntry: Model<JournalEntryDocument> =
  (mongoose.models.JournalEntry as Model<JournalEntryDocument> | undefined) ??
  mongoose.model<JournalEntryDocument>('JournalEntry', journalEntrySchema);

const paymentAttemptSchema = new Schema(
  {
    bookingId: { type: Schema.Types.ObjectId, ref: 'Booking', required: true },
    payerAccountId: { type: Schema.Types.ObjectId, ref: 'Account', required: true },
    provider: { type: String, enum: ['razorpay', 'test_fixture', 'unconfigured'], required: true },
    gatewayOrderId: { type: String, default: undefined, trim: true },
    externalRef: { type: String, default: undefined, trim: true },
    method: { type: String, enum: ['online', 'cod'], required: true },
    amountMinor: { type: Number, required: true, min: 0 },
    currency: { type: String, enum: ['INR'], default: 'INR', required: true },
    status: {
      type: String,
      enum: ['pending', 'captured', 'cash_collected', 'failed', 'unknown'],
      default: 'pending',
      required: true,
    },
    idempotencyKey: { type: String, required: true, trim: true },
    capturedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'payment_attempts' },
);

paymentAttemptSchema.index({ payerAccountId: 1, idempotencyKey: 1 }, { unique: true });
paymentAttemptSchema.index(
  { provider: 1, externalRef: 1 },
  { unique: true, partialFilterExpression: { externalRef: { $type: 'string' } } },
);
paymentAttemptSchema.index({ bookingId: 1 });

export type PaymentAttemptDocument = InferSchemaType<typeof paymentAttemptSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const PaymentAttempt: Model<PaymentAttemptDocument> =
  (mongoose.models.PaymentAttempt as Model<PaymentAttemptDocument> | undefined) ??
  mongoose.model<PaymentAttemptDocument>('PaymentAttempt', paymentAttemptSchema);

const refundRequestSchema = new Schema(
  {
    bookingId: { type: Schema.Types.ObjectId, ref: 'Booking', required: true },
    paymentAttemptId: { type: Schema.Types.ObjectId, ref: 'PaymentAttempt', required: true },
    requestedBy: { type: Schema.Types.ObjectId, ref: 'Account', required: true },
    amountMinor: { type: Number, required: true, min: 1 },
    currency: { type: String, enum: ['INR'], default: 'INR', required: true },
    status: {
      type: String,
      enum: ['reserved', 'settled', 'failed'],
      default: 'reserved',
      required: true,
    },
    reason: { type: String, required: true, trim: true },
    idempotencyKey: { type: String, required: true, unique: true, trim: true },
  },
  { timestamps: true, collection: 'refund_requests' },
);

refundRequestSchema.index({ paymentAttemptId: 1, status: 1 });

export type RefundRequestDocument = InferSchemaType<typeof refundRequestSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const RefundRequest: Model<RefundRequestDocument> =
  (mongoose.models.RefundRequest as Model<RefundRequestDocument> | undefined) ??
  mongoose.model<RefundRequestDocument>('RefundRequest', refundRequestSchema);

const codPolicySchema = new Schema(
  {
    category: { type: String, enum: INITIAL_CATEGORIES, required: true },
    version: { type: Number, required: true, min: 1 },
    active: { type: Boolean, default: true, required: true },
    enabled: { type: Boolean, default: false, required: true },
    maxExposureMinor: { type: Number, default: null, min: 0 },
    currency: { type: String, enum: ['INR'], default: 'INR', required: true },
    approvedBy: { type: Schema.Types.ObjectId, ref: 'Account', required: true },
    effectiveAt: { type: Date, required: true },
  },
  { timestamps: true, collection: 'cod_policies' },
);

codPolicySchema.index({ category: 1, version: 1 }, { unique: true });

export type CodPolicyDocument = InferSchemaType<typeof codPolicySchema> & {
  _id: mongoose.Types.ObjectId;
};

export const CodPolicy: Model<CodPolicyDocument> =
  (mongoose.models.CodPolicy as Model<CodPolicyDocument> | undefined) ??
  mongoose.model<CodPolicyDocument>('CodPolicy', codPolicySchema);

const financialObligationSchema = new Schema(
  {
    bookingId: { type: Schema.Types.ObjectId, ref: 'Booking', required: true },
    organizationId: { type: Schema.Types.ObjectId, ref: 'ProviderOrg', required: true },
    kind: { type: String, enum: ['partner_payout', 'cod_fee_receivable'], required: true },
    amountMinor: { type: Number, required: true, min: 0 },
    currency: { type: String, enum: ['INR'], default: 'INR', required: true },
    status: {
      type: String,
      enum: ['not_eligible', 'eligible', 'held', 'scheduled', 'settled', 'voided'],
      default: 'not_eligible',
      required: true,
    },
    holdReason: { type: String, default: '' },
    disputeId: { type: String, default: null },
    version: { type: Number, default: 1, required: true },
  },
  { timestamps: true, collection: 'financial_obligations' },
);

financialObligationSchema.index({ bookingId: 1, kind: 1 }, { unique: true });
financialObligationSchema.index({ organizationId: 1, status: 1 });

export type FinancialObligationDocument = InferSchemaType<typeof financialObligationSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const FinancialObligation: Model<FinancialObligationDocument> =
  (mongoose.models.FinancialObligation as Model<FinancialObligationDocument> | undefined) ??
  mongoose.model<FinancialObligationDocument>('FinancialObligation', financialObligationSchema);
