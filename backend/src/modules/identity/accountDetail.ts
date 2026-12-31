import { HttpError } from '../../middleware/errorHandler.js';
import { AuditLog } from '../../shared/audit.js';
import { Booking } from '../bookings/bookings.model.js';
import { PaymentAttempt, RefundRequest } from '../finance/finance.model.js';
import { Job } from '../jobs/jobs.model.js';
import { SupportCase } from '../ops/ops.model.js';
import { FamilyLink, PatientAddress, PatientProfile, PrivacyRequest } from '../patients/patients.model.js';
import { Branch, ProviderOrg, Vehicle } from '../providers/providers.model.js';
import { DocumentSubmission } from '../providers/verification.model.js';
import { AmbulanceTrip, DoctorReview, SosIncident } from '../services/services.model.js';
import { Account, OrgMembership } from './identity.model.js';

const MAX_ROWS = 100;

export async function fetchAdminUserDetail(accountId: string) {
  const acc = await Account.findOne({ _id: accountId, context: 'patient' })
    .select('context displayName phone email username status deactivationReason deactivatedAt version createdAt updatedAt')
    .lean();
  if (!acc) throw new HttpError(404, 'User not found', undefined, 'NOT_FOUND');

  const [
    profiles,
    familyLinks,
    addresses,
    bookings,
    bookingsTotalCount,
    sosIncidents,
    reviews,
    supportCases,
    privacyRequests,
    auditLogs,
  ] = await Promise.all([
    PatientProfile.find({ $or: [{ accountId: acc._id }, { createdByAccountId: acc._id }] })
      .sort({ kind: -1, createdAt: 1 })
      .lean(),
    FamilyLink.find({ $or: [{ ownerAccountId: acc._id }, { delegateAccountId: acc._id }] }).sort({ createdAt: -1 }).lean(),
    PatientAddress.find({ ownerAccountId: acc._id }).sort({ isDefault: -1, createdAt: -1 }).lean(),
    Booking.find({ bookerAccountId: acc._id }).sort({ createdAt: -1 }).limit(MAX_ROWS).lean(),
    Booking.countDocuments({ bookerAccountId: acc._id }),
    SosIncident.find({ createdByAccountId: acc._id }).sort({ createdAt: -1 }).limit(MAX_ROWS).lean(),
    DoctorReview.find({ patientAccountId: acc._id }).sort({ createdAt: -1 }).limit(MAX_ROWS).lean(),
    SupportCase.find({ createdByAccountId: acc._id }).sort({ createdAt: -1 }).limit(MAX_ROWS).lean(),
    PrivacyRequest.find({ accountId: acc._id }).sort({ requestedAt: -1 }).limit(MAX_ROWS).lean(),
    AuditLog.find({ targetType: 'account', targetId: acc._id.toString() }).sort({ occurredAt: -1 }).limit(MAX_ROWS).lean(),
  ]);

  const bookingIds = bookings.map(b => b._id);
  const orgIds = [...new Set([...bookings.map(b => b.organizationId.toString()), ...reviews.map(r => r.organizationId.toString())])];
  const branchIds = [...new Set(bookings.map(b => b.branchId.toString()))];
  const accountIds = new Set<string>();
  for (const r of reviews) accountIds.add(r.practitionerAccountId.toString());
  for (const l of familyLinks) {
    accountIds.add(l.ownerAccountId.toString());
    accountIds.add(l.delegateAccountId.toString());
  }

  const [payments, refunds, orgs, branches, relatedAccounts] = await Promise.all([
    bookingIds.length
      ? PaymentAttempt.find({ bookingId: { $in: bookingIds } }).sort({ createdAt: -1 }).limit(MAX_ROWS).lean()
      : Promise.resolve([]),
    bookingIds.length
      ? RefundRequest.find({ bookingId: { $in: bookingIds } }).sort({ createdAt: -1 }).limit(MAX_ROWS).lean()
      : Promise.resolve([]),
    orgIds.length ? ProviderOrg.find({ _id: { $in: orgIds } }).select('displayName legalName').lean() : Promise.resolve([]),
    branchIds.length ? Branch.find({ _id: { $in: branchIds } }).select('name city state').lean() : Promise.resolve([]),
    accountIds.size ? Account.find({ _id: { $in: [...accountIds] } }).select('displayName phone email').lean() : Promise.resolve([]),
  ]);

  const orgMap = new Map(orgs.map(o => [o._id.toString(), o.displayName || o.legalName]));
  const branchMap = new Map(branches.map(b => [b._id.toString(), b]));
  const accMap = new Map(relatedAccounts.map(a => [a._id.toString(), a.displayName || a.phone || a.email || `#${a._id.toString().slice(-6)}`]));
  const bookingRefMap = new Map(bookings.map(b => [b._id.toString(), b.displayRef]));
  const patientMap = new Map(profiles.map(p => [p._id.toString(), p.fullName]));

  const selfProfile = profiles.find(p => p.kind === 'self' && p.accountId?.toString() === acc._id.toString()) ?? null;
  const familyMembers = profiles.filter(p => p._id.toString() !== selfProfile?._id.toString());

  let grossSpentMinor = 0;
  let activeBookings = 0;
  let completedBookings = 0;
  let cancelledBookings = 0;
  for (const b of bookings) {
    if (b.status === 'confirmed' || b.status === 'in_progress') activeBookings += 1;
    else if (b.status === 'completed') completedBookings += 1;
    else if (b.status === 'cancelled') cancelledBookings += 1;
    if (b.status !== 'cancelled') grossSpentMinor += b.amounts?.totalMinor ?? 0;
  }

  let refundsTotalMinor = 0;
  for (const r of refunds) {
    if (r.status === 'reserved' || r.status === 'settled') refundsTotalMinor += r.amountMinor;
  }

  return {
    id: acc._id.toString(),
    displayName: acc.displayName,
    phone: acc.phone ?? null,
    email: acc.email ?? null,
    username: acc.username ?? null,
    status: acc.status,
    deactivationReason: acc.deactivationReason ?? '',
    deactivatedAt: acc.deactivatedAt ? acc.deactivatedAt.toISOString() : null,
    version: acc.version,
    createdAt: acc.createdAt ? acc.createdAt.toISOString() : null,
    updatedAt: acc.updatedAt ? acc.updatedAt.toISOString() : null,
    stats: {
      totalBookings: bookingsTotalCount,
      activeBookings,
      completedBookings,
      cancelledBookings,
      grossSpentMinor,
      refundsTotalMinor,
      openSosCount: sosIncidents.filter(s => s.status === 'open' || s.status === 'acknowledged').length,
      openCasesCount: supportCases.filter(c => c.status === 'open' || c.status === 'in_review').length,
      pendingPrivacyCount: privacyRequests.filter(p => p.status === 'requested' || p.status === 'in_review' || p.status === 'held').length,
    },
    profile: selfProfile
      ? {
          id: selfProfile._id.toString(),
          fullName: selfProfile.fullName,
          dob: selfProfile.dob ?? null,
          gender: selfProfile.gender ?? null,
          contactPhone: selfProfile.contactPhone ?? null,
          bloodGroup: selfProfile.bloodGroup ?? null,
          isMinor: selfProfile.isMinor,
          emergencyContact: {
            name: selfProfile.emergencyContact?.name ?? '',
            phone: selfProfile.emergencyContact?.phone ?? '',
            relation: selfProfile.emergencyContact?.relation ?? '',
          },
        }
      : null,
    familyMembers: familyMembers.map(m => ({
      id: m._id.toString(),
      kind: m.kind,
      fullName: m.fullName,
      dob: m.dob ?? null,
      gender: m.gender ?? null,
      bloodGroup: m.bloodGroup ?? null,
      isMinor: m.isMinor,
    })),
    familyLinks: familyLinks.map(l => ({
      id: l._id.toString(),
      relationship: l.relationship,
      status: l.status,
      ownerName: accMap.get(l.ownerAccountId.toString()) ?? `#${l.ownerAccountId.toString().slice(-6)}`,
      delegateName: accMap.get(l.delegateAccountId.toString()) ?? `#${l.delegateAccountId.toString().slice(-6)}`,
      isMinorGuardian: l.isMinorGuardian,
      scopes: Object.entries(l.scopes ?? {})
        .filter(([, v]) => Boolean(v))
        .map(([k]) => k),
    })),
    addresses: addresses.map(a => ({
      id: a._id.toString(),
      label: a.label,
      line1: a.line1,
      line2: a.line2 ?? '',
      city: a.city,
      state: a.state,
      postalCode: a.postalCode,
      isDefault: a.isDefault,
    })),
    bookings: bookings.map(b => {
      const br = branchMap.get(b.branchId.toString());
      return {
        id: b._id.toString(),
        displayRef: b.displayRef,
        category: b.category,
        status: b.status,
        paymentStatus: b.paymentStatus,
        orgName: orgMap.get(b.organizationId.toString()) ?? `#${b.organizationId.toString().slice(-6)}`,
        branchName: br?.name ?? `#${b.branchId.toString().slice(-6)}`,
        patientName: patientMap.get(b.patientId.toString()) ?? '—',
        items: b.items.map(it => ({ name: it.titleSnapshot, qty: it.qty, unitPriceMinor: it.unitPriceMinor })),
        amounts: {
          subtotalMinor: b.amounts?.subtotalMinor ?? 0,
          platformFeeMinor: b.amounts?.platformFeeMinor ?? 0,
          deliveryFeeMinor: b.amounts?.deliveryFeeMinor ?? 0,
          taxMinor: b.amounts?.taxMinor ?? 0,
          totalMinor: b.amounts?.totalMinor ?? 0,
        },
        scheduledStartAt: b.scheduledStartAt ? b.scheduledStartAt.toISOString() : null,
        cancellationReason: b.cancellationReason ?? '',
        refundAmountMinor: b.refundAmountMinor ?? 0,
        createdAt: b.createdAt ? b.createdAt.toISOString() : null,
      };
    }),
    payments: payments.map(p => ({
      id: p._id.toString(),
      bookingRef: bookingRefMap.get(p.bookingId.toString()) ?? `#${p.bookingId.toString().slice(-6)}`,
      method: p.method,
      provider: p.provider,
      status: p.status,
      amountMinor: p.amountMinor,
      externalRef: p.externalRef ?? p.gatewayOrderId ?? null,
      capturedAt: p.capturedAt ? p.capturedAt.toISOString() : null,
      createdAt: p.createdAt ? p.createdAt.toISOString() : null,
    })),
    refunds: refunds.map(r => ({
      id: r._id.toString(),
      bookingRef: bookingRefMap.get(r.bookingId.toString()) ?? `#${r.bookingId.toString().slice(-6)}`,
      amountMinor: r.amountMinor,
      status: r.status,
      reason: r.reason,
      createdAt: r.createdAt ? r.createdAt.toISOString() : null,
    })),
    sosIncidents: sosIncidents.map(s => ({
      id: s._id.toString(),
      status: s.status,
      recipientCount: s.recipients?.length ?? 0,
      hasLocation: s.lastLocation?.lat != null && s.lastLocation?.lng != null,
      createdAt: s.createdAt ? s.createdAt.toISOString() : null,
      closedAt: s.closedAt ? s.closedAt.toISOString() : null,
    })),
    reviews: reviews.map(r => ({
      id: r._id.toString(),
      bookingRef: bookingRefMap.get(r.bookingId.toString()) ?? `#${r.bookingId.toString().slice(-6)}`,
      orgName: orgMap.get(r.organizationId.toString()) ?? `#${r.organizationId.toString().slice(-6)}`,
      practitionerName: accMap.get(r.practitionerAccountId.toString()) ?? '—',
      rating: r.rating,
      comment: r.comment ?? '',
      reply: r.reply ?? '',
      createdAt: r.createdAt ? r.createdAt.toISOString() : null,
    })),
    supportCases: supportCases.map(c => ({
      id: c._id.toString(),
      kind: c.kind,
      status: c.status,
      subject: c.subject,
      bookingRef: c.bookingId ? bookingRefMap.get(c.bookingId.toString()) ?? `#${c.bookingId.toString().slice(-6)}` : null,
      messageCount: c.messages?.length ?? 0,
      resolutionNote: c.resolutionNote ?? '',
      createdAt: c.createdAt ? c.createdAt.toISOString() : null,
    })),
    privacyRequests: privacyRequests.map(p => ({
      id: p._id.toString(),
      type: p.type,
      status: p.status,
      reason: p.reason ?? '',
      holdReason: p.holdReason ?? '',
      requestedAt: p.requestedAt.toISOString(),
      resolvedAt: p.resolvedAt ? p.resolvedAt.toISOString() : null,
    })),
    auditLogs: auditLogs.map((a, idx) => ({
      id: `${a.occurredAt.getTime()}-${a.action}-${idx}`,
      actorContext: a.actorContext,
      actorId: a.actorId,
      action: a.action,
      reason: a.reason ?? '',
      occurredAt: a.occurredAt.toISOString(),
    })),
  };
}

export async function fetchAdminRiderDetail(accountId: string) {
  const acc = await Account.findOne({ _id: accountId, context: 'rider' })
    .select('context displayName phone email username status deactivationReason deactivatedAt version createdAt updatedAt')
    .lean();
  if (!acc) throw new HttpError(404, 'Rider not found', undefined, 'NOT_FOUND');

  const [memberships, vehicles, docs, jobs, jobsTotalCount, trips, auditLogs] = await Promise.all([
    OrgMembership.find({ accountId: acc._id }).sort({ createdAt: -1 }).lean(),
    Vehicle.find({ assignedDriverAccountId: acc._id }).sort({ createdAt: -1 }).lean(),
    DocumentSubmission.find({ subjectType: 'person', subjectId: acc._id }).sort({ submittedAt: -1 }).lean(),
    Job.find({ assignedWorkerId: acc._id }).sort({ createdAt: -1 }).limit(MAX_ROWS).lean(),
    Job.countDocuments({ assignedWorkerId: acc._id }),
    AmbulanceTrip.find({ driverAccountId: acc._id }).sort({ createdAt: -1 }).limit(MAX_ROWS).lean(),
    AuditLog.find({ targetType: 'account', targetId: acc._id.toString() }).sort({ occurredAt: -1 }).limit(MAX_ROWS).lean(),
  ]);

  const orgIds = [
    ...new Set([
      ...memberships.map(m => m.organizationId.toString()),
      ...vehicles.map(v => v.organizationId.toString()),
      ...jobs.map(j => j.organizationId.toString()),
      ...trips.map(t => t.organizationId?.toString()).filter((x): x is string => Boolean(x)),
    ]),
  ];
  const branchIds = [
    ...new Set([
      ...memberships.flatMap(m => (m.branchIds ?? []).map(id => id.toString())),
      ...vehicles.map(v => v.branchId.toString()),
      ...jobs.map(j => j.branchId.toString()),
    ]),
  ];
  const bookingIds = [...new Set([...jobs.map(j => j.bookingId.toString()), ...trips.map(t => t.bookingId.toString())])];
  const vehicleIds = [...new Set([...vehicles.map(v => v._id.toString()), ...jobs.map(j => j.vehicleId?.toString()).filter((x): x is string => Boolean(x)), ...trips.map(t => t.vehicleId?.toString()).filter((x): x is string => Boolean(x))])];

  const [orgs, branches, bookings, allVehicles] = await Promise.all([
    orgIds.length ? ProviderOrg.find({ _id: { $in: orgIds } }).select('displayName legalName status').lean() : Promise.resolve([]),
    branchIds.length ? Branch.find({ _id: { $in: branchIds } }).select('name city state').lean() : Promise.resolve([]),
    bookingIds.length ? Booking.find({ _id: { $in: bookingIds } }).select('displayRef category status').lean() : Promise.resolve([]),
    vehicleIds.length ? Vehicle.find({ _id: { $in: vehicleIds } }).select('registrationNumber vehicleType').lean() : Promise.resolve([]),
  ]);

  const orgMap = new Map(orgs.map(o => [o._id.toString(), o]));
  const branchMap = new Map(branches.map(b => [b._id.toString(), b]));
  const bookingMap = new Map(bookings.map(b => [b._id.toString(), b]));
  const vehicleMap = new Map(allVehicles.map(v => [v._id.toString(), v]));

  let activeJobs = 0;
  let completedJobs = 0;
  let codCollectedMinor = 0;
  let codDueMinor = 0;
  for (const j of jobs) {
    if (j.status === 'offered' || j.status === 'accepted' || j.status === 'in_progress') activeJobs += 1;
    else if (j.status === 'completed') completedJobs += 1;
    codCollectedMinor += j.codCollectedMinor ?? 0;
    codDueMinor += j.codAmountMinor ?? 0;
  }

  let activeTrips = 0;
  let completedTrips = 0;
  for (const t of trips) {
    if (t.status === 'completed') completedTrips += 1;
    else if (t.status !== 'no_supply' && t.status !== 'cancelled') activeTrips += 1;
  }

  return {
    id: acc._id.toString(),
    displayName: acc.displayName,
    phone: acc.phone ?? null,
    email: acc.email ?? null,
    username: acc.username ?? null,
    status: acc.status,
    deactivationReason: acc.deactivationReason ?? '',
    deactivatedAt: acc.deactivatedAt ? acc.deactivatedAt.toISOString() : null,
    version: acc.version,
    createdAt: acc.createdAt ? acc.createdAt.toISOString() : null,
    updatedAt: acc.updatedAt ? acc.updatedAt.toISOString() : null,
    stats: {
      totalJobs: jobsTotalCount,
      activeJobs,
      completedJobs,
      codCollectedMinor,
      codDueMinor,
      totalTrips: trips.length,
      activeTrips,
      completedTrips,
      approvedDocs: docs.filter(d => d.reviewStatus === 'approved').length,
      pendingDocs: docs.filter(d => d.reviewStatus !== 'approved' && d.reviewStatus !== 'rejected').length,
      rejectedDocs: docs.filter(d => d.reviewStatus === 'rejected').length,
    },
    memberships: memberships.map(m => {
      const org = orgMap.get(m.organizationId.toString());
      return {
        id: m._id.toString(),
        organizationId: m.organizationId.toString(),
        orgName: org?.displayName || org?.legalName || `#${m.organizationId.toString().slice(-6)}`,
        orgStatus: org?.status ?? 'unknown',
        role: m.role,
        status: m.status,
        branchNames: (m.branchIds ?? []).map(id => branchMap.get(id.toString())?.name ?? `#${id.toString().slice(-6)}`),
        permissions: m.permissions ?? [],
        createdAt: m.createdAt ? m.createdAt.toISOString() : null,
      };
    }),
    vehicles: vehicles.map(v => {
      const br = branchMap.get(v.branchId.toString());
      const org = orgMap.get(v.organizationId.toString());
      return {
        id: v._id.toString(),
        orgName: org?.displayName || org?.legalName || `#${v.organizationId.toString().slice(-6)}`,
        branchName: br?.name ?? `#${v.branchId.toString().slice(-6)}`,
        registrationNumber: v.registrationNumber,
        vehicleType: v.vehicleType,
        capabilities: v.capabilities ?? [],
        verificationStatus: v.verificationStatus,
        fitnessExpiryDate: v.fitnessExpiryDate ?? null,
        insuranceExpiryDate: v.insuranceExpiryDate ?? null,
        active: v.active,
        suspended: v.suspended,
      };
    }),
    documents: docs.map(d => ({
      id: d._id.toString(),
      documentType: d.documentType,
      documentNumber: d.documentNumber ?? '',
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
    jobs: jobs.map(j => {
      const bk = bookingMap.get(j.bookingId.toString());
      const org = orgMap.get(j.organizationId.toString());
      const veh = j.vehicleId ? vehicleMap.get(j.vehicleId.toString()) : undefined;
      return {
        id: j._id.toString(),
        bookingRef: bk?.displayRef ?? `#${j.bookingId.toString().slice(-6)}`,
        orgName: org?.displayName || org?.legalName || `#${j.organizationId.toString().slice(-6)}`,
        jobType: j.jobType,
        status: j.status,
        currentStageId: j.currentStageId,
        vehicleReg: veh?.registrationNumber ?? null,
        codAmountMinor: j.codAmountMinor,
        codCollectedMinor: j.codCollectedMinor,
        evidenceCount: j.stageEvidence?.length ?? 0,
        completedAt: j.completedAt ? j.completedAt.toISOString() : null,
        createdAt: j.createdAt ? j.createdAt.toISOString() : null,
      };
    }),
    trips: trips.map(t => {
      const bk = bookingMap.get(t.bookingId.toString());
      const org = t.organizationId ? orgMap.get(t.organizationId.toString()) : undefined;
      const veh = t.vehicleId ? vehicleMap.get(t.vehicleId.toString()) : undefined;
      return {
        id: t._id.toString(),
        bookingRef: bk?.displayRef ?? `#${t.bookingId.toString().slice(-6)}`,
        orgName: org?.displayName || org?.legalName || '—',
        requestKind: t.requestKind,
        status: t.status,
        vehicleReg: veh?.registrationNumber ?? null,
        fareEstimateMinor: t.fareEstimateMinor,
        finalFareMinor: t.finalFareMinor ?? null,
        fareStatus: t.fareStatus,
        createdAt: t.createdAt ? t.createdAt.toISOString() : null,
      };
    }),
    auditLogs: auditLogs.map((a, idx) => ({
      id: `${a.occurredAt.getTime()}-${a.action}-${idx}`,
      actorContext: a.actorContext,
      actorId: a.actorId,
      action: a.action,
      reason: a.reason ?? '',
      occurredAt: a.occurredAt.toISOString(),
    })),
  };
}
