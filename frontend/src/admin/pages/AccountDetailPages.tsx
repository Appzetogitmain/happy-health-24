import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ApiError,
  fetchAdminRiderDetail,
  fetchAdminUserDetail,
  getAttachmentDownloadUrl,
  reviewAdminDocument,
  type AdminRiderDetail,
  type AdminUserDetail,
} from '../../lib/api';
import { StatCard, StatusBadge, formatInr } from '../components/ui';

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

function tone(status: string): 'good' | 'warn' | 'bad' | 'info' | 'neutral' {
  if (['active', 'approved', 'completed', 'captured', 'cash_collected', 'settled', 'resolved', 'passed'].includes(status)) return 'good';
  if (['suspended', 'deactivated', 'rejected', 'cancelled', 'failed', 'expired', 'open'].includes(status)) return 'bad';
  if (['draft', 'pending', 'submitted', 'under_review', 'changes_requested', 'pending_review', 'held', 'in_review', 'requested', 'reserved', 'acknowledged'].includes(status)) return 'warn';
  if (['confirmed', 'in_progress', 'in_transit', 'accepted', 'scheduled', 'dispatched'].includes(status)) return 'info';
  return 'neutral';
}

function Section({ title, count, children }: { title: string; count?: number; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-hh-line bg-hh-surface p-5 space-y-3">
      <h3 className="text-sm font-semibold text-hh-ink">
        {title}
        {count !== undefined && <span className="ml-1.5 text-xs font-normal tabular-nums text-hh-sub">({count})</span>}
      </h3>
      {children}
    </div>
  );
}

export function LiveUserDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<AdminUserDetail | null>(null);
  const [tab, setTab] = useState<'overview' | 'bookings' | 'finance' | 'sos' | 'audit'>('overview');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!id) return;
    const ctrl = new AbortController();
    setError('');
    fetchAdminUserDetail(id, ctrl.signal)
      .then(setData)
      .catch(e => {
        if (!ctrl.signal.aborted) setError(e instanceof ApiError ? e.message : 'Failed to load user.');
      });
    return () => ctrl.abort();
  }, [id]);

  if (error) {
    return (
      <div className="space-y-4">
        <Link to="/admin/users" className="text-sm font-medium text-hh-link">← Back to users</Link>
        <div className="rounded-lg border border-hh-red/20 bg-hh-red-tint px-4 py-3 text-sm text-hh-bad">{error}</div>
      </div>
    );
  }
  if (!data) return <div className="p-6 text-sm text-hh-sub">Loading customer details...</div>;

  const tabs = [
    { key: 'overview', label: 'Profile & Family', count: data.familyMembers.length + data.addresses.length },
    { key: 'bookings', label: 'Bookings', count: data.stats.totalBookings },
    { key: 'finance', label: 'Payments & Refunds', count: data.payments.length + data.refunds.length },
    { key: 'sos', label: 'SOS, Reviews & Support', count: data.sosIncidents.length + data.reviews.length + data.supportCases.length + data.privacyRequests.length },
    { key: 'audit', label: 'Audit Trail', count: data.auditLogs.length },
  ] as const;

  return (
    <div className="space-y-5">
      <Link to="/admin/users" className="inline-block text-sm font-medium text-hh-link">← Back to users</Link>

      <div className="rounded-xl border border-hh-line bg-hh-surface p-5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-lg font-semibold text-hh-ink">{data.displayName || '—'}</h1>
              <StatusBadge label={data.status} tone={tone(data.status)} />
            </div>
            <p className="mt-1 text-xs tabular-nums text-hh-sub">
              ID: {data.id} · {[data.phone, data.email, data.username].filter(Boolean).join(' · ') || 'No contact'}
            </p>
            <p className="text-xs tabular-nums text-hh-sub">
              Joined: {fmtDate(data.createdAt, true)} · Updated: {fmtDate(data.updatedAt, true)}
            </p>
          </div>
        </div>
        {data.deactivationReason && (
          <div className="rounded-lg border border-hh-red/20 bg-hh-red-tint px-3 py-2 text-xs text-hh-bad">
            Reason: {data.deactivationReason}
          </div>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total bookings" value={data.stats.totalBookings} delta={`${data.stats.activeBookings} active · ${data.stats.completedBookings} done · ${data.stats.cancelledBookings} cancelled`} />
        <StatCard label="Gross spend" value={money(data.stats.grossSpentMinor)} delta="Excludes cancelled" />
        <StatCard label="Refunds" value={money(data.stats.refundsTotalMinor)} tone={data.stats.refundsTotalMinor > 0 ? 'warn' : 'neutral'} />
        <StatCard label="Open SOS / Cases" value={`${data.stats.openSosCount} / ${data.stats.openCasesCount}`} delta={`${data.stats.pendingPrivacyCount} pending privacy requests`} tone={data.stats.openSosCount > 0 ? 'bad' : 'neutral'} />
      </div>

      <div role="tablist" className="flex flex-wrap gap-1.5 rounded-xl border border-hh-line bg-hh-surface p-1.5">
        {tabs.map(t => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap ${
              tab === t.key ? 'bg-hh-primary text-white' : 'text-hh-sub hover:bg-hh-bg hover:text-hh-ink'
            }`}
          >
            {t.label} <span className="tabular-nums opacity-80">{t.count}</span>
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Section title="Patient Profile">
            {data.profile ? (
              <dl className="grid grid-cols-2 gap-3 text-xs">
                <div><dt className="text-hh-sub">Full name</dt><dd className="font-medium text-hh-ink">{data.profile.fullName}</dd></div>
                <div><dt className="text-hh-sub">Blood group</dt><dd className="font-medium text-hh-ink">{data.profile.bloodGroup || '—'}</dd></div>
                <div><dt className="text-hh-sub">Gender</dt><dd className="capitalize font-medium text-hh-ink">{data.profile.gender?.replace(/_/g, ' ') || '—'}</dd></div>
                <div><dt className="text-hh-sub">Date of birth</dt><dd className="tabular-nums font-medium text-hh-ink">{data.profile.dob || '—'}</dd></div>
                <div className="col-span-2">
                  <dt className="text-hh-sub">Emergency contact</dt>
                  <dd className="font-medium text-hh-ink">
                    {data.profile.emergencyContact.name || data.profile.emergencyContact.phone
                      ? `${data.profile.emergencyContact.name} (${data.profile.emergencyContact.relation || 'Contact'}) · ${data.profile.emergencyContact.phone}`
                      : 'Not set'}
                  </dd>
                </div>
              </dl>
            ) : <p className="text-xs text-hh-sub">No self patient profile created yet.</p>}
          </Section>

          <Section title="Saved Addresses" count={data.addresses.length}>
            {data.addresses.length === 0 ? <p className="text-xs text-hh-sub">No saved addresses.</p> : data.addresses.map(a => (
              <div key={a.id} className="border-t border-hh-line pt-2 text-xs">
                <div className="flex items-center gap-2 font-medium text-hh-ink">
                  {a.label} {a.isDefault && <StatusBadge label="default" tone="info" />}
                </div>
                <div className="text-hh-sub">{[a.line1, a.line2, a.city, a.state, a.postalCode].filter(Boolean).join(', ')}</div>
              </div>
            ))}
          </Section>

          <Section title="Family Members" count={data.familyMembers.length}>
            {data.familyMembers.length === 0 ? <p className="text-xs text-hh-sub">No family profiles added.</p> : data.familyMembers.map(m => (
              <div key={m.id} className="flex items-center justify-between border-t border-hh-line pt-2 text-xs">
                <div>
                  <div className="font-medium text-hh-ink">{m.fullName}</div>
                  <div className="capitalize text-hh-sub">{m.kind} · {m.gender?.replace(/_/g, ' ') || '—'} · {m.bloodGroup || '—'} {m.dob ? `· ${m.dob}` : ''}</div>
                </div>
                {m.isMinor && <StatusBadge label="minor" tone="warn" />}
              </div>
            ))}
          </Section>

          <Section title="Family Access Links" count={data.familyLinks.length}>
            {data.familyLinks.length === 0 ? <p className="text-xs text-hh-sub">No delegated family links.</p> : data.familyLinks.map(l => (
              <div key={l.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-hh-line pt-2 text-xs">
                <div>
                  <div className="font-medium text-hh-ink">{l.ownerName} ↔ {l.delegateName} ({l.relationship})</div>
                  <div className="text-hh-sub">Scopes: {l.scopes.length ? l.scopes.join(', ') : 'none'}</div>
                </div>
                <StatusBadge label={l.status} tone={tone(l.status)} />
              </div>
            ))}
          </Section>
        </div>
      )}

      {tab === 'bookings' && (
        <Section title="Bookings" count={data.stats.totalBookings}>
          {data.bookings.length === 0 ? <p className="text-xs text-hh-sub">No bookings yet.</p> : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-hh-line text-hh-sub">
                  <tr>
                    <th className="py-2 pr-3">Ref / Date</th>
                    <th className="py-2 pr-3">Partner / Branch</th>
                    <th className="py-2 pr-3">Category / Items</th>
                    <th className="py-2 pr-3 text-right">Total</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2">Payment</th>
                  </tr>
                </thead>
                <tbody>
                  {data.bookings.map(b => (
                    <tr key={b.id} className="border-b border-hh-line last:border-0 align-top">
                      <td className="py-2 pr-3 whitespace-nowrap">
                        <div className="font-medium tabular-nums text-hh-ink">{b.displayRef}</div>
                        <div className="tabular-nums text-hh-sub">{fmtDate(b.createdAt, true)}</div>
                      </td>
                      <td className="py-2 pr-3">
                        <div className="font-medium text-hh-ink">{b.orgName}</div>
                        <div className="text-hh-sub">{b.branchName} · Patient: {b.patientName}</div>
                      </td>
                      <td className="py-2 pr-3">
                        <div className="capitalize font-medium text-hh-ink">{b.category}</div>
                        <div className="text-hh-sub">{b.items.map(i => `${i.name} ×${i.qty}`).join(', ')}</div>
                        {b.cancellationReason && <div className="text-hh-bad">Cancel: {b.cancellationReason}</div>}
                      </td>
                      <td className="py-2 pr-3 text-right tabular-nums whitespace-nowrap">
                        <div className="font-medium text-hh-ink">{money(b.amounts.totalMinor)}</div>
                        {b.refundAmountMinor > 0 && <div className="text-hh-amber">Refund {money(b.refundAmountMinor)}</div>}
                      </td>
                      <td className="py-2 pr-3"><StatusBadge label={b.status} tone={tone(b.status)} /></td>
                      <td className="py-2"><StatusBadge label={b.paymentStatus} tone={tone(b.paymentStatus)} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Section>
      )}

      {tab === 'finance' && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Section title="Payment Attempts" count={data.payments.length}>
            {data.payments.length === 0 ? <p className="text-xs text-hh-sub">No payments recorded.</p> : data.payments.map(p => (
              <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-hh-line pt-2 text-xs">
                <div>
                  <div className="font-medium tabular-nums text-hh-ink">{p.bookingRef} · {money(p.amountMinor)}</div>
                  <div className="text-hh-sub">{p.method} · {p.provider} {p.externalRef ? `· ${p.externalRef}` : ''} · {fmtDate(p.capturedAt ?? p.createdAt, true)}</div>
                </div>
                <StatusBadge label={p.status} tone={tone(p.status)} />
              </div>
            ))}
          </Section>
          <Section title="Refunds" count={data.refunds.length}>
            {data.refunds.length === 0 ? <p className="text-xs text-hh-sub">No refunds.</p> : data.refunds.map(r => (
              <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-hh-line pt-2 text-xs">
                <div>
                  <div className="font-medium tabular-nums text-hh-ink">{r.bookingRef} · {money(r.amountMinor)}</div>
                  <div className="text-hh-sub">{r.reason} · {fmtDate(r.createdAt, true)}</div>
                </div>
                <StatusBadge label={r.status} tone={tone(r.status)} />
              </div>
            ))}
          </Section>
        </div>
      )}

      {tab === 'sos' && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Section title="SOS Incidents" count={data.sosIncidents.length}>
            {data.sosIncidents.length === 0 ? <p className="text-xs text-hh-sub">No SOS incidents.</p> : data.sosIncidents.map(s => (
              <div key={s.id} className="flex items-center justify-between border-t border-hh-line pt-2 text-xs">
                <div className="tabular-nums text-hh-sub">
                  <div className="font-medium text-hh-ink">#{s.id.slice(-6)} · {s.recipientCount} recipients</div>
                  <div>{fmtDate(s.createdAt, true)}{s.closedAt ? ` · Closed ${fmtDate(s.closedAt, true)}` : ''}</div>
                </div>
                <StatusBadge label={s.status} tone={tone(s.status)} liveDot={s.status === 'open'} />
              </div>
            ))}
          </Section>
          <Section title="Reviews Given" count={data.reviews.length}>
            {data.reviews.length === 0 ? <p className="text-xs text-hh-sub">No reviews submitted.</p> : data.reviews.map(r => (
              <div key={r.id} className="border-t border-hh-line pt-2 text-xs space-y-1">
                <div className="font-medium text-hh-ink">{r.rating} ★ · {r.orgName} ({r.practitionerName}) · <span className="tabular-nums font-normal text-hh-sub">{r.bookingRef}</span></div>
                {r.comment && <div className="text-hh-ink">{r.comment}</div>}
                {r.reply && <div className="text-hh-sub">Reply: {r.reply}</div>}
              </div>
            ))}
          </Section>
          <Section title="Support & Dispute Cases" count={data.supportCases.length}>
            {data.supportCases.length === 0 ? <p className="text-xs text-hh-sub">No cases.</p> : data.supportCases.map(c => (
              <div key={c.id} className="flex items-start justify-between gap-2 border-t border-hh-line pt-2 text-xs">
                <div>
                  <div className="font-medium text-hh-ink"><span className="uppercase text-hh-sub mr-1">[{c.kind}]</span>{c.subject}</div>
                  <div className="text-hh-sub">{c.bookingRef ? `${c.bookingRef} · ` : ''}{c.messageCount} msgs · {fmtDate(c.createdAt, true)}</div>
                  {c.resolutionNote && <div className="text-hh-sub">Resolution: {c.resolutionNote}</div>}
                </div>
                <StatusBadge label={c.status} tone={tone(c.status)} />
              </div>
            ))}
          </Section>
          <Section title="Privacy Requests" count={data.privacyRequests.length}>
            {data.privacyRequests.length === 0 ? <p className="text-xs text-hh-sub">No export/deletion requests.</p> : data.privacyRequests.map(p => (
              <div key={p.id} className="flex items-start justify-between gap-2 border-t border-hh-line pt-2 text-xs">
                <div>
                  <div className="capitalize font-medium text-hh-ink">{p.type} request</div>
                  <div className="text-hh-sub">{p.reason || '—'} · {fmtDate(p.requestedAt, true)}</div>
                  {p.holdReason && <div className="text-hh-amber">Hold: {p.holdReason}</div>}
                </div>
                <StatusBadge label={p.status} tone={tone(p.status)} />
              </div>
            ))}
          </Section>
        </div>
      )}

      {tab === 'audit' && (
        <Section title="Audit Trail" count={data.auditLogs.length}>
          {data.auditLogs.length === 0 ? <p className="text-xs text-hh-sub">No audit logs recorded.</p> : data.auditLogs.map(a => (
            <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-hh-line pt-2 text-xs">
              <div>
                <div className="font-medium text-hh-ink">{a.action}</div>
                <div className="text-hh-sub">{a.actorContext} · #{a.actorId.slice(-6)}{a.reason ? ` · ${a.reason}` : ''}</div>
              </div>
              <span className="tabular-nums text-hh-sub">{fmtDate(a.occurredAt, true)}</span>
            </div>
          ))}
        </Section>
      )}
    </div>
  );
}

export function LiveRiderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<AdminRiderDetail | null>(null);
  const [tab, setTab] = useState<'overview' | 'jobs' | 'trips' | 'audit'>('overview');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = (signal?: AbortSignal) => {
    if (!id) return;
    setError('');
    fetchAdminRiderDetail(id, signal)
      .then(setData)
      .catch(e => {
        if (!signal?.aborted) setError(e instanceof ApiError ? e.message : 'Failed to load rider.');
      });
  };

  useEffect(() => {
    const ctrl = new AbortController();
    load(ctrl.signal);
    return () => ctrl.abort();
  }, [id]);

  const actDoc = async (docId: string, decision: 'approved' | 'rejected') => {
    setBusy(true);
    setError('');
    try {
      await reviewAdminDocument(docId, decision, `${decision} from rider detail`);
      load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Action failed.');
    } finally {
      setBusy(false);
    }
  };

  if (error && !data) {
    return (
      <div className="space-y-4">
        <Link to="/admin/riders" className="text-sm font-medium text-hh-link">← Back to riders</Link>
        <div className="rounded-lg border border-hh-red/20 bg-hh-red-tint px-4 py-3 text-sm text-hh-bad">{error}</div>
      </div>
    );
  }
  if (!data) return <div className="p-6 text-sm text-hh-sub">Loading rider details...</div>;

  const tabs = [
    { key: 'overview', label: 'Orgs, Vehicles & Docs', count: data.memberships.length + data.vehicles.length + data.documents.length },
    { key: 'jobs', label: 'Jobs', count: data.stats.totalJobs },
    { key: 'trips', label: 'Ambulance Trips', count: data.stats.totalTrips },
    { key: 'audit', label: 'Audit Trail', count: data.auditLogs.length },
  ] as const;

  return (
    <div className="space-y-5">
      <Link to="/admin/riders" className="inline-block text-sm font-medium text-hh-link">← Back to riders</Link>
      {error && <div className="rounded-lg border border-hh-red/20 bg-hh-red-tint px-4 py-3 text-sm text-hh-bad">{error}</div>}

      <div className="rounded-xl border border-hh-line bg-hh-surface p-5 space-y-2">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-lg font-semibold text-hh-ink">{data.displayName || '—'}</h1>
          <StatusBadge label={data.status} tone={tone(data.status)} />
        </div>
        <p className="text-xs tabular-nums text-hh-sub">
          ID: {data.id} · {[data.phone, data.email, data.username].filter(Boolean).join(' · ') || 'No contact'}
        </p>
        <p className="text-xs tabular-nums text-hh-sub">
          Joined: {fmtDate(data.createdAt, true)} · Updated: {fmtDate(data.updatedAt, true)}
        </p>
        {data.deactivationReason && (
          <div className="rounded-lg border border-hh-red/20 bg-hh-red-tint px-3 py-2 text-xs text-hh-bad">
            Reason: {data.deactivationReason}
          </div>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total jobs" value={data.stats.totalJobs} delta={`${data.stats.activeJobs} active · ${data.stats.completedJobs} completed`} />
        <StatCard label="COD collected" value={money(data.stats.codCollectedMinor)} delta={`Total COD assigned: ${money(data.stats.codDueMinor)}`} />
        <StatCard label="Ambulance trips" value={data.stats.totalTrips} delta={`${data.stats.activeTrips} active · ${data.stats.completedTrips} completed`} />
        <StatCard label="Documents" value={`${data.stats.approvedDocs}/${data.documents.length} approved`} delta={`${data.stats.pendingDocs} pending · ${data.stats.rejectedDocs} rejected`} tone={data.stats.rejectedDocs > 0 ? 'bad' : data.stats.pendingDocs > 0 ? 'warn' : 'good'} />
      </div>

      <div role="tablist" className="flex flex-wrap gap-1.5 rounded-xl border border-hh-line bg-hh-surface p-1.5">
        {tabs.map(t => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap ${
              tab === t.key ? 'bg-hh-primary text-white' : 'text-hh-sub hover:bg-hh-bg hover:text-hh-ink'
            }`}
          >
            {t.label} <span className="tabular-nums opacity-80">{t.count}</span>
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <Section title="Partner Memberships" count={data.memberships.length}>
              {data.memberships.length === 0 ? <p className="text-xs text-hh-sub">Not assigned to any partner.</p> : data.memberships.map(m => (
                <div key={m.id} className="flex flex-wrap items-start justify-between gap-2 border-t border-hh-line pt-2 text-xs">
                  <div>
                    <div className="font-medium text-hh-ink">{m.orgName}</div>
                    <div className="text-hh-sub capitalize">{m.role.replace(/_/g, ' ')} · Branches: {m.branchNames.length ? m.branchNames.join(', ') : 'All'}</div>
                    <div className="text-hh-sub tabular-nums">Added: {fmtDate(m.createdAt)}</div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <StatusBadge label={m.status} tone={tone(m.status)} />
                    <StatusBadge label={m.orgStatus} tone={tone(m.orgStatus)} />
                  </div>
                </div>
              ))}
            </Section>

            <Section title="Assigned Vehicles" count={data.vehicles.length}>
              {data.vehicles.length === 0 ? <p className="text-xs text-hh-sub">No vehicles assigned.</p> : data.vehicles.map(v => (
                <div key={v.id} className="flex flex-wrap items-start justify-between gap-2 border-t border-hh-line pt-2 text-xs">
                  <div>
                    <div className="font-medium tabular-nums text-hh-ink">{v.registrationNumber} · <span className="uppercase">{v.vehicleType}</span></div>
                    <div className="text-hh-sub">{v.orgName} · {v.branchName}</div>
                    <div className="text-hh-sub tabular-nums">Fitness exp: {v.fitnessExpiryDate ?? '—'} · Ins exp: {v.insuranceExpiryDate ?? '—'}</div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <StatusBadge label={v.verificationStatus} tone={tone(v.verificationStatus)} />
                    {v.suspended && <StatusBadge label="suspended" tone="bad" />}
                  </div>
                </div>
              ))}
            </Section>
          </div>

          <Section title="KYC & Licence Documents" count={data.documents.length}>
            {data.documents.length === 0 ? <p className="text-xs text-hh-sub">No documents uploaded.</p> : data.documents.map(doc => (
              <div key={doc.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-hh-line pt-2 text-xs">
                <div>
                  <div className="font-medium text-hh-ink">{doc.documentType} (v{doc.version}){doc.documentNumber ? ` · No: ${doc.documentNumber}` : ''}</div>
                  <div className="text-hh-sub tabular-nums">Ext check: {doc.externalCheckStatus} · Exp: {doc.expiryDate ?? '—'} · Submitted: {fmtDate(doc.submittedAt, true)}</div>
                  {doc.reviewNotes && <div className="text-hh-sub">Note: {doc.reviewNotes}</div>}
                </div>
                <div className="flex items-center gap-3">
                  {doc.attachmentId && (
                    <a href={getAttachmentDownloadUrl(doc.attachmentId)} target="_blank" rel="noreferrer" className="text-hh-link font-medium underline">
                      View file
                    </a>
                  )}
                  <StatusBadge label={doc.reviewStatus} tone={tone(doc.reviewStatus)} />
                  {doc.reviewStatus !== 'approved' && (
                    <button type="button" disabled={busy} onClick={() => void actDoc(doc.id, 'approved')} className="text-hh-good font-medium cursor-pointer">
                      Approve
                    </button>
                  )}
                  {doc.reviewStatus !== 'rejected' && (
                    <button type="button" disabled={busy} onClick={() => void actDoc(doc.id, 'rejected')} className="text-hh-bad font-medium cursor-pointer">
                      Reject
                    </button>
                  )}
                </div>
              </div>
            ))}
          </Section>
        </div>
      )}

      {tab === 'jobs' && (
        <Section title="Jobs" count={data.stats.totalJobs}>
          {data.jobs.length === 0 ? <p className="text-xs text-hh-sub">No jobs assigned yet.</p> : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-hh-line text-hh-sub">
                  <tr>
                    <th className="py-2 pr-3">Booking</th>
                    <th className="py-2 pr-3">Partner</th>
                    <th className="py-2 pr-3">Type / Stage</th>
                    <th className="py-2 pr-3">Vehicle</th>
                    <th className="py-2 pr-3 text-right">COD (coll / due)</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2">Created</th>
                  </tr>
                </thead>
                <tbody>
                  {data.jobs.map(j => (
                    <tr key={j.id} className="border-b border-hh-line last:border-0">
                      <td className="py-2 pr-3 tabular-nums font-medium text-hh-ink">{j.bookingRef}</td>
                      <td className="py-2 pr-3 text-hh-sub">{j.orgName}</td>
                      <td className="py-2 pr-3 text-hh-sub">{j.jobType} · {j.currentStageId}</td>
                      <td className="py-2 pr-3 tabular-nums text-hh-sub">{j.vehicleReg ?? '—'}</td>
                      <td className="py-2 pr-3 text-right tabular-nums text-hh-ink">{money(j.codCollectedMinor)} / {money(j.codAmountMinor)}</td>
                      <td className="py-2 pr-3"><StatusBadge label={j.status} tone={tone(j.status)} /></td>
                      <td className="py-2 tabular-nums text-hh-sub whitespace-nowrap">{fmtDate(j.createdAt, true)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Section>
      )}

      {tab === 'trips' && (
        <Section title="Ambulance Trips" count={data.stats.totalTrips}>
          {data.trips.length === 0 ? <p className="text-xs text-hh-sub">No ambulance trips assigned.</p> : data.trips.map(t => (
            <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-hh-line pt-2 text-xs">
              <div>
                <div className="font-medium text-hh-ink"><span className="tabular-nums">{t.bookingRef}</span> · {t.orgName} ({t.requestKind})</div>
                <div className="text-hh-sub tabular-nums">
                  {t.vehicleReg ?? 'No vehicle'} · Est {money(t.fareEstimateMinor)}{t.finalFareMinor !== null ? ` · Final ${money(t.finalFareMinor)}` : ''} ({t.fareStatus}) · {fmtDate(t.createdAt, true)}
                </div>
              </div>
              <StatusBadge label={t.status} tone={tone(t.status)} />
            </div>
          ))}
        </Section>
      )}

      {tab === 'audit' && (
        <Section title="Audit Trail" count={data.auditLogs.length}>
          {data.auditLogs.length === 0 ? <p className="text-xs text-hh-sub">No audit logs recorded.</p> : data.auditLogs.map(a => (
            <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-hh-line pt-2 text-xs">
              <div>
                <div className="font-medium text-hh-ink">{a.action}</div>
                <div className="text-hh-sub">{a.actorContext} · #{a.actorId.slice(-6)}{a.reason ? ` · ${a.reason}` : ''}</div>
              </div>
              <span className="tabular-nums text-hh-sub">{fmtDate(a.occurredAt, true)}</span>
            </div>
          ))}
        </Section>
      )}
    </div>
  );
}
