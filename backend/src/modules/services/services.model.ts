import mongoose, { Schema, type InferSchemaType, type Model } from 'mongoose';

// C8A — Doctors & Consultations (all 5 modes confirmed; teleconsult media stays unconfigured until I4)
export const CONSULTATION_MODES = ['clinic', 'home', 'video', 'audio', 'chat'] as const;
export type ConsultationMode = (typeof CONSULTATION_MODES)[number];

const appointmentSchema = new Schema(
  {
    bookingId: { type: Schema.Types.ObjectId, ref: 'Booking', required: true, unique: true },
    organizationId: { type: Schema.Types.ObjectId, ref: 'ProviderOrg', required: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch', required: true },
    patientId: { type: Schema.Types.ObjectId, ref: 'PatientProfile', required: true },
    practitionerAccountId: { type: Schema.Types.ObjectId, ref: 'Account', required: true },
    mode: { type: String, enum: CONSULTATION_MODES, required: true },
    status: {
      type: String,
      enum: ['scheduled', 'checked_in', 'in_consultation', 'completed', 'no_show', 'cancelled'],
      default: 'scheduled',
      required: true,
    },
    mediaStatus: { type: String, enum: ['not_applicable', 'unconfigured'], required: true },
    prescriptionRecordId: { type: Schema.Types.ObjectId, ref: 'HealthRecord', default: null },
    completedAt: { type: Date, default: null },
    version: { type: Number, default: 1, required: true },
  },
  { timestamps: true, collection: 'appointments' },
);

appointmentSchema.index({ practitionerAccountId: 1, status: 1 });
export type AppointmentDocument = InferSchemaType<typeof appointmentSchema> & {
  _id: mongoose.Types.ObjectId;
};
export const Appointment: Model<AppointmentDocument> =
  (mongoose.models.Appointment as Model<AppointmentDocument> | undefined) ??
  mongoose.model<AppointmentDocument>('Appointment', appointmentSchema);

// C8B — Retail Pharmacy (strict quantity-decrement reservation confirmed)
const pharmacyStockSchema = new Schema(
  {
    offeringId: { type: Schema.Types.ObjectId, ref: 'ProviderOffering', required: true, unique: true },
    organizationId: { type: Schema.Types.ObjectId, ref: 'ProviderOrg', required: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch', required: true },
    batchCode: { type: String, required: true, trim: true },
    expiryDate: { type: String, required: true }, // date-only YYYY-MM-DD
    quantityOnHand: { type: Number, required: true, min: 0 },
    quantityReserved: { type: Number, default: 0, required: true, min: 0 },
  },
  { timestamps: true, collection: 'pharmacy_stock' },
);

export type PharmacyStockDocument = InferSchemaType<typeof pharmacyStockSchema> & {
  _id: mongoose.Types.ObjectId;
};
export const PharmacyStock: Model<PharmacyStockDocument> =
  (mongoose.models.PharmacyStock as Model<PharmacyStockDocument> | undefined) ??
  mongoose.model<PharmacyStockDocument>('PharmacyStock', pharmacyStockSchema);

const pharmacyOrderSchema = new Schema(
  {
    bookingId: { type: Schema.Types.ObjectId, ref: 'Booking', required: true, unique: true },
    organizationId: { type: Schema.Types.ObjectId, ref: 'ProviderOrg', required: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch', required: true },
    patientId: { type: Schema.Types.ObjectId, ref: 'PatientProfile', required: true },
    rxStatus: {
      type: String,
      enum: ['not_required', 'pending_review', 'approved', 'rejected', 'clarification_requested'],
      default: 'not_required',
      required: true,
    },
    fulfillmentStatus: {
      type: String,
      enum: ['awaiting_quote', 'accepted', 'packed', 'ready', 'assigned', 'picked_up', 'delivered', 'self_picked_up', 'returned'],
      default: 'accepted',
      required: true,
    },
    items: {
      type: [
        {
          offeringId: { type: Schema.Types.ObjectId, required: true },
          qty: { type: Number, required: true, min: 1 },
          reserved: { type: Boolean, default: false },
          substitutedFromOfferingId: { type: Schema.Types.ObjectId, default: null },
          approvedByPatient: { type: Boolean, default: true },
        },
      ],
      default: [],
    },
    version: { type: Number, default: 1, required: true },
  },
  { timestamps: true, collection: 'pharmacy_orders' },
);

export type PharmacyOrderDocument = InferSchemaType<typeof pharmacyOrderSchema> & {
  _id: mongoose.Types.ObjectId;
};
export const PharmacyOrder: Model<PharmacyOrderDocument> =
  (mongoose.models.PharmacyOrder as Model<PharmacyOrderDocument> | undefined) ??
  mongoose.model<PharmacyOrderDocument>('PharmacyOrder', pharmacyOrderSchema);

const pharmacyQuoteSchema = new Schema(
  {
    requestGroupId: { type: String, required: true, trim: true },
    organizationId: { type: Schema.Types.ObjectId, ref: 'ProviderOrg', required: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch', required: true },
    patientId: { type: Schema.Types.ObjectId, ref: 'PatientProfile', required: true },
    bookerAccountId: { type: Schema.Types.ObjectId, ref: 'Account', default: null },
    totalMinor: { type: Number, required: true, min: 0 },
    currency: { type: String, enum: ['INR'], default: 'INR', required: true },
    items: {
      type: [
        {
          offeringId: { type: Schema.Types.ObjectId, ref: 'ProviderOffering', required: true },
          qty: { type: Number, required: true, min: 1 },
          unitPriceMinor: { type: Number, required: true, min: 0 },
        },
      ],
      default: [],
    },
    status: { type: String, enum: ['open', 'accepted', 'rejected', 'expired'], default: 'open', required: true },
    validUntil: { type: Date, required: true },
    version: { type: Number, default: 1, required: true },
  },
  { timestamps: true, collection: 'pharmacy_quotes' },
);

pharmacyQuoteSchema.index({ requestGroupId: 1, status: 1 });
export type PharmacyQuoteDocument = InferSchemaType<typeof pharmacyQuoteSchema> & {
  _id: mongoose.Types.ObjectId;
};
export const PharmacyQuote: Model<PharmacyQuoteDocument> =
  (mongoose.models.PharmacyQuote as Model<PharmacyQuoteDocument> | undefined) ??
  mongoose.model<PharmacyQuoteDocument>('PharmacyQuote', pharmacyQuoteSchema);

// C8C — Laboratory (payout eligible ONLY on published report)
const labOrderSchema = new Schema(
  {
    bookingId: { type: Schema.Types.ObjectId, ref: 'Booking', required: true },
    organizationId: { type: Schema.Types.ObjectId, ref: 'ProviderOrg', required: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch', required: true },
    patientId: { type: Schema.Types.ObjectId, ref: 'PatientProfile', required: true },
    collectionMode: { type: String, enum: ['home', 'centre'], required: true },
    status: {
      type: String,
      enum: [
        'booked',
        'assigned',
        'collected',
        'received_at_lab',
        'sample_rejected',
        'recollection_required',
        'processing',
        'report_published',
      ],
      default: 'booked',
      required: true,
    },
    codAmountMinor: { type: Number, default: 0, min: 0, required: true },
    reportRecordId: { type: Schema.Types.ObjectId, ref: 'HealthRecord', default: null },
    reportPublishedAt: { type: Date, default: null },
    parentOrderId: { type: Schema.Types.ObjectId, ref: 'LabOrder', default: null },
    version: { type: Number, default: 1, required: true },
  },
  { timestamps: true, collection: 'lab_orders' },
);

export type LabOrderDocument = InferSchemaType<typeof labOrderSchema> & {
  _id: mongoose.Types.ObjectId;
};
export const LabOrder: Model<LabOrderDocument> =
  (mongoose.models.LabOrder as Model<LabOrderDocument> | undefined) ??
  mongoose.model<LabOrderDocument>('LabOrder', labOrderSchema);

const specimenBarcodeSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'ProviderOrg', required: true },
    labOrderId: { type: Schema.Types.ObjectId, ref: 'LabOrder', required: true },
    patientId: { type: Schema.Types.ObjectId, ref: 'PatientProfile', required: true },
    barcode: { type: String, required: true, trim: true, uppercase: true },
    collectedBy: { type: Schema.Types.ObjectId, ref: 'Account', required: true },
    collectedAt: { type: Date, required: true },
    custodyStatus: {
      type: String,
      enum: ['collected', 'received_at_lab', 'rejected'],
      default: 'collected',
      required: true,
    },
  },
  { collection: 'specimen_barcodes', versionKey: false },
);

specimenBarcodeSchema.index({ organizationId: 1, barcode: 1 }, { unique: true });
export type SpecimenBarcodeDocument = InferSchemaType<typeof specimenBarcodeSchema> & {
  _id: mongoose.Types.ObjectId;
};
export const SpecimenBarcode: Model<SpecimenBarcodeDocument> =
  (mongoose.models.SpecimenBarcode as Model<SpecimenBarcodeDocument> | undefined) ??
  mongoose.model<SpecimenBarcodeDocument>('SpecimenBarcode', specimenBarcodeSchema);

// C8D — Ambulance Trips & Family SOS (boarding != trip complete; emergency never blocked by payment)
const ambulanceTripSchema = new Schema(
  {
    bookingId: { type: Schema.Types.ObjectId, ref: 'Booking', required: true, unique: true },
    requestKind: { type: String, enum: ['immediate', 'scheduled'], required: true },
    organizationId: { type: Schema.Types.ObjectId, ref: 'ProviderOrg', default: null },
    vehicleId: { type: Schema.Types.ObjectId, ref: 'Vehicle', default: null },
    driverAccountId: { type: Schema.Types.ObjectId, ref: 'Account', default: null },
    status: {
      type: String,
      enum: [
        'requested',
        'dispatched',
        'en_route',
        'arrived',
        'boarded',
        'in_transit',
        'dropped',
        'completed',
        'no_supply',
        'cancelled',
      ],
      default: 'requested',
      required: true,
    },
    pickupCoordinates: { type: [Number], required: true }, // [lng, lat]
    dropCoordinates: { type: [Number], required: true },
    fareEstimateMinor: { type: Number, required: true, min: 0 },
    finalFareMinor: { type: Number, default: null, min: 0 },
    fareStatus: { type: String, enum: ['estimated', 'pending_review', 'approved'], default: 'estimated' },
    paymentIndependent: { type: Boolean, default: true, required: true },
    dispatchRound: { type: Number, default: 1, required: true },
    version: { type: Number, default: 1, required: true },
  },
  { timestamps: true, collection: 'ambulance_trips' },
);

export type AmbulanceTripDocument = InferSchemaType<typeof ambulanceTripSchema> & {
  _id: mongoose.Types.ObjectId;
};
export const AmbulanceTrip: Model<AmbulanceTripDocument> =
  (mongoose.models.AmbulanceTrip as Model<AmbulanceTripDocument> | undefined) ??
  mongoose.model<AmbulanceTripDocument>('AmbulanceTrip', ambulanceTripSchema);

const sosIncidentSchema = new Schema(
  {
    patientId: { type: Schema.Types.ObjectId, ref: 'PatientProfile', required: true },
    createdByAccountId: { type: Schema.Types.ObjectId, ref: 'Account', required: true },
    status: {
      type: String,
      enum: ['open', 'acknowledged', 'safe', 'closed'],
      default: 'open',
      required: true,
    },
    lastLocation: {
      lng: { type: Number, default: null },
      lat: { type: Number, default: null },
      accuracyMeters: { type: Number, default: null },
      recordedAt: { type: Date, default: null },
    },
    recipients: {
      type: [
        {
          accountId: { type: Schema.Types.ObjectId, ref: 'Account', required: true },
          deliveryStatus: { type: String, enum: ['inbox_created', 'unconfigured'], required: true },
          acknowledgedAt: { type: Date, default: null },
        },
      ],
      default: [],
    },
    closedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'sos_incidents' },
);

export type SosIncidentDocument = InferSchemaType<typeof sosIncidentSchema> & {
  _id: mongoose.Types.ObjectId;
};
export const SosIncident: Model<SosIncidentDocument> =
  (mongoose.models.SosIncident as Model<SosIncidentDocument> | undefined) ??
  mongoose.model<SosIncidentDocument>('SosIncident', sosIncidentSchema);

export async function releaseReservedPharmacyStock(
  order: PharmacyOrderDocument,
  session?: mongoose.ClientSession,
): Promise<boolean> {
  let changed = false;
  for (const item of order.items) {
    if (!item.reserved) continue;
    await PharmacyStock.updateOne(
      { offeringId: item.offeringId, quantityReserved: { $gte: item.qty } },
      { $inc: { quantityReserved: -item.qty } },
      session ? { session } : undefined,
    );
    item.reserved = false;
    changed = true;
  }
  return changed;
}

const doctorReviewSchema = new Schema(
  {
    appointmentId: { type: Schema.Types.ObjectId, ref: 'Appointment', required: true, unique: true },
    bookingId: { type: Schema.Types.ObjectId, ref: 'Booking', required: true },
    organizationId: { type: Schema.Types.ObjectId, ref: 'ProviderOrg', required: true },
    practitionerAccountId: { type: Schema.Types.ObjectId, ref: 'Account', required: true },
    patientAccountId: { type: Schema.Types.ObjectId, ref: 'Account', required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, default: '', trim: true },
    reply: { type: String, default: '', trim: true },
    repliedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'doctor_reviews' },
);

export type DoctorReviewDocument = InferSchemaType<typeof doctorReviewSchema> & {
  _id: mongoose.Types.ObjectId;
};
export const DoctorReview: Model<DoctorReviewDocument> =
  (mongoose.models.DoctorReview as Model<DoctorReviewDocument> | undefined) ??
  mongoose.model<DoctorReviewDocument>('DoctorReview', doctorReviewSchema);

const refillReminderSchema = new Schema(
  {
    accountId: { type: Schema.Types.ObjectId, ref: 'Account', required: true },
    patientId: { type: Schema.Types.ObjectId, ref: 'PatientProfile', required: true },
    medicineName: { type: String, required: true, trim: true },
    dosageNote: { type: String, default: '', trim: true },
    daysLeft: { type: Number, required: true, min: 0 },
    enabled: { type: Boolean, default: true, required: true },
    nextRemindAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'refill_reminders' },
);

refillReminderSchema.index({ accountId: 1, patientId: 1 });
export type RefillReminderDocument = InferSchemaType<typeof refillReminderSchema> & {
  _id: mongoose.Types.ObjectId;
};
export const RefillReminder: Model<RefillReminderDocument> =
  (mongoose.models.RefillReminder as Model<RefillReminderDocument> | undefined) ??
  mongoose.model<RefillReminderDocument>('RefillReminder', refillReminderSchema);
