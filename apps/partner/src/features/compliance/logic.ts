import { docState, isoDay, type Doc, type DocSpec } from '@core/rules';
import { categories, type Category, type CategoryId, type Person, type Vehicle } from '../../categories/registry';
import { PHOTOS_REQUIRED, type DocReview } from '../../lib/store';

export type ComplianceStatus = 'expired' | 'rejected' | 'soon' | 'pending' | 'missing' | 'optional' | 'approved' | 'ok';
export type ComplianceFilterId = 'all' | 'action' | 'expiring' | 'expired' | 'valid';

export const SHARED_DOC_IDS = new Set(['pan']);

const AUTO_CHECK_DOC_IDS = new Set([
  'pan',
  'council',
  'amb_rc',
  'amb_permit',
  'amb_fitness',
  'hearse_rc',
  'hearse_permit',
  'clinical',
  'drug',
]);

export function isSharedDoc(docId: string): boolean {
  return SHARED_DOC_IDS.has(docId);
}

export function isAutoCheckedDoc(docId: string): boolean {
  return AUTO_CHECK_DOC_IDS.has(docId);
}

export function daysUntilExpiry(isoDate: string, today = isoDay()): number {
  return Math.round((Date.parse(isoDate) - Date.parse(today)) / 86400000);
}

/**
 * Resolves the single authoritative compliance status for a document.
 * Strict precedence guarantees an expired or rejected licence NEVER appears green/approved.
 */
export function docStatusOf(
  spec: DocSpec,
  doc: Doc | undefined,
  review: DocReview | undefined,
  today = isoDay(),
): ComplianceStatus {
  const base = docState(spec, doc, today);
  if (base === 'expired') return 'expired';
  if (review?.status === 'rejected') return 'rejected';
  if (base === 'soon') return 'soon';
  if (base === 'missing') return 'missing';
  if (review?.status === 'pending' && doc?.uri) return 'pending';
  if (review?.status === 'approved') return 'approved';
  return 'ok';
}

export const STATUS_PRIORITY: Record<ComplianceStatus, number> = {
  expired: 0,
  rejected: 1,
  soon: 2,
  missing: 3,
  pending: 4,
  optional: 5,
  ok: 6,
  approved: 7,
};

export const STATUS_META: Record<
  ComplianceStatus,
  { label: string; tone: 'bad' | 'warn' | 'info' | 'ok' | 'plain'; actionNeeded: boolean }
> = {
  expired: { label: 'Expired', tone: 'bad', actionNeeded: true },
  rejected: { label: 'Rejected', tone: 'bad', actionNeeded: true },
  soon: { label: 'Expiring soon', tone: 'warn', actionNeeded: true },
  missing: { label: 'Needed', tone: 'warn', actionNeeded: true },
  pending: { label: 'Under review', tone: 'info', actionNeeded: false },
  optional: { label: 'Optional', tone: 'plain', actionNeeded: false },
  approved: { label: 'Approved', tone: 'ok', actionNeeded: false },
  ok: { label: 'Valid', tone: 'ok', actionNeeded: false },
};

export type EvaluatedDoc = {
  spec: DocSpec;
  doc?: Doc;
  review?: DocReview;
  status: ComplianceStatus;
  daysLeft: number | null;
  shared: boolean;
  autoCheck: boolean;
  requiresNumber?: boolean;
  required?: boolean;
  description?: string;
  documentNumber?: string;
};

export type RuleSpecOverride = DocSpec & {
  shared?: boolean;
  requiresNumber?: boolean;
  required?: boolean;
  description?: string;
};

export function evaluateCategoryDocs(
  catId: CategoryId,
  docs: Record<string, Doc>,
  reviews: Record<string, DocReview> = {},
  today = isoDay(),
  specsOverride?: ReadonlyArray<RuleSpecOverride>,
  submittedNoFileIds?: ReadonlySet<string>,
) {
  const cat = categories[catId];
  const specList: ReadonlyArray<RuleSpecOverride> = specsOverride ?? cat.docs;
  const items: EvaluatedDoc[] = specList.map(spec => {
    const doc = docs[spec.id];
    const review = reviews[spec.id];
    let status = docStatusOf(spec, doc, review, today);
    if (status === 'missing' && submittedNoFileIds?.has(spec.id) && review) {
      status = review.status === 'approved' ? 'approved' : review.status === 'rejected' ? 'rejected' : 'pending';
    } else if (status === 'missing' && spec.required === false) {
      status = 'optional';
    }
    const daysLeft = doc?.expires ? daysUntilExpiry(doc.expires, today) : null;
    return {
      spec,
      doc,
      review,
      status,
      daysLeft,
      shared: spec.shared ?? isSharedDoc(spec.id),
      autoCheck: isAutoCheckedDoc(spec.id),
      requiresNumber: spec.requiresNumber,
      required: spec.required,
      description: spec.description,
    };
  });

  // Urgent documents always rise to the top of the checklist.
  items.sort((a, b) => STATUS_PRIORITY[a.status] - STATUS_PRIORITY[b.status]);

  const counts = {
    total: items.length,
    valid: items.filter(i => i.status === 'ok' || i.status === 'approved').length,
    pending: items.filter(i => i.status === 'pending').length,
    soon: items.filter(i => i.status === 'soon').length,
    expired: items.filter(i => i.status === 'expired').length,
    rejected: items.filter(i => i.status === 'rejected').length,
    missing: items.filter(i => i.status === 'missing').length,
  };

  // Matches listingHidden rules accurately PER selected category (fixes multi-service mismatch).
  const hidden = PHOTOS_REQUIRED
    ? counts.expired > 0 || counts.missing > 0
    : counts.expired > 0;

  const hasBlocker = hidden || counts.rejected > 0;
  const dotTone: 'bad' | 'warn' | 'ok' = hasBlocker
    ? 'bad'
    : counts.soon > 0 || counts.missing > 0 || counts.pending > 0
    ? 'warn'
    : 'ok';

  return { cat, items, counts, hidden, hasBlocker, dotTone };
}

export function filterComplianceDocs(items: EvaluatedDoc[], filter: ComplianceFilterId): EvaluatedDoc[] {
  switch (filter) {
    case 'action':
      return items.filter(i => STATUS_META[i.status].actionNeeded);
    case 'expiring':
      return items.filter(i => i.status === 'soon');
    case 'expired':
      return items.filter(i => i.status === 'expired' || i.status === 'rejected');
    case 'valid':
      return items.filter(i => i.status === 'ok' || i.status === 'approved' || i.status === 'pending' || i.status === 'optional');
    default:
      return items;
  }
}

export function overallCompliance(
  serviceIds: CategoryId[],
  docs: Record<string, Doc>,
  reviews: Record<string, DocReview> = {},
  today = isoDay(),
  specsByCat?: Partial<Record<CategoryId, ReadonlyArray<RuleSpecOverride>>>,
  submittedNoFileIds?: ReadonlySet<string>,
) {
  const uniqueIds = Array.from(new Set(serviceIds));
  const perService = uniqueIds.map(id => ({
    id,
    ...evaluateCategoryDocs(id, docs, reviews, today, specsByCat?.[id], submittedNoFileIds),
  }));
  const clearCount = perService.filter(s => s.dotTone === 'ok').length;
  const blockerCount = perService.filter(s => s.hasBlocker).length;
  const warningCount = perService.filter(s => s.dotTone === 'warn').length;
  return { perService, clearCount, blockerCount, warningCount, totalServices: perService.length };
}

/** Separates required verification fields from optional ones so optional blanks never warn. */
export function verificationProgress(
  cat: Category,
  savedVerify: Record<string, string> = {},
) {
  const requiredFields = cat.verification.fields.filter(f => f.required);
  const optionalFields = cat.verification.fields.filter(f => !f.required);
  const requiredDone = requiredFields.filter(f => (savedVerify[f.key] ?? '').trim().length > 0).length;
  const optionalDone = optionalFields.filter(f => (savedVerify[f.key] ?? '').trim().length > 0).length;
  const complete = requiredDone === requiredFields.length;
  return {
    requiredDone,
    requiredTotal: requiredFields.length,
    optionalDone,
    optionalTotal: optionalFields.length,
    complete,
  };
}

export function staffComplianceSummary(staff: Person[] = []) {
  const total = staff.length;
  const incomplete = staff.filter(p => {
    const needsDriving = p.role === 'Delivery rider' || p.role === 'Driver';
    const hasId = Boolean(p.aadhaarUri || p.docs?.aadhaar);
    const hasDl = !needsDriving || Boolean(p.dlUri || p.docs?.dl);
    return !hasId || !hasDl;
  }).length;
  return { total, complete: Math.max(0, total - incomplete), incomplete };
}

export function fleetComplianceSummary(vehicles: Vehicle[] = []) {
  const total = vehicles.length;
  const issues = vehicles.filter(
    v => !v.rcValid || !v.insuranceValid || !v.permitValid || !v.fitnessValid || !v.pucValid,
  ).length;
  return { total, clear: Math.max(0, total - issues), issues };
}
