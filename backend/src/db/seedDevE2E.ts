import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { env } from '../config/env.js';
import { CancellationPolicy, CapacityWindow, PricingPolicy } from '../modules/bookings/bookings.model.js';
import { CodPolicy } from '../modules/finance/finance.model.js';
import { hashPassword } from '../modules/identity/crypto.js';
import { Account, OrgMembership } from '../modules/identity/identity.model.js';
import { createStaffAccount } from '../modules/identity/identity.service.js';
import { CatalogItem, ProviderOffering } from '../modules/providers/catalog.model.js';
import { Branch, ProviderOrg, ServiceEnrollment, Vehicle } from '../modules/providers/providers.model.js';
import { PharmacyStock } from '../modules/services/services.model.js';
import { now } from '../shared/clock.js';
import { INITIAL_CATEGORIES } from '../shared/contracts.js';
import { seedMasterCatalog } from './seedCatalog.js';

// DEV/STAGING ONLY — seeds one approved org with offerings, slots, stock, vehicle, policies, and a rider.
export async function seedDevE2E() {
  if (env.isProduction) {
    throw new Error('Refusing to run seedDevE2E in production');
  }

  await seedMasterCatalog();
  const current = now();

  let admin = await Account.findOne({ context: 'admin', email: 'dev-admin@hh24.local' }).lean();
  if (!admin) {
    await createStaffAccount({
      email: 'dev-admin@hh24.local',
      displayName: 'Dev Admin',
      password: process.env.SEED_DEV_ADMIN_PASSWORD ?? 'DevAdmin@123',
      staffRole: 'super_admin',
      actorId: 'seed-dev-e2e',
      requestId: 'seed-dev-e2e',
    });
    admin = await Account.findOne({ context: 'admin', email: 'dev-admin@hh24.local' }).lean();
  }
  if (!admin) throw new Error('Failed to seed dev admin account');

  for (const category of INITIAL_CATEGORIES) {
    await PricingPolicy.updateOne(
      { category, version: 1 },
      {
        $setOnInsert: {
          active: true,
          platformFeeMinor: 2500, // ₹25 flat dev fee
          platformFeeBps: 0,
          deliveryFeeMinor: category === 'pharmacy' || category === 'laboratory' ? 4000 : 0,
          taxBps: 1800,
          currency: 'INR',
          approvedBy: admin._id,
          effectiveAt: current,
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
          approvedBy: admin._id,
          effectiveAt: current,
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
          maxExposureMinor: 500_000, // ₹5,000 dev cap
          currency: 'INR',
          approvedBy: admin._id,
          effectiveAt: current,
        },
      },
      { upsert: true },
    );
  }

  const partner = await Account.findOneAndUpdate(
    { context: 'partner', phone: '+919999900001' },
    { $setOnInsert: { displayName: 'Dev Care Partner', status: 'active' } },
    { upsert: true, new: true },
  );

  const org = await ProviderOrg.findOneAndUpdate(
    { ownerAccountId: partner._id, legalName: 'HH24 Dev Care Pvt Ltd' },
    { $setOnInsert: { displayName: 'HH24 Dev Care Hub', status: 'active' } },
    { upsert: true, new: true },
  );

  await OrgMembership.updateOne(
    { accountId: partner._id, organizationId: org._id },
    { $setOnInsert: { role: 'owner', status: 'active', branchIds: [] } },
    { upsert: true },
  );

  const branch = await Branch.findOneAndUpdate(
    { organizationId: org._id, name: 'Vadodara Main Branch' },
    {
      $setOnInsert: {
        city: 'Vadodara',
        state: 'Gujarat',
        postalCode: '390007',
        addressLine: 'Alkapuri Main Road, Vadodara',
        timeZone: 'Asia/Kolkata',
        online: true,
        suspended: false,
        serviceAreas: ['390007', '390001', '390015'],
      },
    },
    { upsert: true, new: true },
  );

  const catalogCodes: Record<(typeof INITIAL_CATEGORIES)[number], { code: string; title: string; priceMinor: number }> = {
    doctor: { code: 'DOC-GEN', title: 'General Physician Consultation', priceMinor: 50_000 },
    pharmacy: { code: 'PHM-OTC', title: 'Paracetamol 500mg (Strip of 10)', priceMinor: 3_000 },
    laboratory: { code: 'LAB-CBC', title: 'Complete Blood Count (CBC)', priceMinor: 35_000 },
    ambulance: { code: 'AMB-ALS', title: 'ALS Ambulance Trip', priceMinor: 150_000 },
  };

  const tomorrowBase = new Date(current);
  tomorrowBase.setUTCDate(tomorrowBase.getUTCDate() + 1);
  tomorrowBase.setUTCHours(4, 30, 0, 0); // 10:00 IST

  const offerings: Record<string, string> = {};
  for (const category of INITIAL_CATEGORIES) {
    const enrollment = await ServiceEnrollment.findOneAndUpdate(
      { branchId: branch._id, category },
      {
        $setOnInsert: {
          organizationId: org._id,
          verificationStatus: 'approved',
          licenceExpiryDate: '2030-12-31',
          suspended: false,
          online: true,
          ruleVersion: 'v1',
        },
      },
      { upsert: true, new: true },
    );

    const spec = catalogCodes[category];
    const catalogItem = await CatalogItem.findOne({ category, code: spec.code }).lean();
    if (!catalogItem) {
      throw new Error(`Missing master catalog item ${category}/${spec.code}`);
    }

    const offering = await ProviderOffering.findOneAndUpdate(
      { branchId: branch._id, catalogItemId: catalogItem._id },
      {
        $setOnInsert: {
          organizationId: org._id,
          enrollmentId: enrollment._id,
          category,
          title: spec.title,
          priceMinor: spec.priceMinor,
          currency: 'INR',
          available: true,
          serviceAreas: ['390007', '390001'],
        },
      },
      { upsert: true, new: true },
    );
    offerings[category] = offering._id.toString();

    if (category === 'pharmacy') {
      await PharmacyStock.updateOne(
        { offeringId: offering._id },
        {
          $setOnInsert: {
            organizationId: org._id,
            branchId: branch._id,
            batchCode: 'DEV-BATCH-01',
            expiryDate: '2030-12-31',
            quantityOnHand: 50,
            quantityReserved: 0,
          },
        },
        { upsert: true },
      );
    }

    if (category === 'doctor' || category === 'laboratory') {
      for (let slot = 0; slot < 3; slot++) {
        const startAt = new Date(tomorrowBase.getTime() + slot * 3_600_000);
        const endAt = new Date(startAt.getTime() + 3_600_000);
        await CapacityWindow.updateOne(
          { branchId: branch._id, resourceKey: `${category}-default`, startAt, endAt },
          {
            $setOnInsert: {
              organizationId: org._id,
              enrollmentId: enrollment._id,
              category,
              maxUnits: 2,
              reservedUnits: 0,
            },
          },
          { upsert: true },
        );
      }
    }
  }

  const rider = await Account.findOneAndUpdate(
    { context: 'rider', username: 'devrider' },
    {
      $setOnInsert: {
        displayName: 'Dev Fleet Rider',
        phone: '+919999900002',
        status: 'active',
        passwordHash: await hashPassword(process.env.SEED_DEV_RIDER_PASSWORD ?? 'DevRider@123'),
      },
    },
    { upsert: true, new: true },
  );

  await OrgMembership.updateOne(
    { accountId: rider._id, organizationId: org._id },
    { $setOnInsert: { role: 'staff', status: 'active', branchIds: [branch._id] } },
    { upsert: true },
  );

  const vehicle = await Vehicle.findOneAndUpdate(
    { organizationId: org._id, registrationNumber: 'GJ06DEV001' },
    {
      $setOnInsert: {
        branchId: branch._id,
        vehicleType: 'als',
        capabilities: ['oxygen', 'stretcher', 'monitor'],
        verificationStatus: 'approved',
        fitnessExpiryDate: '2030-12-31',
        insuranceExpiryDate: '2030-12-31',
        assignedDriverAccountId: rider._id,
        active: true,
        suspended: false,
      },
    },
    { upsert: true, new: true },
  );

  return {
    orgId: org._id.toString(),
    branchId: branch._id.toString(),
    partnerPhone: partner.phone,
    riderUsername: rider.username,
    vehicleId: vehicle._id.toString(),
    offerings,
  };
}

const isCli =
  typeof process.argv[1] === 'string' &&
  (process.argv[1].endsWith('seedDevE2E.js') || process.argv[1].endsWith('seedDevE2E.ts'));

if (isCli) {
  connectDatabase()
    .then(() => seedDevE2E())
    .then(summary => console.log('[seed:dev-e2e] Ready:', JSON.stringify(summary, null, 2)))
    .finally(() => disconnectDatabase())
    .catch(err => {
      console.error('[seed:dev-e2e] Failed:', err instanceof Error ? err.message : err);
      process.exitCode = 1;
    });
}
