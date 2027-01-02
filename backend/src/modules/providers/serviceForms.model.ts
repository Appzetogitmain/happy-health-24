import mongoose, { Schema, type InferSchemaType, type Model } from 'mongoose';
import { ALL_SERVICE_CATEGORIES } from '../../shared/contracts.js';

export const SERVICE_FORM_FIELD_TYPES = [
  'text',
  'textarea',
  'number',
  'phone',
  'email',
  'date',
  'dropdown',
  'radio',
  'checkbox',
  'multiselect',
  'toggle',
  'file',
  'document_card',
] as const;

export type ServiceFormFieldType = (typeof SERVICE_FORM_FIELD_TYPES)[number];

export type FormFieldOption = {
  value: string;
  label: string;
};

export type FormFieldCondition = {
  fieldKey: string;
  operator: 'eq' | 'neq' | 'in' | 'truthy';
  value?: string | number | boolean | string[];
};

export type FormFieldFileConfig = {
  acceptedMime?: ('application/pdf' | 'image/jpeg' | 'image/png' | 'image/webp')[];
  maxSizeMb?: number;
  allowCamera?: boolean;
  allowGallery?: boolean;
  requiresDocNumber?: boolean;
  requiresExpiry?: boolean;
};

export type FormFieldValidation = {
  minLength?: number;
  maxLength?: number;
  min?: number;
  max?: number;
  pattern?: string;
  patternMessage?: string;
  noPastDate?: boolean;
};

export type ServiceFormFieldDef = {
  key: string;
  label: string;
  type: ServiceFormFieldType;
  required: boolean;
  order: number;
  placeholder?: string;
  helperText?: string;
  /** When set, the value/document is stored once at org level and auto-prefilled across all 17 services. */
  sharedKey?: string | null;
  options?: FormFieldOption[];
  fileConfig?: FormFieldFileConfig | null;
  validation?: FormFieldValidation | null;
  showWhen?: FormFieldCondition | null;
};

export type ServiceFormPhaseDef = {
  id: string;
  title: string;
  description?: string;
  order: number;
  kind: 'shared_kyc' | 'custom';
  fields: ServiceFormFieldDef[];
};

const formFieldOptionSchema = new Schema(
  {
    value: { type: String, required: true, trim: true },
    label: { type: String, required: true, trim: true },
  },
  { _id: false },
);

const formFieldSchema = new Schema(
  {
    key: { type: String, required: true, trim: true, lowercase: true },
    label: { type: String, required: true, trim: true },
    type: { type: String, enum: SERVICE_FORM_FIELD_TYPES, required: true },
    required: { type: Boolean, default: false, required: true },
    order: { type: Number, default: 0, required: true },
    placeholder: { type: String, default: '', trim: true },
    helperText: { type: String, default: '', trim: true },
    sharedKey: { type: String, default: null, trim: true, lowercase: true },
    options: { type: [formFieldOptionSchema], default: [] },
    fileConfig: { type: Schema.Types.Mixed, default: null },
    validation: { type: Schema.Types.Mixed, default: null },
    showWhen: { type: Schema.Types.Mixed, default: null },
  },
  { _id: false },
);

const formPhaseSchema = new Schema(
  {
    id: { type: String, required: true, trim: true, lowercase: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '', trim: true },
    order: { type: Number, default: 0, required: true },
    kind: { type: String, enum: ['shared_kyc', 'custom'], default: 'custom', required: true },
    fields: { type: [formFieldSchema], default: [] },
  },
  { _id: false },
);

const serviceFormSchemaDef = new Schema(
  {
    category: { type: String, enum: ALL_SERVICE_CATEGORIES, required: true, lowercase: true },
    version: { type: Number, required: true, min: 1 },
    status: { type: String, enum: ['draft', 'published'], default: 'draft', required: true },
    title: { type: String, default: '', trim: true },
    subtitle: { type: String, default: '', trim: true },
    complianceNote: { type: String, default: '', trim: true },
    adminChecklist: { type: [String], default: [] },
    phases: { type: [formPhaseSchema], default: [] },
    publishedAt: { type: Date, default: null },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'Account', default: null },
  },
  { timestamps: true, collection: 'service_form_schemas' },
);

serviceFormSchemaDef.index({ category: 1, version: 1 }, { unique: true });
serviceFormSchemaDef.index({ category: 1, status: 1, version: -1 });

export type ServiceFormSchemaDocument = InferSchemaType<typeof serviceFormSchemaDef> & {
  _id: mongoose.Types.ObjectId;
};

export const ServiceFormSchema: Model<ServiceFormSchemaDocument> =
  (mongoose.models.ServiceFormSchema as Model<ServiceFormSchemaDocument> | undefined) ??
  mongoose.model<ServiceFormSchemaDocument>('ServiceFormSchema', serviceFormSchemaDef);

const serviceFormSubmissionSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'ProviderOrg', required: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch', required: true },
    enrollmentId: { type: Schema.Types.ObjectId, ref: 'ServiceEnrollment', required: true, unique: true },
    category: { type: String, enum: ALL_SERVICE_CATEGORIES, required: true, lowercase: true },
    schemaId: { type: Schema.Types.ObjectId, ref: 'ServiceFormSchema', default: null },
    schemaVersion: { type: Number, required: true, default: 1 },
    // Immutable copy of the schema the partner started filling so later publishes never break drafts or audits.
    schemaSnapshot: { type: Schema.Types.Mixed, required: true },
    // Plain unencrypted values by design (per product requirement).
    values: { type: Schema.Types.Mixed, default: {} },
    status: {
      type: String,
      enum: ['draft', 'submitted', 'under_review', 'changes_requested', 'approved', 'rejected'],
      default: 'draft',
      required: true,
    },
    reviewNotes: { type: String, default: '', trim: true },
    reviewAttachmentId: { type: Schema.Types.ObjectId, ref: 'Attachment', default: null },
    submittedBy: { type: Schema.Types.ObjectId, ref: 'Account', default: null },
    submittedAt: { type: Date, default: null },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'Account', default: null },
    reviewedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'service_form_submissions' },
);

serviceFormSubmissionSchema.index({ organizationId: 1, category: 1 });
serviceFormSubmissionSchema.index({ status: 1, submittedAt: -1 });

export type ServiceFormSubmissionDocument = InferSchemaType<typeof serviceFormSubmissionSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const ServiceFormSubmission: Model<ServiceFormSubmissionDocument> =
  (mongoose.models.ServiceFormSubmission as Model<ServiceFormSubmissionDocument> | undefined) ??
  mongoose.model<ServiceFormSubmissionDocument>('ServiceFormSubmission', serviceFormSubmissionSchema);
