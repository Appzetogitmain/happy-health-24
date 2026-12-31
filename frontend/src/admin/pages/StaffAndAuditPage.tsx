import { Plus, ShieldCheck } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { DataTable, FilterBar, PageHeader, ReasonModal, SplitDrawer, StatusBadge, type Column } from '../components/ui';
import { useAdmin } from '../store/adminStore';
import { LiveStaffAuditView } from './LiveAdminViews';
import { ROLE_LABELS, type AuditLogEntry, type StaffMember, type StaffRole } from '../types';

export function StaffAndAuditPage() {
  const { auth, authMode, state, updateState, logAction } = useAdmin();
  if (authMode === 'server') {
    return <LiveStaffAuditView />;
  }
  const [params] = useSearchParams();
  const initialMember = state.staff.find(member => member.id === params.get('id'));
  const [tab, setTab] = useState<'staff' | 'audit'>(params.get('tab') === 'audit' ? 'audit' : 'staff');
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [drawerOpen, setDrawerOpen] = useState(Boolean(initialMember));
  const [editingId, setEditingId] = useState<string | null>(initialMember?.id ?? null);
  const [toggleTarget, setToggleTarget] = useState<StaffMember | null>(null);
  const [formError, setFormError] = useState('');

  const [newName, setNewName] = useState(initialMember?.name ?? '');
  const [newEmail, setNewEmail] = useState(initialMember?.email ?? '');
  const [newRole, setNewRole] = useState<StaffRole>(initialMember?.role ?? 'operations');

  const filteredStaff = state.staff.filter(s => {
    if (roleFilter !== 'all' && s.role !== roleFilter) return false;
    if (search && !`${s.name} ${s.email}`.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const filteredLogs = state.auditLogs.filter(l => {
    if (roleFilter !== 'all' && l.actorRole !== roleFilter) return false;
    if (search && !`${l.actorName} ${l.action} ${l.target} ${l.reason ?? ''}`.toLowerCase().includes(search.toLowerCase())) {
      return false;
    }
    return true;
  });

  const handleAddStaff = (e: FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newEmail.trim()) return;
    if (state.staff.some(member => member.email.toLowerCase() === newEmail.trim().toLowerCase() && member.id !== editingId)) {
      setFormError('A staff account already uses this email.');
      return;
    }
    const editing = state.staff.find(member => member.id === editingId);
    if (editing?.email === auth.actorEmail && (newRole !== auth.role || newEmail.trim() !== auth.actorEmail)) {
      setFormError('You cannot change your own active sign-in or role.');
      return;
    }
    if (editing?.role === 'super_admin' && newRole !== 'super_admin' && state.staff.filter(member => member.role === 'super_admin' && member.active).length <= 1) {
      setFormError('Keep at least one active super admin.');
      return;
    }
    const id = editingId ?? crypto.randomUUID();
    updateState(prev => ({
      ...prev,
      staff: editingId ? prev.staff.map(member => member.id === editingId
        ? { ...member, name: newName.trim(), email: newEmail.trim(), role: newRole } : member) : [
        ...prev.staff,
        {
          id,
          name: newName.trim(),
          email: newEmail.trim(),
          role: newRole,
          twoFactorEnabled: true,
          active: true,
          lastLogin: 'Never',
        },
      ],
    }));
    logAction(editingId ? 'Edited demo staff member' : 'Added demo staff member', `${newName.trim()} (${ROLE_LABELS[newRole]})`);
    setNewName('');
    setNewEmail('');
    setDrawerOpen(false);
    setEditingId(null);
    setFormError('');
  };

  const toggleStaffActive = (member: StaffMember, reason: string) => {
    if (member.email === auth.actorEmail || member.role === 'super_admin' && member.active && state.staff.filter(staff => staff.role === 'super_admin' && staff.active).length <= 1) return;
    updateState(prev => ({
      ...prev,
      staff: prev.staff.map(s => (s.id === member.id ? { ...s, active: !s.active } : s)),
    }));
    logAction(member.active ? 'Suspended demo staff' : 'Activated demo staff', member.name, reason);
    setToggleTarget(null);
  };

  const staffCols: Column<StaffMember>[] = [
    {
      key: 'name',
      header: 'Staff member',
      render: r => (
        <div>
          <div className="font-medium text-hh-ink">{r.name}</div>
          <div className="text-xs text-hh-sub">{r.email}</div>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'RBAC role',
      render: r => <StatusBadge label={ROLE_LABELS[r.role]} tone="info" />,
    },
    {
      key: 'twoFactor',
      header: '2-step login',
      render: r => (
        <StatusBadge label={r.twoFactorEnabled ? 'Enabled' : 'Pending'} tone={r.twoFactorEnabled ? 'good' : 'warn'} />
      ),
    },
    {
      key: 'lastLogin',
      header: 'Last login',
      render: r => <span className="text-xs tabular-nums text-hh-sub">{r.lastLogin}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: r => <StatusBadge label={r.active ? 'Active' : 'Suspended'} tone={r.active ? 'good' : 'bad'} />,
    },
    {
      key: 'actions',
      header: 'Action',
      align: 'right',
      render: r => (
        <button
          type="button"
          onClick={e => {
            e.stopPropagation();
            setToggleTarget(r);
          }}
          disabled={r.email === auth.actorEmail || r.role === 'super_admin' && r.active && state.staff.filter(staff => staff.role === 'super_admin' && staff.active).length <= 1}
          className="h-8 rounded-lg border border-hh-line px-2.5 text-xs font-medium text-hh-ink hover:bg-hh-bg cursor-pointer disabled:opacity-50"
        >
          {r.active ? 'Suspend' : 'Activate'}
        </button>
      ),
    },
    { key: 'details', header: 'Profile', align: 'right', render: member => <Link to={`/admin/staff/${member.id}`} onClick={event => event.stopPropagation()} className="text-xs font-medium text-hh-link">Open details →</Link> },
  ];

  const auditCols: Column<AuditLogEntry>[] = [
    {
      key: 'time',
      header: 'Timestamp',
      render: r => <span className="text-xs tabular-nums text-hh-sub">{r.timestamp}</span>,
    },
    {
      key: 'actor',
      header: 'Staff',
      render: r => (
        <div>
          <div className="font-medium text-hh-ink">{r.actorName}</div>
          <div className="text-xs text-hh-sub">{ROLE_LABELS[r.actorRole]}</div>
        </div>
      ),
    },
    {
      key: 'action',
      header: 'Action',
      render: r => (
        <div className="flex items-center gap-2">
          <span>{r.action}</span>
          {r.sensitiveHealthAccess && <StatusBadge label="Health record access" tone="warn" />}
        </div>
      ),
    },
    {
      key: 'target',
      header: 'Target & reason',
      render: r => (
        <div>
          <div className="text-sm text-hh-ink">{r.target}</div>
          {r.reason && <div className="text-xs text-hh-sub">Reason: {r.reason}</div>}
        </div>
      ),
    },
    { key: 'details', header: 'Entry', align: 'right', render: entry => <Link to={`/admin/staff/audit/${entry.id}`} className="text-xs font-medium text-hh-link">Open entry →</Link> },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Staff access & audit log"
        subtitle="Demo staff roles, two-step sample sign-in, and local action history"
        actions={
          <button
            type="button"
            onClick={() => { setEditingId(null); setNewName(''); setNewEmail(''); setNewRole('operations'); setFormError(''); setDrawerOpen(true); }}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-hh-primary px-3.5 text-sm font-medium text-white hover:opacity-95 cursor-pointer"
          >
            <Plus className="h-4 w-4" strokeWidth={1.5} />
            Add staff
          </button>
        }
      />

      <div className="flex items-center gap-2 border-b border-hh-line">
        <button
          type="button"
          onClick={() => setTab('staff')}
          className={`border-b-2 px-3 pb-2.5 text-sm font-medium transition-colors cursor-pointer ${
            tab === 'staff' ? 'border-hh-primary text-hh-link' : 'border-transparent text-hh-sub hover:text-hh-ink'
          }`}
        >
          Staff & roles ({state.staff.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('audit')}
          className={`border-b-2 px-3 pb-2.5 text-sm font-medium transition-colors cursor-pointer ${
            tab === 'audit' ? 'border-hh-primary text-hh-link' : 'border-transparent text-hh-sub hover:text-hh-ink'
          }`}
        >
          Audit log ({state.auditLogs.length})
        </button>
      </div>

      <FilterBar search={search} onSearch={setSearch}>
        <select
          value={roleFilter}
          onChange={e => setRoleFilter(e.target.value)}
          className="h-9 rounded-lg border border-hh-line bg-hh-surface px-2.5 text-sm text-hh-ink"
          aria-label="Filter by role"
        >
          <option value="all">All roles</option>
          {(Object.keys(ROLE_LABELS) as StaffRole[]).map(r => (
            <option key={r} value={r}>
              {ROLE_LABELS[r]}
            </option>
          ))}
        </select>
      </FilterBar>

      {tab === 'staff' ? (
        <DataTable rows={filteredStaff} columns={staffCols} rowKey={r => r.id} onRowClick={member => { setEditingId(member.id); setNewName(member.name); setNewEmail(member.email); setNewRole(member.role); setFormError(''); setDrawerOpen(true); }} />
      ) : (
        <DataTable rows={filteredLogs} columns={auditCols} rowKey={r => r.id} />
      )}

      <div className="rounded-xl border border-hh-line bg-hh-surface p-4 flex items-start gap-3">
        <ShieldCheck className="mt-0.5 h-4 w-4 text-hh-link shrink-0" strokeWidth={1.5} />
        <p className="text-xs text-hh-sub">
          Patient health records (prescriptions, lab reports, Health Locker summaries) are hidden from staff by default. Opening any medical record requires entering a reason and writes a tagged entry above.
        </p>
      </div>

      <ReasonModal open={Boolean(toggleTarget)} title={`${toggleTarget?.active ? 'Suspend' : 'Activate'} demo staff`} description="This changes sample sign-in access. Record the reason." confirmLabel="Confirm" onCancel={() => setToggleTarget(null)} onConfirm={reason => { if (toggleTarget) toggleStaffActive(toggleTarget, reason); }} />
      <SplitDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} title={editingId ? 'Edit staff member' : 'Add staff member'} subtitle="Assign sample role with demo two-step sign-in">
        <form onSubmit={handleAddStaff} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-hh-sub">Full name</label>
            <input
              type="text"
              required
              value={newName}
              onChange={e => setNewName(e.target.value)}
              className="mt-1 h-10 w-full rounded-lg border border-hh-line bg-hh-bg px-3 text-sm text-hh-ink"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-hh-sub">Official email</label>
            <input
              type="email"
              required
              value={newEmail}
              onChange={e => setNewEmail(e.target.value)}
              className="mt-1 h-10 w-full rounded-lg border border-hh-line bg-hh-bg px-3 text-sm text-hh-ink"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-hh-sub">Role</label>
            <select
              value={newRole}
              onChange={e => setNewRole(e.target.value as StaffRole)}
              className="mt-1 h-10 w-full rounded-lg border border-hh-line bg-hh-bg px-3 text-sm text-hh-ink"
            >
              {(Object.keys(ROLE_LABELS) as StaffRole[]).map(r => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </select>
          </div>
          {formError && <p role="alert" className="text-xs text-hh-bad">{formError}</p>}
          <button type="submit" className="h-10 w-full rounded-lg bg-hh-primary text-sm font-medium text-white cursor-pointer">
            {editingId ? 'Save staff member' : 'Create staff account'}
          </button>
        </form>
      </SplitDrawer>
    </div>
  );
}
