import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { test } from 'node:test';

// Runs only against an isolated replica-set TEST_MONGODB_URI; never touches MONGODB_URI.
const uri = process.env.TEST_MONGODB_URI;

test(
  'concurrent final-slot claim allows exactly one winner',
  { skip: !uri },
  async () => {
    const { connectDatabase, disconnectDatabase } = await import('../../dist/config/db.js');
    const { CapacityWindow } = await import('../../dist/modules/bookings/bookings.model.js');
    const { runMigrations } = await import('../../dist/db/migrations.js');

    await connectDatabase(uri);
    try {
      await runMigrations();
      const win = await CapacityWindow.create({
        organizationId: new mongoose.Types.ObjectId(),
        branchId: new mongoose.Types.ObjectId(),
        enrollmentId: new mongoose.Types.ObjectId(),
        category: 'doctor',
        resourceKey: `race-${Date.now()}`,
        startAt: new Date(Date.now() + 3600_000),
        endAt: new Date(Date.now() + 7200_000),
        maxUnits: 1,
        reservedUnits: 0,
      });

      const attempts = await Promise.all(
        Array.from({ length: 10 }, () =>
          CapacityWindow.findOneAndUpdate(
            { _id: win._id, $expr: { $lt: ['$reservedUnits', '$maxUnits'] } },
            { $inc: { reservedUnits: 1 } },
            { new: true },
          ),
        ),
      );
      const winners = attempts.filter(Boolean);
      assert.equal(winners.length, 1);
      await CapacityWindow.deleteOne({ _id: win._id });
    } finally {
      await disconnectDatabase();
    }
  },
);

test(
  'concurrent pharmacy stock reservations never oversell',
  { skip: !uri },
  async () => {
    const { connectDatabase, disconnectDatabase } = await import('../../dist/config/db.js');
    const { PharmacyStock } = await import('../../dist/modules/services/services.model.js');

    await connectDatabase(uri);
    try {
      const stock = await PharmacyStock.create({
        offeringId: new mongoose.Types.ObjectId(),
        organizationId: new mongoose.Types.ObjectId(),
        branchId: new mongoose.Types.ObjectId(),
        batchCode: 'BATCH-RACE',
        expiryDate: '2028-12-31',
        quantityOnHand: 3,
        quantityReserved: 0,
      });

      const results = await Promise.all(
        Array.from({ length: 6 }, () =>
          PharmacyStock.findOneAndUpdate(
            {
              _id: stock._id,
              $expr: { $gte: [{ $subtract: ['$quantityOnHand', '$quantityReserved'] }, 1] },
            },
            { $inc: { quantityReserved: 1 } },
            { new: true },
          ),
        ),
      );
      assert.equal(results.filter(Boolean).length, 3);
      await PharmacyStock.deleteOne({ _id: stock._id });
    } finally {
      await disconnectDatabase();
    }
  },
);
