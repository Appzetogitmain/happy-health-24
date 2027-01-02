import mongoose, { Schema, type InferSchemaType, type Model } from 'mongoose';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { now } from '../shared/clock.js';
import { AuditLog, OutboxEvent } from '../shared/audit.js';
import {
  Booking,
  BookingQuote,
  CancellationPolicy,
  CapacityWindow,
  PricingPolicy,
} from '../modules/bookings/bookings.model.js';
import {
  CodPolicy,
  FinancialObligation,
  JournalEntry,
  PaymentAttempt,
  RefundRequest,
} from '../modules/finance/finance.model.js';
import { HandshakeChallenge, Job, NotificationInbox } from '../modules/jobs/jobs.model.js';
import {
  CampRegistration,
  ContentVersion,
  HealthCamp,
  ReportExport,
  SupportCase,
} from '../modules/ops/ops.model.js';
import {
  AmbulanceTrip,
  Appointment,
  DoctorReview,
  LabOrder,
  PharmacyOrder,
  PharmacyQuote,
  PharmacyStock,
  RefillReminder,
  SosIncident,
  SpecimenBarcode,
} from '../modules/services/services.model.js';
import { Account, OrgMembership, OtpChallenge, Session } from '../modules/identity/identity.model.js';
import {
  ConsentReceipt,
  FamilyLink,
  PatientAddress,
  PatientProfile,
  PrivacyRequest,
} from '../modules/patients/patients.model.js';
import { PlatformSetting } from '../modules/platform/platform.model.js';
import { CatalogItem, ProviderOffering } from '../modules/providers/catalog.model.js';
import { Branch, ProviderOrg, ServiceEnrollment, Vehicle } from '../modules/providers/providers.model.js';
import { ServiceFormSchema, ServiceFormSubmission } from '../modules/providers/serviceForms.model.js';
import { DocumentSubmission } from '../modules/providers/verification.model.js';
import {
  Attachment,
  HealthRecord,
  RecordAccessEvent,
  RecordGrant,
} from '../modules/records/records.model.js';

const schemaMigrationSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, trim: true },
    appliedAt: { type: Date, required: true },
  },
  {
    collection: 'schema_migrations',
    versionKey: false,
  },
);

type SchemaMigrationDoc = InferSchemaType<typeof schemaMigrationSchema>;

const SchemaMigration: Model<SchemaMigrationDoc> =
  (mongoose.models.SchemaMigration as Model<SchemaMigrationDoc> | undefined) ??
  mongoose.model<SchemaMigrationDoc>('SchemaMigration', schemaMigrationSchema);

export type Migration = {
  id: string;
  up: () => Promise<void>;
};

export const migrations: Migration[] = [
  {
    id: '20261230_001_c1_core_indexes',
    up: async () => {
      await Promise.all([
        PlatformSetting.createIndexes(),
        AuditLog.createIndexes(),
        OutboxEvent.createIndexes(),
      ]);
    },
  },
  {
    id: '20261230_002_c2_identity_indexes',
    up: async () => {
      await Promise.all([
        Account.createIndexes(),
        OrgMembership.createIndexes(),
        Session.createIndexes(),
        OtpChallenge.createIndexes(),
      ]);
    },
  },
  {
    id: '20261230_003_c3_c4_core_indexes',
    up: async () => {
      await Promise.all([
        PatientProfile.createIndexes(),
        PatientAddress.createIndexes(),
        FamilyLink.createIndexes(),
        ConsentReceipt.createIndexes(),
        PrivacyRequest.createIndexes(),
        Attachment.createIndexes(),
        HealthRecord.createIndexes(),
        RecordGrant.createIndexes(),
        RecordAccessEvent.createIndexes(),
        ProviderOrg.createIndexes(),
        Branch.createIndexes(),
        ServiceEnrollment.createIndexes(),
        Vehicle.createIndexes(),
        DocumentSubmission.createIndexes(),
        CatalogItem.createIndexes(),
        ProviderOffering.createIndexes(),
      ]);
    },
  },
  {
    id: '20261230_004_c5_c6_booking_finance_indexes',
    up: async () => {
      await Promise.all([
        PricingPolicy.createIndexes(),
        CancellationPolicy.createIndexes(),
        CapacityWindow.createIndexes(),
        BookingQuote.createIndexes(),
        Booking.createIndexes(),
        JournalEntry.createIndexes(),
        PaymentAttempt.createIndexes(),
        RefundRequest.createIndexes(),
        CodPolicy.createIndexes(),
        FinancialObligation.createIndexes(),
      ]);
    },
  },
  {
    id: '20261230_005_c7_c8_jobs_services_indexes',
    up: async () => {
      await Promise.all([
        Job.createIndexes(),
        HandshakeChallenge.createIndexes(),
        NotificationInbox.createIndexes(),
        Appointment.createIndexes(),
        PharmacyStock.createIndexes(),
        PharmacyOrder.createIndexes(),
        PharmacyQuote.createIndexes(),
        LabOrder.createIndexes(),
        SpecimenBarcode.createIndexes(),
        AmbulanceTrip.createIndexes(),
        SosIncident.createIndexes(),
      ]);
    },
  },
  {
    id: '20261230_006_c9_ops_indexes',
    up: async () => {
      await Promise.all([
        SupportCase.createIndexes(),
        ContentVersion.createIndexes(),
        HealthCamp.createIndexes(),
        CampRegistration.createIndexes(),
      ]);
    },
  },
  {
    id: '20261230_007_lab_recollection_index',
    up: async () => {
      try {
        await LabOrder.collection.dropIndex('bookingId_1');
      } catch {
        // Index may not exist on fresh databases.
      }
      await LabOrder.collection.createIndex({ bookingId: 1, parentOrderId: 1 });
    },
  },
  {
    id: '20261230_008_p1_gaps_indexes',
    up: async () => {
      await Promise.all([
        DoctorReview.createIndexes(),
        RefillReminder.createIndexes(),
        ReportExport.createIndexes(),
      ]);
    },
  },
  {
    id: '20270102_009_service_forms_indexes',
    up: async () => {
      await Promise.all([
        ServiceFormSchema.createIndexes(),
        ServiceFormSubmission.createIndexes(),
      ]);
    },
  },
];

export async function runMigrations(list: Migration[] = migrations): Promise<string[]> {
  const applied: string[] = [];
  for (const migration of list) {
    const exists = await SchemaMigration.exists({ id: migration.id });
    if (exists) {
      continue;
    }
    await migration.up();
    await SchemaMigration.create({ id: migration.id, appliedAt: now() });
    applied.push(migration.id);
  }
  return applied;
}

const isCli =
  typeof process.argv[1] === 'string' &&
  (process.argv[1].endsWith('migrations.js') || process.argv[1].endsWith('migrations.ts'));

if (isCli) {
  connectDatabase()
    .then(() => runMigrations())
    .then(applied => {
      console.log(
        applied.length === 0
          ? '[migrate] Up to date'
          : `[migrate] Applied: ${applied.join(', ')}`,
      );
    })
    .finally(() => disconnectDatabase())
    .catch(err => {
      console.error('[migrate] Failed:', err instanceof Error ? err.message : err);
      process.exitCode = 1;
    });
}
