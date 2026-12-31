import { HttpError } from '../../middleware/errorHandler.js';
import {
  ConsentReceipt,
  FamilyLink,
  PatientProfile,
  type FamilyScope,
  type PatientProfileDocument,
} from './patients.model.js';

export function hasPatientScope(
  patient: Pick<PatientProfileDocument, 'accountId' | 'createdByAccountId' | 'kind'>,
  actorAccountId: string,
  activeLink: { scopes?: Record<FamilyScope, boolean> | null; status: string } | null,
  scope: FamilyScope,
): boolean {
  if (patient.kind === 'self' && patient.accountId?.toString() === actorAccountId) {
    return true;
  }
  if (patient.kind === 'other' && patient.createdByAccountId.toString() === actorAccountId) {
    return scope === 'booking' || scope === 'payments';
  }
  return activeLink !== null && activeLink.status === 'active' && activeLink.scopes?.[scope] === true;
}

export async function assertPatientAccess(
  actorAccountId: string,
  patientId: string,
  scope: FamilyScope,
): Promise<PatientProfileDocument> {
  const patient = await PatientProfile.findById(patientId).lean();
  if (!patient) {
    throw new HttpError(404, 'Patient not found', undefined, 'NOT_FOUND');
  }

  if (patient.kind === 'self' && patient.accountId?.toString() === actorAccountId) {
    return patient;
  }

  if (patient.kind === 'other' && patient.createdByAccountId.toString() === actorAccountId) {
    if (scope === 'booking' || scope === 'payments') {
      return patient;
    }
    throw new HttpError(403, 'Scope is not allowed for non-enrolled patient', undefined, 'FORBIDDEN');
  }

  const link = await FamilyLink.findOne({
    patientId: patient._id,
    delegateAccountId: actorAccountId,
    status: 'active',
  }).lean();

  if (!hasPatientScope(patient, actorAccountId, link, scope)) {
    throw new HttpError(403, 'Patient access denied for requested scope', undefined, 'FORBIDDEN');
  }

  return patient;
}

export async function hasActiveConsent(
  subjectAccountId: string,
  purpose: string,
  patientId?: string | null,
): Promise<boolean> {
  const latest = await ConsentReceipt.findOne({
    subjectAccountId,
    purpose,
    ...(patientId ? { patientId } : {}),
  })
    .sort({ recordedAt: -1, _id: -1 })
    .lean();

  return latest?.status === 'granted';
}
