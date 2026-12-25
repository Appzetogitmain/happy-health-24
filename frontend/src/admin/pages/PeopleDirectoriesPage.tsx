import { Ban, Lock, PauseCircle, PlayCircle } from 'lucide-react';
import { useState } from 'react';
import { DataTable, FilterBar, PageHeader, ReasonModal, SplitDrawer, StatusBadge, formatInr, type Column } from '../components/ui';
import { useAdmin } from '../store/adminStore';
import type { Partner, PatientUser, Rider } from '../types';

export function PartnersPage() {
  const { state, updateState, logAction } = useAdmin();
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const filtered = state.partners.filter(p => {
    if (catFilter !== 'all' && p.category !== catFilter) return false;
    if (search && !`${p.businessName} ${p.ownerName} ${p.code} ${p.city}`.toLowerCase().includes(search.toLowerCase())) {
      return false;
    }
    return true;
  });

  const selected = state.partners.find(p => p.id === selectedId) ?? null;

  const setPartnerStatus = (p: Partner, status: Partner['status'], forfeitPayouts = false) => {
    updateState(prev => ({
      ...prev,
      partners: prev.partners.map(item =>
        item.id === p.id
          ? {
              ...item,
              status,
              listingVisible: status === 'approved',
              forfeitedPayout: forfeitPayouts ? item.forfeitedPayout + item.pendingPayout : item.forfeitedPayout,
              pendingPayout: forfeitPayouts ? 0 : item.pendingPayout,
            }
          : item,
      ),
    }));
    logAction(
      forfeitPayouts ? 'Blacklisted partner & forfeited payouts' : `Updated partner status to ${status}`,
      `${p.businessName} (${p.code})`,
    );
  };

  const cols: Column<Partner>[] = [
    {
      key: 'business',
      header: 'Partner',
      render: r => (
        <div>
          <div className="font-medium text-hh-ink">{r.businessName}</div>
          <div className="text-xs text-hh-sub">{r.ownerName} · {r.code}</div>
        </div>
      ),
    },
    { key: 'category', header: 'Category', render: r => <span className="capitalize">{r.category}</span> },
    { key: 'city', header: 'Location', render: r => `${r.city}, ${r.state}` },
    {
      key: 'payout',
      header: 'Pending payout',
      align: 'right',
      render: r => formatInr(r.pendingPayout),
    },
    {
      key: 'status',
      header: 'Status',
      render: r => (
        <StatusBadge
          label={r.status}
          tone={r.status === 'approved' ? 'good' : r.status === 'pending' ? 'info' : r.status === 'paused' || r.status === 'hidden' ? 'warn' : 'bad'}
        />
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Partners"
        subtitle="Manage provider listings, branches, compliance visibility, and blacklisting"
      />
      <FilterBar search={search} onSearch={setSearch}>
        <select
          value={catFilter}
          onChange={e => setCatFilter(e.target.value)}
          className="h-9 rounded-lg border border-hh-line bg-hh-surface px-2.5 text-sm text-hh-ink"
          aria-label="Filter by category"
        >
          <option value="all">All categories</option>
          <option value="doctor">Doctor</option>
          <option value="pharmacy">Pharmacy</option>
          <option value="laboratory">Laboratory</option>
          <option value="ambulance">Ambulance</option>
        </select>
      </FilterBar>

      <DataTable rows={filtered} columns={cols} rowKey={r => r.id} onRowClick={r => setSelectedId(r.id)} />

      <SplitDrawer open={Boolean(selected)} onClose={() => setSelectedId(null)} title={selected?.businessName ?? ''} subtitle={selected ? `${selected.ownerName} · ${selected.phone}` : ''}>
        {selected && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-lg border border-hh-line bg-hh-bg p-3">
                <div className="text-xs text-hh-sub">Branches ({selected.branches.length})</div>
                <div className="mt-1 font-medium text-hh-ink">{selected.branches.join(', ')}</div>
              </div>
              <div className="rounded-lg border border-hh-line bg-hh-bg p-3">
                <div className="text-xs text-hh-sub">Acceptance / Rating</div>
                <div className="mt-1 font-medium tabular-nums text-hh-ink">{selected.acceptanceRate}% · {selected.rating}★</div>
              </div>
            </div>

            <div className="rounded-xl border border-hh-line bg-hh-bg p-4 space-y-3">
              <div className="text-xs font-medium text-hh-sub">Listing & compliance controls (C8, C9)</div>
              <div className="flex flex-wrap gap-2">
                {selected.status !== 'approved' && (
                  <button
                    type="button"
                    onClick={() => setPartnerStatus(selected, 'approved')}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-hh-primary px-3 text-xs font-medium text-white cursor-pointer"
                  >
                    <PlayCircle className="h-3.5 w-3.5" strokeWidth={1.5} />
                    Restore listing
                  </button>
                )}
                {selected.status === 'approved' && (
                  <button
                    type="button"
                    onClick={() => setPartnerStatus(selected, 'paused')}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-hh-line bg-hh-surface px-3 text-xs font-medium text-hh-amber cursor-pointer"
                  >
                    <PauseCircle className="h-3.5 w-3.5" strokeWidth={1.5} />
                    Pause listing
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setPartnerStatus(selected, 'blacklisted', true)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-hh-red px-3 text-xs font-medium text-white cursor-pointer"
                >
                  <Ban className="h-3.5 w-3.5" strokeWidth={1.5} />
                  Blacklist & forfeit ({formatInr(selected.pendingPayout)})
                </button>
              </div>
            </div>
          </div>
        )}
      </SplitDrawer>
    </div>
  );
}

export function RidersPage() {
  const { state, updateState, logAction } = useAdmin();
  const [search, setSearch] = useState('');

  const filtered = state.riders.filter(r =>
    `${r.name} ${r.partnerCode} ${r.partnerName} ${r.vehiclePlate ?? ''}`.toLowerCase().includes(search.toLowerCase()),
  );

  const toggleBlock = (rider: Rider) => {
    const next = rider.status === 'blocked' ? 'approved' : 'blocked';
    updateState(prev => ({
      ...prev,
      riders: prev.riders.map(r => (r.id === rider.id ? { ...r, status: next, online: next === 'approved' ? r.online : false } : r)),
    }));
    logAction(next === 'blocked' ? 'Blocked rider' : 'Unblocked rider', rider.name);
  };

  const cols: Column<Rider>[] = [
    {
      key: 'name',
      header: 'Rider / field staff',
      render: r => (
        <div>
          <div className="font-medium text-hh-ink">{r.name}</div>
          <div className="text-xs text-hh-sub">{r.role} · {r.partnerName} ({r.partnerCode})</div>
        </div>
      ),
    },
    {
      key: 'vehicle',
      header: 'Vehicle',
      render: r => r.vehiclePlate ? <span className="text-xs tabular-nums">{r.vehiclePlate} ({r.vehicleModel})</span> : <span className="text-xs text-hh-sub">On foot / Clinic</span>,
    },
    {
      key: 'cash',
      header: 'COD held',
      align: 'right',
      render: r => (
        <span className={r.cashBlocked ? 'text-hh-bad font-medium' : ''}>
          {formatInr(r.cashHeld)} {r.cashBlocked ? '(Blocked)' : ''}
        </span>
      ),
    },
    {
      key: 'duty',
      header: 'Duty',
      render: r => <StatusBadge label={r.online ? 'Online' : 'Offline'} tone={r.online ? 'good' : 'neutral'} liveDot={r.online} />,
    },
    {
      key: 'status',
      header: 'Compliance',
      render: r => (
        <StatusBadge
          label={r.status}
          tone={r.status === 'approved' ? 'good' : r.status === 'pending' ? 'info' : 'bad'}
        />
      ),
    },
    {
      key: 'action',
      header: 'Action',
      align: 'right',
      render: r => (
        <button
          type="button"
          onClick={() => toggleBlock(r)}
          className="h-8 rounded-lg border border-hh-line px-2.5 text-xs font-medium text-hh-ink hover:bg-hh-bg cursor-pointer"
        >
          {r.status === 'blocked' ? 'Unblock' : 'Block'}
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader title="Riders & field fleet" subtitle="Delivery riders, phlebotomists, home staff, and ambulance drivers linked by partner code" />
      <FilterBar search={search} onSearch={setSearch} />
      <DataTable rows={filtered} columns={cols} rowKey={r => r.id} />
    </div>
  );
}

export function UsersPage() {
  const { state, logAction } = useAdmin();
  const [search, setSearch] = useState('');
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [reasonTarget, setReasonTarget] = useState<PatientUser | null>(null);

  const filtered = state.users.filter(u =>
    `${u.name} ${u.phone} ${u.district}`.toLowerCase().includes(search.toLowerCase()),
  );

  const cols: Column<PatientUser>[] = [
    {
      key: 'name',
      header: 'Patient',
      render: r => (
        <div>
          <div className="font-medium text-hh-ink">{r.name}</div>
          <div className="text-xs text-hh-sub">{r.phone} · {r.district}</div>
        </div>
      ),
    },
    { key: 'family', header: 'Family cluster', align: 'right', render: r => r.familyMembers },
    { key: 'bookings', header: 'Bookings', align: 'right', render: r => r.bookingsCount },
    {
      key: 'records',
      header: 'Health Locker (A5)',
      render: r =>
        revealedIds[r.id] ? (
          <div className="max-w-xs text-xs text-hh-ink">{r.sampleRecordSummary}</div>
        ) : (
          <button
            type="button"
            onClick={() => setReasonTarget(r)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-hh-line bg-hh-bg px-2.5 py-1 text-xs font-medium text-hh-link hover:bg-hh-tint cursor-pointer"
          >
            <Lock className="h-3.5 w-3.5" strokeWidth={1.5} />
            Hidden ({r.recordsCount}) · Reveal
          </button>
        ),
    },
    {
      key: 'status',
      header: 'Account',
      render: r => (
        <StatusBadge
          label={r.status === 'deletion_requested' ? 'Deletion requested' : 'Active'}
          tone={r.status === 'deletion_requested' ? 'warn' : 'good'}
        />
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Users & family clusters"
        subtitle="Patient accounts and Health Locker privacy gate (A5: records masked unless reason logged)"
      />
      <FilterBar search={search} onSearch={setSearch} />
      <DataTable rows={filtered} columns={cols} rowKey={r => r.id} />

      <ReasonModal
        open={Boolean(reasonTarget)}
        title={`Access health records for ${reasonTarget?.name ?? ''}`}
        description="Patient health records are hidden from staff by default. Your reason will be recorded in the audit log."
        confirmLabel="Log reason & view"
        onCancel={() => setReasonTarget(null)}
        onConfirm={reason => {
          if (!reasonTarget) return;
          logAction('Viewed patient Health Locker summary', `${reasonTarget.name} (${reasonTarget.id})`, reason, true);
          setRevealedIds(prev => ({ ...prev, [reasonTarget.id]: true }));
          setReasonTarget(null);
        }}
      />
    </div>
  );
}
