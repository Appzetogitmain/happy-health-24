import mongoose, { Schema, type InferSchemaType, type Model } from 'mongoose';

const documentSubmissionSchema = new Schema(
  {
    subjectType: {
      type: String,
      enum: ['organization', 'branch', 'enrollment', 'person', 'vehicle'],
      required: true,
    },
    subjectId: { type: Schema.Types.ObjectId, required: true },
    organizationId: { type: Schema.Types.ObjectId, ref: 'ProviderOrg', required: true },
    documentType: { type: String, required: true, trim: true },
    ruleVersion: { type: String, default: 'v1', required: true },
    attachmentId: { type: Schema.Types.ObjectId, ref: 'Attachment', default: null },
    documentNumber: { type: String, default: '', trim: true },
    expiryDate: { type: String, default: null }, // date-only YYYY-MM-DD
    version: { type: Number, default: 1, required: true },
    // Upload, external verification, and reviewer decision are separate states (fixes A10/C4).
    reviewStatus: {
      type: String,
      enum: ['submitted', 'under_review', 'changes_requested', 'approved', 'rejected'],
      default: 'submitted',
      required: true,
    },
    externalCheckStatus: {
      type: String,
      enum: ['pending', 'unavailable', 'passed', 'failed'],
      default: 'unavailable',
      required: true,
    },
    reviewNotes: { type: String, default: '', trim: true },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'Account', default: null },
    reviewedAt: { type: Date, default: null },
    submittedBy: { type: Schema.Types.ObjectId, ref: 'Account', required: true },
    submittedAt: { type: Date, required: true },
  },
  {
    collection: 'document_submissions',
    versionKey: false,
  },
);

documentSubmissionSchema.index({ subjectType: 1, subjectId: 1, documentType: 1, version: -1 });
documentSubmissionSchema.index({ reviewStatus: 1, expiryDate: 1 });

export type DocumentSubmissionDocument = InferSchemaType<typeof documentSubmissionSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const DocumentSubmission: Model<DocumentSubmissionDocument> =
  (mongoose.models.DocumentSubmission as Model<DocumentSubmissionDocument> | undefined) ??
  mongoose.model<DocumentSubmissionDocument>('DocumentSubmission', documentSubmissionSchema);

const REQUIRED_DOCS_BY_CATEGORY: Record<string, readonly string[]> = {
  doctor: ['medical_registration', 'government_id', 'clinic_address_proof'],
  pharmacy: ['drug_license', 'gst_certificate', 'pharmacist_registration'],
  laboratory: ['lab_registration', 'pathologist_registration', 'clinic_address_proof'],
  ambulance: ['vehicle_rc', 'fitness_certificate', 'motor_insurance', 'driver_license'],
};

export function getRequiredDocuments(category: string): readonly string[] {
  return REQUIRED_DOCS_BY_CATEGORY[category] ?? [];
}

// Admin-configurable required document rules per service category (covers all 17 R1 + R2 categories).
const serviceDocumentItemSchema = new Schema(
  {
    key: { type: String, required: true, trim: true, lowercase: true },
    label: { type: String, required: true, trim: true },
    required: { type: Boolean, default: true, required: true },
    requiresExpiry: { type: Boolean, default: true, required: true },
    requiresNumber: { type: Boolean, default: true, required: true },
    description: { type: String, default: '', trim: true },
  },
  { _id: false },
);

const serviceDocumentRuleSchema = new Schema(
  {
    category: { type: String, required: true, unique: true, trim: true, lowercase: true },
    documents: { type: [serviceDocumentItemSchema], default: [] },
    version: { type: Number, default: 1, required: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'Account', default: null },
  },
  { timestamps: true, collection: 'service_document_rules' },
);

export type ServiceDocumentRuleDocument = InferSchemaType<typeof serviceDocumentRuleSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const ServiceDocumentRule: Model<ServiceDocumentRuleDocument> =
  (mongoose.models.ServiceDocumentRule as Model<ServiceDocumentRuleDocument> | undefined) ??
  mongoose.model<ServiceDocumentRuleDocument>('ServiceDocumentRule', serviceDocumentRuleSchema);

export type ServiceDocRuleItem = {
  key: string;
  label: string;
  required: boolean;
  requiresExpiry: boolean;
  requiresNumber: boolean;
  description: string;
};

export type DeduplicatedServiceDoc = ServiceDocRuleItem & {
  categories: string[];
  aliases: string[];
};

// Merges required docs across multiple selected services so shared documents are requested once.
export function deduplicateServiceDocuments(
  rules: Array<{ category: string; documents: ServiceDocRuleItem[] }>,
): DeduplicatedServiceDoc[] {
  const result: DeduplicatedServiceDoc[] = [];
  const byKey = new Map<string, DeduplicatedServiceDoc>();
  const byLabel = new Map<string, DeduplicatedServiceDoc>();

  for (const rule of rules) {
    for (const doc of rule.documents) {
      const normKey = doc.key.trim().toLowerCase();
      const normLabel = doc.label.trim().toLowerCase().replace(/\s+/g, ' ');
      const existing = byKey.get(normKey) ?? byLabel.get(normLabel);
      if (existing) {
        if (!existing.categories.includes(rule.category)) {
          existing.categories.push(rule.category);
        }
        if (existing.key !== normKey && !existing.aliases.includes(normKey)) {
          existing.aliases.push(normKey);
        }
        existing.required = existing.required || doc.required;
        existing.requiresExpiry = existing.requiresExpiry || doc.requiresExpiry;
        existing.requiresNumber = existing.requiresNumber || doc.requiresNumber;
        if (!existing.description && doc.description) {
          existing.description = doc.description;
        }
      } else {
        const entry: DeduplicatedServiceDoc = {
          key: normKey,
          label: doc.label.trim(),
          required: doc.required,
          requiresExpiry: doc.requiresExpiry,
          requiresNumber: doc.requiresNumber,
          description: doc.description ?? '',
          categories: [rule.category],
          aliases: [],
        };
        result.push(entry);
        byKey.set(normKey, entry);
        byLabel.set(normLabel, entry);
      }
    }
  }
  return result;
}
