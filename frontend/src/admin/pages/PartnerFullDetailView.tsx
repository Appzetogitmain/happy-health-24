import { useState } from 'react';
import {
  getAttachmentDownloadUrl,
  uploadAdminAttachment,
  type AdminFormSubmissionItem,
  type AdminProviderFullDetail,
} from '../../lib/api';
import { FilterBar, StatCard, StatusBadge, formatInr } from '../components/ui';

type TabKey = 'overview' | 'catalog' | 'bookings' | 'ops' | 'finance' | 'team' | 'audit';

function fmtDate(iso: string | null | undefined, withTime = false): string {
  if (!iso || Number.isNaN(Date.parse(iso))) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  }).format(new Date(iso));
}

function money(minor: number | null | undefined): string {
  return formatInr((minor ?? 0) / 100);
}

function statusTone(status: string): 'good' | 'warn' | 'bad' | 'info' | 'neutral' {
  if (['active', 'approved', 'completed', 'captured', 'cash_collected', 'settled', 'delivered', 'report_published', 'resolved', 'online'].includes(status)) {
    return 'good';
  }
  if (['suspended', 'rejected', 'cancelled', 'closed', 'failed', 'deactivated', 'no_show', 'no_supply', 'sample_rejected', 'expired'].includes(status)) {
    return 'bad';
  }
  if (['draft', 'pending', 'submitted', 'under_review', 'changes_requested', 'pending_review', 'held', 'open', 'in_review', 'reserved', 'clarification_requested', 'recollection_required'].includes(status)) {
    return 'warn';
  }
  if (['confirmed', 'in_progress', 'dispatched', 'en_route', 'arrived', 'boarded', 'in_transit', 'scheduled', 'eligible', 'accepted', 'packed', 'ready', 'processing'].includes(status)) {
    return 'info';
  }
  return 'neutral';
}

function SectionCard({
  title,
  count,
  subtitle,
  children,
}: {
  title: string;
  count?: number;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-hh-line bg-hh-surface p-5 space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold text-hh-ink">
          {title}
          {count !== undefined && <span className="ml-1.5 text-xs font-normal tabular-nums text-hh-sub">({count})</span>}
        </h3>
        {subtitle && <span className="text-xs text-hh-sub">{subtitle}</span>}
      </div>
      {children}
    </div>
  );
}

export function PartnerFullDetailView({
  selected,
  backLabel,
  notes,
  setNotes,
  busy,
  onBack,
  onActOrg,
  onToggleActive,
  onActEnrollment,
  onActDoc,
  onActFormSubmission,
}: {
  selected: AdminProviderFullDetail;
  backLabel: string;
  notes: string;
  setNotes: (v: string) => void;
  busy: boolean;
  onBack: () => void;
  onActOrg: (decision: 'approved' | 'rejected' | 'changes_requested') => void;
  onToggleActive: (suspended: boolean) => void;
  onActEnrollment: (enrollmentId: string, decision: 'approved' | 'rejected') => void;
  onActDoc: (docId: string, decision: 'approved' | 'rejected') => void;
  onActFormSubmission?: (
    submissionId: string,
    payload: { decision: 'approved' | 'changes_requested' | 'rejected'; reason: string; attachmentId?: string | null },
  ) => Promise<void>;
}) {
  const [tab, setTab] = useState<TabKey>('overview');
  const [bookingSearch, setBookingSearch] = useState('');
  const [bookingStatus, setBookingStatus] = useState('all');
  const [bookingCategory, setBookingCategory] = useState('all');
  const [reviewingSubId, setReviewingSubId] = useState<string | null>(null);
  const [subDecision, setSubDecision] = useState<'rejected' | 'changes_requested'>('rejected');
  const [subReason, setSubReason] = useState('');
  const [subFile, setSubFile] = useState<File | null>(null);
  const [subError, setSubError] = useState('');
  const [subUploading, setSubUploading] = useState(false);

  const isInactive = selected.status === 'suspended' || selected.status === 'closed';
  const hasPending =
    selected.status === 'draft' ||
    selected.documents.some(d => ['submitted', 'under_review', 'changes_requested'].includes(d.reviewStatus)) ||
    selected.enrollments.some(e => ['draft', 'submitted', 'under_review', 'changes_requested'].includes(e.verificationStatus));

  const opsCount =
    selected.jobs.length +
    selected.appointments.length +
    selected.pharmacyOrders.length +
    selected.pharmacyQuotes.length +
    selected.labOrders.length +
    selected.ambulanceTrips.length;
  const financeCount = selected.payments.length + selected.refunds.length + selected.obligations.length + selected.transactions.length;
  const teamReviewCount = selected.team.length + selected.reviews.length;
  const auditCount = selected.supportCases.length + selected.auditLogs.length;

  const payoutSettledMinor = selected.stats.payoutsByStatusMinor.settled ?? 0;
  const payoutOpenMinor = Object.entries(selected.stats.payoutsByStatusMinor)
    .filter(([k]) => k !== 'settled' && k !== 'voided')
    .reduce((sum, [, v]) => sum + v, 0);

  const onlineBranches = selected.branches.filter(b => b.online && !b.suspended).length;
  const approvedEnrollments = selected.enrollments.filter(e => e.verificationStatus === 'approved').length;

  const bQuery = bookingSearch.trim().toLowerCase();
  const filteredBookings = selected.bookings.filter(b => {
    if (bookingStatus !== 'all' && b.status !== bookingStatus) return false;
    if (bookingCategory !== 'all' && b.category !== bookingCategory) return false;
    if (bQuery) {
      const hay = [b.displayRef, b.patientName, b.bookerName, b.bookerPhone, b.branchName, b.category, ...b.items.map(i => i.name)]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!hay.includes(bQuery)) return false;
    }
    return true;
  });

  const tabs: Array<{ key: TabKey; label: string; count?: number }> = [
    { key: 'overview', label: 'Overview' },
    { key: 'catalog', label: 'Services & Catalog', count: selected.offerings.length },
    { key: 'bookings', label: 'Bookings', count: selected.limits.bookingsTotalCount },
    { key: 'ops', label: 'Orders & Ops', count: opsCount },
    { key: 'finance', label: 'Payments & Ledger', count: financeCount },
    { key: 'team', label: 'Team & Reviews', count: teamReviewCount },
    { key: 'audit', label: 'Support & Audit', count: auditCount },
  ];

  const bookingCapNote =
    selected.limits.bookingsTotalCount > selected.bookings.length
      ? `Showing latest ${selected.bookings.length} of ${selected.limits.bookingsTotalCount}`
      : undefined;

  return (
    <div className="space-y-4">
      <button type="button" onClick={onBack} className="text-sm font-medium text-hh-link cursor-pointer">
        ← Back to {backLabel}
      </button>

      {/* Header & Review Controls */}
      <div className="rounded-xl border border-hh-line bg-hh-surface p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-lg font-semibold text-hh-ink">{selected.displayName}</h2>
              <StatusBadge label={selected.status} tone={statusTone(selected.status)} />
              <span className="text-xs tabular-nums text-hh-sub">v{selected.version}</span>
            </div>
            <p className="text-xs text-hh-sub">
              Legal name: {selected.legalName} · ID: <span className="tabular-nums">{selected.id}</span>
            </p>
            <p className="text-xs text-hh-sub tabular-nums">
              Created: {fmtDate(selected.createdAt, true)} · Updated: {fmtDate(selected.updatedAt, true)}
            </p>
          </div>

          {selected.owner && (
            <div className="rounded-lg border border-hh-line bg-hh-bg px-3.5 py-2.5 text-xs space-y-0.5 min-w-[220px]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-hh-sub">Owner account</span>
                <StatusBadge label={selected.owner.status} tone={statusTone(selected.owner.status)} />
              </div>
              <div className="font-semibold text-hh-ink">{selected.owner.displayName || '—'}</div>
              <div className="text-hh-sub tabular-nums">
                {[selected.owner.phone, selected.owner.email, selected.owner.username].filter(Boolean).join(' · ') || '—'}
              </div>
              <div className="text-[11px] tabular-nums text-hh-sub">#{selected.owner.id.slice(-6)}</div>
            </div>
          )}
        </div>

        {selected.suspensionReason && (
          <div className="rounded-lg border border-hh-red/20 bg-hh-red-tint px-3 py-2 text-xs text-hh-bad">
            Notes / Reason: {selected.suspensionReason}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 border-t border-hh-line pt-4">
          <input
            value={notes}
            onChange={e => setNotes(e.target.value)}
            placeholder={selected.status === 'active' ? 'Optional reason to make inactive / request changes' : 'Optional review notes / rejection reason'}
            className="flex-1 min-w-[220px] rounded-lg border border-hh-line bg-hh-bg px-3 py-2 text-xs text-hh-ink"
          />
          {(isInactive || hasPending) && (
            <button
              type="button"
              disabled={busy}
              onClick={() => onActOrg('approved')}
              className="rounded-lg bg-hh-green px-4 py-2 text-xs font-medium text-white cursor-pointer disabled:opacity-50"
            >
              {isInactive ? 'Reactivate partner' : 'Approve partner'}
            </button>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={() => onActOrg('changes_requested')}
            className="rounded-lg border border-hh-line px-4 py-2 text-xs font-medium text-hh-ink cursor-pointer disabled:opacity-50"
          >
            Request changes
          </button>
          {selected.status === 'active' ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => onToggleActive(true)}
              className="rounded-lg bg-hh-red px-4 py-2 text-xs font-medium text-white cursor-pointer disabled:opacity-50"
            >
              Make inactive
            </button>
          ) : selected.status !== 'suspended' && (
            <button
              type="button"
              disabled={busy}
              onClick={() => onActOrg('rejected')}
              className="rounded-lg bg-hh-red px-4 py-2 text-xs font-medium text-white cursor-pointer disabled:opacity-50"
            >
              Reject partner
            </button>
          )}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total bookings"
          value={selected.limits.bookingsTotalCount}
          delta={`${selected.stats.bookingsByStatus.completed ?? 0} completed · ${selected.stats.bookingsByStatus.cancelled ?? 0} cancelled`}
        />
        <StatCard
          label="Gross booking value"
          value={money(selected.stats.grossBookingMinor)}
          delta={bookingCapNote ?? 'Excludes cancelled'}
        />
        <StatCard
          label="Payments collected"
          value={money(selected.stats.totalCollectedMinor)}
          delta={`Online ${money(selected.stats.onlineCapturedMinor)} · COD ${money(selected.stats.cashCollectedMinor)}`}
          tone={selected.stats.failedPaymentsCount > 0 ? 'warn' : 'good'}
        />
        <StatCard
          label="Refunds"
          value={money(selected.stats.refundsTotalMinor)}
          delta={`Settled: ${money(selected.stats.refundsSettledMinor)} · Failed payments: ${selected.stats.failedPaymentsCount}`}
          tone={selected.stats.refundsTotalMinor > 0 ? 'warn' : 'neutral'}
        />
        <StatCard
          label="Partner payouts"
          value={money(payoutSettledMinor)}
          delta={`Open/held: ${money(payoutOpenMinor)} · COD fee due: ${money(selected.stats.codFeeReceivableMinor)}`}
        />
        <StatCard
          label="Jobs & COD collected"
          value={selected.limits.jobsTotalCount}
          delta={`${selected.stats.activeJobsCount} active · ${money(selected.stats.jobCodCollectedMinor)} COD`}
        />
        <StatCard
          label="Rating & reviews"
          value={selected.stats.averageRating !== null ? `${selected.stats.averageRating} ★` : '—'}
          delta={`${selected.stats.reviewCount} ${selected.stats.reviewCount === 1 ? 'review' : 'reviews'} · ${selected.stats.openCasesCount} open cases`}
        />
        <StatCard
          label="Footprint"
          value={`${selected.branches.length} branches`}
          delta={`${onlineBranches} online · ${approvedEnrollments}/${selected.enrollments.length} services · ${selected.team.length} team`}
        />
      </div>

      {/* Tabs */}
      <div role="tablist" aria-label="Partner detail sections" className="flex flex-wrap gap-1.5 rounded-xl border border-hh-line bg-hh-surface p-1.5">
        {tabs.map(t => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              tab === t.key ? 'bg-hh-primary text-white' : 'text-hh-sub hover:bg-hh-bg hover:text-hh-ink'
            }`}
          >
            <span>{t.label}</span>
            {t.count !== undefined && <span className="tabular-nums opacity-80">{t.count}</span>}
          </button>
        ))}
      </div>

      {/* Tab 1: Overview */}
      {tab === 'overview' && (
        <div key="overview" className="hh-admin-tab-enter space-y-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <SectionCard title="Service Enrollments" count={selected.enrollments.length}>
              {selected.enrollments.length === 0 ? (
                <p className="text-xs text-hh-sub">No services enrolled yet.</p>
              ) : selected.enrollments.map(enr => (
                <div key={enr.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-hh-line pt-2.5 text-xs">
                  <div className="space-y-0.5">
                    <div className="font-semibold uppercase text-hh-ink">
                      {enr.category} <span className="font-normal normal-case text-hh-sub">· {enr.branchName}</span>
                    </div>
                    <div className="text-hh-sub tabular-nums">
                      Online: {enr.online ? 'Yes' : 'No'} · Suspended: {enr.suspended ? 'Yes' : 'No'} · Exp: {enr.licenceExpiryDate ?? '—'} · Rule {enr.ruleVersion}
                    </div>
                    {enr.suspensionReason && <div className="text-hh-bad">Reason: {enr.suspensionReason}</div>}
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge label={enr.verificationStatus} tone={statusTone(enr.verificationStatus)} />
                    {enr.verificationStatus !== 'approved' && (
                      <button type="button" disabled={busy} onClick={() => onActEnrollment(enr.id, 'approved')} className="text-hh-good font-medium cursor-pointer">
                        Approve
                      </button>
                    )}
                    {enr.verificationStatus !== 'rejected' && (
                      <button type="button" disabled={busy} onClick={() => onActEnrollment(enr.id, 'rejected')} className="text-hh-bad font-medium cursor-pointer">
                        Reject
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </SectionCard>

            <SectionCard title="Branches" count={selected.branches.length}>
              {selected.branches.length === 0 ? (
                <p className="text-xs text-hh-sub">No branches added yet.</p>
              ) : selected.branches.map(b => (
                <div key={b.id} className="flex flex-wrap items-start justify-between gap-2 border-t border-hh-line pt-2.5 text-xs">
                  <div className="space-y-0.5">
                    <div className="font-semibold text-hh-ink">{b.name}</div>
                    <div className="text-hh-sub">{b.addressLine}, {b.city}, {b.state} {b.postalCode}</div>
                    <div className="text-hh-sub">
                      TZ: {b.timeZone} · Service areas: {b.serviceAreas.length ? b.serviceAreas.join(', ') : '—'} · Added: {fmtDate(b.createdAt)}
                    </div>
                    {b.suspensionReason && <div className="text-hh-bad">Reason: {b.suspensionReason}</div>}
                  </div>
                  <StatusBadge label={b.suspended ? 'suspended' : b.online ? 'online' : 'offline'} tone={b.suspended ? 'bad' : b.online ? 'good' : 'neutral'} />
                </div>
              ))}
            </SectionCard>
          </div>

          <SectionCard title="Submitted Onboarding Forms" count={selected.formSubmissions?.length ?? 0}>
            {(selected.formSubmissions?.length ?? 0) === 0 ? (
              <p className="text-xs text-hh-sub">No dynamic onboarding forms submitted yet.</p>
            ) : (
              <div className="space-y-4">
                {(selected.formSubmissions ?? []).map((sub: AdminFormSubmissionItem) => (
                  <div key={sub.id} className="rounded-xl border border-hh-line bg-hh-bg p-4 space-y-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="font-semibold text-hh-ink uppercase">
                          {sub.category} <span className="font-normal normal-case text-hh-sub">· {sub.branchName} · Form v{sub.schemaVersion}</span>
                        </div>
                        <div className="text-hh-sub tabular-nums">
                          {sub.submittedAt ? `Submitted ${fmtDate(sub.submittedAt, true)}` : `Draft updated ${fmtDate(sub.updatedAt, true)}`}
                          {sub.reviewedAt ? ` · Reviewed ${fmtDate(sub.reviewedAt, true)}` : ''}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge label={sub.status.replace('_', ' ')} tone={statusTone(sub.status)} />
                        {onActFormSubmission && sub.status !== 'approved' && (
                          <button
                            type="button"
                            disabled={busy || subUploading}
                            onClick={() => void onActFormSubmission(sub.id, { decision: 'approved', reason: notes.trim() })}
                            className="rounded-lg bg-hh-green px-3 py-1.5 text-xs font-medium text-white cursor-pointer disabled:opacity-50"
                          >
                            Approve service
                          </button>
                        )}
                        {onActFormSubmission && (
                          <>
                            <button
                              type="button"
                              disabled={busy || subUploading}
                              onClick={() => {
                                setReviewingSubId(sub.id);
                                setSubDecision('changes_requested');
                                setSubReason('');
                                setSubFile(null);
                                setSubError('');
                              }}
                              className="rounded-lg border border-hh-line bg-hh-surface px-3 py-1.5 text-xs font-medium text-hh-ink cursor-pointer"
                            >
                              Request changes
                            </button>
                            <button
                              type="button"
                              disabled={busy || subUploading}
                              onClick={() => {
                                setReviewingSubId(sub.id);
                                setSubDecision('rejected');
                                setSubReason('');
                                setSubFile(null);
                                setSubError('');
                              }}
                              className="rounded-lg bg-hh-red px-3 py-1.5 text-xs font-medium text-white cursor-pointer"
                            >
                              Reject
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {sub.reviewNotes && (
                      <div className="rounded-lg border border-hh-red/20 bg-hh-red-tint px-3 py-2 text-hh-bad flex flex-wrap items-center justify-between gap-2">
                        <span>Review note: {sub.reviewNotes}</span>
                        {sub.reviewAttachmentId && (
                          <a
                            href={getAttachmentDownloadUrl(sub.reviewAttachmentId)}
                            target="_blank"
                            rel="noreferrer"
                            className="underline font-medium"
                          >
                            View attachment
                          </a>
                        )}
                      </div>
                    )}

                    {reviewingSubId === sub.id && onActFormSubmission && (
                      <div className="rounded-lg border border-hh-line bg-hh-surface p-3 space-y-2">
                        <div className="font-semibold text-hh-ink">
                          {subDecision === 'rejected' ? 'Reject service submission' : 'Request changes on service submission'}
                        </div>
                        <textarea
                          value={subReason}
                          onChange={e => setSubReason(e.target.value)}
                          rows={2}
                          placeholder="Reason visible to partner (required)"
                          className="w-full rounded border border-hh-line bg-hh-bg px-3 py-2 text-xs text-hh-ink"
                        />
                        <label className="block text-[11px] text-hh-sub">
                          Optional attachment (PDF / image)
                          <input
                            type="file"
                            accept="application/pdf,image/jpeg,image/png,image/webp"
                            onChange={e => setSubFile(e.target.files?.[0] ?? null)}
                            className="mt-1 block w-full text-xs text-hh-ink"
                          />
                        </label>
                        {subError && <div className="text-hh-bad">{subError}</div>}
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={busy || subUploading}
                            onClick={() => {
                              if (subReason.trim().length < 3) {
                                setSubError('Enter a reason (at least 3 characters).');
                                return;
                              }
                              setSubError('');
                              setSubUploading(true);
                              const run = async () => {
                                let attachmentId: string | null = null;
                                if (subFile) {
                                  const uploaded = await uploadAdminAttachment(subFile);
                                  attachmentId = uploaded.id;
                                }
                                await onActFormSubmission(sub.id, {
                                  decision: subDecision,
                                  reason: subReason.trim(),
                                  attachmentId,
                                });
                                setReviewingSubId(null);
                                setSubFile(null);
                                setSubReason('');
                              };
                              void run()
                                .catch(err => setSubError(err instanceof Error ? err.message : 'Review failed'))
                                .finally(() => setSubUploading(false));
                            }}
                            className="rounded-lg bg-hh-red px-3 py-1.5 text-xs font-medium text-white cursor-pointer disabled:opacity-50"
                          >
                            {subUploading ? 'Submitting…' : subDecision === 'rejected' ? 'Confirm reject' : 'Send changes request'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setReviewingSubId(null)}
                            className="rounded-lg border border-hh-line px-3 py-1.5 text-xs text-hh-sub cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Answers grouped by locked schemaSnapshot phases */}
                    <div className="grid gap-3 md:grid-cols-2">
                      {(sub.schemaSnapshot?.phases ?? []).map(phase => (
                        <div key={phase.id} className="rounded-lg border border-hh-line bg-hh-surface p-3 space-y-1.5">
                          <div className="font-semibold text-hh-ink">{phase.title}</div>
                          {(phase.fields ?? []).map(field => {
                            const raw = sub.values?.[field.key];
                            const docMatch = selected.documents.find(
                              d => d.documentType === field.key || (field.sharedKey && d.documentType === field.sharedKey),
                            );
                            const isFile = field.type === 'file' || field.type === 'document_card';
                            const display = Array.isArray(raw)
                              ? raw.join(', ')
                              : typeof raw === 'boolean'
                                ? raw ? 'Yes' : 'No'
                                : raw && typeof raw === 'object'
                                  ? JSON.stringify(raw)
                                  : raw !== undefined && raw !== null && raw !== ''
                                    ? String(raw)
                                    : '—';
                            return (
                              <div key={field.key} className="flex items-start justify-between gap-2 border-t border-hh-line/60 pt-1">
                                <span className="text-hh-sub">{field.label}</span>
                                {isFile && docMatch ? (
                                  <span className="text-right space-x-2">
                                    {docMatch.documentNumber && <span className="tabular-nums text-hh-ink">{docMatch.documentNumber}</span>}
                                    {docMatch.expiryDate && <span className="tabular-nums text-hh-sub">exp {docMatch.expiryDate}</span>}
                                    {docMatch.attachmentId && (
                                      <a
                                        href={getAttachmentDownloadUrl(docMatch.attachmentId)}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="text-hh-link underline font-medium"
                                      >
                                        File
                                      </a>
                                    )}
                                  </span>
                                ) : (
                                  <span className="font-medium text-hh-ink text-right break-words max-w-[60%]">{isFile ? (docMatch ? 'Submitted' : '—') : display}</span>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>

          <SectionCard title="Submitted Documents & KYC" count={selected.documents.length}>
            {selected.documents.length === 0 ? (
              <p className="text-xs text-hh-sub">No KYC or licence documents uploaded yet.</p>
            ) : selected.documents.map(doc => (
              <div key={doc.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-hh-line pt-2.5 text-xs">
                <div className="space-y-0.5">
                  <div className="font-semibold text-hh-ink">
                    {doc.documentType} <span className="font-normal text-hh-sub">(v{doc.version})</span>
                    {doc.documentNumber && <span className="ml-2 font-normal tabular-nums text-hh-sub">No: {doc.documentNumber}</span>}
                  </div>
                  <div className="text-hh-sub tabular-nums">
                    Subject: {doc.subjectType} · Ext check: {doc.externalCheckStatus} · Exp: {doc.expiryDate ?? '—'} · Submitted: {fmtDate(doc.submittedAt, true)}
                    {doc.reviewedAt ? ` · Reviewed: ${fmtDate(doc.reviewedAt, true)}` : ''}
                  </div>
                  {doc.reviewNotes && <div className="text-hh-sub">Note: {doc.reviewNotes}</div>}
                </div>
                <div className="flex items-center gap-3">
                  {doc.attachmentId && (
                    <a
                      href={getAttachmentDownloadUrl(doc.attachmentId)}
                      target="_blank"
                      rel="noreferrer"
                      className="text-hh-link font-medium underline"
                    >
                      View file
                    </a>
                  )}
                  <StatusBadge label={doc.reviewStatus} tone={statusTone(doc.reviewStatus)} />
                  {doc.reviewStatus !== 'approved' && (
                    <button type="button" disabled={busy} onClick={() => onActDoc(doc.id, 'approved')} className="text-hh-good font-medium cursor-pointer">
                      Approve
                    </button>
                  )}
                  {doc.reviewStatus !== 'rejected' && (
                    <button type="button" disabled={busy} onClick={() => onActDoc(doc.id, 'rejected')} className="text-hh-bad font-medium cursor-pointer">
                      Reject
                    </button>
                  )}
                </div>
              </div>
            ))}
          </SectionCard>

          <SectionCard title="Vehicles & Fleet" count={selected.vehicles.length}>
            {selected.vehicles.length === 0 ? (
              <p className="text-xs text-hh-sub">No vehicles registered.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-hh-line text-hh-sub">
                    <tr>
                      <th className="py-2 pr-3">Registration</th>
                      <th className="py-2 pr-3">Type</th>
                      <th className="py-2 pr-3">Branch</th>
                      <th className="py-2 pr-3">Assigned driver</th>
                      <th className="py-2 pr-3">Fitness / Insurance exp</th>
                      <th className="py-2 pr-3">Capabilities</th>
                      <th className="py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selected.vehicles.map(v => (
                      <tr key={v.id} className="border-b border-hh-line last:border-0">
                        <td className="py-2 pr-3 font-medium tabular-nums text-hh-ink">{v.registrationNumber}</td>
                        <td className="py-2 pr-3 uppercase text-hh-sub">{v.vehicleType}</td>
                        <td className="py-2 pr-3 text-hh-sub">{v.branchName}</td>
                        <td className="py-2 pr-3 text-hh-ink">{v.assignedDriverName ?? '—'}</td>
                        <td className="py-2 pr-3 tabular-nums text-hh-sub">{v.fitnessExpiryDate ?? '—'} / {v.insuranceExpiryDate ?? '—'}</td>
                        <td className="py-2 pr-3 text-hh-sub">{v.capabilities.length ? v.capabilities.join(', ') : '—'}</td>
                        <td className="py-2 flex items-center gap-1.5">
                          <StatusBadge label={v.verificationStatus} tone={statusTone(v.verificationStatus)} />
                          {v.suspended && <StatusBadge label="suspended" tone="bad" />}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </SectionCard>
        </div>
      )}

      {/* Tab 2: Services & Catalog */}
      {tab === 'catalog' && (
        <div key="catalog" className="hh-admin-tab-enter">
        <SectionCard title="Published Offerings & Pharmacy Stock" count={selected.offerings.length}>
          {selected.offerings.length === 0 ? (
            <p className="text-xs text-hh-sub">No catalog offerings published yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-hh-line text-hh-sub">
                  <tr>
                    <th className="py-2 pr-3">Offering</th>
                    <th className="py-2 pr-3">Category</th>
                    <th className="py-2 pr-3">Branch</th>
                    <th className="py-2 pr-3 text-right">Price</th>
                    <th className="py-2 pr-3">Service areas</th>
                    <th className="py-2 pr-3">Stock (batch / exp / qty)</th>
                    <th className="py-2">Availability</th>
                  </tr>
                </thead>
                <tbody>
                  {selected.offerings.map(o => (
                    <tr key={o.id} className="border-b border-hh-line last:border-0">
                      <td className="py-2 pr-3">
                        <div className="font-medium text-hh-ink">{o.title}</div>
                        {o.catalogCode && <div className="tabular-nums text-hh-sub">{o.catalogCode}</div>}
                      </td>
                      <td className="py-2 pr-3 capitalize text-hh-sub">{o.category}</td>
                      <td className="py-2 pr-3 text-hh-sub">{o.branchName}</td>
                      <td className="py-2 pr-3 text-right tabular-nums text-hh-ink">{money(o.priceMinor)}</td>
                      <td className="py-2 pr-3 text-hh-sub">{o.serviceAreas.length ? o.serviceAreas.join(', ') : '—'}</td>
                      <td className="py-2 pr-3 tabular-nums text-hh-sub">
                        {o.stock
                          ? `${o.stock.batchCode} · exp ${o.stock.expiryDate} · ${o.stock.quantityOnHand} on hand (${o.stock.quantityReserved} reserved)`
                          : '—'}
                      </td>
                      <td className="py-2">
                        <StatusBadge label={o.available ? 'available' : 'unavailable'} tone={o.available ? 'good' : 'neutral'} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </SectionCard>
        </div>
      )}

      {/* Tab 3: Bookings */}
      {tab === 'bookings' && (
        <div key="bookings" className="hh-admin-tab-enter space-y-3">
          <FilterBar search={bookingSearch} onSearch={setBookingSearch} placeholder="Search ref, patient, booker, phone, item">
            <select
              value={bookingStatus}
              onChange={e => setBookingStatus(e.target.value)}
              aria-label="Filter booking status"
              className="h-9 rounded-lg border border-hh-line bg-hh-surface px-2.5 text-sm text-hh-ink"
            >
              <option value="all">All statuses</option>
              <option value="confirmed">Confirmed</option>
              <option value="in_progress">In progress</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </select>
            <select
              value={bookingCategory}
              onChange={e => setBookingCategory(e.target.value)}
              aria-label="Filter booking category"
              className="h-9 rounded-lg border border-hh-line bg-hh-surface px-2.5 text-sm text-hh-ink"
            >
              <option value="all">All categories</option>
              <option value="doctor">Doctor</option>
              <option value="pharmacy">Pharmacy</option>
              <option value="laboratory">Laboratory</option>
              <option value="ambulance">Ambulance</option>
            </select>
            <span className="ml-auto text-xs tabular-nums text-hh-sub">
              {filteredBookings.length} of {selected.bookings.length}
            </span>
          </FilterBar>

          <SectionCard title="All Bookings" count={selected.limits.bookingsTotalCount} subtitle={bookingCapNote}>
            {filteredBookings.length === 0 ? (
              <p className="text-xs text-hh-sub">No bookings match the current filter.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-hh-line text-hh-sub">
                    <tr>
                      <th className="py-2 pr-3 whitespace-nowrap">Ref / Date</th>
                      <th className="py-2 pr-3 whitespace-nowrap">Patient / Booker</th>
                      <th className="py-2 pr-3 whitespace-nowrap">Category / Branch</th>
                      <th className="py-2 pr-3">Items</th>
                      <th className="py-2 pr-3 text-right whitespace-nowrap">Amount breakdown</th>
                      <th className="py-2 pr-3 whitespace-nowrap">Status</th>
                      <th className="py-2 whitespace-nowrap">Payment</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredBookings.map(b => (
                      <tr key={b.id} className="border-b border-hh-line last:border-0 align-top">
                        <td className="py-2.5 pr-3 whitespace-nowrap">
                          <div className="font-medium tabular-nums text-hh-ink">{b.displayRef}</div>
                          <div className="tabular-nums text-hh-sub">{fmtDate(b.createdAt, true)}</div>
                          {b.scheduledStartAt && <div className="tabular-nums text-hh-sub">Slot: {fmtDate(b.scheduledStartAt, true)}</div>}
                        </td>
                        <td className="py-2.5 pr-3">
                          <div className="font-medium text-hh-ink">{b.patientName}</div>
                          <div className="text-hh-sub tabular-nums">{b.bookerName}{b.bookerPhone ? ` · ${b.bookerPhone}` : ''}</div>
                        </td>
                        <td className="py-2.5 pr-3">
                          <div className="capitalize font-medium text-hh-ink">{b.category}</div>
                          <div className="text-hh-sub">{b.branchName}</div>
                        </td>
                        <td className="py-2.5 pr-3 text-hh-sub max-w-[220px]">
                          {b.items.map(i => `${i.name} ×${i.qty}`).join(', ')}
                          {b.cancellationReason && <div className="mt-0.5 text-hh-bad">Cancel: {b.cancellationReason}</div>}
                        </td>
                        <td className="py-2.5 pr-3 text-right tabular-nums whitespace-nowrap">
                          <div className="font-medium text-hh-ink">{money(b.amounts.totalMinor)}</div>
                          <div className="text-[11px] text-hh-sub">
                            Sub {money(b.amounts.subtotalMinor)} · Fee {money(b.amounts.platformFeeMinor)} · Del {money(b.amounts.deliveryFeeMinor)} · Tax {money(b.amounts.taxMinor)}
                          </div>
                          {b.refundAmountMinor > 0 && <div className="text-[11px] text-hh-amber">Refund: {money(b.refundAmountMinor)}</div>}
                        </td>
                        <td className="py-2.5 pr-3"><StatusBadge label={b.status} tone={statusTone(b.status)} /></td>
                        <td className="py-2.5"><StatusBadge label={b.paymentStatus} tone={statusTone(b.paymentStatus)} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </SectionCard>
        </div>
      )}

      {/* Tab 4: Orders & Ops */}
      {tab === 'ops' && (
        <div key="ops" className="hh-admin-tab-enter space-y-4">
          <SectionCard
            title="Dispatch Jobs"
            count={selected.limits.jobsTotalCount}
            subtitle={selected.limits.jobsTotalCount > selected.jobs.length ? `Showing latest ${selected.jobs.length} of ${selected.limits.jobsTotalCount}` : undefined}
          >
            {selected.jobs.length === 0 ? <p className="text-xs text-hh-sub">No dispatch jobs yet.</p> : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-hh-line text-hh-sub">
                    <tr>
                      <th className="py-2 pr-3">Booking</th>
                      <th className="py-2 pr-3">Type</th>
                      <th className="py-2 pr-3">Stage</th>
                      <th className="py-2 pr-3">Worker / Vehicle</th>
                      <th className="py-2 pr-3 text-right">COD (collected / due)</th>
                      <th className="py-2 pr-3 text-right">Evidence</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2">Created</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selected.jobs.map(j => (
                      <tr key={j.id} className="border-b border-hh-line last:border-0">
                        <td className="py-2 pr-3 tabular-nums font-medium text-hh-ink">{j.bookingRef}</td>
                        <td className="py-2 pr-3 text-hh-sub">{j.jobType}</td>
                        <td className="py-2 pr-3 text-hh-sub">{j.currentStageId}</td>
                        <td className="py-2 pr-3 text-hh-ink">{j.workerName ?? '—'}{j.vehicleReg ? ` · ${j.vehicleReg}` : ''}</td>
                        <td className="py-2 pr-3 text-right tabular-nums text-hh-sub">{money(j.codCollectedMinor)} / {money(j.codAmountMinor)}</td>
                        <td className="py-2 pr-3 text-right tabular-nums text-hh-sub">{j.evidenceCount}</td>
                        <td className="py-2 pr-3"><StatusBadge label={j.status} tone={statusTone(j.status)} /></td>
                        <td className="py-2 tabular-nums text-hh-sub whitespace-nowrap">{fmtDate(j.createdAt, true)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </SectionCard>

          <div className="grid gap-4 lg:grid-cols-2">
            <SectionCard title="Doctor Appointments" count={selected.appointments.length}>
              {selected.appointments.length === 0 ? <p className="text-xs text-hh-sub">No appointments.</p> : selected.appointments.map(a => (
                <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-hh-line pt-2 text-xs">
                  <div>
                    <div className="font-medium text-hh-ink">{a.bookingRef} · {a.patientName}</div>
                    <div className="text-hh-sub">{a.practitionerName} · {a.mode} · {fmtDate(a.createdAt, true)}</div>
                  </div>
                  <StatusBadge label={a.status} tone={statusTone(a.status)} />
                </div>
              ))}
            </SectionCard>

            <SectionCard title="Ambulance Trips" count={selected.ambulanceTrips.length}>
              {selected.ambulanceTrips.length === 0 ? <p className="text-xs text-hh-sub">No ambulance trips.</p> : selected.ambulanceTrips.map(t => (
                <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-hh-line pt-2 text-xs">
                  <div>
                    <div className="font-medium text-hh-ink">{t.bookingRef} · {t.requestKind}</div>
                    <div className="text-hh-sub tabular-nums">
                      {t.driverName ?? '—'}{t.vehicleReg ? ` · ${t.vehicleReg}` : ''} · Est {money(t.fareEstimateMinor)}
                      {t.finalFareMinor !== null ? ` · Final ${money(t.finalFareMinor)}` : ''} ({t.fareStatus})
                    </div>
                  </div>
                  <StatusBadge label={t.status} tone={statusTone(t.status)} />
                </div>
              ))}
            </SectionCard>

            <SectionCard title="Pharmacy Orders" count={selected.pharmacyOrders.length}>
              {selected.pharmacyOrders.length === 0 ? <p className="text-xs text-hh-sub">No pharmacy orders.</p> : selected.pharmacyOrders.map(p => (
                <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-hh-line pt-2 text-xs">
                  <div>
                    <div className="font-medium text-hh-ink">{p.bookingRef} · {p.patientName}</div>
                    <div className="text-hh-sub">Rx: {p.rxStatus} · {p.itemCount} items · {fmtDate(p.createdAt, true)}</div>
                  </div>
                  <StatusBadge label={p.fulfillmentStatus} tone={statusTone(p.fulfillmentStatus)} />
                </div>
              ))}
            </SectionCard>

            <SectionCard title="Pharmacy Quote Requests" count={selected.pharmacyQuotes.length}>
              {selected.pharmacyQuotes.length === 0 ? <p className="text-xs text-hh-sub">No quote requests.</p> : selected.pharmacyQuotes.map(q => (
                <div key={q.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-hh-line pt-2 text-xs">
                  <div>
                    <div className="font-medium text-hh-ink">{q.patientName} · {money(q.totalMinor)}</div>
                    <div className="text-hh-sub tabular-nums">Group {q.requestGroupId.slice(-6)} · {q.itemCount} items · Valid till {fmtDate(q.validUntil, true)}</div>
                  </div>
                  <StatusBadge label={q.status} tone={statusTone(q.status)} />
                </div>
              ))}
            </SectionCard>

            <SectionCard title="Lab Orders" count={selected.labOrders.length}>
              {selected.labOrders.length === 0 ? <p className="text-xs text-hh-sub">No lab orders.</p> : selected.labOrders.map(l => (
                <div key={l.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-hh-line pt-2 text-xs">
                  <div>
                    <div className="font-medium text-hh-ink">{l.bookingRef} · {l.patientName}</div>
                    <div className="text-hh-sub tabular-nums">
                      Mode: {l.collectionMode} · COD: {money(l.codAmountMinor)}
                      {l.reportPublishedAt ? ` · Report: ${fmtDate(l.reportPublishedAt)}` : ''}
                    </div>
                  </div>
                  <StatusBadge label={l.status} tone={statusTone(l.status)} />
                </div>
              ))}
            </SectionCard>
          </div>
        </div>
      )}

      {/* Tab 5: Payments & Ledger */}
      {tab === 'finance' && (
        <div key="finance" className="hh-admin-tab-enter space-y-4">
          <SectionCard title="Payment Attempts" count={selected.payments.length}>
            {selected.payments.length === 0 ? <p className="text-xs text-hh-sub">No payment attempts recorded.</p> : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-hh-line text-hh-sub">
                    <tr>
                      <th className="py-2 pr-3">Booking</th>
                      <th className="py-2 pr-3">Payer</th>
                      <th className="py-2 pr-3">Method / Provider</th>
                      <th className="py-2 pr-3">Gateway / External Ref</th>
                      <th className="py-2 pr-3 text-right">Amount</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2">Captured / Created</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selected.payments.map(p => (
                      <tr key={p.id} className="border-b border-hh-line last:border-0">
                        <td className="py-2 pr-3 tabular-nums font-medium text-hh-ink">{p.bookingRef}</td>
                        <td className="py-2 pr-3 text-hh-ink">{p.payerName}</td>
                        <td className="py-2 pr-3 text-hh-sub">{p.method} · {p.provider}</td>
                        <td className="py-2 pr-3 tabular-nums text-hh-sub">{p.externalRef || p.gatewayOrderId || '—'}</td>
                        <td className="py-2 pr-3 text-right tabular-nums font-medium text-hh-ink">{money(p.amountMinor)}</td>
                        <td className="py-2 pr-3"><StatusBadge label={p.status} tone={statusTone(p.status)} /></td>
                        <td className="py-2 tabular-nums text-hh-sub whitespace-nowrap">{fmtDate(p.capturedAt ?? p.createdAt, true)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </SectionCard>

          <div className="grid gap-4 lg:grid-cols-2">
            <SectionCard title="Refunds" count={selected.refunds.length}>
              {selected.refunds.length === 0 ? <p className="text-xs text-hh-sub">No refunds issued.</p> : selected.refunds.map(r => (
                <div key={r.id} className="flex flex-wrap items-start justify-between gap-2 border-t border-hh-line pt-2 text-xs">
                  <div>
                    <div className="font-medium tabular-nums text-hh-ink">{r.bookingRef} · {money(r.amountMinor)}</div>
                    <div className="text-hh-sub">{r.reason} · {fmtDate(r.createdAt, true)}</div>
                  </div>
                  <StatusBadge label={r.status} tone={statusTone(r.status)} />
                </div>
              ))}
            </SectionCard>

            <SectionCard title="Financial Obligations (Payouts & Fees)" count={selected.obligations.length}>
              {selected.obligations.length === 0 ? <p className="text-xs text-hh-sub">No payout or fee obligations yet.</p> : selected.obligations.map(o => (
                <div key={o.id} className="flex flex-wrap items-start justify-between gap-2 border-t border-hh-line pt-2 text-xs">
                  <div>
                    <div className="font-medium tabular-nums text-hh-ink">{o.bookingRef} · {o.kind.replace(/_/g, ' ')} · {money(o.amountMinor)}</div>
                    <div className="text-hh-sub">
                      Updated: {fmtDate(o.updatedAt, true)}
                      {o.holdReason ? ` · Hold: ${o.holdReason}` : ''}
                      {o.disputeId ? ` · Dispute: ${o.disputeId}` : ''}
                    </div>
                  </div>
                  <StatusBadge label={o.status} tone={statusTone(o.status)} />
                </div>
              ))}
            </SectionCard>
          </div>

          <SectionCard title="Ledger Transactions (Journal Entries)" count={selected.transactions.length}>
            {selected.transactions.length === 0 ? <p className="text-xs text-hh-sub">No journal entries posted yet.</p> : (
              <div className="space-y-2.5">
                {selected.transactions.map(je => (
                  <div key={je.id} className="rounded-lg border border-hh-line bg-hh-bg p-3 text-xs space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-medium text-hh-ink">
                        {je.description || je.entryKey}
                        {je.reversalOfEntryId && <span className="ml-2 text-hh-amber">(reversal)</span>}
                      </div>
                      <span className="tabular-nums text-hh-sub">{fmtDate(je.postedAt, true)}</span>
                    </div>
                    <div className="text-hh-sub tabular-nums">
                      Key: {je.entryKey} · Ref: {je.referenceType}/{je.referenceId.slice(-6)}
                    </div>
                    <div className="flex flex-wrap gap-2 pt-1">
                      {je.lines.map((l, i) => (
                        <span
                          key={`${je.id}-${i}`}
                          className={`rounded border px-2 py-0.5 tabular-nums ${
                            l.direction === 'credit'
                              ? 'border-hh-green/20 bg-hh-green-tint text-hh-good'
                              : 'border-hh-line bg-hh-surface text-hh-ink'
                          }`}
                        >
                          {l.direction.toUpperCase()} {l.accountCode}: {money(l.amountMinor)}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>
        </div>
      )}

      {/* Tab 6: Team & Reviews */}
      {tab === 'team' && (
        <div key="team" className="hh-admin-tab-enter space-y-4">
          <SectionCard title="Team Members & Riders" count={selected.team.length}>
            {selected.team.length === 0 ? <p className="text-xs text-hh-sub">No staff or rider memberships.</p> : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-hh-line text-hh-sub">
                    <tr>
                      <th className="py-2 pr-3">Name</th>
                      <th className="py-2 pr-3">Contact</th>
                      <th className="py-2 pr-3">Role</th>
                      <th className="py-2 pr-3">Branches</th>
                      <th className="py-2 pr-3">Membership</th>
                      <th className="py-2 pr-3">Account</th>
                      <th className="py-2">Added</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selected.team.map(m => (
                      <tr key={m.id} className="border-b border-hh-line last:border-0">
                        <td className="py-2 pr-3 font-medium text-hh-ink">{m.displayName}</td>
                        <td className="py-2 pr-3 tabular-nums text-hh-sub">{[m.phone, m.email, m.username].filter(Boolean).join(' · ') || '—'}</td>
                        <td className="py-2 pr-3 capitalize text-hh-ink">{m.role.replace(/_/g, ' ')}</td>
                        <td className="py-2 pr-3 text-hh-sub">{m.branchNames.length ? m.branchNames.join(', ') : 'All branches'}</td>
                        <td className="py-2 pr-3"><StatusBadge label={m.status} tone={statusTone(m.status)} /></td>
                        <td className="py-2 pr-3"><StatusBadge label={m.accountStatus} tone={statusTone(m.accountStatus)} /></td>
                        <td className="py-2 tabular-nums text-hh-sub whitespace-nowrap">{fmtDate(m.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </SectionCard>

          <SectionCard title="Customer Reviews" count={selected.reviews.length}>
            {selected.reviews.length === 0 ? <p className="text-xs text-hh-sub">No reviews yet.</p> : selected.reviews.map(r => (
              <div key={r.id} className="border-t border-hh-line pt-2.5 text-xs space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-medium text-hh-ink">
                    {r.rating} ★ · {r.patientName} → {r.practitionerName}
                    <span className="ml-2 font-normal tabular-nums text-hh-sub">{r.bookingRef}</span>
                  </div>
                  <span className="tabular-nums text-hh-sub">{fmtDate(r.createdAt, true)}</span>
                </div>
                {r.comment && <p className="text-hh-ink">{r.comment}</p>}
                {r.reply && <p className="rounded bg-hh-bg px-2.5 py-1.5 text-hh-sub">Reply: {r.reply}</p>}
              </div>
            ))}
          </SectionCard>
        </div>
      )}

      {/* Tab 7: Support & Audit */}
      {tab === 'audit' && (
        <div className="space-y-4">
          <SectionCard title="Support Cases & Disputes" count={selected.supportCases.length}>
            {selected.supportCases.length === 0 ? <p className="text-xs text-hh-sub">No support cases or disputes linked to this partner.</p> : selected.supportCases.map(c => (
              <div key={c.id} className="flex flex-wrap items-start justify-between gap-2 border-t border-hh-line pt-2.5 text-xs">
                <div className="space-y-0.5">
                  <div className="font-medium text-hh-ink">
                    <span className="uppercase text-hh-sub mr-1.5">[{c.kind}]</span>
                    {c.subject}
                  </div>
                  <div className="text-hh-sub tabular-nums">
                    By: {c.createdByName}{c.bookingRef ? ` · Booking: ${c.bookingRef}` : ''} · {c.messageCount} messages · {fmtDate(c.createdAt, true)}
                  </div>
                  {c.resolutionNote && <div className="text-hh-sub">Resolution: {c.resolutionNote}</div>}
                </div>
                <StatusBadge label={c.status} tone={statusTone(c.status)} />
              </div>
            ))}
          </SectionCard>

          <SectionCard title="Audit Trail" count={selected.auditLogs.length}>
            {selected.auditLogs.length === 0 ? <p className="text-xs text-hh-sub">No audit log events recorded.</p> : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-hh-line text-hh-sub">
                    <tr>
                      <th className="py-2 pr-3 whitespace-nowrap">Time</th>
                      <th className="py-2 pr-3">Action</th>
                      <th className="py-2 pr-3">Actor</th>
                      <th className="py-2 pr-3">Target</th>
                      <th className="py-2 pr-3">Reason</th>
                      <th className="py-2">Request ID</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selected.auditLogs.map(a => (
                      <tr key={a.id} className="border-b border-hh-line last:border-0">
                        <td className="py-2 pr-3 tabular-nums text-hh-sub whitespace-nowrap">{fmtDate(a.occurredAt, true)}</td>
                        <td className="py-2 pr-3 font-medium text-hh-ink">{a.action}</td>
                        <td className="py-2 pr-3 text-hh-sub">{a.actorContext} · #{a.actorId.slice(-6)}</td>
                        <td className="py-2 pr-3 tabular-nums text-hh-sub">{a.targetType}/#{a.targetId.slice(-6)}</td>
                        <td className="py-2 pr-3 text-hh-sub">{a.reason || '—'}</td>
                        <td className="py-2 tabular-nums text-hh-sub">{a.requestId.slice(0, 12)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </SectionCard>
        </div>
      )}
    </div>
  );
}
