import type mongoose from 'mongoose';
import { now } from '../../shared/clock.js';
import {
  Branch,
  ProviderOrg,
  ServiceEnrollment,
  Vehicle,
} from './providers.model.js';

export type EligibilityResult = {
  eligible: boolean;
  reasons: string[];
};

export function toDateOnlyUtc(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function isDateExpired(expiryDate: string | null | undefined, asOfDateOnly: string): boolean {
  if (!expiryDate) {
    return false;
  }
  return expiryDate < asOfDateOnly;
}

export function evaluateEnrollmentEligibility(opts: {
  orgStatus: string;
  branchOnline: boolean;
  branchSuspended: boolean;
  verificationStatus: string;
  enrollmentSuspended: boolean;
  enrollmentOnline: boolean;
  licenceExpiryDate: string | null | undefined;
  requireOnline?: boolean;
  asOfDate?: Date;
}): EligibilityResult {
  const reasons: string[] = [];
  const today = toDateOnlyUtc(opts.asOfDate ?? now());

  if (opts.orgStatus !== 'active') {
    reasons.push('org_not_active');
  }
  if (opts.branchSuspended) {
    reasons.push('branch_suspended');
  }
  if (opts.enrollmentSuspended) {
    reasons.push('enrollment_suspended');
  }
  if (opts.verificationStatus !== 'approved') {
    reasons.push('enrollment_not_approved');
  }
  if (isDateExpired(opts.licenceExpiryDate, today)) {
    reasons.push('licence_expired');
  }
  if (opts.requireOnline !== false) {
    if (!opts.branchOnline) reasons.push('branch_offline');
    if (!opts.enrollmentOnline) reasons.push('enrollment_offline');
  }

  return { eligible: reasons.length === 0, reasons };
}

export function evaluateVehicleEligibility(opts: {
  verificationStatus: string;
  suspended: boolean;
  active: boolean;
  fitnessExpiryDate: string | null | undefined;
  insuranceExpiryDate: string | null | undefined;
  asOfDate?: Date;
}): EligibilityResult {
  const reasons: string[] = [];
  const today = toDateOnlyUtc(opts.asOfDate ?? now());

  if (!opts.active) reasons.push('vehicle_inactive');
  if (opts.suspended) reasons.push('vehicle_suspended');
  if (opts.verificationStatus !== 'approved') reasons.push('vehicle_not_approved');
  if (isDateExpired(opts.fitnessExpiryDate, today)) reasons.push('fitness_expired');
  if (isDateExpired(opts.insuranceExpiryDate, today)) reasons.push('insurance_expired');

  return { eligible: reasons.length === 0, reasons };
}

export async function checkEnrollmentEligibility(
  enrollmentId: string,
  opts?: { requireOnline?: boolean; session?: mongoose.ClientSession },
): Promise<EligibilityResult> {
  const enrollmentQuery = ServiceEnrollment.findById(enrollmentId);
  if (opts?.session) enrollmentQuery.session(opts.session);
  const enrollment = await enrollmentQuery.lean();
  if (!enrollment) {
    return { eligible: false, reasons: ['enrollment_not_found'] };
  }
  const orgQuery = ProviderOrg.findById(enrollment.organizationId);
  const branchQuery = Branch.findById(enrollment.branchId);
  if (opts?.session) {
    orgQuery.session(opts.session);
    branchQuery.session(opts.session);
  }
  const [org, branch] = await Promise.all([orgQuery.lean(), branchQuery.lean()]);
  if (!org || !branch) {
    return { eligible: false, reasons: ['org_or_branch_not_found'] };
  }

  return evaluateEnrollmentEligibility({
    orgStatus: org.status,
    branchOnline: branch.online,
    branchSuspended: branch.suspended,
    verificationStatus: enrollment.verificationStatus,
    enrollmentSuspended: enrollment.suspended,
    enrollmentOnline: enrollment.online,
    licenceExpiryDate: enrollment.licenceExpiryDate,
    requireOnline: opts?.requireOnline,
  });
}

export async function checkVehicleEligibility(
  vehicleId: string,
  opts?: { session?: mongoose.ClientSession },
): Promise<EligibilityResult> {
  const query = Vehicle.findById(vehicleId);
  if (opts?.session) query.session(opts.session);
  const vehicle = await query.lean();
  if (!vehicle) {
    return { eligible: false, reasons: ['vehicle_not_found'] };
  }
  return evaluateVehicleEligibility({
    verificationStatus: vehicle.verificationStatus,
    suspended: vehicle.suspended,
    active: vehicle.active,
    fitnessExpiryDate: vehicle.fitnessExpiryDate,
    insuranceExpiryDate: vehicle.insuranceExpiryDate,
  });
}
