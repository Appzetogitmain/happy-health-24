import type { DisputeAttachment, DisputeItem, ReviewItem } from '../../categories/registry';

export type ReviewFilterId = 'all' | 'unanswered' | 'low' | 'replied';
export type ReviewSortId = 'newest' | 'lowest';
export type DisputeFilterId = 'all' | 'open' | 'under_review' | 'resolved';
export type ReviewsTabId = 'reviews' | 'disputes';

export const REPLY_MAX_LEN = 400;

export const REPLY_TEMPLATES: { id: string; label: string; text: string }[] = [
  {
    id: 'thanks',
    label: 'Thank you',
    text: 'Thank you for your kind feedback. We are glad we could assist you promptly.',
  },
  {
    id: 'delay',
    label: 'Acknowledge delay',
    text: 'Thank you for sharing this feedback. We regret the wait and have added capacity to keep slots on time.',
  },
  {
    id: 'support',
    label: 'Take offline',
    text: 'We value your feedback. Please reach out to our team via Help & support in the app so we can assist you privately.',
  },
];

export const REPORT_REASONS: { id: string; label: string; detail: string }[] = [
  { id: 'fake', label: 'Fake or spam review', detail: 'Suspicious account or unrelated promotional content' },
  { id: 'wrong_clinic', label: 'Wrong clinic or order', detail: 'Refers to another provider or unverified booking' },
  { id: 'abusive', label: 'Abusive or defamatory', detail: 'Harassment, hate speech, or false accusations' },
  { id: 'privacy', label: 'Exposes personal data', detail: 'Contains phone numbers, address, or private health details' },
];

export const EVIDENCE_CHECKS: { id: string; label: string }[] = [
  { id: 'timestamp', label: 'Confirmed service / dispatch timestamp' },
  { id: 'contacted', label: 'Reached out to the patient directly' },
  { id: 'proof', label: 'Attached handover OTP, photo, or log' },
];

export function sentimentOf(rating: number): 'good' | 'mid' | 'low' {
  if (rating >= 4) return 'good';
  if (rating >= 3) return 'mid';
  return 'low';
}

export function computeReviewStats(reviews: ReviewItem[]) {
  const count = reviews.length;
  const avg = count ? Math.round((reviews.reduce((s, r) => s + r.rating, 0) / count) * 10) / 10 : 0;
  const repliedCount = reviews.filter(r => !!r.reply).length;
  const unansweredCount = count - repliedCount;
  const lowCount = reviews.filter(r => r.rating <= 3).length;
  const responseRatePct = count ? Math.round((repliedCount / count) * 100) : 0;
  const distribution = [5, 4, 3, 2, 1].map(stars => {
    const n = reviews.filter(r => Math.round(r.rating) === stars).length;
    return { stars, count: n, pct: count ? Math.round((n / count) * 100) : 0 };
  });
  return { count, avg, repliedCount, unansweredCount, lowCount, responseRatePct, distribution };
}

export function filterReviews(
  reviews: ReviewItem[],
  filter: ReviewFilterId,
  sort: ReviewSortId,
  starFilter: number | null,
): ReviewItem[] {
  const filtered = reviews.filter(r => {
    if (starFilter !== null && Math.round(r.rating) !== starFilter) return false;
    if (filter === 'unanswered') return !r.reply;
    if (filter === 'replied') return !!r.reply;
    if (filter === 'low') return r.rating <= 3;
    return true;
  });

  if (sort === 'lowest') {
    return [...filtered].sort((a, b) => a.rating - b.rating);
  }
  return filtered;
}

/** Normalizes both legacy single attachmentUri and multi-item attachments[] into one list. */
export function disputeAttachmentsOf(ds: DisputeItem): DisputeAttachment[] {
  const list: DisputeAttachment[] = [...(ds.attachments ?? [])];
  if (ds.attachmentUri && !list.some(a => a.uri === ds.attachmentUri)) {
    list.unshift({ uri: ds.attachmentUri, label: 'Evidence photo' });
  }
  return list;
}

export function disputeStepOf(ds: DisputeItem): number {
  if (ds.status === 'resolved') return 4;
  if (ds.status === 'under_review') return 3;
  return 2;
}

export function computeDisputeStats(disputes: DisputeItem[]) {
  const openCount = disputes.filter(d => d.status === 'open').length;
  const reviewCount = disputes.filter(d => d.status === 'under_review').length;
  const resolvedCount = disputes.filter(d => d.status === 'resolved').length;
  const heldAmount = disputes
    .filter(d => d.status !== 'resolved')
    .reduce((s, d) => s + d.amount, 0);
  const releasedAmount = disputes
    .filter(d => d.status === 'resolved')
    .reduce((s, d) => s + d.amount, 0);
  return {
    total: disputes.length,
    openCount,
    reviewCount,
    resolvedCount,
    heldAmount: Math.round(heldAmount * 100) / 100,
    releasedAmount: Math.round(releasedAmount * 100) / 100,
  };
}

export function filterDisputes(disputes: DisputeItem[], filter: DisputeFilterId): DisputeItem[] {
  if (filter === 'all') return disputes;
  return disputes.filter(d => d.status === filter);
}

export function formatTodayLabel(): string {
  const now = new Date();
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${now.getDate()} ${months[now.getMonth()]} ${now.getFullYear()}`;
}
