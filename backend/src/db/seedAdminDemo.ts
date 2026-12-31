import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { env } from '../config/env.js';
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
import { assertBalancedJournalLines, computePartnerPayableMinor } from '../modules/finance/ledger.js';
import { hashPassword } from '../modules/identity/crypto.js';
import { Account, OrgMembership } from '../modules/identity/identity.model.js';
import { createStaffAccount } from '../modules/identity/identity.service.js';
import { Job } from '../modules/jobs/jobs.model.js';
import { ContentVersion, SupportCase } from '../modules/ops/ops.model.js';
import { PatientAddress, PatientProfile, PrivacyRequest } from '../modules/patients/patients.model.js';
import { CatalogItem, ProviderOffering } from '../modules/providers/catalog.model.js';
import { Branch, ProviderOrg, ServiceEnrollment, Vehicle } from '../modules/providers/providers.model.js';
import { DocumentSubmission } from '../modules/providers/verification.model.js';
import {
  AmbulanceTrip,
  Appointment,
  DoctorReview,
  LabOrder,
  PharmacyOrder,
  PharmacyQuote,
  PharmacyStock,
  SosIncident,
} from '../modules/services/services.model.js';
import { AuditLog, OutboxEvent } from '../shared/audit.js';
import { now } from '../shared/clock.js';
import { INITIAL_CATEGORIES } from '../shared/contracts.js';
import { seedMasterCatalog } from './seedCatalog.js';
import { seedDevPolicies } from './seedDevPolicies.js';

// DEV/STAGING ONLY — idempotent demo seed covering every live admin page and partner detail tab.
// All records use DEMO-*/demo_* identifiers so existing records stay untouched.
export async function seedAdminDemo() {
  if (env.isProduction) {
    throw new Error('Refusing to run seedAdminDemo in production');
  }

  await seedMasterCatalog();
  const current = now();
  const daysAgo = (d: number) => new Date(current.getTime() - d * 86_400_000);
  const daysAhead = (d: number) => new Date(current.getTime() + d * 86_400_000);

  // 1. Admin staff (keeps any existing admins untouched)
  const ensureStaff = async (email: string, displayName: string, staffRole: 'super_admin' | 'operations' | 'finance' | 'verification') => {
    let acc = await Account.findOne({ context: 'admin', email }).lean();
    if (!acc) {
      await createStaffAccount({
        email,
        displayName,
        password: process.env.SEED_DEMO_PASSWORD ?? 'DemoAdmin@123',
        staffRole,
        actorId: 'seed-admin-demo',
        requestId: 'seed-admin-demo',
      });
      acc = await Account.findOne({ context: 'admin', email }).lean();
    }
    if (!acc) throw new Error(`Failed to ensure admin staff ${email}`);
    return acc;
  };

  const existingSuperAdmin = await Account.findOne({ context: 'admin', staffRole: 'super_admin' }).lean();
  const superAdmin = existingSuperAdmin ?? (await ensureStaff('dev-admin@hh24.local', 'Dev Admin', 'super_admin'));
  const opsStaff = await ensureStaff('demo-ops@demo.hh24.local', '[DEMO] Rohan Ops Lead', 'operations');
  const finStaff = await ensureStaff('demo-finance@demo.hh24.local', '[DEMO] Meenal Finance', 'finance');
  await ensureStaff('demo-verify@demo.hh24.local', '[DEMO] Siddharth Verifier', 'verification');

  // 2. Policies (upsert v1 only if missing)
  for (const category of INITIAL_CATEGORIES) {
    await PricingPolicy.updateOne(
      { category, version: 1 },
      {
        $setOnInsert: {
          active: true,
          platformFeeMinor: 2500,
          platformFeeBps: 0,
          deliveryFeeMinor: category === 'pharmacy' || category === 'laboratory' ? 4000 : 0,
          taxBps: 1800,
          currency: 'INR',
          approvedBy: superAdmin._id,
          effectiveAt: daysAgo(30),
        },
      },
      { upsert: true },
    );
    await CancellationPolicy.updateOne(
      { category, version: 1 },
      {
        $setOnInsert: {
          active: true,
          cutoffMinutesBeforeStart: 60,
          refundPercentBeforeCutoff: 100,
          refundPercentAfterCutoff: 50,
          approvedBy: superAdmin._id,
          effectiveAt: daysAgo(30),
        },
      },
      { upsert: true },
    );
    await CodPolicy.updateOne(
      { category, version: 1 },
      {
        $setOnInsert: {
          active: true,
          enabled: true,
          maxExposureMinor: 500_000,
          currency: 'INR',
          approvedBy: superAdmin._id,
          effectiveAt: daysAgo(30),
        },
      },
      { upsert: true },
    );
  }

  // 3. Content & legal (published + 1 draft to demo Publish action)
  await seedDevPolicies();
  await ContentVersion.updateOne(
    { slug: 'demo-welcome-banner', locale: 'en', version: 1 },
    {
      $setOnInsert: {
        title: '[DEMO] Monsoon Health Checkup Campaign',
        body: 'Flat 20% off preventive lab packages across Vadodara, Indore, and Surat this month. Sample draft ready for publish testing.',
        status: 'draft',
        createdBy: opsStaff._id,
        approvedBy: null,
        publishedAt: null,
      },
    },
    { upsert: true },
  );

  // 4. Partner organizations (2 active, 1 draft/pending, 1 suspended/rejected)
  const ensurePartner = async (opts: {
    phone: string;
    email: string;
    ownerName: string;
    legalName: string;
    displayName: string;
    status: 'draft' | 'active' | 'suspended';
    suspensionReason?: string;
    createdAt: Date;
  }) => {
    const owner = await Account.findOneAndUpdate(
      { context: 'partner', phone: opts.phone },
      { $setOnInsert: { displayName: opts.ownerName, email: opts.email, status: 'active' } },
      { upsert: true, new: true },
    );
    const org = await ProviderOrg.findOneAndUpdate(
      { ownerAccountId: owner._id, legalName: opts.legalName },
      {
        $setOnInsert: {
          displayName: opts.displayName,
          status: opts.status,
          suspensionReason: opts.suspensionReason ?? '',
          createdAt: opts.createdAt,
        },
      },
      { upsert: true, new: true },
    );
    await OrgMembership.updateOne(
      { accountId: owner._id, organizationId: org._id },
      { $setOnInsert: { role: 'owner', status: 'active', branchIds: [] } },
      { upsert: true },
    );
    return { owner, org };
  };

  const apex = await ensurePartner({
    phone: '+919900001001',
    email: 'apex@demo.hh24.local',
    ownerName: 'Dr. Kavita Mehta',
    legalName: 'Apex Multispeciality Healthcare Pvt Ltd',
    displayName: '[DEMO] Apex Multispeciality',
    status: 'active',
    createdAt: daysAgo(28),
  });
  const greencross = await ensurePartner({
    phone: '+919900001002',
    email: 'greencross@demo.hh24.local',
    ownerName: 'Nitin Shah',
    legalName: 'GreenCross Diagnostics LLP',
    displayName: '[DEMO] GreenCross Diagnostics',
    status: 'active',
    createdAt: daysAgo(21),
  });
  const sunrise = await ensurePartner({
    phone: '+919900001003',
    email: 'sunrise@demo.hh24.local',
    ownerName: 'Dr. Anil Kulkarni',
    legalName: 'Sunrise Care Clinic',
    displayName: '[DEMO] Sunrise Care Clinic',
    status: 'draft',
    createdAt: daysAgo(4),
  });
  const rapidmed = await ensurePartner({
    phone: '+919900001004',
    email: 'rapidmed@demo.hh24.local',
    ownerName: 'Farhan Sheikh',
    legalName: 'RapidMed Ambulance Services',
    displayName: '[DEMO] RapidMed Ambulance',
    status: 'suspended',
    suspensionReason: 'Motor insurance certificate expired during review',
    createdAt: daysAgo(15),
  });

  // 5. Branches
  const ensureBranch = (orgId: typeof apex.org._id, spec: {
    name: string;
    city: string;
    state: string;
    postalCode: string;
    addressLine: string;
    online: boolean;
    suspended?: boolean;
    suspensionReason?: string;
    serviceAreas: string[];
  }) =>
    Branch.findOneAndUpdate(
      { organizationId: orgId, name: spec.name },
      {
        $setOnInsert: {
          city: spec.city,
          state: spec.state,
          postalCode: spec.postalCode,
          addressLine: spec.addressLine,
          timeZone: 'Asia/Kolkata',
          online: spec.online,
          suspended: spec.suspended ?? false,
          suspensionReason: spec.suspensionReason ?? '',
          serviceAreas: spec.serviceAreas,
        },
      },
      { upsert: true, new: true },
    );

  const apexIndore = await ensureBranch(apex.org._id, {
    name: 'Vijay Nagar Hub',
    city: 'Indore',
    state: 'Madhya Pradesh',
    postalCode: '452010',
    addressLine: 'Plot 14, AB Road, Vijay Nagar',
    online: true,
    serviceAreas: ['452010', '452001', '452020'],
  });
  const apexBhopal = await ensureBranch(apex.org._id, {
    name: 'Arera Colony Branch',
    city: 'Bhopal',
    state: 'Madhya Pradesh',
    postalCode: '462016',
    addressLine: 'E-4/82 Arera Colony',
    online: false,
    serviceAreas: ['462016', '462003'],
  });
  const gcSurat = await ensureBranch(greencross.org._id, {
    name: 'Vesu Diagnostics Centre',
    city: 'Surat',
    state: 'Gujarat',
    postalCode: '395007',
    addressLine: '204 Velocity Hub, Vesu',
    online: true,
    serviceAreas: ['395007', '395001'],
  });
  const sunriseVad = await ensureBranch(sunrise.org._id, {
    name: 'Alkapuri Clinic',
    city: 'Vadodara',
    state: 'Gujarat',
    postalCode: '390007',
    addressLine: '12 RC Dutt Road, Alkapuri',
    online: false,
    serviceAreas: ['390007'],
  });
  const rapidAhd = await ensureBranch(rapidmed.org._id, {
    name: 'SG Highway Base',
    city: 'Ahmedabad',
    state: 'Gujarat',
    postalCode: '380054',
    addressLine: 'Near Prahlad Nagar Circle',
    online: false,
    suspended: true,
    suspensionReason: 'Insurance expired',
    serviceAreas: ['380054', '380015'],
  });

  // 6. Enrollments & Offerings
  const ensureEnrollment = (
    orgId: typeof apex.org._id,
    branchId: typeof apexIndore._id,
    category: (typeof INITIAL_CATEGORIES)[number],
    verificationStatus: 'draft' | 'submitted' | 'under_review' | 'changes_requested' | 'approved' | 'rejected',
    online: boolean,
    suspended = false,
  ) =>
    ServiceEnrollment.findOneAndUpdate(
      { branchId, category },
      {
        $setOnInsert: {
          organizationId: orgId,
          verificationStatus,
          licenceExpiryDate: verificationStatus === 'rejected' ? '2025-11-30' : '2030-12-31',
          suspended,
          online,
          ruleVersion: 'v1',
        },
      },
      { upsert: true, new: true },
    );

  const apexDocEnr = await ensureEnrollment(apex.org._id, apexIndore._id, 'doctor', 'approved', true);
  const apexPhmEnr = await ensureEnrollment(apex.org._id, apexIndore._id, 'pharmacy', 'approved', true);
  const apexLabEnr = await ensureEnrollment(apex.org._id, apexIndore._id, 'laboratory', 'approved', true);
  const apexAmbEnr = await ensureEnrollment(apex.org._id, apexIndore._id, 'ambulance', 'approved', true);
  await ensureEnrollment(apex.org._id, apexBhopal._id, 'doctor', 'under_review', false);

  const gcLabEnr = await ensureEnrollment(greencross.org._id, gcSurat._id, 'laboratory', 'approved', true);
  await ensureEnrollment(greencross.org._id, gcSurat._id, 'pharmacy', 'approved', true);
  const sunriseDocEnr = await ensureEnrollment(sunrise.org._id, sunriseVad._id, 'doctor', 'submitted', false);
  const rapidAmbEnr = await ensureEnrollment(rapidmed.org._id, rapidAhd._id, 'ambulance', 'rejected', false, true);

  const ensureOffering = async (spec: {
    orgId: typeof apex.org._id;
    branchId: typeof apexIndore._id;
    enrollmentId: typeof apexDocEnr._id;
    category: (typeof INITIAL_CATEGORIES)[number];
    code: string;
    title: string;
    priceMinor: number;
    serviceAreas: string[];
    available?: boolean;
  }) => {
    const catItem = await CatalogItem.findOne({ category: spec.category, code: spec.code }).lean();
    if (!catItem) throw new Error(`Missing catalog item ${spec.category}/${spec.code}`);
    return ProviderOffering.findOneAndUpdate(
      { branchId: spec.branchId, catalogItemId: catItem._id },
      {
        $setOnInsert: {
          organizationId: spec.orgId,
          enrollmentId: spec.enrollmentId,
          category: spec.category,
          title: spec.title,
          priceMinor: spec.priceMinor,
          currency: 'INR',
          available: spec.available ?? true,
          serviceAreas: spec.serviceAreas,
        },
      },
      { upsert: true, new: true },
    );
  };

  const offApexDoc = await ensureOffering({
    orgId: apex.org._id,
    branchId: apexIndore._id,
    enrollmentId: apexDocEnr._id,
    category: 'doctor',
    code: 'DOC-GEN',
    title: 'General Physician Consultation',
    priceMinor: 50_000,
    serviceAreas: ['452010', '452001'],
  });
  const offApexCard = await ensureOffering({
    orgId: apex.org._id,
    branchId: apexIndore._id,
    enrollmentId: apexDocEnr._id,
    category: 'doctor',
    code: 'DOC-CARD',
    title: 'Cardiologist Consultation',
    priceMinor: 75_000,
    serviceAreas: ['452010'],
  });
  const offApexPhm = await ensureOffering({
    orgId: apex.org._id,
    branchId: apexIndore._id,
    enrollmentId: apexPhmEnr._id,
    category: 'pharmacy',
    code: 'PHM-OTC',
    title: 'Paracetamol 500mg + Vitamin C Combo',
    priceMinor: 43_000,
    serviceAreas: ['452010', '452020'],
  });
  const offApexPhmRx = await ensureOffering({
    orgId: apex.org._id,
    branchId: apexIndore._id,
    enrollmentId: apexPhmEnr._id,
    category: 'pharmacy',
    code: 'PHM-RX',
    title: 'Chronic Cardiac Care Refill Pack',
    priceMinor: 25_500,
    serviceAreas: ['452010'],
  });
  const offApexLab = await ensureOffering({
    orgId: apex.org._id,
    branchId: apexIndore._id,
    enrollmentId: apexLabEnr._id,
    category: 'laboratory',
    code: 'LAB-CBC',
    title: 'Complete Blood Count (CBC) + TSH',
    priceMinor: 85_000,
    serviceAreas: ['452010', '452001'],
  });
  const offApexAmb = await ensureOffering({
    orgId: apex.org._id,
    branchId: apexIndore._id,
    enrollmentId: apexAmbEnr._id,
    category: 'ambulance',
    code: 'AMB-ALS',
    title: 'ALS Ambulance Emergency Transfer',
    priceMinor: 160_000,
    serviceAreas: ['452010', '452001', '452020'],
  });
  const offGcLab = await ensureOffering({
    orgId: greencross.org._id,
    branchId: gcSurat._id,
    enrollmentId: gcLabEnr._id,
    category: 'laboratory',
    code: 'LAB-LIPID',
    title: 'Full Body Lipid & HbA1c Panel',
    priceMinor: 110_000,
    serviceAreas: ['395007', '395001'],
  });

  await PharmacyStock.updateOne(
    { offeringId: offApexPhm._id },
    {
      $setOnInsert: {
        organizationId: apex.org._id,
        branchId: apexIndore._id,
        batchCode: 'DEMO-BATCH-A1',
        expiryDate: '2028-09-30',
        quantityOnHand: 120,
        quantityReserved: 4,
      },
    },
    { upsert: true },
  );
  await PharmacyStock.updateOne(
    { offeringId: offApexPhmRx._id },
    {
      $setOnInsert: {
        organizationId: apex.org._id,
        branchId: apexIndore._id,
        batchCode: 'DEMO-BATCH-RX2',
        expiryDate: '2027-06-30',
        quantityOnHand: 35,
        quantityReserved: 2,
      },
    },
    { upsert: true },
  );

  // Capacity windows (tomorrow)
  const slotStart = new Date(daysAhead(1));
  slotStart.setUTCHours(4, 30, 0, 0);
  await CapacityWindow.updateOne(
    { branchId: apexIndore._id, resourceKey: 'doctor-demo', startAt: slotStart, endAt: new Date(slotStart.getTime() + 3_600_000) },
    {
      $setOnInsert: {
        organizationId: apex.org._id,
        enrollmentId: apexDocEnr._id,
        category: 'doctor',
        maxUnits: 4,
        reservedUnits: 1,
      },
    },
    { upsert: true },
  );

  // 7. Riders & Staff Memberships
  const riderPasswordHash = await hashPassword(process.env.SEED_DEMO_PASSWORD ?? 'DemoRider@123');
  const ensureRider = async (opts: {
    username: string;
    displayName: string;
    phone: string;
    status: 'active' | 'suspended';
    deactivationReason?: string;
    orgId: typeof apex.org._id;
    branchIds: Array<typeof apexIndore._id>;
    role: 'driver' | 'staff' | 'lab_staff' | 'pharmacist';
    membershipStatus?: 'active' | 'suspended';
  }) => {
    const acc = await Account.findOneAndUpdate(
      { context: 'rider', username: opts.username },
      {
        $setOnInsert: {
          displayName: opts.displayName,
          phone: opts.phone,
          status: opts.status,
          deactivationReason: opts.deactivationReason ?? '',
          passwordHash: riderPasswordHash,
        },
      },
      { upsert: true, new: true },
    );
    await OrgMembership.updateOne(
      { accountId: acc._id, organizationId: opts.orgId },
      {
        $setOnInsert: {
          role: opts.role,
          status: opts.membershipStatus ?? (opts.status === 'active' ? 'active' : 'suspended'),
          branchIds: opts.branchIds,
        },
      },
      { upsert: true },
    );
    return acc;
  };

  const riderArjun = await ensureRider({
    username: 'demo_rider_arjun',
    displayName: 'Arjun Rathore',
    phone: '+919900002001',
    status: 'active',
    orgId: apex.org._id,
    branchIds: [apexIndore._id],
    role: 'driver',
  });
  const riderVikram = await ensureRider({
    username: 'demo_rider_vikram',
    displayName: 'Vikram Chauhan',
    phone: '+919900002002',
    status: 'active',
    orgId: apex.org._id,
    branchIds: [apexIndore._id, apexBhopal._id],
    role: 'staff',
  });
  const riderKiran = await ensureRider({
    username: 'demo_rider_kiran',
    displayName: 'Kiran Solanki',
    phone: '+919900002003',
    status: 'suspended',
    deactivationReason: 'Driving licence verification failed',
    orgId: rapidmed.org._id,
    branchIds: [rapidAhd._id],
    role: 'driver',
    membershipStatus: 'suspended',
  });
  const riderMeera = await ensureRider({
    username: 'demo_rider_meera',
    displayName: 'Meera Joshi',
    phone: '+919900002004',
    status: 'active',
    orgId: greencross.org._id,
    branchIds: [gcSurat._id],
    role: 'lab_staff',
  });

  // Extra partner staff for Team tab
  const apexPharmacist = await Account.findOneAndUpdate(
    { context: 'partner', phone: '+919900001011' },
    { $setOnInsert: { displayName: 'Deepak Trivedi', email: 'deepak.pharma@demo.hh24.local', status: 'active' } },
    { upsert: true, new: true },
  );
  await OrgMembership.updateOne(
    { accountId: apexPharmacist._id, organizationId: apex.org._id },
    { $setOnInsert: { role: 'pharmacist', status: 'active', branchIds: [apexIndore._id] } },
    { upsert: true },
  );

  // 8. Vehicles
  const vehAls = await Vehicle.findOneAndUpdate(
    { organizationId: apex.org._id, registrationNumber: 'MP09DM1001' },
    {
      $setOnInsert: {
        branchId: apexIndore._id,
        vehicleType: 'als',
        capabilities: ['oxygen', 'ventilator', 'monitor'],
        verificationStatus: 'approved',
        fitnessExpiryDate: '2029-08-31',
        insuranceExpiryDate: '2028-12-31',
        assignedDriverAccountId: riderArjun._id,
        active: true,
        suspended: false,
      },
    },
    { upsert: true, new: true },
  );
  await Vehicle.findOneAndUpdate(
    { organizationId: apex.org._id, registrationNumber: 'MP09DM1002' },
    {
      $setOnInsert: {
        branchId: apexIndore._id,
        vehicleType: 'two_wheeler',
        capabilities: ['cold_box'],
        verificationStatus: 'submitted',
        fitnessExpiryDate: '2028-05-15',
        insuranceExpiryDate: '2027-10-10',
        assignedDriverAccountId: riderVikram._id,
        active: true,
        suspended: false,
      },
    },
    { upsert: true, new: true },
  );
  await Vehicle.findOneAndUpdate(
    { organizationId: rapidmed.org._id, registrationNumber: 'GJ01DM9001' },
    {
      $setOnInsert: {
        branchId: rapidAhd._id,
        vehicleType: 'bls',
        capabilities: ['oxygen', 'stretcher'],
        verificationStatus: 'expired',
        fitnessExpiryDate: '2025-09-01',
        insuranceExpiryDate: '2025-11-30',
        assignedDriverAccountId: riderKiran._id,
        active: false,
        suspended: true,
      },
    },
    { upsert: true, new: true },
  );

  // 9. Verification documents (pending, under_review, changes_requested, approved, rejected)
  const ensureDoc = (spec: {
    subjectType: 'organization' | 'branch' | 'enrollment' | 'person' | 'vehicle';
    subjectId: typeof apex.org._id;
    organizationId: typeof apex.org._id;
    documentType: string;
    documentNumber: string;
    expiryDate: string | null;
    reviewStatus: 'submitted' | 'under_review' | 'changes_requested' | 'approved' | 'rejected';
    externalCheckStatus: 'pending' | 'unavailable' | 'passed' | 'failed';
    reviewNotes?: string;
    submittedBy: typeof apex.owner._id;
    submittedAt: Date;
  }) =>
    DocumentSubmission.updateOne(
      { subjectType: spec.subjectType, subjectId: spec.subjectId, documentType: spec.documentType, version: 1 },
      {
        $setOnInsert: {
          organizationId: spec.organizationId,
          ruleVersion: 'v1',
          documentNumber: spec.documentNumber,
          expiryDate: spec.expiryDate,
          reviewStatus: spec.reviewStatus,
          externalCheckStatus: spec.externalCheckStatus,
          reviewNotes: spec.reviewNotes ?? '',
          reviewedBy: spec.reviewStatus === 'approved' || spec.reviewStatus === 'rejected' ? superAdmin._id : null,
          reviewedAt: spec.reviewStatus === 'approved' || spec.reviewStatus === 'rejected' ? daysAgo(2) : null,
          submittedBy: spec.submittedBy,
          submittedAt: spec.submittedAt,
        },
      },
      { upsert: true },
    );

  await ensureDoc({
    subjectType: 'enrollment', subjectId: apexPhmEnr._id, organizationId: apex.org._id,
    documentType: 'drug_license', documentNumber: 'DEMO-DL-MP-4421', expiryDate: '2030-03-31',
    reviewStatus: 'approved', externalCheckStatus: 'passed', submittedBy: apex.owner._id, submittedAt: daysAgo(25),
  });
  await ensureDoc({
    subjectType: 'enrollment', subjectId: apexDocEnr._id, organizationId: apex.org._id,
    documentType: 'medical_registration', documentNumber: 'DEMO-MCI-8812', expiryDate: '2029-12-31',
    reviewStatus: 'approved', externalCheckStatus: 'passed', submittedBy: apex.owner._id, submittedAt: daysAgo(25),
  });
  await ensureDoc({
    subjectType: 'organization', subjectId: apex.org._id, organizationId: apex.org._id,
    documentType: 'gst_certificate', documentNumber: '23DEMO1234A1Z5', expiryDate: null,
    reviewStatus: 'submitted', externalCheckStatus: 'pending', submittedBy: apex.owner._id, submittedAt: daysAgo(1),
  });
  await ensureDoc({
    subjectType: 'enrollment', subjectId: sunriseDocEnr._id, organizationId: sunrise.org._id,
    documentType: 'medical_registration', documentNumber: 'DEMO-GMC-5532', expiryDate: '2029-06-30',
    reviewStatus: 'submitted', externalCheckStatus: 'pending', submittedBy: sunrise.owner._id, submittedAt: daysAgo(3),
  });
  await ensureDoc({
    subjectType: 'branch', subjectId: sunriseVad._id, organizationId: sunrise.org._id,
    documentType: 'clinic_address_proof', documentNumber: 'DEMO-UTIL-901', expiryDate: null,
    reviewStatus: 'changes_requested', externalCheckStatus: 'unavailable',
    reviewNotes: 'Upload clearer utility bill showing full postal code.', submittedBy: sunrise.owner._id, submittedAt: daysAgo(2),
  });
  await ensureDoc({
    subjectType: 'enrollment', subjectId: rapidAmbEnr._id, organizationId: rapidmed.org._id,
    documentType: 'motor_insurance', documentNumber: 'DEMO-INS-EXP01', expiryDate: '2025-11-30',
    reviewStatus: 'rejected', externalCheckStatus: 'failed',
    reviewNotes: 'Policy expired. Upload renewed insurance.', submittedBy: rapidmed.owner._id, submittedAt: daysAgo(12),
  });
  await ensureDoc({
    subjectType: 'person', subjectId: riderArjun._id, organizationId: apex.org._id,
    documentType: 'driver_license', documentNumber: 'DEMO-MP09-2022001', expiryDate: '2032-04-30',
    reviewStatus: 'approved', externalCheckStatus: 'passed', submittedBy: apex.owner._id, submittedAt: daysAgo(20),
  });
  await ensureDoc({
    subjectType: 'person', subjectId: riderVikram._id, organizationId: apex.org._id,
    documentType: 'government_id', documentNumber: 'DEMO-ID-7788', expiryDate: null,
    reviewStatus: 'under_review', externalCheckStatus: 'pending', submittedBy: apex.owner._id, submittedAt: daysAgo(1),
  });
  await ensureDoc({
    subjectType: 'person', subjectId: riderKiran._id, organizationId: rapidmed.org._id,
    documentType: 'driver_license', documentNumber: 'DEMO-GJ01-BAD', expiryDate: '2025-01-01',
    reviewStatus: 'rejected', externalCheckStatus: 'failed',
    reviewNotes: 'Expired driving licence.', submittedBy: rapidmed.owner._id, submittedAt: daysAgo(10),
  });
  await ensureDoc({
    subjectType: 'person', subjectId: riderMeera._id, organizationId: greencross.org._id,
    documentType: 'pathologist_registration', documentNumber: 'DEMO-LAB-3344', expiryDate: '2030-01-31',
    reviewStatus: 'approved', externalCheckStatus: 'passed', submittedBy: greencross.owner._id, submittedAt: daysAgo(18),
  });

  // 10. Patients, family profiles, and addresses
  const ensurePatient = async (spec: {
    phone: string;
    email: string;
    displayName: string;
    status: 'active' | 'suspended';
    deactivationReason?: string;
    gender?: 'female' | 'male';
    dob?: string;
    bloodGroup?: string;
    emergencyContact?: { name: string; phone: string; relation: string };
    familyCount?: number;
    addresses: Array<{ label: string; line1: string; city: string; state: string; postalCode: string; isDefault: boolean }>;
  }) => {
    const acc = await Account.findOneAndUpdate(
      { context: 'patient', phone: spec.phone },
      {
        $setOnInsert: {
          email: spec.email,
          displayName: spec.displayName,
          status: spec.status,
          deactivationReason: spec.deactivationReason ?? '',
        },
      },
      { upsert: true, new: true },
    );
    let selfProfile = await PatientProfile.findOne({ accountId: acc._id, kind: 'self' });
    if (!selfProfile && spec.gender) {
      selfProfile = await PatientProfile.create({
        accountId: acc._id,
        createdByAccountId: acc._id,
        kind: 'self',
        fullName: spec.displayName,
        dob: spec.dob ?? null,
        gender: spec.gender,
        contactPhone: spec.phone,
        bloodGroup: spec.bloodGroup ?? null,
        emergencyContact: spec.emergencyContact ?? { name: '', phone: '', relation: '' },
        isMinor: false,
      });
    } else if (!selfProfile) {
      selfProfile = await PatientProfile.create({
        accountId: acc._id,
        createdByAccountId: acc._id,
        kind: 'self',
        fullName: spec.displayName,
        gender: 'prefer_not_to_say',
        contactPhone: spec.phone,
        isMinor: false,
      });
    }
    for (let i = 0; i < (spec.familyCount ?? 0); i++) {
      const famName = `${spec.displayName.split(' ')[0]} Family ${i + 1}`;
      await PatientProfile.updateOne(
        { createdByAccountId: acc._id, kind: 'family', fullName: famName },
        {
          $setOnInsert: {
            gender: i % 2 === 0 ? 'male' : 'female',
            bloodGroup: spec.bloodGroup ?? 'O+',
            isMinor: i === 1,
          },
        },
        { upsert: true },
      );
    }
    for (const addr of spec.addresses) {
      await PatientAddress.updateOne(
        { ownerAccountId: acc._id, label: addr.label },
        {
          $setOnInsert: {
            patientId: selfProfile._id,
            line1: addr.line1,
            city: addr.city,
            state: addr.state,
            postalCode: addr.postalCode,
            country: 'IN',
            isDefault: addr.isDefault,
          },
        },
        { upsert: true },
      );
    }
    return { acc, profile: selfProfile };
  };

  const priya = await ensurePatient({
    phone: '+919900003001', email: 'priya@demo.hh24.local', displayName: 'Priya Sharma', status: 'active',
    gender: 'female', dob: '1994-05-12', bloodGroup: 'O+',
    emergencyContact: { name: 'Rohit Sharma', phone: '+919900003099', relation: 'Spouse' },
    familyCount: 2,
    addresses: [
      { label: 'Home', line1: '42 Scheme 54, Vijay Nagar', city: 'Indore', state: 'Madhya Pradesh', postalCode: '452010', isDefault: true },
      { label: 'Parents', line1: '18 Arera Colony', city: 'Bhopal', state: 'Madhya Pradesh', postalCode: '462016', isDefault: false },
    ],
  });
  const ramesh = await ensurePatient({
    phone: '+919900003002', email: 'ramesh@demo.hh24.local', displayName: 'Ramesh Verma', status: 'active',
    gender: 'male', dob: '1968-11-20', bloodGroup: 'B+',
    emergencyContact: { name: 'Sunita Verma', phone: '+919900003098', relation: 'Wife' },
    addresses: [
      { label: 'Home', line1: 'B-204 VIP Road, Vesu', city: 'Surat', state: 'Gujarat', postalCode: '395007', isDefault: true },
    ],
  });
  const ananya = await ensurePatient({
    phone: '+919900003003', email: 'ananya@demo.hh24.local', displayName: 'Ananya Desai', status: 'active',
    gender: 'female', dob: '1998-03-04', bloodGroup: 'A+',
    addresses: [
      { label: 'Home', line1: '9 Gotri Road', city: 'Vadodara', state: 'Gujarat', postalCode: '390021', isDefault: true },
    ],
  });
  const kabir = await ensurePatient({
    phone: '+919900003004', email: 'kabir@demo.hh24.local', displayName: 'Kabir Nair', status: 'active',
    gender: 'male', dob: '1989-07-19', bloodGroup: 'AB+',
    emergencyContact: { name: 'Aarti Nair', phone: '+919900003097', relation: 'Sister' },
    addresses: [
      { label: 'Home', line1: '77 Palasia Square', city: 'Indore', state: 'Madhya Pradesh', postalCode: '452001', isDefault: true },
    ],
  });
  const neha = await ensurePatient({
    phone: '+919900003005', email: 'neha@demo.hh24.local', displayName: 'Neha Joshi', status: 'suspended',
    deactivationReason: 'Flagged for repeated COD refusal disputes',
    addresses: [],
  });

  // 11. Bookings + Quotes + Payments + Balanced Journal Entries + Obligations + Refunds
  const ensureBookingBundle = async (spec: {
    displayRef: string;
    orgId: typeof apex.org._id;
    branchId: typeof apexIndore._id;
    enrollmentId: typeof apexDocEnr._id;
    category: (typeof INITIAL_CATEGORIES)[number];
    booker: typeof priya;
    offering: typeof offApexDoc;
    qty?: number;
    deliveryFeeMinor?: number;
    platformFeeMinor?: number;
    taxMinor?: number;
    status: 'confirmed' | 'in_progress' | 'completed' | 'cancelled';
    paymentStatus: 'unpaid' | 'pending' | 'captured' | 'cash_collected' | 'refunded';
    paymentMethod: 'online' | 'cod';
    paymentAttemptStatus: 'pending' | 'captured' | 'cash_collected' | 'failed';
    obligationStatus?: 'not_eligible' | 'eligible' | 'held' | 'scheduled' | 'settled' | 'voided';
    obligationKind?: 'partner_payout' | 'cod_fee_receivable';
    holdReason?: string;
    cancellationReason?: string;
    refund?: { amountMinor: number; status: 'reserved' | 'settled'; reason: string };
    createdAt: Date;
    scheduledStartAt?: Date;
  }) => {
    const qty = spec.qty ?? 1;
    const subtotalMinor = spec.offering.priceMinor * qty;
    const platformFeeMinor = spec.platformFeeMinor ?? 2500;
    const deliveryFeeMinor = spec.deliveryFeeMinor ?? 0;
    const taxMinor = spec.taxMinor ?? 9000;
    const totalMinor = subtotalMinor + platformFeeMinor + deliveryFeeMinor + taxMinor;

    let booking = await Booking.findOne({ displayRef: spec.displayRef });
    if (!booking) {
      const quote = await BookingQuote.create({
        bookerAccountId: spec.booker.acc._id,
        patientId: spec.booker.profile._id,
        organizationId: spec.orgId,
        branchId: spec.branchId,
        enrollmentId: spec.enrollmentId,
        category: spec.category,
        scheduledStartAt: spec.scheduledStartAt ?? null,
        items: [{ offeringId: spec.offering._id, titleSnapshot: spec.offering.title, unitPriceMinor: spec.offering.priceMinor, qty, lineTotalMinor: subtotalMinor }],
        subtotalMinor,
        platformFeeMinor,
        deliveryFeeMinor,
        taxMinor,
        totalMinor,
        currency: 'INR',
        pricingPolicyVersion: 1,
        status: 'accepted',
        expiresAt: daysAhead(1),
        createdAt: spec.createdAt,
      });

      booking = await Booking.create({
        displayRef: spec.displayRef,
        bookerAccountId: spec.booker.acc._id,
        patientId: spec.booker.profile._id,
        organizationId: spec.orgId,
        branchId: spec.branchId,
        enrollmentId: spec.enrollmentId,
        category: spec.category,
        quoteId: quote._id,
        scheduledStartAt: spec.scheduledStartAt ?? null,
        items: [{ offeringId: spec.offering._id, titleSnapshot: spec.offering.title, unitPriceMinor: spec.offering.priceMinor, qty, lineTotalMinor: subtotalMinor }],
        amounts: { subtotalMinor, platformFeeMinor, deliveryFeeMinor, taxMinor, totalMinor, currency: 'INR', pricingPolicyVersion: 1 },
        status: spec.status,
        paymentStatus: spec.paymentStatus,
        cancellationReason: spec.cancellationReason ?? '',
        cancelledAt: spec.status === 'cancelled' ? spec.createdAt : null,
        refundAmountMinor: spec.refund?.amountMinor ?? 0,
        createdAt: spec.createdAt,
      });
    }

    const attempt = await PaymentAttempt.findOneAndUpdate(
      { payerAccountId: spec.booker.acc._id, idempotencyKey: `DEMO-PAY-${spec.displayRef}` },
      {
        $setOnInsert: {
          bookingId: booking._id,
          provider: spec.paymentMethod === 'online' ? 'razorpay' : 'test_fixture',
          gatewayOrderId: spec.paymentMethod === 'online' ? `order_${spec.displayRef}` : undefined,
          externalRef: spec.paymentAttemptStatus === 'captured' ? `pay_${spec.displayRef}` : undefined,
          method: spec.paymentMethod,
          amountMinor: totalMinor,
          currency: 'INR',
          status: spec.paymentAttemptStatus,
          capturedAt: spec.paymentAttemptStatus === 'captured' || spec.paymentAttemptStatus === 'cash_collected' ? spec.createdAt : null,
          createdAt: spec.createdAt,
        },
      },
      { upsert: true, new: true },
    );

    // Every captured online payment MUST have a balanced JournalEntry debiting customer_clearing
    // so Admin Dashboard reconciliation reports "Balanced".
    if (spec.paymentAttemptStatus === 'captured') {
      const partnerPayable = computePartnerPayableMinor({ totalMinor, platformFeeMinor, taxMinor });
      const lines = [
        { accountCode: 'customer_clearing' as const, direction: 'debit' as const, amountMinor: totalMinor, entityId: spec.booker.acc._id.toString() },
        ...(partnerPayable > 0
          ? [{ accountCode: 'partner_payable' as const, direction: 'credit' as const, amountMinor: partnerPayable, entityId: spec.orgId.toString() }]
          : []),
        ...(platformFeeMinor > 0
          ? [{ accountCode: 'platform_revenue' as const, direction: 'credit' as const, amountMinor: platformFeeMinor, entityId: null }]
          : []),
        ...(taxMinor > 0
          ? [{ accountCode: 'tax_liability' as const, direction: 'credit' as const, amountMinor: taxMinor, entityId: null }]
          : []),
      ];
      assertBalancedJournalLines(lines);
      await JournalEntry.updateOne(
        { entryKey: `DEMO-JE-${spec.displayRef}` },
        {
          $setOnInsert: {
            currency: 'INR',
            lines,
            referenceType: 'booking',
            referenceId: booking._id.toString(),
            description: `[DEMO] Captured payment for ${spec.displayRef}`,
            postedAt: spec.createdAt,
          },
        },
        { upsert: true },
      );
    }

    if (spec.refund) {
      await RefundRequest.updateOne(
        { idempotencyKey: `DEMO-REF-${spec.displayRef}` },
        {
          $setOnInsert: {
            bookingId: booking._id,
            paymentAttemptId: attempt._id,
            requestedBy: finStaff._id,
            amountMinor: spec.refund.amountMinor,
            currency: 'INR',
            status: spec.refund.status,
            reason: spec.refund.reason,
            createdAt: spec.createdAt,
          },
        },
        { upsert: true },
      );
    }

    let obligation = null;
    if (spec.obligationStatus) {
      const kind = spec.obligationKind ?? 'partner_payout';
      const oblAmount =
        kind === 'cod_fee_receivable'
          ? platformFeeMinor + taxMinor
          : computePartnerPayableMinor({ totalMinor, platformFeeMinor, taxMinor });
      obligation = await FinancialObligation.findOneAndUpdate(
        { bookingId: booking._id, kind },
        {
          $setOnInsert: {
            organizationId: spec.orgId,
            amountMinor: oblAmount,
            currency: 'INR',
            status: spec.obligationStatus,
            holdReason: spec.holdReason ?? '',
          },
        },
        { upsert: true, new: true },
      );
    }

    return { booking, attempt, obligation, totalMinor };
  };

  const b1 = await ensureBookingBundle({
    displayRef: 'DEMO-BK-1001', orgId: apex.org._id, branchId: apexIndore._id, enrollmentId: apexDocEnr._id,
    category: 'doctor', booker: priya, offering: offApexDoc, taxMinor: 9000,
    status: 'completed', paymentStatus: 'captured', paymentMethod: 'online', paymentAttemptStatus: 'captured',
    obligationStatus: 'settled', createdAt: daysAgo(12), scheduledStartAt: daysAgo(11),
  });
  const b2 = await ensureBookingBundle({
    displayRef: 'DEMO-BK-1002', orgId: apex.org._id, branchId: apexIndore._id, enrollmentId: apexPhmEnr._id,
    category: 'pharmacy', booker: priya, offering: offApexPhm, deliveryFeeMinor: 4000, taxMinor: 7740,
    status: 'in_progress', paymentStatus: 'cash_collected', paymentMethod: 'cod', paymentAttemptStatus: 'cash_collected',
    obligationKind: 'cod_fee_receivable', obligationStatus: 'eligible', createdAt: daysAgo(3),
  });
  const b3 = await ensureBookingBundle({
    displayRef: 'DEMO-BK-1003', orgId: apex.org._id, branchId: apexIndore._id, enrollmentId: apexLabEnr._id,
    category: 'laboratory', booker: ramesh, offering: offApexLab, deliveryFeeMinor: 4000, taxMinor: 15300,
    status: 'completed', paymentStatus: 'captured', paymentMethod: 'online', paymentAttemptStatus: 'captured',
    obligationStatus: 'eligible', createdAt: daysAgo(7), scheduledStartAt: daysAgo(6),
  });
  const b4 = await ensureBookingBundle({
    displayRef: 'DEMO-BK-1004', orgId: apex.org._id, branchId: apexIndore._id, enrollmentId: apexAmbEnr._id,
    category: 'ambulance', booker: kabir, offering: offApexAmb, taxMinor: 0,
    status: 'in_progress', paymentStatus: 'captured', paymentMethod: 'online', paymentAttemptStatus: 'captured',
    obligationStatus: 'held', holdReason: 'Awaiting admin ambulance fare approval', createdAt: daysAgo(1),
  });
  const b5 = await ensureBookingBundle({
    displayRef: 'DEMO-BK-1005', orgId: apex.org._id, branchId: apexIndore._id, enrollmentId: apexDocEnr._id,
    category: 'doctor', booker: ananya, offering: offApexDoc, taxMinor: 9000,
    status: 'cancelled', paymentStatus: 'refunded', paymentMethod: 'online', paymentAttemptStatus: 'captured',
    cancellationReason: 'Patient rescheduled travel',
    refund: { amountMinor: 61500, status: 'settled', reason: 'Cancelled before cutoff window' },
    obligationStatus: 'voided', createdAt: daysAgo(5),
  });
  const b6 = await ensureBookingBundle({
    displayRef: 'DEMO-BK-1006', orgId: apex.org._id, branchId: apexIndore._id, enrollmentId: apexPhmEnr._id,
    category: 'pharmacy', booker: neha, offering: offApexPhmRx, deliveryFeeMinor: 4000, taxMinor: 4590,
    status: 'confirmed', paymentStatus: 'pending', paymentMethod: 'online', paymentAttemptStatus: 'failed',
    createdAt: daysAgo(2),
  });
  const b7 = await ensureBookingBundle({
    displayRef: 'DEMO-BK-1007', orgId: greencross.org._id, branchId: gcSurat._id, enrollmentId: gcLabEnr._id,
    category: 'laboratory', booker: ramesh, offering: offGcLab, deliveryFeeMinor: 4000, taxMinor: 19800,
    status: 'in_progress', paymentStatus: 'captured', paymentMethod: 'online', paymentAttemptStatus: 'captured',
    obligationStatus: 'scheduled', createdAt: daysAgo(4), scheduledStartAt: daysAhead(1),
  });
  const b8 = await ensureBookingBundle({
    displayRef: 'DEMO-BK-1008', orgId: apex.org._id, branchId: apexIndore._id, enrollmentId: apexDocEnr._id,
    category: 'doctor', booker: priya, offering: offApexCard, taxMinor: 13500,
    status: 'completed', paymentStatus: 'captured', paymentMethod: 'online', paymentAttemptStatus: 'captured',
    obligationStatus: 'eligible', createdAt: daysAgo(9), scheduledStartAt: daysAgo(8),
  });

  // 12. Service operations (Appointments, Reviews, Pharmacy Orders/Quotes, Lab Orders, Trips, Jobs)
  const appt1 = await Appointment.findOneAndUpdate(
    { bookingId: b1.booking._id },
    {
      $setOnInsert: {
        organizationId: apex.org._id,
        branchId: apexIndore._id,
        patientId: priya.profile._id,
        practitionerAccountId: apex.owner._id,
        mode: 'clinic',
        status: 'completed',
        mediaStatus: 'not_applicable',
        completedAt: daysAgo(11),
      },
    },
    { upsert: true, new: true },
  );
  await Appointment.updateOne(
    { bookingId: b5.booking._id },
    {
      $setOnInsert: {
        organizationId: apex.org._id,
        branchId: apexIndore._id,
        patientId: ananya.profile._id,
        practitionerAccountId: apex.owner._id,
        mode: 'video',
        status: 'cancelled',
        mediaStatus: 'unconfigured',
      },
    },
    { upsert: true },
  );
  const appt8 = await Appointment.findOneAndUpdate(
    { bookingId: b8.booking._id },
    {
      $setOnInsert: {
        organizationId: apex.org._id,
        branchId: apexIndore._id,
        patientId: priya.profile._id,
        practitionerAccountId: apex.owner._id,
        mode: 'clinic',
        status: 'completed',
        mediaStatus: 'not_applicable',
        completedAt: daysAgo(8),
      },
    },
    { upsert: true, new: true },
  );

  await DoctorReview.updateOne(
    { appointmentId: appt1._id },
    {
      $setOnInsert: {
        bookingId: b1.booking._id,
        organizationId: apex.org._id,
        practitionerAccountId: apex.owner._id,
        patientAccountId: priya.acc._id,
        rating: 5,
        comment: 'Very thorough consultation and zero waiting time.',
        reply: 'Thank you Priya! Wishing you good health.',
        repliedAt: daysAgo(10),
      },
    },
    { upsert: true },
  );
  await DoctorReview.updateOne(
    { appointmentId: appt8._id },
    {
      $setOnInsert: {
        bookingId: b8.booking._id,
        organizationId: apex.org._id,
        practitionerAccountId: apex.owner._id,
        patientAccountId: priya.acc._id,
        rating: 4,
        comment: 'Clear ECG explanation and helpful follow-up notes.',
      },
    },
    { upsert: true },
  );

  await PharmacyOrder.updateOne(
    { bookingId: b2.booking._id },
    {
      $setOnInsert: {
        organizationId: apex.org._id,
        branchId: apexIndore._id,
        patientId: priya.profile._id,
        rxStatus: 'approved',
        fulfillmentStatus: 'ready',
        items: [{ offeringId: offApexPhm._id, qty: 1, reserved: true, approvedByPatient: true }],
      },
    },
    { upsert: true },
  );
  await PharmacyOrder.updateOne(
    { bookingId: b6.booking._id },
    {
      $setOnInsert: {
        organizationId: apex.org._id,
        branchId: apexIndore._id,
        patientId: neha.profile._id,
        rxStatus: 'pending_review',
        fulfillmentStatus: 'accepted',
        items: [{ offeringId: offApexPhmRx._id, qty: 1, reserved: false, approvedByPatient: true }],
      },
    },
    { upsert: true },
  );
  await PharmacyQuote.updateOne(
    { requestGroupId: 'DEMO-QRG-001', organizationId: apex.org._id },
    {
      $setOnInsert: {
        branchId: apexIndore._id,
        patientId: ramesh.profile._id,
        bookerAccountId: ramesh.acc._id,
        totalMinor: 68500,
        currency: 'INR',
        items: [{ offeringId: offApexPhm._id, qty: 1, unitPriceMinor: 43000 }],
        status: 'open',
        validUntil: daysAhead(2),
      },
    },
    { upsert: true },
  );

  await LabOrder.updateOne(
    { bookingId: b3.booking._id },
    {
      $setOnInsert: {
        organizationId: apex.org._id,
        branchId: apexIndore._id,
        patientId: ramesh.profile._id,
        collectionMode: 'home',
        status: 'report_published',
        codAmountMinor: 0,
        reportPublishedAt: daysAgo(5),
      },
    },
    { upsert: true },
  );
  await LabOrder.updateOne(
    { bookingId: b7.booking._id },
    {
      $setOnInsert: {
        organizationId: greencross.org._id,
        branchId: gcSurat._id,
        patientId: ramesh.profile._id,
        collectionMode: 'home',
        status: 'collected',
        codAmountMinor: 0,
      },
    },
    { upsert: true },
  );

  await AmbulanceTrip.updateOne(
    { bookingId: b4.booking._id },
    {
      $setOnInsert: {
        requestKind: 'immediate',
        organizationId: apex.org._id,
        vehicleId: vehAls._id,
        driverAccountId: riderArjun._id,
        status: 'in_transit',
        pickupCoordinates: [75.8937, 22.7533],
        dropCoordinates: [75.8577, 22.7196],
        fareEstimateMinor: 160_000,
        finalFareMinor: 175_000,
        fareStatus: 'pending_review',
        paymentIndependent: true,
        dispatchRound: 1,
      },
    },
    { upsert: true },
  );

  await Job.updateOne(
    { bookingId: b2.booking._id, jobType: 'pharmacy_delivery' },
    {
      $setOnInsert: {
        organizationId: apex.org._id,
        branchId: apexIndore._id,
        status: 'in_progress',
        assignedWorkerId: riderVikram._id,
        currentStageId: 'out_for_delivery',
        codAmountMinor: b2.totalMinor,
        codCollectedMinor: b2.totalMinor,
      },
    },
    { upsert: true },
  );
  await Job.updateOne(
    { bookingId: b3.booking._id, jobType: 'lab_collection' },
    {
      $setOnInsert: {
        organizationId: apex.org._id,
        branchId: apexIndore._id,
        status: 'completed',
        assignedWorkerId: riderVikram._id,
        currentStageId: 'delivered_to_lab',
        codAmountMinor: 0,
        codCollectedMinor: 0,
        completedAt: daysAgo(6),
      },
    },
    { upsert: true },
  );
  await Job.updateOne(
    { bookingId: b4.booking._id, jobType: 'ambulance_trip' },
    {
      $setOnInsert: {
        organizationId: apex.org._id,
        branchId: apexIndore._id,
        status: 'in_progress',
        assignedWorkerId: riderArjun._id,
        vehicleId: vehAls._id,
        currentStageId: 'in_transit',
        codAmountMinor: 0,
        codCollectedMinor: 0,
      },
    },
    { upsert: true },
  );
  await Job.updateOne(
    { bookingId: b7.booking._id, jobType: 'lab_collection' },
    {
      $setOnInsert: {
        organizationId: greencross.org._id,
        branchId: gcSurat._id,
        status: 'accepted',
        assignedWorkerId: riderMeera._id,
        currentStageId: 'assigned',
        codAmountMinor: 0,
        codCollectedMinor: 0,
      },
    },
    { upsert: true },
  );

  // 13. SOS incidents (open, acknowledged, closed)
  const ensureSos = async (patient: typeof priya, status: 'open' | 'acknowledged' | 'closed', keyTs: Date) => {
    const existing = await SosIncident.findOne({ createdByAccountId: patient.acc._id, status }).lean();
    if (existing) return;
    await SosIncident.create({
      patientId: patient.profile._id,
      createdByAccountId: patient.acc._id,
      status,
      lastLocation: { lng: 75.8937, lat: 22.7533, accuracyMeters: 15, recordedAt: keyTs },
      recipients: [{ accountId: opsStaff._id, deliveryStatus: 'inbox_created', acknowledgedAt: status === 'open' ? null : keyTs }],
      closedAt: status === 'closed' ? keyTs : null,
      createdAt: keyTs,
    });
  };
  await ensureSos(ananya, 'open', daysAgo(0));
  await ensureSos(kabir, 'acknowledged', daysAgo(1));
  await ensureSos(ramesh, 'closed', daysAgo(14));

  // 14. Support cases, Disputes, Concierge & Privacy requests
  const ensureCase = (spec: {
    subject: string;
    kind: 'support' | 'dispute' | 'concierge';
    status: 'open' | 'in_review' | 'resolved';
    bookingId?: typeof b1.booking._id;
    obligationId?: typeof b4.booking._id;
    createdByAccountId: typeof priya.acc._id;
    assignedStaffId?: typeof opsStaff._id;
    resolutionNote?: string;
    body: string;
  }) =>
    SupportCase.updateOne(
      { subject: spec.subject },
      {
        $setOnInsert: {
          kind: spec.kind,
          status: spec.status,
          bookingId: spec.bookingId ?? null,
          obligationId: spec.obligationId ?? null,
          createdByAccountId: spec.createdByAccountId,
          assignedStaffId: spec.assignedStaffId ?? null,
          messages: [{ authorId: spec.createdByAccountId, authorContext: 'patient', visibility: 'public', body: spec.body, createdAt: daysAgo(1) }],
          resolutionNote: spec.resolutionNote ?? '',
          resolvedAt: spec.status === 'resolved' ? daysAgo(1) : null,
        },
      },
      { upsert: true },
    );

  await ensureCase({
    subject: '[DEMO] Ambulance fare variance dispute',
    kind: 'dispute', status: 'open', bookingId: b4.booking._id, obligationId: b4.obligation?._id,
    createdByAccountId: kabir.acc._id, assignedStaffId: finStaff._id,
    body: 'Estimated fare was ₹1,600 but final fare submitted is ₹1,750. Please review route distance.',
  });
  await ensureCase({
    subject: '[DEMO] Refund delay follow-up',
    kind: 'dispute', status: 'in_review', bookingId: b5.booking._id,
    createdByAccountId: ananya.acc._id, assignedStaffId: finStaff._id,
    body: 'Cancelled 2 hours before slot — checking bank credit ETA.',
  });
  await ensureCase({
    subject: '[DEMO] Senior citizen home care coordinator',
    kind: 'concierge', status: 'open', bookingId: b3.booking._id,
    createdByAccountId: ramesh.acc._id, assignedStaffId: opsStaff._id,
    body: 'Need assistance scheduling monthly CBC + physician home visit.',
  });
  await ensureCase({
    subject: '[DEMO] Post-surgery wheelchair transport help',
    kind: 'concierge', status: 'in_review',
    createdByAccountId: priya.acc._id, assignedStaffId: opsStaff._id,
    body: 'Looking for scheduled return transport next Tuesday morning.',
  });
  await ensureCase({
    subject: '[DEMO] Prescription upload question',
    kind: 'support', status: 'open', bookingId: b6.booking._id,
    createdByAccountId: neha.acc._id,
    body: 'Need clarification on acceptable prescription formats for cardiac refill.',
  });
  await ensureCase({
    subject: '[DEMO] Invoice copy received',
    kind: 'support', status: 'resolved', bookingId: b1.booking._id,
    createdByAccountId: priya.acc._id, assignedStaffId: opsStaff._id,
    resolutionNote: 'Shared downloadable GST summary.',
    body: 'Thanks, received the receipt for insurance reimbursement.',
  });

  await PrivacyRequest.updateOne(
    { accountId: ramesh.acc._id, type: 'export', reason: '[DEMO] Personal health record archive' },
    { $setOnInsert: { status: 'requested', requestedAt: daysAgo(2) } },
    { upsert: true },
  );
  await PrivacyRequest.updateOne(
    { accountId: neha.acc._id, type: 'deletion', reason: '[DEMO] Account closure request' },
    { $setOnInsert: { status: 'held', holdReason: 'Pending open payment dispute resolution', requestedAt: daysAgo(3) } },
    { upsert: true },
  );

  // 15. Audit logs & failed outbox events
  const auditSeeds = [
    { requestId: 'DEMO-AUD-001', action: 'provider.org_approved', targetType: 'organization', targetId: apex.org._id.toString(), reason: 'All core licences verified', occurredAt: daysAgo(24) },
    { requestId: 'DEMO-AUD-002', action: 'provider.org_approved', targetType: 'organization', targetId: greencross.org._id.toString(), reason: 'Lab accreditation confirmed', occurredAt: daysAgo(18) },
    { requestId: 'DEMO-AUD-003', action: 'provider.org_rejected', targetType: 'organization', targetId: rapidmed.org._id.toString(), reason: 'Motor insurance expired', occurredAt: daysAgo(10) },
    { requestId: 'DEMO-AUD-004', action: 'enrollment.approved', targetType: 'enrollment', targetId: apexPhmEnr._id.toString(), reason: 'Drug licence valid through 2030', occurredAt: daysAgo(24) },
    { requestId: 'DEMO-AUD-005', action: 'booking.refund_settled', targetType: 'booking', targetId: b5.booking._id.toString(), reason: 'Cancelled before cutoff window', occurredAt: daysAgo(4) },
    { requestId: 'DEMO-AUD-006', action: 'vehicle.approved', targetType: 'vehicle', targetId: vehAls._id.toString(), reason: 'ALS inspection passed', occurredAt: daysAgo(19) },
  ];
  for (const a of auditSeeds) {
    const exists = await AuditLog.exists({ requestId: a.requestId });
    if (!exists) {
      await AuditLog.create({
        actorId: superAdmin._id.toString(),
        actorContext: 'admin',
        action: a.action,
        targetType: a.targetType,
        targetId: a.targetId,
        reason: a.reason,
        requestId: a.requestId,
        metadata: { seeded: true },
        occurredAt: a.occurredAt,
      });
    }
  }

  for (const obx of [
    { eventId: 'DEMO-OBX-001', type: 'notification.sms', aggregateType: 'booking', aggregateId: b6.booking._id.toString(), lastError: 'SMS gateway adapter unconfigured' },
    { eventId: 'DEMO-OBX-002', type: 'webhook.payout_sync', aggregateType: 'obligation', aggregateId: b4.obligation?._id.toString() ?? b4.booking._id.toString(), lastError: 'Upstream timeout after 5 retries' },
  ]) {
    await OutboxEvent.updateOne(
      { eventId: obx.eventId },
      {
        $setOnInsert: {
          type: obx.type,
          aggregateType: obx.aggregateType,
          aggregateId: obx.aggregateId,
          aggregateVersion: 1,
          payload: { demo: true, note: 'Seeded failed outbox event for retry testing' },
          status: 'failed',
          attempts: 5,
          availableAt: daysAgo(1),
          lastError: obx.lastError,
          createdAt: daysAgo(1),
        },
      },
      { upsert: true },
    );
  }

  return {
    partners: {
      active: [apex.org.displayName, greencross.org.displayName],
      pending: [sunrise.org.displayName],
      suspended: [rapidmed.org.displayName],
    },
    bookings: 8,
    riders: 4,
    patients: 5,
    staffEmails: ['demo-ops@demo.hh24.local', 'demo-finance@demo.hh24.local', 'demo-verify@demo.hh24.local'],
  };
}

const isCli =
  typeof process.argv[1] === 'string' &&
  (process.argv[1].endsWith('seedAdminDemo.js') || process.argv[1].endsWith('seedAdminDemo.ts'));

if (isCli) {
  connectDatabase()
    .then(() => seedAdminDemo())
    .then(summary => console.log('[seed:admin-demo] Ready:', JSON.stringify(summary, null, 2)))
    .finally(() => disconnectDatabase())
    .catch(err => {
      console.error('[seed:admin-demo] Failed:', err instanceof Error ? err.message : err);
      process.exitCode = 1;
    });
}
