import { useEffect, useState, type FormEvent } from 'react';
import {
  ApiError,
  createAdminStaff,
  deactivateAdminStaff,
  fetchAdminAudit,
  fetchAdminBookings,
  fetchAdminReconciliation,
  fetchAdminStaff,
  fetchAdminSummary,
  fetchAdminVerificationQueue,
  reviewAdminDocument,
  type AdminAuditItem,
  type AdminBookingItem,
  type AdminReconciliationResponse,
  type AdminSummaryResponse,
  type AdminVerificationItem,
  type SessionAccount,
} from '../../lib/api';
import { PageHeader, StatCard, StatusBadge, formatInr } from '../components/ui';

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
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const ctrl = new AbortController();
    fetchAdminBookings(ctrl.signal)
      .then(res => setItems(res.items))
      .catch(e => {
        if (!ctrl.signal.aborted) setError(errMsg(e));
      })
      .finally(() => setLoading(false));
    return () => ctrl.abort();
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader title="Bookings" subtitle="Live bookings from server" />
      {error && (
        <div className="rounded-lg border border-hh-red/20 bg-hh-red-tint px-4 py-3 text-sm text-hh-bad">{error}</div>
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
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td className="px-4 py-4 text-hh-sub" colSpan={5}>Loading...</td></tr>
            ) : items.length === 0 ? (
              <tr><td className="px-4 py-4 text-hh-sub" colSpan={5}>No bookings found.</td></tr>
            ) : (
              items.map(b => (
                <tr key={b.id} className="border-b border-hh-line last:border-0">
                  <td className="px-4 py-3 font-medium text-hh-ink tabular-nums">{b.displayRef}</td>
                  <td className="px-4 py-3 text-hh-sub">{b.category}</td>
                  <td className="px-4 py-3"><StatusBadge label={b.status} tone="info" /></td>
                  <td className="px-4 py-3"><StatusBadge label={b.paymentStatus} tone="warn" /></td>
                  <td className="px-4 py-3 tabular-nums text-hh-ink">{formatInr(b.totalMinor / 100)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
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
