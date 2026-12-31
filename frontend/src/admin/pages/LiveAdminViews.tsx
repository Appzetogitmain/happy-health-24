import { useEffect, useState, type FormEvent } from 'react';
import {
  ApiError,
  assignAdminCase,
  createAdminCancellationPolicy,
  createAdminCodPolicy,
  createAdminContent,
  createAdminPricingPolicy,
  createAdminReportExport,
  createAdminStaff,
  createCatalogItem,
  deactivateAdminStaff,
  escalateAdminSos,
  fetchAdminAudit,
  fetchAdminBookingDetail,
  fetchAdminBookings,
  reserveAdminRefund,
  type AdminBookingDetail,
  fetchAdminCases,
  fetchAdminContent,
  fetchAdminObligations,
  fetchAdminPolicies,
  fetchAdminPrivacyRequests,
  fetchAdminProviderDetail,
  fetchAdminProviders,
  fetchAdminReconciliation,
  getAttachmentDownloadUrl,
  reviewAdminEnrollment,
  reviewAdminProvider,
  type AdminProviderDetail,
  fetchAdminRiders,
  fetchAdminSos,
  fetchAdminStaff,
  fetchAdminSummary,
  fetchAdminTrips,
  fetchAdminUsers,
  fetchAdminVerificationQueue,
  fetchCatalogItems,
  fetchFailedOutbox,
  fetchMe,
  getAdminReportExportUrl,
  publishAdminContent,
  releaseAdminObligation,
  resolveAdminCase,
  retryFailedOutbox,
  reviewAdminDocument,
  reviewAdminTripFare,
  scheduleAdminObligation,
  type AdminAuditItem,
  type AdminBookingItem,
  type AdminCaseItem,
  type AdminContentItem,
  type AdminFailedOutboxItem,
  type AdminObligationItem,
  type AdminPrivacyRequestItem,
  type AdminProviderOrgItem,
  type AdminReconciliationResponse,
  type AdminRiderItem,
  type AdminSosItem,
  type AdminSummaryResponse,
  type AdminTripItem,
  type AdminUserItem,
  type AdminVerificationItem,
  type CatalogApiItem,
  type SessionAccount,
} from '../../lib/api';
import { FilterBar, PageHeader, StatCard, StatusBadge, formatInr } from '../components/ui';

function errMsg(err: unknown): string {
  return err instanceof ApiError ? `${err.message}${err.code ? ` (${err.code})` : ''}` : 'Request failed.';
}

export function LiveDashboardView() {
  const [summary, setSummary] = useState<AdminSummaryResponse | null>(null);
  const [recon, setRecon] = useState<AdminReconciliationResponse | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const ctrl = new AbortController();
    Promise.all([fetchAdminSummary(ctrl.signal), fetchAdminReconciliation(ctrl.signal)])
      .then(([s, r]) => {
        setSummary(s);
        setRecon(r);
      })
      .catch(e => {
        if (!ctrl.signal.aborted) setError(errMsg(e));
      });
    return () => ctrl.abort();
  }, []);

  const totalBookings = summary
    ? Object.values(summary.bookingsByStatus).reduce((sum, x) => sum + x.count, 0)
    : 0;
  const totalVolumeMinor = summary
    ? Object.values(summary.bookingsByStatus).reduce((sum, x) => sum + x.totalMinor, 0)
    : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Operations overview"
        subtitle={summary ? `Live server data · ${summary.generatedAt}` : 'Loading live server metrics...'}
      />
      {error && (
        <div className="rounded-lg border border-hh-red/20 bg-hh-red-tint px-4 py-3 text-sm text-hh-bad">{error}</div>
      )}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total bookings" value={String(totalBookings)} />
        <StatCard label="Booking volume" value={formatInr(totalVolumeMinor / 100)} />
        <StatCard
          label="Captured payments"
          value={recon ? formatInr(recon.capturedPaymentsMinor / 100) : '—'}
        />
        <StatCard
          label="Ledger reconciliation"
          value={recon ? (recon.balanced ? 'Balanced' : formatInr(recon.discrepancyMinor / 100)) : '—'}
        />
      </div>
      {summary && (
        <div className="rounded-xl border border-hh-line bg-hh-surface p-5 space-y-2">
          <h2 className="text-sm font-semibold text-hh-ink">Bookings by status</h2>
          {Object.keys(summary.bookingsByStatus).length === 0 ? (
            <p className="text-sm text-hh-sub">No bookings recorded yet.</p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              {Object.entries(summary.bookingsByStatus).map(([status, info]) => (
                <div key={status} className="flex items-center justify-between rounded-lg bg-hh-bg px-3 py-2 text-sm">
                  <StatusBadge label={status} tone="info" />
                  <span className="tabular-nums text-hh-ink">
                    {info.count} · {formatInr(info.totalMinor / 100)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function LiveVerificationView() {
  const [items, setItems] = useState<AdminVerificationItem[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    setError('');
    fetchAdminVerificationQueue()
      .then(res => setItems(res.items))
      .catch(e => setError(errMsg(e)))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const act = async (id: string, decision: 'approved' | 'rejected') => {
    try {
      await reviewAdminDocument(id, decision, decision === 'approved' ? 'Approved via admin' : 'Rejected via admin');
      load();
    } catch (e) {
      setError(errMsg(e));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Verification queue" subtitle="Live pending document submissions" />
      {error && (
        <div className="rounded-lg border border-hh-red/20 bg-hh-red-tint px-4 py-3 text-sm text-hh-bad">{error}</div>
      )}
      <div className="rounded-xl border border-hh-line bg-hh-surface overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-hh-line bg-hh-bg text-xs text-hh-sub">
            <tr>
              <th className="px-4 py-3">Document</th>
              <th className="px-4 py-3">Subject</th>
              <th className="px-4 py-3">Review</th>
              <th className="px-4 py-3">External Check</th>
              <th className="px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td className="px-4 py-4 text-hh-sub" colSpan={5}>Loading...</td></tr>
            ) : items.length === 0 ? (
              <tr><td className="px-4 py-4 text-hh-sub" colSpan={5}>No pending document submissions.</td></tr>
            ) : (
              items.map(item => (
                <tr key={item.id} className="border-b border-hh-line last:border-0">
                  <td className="px-4 py-3 font-medium text-hh-ink">{item.documentType} (v{item.version})</td>
                  <td className="px-4 py-3 text-hh-sub">{item.subjectType} · {item.subjectId.slice(-6)}</td>
                  <td className="px-4 py-3"><StatusBadge label={item.reviewStatus} tone="info" /></td>
                  <td className="px-4 py-3"><StatusBadge label={item.externalCheckStatus} tone="warn" /></td>
                  <td className="px-4 py-3 flex gap-2">
                    <button
                      type="button"
                      onClick={() => void act(item.id, 'approved')}
                      className="rounded-lg bg-hh-primary px-3 py-1 text-xs font-medium text-white cursor-pointer"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => void act(item.id, 'rejected')}
                      className="rounded-lg border border-hh-line px-3 py-1 text-xs font-medium text-hh-bad cursor-pointer"
                    >
                      Reject
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function LiveBookingsView() {
  const [items, setItems] = useState<AdminBookingItem[]>([]);
  const [selected, setSelected] = useState<AdminBookingDetail | null>(null);
  const [refundReason, setRefundReason] = useState('');
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    fetchAdminBookings()
      .then(res => setItems(res.items))
      .catch(e => setError(errMsg(e)))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const openDetail = async (id: string) => {
    setError('');
    setMsg('');
    try {
      setSelected(await fetchAdminBookingDetail(id));
    } catch (e) {
      setError(errMsg(e));
    }
  };

  const reserveRefund = async () => {
    if (!selected?.latestPayment || !selected.amounts) return;
    setError('');
    setMsg('');
    try {
      const res = await reserveAdminRefund({
        paymentAttemptId: selected.latestPayment.id,
        amountMinor: selected.amounts.totalMinor,
        reason: refundReason.trim() || 'Admin refund',
        idempotencyKey: `admin-ref-${selected.id}`,
      });
      setMsg(`Refund reserved (${res.id.slice(-6)})`);
      setRefundReason('');
      await openDetail(selected.id);
    } catch (e) {
      setError(errMsg(e));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Bookings" subtitle="Live bookings from server" />
      {error && (
        <div className="rounded-lg border border-hh-red/20 bg-hh-red-tint px-4 py-3 text-sm text-hh-bad">{error}</div>
      )}
      {msg && (
        <div className="rounded-lg border border-hh-green/20 bg-hh-green-tint px-4 py-3 text-sm text-hh-good">{msg}</div>
      )}
      <div className="rounded-xl border border-hh-line bg-hh-surface overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-hh-line bg-hh-bg text-xs text-hh-sub">
            <tr>
              <th className="px-4 py-3">Reference</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Payment</th>
              <th className="px-4 py-3">Total</th>
              <th className="px-4 py-3">Action</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td className="px-4 py-4 text-hh-sub" colSpan={6}>Loading...</td></tr>
            ) : items.length === 0 ? (
              <tr><td className="px-4 py-4 text-hh-sub" colSpan={6}>No bookings found.</td></tr>
            ) : (
              items.map(b => (
                <tr key={b.id} className="border-b border-hh-line last:border-0">
                  <td className="px-4 py-3 font-medium text-hh-ink tabular-nums">{b.displayRef}</td>
                  <td className="px-4 py-3 text-hh-sub">{b.category}</td>
                  <td className="px-4 py-3"><StatusBadge label={b.status} tone="info" /></td>
                  <td className="px-4 py-3"><StatusBadge label={b.paymentStatus} tone="warn" /></td>
                  <td className="px-4 py-3 tabular-nums text-hh-ink">{formatInr(b.totalMinor / 100)}</td>
                  <td className="px-4 py-3">
                    <button type="button" onClick={() => void openDetail(b.id)} className="text-xs font-medium text-hh-link cursor-pointer">
                      Inspect
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {selected && (
        <div className="rounded-xl border border-hh-line bg-hh-surface p-5 space-y-3 text-sm">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-hh-ink">{selected.displayRef} · {selected.category}</h3>
            <button type="button" onClick={() => setSelected(null)} className="text-xs text-hh-sub cursor-pointer">Close</button>
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div><span className="text-hh-sub">Patient:</span> {selected.patientName ?? '—'}</div>
            <div><span className="text-hh-sub">Provider:</span> {selected.orgDisplayName ?? '—'}</div>
            <div><span className="text-hh-sub">Fulfillment:</span> {selected.serviceEntity?.status ?? '—'}</div>
            <div><span className="text-hh-sub">Active job:</span> {selected.activeJob ? `${selected.activeJob.status} (${selected.activeJob.currentStageId})` : '—'}</div>
          </div>
          {selected.latestPayment?.status === 'captured' && selected.amounts && (
            <div className="flex items-center gap-2 pt-2 border-t border-hh-line">
              <input
                value={refundReason}
                onChange={e => setRefundReason(e.target.value)}
                placeholder="Refund reason"
                className="flex-1 rounded border border-hh-line px-2 py-1 text-xs"
              />
              <button type="button" onClick={() => void reserveRefund()} className="rounded bg-hh-red px-3 py-1 text-xs font-medium text-white cursor-pointer">
                Reserve full refund ({formatInr(selected.amounts.totalMinor / 100)})
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function LiveStaffAuditView() {
  const [staff, setStaff] = useState<SessionAccount[]>([]);
  const [audit, setAudit] = useState<AdminAuditItem[]>([]);
  const [error, setError] = useState('');
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [staffRole, setStaffRole] = useState('operations');

  const load = () => {
    setError('');
    Promise.all([fetchAdminStaff(), fetchAdminAudit()])
      .then(([s, a]) => {
        setStaff(s.items);
        setAudit(a.items);
      })
      .catch(e => setError(errMsg(e)));
  };

  useEffect(load, []);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await createAdminStaff({ email: email.trim(), displayName: displayName.trim(), password, staffRole });
      setEmail('');
      setDisplayName('');
      setPassword('');
      load();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  const handleDeactivate = async (id: string) => {
    try {
      await deactivateAdminStaff(id, 'Deactivated from admin panel');
      load();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Staff & audit" subtitle="Live accounts and immutable audit trail" />
      {error && (
        <div className="rounded-lg border border-hh-red/20 bg-hh-red-tint px-4 py-3 text-sm text-hh-bad">{error}</div>
      )}
      <form onSubmit={handleCreate} className="grid gap-3 rounded-xl border border-hh-line bg-hh-surface p-4 sm:grid-cols-5">
        <input required value={displayName} onChange={e => setDisplayName(e.target.value)} placeholder="Name" className="h-9 rounded-lg border border-hh-line bg-hh-bg px-3 text-sm" />
        <input required type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="Email" className="h-9 rounded-lg border border-hh-line bg-hh-bg px-3 text-sm" />
        <input required type="password" minLength={12} value={password} onChange={e => setPassword(e.target.value)} placeholder="Password (min 12)" className="h-9 rounded-lg border border-hh-line bg-hh-bg px-3 text-sm" />
        <select value={staffRole} onChange={e => setStaffRole(e.target.value)} className="h-9 rounded-lg border border-hh-line bg-hh-bg px-3 text-sm">
          <option value="operations">operations</option>
          <option value="verification">verification</option>
          <option value="care_concierge">care_concierge</option>
          <option value="finance">finance</option>
          <option value="content">content</option>
          <option value="support">support</option>
          <option value="super_admin">super_admin</option>
        </select>
        <button type="submit" className="h-9 rounded-lg bg-hh-primary px-4 text-sm font-medium text-white cursor-pointer">
          Add staff
        </button>
      </form>
      <div className="rounded-xl border border-hh-line bg-hh-surface overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-hh-line bg-hh-bg text-xs text-hh-sub">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Action</th>
            </tr>
          </thead>
          <tbody>
            {staff.map(s => (
              <tr key={s.id} className="border-b border-hh-line last:border-0">
                <td className="px-4 py-3 font-medium text-hh-ink">{s.displayName}</td>
                <td className="px-4 py-3 text-hh-sub">{s.email}</td>
                <td className="px-4 py-3 text-hh-sub">{s.staffRole}</td>
                <td className="px-4 py-3"><StatusBadge label={s.status} tone={s.status === 'active' ? 'good' : 'bad'} /></td>
                <td className="px-4 py-3">
                  {s.status === 'active' && (
                    <button type="button" onClick={() => void handleDeactivate(s.id)} className="text-xs font-medium text-hh-bad cursor-pointer">
                      Deactivate
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="rounded-xl border border-hh-line bg-hh-surface overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-hh-line bg-hh-bg text-xs text-hh-sub">
            <tr>
              <th className="px-4 py-3">Action</th>
              <th className="px-4 py-3">Target</th>
              <th className="px-4 py-3">Actor</th>
              <th className="px-4 py-3">When</th>
            </tr>
          </thead>
          <tbody>
            {audit.map(a => (
              <tr key={a.id} className="border-b border-hh-line last:border-0">
                <td className="px-4 py-3 font-medium text-hh-ink">{a.action}</td>
                <td className="px-4 py-3 text-hh-sub">{a.targetType}:{a.targetId.slice(-6)}</td>
                <td className="px-4 py-3 text-hh-sub">{a.actorContext}:{a.actorId.slice(-6)}</td>
                <td className="px-4 py-3 text-hh-sub tabular-nums">{a.occurredAt}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function LiveFinanceView() {
  const [recon, setRecon] = useState<AdminReconciliationResponse | null>(null);
  const [obligations, setObligations] = useState<AdminObligationItem[]>([]);
  const [error, setError] = useState('');

  const load = () => {
    setError('');
    Promise.all([fetchAdminReconciliation(), fetchAdminObligations()])
      .then(([r, o]) => {
        setRecon(r);
        setObligations(o.items);
      })
      .catch(e => setError(errMsg(e)));
  };

  useEffect(load, []);

  const act = async (fn: () => Promise<unknown>) => {
    try {
      await fn();
      load();
    } catch (e) {
      setError(errMsg(e));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Finance & reconciliation" subtitle="Ledger-backed obligations and payout holds" />
      {error && (
        <div className="rounded-lg border border-hh-red/20 bg-hh-red-tint px-4 py-3 text-sm text-hh-bad">{error}</div>
      )}
      {recon && (
        <div className="grid gap-4 sm:grid-cols-4">
          <StatCard label="Captured" value={formatInr(recon.capturedPaymentsMinor / 100)} />
          <StatCard label="Journal debit" value={formatInr(recon.journalCustomerDebitMinor / 100)} />
          <StatCard label="Refunds committed" value={formatInr(recon.refundsCommittedMinor / 100)} />
          <StatCard label="Discrepancy" value={recon.balanced ? '0 (Balanced)' : formatInr(recon.discrepancyMinor / 100)} />
        </div>
      )}
      <div className="rounded-xl border border-hh-line bg-hh-surface overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-hh-line bg-hh-bg text-xs text-hh-sub">
            <tr>
              <th className="px-4 py-3">Kind</th>
              <th className="px-4 py-3">Booking</th>
              <th className="px-4 py-3">Amount</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {obligations.length === 0 ? (
              <tr><td className="px-4 py-4 text-hh-sub" colSpan={5}>No obligations recorded yet.</td></tr>
            ) : (
              obligations.map(o => (
                <tr key={o.id} className="border-b border-hh-line last:border-0">
                  <td className="px-4 py-3 font-medium text-hh-ink">{o.kind}</td>
                  <td className="px-4 py-3 text-hh-sub tabular-nums">{o.bookingId.slice(-6)}</td>
                  <td className="px-4 py-3 tabular-nums text-hh-ink">{formatInr(o.amountMinor / 100)}</td>
                  <td className="px-4 py-3"><StatusBadge label={o.status} tone={o.status === 'held' ? 'bad' : 'info'} /></td>
                  <td className="px-4 py-3 flex gap-2">
                    {o.status === 'held' && (
                      <button type="button" onClick={() => void act(() => releaseAdminObligation(o.id, 'Released via admin'))} className="text-xs font-medium text-hh-link cursor-pointer">
                        Release hold
                      </button>
                    )}
                    {o.status === 'eligible' && (
                      <button type="button" onClick={() => void act(() => scheduleAdminObligation(o.id))} className="text-xs font-medium text-hh-primary cursor-pointer">
                        Schedule
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function LiveDisputesView() {
  const [meId, setMeId] = useState<string | null>(null);
  const [cases, setCases] = useState<AdminCaseItem[]>([]);
  const [privacy, setPrivacy] = useState<AdminPrivacyRequestItem[]>([]);
  const [error, setError] = useState('');

  const load = () => {
    setError('');
    Promise.all([fetchAdminCases(), fetchAdminPrivacyRequests(), fetchMe().catch(() => null)])
      .then(([c, p, me]) => {
        setCases(c.items);
        setPrivacy(p.items);
        if (me?.account?.id) setMeId(me.account.id);
      })
      .catch(e => setError(errMsg(e)));
  };

  useEffect(load, []);

  const assignToMe = async (id: string) => {
    if (!meId) return;
    try {
      await assignAdminCase(id, meId);
      load();
    } catch (e) {
      setError(errMsg(e));
    }
  };

  const resolve = async (id: string) => {
    try {
      await resolveAdminCase(id, 'Resolved via admin');
      load();
    } catch (e) {
      setError(errMsg(e));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Disputes, support & privacy" subtitle="Live cases and data export/deletion requests" />
      {error && (
        <div className="rounded-lg border border-hh-red/20 bg-hh-red-tint px-4 py-3 text-sm text-hh-bad">{error}</div>
      )}
      <div className="rounded-xl border border-hh-line bg-hh-surface overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-hh-line bg-hh-bg text-xs text-hh-sub">
            <tr>
              <th className="px-4 py-3">Kind</th>
              <th className="px-4 py-3">Subject</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Action</th>
            </tr>
          </thead>
          <tbody>
            {cases.length === 0 ? (
              <tr><td className="px-4 py-4 text-hh-sub" colSpan={4}>No cases found.</td></tr>
            ) : (
              cases.map(c => (
                <tr key={c.id} className="border-b border-hh-line last:border-0">
                  <td className="px-4 py-3 text-hh-sub">{c.kind}</td>
                  <td className="px-4 py-3 font-medium text-hh-ink">{c.subject}</td>
                  <td className="px-4 py-3"><StatusBadge label={c.status} tone="info" /></td>
                  <td className="px-4 py-3 flex items-center gap-3">
                    {c.status === 'open' && meId && (
                      <button type="button" onClick={() => void assignToMe(c.id)} className="text-xs font-medium text-hh-link cursor-pointer">
                        Assign to me
                      </button>
                    )}
                    {(c.status === 'open' || c.status === 'in_review') && (
                      <button type="button" onClick={() => void resolve(c.id)} className="text-xs font-medium text-hh-primary cursor-pointer">
                        Resolve
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <div className="rounded-xl border border-hh-line bg-hh-surface overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-hh-line bg-hh-bg text-xs text-hh-sub">
            <tr>
              <th className="px-4 py-3">Type</th>
              <th className="px-4 py-3">Account</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Requested</th>
            </tr>
          </thead>
          <tbody>
            {privacy.length === 0 ? (
              <tr><td className="px-4 py-4 text-hh-sub" colSpan={4}>No privacy requests.</td></tr>
            ) : (
              privacy.map(p => (
                <tr key={p.id} className="border-b border-hh-line last:border-0">
                  <td className="px-4 py-3 font-medium text-hh-ink">{p.type}</td>
                  <td className="px-4 py-3 text-hh-sub tabular-nums">{p.accountId.slice(-6)}</td>
                  <td className="px-4 py-3"><StatusBadge label={p.status} tone="warn" /></td>
                  <td className="px-4 py-3 text-hh-sub tabular-nums">{p.requestedAt}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function LiveContentView() {
  const [items, setItems] = useState<AdminContentItem[]>([]);
  const [error, setError] = useState('');
  const [slug, setSlug] = useState('terms');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');

  const load = () => {
    setError('');
    fetchAdminContent().then(r => setItems(r.items)).catch(e => setError(errMsg(e)));
  };
  useEffect(load, []);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await createAdminContent({ slug: slug.trim(), locale: 'en', title: title.trim(), body });
      setTitle('');
      setBody('');
      load();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  const publish = async (id: string) => {
    try {
      await publishAdminContent(id);
      load();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Content & legal versions" subtitle="Draft and explicitly publish versioned legal/platform content" />
      {error && <div className="rounded-lg border border-hh-red/20 bg-hh-red-tint px-4 py-3 text-sm text-hh-bad">{error}</div>}
      <form onSubmit={handleCreate} className="grid gap-3 rounded-xl border border-hh-line bg-hh-surface p-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <input required value={slug} onChange={e => setSlug(e.target.value)} placeholder="Slug (e.g. terms, privacy)" className="h-9 rounded-lg border border-hh-line bg-hh-bg px-3 text-sm" />
          <input required value={title} onChange={e => setTitle(e.target.value)} placeholder="Title" className="h-9 rounded-lg border border-hh-line bg-hh-bg px-3 text-sm" />
        </div>
        <textarea required value={body} onChange={e => setBody(e.target.value)} placeholder="Content body" rows={3} className="rounded-lg border border-hh-line bg-hh-bg p-3 text-sm" />
        <button type="submit" className="h-9 w-fit rounded-lg bg-hh-primary px-4 text-sm font-medium text-white cursor-pointer">Save draft</button>
      </form>
      <div className="rounded-xl border border-hh-line bg-hh-surface overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-hh-line bg-hh-bg text-xs text-hh-sub">
            <tr><th className="px-4 py-3">Slug</th><th className="px-4 py-3">Version</th><th className="px-4 py-3">Title</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Action</th></tr>
          </thead>
          <tbody>
            {items.length === 0 ? (
              <tr><td className="px-4 py-4 text-hh-sub" colSpan={5}>No content versions yet.</td></tr>
            ) : items.map(c => (
              <tr key={c.id} className="border-b border-hh-line last:border-0">
                <td className="px-4 py-3 text-hh-sub">{c.slug} ({c.locale})</td>
                <td className="px-4 py-3 tabular-nums">v{c.version}</td>
                <td className="px-4 py-3 font-medium text-hh-ink">{c.title}</td>
                <td className="px-4 py-3"><StatusBadge label={c.status} tone={c.status === 'published' ? 'good' : 'warn'} /></td>
                <td className="px-4 py-3">
                  {c.status === 'draft' && <button type="button" onClick={() => void publish(c.id)} className="text-xs font-medium text-hh-primary cursor-pointer">Publish</button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function LiveCatalogView() {
  const [items, setItems] = useState<CatalogApiItem[]>([]);
  const [error, setError] = useState('');
  const [category, setCategory] = useState('doctor');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');

  const load = () => {
    setError('');
    fetchCatalogItems().then(r => setItems(r.items)).catch(e => setError(errMsg(e)));
  };
  useEffect(load, []);

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await createCatalogItem({ category, code: code.trim(), name: name.trim() });
      setCode('');
      setName('');
      load();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Master catalog" subtitle="Live 4-service master items stored in MongoDB" />
      {error && <div className="rounded-lg border border-hh-red/20 bg-hh-red-tint px-4 py-3 text-sm text-hh-bad">{error}</div>}
      <form onSubmit={handleAdd} className="grid gap-3 rounded-xl border border-hh-line bg-hh-surface p-4 sm:grid-cols-4">
        <select value={category} onChange={e => setCategory(e.target.value)} className="h-9 rounded-lg border border-hh-line bg-hh-bg px-3 text-sm">
          <option value="doctor">doctor</option>
          <option value="pharmacy">pharmacy</option>
          <option value="laboratory">laboratory</option>
          <option value="ambulance">ambulance</option>
        </select>
        <input required value={code} onChange={e => setCode(e.target.value)} placeholder="Code (e.g. DOC-GEN)" className="h-9 rounded-lg border border-hh-line bg-hh-bg px-3 text-sm" />
        <input required value={name} onChange={e => setName(e.target.value)} placeholder="Display name" className="h-9 rounded-lg border border-hh-line bg-hh-bg px-3 text-sm" />
        <button type="submit" className="h-9 rounded-lg bg-hh-primary px-4 text-sm font-medium text-white cursor-pointer">Add item</button>
      </form>
      <div className="rounded-xl border border-hh-line bg-hh-surface overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-hh-line bg-hh-bg text-xs text-hh-sub">
            <tr><th className="px-4 py-3">Category</th><th className="px-4 py-3">Code</th><th className="px-4 py-3">Name</th></tr>
          </thead>
          <tbody>
            {items.length === 0 ? (
              <tr><td className="px-4 py-4 text-hh-sub" colSpan={3}>No catalog items yet.</td></tr>
            ) : items.map(item => (
              <tr key={item.id} className="border-b border-hh-line last:border-0">
                <td className="px-4 py-3 text-hh-sub">{item.category}</td>
                <td className="px-4 py-3 tabular-nums text-hh-sub">{item.code}</td>
                <td className="px-4 py-3 font-medium text-hh-ink">{item.name}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function LiveProvidersView() {
  const [items, setItems] = useState<AdminProviderOrgItem[]>([]);
  const [filter, setFilter] = useState<'all' | 'active' | 'pending_review'>('all');
  const [search, setSearch] = useState('');
  const [serviceFilter, setServiceFilter] = useState('all');
  const [locationFilter, setLocationFilter] = useState('all');
  const [docFilter, setDocFilter] = useState('all');
  const [branchFilter, setBranchFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'name_asc'>('newest');
  const [selected, setSelected] = useState<AdminProviderDetail | null>(null);
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');

  const loadList = () => {
    fetchAdminProviders().then(r => setItems(r.items)).catch(e => setError(errMsg(e)));
  };
  useEffect(loadList, []);

  const openPartner = async (orgId: string) => {
    setError('');
    setMsg('');
    try {
      setSelected(await fetchAdminProviderDetail(orgId));
    } catch (e) {
      setError(errMsg(e));
    }
  };

  const actOrg = async (decision: 'approved' | 'rejected' | 'changes_requested') => {
    if (!selected) return;
    setBusy(true);
    setError('');
    setMsg('');
    try {
      await reviewAdminProvider(selected.id, decision, notes.trim());
      setMsg(`Partner "${selected.displayName}" marked ${decision}.`);
      setNotes('');
      loadList();
      await openPartner(selected.id);
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  const actEnrollment = async (enrollmentId: string, decision: 'approved' | 'rejected') => {
    if (!selected) return;
    setBusy(true);
    setError('');
    try {
      await reviewAdminEnrollment(enrollmentId, decision, notes.trim());
      await openPartner(selected.id);
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  const actDoc = async (docId: string, decision: 'approved' | 'rejected') => {
    if (!selected) return;
    setBusy(true);
    setError('');
    try {
      await reviewAdminDocument(docId, decision, notes.trim());
      await openPartner(selected.id);
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  const isPendingReview = (o: AdminProviderOrgItem) =>
    o.status === 'draft' ||
    (o.documentSummary?.pending ?? 0) > 0 ||
    (o.services ?? []).some(s => s.approvedCount + s.rejectedCount < s.count);

  const serviceOptions = [...new Set(items.flatMap(o => (o.services ?? []).map(s => s.category)))].sort();
  const locationOptions = [...new Set(items.flatMap(o => o.branchSummary?.locations ?? []))].sort();
  const query = search.trim().toLowerCase();

  const visibleItems = items
    .filter(o => {
      if (filter === 'active' && o.status !== 'active') return false;
      if (filter === 'pending_review' && !isPendingReview(o)) return false;
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;

      if (serviceFilter === 'none' && (o.services?.length ?? 0) > 0) return false;
      if (serviceFilter !== 'all' && serviceFilter !== 'none' && !(o.services ?? []).some(s => s.category === serviceFilter)) {
        return false;
      }

      const locs = o.branchSummary?.locations ?? [];
      if (locationFilter === 'none' && (o.branchSummary?.count ?? 0) > 0) return false;
      if (locationFilter !== 'all' && locationFilter !== 'none' && !locs.includes(locationFilter)) return false;

      const doc = o.documentSummary;
      if (docFilter === 'pending' && !(doc?.pending > 0)) return false;
      if (docFilter === 'rejected' && !(doc?.rejected > 0)) return false;
      if (docFilter === 'approved' && !(doc?.total > 0 && doc.approved === doc.total)) return false;
      if (docFilter === 'none' && (doc?.total ?? 0) > 0) return false;

      const br = o.branchSummary;
      if (branchFilter === 'online' && !(br?.onlineCount > 0)) return false;
      if (branchFilter === 'offline' && !(br?.count > 0 && br.onlineCount === 0)) return false;
      if (branchFilter === 'suspended' && !(br?.suspendedCount > 0)) return false;
      if (branchFilter === 'none' && (br?.count ?? 0) > 0) return false;

      if (query) {
        const haystack = [
          o.displayName,
          o.legalName,
          o.id,
          `#${o.id.slice(-6)}`,
          o.owner?.displayName,
          o.owner?.phone,
          o.owner?.email,
          o.suspensionReason,
          ...locs,
          ...(o.services ?? []).map(s => s.category),
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (sortBy === 'name_asc') return a.displayName.localeCompare(b.displayName);
      const ta = a.createdAt ? Date.parse(a.createdAt) : 0;
      const tb = b.createdAt ? Date.parse(b.createdAt) : 0;
      return sortBy === 'oldest' ? ta - tb : tb - ta;
    });

  const hasActiveFilters =
    filter !== 'all' ||
    Boolean(query) ||
    serviceFilter !== 'all' ||
    locationFilter !== 'all' ||
    docFilter !== 'all' ||
    branchFilter !== 'all' ||
    statusFilter !== 'all' ||
    sortBy !== 'newest';

  const clearFilters = () => {
    setFilter('all');
    setSearch('');
    setServiceFilter('all');
    setLocationFilter('all');
    setDocFilter('all');
    setBranchFilter('all');
    setStatusFilter('all');
    setSortBy('newest');
  };

  const filterOptions: Array<{ key: 'all' | 'active' | 'pending_review'; label: string; count: number }> = [
    { key: 'all', label: 'All', count: items.length },
    { key: 'active', label: 'Active', count: items.filter(o => o.status === 'active').length },
    { key: 'pending_review', label: 'Pending review', count: items.filter(isPendingReview).length },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Partners directory"
        subtitle="Inspect partner profiles, documents, services, and approve or reject accounts"
        actions={
          !selected ? (
            <div
              role="group"
              aria-label="Filter partners"
              className="inline-flex items-center gap-1 rounded-lg border border-hh-line bg-hh-surface p-1"
            >
              {filterOptions.map(opt => (
                <button
                  key={opt.key}
                  type="button"
                  aria-pressed={filter === opt.key}
                  onClick={() => setFilter(opt.key)}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    filter === opt.key ? 'bg-hh-primary text-white' : 'text-hh-sub hover:text-hh-ink'
                  }`}
                >
                  <span>{opt.label}</span>
                  <span className="tabular-nums opacity-80">{opt.count}</span>
                </button>
              ))}
            </div>
          ) : undefined
        }
      />
      {error && <div className="rounded-lg border border-hh-red/20 bg-hh-red-tint px-4 py-3 text-sm text-hh-bad">{error}</div>}
      {msg && <div className="rounded-lg border border-hh-green/20 bg-hh-green-tint px-4 py-3 text-sm text-hh-good">{msg}</div>}

      {selected ? (
        <div className="space-y-4">
          <button type="button" onClick={() => setSelected(null)} className="text-sm font-medium text-hh-link cursor-pointer">
            ← Back to all partners
          </button>

          <div className="rounded-xl border border-hh-line bg-hh-surface p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-hh-ink">{selected.displayName}</h2>
                <p className="text-xs text-hh-sub">{selected.legalName} · ID: {selected.id}</p>
                {selected.owner && (
                  <p className="mt-1 text-xs text-hh-sub">
                    Owner: {selected.owner.displayName} · {selected.owner.phone ?? selected.owner.email ?? '—'}
                  </p>
                )}
              </div>
              <StatusBadge
                label={selected.status}
                tone={selected.status === 'active' ? 'good' : selected.status === 'suspended' ? 'bad' : 'warn'}
              />
            </div>

            {selected.suspensionReason && (
              <div className="rounded-lg bg-hh-bg px-3 py-2 text-xs text-hh-sub">
                Notes / Reason: {selected.suspensionReason}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 border-t border-hh-line pt-4">
              <input
                value={notes}
                onChange={e => setNotes(e.target.value)}
                placeholder="Optional review notes / rejection reason"
                className="flex-1 min-w-[200px] rounded-lg border border-hh-line bg-hh-bg px-3 py-2 text-xs text-hh-ink"
              />
              <button
                type="button"
                disabled={busy}
                onClick={() => void actOrg('approved')}
                className="rounded-lg bg-hh-green px-4 py-2 text-xs font-medium text-white cursor-pointer disabled:opacity-50"
              >
                Approve partner
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void actOrg('changes_requested')}
                className="rounded-lg border border-hh-line px-4 py-2 text-xs font-medium text-hh-ink cursor-pointer disabled:opacity-50"
              >
                Request changes
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void actOrg('rejected')}
                className="rounded-lg bg-hh-red px-4 py-2 text-xs font-medium text-white cursor-pointer disabled:opacity-50"
              >
                Reject partner
              </button>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-xl border border-hh-line bg-hh-surface p-5 space-y-3">
              <h3 className="text-sm font-semibold text-hh-ink">Service Enrollments ({selected.enrollments.length})</h3>
              {selected.enrollments.length === 0 ? (
                <p className="text-xs text-hh-sub">No services enrolled yet.</p>
              ) : selected.enrollments.map(enr => (
                <div key={enr.id} className="flex items-center justify-between gap-2 border-t border-hh-line pt-2 text-xs">
                  <div>
                    <div className="font-semibold uppercase text-hh-ink">{enr.category}</div>
                    <div className="text-hh-sub">Online: {enr.online ? 'Yes' : 'No'} · Exp: {enr.licenceExpiryDate ?? '—'}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge
                      label={enr.verificationStatus}
                      tone={enr.verificationStatus === 'approved' ? 'good' : enr.verificationStatus === 'rejected' ? 'bad' : 'warn'}
                    />
                    {enr.verificationStatus !== 'approved' && (
                      <button type="button" disabled={busy} onClick={() => void actEnrollment(enr.id, 'approved')} className="text-hh-good font-medium cursor-pointer">
                        Approve
                      </button>
                    )}
                    {enr.verificationStatus !== 'rejected' && (
                      <button type="button" disabled={busy} onClick={() => void actEnrollment(enr.id, 'rejected')} className="text-hh-bad font-medium cursor-pointer">
                        Reject
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-xl border border-hh-line bg-hh-surface p-5 space-y-3">
              <h3 className="text-sm font-semibold text-hh-ink">Branches ({selected.branches.length})</h3>
              {selected.branches.length === 0 ? (
                <p className="text-xs text-hh-sub">No branches added yet.</p>
              ) : selected.branches.map(b => (
                <div key={b.id} className="flex items-center justify-between gap-2 border-t border-hh-line pt-2 text-xs">
                  <div>
                    <div className="font-semibold text-hh-ink">{b.name}</div>
                    <div className="text-hh-sub">{b.addressLine}, {b.city} {b.postalCode}</div>
                  </div>
                  <StatusBadge label={b.suspended ? 'suspended' : b.online ? 'online' : 'offline'} tone={b.suspended ? 'bad' : b.online ? 'good' : 'neutral'} />
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-hh-line bg-hh-surface p-5 space-y-3">
            <h3 className="text-sm font-semibold text-hh-ink">Submitted Documents ({selected.documents.length})</h3>
            {selected.documents.length === 0 ? (
              <p className="text-xs text-hh-sub">No KYC or licence documents uploaded yet.</p>
            ) : selected.documents.map(doc => (
              <div key={doc.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-hh-line pt-2 text-xs">
                <div>
                  <div className="font-semibold text-hh-ink">{doc.documentType} (v{doc.version})</div>
                  <div className="text-hh-sub">Subject: {doc.subjectType} · Exp: {doc.expiryDate ?? '—'} · Submitted: {doc.submittedAt}</div>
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
                  <StatusBadge
                    label={doc.reviewStatus}
                    tone={doc.reviewStatus === 'approved' ? 'good' : doc.reviewStatus === 'rejected' ? 'bad' : 'warn'}
                  />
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
          </div>

          <div className="rounded-xl border border-hh-line bg-hh-surface p-5 space-y-2">
            <h3 className="text-sm font-semibold text-hh-ink">Vehicles ({selected.vehicles.length})</h3>
            {selected.vehicles.length === 0 ? (
              <p className="text-xs text-hh-sub">No vehicles registered.</p>
            ) : selected.vehicles.map(v => (
              <div key={v.id} className="flex items-center justify-between border-t border-hh-line pt-2 text-xs">
                <span className="font-medium text-hh-ink">{v.registrationNumber} ({v.vehicleType.toUpperCase()})</span>
                <StatusBadge label={v.verificationStatus} tone={v.verificationStatus === 'approved' ? 'good' : 'warn'} />
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <FilterBar
            search={search}
            onSearch={setSearch}
            placeholder="Search name, ID, phone, email, city, service"
          >
            <select
              value={serviceFilter}
              onChange={e => setServiceFilter(e.target.value)}
              aria-label="Filter by service"
              className="h-9 rounded-lg border border-hh-line bg-hh-surface px-2.5 text-sm text-hh-ink"
            >
              <option value="all">All services</option>
              <option value="none">No services</option>
              {serviceOptions.map(cat => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>

            <select
              value={locationFilter}
              onChange={e => setLocationFilter(e.target.value)}
              aria-label="Filter by location"
              className="h-9 rounded-lg border border-hh-line bg-hh-surface px-2.5 text-sm text-hh-ink"
            >
              <option value="all">All locations</option>
              <option value="none">No branches</option>
              {locationOptions.map(loc => (
                <option key={loc} value={loc}>{loc}</option>
              ))}
            </select>

            <select
              value={docFilter}
              onChange={e => setDocFilter(e.target.value)}
              aria-label="Filter by documents"
              className="h-9 rounded-lg border border-hh-line bg-hh-surface px-2.5 text-sm text-hh-ink"
            >
              <option value="all">All documents</option>
              <option value="pending">Has pending</option>
              <option value="rejected">Has rejected</option>
              <option value="approved">All approved</option>
              <option value="none">None uploaded</option>
            </select>

            <select
              value={branchFilter}
              onChange={e => setBranchFilter(e.target.value)}
              aria-label="Filter by branch status"
              className="h-9 rounded-lg border border-hh-line bg-hh-surface px-2.5 text-sm text-hh-ink"
            >
              <option value="all">All branches</option>
              <option value="online">Online</option>
              <option value="offline">Offline</option>
              <option value="suspended">Suspended branch</option>
              <option value="none">No branches</option>
            </select>

            <select
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
              aria-label="Filter by org status"
              className="h-9 rounded-lg border border-hh-line bg-hh-surface px-2.5 text-sm text-hh-ink"
            >
              <option value="all">All statuses</option>
              <option value="draft">Draft</option>
              <option value="active">Active</option>
              <option value="suspended">Suspended</option>
              <option value="closed">Closed</option>
            </select>

            <select
              value={sortBy}
              onChange={e => setSortBy(e.target.value as 'newest' | 'oldest' | 'name_asc')}
              aria-label="Sort partners"
              className="h-9 rounded-lg border border-hh-line bg-hh-surface px-2.5 text-sm text-hh-ink"
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="name_asc">Name A–Z</option>
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="h-9 rounded-lg border border-hh-line px-3 text-xs font-medium text-hh-sub hover:text-hh-ink cursor-pointer whitespace-nowrap"
              >
                Clear filters
              </button>
            )}

            <span className="ml-auto text-xs tabular-nums text-hh-sub whitespace-nowrap">
              {visibleItems.length} of {items.length}
            </span>
          </FilterBar>

          <div className="rounded-xl border border-hh-line bg-hh-surface overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-hh-line bg-hh-bg text-xs text-hh-sub">
              <tr>
                <th className="px-4 py-3 whitespace-nowrap">Partner</th>
                <th className="px-4 py-3 whitespace-nowrap">Owner & contact</th>
                <th className="px-4 py-3 whitespace-nowrap">Services</th>
                <th className="px-4 py-3 whitespace-nowrap">Branches</th>
                <th className="px-4 py-3 whitespace-nowrap">Documents</th>
                <th className="px-4 py-3 whitespace-nowrap text-right">Vehicles</th>
                <th className="px-4 py-3 whitespace-nowrap">Status</th>
                <th className="px-4 py-3 whitespace-nowrap">Created</th>
                <th className="px-4 py-3 whitespace-nowrap text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {visibleItems.length === 0 ? (
                <tr>
                  <td className="px-4 py-4 text-hh-sub" colSpan={9}>
                    {items.length === 0 ? 'No provider organizations yet.' : 'No partners match this filter.'}
                  </td>
                </tr>
              ) : visibleItems.map(o => {
                const contact = [o.owner?.phone, o.owner?.email].filter(Boolean).join(' · ');
                const statusTone = o.status === 'active' ? 'good' : o.status === 'suspended' || o.status === 'closed' ? 'bad' : 'warn';
                const locations = o.branchSummary?.locations ?? [];
                const doc = o.documentSummary;
                const createdLabel = o.createdAt && !Number.isNaN(Date.parse(o.createdAt))
                  ? new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(o.createdAt))
                  : '—';

                return (
                  <tr key={o.id} className="border-b border-hh-line last:border-0 hover:bg-hh-bg/40 align-top">
                    <td className="px-4 py-3">
                      <div className="font-medium text-hh-ink">{o.displayName}</div>
                      <div className="mt-0.5 text-xs text-hh-sub">
                        {o.legalName !== o.displayName ? `${o.legalName} · ` : ''}
                        <span className="tabular-nums">#{o.id.slice(-6)}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {o.owner ? (
                        <>
                          <div className="font-medium text-hh-ink">{o.owner.displayName || '—'}</div>
                          <div className="mt-0.5 text-hh-sub tabular-nums">{contact || '—'}</div>
                        </>
                      ) : (
                        <span className="text-hh-sub">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {o.services?.length ? (
                        <div className="flex flex-wrap gap-1.5">
                          {o.services.map(s => (
                            <StatusBadge
                              key={s.category}
                              label={s.count > 1 ? `${s.category} (${s.count})` : s.category}
                              tone={s.approvedCount === s.count ? 'good' : s.rejectedCount > 0 ? 'bad' : 'warn'}
                              liveDot={s.onlineCount > 0}
                            />
                          ))}
                        </div>
                      ) : (
                        <span className="text-xs text-hh-sub">None enrolled</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {o.branchSummary?.count ? (
                        <>
                          <div className="font-medium text-hh-ink tabular-nums">
                            {o.branchSummary.count} {o.branchSummary.count === 1 ? 'branch' : 'branches'}
                            {o.branchSummary.onlineCount > 0 && (
                              <span className="text-hh-good"> · {o.branchSummary.onlineCount} online</span>
                            )}
                            {o.branchSummary.suspendedCount > 0 && (
                              <span className="text-hh-bad"> · {o.branchSummary.suspendedCount} suspended</span>
                            )}
                          </div>
                          {locations.length > 0 && (
                            <div className="mt-0.5 text-hh-sub">
                              {locations.slice(0, 2).join('; ')}
                              {locations.length > 2 ? ` +${locations.length - 2} more` : ''}
                            </div>
                          )}
                        </>
                      ) : (
                        <span className="text-hh-sub">No branches</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {doc?.total ? (
                        <>
                          <div className="font-medium text-hh-ink tabular-nums">
                            {doc.approved}/{doc.total} approved
                          </div>
                          {(doc.pending > 0 || doc.rejected > 0) && (
                            <div className="mt-0.5 flex flex-wrap gap-x-2 tabular-nums">
                              {doc.pending > 0 && <span className="text-hh-amber">{doc.pending} pending</span>}
                              {doc.rejected > 0 && <span className="text-hh-bad">{doc.rejected} rejected</span>}
                            </div>
                          )}
                        </>
                      ) : (
                        <span className="text-hh-sub">None uploaded</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right text-xs tabular-nums text-hh-ink">
                      {o.vehicleCount > 0 ? o.vehicleCount : <span className="text-hh-sub">—</span>}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge label={o.status} tone={statusTone} />
                      {o.suspensionReason && (
                        <div className="mt-1 max-w-[180px] truncate text-xs text-hh-sub" title={o.suspensionReason}>
                          {o.suspensionReason}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs tabular-nums text-hh-sub whitespace-nowrap">
                      {createdLabel}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => void openPartner(o.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-hh-tint-line bg-hh-tint px-3 py-1.5 text-xs font-medium text-hh-link transition-colors hover:bg-hh-primary hover:border-hh-primary hover:text-white cursor-pointer"
                      >
                        View & Review →
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          </div>
        </div>
      )}
    </div>
  );
}

export function LiveReportsExportView() {
  const [reportType, setReportType] = useState<'bookings' | 'obligations' | 'audit'>('bookings');
  const [lastExport, setLastExport] = useState<{ id: string; reportType: string; rowCount: number } | null>(null);
  const [error, setError] = useState('');

  const generate = async () => {
    setError('');
    try {
      const res = await createAdminReportExport(reportType);
      setLastExport({ id: res.id, reportType: res.reportType, rowCount: res.rowCount });
    } catch (e) {
      setError(errMsg(e));
    }
  };

  return (
    <div className="space-y-6">
      <LiveDashboardView />
      <div className="rounded-xl border border-hh-line bg-hh-surface p-4 space-y-3">
        <div className="text-sm font-semibold text-hh-ink">CSV Report Exports</div>
        {error && <div className="rounded-lg border border-hh-red/20 bg-hh-red-tint px-4 py-2 text-sm text-hh-bad">{error}</div>}
        <div className="flex flex-wrap items-center gap-3">
          <select value={reportType} onChange={e => setReportType(e.target.value as 'bookings' | 'obligations' | 'audit')} className="h-9 rounded-lg border border-hh-line bg-hh-bg px-3 text-sm">
            <option value="bookings">Bookings</option>
            <option value="obligations">Financial obligations</option>
            <option value="audit">Audit trail</option>
          </select>
          <button type="button" onClick={() => void generate()} className="h-9 rounded-lg bg-hh-primary px-4 text-sm font-medium text-white cursor-pointer">
            Generate CSV
          </button>
          {lastExport && (
            <a
              href={getAdminReportExportUrl(lastExport.id)}
              target="_blank"
              rel="noreferrer"
              className="text-sm font-medium text-hh-link underline"
            >
              Download {lastExport.reportType}.csv ({lastExport.rowCount} rows)
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

function formatShortDate(iso: string | null): string {
  if (!iso || Number.isNaN(Date.parse(iso))) return '—';
  return new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(iso));
}

function accountStatusTone(status: string): 'good' | 'warn' | 'bad' {
  return status === 'active' ? 'good' : status === 'suspended' ? 'warn' : 'bad';
}

function ToggleFilterGroup<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: Array<{ key: T; label: string; count: number }>;
  onChange: (next: T) => void;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="inline-flex items-center gap-1 rounded-lg border border-hh-line bg-hh-surface p-1"
    >
      {options.map(opt => (
        <button
          key={opt.key}
          type="button"
          aria-pressed={value === opt.key}
          onClick={() => onChange(opt.key)}
          className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
            value === opt.key ? 'bg-hh-primary text-white' : 'text-hh-sub hover:text-hh-ink'
          }`}
        >
          <span>{opt.label}</span>
          <span className="tabular-nums opacity-80">{opt.count}</span>
        </button>
      ))}
    </div>
  );
}

const SELECT_CLS = 'h-9 rounded-lg border border-hh-line bg-hh-surface px-2.5 text-sm text-hh-ink';

export function LiveUsersView() {
  const [items, setItems] = useState<AdminUserItem[]>([]);
  const [toggle, setToggle] = useState<'all' | 'active' | 'inactive'>('all');
  const [search, setSearch] = useState('');
  const [locationFilter, setLocationFilter] = useState('all');
  const [profileFilter, setProfileFilter] = useState('all');
  const [bookingFilter, setBookingFilter] = useState('all');
  const [sosFilter, setSosFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'name_asc' | 'most_bookings' | 'highest_spend'>('newest');
  const [error, setError] = useState('');

  useEffect(() => {
    fetchAdminUsers().then(r => setItems(r.items)).catch(e => setError(errMsg(e)));
  }, []);

  const locationOptions = [...new Set(items.flatMap(u => u.addressSummary?.locations ?? []))].sort();
  const query = search.trim().toLowerCase();

  const visibleItems = items
    .filter(u => {
      if (toggle === 'active' && u.status !== 'active') return false;
      if (toggle === 'inactive' && u.status === 'active') return false;
      if (statusFilter !== 'all' && u.status !== statusFilter) return false;

      const locs = u.addressSummary?.locations ?? [];
      if (locationFilter === 'none' && (u.addressSummary?.count ?? 0) > 0) return false;
      if (locationFilter !== 'all' && locationFilter !== 'none' && !locs.includes(locationFilter)) return false;

      if (profileFilter === 'complete' && !u.profile) return false;
      if (profileFilter === 'incomplete' && u.profile) return false;
      if (profileFilter === 'family' && !(u.familyMemberCount > 0)) return false;
      if (profileFilter === 'emergency' && !u.profile?.hasEmergencyContact) return false;

      const bk = u.bookingSummary;
      if (bookingFilter === 'active' && !(bk?.active > 0)) return false;
      if (bookingFilter === 'has_bookings' && !(bk?.total > 0)) return false;
      if (bookingFilter === 'none' && (bk?.total ?? 0) > 0) return false;

      const sos = u.sosSummary;
      if (sosFilter === 'open' && !(sos?.open > 0)) return false;
      if (sosFilter === 'any' && !(sos?.total > 0)) return false;
      if (sosFilter === 'none' && (sos?.total ?? 0) > 0) return false;

      if (query) {
        const haystack = [
          u.displayName,
          u.id,
          `#${u.id.slice(-6)}`,
          u.phone,
          u.email,
          u.username,
          u.profile?.bloodGroup,
          u.profile?.gender,
          u.deactivationReason,
          ...locs,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (sortBy === 'name_asc') return (a.displayName || '').localeCompare(b.displayName || '');
      if (sortBy === 'most_bookings') return (b.bookingSummary?.total ?? 0) - (a.bookingSummary?.total ?? 0);
      if (sortBy === 'highest_spend') return (b.bookingSummary?.totalSpentMinor ?? 0) - (a.bookingSummary?.totalSpentMinor ?? 0);
      const ta = a.createdAt ? Date.parse(a.createdAt) : 0;
      const tb = b.createdAt ? Date.parse(b.createdAt) : 0;
      return sortBy === 'oldest' ? ta - tb : tb - ta;
    });

  const hasActiveFilters =
    toggle !== 'all' ||
    Boolean(query) ||
    locationFilter !== 'all' ||
    profileFilter !== 'all' ||
    bookingFilter !== 'all' ||
    sosFilter !== 'all' ||
    statusFilter !== 'all' ||
    sortBy !== 'newest';

  const clearFilters = () => {
    setToggle('all');
    setSearch('');
    setLocationFilter('all');
    setProfileFilter('all');
    setBookingFilter('all');
    setSosFilter('all');
    setStatusFilter('all');
    setSortBy('newest');
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Users directory"
        subtitle="Inspect patient accounts, profiles, addresses, bookings, and SOS activity"
        actions={
          <ToggleFilterGroup
            label="Filter users"
            value={toggle}
            onChange={setToggle}
            options={[
              { key: 'all', label: 'All', count: items.length },
              { key: 'active', label: 'Active', count: items.filter(u => u.status === 'active').length },
              { key: 'inactive', label: 'Inactive', count: items.filter(u => u.status !== 'active').length },
            ]}
          />
        }
      />
      {error && <div className="rounded-lg border border-hh-red/20 bg-hh-red-tint px-4 py-3 text-sm text-hh-bad">{error}</div>}

      <div className="space-y-3">
        <FilterBar
          search={search}
          onSearch={setSearch}
          placeholder="Search name, ID, phone, email, city, blood group"
        >
          <select value={locationFilter} onChange={e => setLocationFilter(e.target.value)} aria-label="Filter by location" className={SELECT_CLS}>
            <option value="all">All locations</option>
            <option value="none">No address</option>
            {locationOptions.map(loc => <option key={loc} value={loc}>{loc}</option>)}
          </select>

          <select value={profileFilter} onChange={e => setProfileFilter(e.target.value)} aria-label="Filter by profile" className={SELECT_CLS}>
            <option value="all">All profiles</option>
            <option value="complete">Profile complete</option>
            <option value="incomplete">Profile incomplete</option>
            <option value="family">Has family members</option>
            <option value="emergency">Has emergency contact</option>
          </select>

          <select value={bookingFilter} onChange={e => setBookingFilter(e.target.value)} aria-label="Filter by bookings" className={SELECT_CLS}>
            <option value="all">All bookings</option>
            <option value="active">Active bookings</option>
            <option value="has_bookings">Has bookings</option>
            <option value="none">No bookings</option>
          </select>

          <select value={sosFilter} onChange={e => setSosFilter(e.target.value)} aria-label="Filter by SOS" className={SELECT_CLS}>
            <option value="all">All SOS</option>
            <option value="open">Open SOS</option>
            <option value="any">Any SOS</option>
            <option value="none">No SOS</option>
          </select>

          <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} aria-label="Filter by status" className={SELECT_CLS}>
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
            <option value="deactivated">Deactivated</option>
          </select>

          <select
            value={sortBy}
            onChange={e => setSortBy(e.target.value as typeof sortBy)}
            aria-label="Sort users"
            className={SELECT_CLS}
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="name_asc">Name A–Z</option>
            <option value="most_bookings">Most bookings</option>
            <option value="highest_spend">Highest spend</option>
          </select>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="h-9 rounded-lg border border-hh-line px-3 text-xs font-medium text-hh-sub hover:text-hh-ink cursor-pointer whitespace-nowrap"
            >
              Clear filters
            </button>
          )}

          <span className="ml-auto text-xs tabular-nums text-hh-sub whitespace-nowrap">
            {visibleItems.length} of {items.length}
          </span>
        </FilterBar>

        <div className="rounded-xl border border-hh-line bg-hh-surface overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-hh-line bg-hh-bg text-xs text-hh-sub">
              <tr>
                <th className="px-4 py-3 whitespace-nowrap">User</th>
                <th className="px-4 py-3 whitespace-nowrap">Contact</th>
                <th className="px-4 py-3 whitespace-nowrap">Profile</th>
                <th className="px-4 py-3 whitespace-nowrap">Location</th>
                <th className="px-4 py-3 whitespace-nowrap">Bookings</th>
                <th className="px-4 py-3 whitespace-nowrap text-right">Spend</th>
                <th className="px-4 py-3 whitespace-nowrap">SOS</th>
                <th className="px-4 py-3 whitespace-nowrap">Status</th>
                <th className="px-4 py-3 whitespace-nowrap">Joined</th>
              </tr>
            </thead>
            <tbody>
              {visibleItems.length === 0 ? (
                <tr>
                  <td className="px-4 py-4 text-hh-sub" colSpan={9}>
                    {items.length === 0 ? 'No patient accounts found in database.' : 'No users match this filter.'}
                  </td>
                </tr>
              ) : visibleItems.map(u => {
                const contact = [u.phone, u.email, u.username].filter(Boolean).join(' · ');
                const locs = u.addressSummary?.locations ?? [];
                const bk = u.bookingSummary;
                const sos = u.sosSummary;
                const profileParts = u.profile
                  ? [
                      u.profile.gender && u.profile.gender !== 'prefer_not_to_say' ? u.profile.gender : null,
                      u.profile.bloodGroup || null,
                      u.profile.dob || null,
                    ].filter(Boolean)
                  : [];

                return (
                  <tr key={u.id} className="border-b border-hh-line last:border-0 hover:bg-hh-bg/40 align-top">
                    <td className="px-4 py-3">
                      <div className="font-medium text-hh-ink">{u.displayName || '—'}</div>
                      <div className="mt-0.5 text-xs tabular-nums text-hh-sub">#{u.id.slice(-6)}</div>
                    </td>
                    <td className="px-4 py-3 text-xs tabular-nums text-hh-sub">{contact || '—'}</td>
                    <td className="px-4 py-3 text-xs">
                      {u.profile ? (
                        <>
                          <div className="text-hh-ink capitalize">{profileParts.join(' · ') || 'Profile created'}</div>
                          <div className="mt-0.5 flex flex-wrap gap-x-2 text-hh-sub">
                            {u.familyMemberCount > 0 && (
                              <span className="tabular-nums">{u.familyMemberCount} family</span>
                            )}
                            {u.profile.hasEmergencyContact && <span className="text-hh-good">Emergency contact</span>}
                          </div>
                        </>
                      ) : (
                        <span className="text-hh-sub">Incomplete</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {u.addressSummary?.count ? (
                        <>
                          <div className="text-hh-ink">
                            {locs.slice(0, 2).join('; ') || 'Saved address'}
                            {locs.length > 2 ? ` +${locs.length - 2} more` : ''}
                          </div>
                          <div className="mt-0.5 tabular-nums text-hh-sub">
                            {u.addressSummary.count} {u.addressSummary.count === 1 ? 'address' : 'addresses'}
                          </div>
                        </>
                      ) : (
                        <span className="text-hh-sub">No addresses</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {bk?.total ? (
                        <>
                          <div className="font-medium tabular-nums text-hh-ink">
                            {bk.total} {bk.total === 1 ? 'booking' : 'bookings'}
                          </div>
                          <div className="mt-0.5 flex flex-wrap gap-x-2 tabular-nums text-hh-sub">
                            {bk.active > 0 && <span className="text-hh-link">{bk.active} active</span>}
                            {bk.completed > 0 && <span className="text-hh-good">{bk.completed} done</span>}
                            {bk.cancelled > 0 && <span className="text-hh-bad">{bk.cancelled} cancelled</span>}
                          </div>
                        </>
                      ) : (
                        <span className="text-hh-sub">None</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right text-xs tabular-nums text-hh-ink whitespace-nowrap">
                      {bk?.totalSpentMinor > 0 ? formatInr(bk.totalSpentMinor / 100) : <span className="text-hh-sub">—</span>}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {sos?.open > 0 ? (
                        <StatusBadge label={`${sos.open} open`} tone="bad" liveDot />
                      ) : sos?.total > 0 ? (
                        <span className="tabular-nums text-hh-sub">{sos.total} closed</span>
                      ) : (
                        <span className="text-hh-sub">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge label={u.status} tone={accountStatusTone(u.status)} />
                      {u.deactivationReason && (
                        <div className="mt-1 max-w-[160px] truncate text-xs text-hh-sub" title={u.deactivationReason}>
                          {u.deactivationReason}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs tabular-nums text-hh-sub whitespace-nowrap">
                      {formatShortDate(u.createdAt)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function LiveRidersView() {
  const [items, setItems] = useState<AdminRiderItem[]>([]);
  const [toggle, setToggle] = useState<'all' | 'active' | 'needs_review'>('all');
  const [search, setSearch] = useState('');
  const [orgFilter, setOrgFilter] = useState('all');
  const [roleFilter, setRoleFilter] = useState('all');
  const [vehicleFilter, setVehicleFilter] = useState('all');
  const [docFilter, setDocFilter] = useState('all');
  const [workloadFilter, setWorkloadFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'name_asc' | 'most_jobs'>('newest');
  const [error, setError] = useState('');

  useEffect(() => {
    fetchAdminRiders().then(r => setItems(r.items)).catch(e => setError(errMsg(e)));
  }, []);

  const needsReview = (r: AdminRiderItem) =>
    r.status !== 'active' ||
    (r.documentSummary?.pending ?? 0) > 0 ||
    (r.documentSummary?.rejected ?? 0) > 0 ||
    (r.memberships ?? []).some(m => m.status !== 'active') ||
    (r.vehicles ?? []).some(v => v.suspended || v.verificationStatus !== 'approved');

  const orgOptions = [...new Set(items.flatMap(r => (r.memberships ?? []).map(m => m.orgName)))].sort();
  const roleOptions = [...new Set(items.flatMap(r => (r.memberships ?? []).map(m => m.role)))].sort();
  const vehicleTypeOptions = [...new Set(items.flatMap(r => (r.vehicles ?? []).map(v => v.vehicleType)))].sort();
  const query = search.trim().toLowerCase();

  const visibleItems = items
    .filter(r => {
      if (toggle === 'active' && r.status !== 'active') return false;
      if (toggle === 'needs_review' && !needsReview(r)) return false;
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;

      const mems = r.memberships ?? [];
      if (orgFilter === 'none' && mems.length > 0) return false;
      if (orgFilter !== 'all' && orgFilter !== 'none' && !mems.some(m => m.orgName === orgFilter)) return false;
      if (roleFilter !== 'all' && !mems.some(m => m.role === roleFilter)) return false;

      const vehs = r.vehicles ?? [];
      if (vehicleFilter === 'has_vehicle' && vehs.length === 0) return false;
      if (vehicleFilter === 'none' && vehs.length > 0) return false;
      if (vehicleFilter === 'issue' && !vehs.some(v => v.suspended || v.verificationStatus !== 'approved')) return false;
      if (
        vehicleFilter !== 'all' &&
        vehicleFilter !== 'has_vehicle' &&
        vehicleFilter !== 'none' &&
        vehicleFilter !== 'issue' &&
        !vehs.some(v => v.vehicleType === vehicleFilter)
      ) {
        return false;
      }

      const doc = r.documentSummary;
      if (docFilter === 'pending' && !(doc?.pending > 0)) return false;
      if (docFilter === 'rejected' && !(doc?.rejected > 0)) return false;
      if (docFilter === 'approved' && !(doc?.total > 0 && doc.approved === doc.total)) return false;
      if (docFilter === 'none' && (doc?.total ?? 0) > 0) return false;

      const totalWork = (r.jobSummary?.total ?? 0) + (r.tripSummary?.total ?? 0);
      const activeWork = (r.jobSummary?.active ?? 0) + (r.tripSummary?.active ?? 0);
      const completedWork = (r.jobSummary?.completed ?? 0) + (r.tripSummary?.completed ?? 0);
      if (workloadFilter === 'active' && activeWork === 0) return false;
      if (workloadFilter === 'completed' && completedWork === 0) return false;
      if (workloadFilter === 'none' && totalWork > 0) return false;

      if (query) {
        const haystack = [
          r.displayName,
          r.id,
          `#${r.id.slice(-6)}`,
          r.phone,
          r.email,
          r.username,
          r.deactivationReason,
          ...mems.flatMap(m => [m.orgName, m.role]),
          ...vehs.flatMap(v => [v.registrationNumber, v.vehicleType]),
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (sortBy === 'name_asc') return (a.displayName || '').localeCompare(b.displayName || '');
      if (sortBy === 'most_jobs') {
        const aw = (a.jobSummary?.total ?? 0) + (a.tripSummary?.total ?? 0);
        const bw = (b.jobSummary?.total ?? 0) + (b.tripSummary?.total ?? 0);
        return bw - aw;
      }
      const ta = a.createdAt ? Date.parse(a.createdAt) : 0;
      const tb = b.createdAt ? Date.parse(b.createdAt) : 0;
      return sortBy === 'oldest' ? ta - tb : tb - ta;
    });

  const hasActiveFilters =
    toggle !== 'all' ||
    Boolean(query) ||
    orgFilter !== 'all' ||
    roleFilter !== 'all' ||
    vehicleFilter !== 'all' ||
    docFilter !== 'all' ||
    workloadFilter !== 'all' ||
    statusFilter !== 'all' ||
    sortBy !== 'newest';

  const clearFilters = () => {
    setToggle('all');
    setSearch('');
    setOrgFilter('all');
    setRoleFilter('all');
    setVehicleFilter('all');
    setDocFilter('all');
    setWorkloadFilter('all');
    setStatusFilter('all');
    setSortBy('newest');
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Riders directory"
        subtitle="Inspect partner-provisioned riders, assigned vehicles, jobs, trips, and KYC documents"
        actions={
          <ToggleFilterGroup
            label="Filter riders"
            value={toggle}
            onChange={setToggle}
            options={[
              { key: 'all', label: 'All', count: items.length },
              { key: 'active', label: 'Active', count: items.filter(r => r.status === 'active').length },
              { key: 'needs_review', label: 'Needs review', count: items.filter(needsReview).length },
            ]}
          />
        }
      />
      {error && <div className="rounded-lg border border-hh-red/20 bg-hh-red-tint px-4 py-3 text-sm text-hh-bad">{error}</div>}

      <div className="space-y-3">
        <FilterBar
          search={search}
          onSearch={setSearch}
          placeholder="Search name, ID, phone, username, partner, vehicle"
        >
          <select value={orgFilter} onChange={e => setOrgFilter(e.target.value)} aria-label="Filter by partner" className={SELECT_CLS}>
            <option value="all">All partners</option>
            <option value="none">Unassigned</option>
            {orgOptions.map(org => <option key={org} value={org}>{org}</option>)}
          </select>

          {roleOptions.length > 0 && (
            <select value={roleFilter} onChange={e => setRoleFilter(e.target.value)} aria-label="Filter by role" className={SELECT_CLS}>
              <option value="all">All roles</option>
              {roleOptions.map(role => <option key={role} value={role}>{role}</option>)}
            </select>
          )}

          <select value={vehicleFilter} onChange={e => setVehicleFilter(e.target.value)} aria-label="Filter by vehicle" className={SELECT_CLS}>
            <option value="all">All vehicles</option>
            <option value="has_vehicle">Has vehicle</option>
            <option value="none">No vehicle</option>
            <option value="issue">Unverified / suspended</option>
            {vehicleTypeOptions.map(vt => <option key={vt} value={vt}>{vt.toUpperCase()}</option>)}
          </select>

          <select value={docFilter} onChange={e => setDocFilter(e.target.value)} aria-label="Filter by documents" className={SELECT_CLS}>
            <option value="all">All documents</option>
            <option value="pending">Has pending</option>
            <option value="rejected">Has rejected</option>
            <option value="approved">All approved</option>
            <option value="none">None uploaded</option>
          </select>

          <select value={workloadFilter} onChange={e => setWorkloadFilter(e.target.value)} aria-label="Filter by workload" className={SELECT_CLS}>
            <option value="all">All workload</option>
            <option value="active">Active jobs/trips</option>
            <option value="completed">Has completed</option>
            <option value="none">No jobs/trips</option>
          </select>

          <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} aria-label="Filter by status" className={SELECT_CLS}>
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
            <option value="deactivated">Deactivated</option>
          </select>

          <select
            value={sortBy}
            onChange={e => setSortBy(e.target.value as typeof sortBy)}
            aria-label="Sort riders"
            className={SELECT_CLS}
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="name_asc">Name A–Z</option>
            <option value="most_jobs">Most jobs</option>
          </select>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="h-9 rounded-lg border border-hh-line px-3 text-xs font-medium text-hh-sub hover:text-hh-ink cursor-pointer whitespace-nowrap"
            >
              Clear filters
            </button>
          )}

          <span className="ml-auto text-xs tabular-nums text-hh-sub whitespace-nowrap">
            {visibleItems.length} of {items.length}
          </span>
        </FilterBar>

        <div className="rounded-xl border border-hh-line bg-hh-surface overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-hh-line bg-hh-bg text-xs text-hh-sub">
              <tr>
                <th className="px-4 py-3 whitespace-nowrap">Rider</th>
                <th className="px-4 py-3 whitespace-nowrap">Contact</th>
                <th className="px-4 py-3 whitespace-nowrap">Partner / Role</th>
                <th className="px-4 py-3 whitespace-nowrap">Vehicles</th>
                <th className="px-4 py-3 whitespace-nowrap">Jobs & trips</th>
                <th className="px-4 py-3 whitespace-nowrap">Documents</th>
                <th className="px-4 py-3 whitespace-nowrap">Status</th>
                <th className="px-4 py-3 whitespace-nowrap">Joined</th>
              </tr>
            </thead>
            <tbody>
              {visibleItems.length === 0 ? (
                <tr>
                  <td className="px-4 py-4 text-hh-sub" colSpan={8}>
                    {items.length === 0 ? 'No rider accounts found in database.' : 'No riders match this filter.'}
                  </td>
                </tr>
              ) : visibleItems.map(r => {
                const contact = [r.phone, r.email, r.username].filter(Boolean).join(' · ');
                const job = r.jobSummary;
                const trip = r.tripSummary;
                const doc = r.documentSummary;

                return (
                  <tr key={r.id} className="border-b border-hh-line last:border-0 hover:bg-hh-bg/40 align-top">
                    <td className="px-4 py-3">
                      <div className="font-medium text-hh-ink">{r.displayName || '—'}</div>
                      <div className="mt-0.5 text-xs tabular-nums text-hh-sub">#{r.id.slice(-6)}</div>
                    </td>
                    <td className="px-4 py-3 text-xs tabular-nums text-hh-sub">{contact || '—'}</td>
                    <td className="px-4 py-3 text-xs">
                      {r.memberships?.length ? (
                        <div className="space-y-1.5">
                          {r.memberships.map(m => (
                            <div key={`${m.organizationId}-${m.role}`}>
                              <div className="font-medium text-hh-ink">{m.orgName}</div>
                              <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-hh-sub">
                                <span className="capitalize">{m.role.replace(/_/g, ' ')}</span>
                                {m.branchCount > 0 && (
                                  <span className="tabular-nums">· {m.branchCount} {m.branchCount === 1 ? 'branch' : 'branches'}</span>
                                )}
                                {m.status !== 'active' && (
                                  <StatusBadge label={m.status} tone={m.status === 'invited' ? 'warn' : 'bad'} />
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <span className="text-hh-sub">Unassigned</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {r.vehicles?.length ? (
                        <div className="flex flex-wrap gap-1.5">
                          {r.vehicles.map(v => (
                            <StatusBadge
                              key={v.id}
                              label={`${v.registrationNumber} · ${v.vehicleType.toUpperCase()}`}
                              tone={v.suspended || v.verificationStatus === 'rejected' ? 'bad' : v.verificationStatus === 'approved' ? 'good' : 'warn'}
                              liveDot={v.active && !v.suspended}
                            />
                          ))}
                        </div>
                      ) : (
                        <span className="text-xs text-hh-sub">None assigned</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {job?.total > 0 || trip?.total > 0 ? (
                        <div className="space-y-0.5 tabular-nums">
                          {job?.total > 0 && (
                            <div className="text-hh-ink">
                              {job.total} {job.total === 1 ? 'job' : 'jobs'}
                              {job.active > 0 && <span className="text-hh-link"> · {job.active} active</span>}
                              {job.completed > 0 && <span className="text-hh-good"> · {job.completed} done</span>}
                            </div>
                          )}
                          {trip?.total > 0 && (
                            <div className="text-hh-sub">
                              {trip.total} {trip.total === 1 ? 'trip' : 'trips'}
                              {trip.active > 0 && <span className="text-hh-link"> · {trip.active} active</span>}
                              {trip.completed > 0 && <span className="text-hh-good"> · {trip.completed} done</span>}
                            </div>
                          )}
                          {job?.codCollectedMinor > 0 && (
                            <div className="text-hh-sub">COD: {formatInr(job.codCollectedMinor / 100)}</div>
                          )}
                        </div>
                      ) : (
                        <span className="text-hh-sub">No activity</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {doc?.total ? (
                        <>
                          <div className="font-medium tabular-nums text-hh-ink">
                            {doc.approved}/{doc.total} approved
                          </div>
                          {(doc.pending > 0 || doc.rejected > 0) && (
                            <div className="mt-0.5 flex flex-wrap gap-x-2 tabular-nums">
                              {doc.pending > 0 && <span className="text-hh-amber">{doc.pending} pending</span>}
                              {doc.rejected > 0 && <span className="text-hh-bad">{doc.rejected} rejected</span>}
                            </div>
                          )}
                        </>
                      ) : (
                        <span className="text-hh-sub">None uploaded</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge label={r.status} tone={accountStatusTone(r.status)} />
                      {r.deactivationReason && (
                        <div className="mt-1 max-w-[160px] truncate text-xs text-hh-sub" title={r.deactivationReason}>
                          {r.deactivationReason}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs tabular-nums text-hh-sub whitespace-nowrap">
                      {formatShortDate(r.createdAt)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function LiveConciergeView() {
  const [items, setItems] = useState<AdminCaseItem[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchAdminCases()
      .then(r => setItems(r.items.filter(c => c.kind === 'concierge')))
      .catch(e => setError(errMsg(e)));
  }, []);

  return (
    <div className="space-y-4">
      <PageHeader title="Care concierge" subtitle="Live concierge cases from MongoDB" />
      {error && <div className="rounded-lg border border-hh-red/20 bg-hh-red-tint px-4 py-3 text-sm text-hh-bad">{error}</div>}
      <div className="rounded-xl border border-hh-line bg-hh-surface overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-hh-line bg-hh-bg text-xs text-hh-sub">
            <tr><th className="px-4 py-3">Subject</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Booking</th></tr>
          </thead>
          <tbody>
            {items.length === 0 ? (
              <tr><td className="px-4 py-4 text-hh-sub" colSpan={3}>No concierge requests yet.</td></tr>
            ) : items.map(c => (
              <tr key={c.id} className="border-b border-hh-line last:border-0">
                <td className="px-4 py-3 font-medium text-hh-ink">{c.subject}</td>
                <td className="px-4 py-3"><StatusBadge label={c.status} tone="info" /></td>
                <td className="px-4 py-3 tabular-nums text-hh-sub">{c.bookingId ? c.bookingId.slice(-6) : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function LiveTripsView() {
  const [items, setItems] = useState<AdminTripItem[]>([]);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');

  const load = () => {
    setError('');
    fetchAdminTrips().then(r => setItems(r.items)).catch(e => setError(errMsg(e)));
  };
  useEffect(load, []);

  const approveFare = async (trip: AdminTripItem) => {
    setError('');
    setMsg('');
    try {
      const target = trip.finalFareMinor ?? trip.fareEstimateMinor;
      await reviewAdminTripFare(trip.id, target, 'Approved via admin panel');
      setMsg(`Approved fare ${formatInr(target / 100)} for trip ${trip.id.slice(-6)}`);
      load();
    } catch (e) {
      setError(errMsg(e));
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader title="Live ambulance trips" subtitle="Live ambulance dispatch records from MongoDB" />
      {error && <div className="rounded-lg border border-hh-red/20 bg-hh-red-tint px-4 py-3 text-sm text-hh-bad">{error}</div>}
      {msg && <div className="rounded-lg border border-hh-green/20 bg-hh-green-tint px-4 py-3 text-sm text-hh-good">{msg}</div>}
      <div className="rounded-xl border border-hh-line bg-hh-surface overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-hh-line bg-hh-bg text-xs text-hh-sub">
            <tr><th className="px-4 py-3">Kind</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Estimate</th><th className="px-4 py-3">Final fare</th><th className="px-4 py-3">Fare status</th><th className="px-4 py-3">Action</th></tr>
          </thead>
          <tbody>
            {items.length === 0 ? (
              <tr><td className="px-4 py-4 text-hh-sub" colSpan={6}>No ambulance trips yet.</td></tr>
            ) : items.map(t => (
              <tr key={t.id} className="border-b border-hh-line last:border-0">
                <td className="px-4 py-3 font-medium text-hh-ink">{t.requestKind}</td>
                <td className="px-4 py-3"><StatusBadge label={t.status} tone="info" /></td>
                <td className="px-4 py-3 tabular-nums">{formatInr(t.fareEstimateMinor / 100)}</td>
                <td className="px-4 py-3 tabular-nums">{t.finalFareMinor !== null ? formatInr(t.finalFareMinor / 100) : '—'}</td>
                <td className="px-4 py-3"><StatusBadge label={t.fareStatus} tone={t.fareStatus === 'approved' ? 'good' : 'warn'} /></td>
                <td className="px-4 py-3">
                  {t.fareStatus === 'pending_review' && (
                    <button type="button" onClick={() => void approveFare(t)} className="text-xs font-medium text-hh-link cursor-pointer">
                      Approve fare
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function LiveEscalationsView() {
  const [items, setItems] = useState<AdminSosItem[]>([]);
  const [error, setError] = useState('');

  const load = () => {
    setError('');
    fetchAdminSos().then(r => setItems(r.items)).catch(e => setError(errMsg(e)));
  };
  useEffect(load, []);

  const escalate = async (id: string) => {
    try {
      await escalateAdminSos(id, 'Escalated from admin panel');
      load();
    } catch (e) {
      setError(errMsg(e));
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader title="Escalations & SOS" subtitle="Live SOS incidents from MongoDB" />
      {error && <div className="rounded-lg border border-hh-red/20 bg-hh-red-tint px-4 py-3 text-sm text-hh-bad">{error}</div>}
      <div className="rounded-xl border border-hh-line bg-hh-surface overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-hh-line bg-hh-bg text-xs text-hh-sub">
            <tr><th className="px-4 py-3">Incident</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Recipients</th><th className="px-4 py-3">Created</th><th className="px-4 py-3">Action</th></tr>
          </thead>
          <tbody>
            {items.length === 0 ? (
              <tr><td className="px-4 py-4 text-hh-sub" colSpan={5}>No SOS incidents recorded.</td></tr>
            ) : items.map(i => (
              <tr key={i.id} className="border-b border-hh-line last:border-0">
                <td className="px-4 py-3 tabular-nums font-medium text-hh-ink">{i.id.slice(-6)}</td>
                <td className="px-4 py-3"><StatusBadge label={i.status} tone={i.status === 'open' ? 'bad' : 'info'} /></td>
                <td className="px-4 py-3 tabular-nums">{i.recipientCount}</td>
                <td className="px-4 py-3 tabular-nums text-hh-sub">{i.createdAt}</td>
                <td className="px-4 py-3">
                  {i.status === 'open' && (
                    <button type="button" onClick={() => void escalate(i.id)} className="text-xs font-medium text-hh-bad cursor-pointer">
                      Escalate
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function LiveEmptyDirectoryView({ title }: { title: string }) {
  return (
    <div className="space-y-4">
      <PageHeader title={title} subtitle="Server mode — sample demo rows are disabled" />
      <div className="rounded-xl border border-hh-line bg-hh-surface p-6 text-sm text-hh-sub">
        Live directory endpoint is not populated yet; no sample data is shown when connected to the backend API.
      </div>
    </div>
  );
}

export function LiveSettingsView() {
  const [pricing, setPricing] = useState<Array<Record<string, unknown>>>([]);
  const [cancellation, setCancellation] = useState<Array<Record<string, unknown>>>([]);
  const [cod, setCod] = useState<Array<Record<string, unknown>>>([]);
  const [failed, setFailed] = useState<AdminFailedOutboxItem[]>([]);
  const [error, setError] = useState('');
  const [category, setCategory] = useState('doctor');
  const [feeMinor, setFeeMinor] = useState('0');
  const [taxBps, setTaxBps] = useState('0');
  const [cutoffMin, setCutoffMin] = useState('120');
  const [codLimitMinor, setCodLimitMinor] = useState('0');

  const load = () => {
    setError('');
    Promise.all([
      fetchAdminPolicies('pricing'),
      fetchAdminPolicies('cancellation'),
      fetchAdminPolicies('cod'),
      fetchFailedOutbox(),
    ])
      .then(([p, c, d, f]) => {
        setPricing(p.items);
        setCancellation(c.items);
        setCod(d.items);
        setFailed(f.items);
      })
      .catch(e => setError(errMsg(e)));
  };
  useEffect(load, []);

  const savePricing = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await createAdminPricingPolicy({
        category,
        platformFeeMinor: Number(feeMinor) || 0,
        platformFeeBps: 0,
        deliveryFeeMinor: 0,
        taxBps: Number(taxBps) || 0,
      });
      load();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  const saveCancellation = async () => {
    try {
      await createAdminCancellationPolicy({
        category,
        cutoffMinutesBeforeStart: Number(cutoffMin) || 0,
        refundPercentBeforeCutoff: 100,
        refundPercentAfterCutoff: 0,
      });
      load();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  const saveCod = async () => {
    try {
      const limit = Number(codLimitMinor);
      await createAdminCodPolicy({
        category,
        enabled: limit > 0,
        maxExposureMinor: limit > 0 ? limit : null,
      });
      load();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  const retryEvent = async (eventId: string) => {
    try {
      await retryFailedOutbox(eventId);
      load();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Policies & worker queue" subtitle="Versioned pricing, cancellation, COD policies, and failed outbox recovery" />
      {error && <div className="rounded-lg border border-hh-red/20 bg-hh-red-tint px-4 py-3 text-sm text-hh-bad">{error}</div>}
      <form onSubmit={savePricing} className="grid gap-3 rounded-xl border border-hh-line bg-hh-surface p-4 sm:grid-cols-6">
        <select value={category} onChange={e => setCategory(e.target.value)} className="h-9 rounded-lg border border-hh-line bg-hh-bg px-3 text-sm">
          <option value="doctor">doctor</option>
          <option value="pharmacy">pharmacy</option>
          <option value="laboratory">laboratory</option>
          <option value="ambulance">ambulance</option>
        </select>
        <input type="number" min={0} value={feeMinor} onChange={e => setFeeMinor(e.target.value)} placeholder="Platform fee (paise)" className="h-9 rounded-lg border border-hh-line bg-hh-bg px-3 text-sm" />
        <input type="number" min={0} max={10000} value={taxBps} onChange={e => setTaxBps(e.target.value)} placeholder="Tax (bps)" className="h-9 rounded-lg border border-hh-line bg-hh-bg px-3 text-sm" />
        <button type="submit" className="h-9 rounded-lg bg-hh-primary px-3 text-xs font-medium text-white cursor-pointer">Save pricing</button>
        <div className="flex gap-2">
          <input type="number" min={0} value={cutoffMin} onChange={e => setCutoffMin(e.target.value)} placeholder="Cutoff min" className="h-9 w-24 rounded-lg border border-hh-line bg-hh-bg px-2 text-sm" />
          <button type="button" onClick={() => void saveCancellation()} className="h-9 rounded-lg border border-hh-line px-2 text-xs cursor-pointer">Save cancel</button>
        </div>
        <div className="flex gap-2">
          <input type="number" min={0} value={codLimitMinor} onChange={e => setCodLimitMinor(e.target.value)} placeholder="COD limit" className="h-9 w-24 rounded-lg border border-hh-line bg-hh-bg px-2 text-sm" />
          <button type="button" onClick={() => void saveCod()} className="h-9 rounded-lg border border-hh-line px-2 text-xs cursor-pointer">Save COD</button>
        </div>
      </form>
      <div className="rounded-xl border border-hh-line bg-hh-surface p-4 space-y-2">
        <h2 className="text-sm font-semibold text-hh-ink">Active pricing policy versions ({pricing.length})</h2>
        {pricing.length === 0 ? <p className="text-sm text-hh-sub">No pricing policies configured yet.</p> : (
          <div className="grid gap-2 sm:grid-cols-2">
            {pricing.map((p, idx) => (
              <div key={String(p._id ?? idx)} className="rounded-lg bg-hh-bg px-3 py-2 text-xs tabular-nums text-hh-ink">
                {String(p.category)} v{String(p.version)} · fee {String(p.platformFeeMinor)}p · tax {String(p.taxBps)}bps
              </div>
            ))}
          </div>
        )}
        <h2 className="pt-2 text-sm font-semibold text-hh-ink">Cancellation policy versions ({cancellation.length})</h2>
        {cancellation.length === 0 ? <p className="text-sm text-hh-sub">No cancellation policies configured yet.</p> : (
          <div className="grid gap-2 sm:grid-cols-2">
            {cancellation.map((c, idx) => (
              <div key={String(c._id ?? idx)} className="rounded-lg bg-hh-bg px-3 py-2 text-xs tabular-nums text-hh-ink">
                {String(c.category)} v{String(c.version)} · cutoff {String(c.cutoffMinutesBeforeStart)}m · before {String(c.refundPercentBeforeCutoff)}%
              </div>
            ))}
          </div>
        )}
        <h2 className="pt-2 text-sm font-semibold text-hh-ink">COD policy versions ({cod.length})</h2>
        {cod.length === 0 ? <p className="text-sm text-hh-sub">No COD policies configured yet.</p> : (
          <div className="grid gap-2 sm:grid-cols-2">
            {cod.map((d, idx) => (
              <div key={String(d._id ?? idx)} className="rounded-lg bg-hh-bg px-3 py-2 text-xs tabular-nums text-hh-ink">
                {String(d.category)} v{String(d.version)} · {d.enabled ? `max ${String(d.maxExposureMinor ?? 'unlimited')}p` : 'disabled'}
              </div>
            ))}
          </div>
        )}
      </div>
      <div className="rounded-xl border border-hh-line bg-hh-surface overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-hh-line bg-hh-bg text-xs text-hh-sub">
            <tr><th className="px-4 py-3">Event ID</th><th className="px-4 py-3">Type</th><th className="px-4 py-3">Attempts</th><th className="px-4 py-3">Error</th><th className="px-4 py-3">Action</th></tr>
          </thead>
          <tbody>
            {failed.length === 0 ? (
              <tr><td className="px-4 py-4 text-hh-sub" colSpan={5}>No dead-lettered outbox events.</td></tr>
            ) : failed.map(f => (
              <tr key={f.eventId} className="border-b border-hh-line last:border-0">
                <td className="px-4 py-3 tabular-nums text-hh-sub">{f.eventId.slice(0, 10)}</td>
                <td className="px-4 py-3 font-medium text-hh-ink">{f.type}</td>
                <td className="px-4 py-3 tabular-nums">{f.attempts}</td>
                <td className="px-4 py-3 text-hh-bad">{f.lastError ?? '—'}</td>
                <td className="px-4 py-3"><button type="button" onClick={() => void retryEvent(f.eventId)} className="text-xs font-medium text-hh-link cursor-pointer">Retry</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
