import { Ban, Lock, PauseCircle, PlayCircle } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { DataTable, FilterBar, PageHeader, ReasonModal, SplitDrawer, StatusBadge, formatInr, type Column } from '../components/ui';
import { useAdmin } from '../store/adminStore';
import { LiveProvidersView, LiveRidersView, LiveUsersView } from './LiveAdminViews';
import { documentsReady } from '../store/demoRules';
import type { Partner, PatientUser, Rider } from '../types';

export function PartnersPage({ mode = 'all' }: { mode?: 'all' | 'active' | 'pending' }) {
  const { auth, authMode, state, updateState, logAction } = useAdmin();
  if (authMode === 'server') {
    return <LiveProvidersView mode={mode} />;
  }
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [statusAction, setStatusAction] = useState<{ partner: Partner; status: Partner['status'] } | null>(null);

  const filtered = state.partners.filter(p => {
    if (mode === 'active' && p.status !== 'approved') return false;
    if (mode === 'pending' && p.status !== 'pending') return false;
    if (catFilter !== 'all' && p.category !== catFilter) return false;
    if (search && !`${p.businessName} ${p.ownerName} ${p.code} ${p.city}`.toLowerCase().includes(search.toLowerCase())) {
      return false;
    }
    return true;
  });

  const selected = state.partners.find(p => p.id === selectedId) ?? null;

  const setPartnerStatus = (p: Partner, status: Partner['status'], reason: string) => {
    if (auth.role !== 'super_admin') return;
    if (status === 'approved' && (!documentsReady(p.docs) || Object.values(p.checks).some(check => check !== 'passed' && check !== 'na'))) return;
    updateState(prev => ({
      ...prev,
      partners: prev.partners.map(item =>
        item.id === p.id
          ? {
              ...item,
              status,
              listingVisible: status === 'approved',
            }
          : item,
      ),
      settlements: status === 'blacklisted' ? prev.settlements.map(item => item.partnerId === p.id && item.status === 'ready' ? { ...item, status: 'on_hold' as const } : item) : prev.settlements,
    }));
    logAction(`Updated demo partner status to ${status}`, `${p.businessName} (${p.code})`, reason);
    setStatusAction(null);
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
    { key: 'profile', header: 'Profile', align: 'right', render: partner => <Link to={`/admin/partners/${partner.id}`} onClick={event => event.stopPropagation()} className="text-xs font-medium text-hh-link">Open details →</Link> },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title={mode === 'active' ? 'Active partners' : mode === 'pending' ? 'Pending partners' : 'Partners'}
        subtitle={
          mode === 'active'
            ? 'Approved and live provider listings'
            : mode === 'pending'
              ? 'Provider listings awaiting review and approval'
              : 'Manage provider listings, branches, compliance visibility, and blacklisting'
        }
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

            {auth.role === 'super_admin' && <div className="rounded-xl border border-hh-line bg-hh-bg p-4 space-y-3">
              <div className="text-xs font-medium text-hh-sub">Listing & compliance controls (C8, C9)</div>
              <div className="flex flex-wrap gap-2">
                {selected.status !== 'approved' && (
                  <button
                    type="button"
                    onClick={() => setStatusAction({ partner: selected, status: 'approved' })}
                    disabled={!documentsReady(selected.docs) || Object.values(selected.checks).some(check => check !== 'passed' && check !== 'na')}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-hh-primary px-3 text-xs font-medium text-white cursor-pointer disabled:opacity-50"
                  >
                    <PlayCircle className="h-3.5 w-3.5" strokeWidth={1.5} />
                    Restore listing
                  </button>
                )}
                {selected.status === 'approved' && (
                  <button
                    type="button"
                    onClick={() => setStatusAction({ partner: selected, status: 'paused' })}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-hh-line bg-hh-surface px-3 text-xs font-medium text-hh-amber cursor-pointer"
                  >
                    <PauseCircle className="h-3.5 w-3.5" strokeWidth={1.5} />
                    Pause listing
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setStatusAction({ partner: selected, status: 'blacklisted' })}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-hh-red px-3 text-xs font-medium text-white cursor-pointer"
                >
                  <Ban className="h-3.5 w-3.5" strokeWidth={1.5} />
                  Blacklist & hold payouts ({formatInr(selected.pendingPayout)})
                </button>
              </div>
            </div>}
          </div>
        )}
      </SplitDrawer>
      <ReasonModal open={Boolean(statusAction)} title={`${statusAction?.status ?? 'Update'} demo partner`} description="The listing and eligible payout queue will update in this admin demo. Record the reason for the audit log." confirmLabel="Confirm status" onCancel={() => setStatusAction(null)} onConfirm={reason => { if (statusAction) setPartnerStatus(statusAction.partner, statusAction.status, reason); }} />
    </div>
  );
}

export function RidersPage() {
  const { auth, authMode, state, updateState, logAction } = useAdmin();
  if (authMode === 'server') {
    return <LiveRidersView />;
  }
  const [search, setSearch] = useState('');
  const [blockTarget, setBlockTarget] = useState<Rider | null>(null);

  const filtered = state.riders.filter(r =>
    `${r.name} ${r.partnerCode} ${r.partnerName} ${r.vehiclePlate ?? ''}`.toLowerCase().includes(search.toLowerCase()),
  );

  const toggleBlock = (rider: Rider, reason: string) => {
    if (auth.role !== 'super_admin' && auth.role !== 'verification') return;
    const next = rider.status === 'blocked' ? 'approved' : 'blocked';
    if (next === 'approved' && (!documentsReady(rider.docs) || Object.values(rider.checks).some(check => check !== 'passed' && check !== 'na'))) return;
    updateState(prev => ({
      ...prev,
      riders: prev.riders.map(r => (r.id === rider.id ? { ...r, status: next, online: next === 'approved' ? r.online : false } : r)),
    }));
    logAction(next === 'blocked' ? 'Blocked demo rider' : 'Unblocked demo rider', rider.name, reason);
    setBlockTarget(null);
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
      render: r => <button type="button" disabled={auth.role !== 'super_admin' && auth.role !== 'operations' || r.status !== 'approved' || !documentsReady(r.docs)} onClick={() => { updateState(prev => ({ ...prev, riders: prev.riders.map(item => item.id === r.id ? { ...item, online: !item.online } : item) })); logAction('Toggled demo rider duty', r.id); }} className="disabled:opacity-50"><StatusBadge label={r.online ? 'Online · set offline' : 'Offline · set online'} tone={r.online ? 'good' : 'neutral'} liveDot={r.online} /></button>,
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
          onClick={() => setBlockTarget(r)}
          disabled={auth.role !== 'super_admin' && auth.role !== 'verification' || r.status !== 'approved' && r.status !== 'blocked' || r.status === 'blocked' && (!documentsReady(r.docs) || Object.values(r.checks).some(check => check !== 'passed' && check !== 'na'))}
          className="h-8 rounded-lg border border-hh-line px-2.5 text-xs font-medium text-hh-ink hover:bg-hh-bg cursor-pointer disabled:opacity-50"
        >
          {r.status === 'blocked' ? 'Unblock' : 'Block'}
        </button>
      ),
    },
    { key: 'profile', header: 'Profile', align: 'right', render: rider => <Link to={`/admin/riders/${rider.id}`} className="text-xs font-medium text-hh-link">Open details →</Link> },
  ];

  return (
    <div className="space-y-5">
      <PageHeader title="Riders & field fleet" subtitle="Delivery riders, phlebotomists, home staff, and ambulance drivers linked by partner code" />
      <FilterBar search={search} onSearch={setSearch} />
      <DataTable rows={filtered} columns={cols} rowKey={r => r.id} />
      <ReasonModal open={Boolean(blockTarget)} title={`${blockTarget?.status === 'blocked' ? 'Unblock' : 'Block'} demo rider`} description="This changes assignment eligibility in the admin demo. Record a reason." confirmLabel="Confirm" onCancel={() => setBlockTarget(null)} onConfirm={reason => { if (blockTarget) toggleBlock(blockTarget, reason); }} />
    </div>
  );
}

export function UsersPage() {
  const { authMode, state, logAction } = useAdmin();
  if (authMode === 'server') {
    return <LiveUsersView />;
  }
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
        r.status === 'deleted' ? <span className="text-xs text-hh-sub">Deleted sample records</span> : revealedIds[r.id] ? (
          <div className="max-w-xs text-xs text-hh-ink">{r.sampleRecordSummary}<button type="button" onClick={() => setRevealedIds(prev => ({ ...prev, [r.id]: false }))} className="mt-1 block font-medium text-hh-link">Hide summary</button></div>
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
          label={r.status === 'deletion_requested' ? 'Deletion requested' : r.status === 'deleted' ? 'Deleted in demo' : 'Active'}
          tone={r.status === 'deletion_requested' ? 'warn' : r.status === 'deleted' ? 'neutral' : 'good'}
        />
      ),
    },
    { key: 'profile', header: 'Profile', align: 'right', render: user => <Link to={`/admin/users/${user.id}`} className="text-xs font-medium text-hh-link">Open details →</Link> },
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
