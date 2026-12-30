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
