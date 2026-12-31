import mongoose, { Schema, type InferSchemaType, type Model } from 'mongoose';
import { ACTOR_CONTEXTS } from '../../shared/contracts.js';

const caseMessageSchema = new Schema(
  {
    authorId: { type: Schema.Types.ObjectId, ref: 'Account', required: true },
    authorContext: { type: String, enum: ACTOR_CONTEXTS, required: true },
    visibility: { type: String, enum: ['public', 'internal'], default: 'public', required: true },
    body: { type: String, required: true, trim: true },
    createdAt: { type: Date, required: true },
  },
  { _id: false },
);

const supportCaseSchema = new Schema(
  {
    kind: { type: String, enum: ['support', 'dispute', 'concierge'], required: true },
    status: {
      type: String,
      enum: ['open', 'in_review', 'resolved', 'closed'],
      default: 'open',
      required: true,
    },
    bookingId: { type: Schema.Types.ObjectId, ref: 'Booking', default: null },
    obligationId: { type: Schema.Types.ObjectId, ref: 'FinancialObligation', default: null },
    createdByAccountId: { type: Schema.Types.ObjectId, ref: 'Account', required: true },
    assignedStaffId: { type: Schema.Types.ObjectId, ref: 'Account', default: null },
    subject: { type: String, required: true, trim: true },
    messages: { type: [caseMessageSchema], default: [] },
    resolutionNote: { type: String, default: '' },
    resolvedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'support_cases' },
);

supportCaseSchema.index({ status: 1, kind: 1, _id: -1 });
supportCaseSchema.index({ createdByAccountId: 1, createdAt: -1 });

export type SupportCaseDocument = InferSchemaType<typeof supportCaseSchema> & {
  _id: mongoose.Types.ObjectId;
};
export const SupportCase: Model<SupportCaseDocument> =
  (mongoose.models.SupportCase as Model<SupportCaseDocument> | undefined) ??
  mongoose.model<SupportCaseDocument>('SupportCase', supportCaseSchema);

const contentVersionSchema = new Schema(
  {
    slug: { type: String, required: true, trim: true, lowercase: true },
    locale: { type: String, default: 'en', required: true, trim: true },
    version: { type: Number, required: true, min: 1 },
    title: { type: String, required: true, trim: true },
    body: { type: String, required: true },
    status: { type: String, enum: ['draft', 'published'], default: 'draft', required: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'Account', required: true },
    approvedBy: { type: Schema.Types.ObjectId, ref: 'Account', default: null },
    publishedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'content_versions' },
);

contentVersionSchema.index({ slug: 1, locale: 1, version: -1 }, { unique: true });
export type ContentVersionDocument = InferSchemaType<typeof contentVersionSchema> & {
  _id: mongoose.Types.ObjectId;
};
export const ContentVersion: Model<ContentVersionDocument> =
  (mongoose.models.ContentVersion as Model<ContentVersionDocument> | undefined) ??
  mongoose.model<ContentVersionDocument>('ContentVersion', contentVersionSchema);

const healthCampSchema = new Schema(
  {
    title: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true },
    startsAt: { type: Date, required: true },
    capacity: { type: Number, required: true, min: 1 },
    registeredCount: { type: Number, default: 0, min: 0, required: true },
    status: { type: String, enum: ['open', 'closed'], default: 'open', required: true },
  },
  { timestamps: true, collection: 'health_camps' },
);

export type HealthCampDocument = InferSchemaType<typeof healthCampSchema> & {
  _id: mongoose.Types.ObjectId;
};
export const HealthCamp: Model<HealthCampDocument> =
  (mongoose.models.HealthCamp as Model<HealthCampDocument> | undefined) ??
  mongoose.model<HealthCampDocument>('HealthCamp', healthCampSchema);

const campRegistrationSchema = new Schema(
  {
    campId: { type: Schema.Types.ObjectId, ref: 'HealthCamp', required: true },
    accountId: { type: Schema.Types.ObjectId, ref: 'Account', required: true },
    patientId: { type: Schema.Types.ObjectId, ref: 'PatientProfile', required: true },
    status: { type: String, enum: ['registered', 'waitlisted', 'cancelled'], required: true },
    registeredAt: { type: Date, required: true },
  },
  { collection: 'camp_registrations', versionKey: false },
);

campRegistrationSchema.index({ campId: 1, patientId: 1 }, { unique: true });
export type CampRegistrationDocument = InferSchemaType<typeof campRegistrationSchema> & {
  _id: mongoose.Types.ObjectId;
};
export const CampRegistration: Model<CampRegistrationDocument> =
  (mongoose.models.CampRegistration as Model<CampRegistrationDocument> | undefined) ??
  mongoose.model<CampRegistrationDocument>('CampRegistration', campRegistrationSchema);

const reportExportSchema = new Schema(
  {
    reportType: { type: String, enum: ['bookings', 'obligations', 'audit'], required: true },
    requestedBy: { type: Schema.Types.ObjectId, ref: 'Account', required: true },
    status: { type: String, enum: ['ready'], default: 'ready', required: true },
    rowCount: { type: Number, required: true, min: 0 },
    csvContent: { type: String, required: true },
    createdAt: { type: Date, required: true },
  },
  { collection: 'report_exports', versionKey: false },
);

export type ReportExportDocument = InferSchemaType<typeof reportExportSchema> & {
  _id: mongoose.Types.ObjectId;
};
export const ReportExport: Model<ReportExportDocument> =
  (mongoose.models.ReportExport as Model<ReportExportDocument> | undefined) ??
  mongoose.model<ReportExportDocument>('ReportExport', reportExportSchema);
