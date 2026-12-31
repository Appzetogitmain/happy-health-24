import mongoose, { Schema, type InferSchemaType, type Model } from 'mongoose';
import { normalizeServiceCategory, type ServiceCategory } from '../../shared/contracts.js';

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

export type ServiceDocRuleItem = {
  key: string;
  label: string;
  required: boolean;
  requiresExpiry: boolean;
  requiresNumber: boolean;
  description: string;
};

const docDef = (
  key: string,
  label: string,
  opts?: Partial<Omit<ServiceDocRuleItem, 'key' | 'label'>>,
): ServiceDocRuleItem => ({
  key,
  label,
  required: opts?.required ?? true,
  requiresExpiry: opts?.requiresExpiry ?? true,
  requiresNumber: opts?.requiresNumber ?? true,
  description: opts?.description ?? '',
});

const SHARED_PAN = docDef('pan_card', 'PAN Card', { requiresExpiry: false, description: 'Entity or proprietor PAN' });
const SHARED_ID = docDef('government_id', 'Aadhaar / Photo ID', { requiresExpiry: false, description: 'Owner or authorized signatory ID' });
const SHARED_ADDRESS = docDef('clinic_address_proof', 'Premises Address Proof', { requiresExpiry: false, requiresNumber: false, description: 'Electricity bill or rent agreement' });
const SHARED_GST = docDef('gst_certificate', 'GST Certificate', { requiresExpiry: false });
const SHARED_BUSINESS = docDef('business_registration', 'Business Registration Certificate', { requiresExpiry: false });
const SHARED_BMW = docDef('bmw_authorization', 'Bio-Medical Waste Authorization (SPCB)');
const SHARED_CEA = docDef('clinical_establishment', 'Clinical Establishment Registration');

const DEFAULT_SERVICE_DOCUMENTS: Record<ServiceCategory, readonly ServiceDocRuleItem[]> = {
  doctor: [
    docDef('medical_registration', 'Medical Council Registration'),
    docDef('degree_certificate', 'MBBS / MD / Specialty Degree Certificate', { requiresExpiry: false }),
    SHARED_ID,
    SHARED_ADDRESS,
    SHARED_PAN,
  ],
  pharmacy: [
    docDef('drug_license', 'Retail Drug Licence (Form 20/21)'),
    docDef('pharmacist_registration', 'Registered Pharmacist Certificate'),
    SHARED_GST,
    SHARED_ADDRESS,
    SHARED_PAN,
  ],
  laboratory: [
    docDef('lab_registration', 'Clinical Establishment / NABL Certificate'),
    docDef('pathologist_registration', 'MD Pathologist Registration', { requiresExpiry: false }),
    SHARED_BMW,
    SHARED_ADDRESS,
    SHARED_PAN,
  ],
  ambulance: [
    docDef('vehicle_rc', 'Commercial Ambulance RC'),
    docDef('fitness_certificate', 'Vehicle Fitness Certificate'),
    docDef('rto_permit', 'RTO Ambulance Permit'),
    docDef('motor_insurance', 'Commercial Vehicle Insurance'),
    docDef('driver_license', 'Driver Commercial Licence'),
    SHARED_PAN,
  ],
  wholesale: [
    docDef('wholesale_drug_license', 'Wholesale Drug Licence (Form 20B/21B)'),
    SHARED_GST,
    docDef('trade_license', 'Trade Licence'),
    SHARED_PAN,
  ],
  radiology: [
    docDef('aerb_registration', 'AERB Registration (X-ray / CT)'),
    docDef('radiologist_registration', 'MD Radiologist Council Registration', { requiresExpiry: false }),
    SHARED_CEA,
    docDef('pcpndt_registration', 'PCPNDT Registration (if Ultrasound)', { required: false }),
    SHARED_PAN,
  ],
  blood: [
    docDef('blood_bank_license', 'Blood Bank Licence (Form 28-C / 28-E)'),
    docDef('medical_officer_registration', 'Transfusion Specialist / Medical Officer Reg.', { requiresExpiry: false }),
    SHARED_BMW,
    SHARED_PAN,
  ],
  ivf: [
    docDef('art_clinic_registration', 'ART Act 2021 Clinic / Bank Registration'),
    docDef('pcpndt_registration', 'PCPNDT Registration'),
    docDef('ivf_specialist_credentials', 'Gynecologist / Embryologist Credentials', { requiresExpiry: false }),
    SHARED_CEA,
    SHARED_PAN,
  ],
  oxygen: [
    docDef('medical_gas_license', 'Medical Gas Drug Licence'),
    docDef('peso_storage_license', 'PESO Oxygen Storage Licence', { required: false }),
    SHARED_GST,
    docDef('trade_license', 'Trade Licence'),
    SHARED_PAN,
  ],
  nursing: [
    docDef('nursing_agency_registration', 'Agency / Shop & Establishment Registration'),
    docDef('nursing_council_registration', 'GNM / B.Sc. & State Nursing Council Reg.'),
    docDef('staff_police_verification', 'Staff Police Verification & ID Policy', { requiresExpiry: false, requiresNumber: false }),
    SHARED_PAN,
  ],
  rehab: [
    docDef('physio_council_registration', 'BPT / MPT & State Physiotherapy Council Reg.'),
    SHARED_CEA,
    SHARED_ID,
    SHARED_PAN,
  ],
  hospital: [
    SHARED_CEA,
    docDef('fire_safety_noc', 'Fire Safety NOC'),
    SHARED_BMW,
    docDef('medical_superintendent_reg', 'Medical Superintendent Registration', { requiresExpiry: false }),
    SHARED_PAN,
  ],
  mediclaim: [
    docDef('irdai_license', 'IRDAI Broker / Corporate Agent / PoSP Licence'),
    docDef('insurer_appointment_letter', 'Insurer Appointment Letters', { requiresExpiry: false, requiresNumber: false }),
    SHARED_GST,
    SHARED_PAN,
  ],
  equipment: [
    SHARED_GST,
    docDef('trade_license', 'Trade Licence'),
    docDef('dealer_authorization', 'Manufacturer / Dealer Authorization', { requiresExpiry: false }),
    docDef('calibration_sop', 'Biomedical Calibration & Sanitisation SOP', { requiresExpiry: false, requiresNumber: false }),
    SHARED_PAN,
  ],
  hearse: [
    docDef('hearse_vehicle_rc', 'Commercial Hearse Vehicle RC'),
    docDef('rto_hearse_permit', 'RTO Permit'),
    docDef('motor_insurance', 'Commercial Vehicle Insurance'),
    docDef('driver_license', 'Driver Commercial Licence'),
    SHARED_PAN,
  ],
  therapies: [
    docDef('practitioner_certification', 'Practitioner Degree / AYUSH / Trade Certificate'),
    SHARED_ADDRESS,
    SHARED_ID,
    SHARED_PAN,
  ],
  other: [
    SHARED_BUSINESS,
    SHARED_PAN,
    SHARED_ID,
    docDef('service_certification', 'Relevant Diploma / Certificate / Licence', { requiresExpiry: false }),
  ],
};

export function getDefaultServiceDocItems(category: string): ServiceDocRuleItem[] {
  const normalized = normalizeServiceCategory(category);
  if (!normalized) return [];
  return DEFAULT_SERVICE_DOCUMENTS[normalized].map(d => ({ ...d }));
}

export function getRequiredDocuments(category: string): readonly string[] {
  return getDefaultServiceDocItems(category)
    .filter(d => d.required)
    .map(d => d.key);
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
