import { Check, Lock, RefreshCw, XCircle } from 'lucide-react';
import { useState } from 'react';
import { DataTable, FilterBar, PageHeader, ReasonModal, SplitDrawer, StatusBadge, formatInr, type Column } from '../components/ui';
import { useAdmin } from '../store/adminStore';
import type { Booking } from '../types';

export function BookingsPage() {
  const { state, updateState, logAction } = useAdmin();
  const [search, setSearch] = useState('');
  const [kindFilter, setKindFilter] = useState('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [revealedBookingIds, setRevealedBookingIds] = useState<Record<string, boolean>>({});
  const [reasonTarget, setReasonTarget] = useState<Booking | null>(null);
  const [reassignRider, setReassignRider] = useState('');

  const filtered = state.bookings.filter(b => {
    if (kindFilter !== 'all' && b.kind !== kindFilter) return false;
    if (search && !`${b.id} ${b.title} ${b.patientName} ${b.providerName}`.toLowerCase().includes(search.toLowerCase())) {
      return false;
    }
    return true;
  });

  const selected = state.bookings.find(b => b.id === selectedId) ?? null;

  const cancelBooking = (b: Booking) => {
    updateState(prev => ({
      ...prev,
      bookings: prev.bookings.map(item =>
        item.id === b.id ? { ...item, status: 'cancelled', refundAmount: item.paidAmount } : item,
      ),
    }));
    logAction('Cancelled booking on behalf of user/partner', `${b.id} (Refund ${formatInr(b.paidAmount)})`);
  };

  const handleReassign = (b: Booking) => {
    if (!reassignRider.trim()) return;
    updateState(prev => ({
      ...prev,
      bookings: prev.bookings.map(item => (item.id === b.id ? { ...item, riderName: reassignRider.trim() } : item)),
    }));
    logAction('Reassigned rider/staff', `${b.id} -> ${reassignRider.trim()}`);
    setReassignRider('');
  };

  const cols: Column<Booking>[] = [
    {
      key: 'id',
      header: 'Booking',
      render: r => (
        <div>
          <div className="font-medium tabular-nums text-hh-ink">{r.id}</div>
          <div className="text-xs text-hh-sub">{r.title}</div>
        </div>
      ),
    },
    {
      key: 'kind',
      header: 'Service',
      render: r => <StatusBadge label={r.kind} tone="info" />,
    },
    {
      key: 'parties',
      header: 'Patient / Provider',
      render: r => (
        <div>
          <div className="text-sm text-hh-ink">{r.patientName}</div>
          <div className="text-xs text-hh-sub">{r.providerName}</div>
        </div>
      ),
    },
    {
      key: 'amount',
      header: 'Amount',
      align: 'right',
      render: r => formatInr(r.amount),
    },
    {
      key: 'status',
      header: 'Status',
      render: r => (
        <div className="flex items-center gap-1.5">
          <StatusBadge
            label={r.status}
            tone={r.status === 'completed' ? 'good' : r.status === 'active' ? 'info' : r.status === 'confirmed' ? 'neutral' : 'bad'}
          />
          {r.disputed && <StatusBadge label="Disputed" tone="warn" />}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Bookings & operations"
        subtitle="Inspect status history, 4-digit OTP handshakes, payments, and reassign or cancel orders"
      />
      <FilterBar search={search} onSearch={setSearch}>
        <select
          value={kindFilter}
          onChange={e => setKindFilter(e.target.value)}
          className="h-9 rounded-lg border border-hh-line bg-hh-surface px-2.5 text-sm text-hh-ink"
          aria-label="Filter by booking kind"
        >
          <option value="all">All 9 service kinds</option>
          <option value="doctor">Doctor</option>
          <option value="medicine">Medicine</option>
          <option value="lab">Lab</option>
          <option value="ambulance">Ambulance</option>
          <option value="camp">Camp</option>
          <option value="service">Custom service</option>
          <option value="blood">Blood</option>
          <option value="policy">Mediclaim</option>
          <option value="resale">Resale</option>
        </select>
      </FilterBar>

      <DataTable rows={filtered} columns={cols} rowKey={r => r.id} onRowClick={r => setSelectedId(r.id)} />

      <SplitDrawer
        open={Boolean(selected)}
        onClose={() => setSelectedId(null)}
        title={selected ? `${selected.id} — ${selected.title}` : ''}
        subtitle={selected ? `${selected.patientName} (${selected.patientPhone}) · ${selected.district}` : ''}
      >
        {selected && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-lg border border-hh-line bg-hh-bg p-3">
                <div className="text-xs text-hh-sub">Payment ({selected.paymentMode})</div>
                <div className="mt-1 font-medium tabular-nums text-hh-ink">
                  {formatInr(selected.amount)} (Paid {formatInr(selected.paidAmount)})
                </div>
              </div>
              <div className="rounded-lg border border-hh-line bg-hh-bg p-3">
                <div className="text-xs text-hh-sub">Assigned rider / staff</div>
                <div className="mt-1 font-medium text-hh-ink">{selected.riderName ?? 'Not assigned'}</div>
              </div>
            </div>

            <div className="rounded-xl border border-hh-line bg-hh-bg p-4 space-y-2.5">
              <div className="text-xs font-medium text-hh-sub">4-digit OTP handshake events</div>
              {selected.otpEvents.map(otp => (
                <div key={otp.label} className="flex items-center justify-between text-xs">
                  <span className="text-hh-ink">{otp.label}</span>
                  <span className="tabular-nums font-medium text-hh-link">
                    Code {otp.code} · {otp.verifiedAt ? `Verified ${otp.verifiedAt}` : 'Pending'}
                  </span>
                </div>
              ))}
            </div>

            <div className="rounded-xl border border-hh-line bg-hh-bg p-4 space-y-2">
              <div className="text-xs font-medium text-hh-sub">Step timeline</div>
              {selected.steps.map(step => (
                <div key={step.label} className="flex items-center gap-2 text-xs">
                  <span
                    className={`flex h-4 w-4 items-center justify-center rounded-full ${
                      step.done ? 'bg-hh-green text-white' : 'border border-hh-line bg-hh-surface'
                    }`}
                  >
                    {step.done && <Check className="h-3 w-3" strokeWidth={2} />}
                  </span>
                  <span className={step.done ? 'text-hh-ink' : 'text-hh-sub'}>{step.label}</span>
                </div>
              ))}
            </div>

            {selected.hasHealthRecord && (
              <div className="rounded-xl border border-hh-line bg-hh-bg p-4 space-y-2">
                <div className="text-xs font-medium text-hh-sub">Attached prescription / clinical note (A5)</div>
                {revealedBookingIds[selected.id] ? (
                  <p className="text-xs text-hh-ink">{selected.healthRecordText}</p>
                ) : (
                  <button
                    type="button"
                    onClick={() => setReasonTarget(selected)}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-hh-line bg-hh-surface px-3 text-xs font-medium text-hh-link cursor-pointer"
                  >
                    <Lock className="h-3.5 w-3.5" strokeWidth={1.5} />
                    Reveal clinical note (logs reason)
                  </button>
                )}
              </div>
            )}

            <div className="rounded-xl border border-hh-line bg-hh-bg p-4 space-y-3">
              <div className="text-xs font-medium text-hh-sub">Operations actions (E4)</div>
              <div className="flex gap-2">
                <select
                  value={reassignRider}
                  onChange={e => setReassignRider(e.target.value)}
                  className="h-8 flex-1 rounded-lg border border-hh-line bg-hh-surface px-2.5 text-xs text-hh-ink"
                  aria-label="Select rider to reassign"
                >
                  <option value="">Choose rider to reassign</option>
                  {state.riders.map(r => (
                    <option key={r.id} value={r.name}>
                      {r.name} ({r.role})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => handleReassign(selected)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-hh-primary px-3 text-xs font-medium text-white cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.5} />
                  Reassign
                </button>
              </div>
              {selected.status !== 'cancelled' && (
                <button
                  type="button"
                  onClick={() => cancelBooking(selected)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-hh-red/30 bg-hh-red-tint px-3 text-xs font-medium text-hh-bad cursor-pointer"
                >
                  <XCircle className="h-3.5 w-3.5" strokeWidth={1.5} />
                  Cancel booking & trigger refund
                </button>
              )}
            </div>
          </div>
        )}
      </SplitDrawer>

      <ReasonModal
        open={Boolean(reasonTarget)}
        title={`View medical record on ${reasonTarget?.id ?? ''}`}
        description="Health records are hidden by default. Your reason is recorded in the staff audit log."
        onCancel={() => setReasonTarget(null)}
        onConfirm={reason => {
          if (!reasonTarget) return;
          logAction('Viewed booking prescription/note', reasonTarget.id, reason, true);
          setRevealedBookingIds(prev => ({ ...prev, [reasonTarget.id]: true }));
          setReasonTarget(null);
        }}
      />
    </div>
  );
}
