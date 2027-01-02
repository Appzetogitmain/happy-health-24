import { HttpError } from '../../middleware/errorHandler.js';
import { AuditLog } from '../../shared/audit.js';
import { decryptField } from '../../shared/encryption.js';
import { Booking } from '../bookings/bookings.model.js';
import { FinancialObligation, JournalEntry, PaymentAttempt, RefundRequest } from '../finance/finance.model.js';
import { Account, OrgMembership } from '../identity/identity.model.js';
import { Job } from '../jobs/jobs.model.js';
import { SupportCase } from '../ops/ops.model.js';
import { PatientProfile } from '../patients/patients.model.js';
import {
  AmbulanceTrip,
  Appointment,
  DoctorReview,
  LabOrder,
  PharmacyOrder,
  PharmacyQuote,
  PharmacyStock,
} from '../services/services.model.js';
import { CatalogItem, ProviderOffering } from './catalog.model.js';
import { Branch, ProviderOrg, ServiceEnrollment, Vehicle } from './providers.model.js';
import { ServiceFormSubmission } from './serviceForms.model.js';
import { DocumentSubmission } from './verification.model.js';

function safeDecrypt(value: string): string {
  try {
    return decryptField(value);
  } catch {
    return value;
  }
}

const MAX_DETAIL_ROWS = 200;

export function computePartnerOverviewStats(input: {
  bookings: Array<{ status: string; amounts?: { totalMinor?: number } | null }>;
  payments: Array<{ status: string; method: string; amountMinor: number }>;
  refunds: Array<{ status: string; amountMinor: number }>;
  obligations: Array<{ kind: string; status: string; amountMinor: number }>;
  jobs: Array<{ status: string; codCollectedMinor?: number }>;
  reviews: Array<{ rating: number }>;
  supportCases: Array<{ status: string; kind: string }>;
}) {
  const bookingsByStatus: Record<string, number> = {};
  let grossBookingMinor = 0;
  for (const b of input.bookings) {
    bookingsByStatus[b.status] = (bookingsByStatus[b.status] ?? 0) + 1;
    if (b.status !== 'cancelled') grossBookingMinor += b.amounts?.totalMinor ?? 0;
  }

  let onlineCapturedMinor = 0;
  let cashCollectedMinor = 0;
  let failedPaymentsCount = 0;
  for (const p of input.payments) {
    if (p.status === 'captured') onlineCapturedMinor += p.amountMinor;
    else if (p.status === 'cash_collected') cashCollectedMinor += p.amountMinor;
    else if (p.status === 'failed') failedPaymentsCount += 1;
  }

  let refundsTotalMinor = 0;
  let refundsSettledMinor = 0;
  for (const r of input.refunds) {
    if (r.status === 'reserved' || r.status === 'settled') refundsTotalMinor += r.amountMinor;
    if (r.status === 'settled') refundsSettledMinor += r.amountMinor;
  }

  const payoutsByStatusMinor: Record<string, number> = {};
  let codFeeReceivableMinor = 0;
  for (const o of input.obligations) {
    if (o.kind === 'partner_payout') {
      payoutsByStatusMinor[o.status] = (payoutsByStatusMinor[o.status] ?? 0) + o.amountMinor;
    } else if (o.kind === 'cod_fee_receivable' && o.status !== 'voided') {
      codFeeReceivableMinor += o.amountMinor;
    }
  }

  let jobCodCollectedMinor = 0;
  let activeJobsCount = 0;
  let completedJobsCount = 0;
  for (const j of input.jobs) {
    jobCodCollectedMinor += j.codCollectedMinor ?? 0;
    if (j.status === 'offered' || j.status === 'accepted' || j.status === 'in_progress') activeJobsCount += 1;
    else if (j.status === 'completed') completedJobsCount += 1;
  }

  const reviewCount = input.reviews.length;
  const averageRating =
    reviewCount > 0
      ? Math.round((input.reviews.reduce((sum, r) => sum + r.rating, 0) / reviewCount) * 10) / 10
      : null;

  const openCasesCount = input.supportCases.filter(c => c.status === 'open' || c.status === 'in_review').length;
  const disputesCount = input.supportCases.filter(c => c.kind === 'dispute').length;

  return {
    totalBookings: input.bookings.length,
    bookingsByStatus,
    grossBookingMinor,
    onlineCapturedMinor,
    cashCollectedMinor,
    totalCollectedMinor: onlineCapturedMinor + cashCollectedMinor,
    failedPaymentsCount,
    refundsTotalMinor,
    refundsSettledMinor,
    payoutsByStatusMinor,
    codFeeReceivableMinor,
    jobCodCollectedMinor,
    activeJobsCount,
    completedJobsCount,
    reviewCount,
    averageRating,
    openCasesCount,
    disputesCount,
  };
}

export async function fetchAdminProviderFullDetail(orgId: string) {
  const org = await ProviderOrg.findById(orgId).lean();
  if (!org) throw new HttpError(404, 'Organization not found', undefined, 'NOT_FOUND');

  // Wave 1: all direct organizationId queries in parallel.
  const [
    owner,
    branches,
    enrollments,
    vehicles,
    docs,
    formSubmissions,
    offerings,
    pharmacyStock,
    memberships,
    bookings,
    bookingsTotalCount,
    jobs,
    jobsTotalCount,
    appointments,
    pharmacyOrders,
    pharmacyQuotes,
    labOrders,
    ambulanceTrips,
    obligations,
    reviews,
  ] = await Promise.all([
    Account.findById(org.ownerAccountId).select('displayName phone email username status').lean(),
    Branch.find({ organizationId: orgId }).sort({ createdAt: -1 }).lean(),
    ServiceEnrollment.find({ organizationId: orgId }).sort({ createdAt: -1 }).lean(),
    Vehicle.find({ organizationId: orgId }).sort({ createdAt: -1 }).lean(),
    DocumentSubmission.find({ organizationId: orgId }).sort({ submittedAt: -1 }).lean(),
    ServiceFormSubmission.find({ organizationId: orgId }).sort({ updatedAt: -1 }).lean(),
    ProviderOffering.find({ organizationId: orgId }).sort({ createdAt: -1 }).limit(MAX_DETAIL_ROWS).lean(),
    PharmacyStock.find({ organizationId: orgId }).sort({ updatedAt: -1 }).limit(MAX_DETAIL_ROWS).lean(),
    OrgMembership.find({ organizationId: orgId }).sort({ createdAt: -1 }).lean(),
    Booking.find({ organizationId: orgId }).sort({ createdAt: -1 }).limit(MAX_DETAIL_ROWS).lean(),
    Booking.countDocuments({ organizationId: orgId }),
    Job.find({ organizationId: orgId }).sort({ createdAt: -1 }).limit(MAX_DETAIL_ROWS).lean(),
    Job.countDocuments({ organizationId: orgId }),
    Appointment.find({ organizationId: orgId }).sort({ createdAt: -1 }).limit(MAX_DETAIL_ROWS).lean(),
    PharmacyOrder.find({ organizationId: orgId }).sort({ createdAt: -1 }).limit(MAX_DETAIL_ROWS).lean(),
    PharmacyQuote.find({ organizationId: orgId }).sort({ createdAt: -1 }).limit(MAX_DETAIL_ROWS).lean(),
    LabOrder.find({ organizationId: orgId }).sort({ createdAt: -1 }).limit(MAX_DETAIL_ROWS).lean(),
    AmbulanceTrip.find({ organizationId: orgId }).sort({ createdAt: -1 }).limit(MAX_DETAIL_ROWS).lean(),
    FinancialObligation.find({ organizationId: orgId }).sort({ updatedAt: -1 }).limit(MAX_DETAIL_ROWS).lean(),
    DoctorReview.find({ organizationId: orgId }).sort({ createdAt: -1 }).limit(MAX_DETAIL_ROWS).lean(),
  ]);

  const bookingIds = bookings.map(b => b._id);
  const bookingIdStrings = bookingIds.map(id => id.toString());
  const obligationIds = obligations.map(o => o._id);
  const memberAccountIds = memberships.map(m => m.accountId);
  const branchIds = branches.map(b => b._id.toString());
  const enrollmentIds = enrollments.map(e => e._id.toString());
  const vehicleIds = vehicles.map(v => v._id.toString());
  const catalogItemIds = [...new Set(offerings.map(o => o.catalogItemId.toString()))];

  const accountIdSet = new Set<string>([org.ownerAccountId.toString()]);
  for (const m of memberships) accountIdSet.add(m.accountId.toString());
  for (const v of vehicles) if (v.assignedDriverAccountId) accountIdSet.add(v.assignedDriverAccountId.toString());
  for (const b of bookings) accountIdSet.add(b.bookerAccountId.toString());
  for (const j of jobs) if (j.assignedWorkerId) accountIdSet.add(j.assignedWorkerId.toString());
  for (const a of appointments) accountIdSet.add(a.practitionerAccountId.toString());
  for (const t of ambulanceTrips) if (t.driverAccountId) accountIdSet.add(t.driverAccountId.toString());
  for (const r of reviews) {
    accountIdSet.add(r.practitionerAccountId.toString());
    accountIdSet.add(r.patientAccountId.toString());
  }

  const patientIdSet = new Set<string>();
  for (const b of bookings) patientIdSet.add(b.patientId.toString());
  for (const a of appointments) patientIdSet.add(a.patientId.toString());
  for (const p of pharmacyOrders) patientIdSet.add(p.patientId.toString());
  for (const q of pharmacyQuotes) patientIdSet.add(q.patientId.toString());
  for (const l of labOrders) patientIdSet.add(l.patientId.toString());

  const auditOr: Array<Record<string, unknown>> = [{ targetType: 'organization', targetId: orgId }];
  if (branchIds.length) auditOr.push({ targetType: 'branch', targetId: { $in: branchIds } });
  if (enrollmentIds.length) auditOr.push({ targetType: 'enrollment', targetId: { $in: enrollmentIds } });
  if (vehicleIds.length) auditOr.push({ targetType: 'vehicle', targetId: { $in: vehicleIds } });
  if (bookingIdStrings.length) auditOr.push({ targetType: 'booking', targetId: { $in: bookingIdStrings } });

  const caseOr: Array<Record<string, unknown>> = [];
  if (bookingIds.length) caseOr.push({ bookingId: { $in: bookingIds } });
  if (obligationIds.length) caseOr.push({ obligationId: { $in: obligationIds } });
  if (memberAccountIds.length) caseOr.push({ createdByAccountId: { $in: memberAccountIds } });

  const journalOr: Array<Record<string, unknown>> = [{ 'lines.entityId': orgId }];
  if (bookingIdStrings.length) journalOr.push({ referenceType: 'booking', referenceId: { $in: bookingIdStrings } });

  // Wave 2: payments, refunds, ledger entries, support cases, audit trail, and lookup maps.
  const [
    payments,
    refunds,
    journalEntries,
    supportCases,
    auditLogs,
    accounts,
    patients,
    catalogItems,
  ] = await Promise.all([
    bookingIds.length
      ? PaymentAttempt.find({ bookingId: { $in: bookingIds } }).sort({ createdAt: -1 }).limit(MAX_DETAIL_ROWS).lean()
      : Promise.resolve([]),
    bookingIds.length
      ? RefundRequest.find({ bookingId: { $in: bookingIds } }).sort({ createdAt: -1 }).limit(MAX_DETAIL_ROWS).lean()
      : Promise.resolve([]),
    JournalEntry.find({ $or: journalOr }).sort({ postedAt: -1 }).limit(MAX_DETAIL_ROWS).lean(),
    caseOr.length
      ? SupportCase.find({ $or: caseOr }).sort({ createdAt: -1 }).limit(MAX_DETAIL_ROWS).lean()
      : Promise.resolve([]),
    AuditLog.find({ $or: auditOr }).sort({ occurredAt: -1 }).limit(MAX_DETAIL_ROWS).lean(),
    accountIdSet.size
      ? Account.find({ _id: { $in: [...accountIdSet] } }).select('displayName phone email username status').lean()
      : Promise.resolve([]),
    patientIdSet.size
      ? PatientProfile.find({ _id: { $in: [...patientIdSet] } }).select('fullName contactPhone').lean()
      : Promise.resolve([]),
    catalogItemIds.length
      ? CatalogItem.find({ _id: { $in: catalogItemIds } }).select('code name').lean()
      : Promise.resolve([]),
  ]);

  // Also resolve any case creator accounts not already fetched.
  const extraAccountIds = supportCases
    .map(c => c.createdByAccountId.toString())
    .filter(id => !accountIdSet.has(id));
  const extraAccounts = extraAccountIds.length
    ? await Account.find({ _id: { $in: [...new Set(extraAccountIds)] } }).select('displayName phone email').lean()
    : [];

  const accountMap = new Map<string, { displayName: string; phone?: string | null; email?: string | null; username?: string | null; status?: string }>();
  for (const a of accounts) accountMap.set(a._id.toString(), a);
  for (const a of extraAccounts) accountMap.set(a._id.toString(), a);

  const patientMap = new Map(patients.map(p => [p._id.toString(), p]));
  const branchMap = new Map(branches.map(b => [b._id.toString(), b]));
  const vehicleMap = new Map(vehicles.map(v => [v._id.toString(), v]));
  const bookingRefMap = new Map(bookings.map(b => [b._id.toString(), b.displayRef]));
  const catalogMap = new Map(catalogItems.map(c => [c._id.toString(), c]));
  const stockByOffering = new Map(pharmacyStock.map(s => [s.offeringId.toString(), s]));

  const nameOf = (id: { toString(): string } | null | undefined): string => {
    if (!id) return '—';
    const a = accountMap.get(id.toString());
    return a?.displayName || a?.phone || a?.email || `#${id.toString().slice(-6)}`;
  };
  const patientNameOf = (id: { toString(): string } | null | undefined): string => {
    if (!id) return '—';
    const p = patientMap.get(id.toString());
    return p?.fullName || p?.contactPhone || `#${id.toString().slice(-6)}`;
  };
  const branchNameOf = (id: { toString(): string } | null | undefined): string => {
    if (!id) return '—';
    return branchMap.get(id.toString())?.name ?? `#${id.toString().slice(-6)}`;
  };
  const bookingRefOf = (id: { toString(): string } | null | undefined): string => {
    if (!id) return '—';
    return bookingRefMap.get(id.toString()) ?? `#${id.toString().slice(-6)}`;
  };

  return {
    id: org._id.toString(),
    legalName: org.legalName,
    displayName: org.displayName,
    status: org.status,
    suspensionReason: org.suspensionReason ?? '',
    version: org.version,
    createdAt: org.createdAt ? org.createdAt.toISOString() : null,
    updatedAt: org.updatedAt ? org.updatedAt.toISOString() : null,
    owner: owner
      ? {
          id: owner._id.toString(),
          displayName: owner.displayName,
          phone: owner.phone ?? null,
          email: owner.email ?? null,
          username: owner.username ?? null,
          status: owner.status,
        }
      : null,
    limits: {
      maxRowsPerSection: MAX_DETAIL_ROWS,
      bookingsTotalCount,
      jobsTotalCount,
    },
    stats: computePartnerOverviewStats({ bookings, payments, refunds, obligations, jobs, reviews, supportCases }),
    branches: branches.map(b => ({
      id: b._id.toString(),
      name: b.name,
      city: b.city,
      state: b.state,
      postalCode: b.postalCode,
      addressLine: b.addressLine,
      timeZone: b.timeZone,
      serviceAreas: b.serviceAreas ?? [],
      online: b.online,
      suspended: b.suspended,
      suspensionReason: b.suspensionReason ?? '',
      createdAt: b.createdAt ? b.createdAt.toISOString() : null,
    })),
    enrollments: enrollments.map(e => ({
      id: e._id.toString(),
      branchId: e.branchId.toString(),
      branchName: branchNameOf(e.branchId),
      category: e.category,
      verificationStatus: e.verificationStatus,
      online: e.online,
      suspended: e.suspended,
      suspensionReason: e.suspensionReason ?? '',
      licenceExpiryDate: e.licenceExpiryDate ?? null,
      ruleVersion: e.ruleVersion,
      version: e.version,
    })),
    vehicles: vehicles.map(v => ({
      id: v._id.toString(),
      branchId: v.branchId.toString(),
      branchName: branchNameOf(v.branchId),
      registrationNumber: v.registrationNumber,
      vehicleType: v.vehicleType,
      capabilities: v.capabilities ?? [],
      verificationStatus: v.verificationStatus,
      fitnessExpiryDate: v.fitnessExpiryDate ?? null,
      insuranceExpiryDate: v.insuranceExpiryDate ?? null,
      assignedDriverName: v.assignedDriverAccountId ? nameOf(v.assignedDriverAccountId) : null,
      active: v.active,
      suspended: v.suspended,
    })),
    documents: docs.map(d => ({
      id: d._id.toString(),
      subjectType: d.subjectType,
      subjectId: d.subjectId.toString(),
      documentType: d.documentType,
      documentNumber: safeDecrypt(d.documentNumber ?? ''),
      externalCheckStatus: d.externalCheckStatus,
      attachmentId: d.attachmentId?.toString() ?? null,
      downloadUrl: d.attachmentId ? `/api/v1/attachments/${d.attachmentId.toString()}/download` : null,
      expiryDate: d.expiryDate ?? null,
      reviewStatus: d.reviewStatus,
      reviewNotes: d.reviewNotes ?? '',
      version: d.version,
      submittedAt: d.submittedAt.toISOString(),
      reviewedAt: d.reviewedAt ? d.reviewedAt.toISOString() : null,
    })),
    formSubmissions: formSubmissions.map(s => ({
      id: s._id.toString(),
      branchId: s.branchId.toString(),
      branchName: branchNameOf(s.branchId),
      enrollmentId: s.enrollmentId.toString(),
      category: s.category,
      schemaVersion: s.schemaVersion,
      schemaSnapshot: s.schemaSnapshot,
      values: (s.values as Record<string, unknown> | undefined) ?? {},
      status: s.status,
      reviewNotes: s.reviewNotes ?? '',
      reviewAttachmentId: s.reviewAttachmentId ? s.reviewAttachmentId.toString() : null,
      reviewAttachmentDownloadUrl: s.reviewAttachmentId
        ? `/api/v1/attachments/${s.reviewAttachmentId.toString()}/download`
        : null,
      submittedAt: s.submittedAt ? s.submittedAt.toISOString() : null,
      reviewedAt: s.reviewedAt ? s.reviewedAt.toISOString() : null,
      updatedAt: s.updatedAt ? s.updatedAt.toISOString() : null,
    })),
    offerings: offerings.map(o => {
      const cat = catalogMap.get(o.catalogItemId.toString());
      const st = stockByOffering.get(o._id.toString());
      return {
        id: o._id.toString(),
        branchId: o.branchId.toString(),
        branchName: branchNameOf(o.branchId),
        category: o.category,
        catalogCode: cat?.code ?? null,
        title: o.title,
        priceMinor: o.priceMinor,
        currency: o.currency,
        available: o.available,
        serviceAreas: o.serviceAreas ?? [],
        stock: st
          ? {
              batchCode: st.batchCode,
              expiryDate: st.expiryDate,
              quantityOnHand: st.quantityOnHand,
              quantityReserved: st.quantityReserved,
            }
          : null,
      };
    }),
    team: memberships.map(m => {
      const a = accountMap.get(m.accountId.toString());
      return {
        id: m._id.toString(),
        accountId: m.accountId.toString(),
        displayName: a?.displayName || '—',
        phone: a?.phone ?? null,
        email: a?.email ?? null,
        username: a?.username ?? null,
        accountStatus: a?.status ?? 'active',
        role: m.role,
        status: m.status,
        branchNames: (m.branchIds ?? []).map(id => branchNameOf(id)),
        permissions: m.permissions ?? [],
        createdAt: m.createdAt ? m.createdAt.toISOString() : null,
      };
    }),
    bookings: bookings.map(b => {
      const booker = accountMap.get(b.bookerAccountId.toString());
      return {
        id: b._id.toString(),
        displayRef: b.displayRef,
        category: b.category,
        status: b.status,
        paymentStatus: b.paymentStatus,
        branchName: branchNameOf(b.branchId),
        patientName: patientNameOf(b.patientId),
        bookerName: booker?.displayName || booker?.phone || booker?.email || '—',
        bookerPhone: booker?.phone ?? null,
        itemCount: b.items.length,
        items: b.items.map(it => ({ name: it.titleSnapshot, qty: it.qty, unitPriceMinor: it.unitPriceMinor })),
        amounts: {
          subtotalMinor: b.amounts?.subtotalMinor ?? 0,
          platformFeeMinor: b.amounts?.platformFeeMinor ?? 0,
          deliveryFeeMinor: b.amounts?.deliveryFeeMinor ?? 0,
          taxMinor: b.amounts?.taxMinor ?? 0,
          totalMinor: b.amounts?.totalMinor ?? 0,
          currency: b.amounts?.currency ?? 'INR',
        },
        scheduledStartAt: b.scheduledStartAt ? b.scheduledStartAt.toISOString() : null,
        cancellationReason: b.cancellationReason ?? '',
        refundAmountMinor: b.refundAmountMinor ?? 0,
        createdAt: b.createdAt ? b.createdAt.toISOString() : null,
      };
    }),
    jobs: jobs.map(j => ({
      id: j._id.toString(),
      bookingId: j.bookingId.toString(),
      bookingRef: bookingRefOf(j.bookingId),
      jobType: j.jobType,
      status: j.status,
      currentStageId: j.currentStageId,
      workerName: j.assignedWorkerId ? nameOf(j.assignedWorkerId) : null,
      vehicleReg: j.vehicleId ? vehicleMap.get(j.vehicleId.toString())?.registrationNumber ?? null : null,
      codAmountMinor: j.codAmountMinor,
      codCollectedMinor: j.codCollectedMinor,
      evidenceCount: j.stageEvidence?.length ?? 0,
      completedAt: j.completedAt ? j.completedAt.toISOString() : null,
      createdAt: j.createdAt ? j.createdAt.toISOString() : null,
    })),
    appointments: appointments.map(a => ({
      id: a._id.toString(),
      bookingId: a.bookingId.toString(),
      bookingRef: bookingRefOf(a.bookingId),
      practitionerName: nameOf(a.practitionerAccountId),
      patientName: patientNameOf(a.patientId),
      mode: a.mode,
      status: a.status,
      mediaStatus: a.mediaStatus,
      completedAt: a.completedAt ? a.completedAt.toISOString() : null,
      createdAt: a.createdAt ? a.createdAt.toISOString() : null,
    })),
    pharmacyOrders: pharmacyOrders.map(p => ({
      id: p._id.toString(),
      bookingId: p.bookingId.toString(),
      bookingRef: bookingRefOf(p.bookingId),
      patientName: patientNameOf(p.patientId),
      rxStatus: p.rxStatus,
      fulfillmentStatus: p.fulfillmentStatus,
      itemCount: p.items?.length ?? 0,
      createdAt: p.createdAt ? p.createdAt.toISOString() : null,
    })),
    pharmacyQuotes: pharmacyQuotes.map(q => ({
      id: q._id.toString(),
      requestGroupId: q.requestGroupId,
      patientName: patientNameOf(q.patientId),
      status: q.status,
      totalMinor: q.totalMinor,
      itemCount: q.items?.length ?? 0,
      validUntil: q.validUntil.toISOString(),
      createdAt: q.createdAt ? q.createdAt.toISOString() : null,
    })),
    labOrders: labOrders.map(l => ({
      id: l._id.toString(),
      bookingId: l.bookingId.toString(),
      bookingRef: bookingRefOf(l.bookingId),
      patientName: patientNameOf(l.patientId),
      collectionMode: l.collectionMode,
      status: l.status,
      codAmountMinor: l.codAmountMinor,
      reportPublishedAt: l.reportPublishedAt ? l.reportPublishedAt.toISOString() : null,
      createdAt: l.createdAt ? l.createdAt.toISOString() : null,
    })),
    ambulanceTrips: ambulanceTrips.map(t => ({
      id: t._id.toString(),
      bookingId: t.bookingId.toString(),
      bookingRef: bookingRefOf(t.bookingId),
      requestKind: t.requestKind,
      status: t.status,
      driverName: t.driverAccountId ? nameOf(t.driverAccountId) : null,
      vehicleReg: t.vehicleId ? vehicleMap.get(t.vehicleId.toString())?.registrationNumber ?? null : null,
      fareEstimateMinor: t.fareEstimateMinor,
      finalFareMinor: t.finalFareMinor ?? null,
      fareStatus: t.fareStatus,
      createdAt: t.createdAt ? t.createdAt.toISOString() : null,
    })),
    payments: payments.map(p => ({
      id: p._id.toString(),
      bookingId: p.bookingId.toString(),
      bookingRef: bookingRefOf(p.bookingId),
      payerName: nameOf(p.payerAccountId),
      method: p.method,
      provider: p.provider,
      status: p.status,
      amountMinor: p.amountMinor,
      gatewayOrderId: p.gatewayOrderId ?? null,
      externalRef: p.externalRef ?? null,
      capturedAt: p.capturedAt ? p.capturedAt.toISOString() : null,
      createdAt: p.createdAt ? p.createdAt.toISOString() : null,
    })),
    refunds: refunds.map(r => ({
      id: r._id.toString(),
      bookingId: r.bookingId.toString(),
      bookingRef: bookingRefOf(r.bookingId),
      paymentAttemptId: r.paymentAttemptId.toString(),
      amountMinor: r.amountMinor,
      status: r.status,
      reason: r.reason,
      createdAt: r.createdAt ? r.createdAt.toISOString() : null,
    })),
    obligations: obligations.map(o => ({
      id: o._id.toString(),
      bookingId: o.bookingId.toString(),
      bookingRef: bookingRefOf(o.bookingId),
      kind: o.kind,
      amountMinor: o.amountMinor,
      status: o.status,
      holdReason: o.holdReason ?? '',
      disputeId: o.disputeId ?? null,
      updatedAt: o.updatedAt ? o.updatedAt.toISOString() : null,
    })),
    transactions: journalEntries.map(je => ({
      id: je._id.toString(),
      entryKey: je.entryKey,
      referenceType: je.referenceType,
      referenceId: je.referenceId,
      description: je.description ?? '',
      reversalOfEntryId: je.reversalOfEntryId ? je.reversalOfEntryId.toString() : null,
      postedAt: je.postedAt.toISOString(),
      lines: je.lines.map(l => ({
        accountCode: l.accountCode,
        direction: l.direction,
        amountMinor: l.amountMinor,
        entityId: l.entityId ?? null,
      })),
    })),
    reviews: reviews.map(r => ({
      id: r._id.toString(),
      bookingId: r.bookingId.toString(),
      bookingRef: bookingRefOf(r.bookingId),
      practitionerName: nameOf(r.practitionerAccountId),
      patientName: nameOf(r.patientAccountId),
      rating: r.rating,
      comment: r.comment ?? '',
      reply: r.reply ?? '',
      repliedAt: r.repliedAt ? r.repliedAt.toISOString() : null,
      createdAt: r.createdAt ? r.createdAt.toISOString() : null,
    })),
    supportCases: supportCases.map(c => ({
      id: c._id.toString(),
      kind: c.kind,
      status: c.status,
      subject: c.subject,
      bookingRef: c.bookingId ? bookingRefOf(c.bookingId) : null,
      createdByName: nameOf(c.createdByAccountId),
      messageCount: c.messages?.length ?? 0,
      resolutionNote: c.resolutionNote ?? '',
      resolvedAt: c.resolvedAt ? c.resolvedAt.toISOString() : null,
      createdAt: c.createdAt ? c.createdAt.toISOString() : null,
    })),
    auditLogs: auditLogs.map((a, idx) => ({
      id: `${a.occurredAt.getTime()}-${a.action}-${idx}`,
      actorId: a.actorId,
      actorContext: a.actorContext,
      action: a.action,
      targetType: a.targetType,
      targetId: a.targetId,
      reason: a.reason ?? '',
      requestId: a.requestId ?? '',
      occurredAt: a.occurredAt.toISOString(),
    })),
  };
}
