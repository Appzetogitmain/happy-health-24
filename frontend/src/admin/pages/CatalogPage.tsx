import { ArrowDown, ArrowUp, Plus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { DataTable, PageHeader, SplitDrawer, StatusBadge, formatInr, type Column } from '../components/ui';
import { useAdmin } from '../store/adminStore';
import type { CatalogSpecialty, CustomServiceCategory, LabTestItem } from '../types';

export function CatalogPage() {
  const { state, updateState, logAction } = useAdmin();
  const [tab, setTab] = useState<'specialties' | 'lab' | 'quick' | 'builder'>('specialties');
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [catName, setCatName] = useState('');
  const [catEngine, setCatEngine] = useState<CustomServiceCategory['engine']>('shifts');
  const [requiresRx, setRequiresRx] = useState(false);
  const [hasEquip, setHasEquip] = useState(false);
  const [hasNursing, setHasNursing] = useState(false);

  const toggleSpecialty = (sp: CatalogSpecialty) => {
    updateState(prev => ({
      ...prev,
      specialties: prev.specialties.map(s => (s.id === sp.id ? { ...s, enabled: !s.enabled } : s)),
    }));
    logAction(sp.enabled ? 'Disabled specialty' : 'Enabled specialty', sp.name);
  };

  const toggleQuickAction = (id: string) => {
    updateState(prev => ({
      ...prev,
      quickActions: prev.quickActions.map(q => (q.id === id ? { ...q, enabled: !q.enabled } : q)),
    }));
  };

  const moveQuickAction = (idx: number, dir: -1 | 1) => {
    updateState(prev => {
      const sorted = [...prev.quickActions].sort((a, b) => a.order - b.order);
      const target = idx + dir;
      if (target < 0 || target >= sorted.length) return prev;
      [sorted[idx], sorted[target]] = [sorted[target], sorted[idx]];
      return {
        ...prev,
        quickActions: sorted.map((item, i) => ({ ...item, order: i + 1 })),
      };
    });
  };

  const handleAddCategory = (e: FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;
    const item: CustomServiceCategory = {
      id: `CAT-${Math.floor(100 + Math.random() * 900)}`,
      name: catName.trim(),
      engine: catEngine,
      deliveryModes: ['home_visit'],
      requiresRx,
      hasEquipmentPackage: hasEquip,
      hasNursingPackage: hasNursing,
      otpPoints: ['Arrival code', 'Completion code'],
      tokenAdvanceEligible: true,
      pushedToRiderApp: true,
      active: true,
    };
    updateState(prev => ({ ...prev, customCategories: [item, ...prev.customCategories] }));
    logAction('Created custom service category', `${item.name} (${item.engine})`);
    setCatName('');
    setDrawerOpen(false);
  };

  const specCols: Column<CatalogSpecialty>[] = [
    { key: 'name', header: 'Specialty', render: r => <span className="font-medium text-hh-ink">{r.name}</span> },
    { key: 'pillar', header: 'Pillar', render: r => <StatusBadge label={r.pillar} tone="info" /> },
    {
      key: 'region',
      header: 'Regional restrictions (D2)',
      render: r => (r.disabledStates.length ? `Disabled in ${r.disabledStates.join(', ')}` : 'All India'),
    },
    { key: 'doctors', header: 'Doctors', align: 'right', render: r => r.doctorsCount },
    {
      key: 'status',
      header: 'Status',
      align: 'right',
      render: r => (
        <button
          type="button"
          onClick={() => toggleSpecialty(r)}
          className="h-8 rounded-lg border border-hh-line px-2.5 text-xs font-medium text-hh-ink hover:bg-hh-bg cursor-pointer"
        >
          {r.enabled ? 'Enabled' : 'Disabled'}
        </button>
      ),
    },
  ];

  const labCols: Column<LabTestItem>[] = [
    { key: 'name', header: 'Test / package', render: r => <span className="font-medium text-hh-ink">{r.name}</span> },
    { key: 'section', header: 'Section', render: r => r.section },
    { key: 'sample', header: 'Sample / TAT', render: r => `${r.sampleType} · ${r.tatHours}h` },
    { key: 'mrp', header: 'MRP', align: 'right', render: r => formatInr(r.mrp) },
    { key: 'status', header: 'Status', render: r => <StatusBadge label={r.enabled ? 'Active' : 'Hidden'} tone={r.enabled ? 'good' : 'neutral'} /> },
  ];

  const builderCols: Column<CustomServiceCategory>[] = [
    {
      key: 'name',
      header: 'Service category',
      render: r => (
        <div>
          <div className="font-medium text-hh-ink">{r.name}</div>
          <div className="text-xs text-hh-sub">Engine: {r.engine} · Modes: {r.deliveryModes.join(', ')}</div>
        </div>
      ),
    },
    {
      key: 'rules',
      header: 'Rules',
      render: r => (
        <div className="flex flex-wrap gap-1">
          {r.requiresRx && <StatusBadge label="Rx required" tone="warn" />}
          {r.hasEquipmentPackage && <StatusBadge label="Equipment pkg" tone="info" />}
          {r.hasNursingPackage && <StatusBadge label="Nursing pkg" tone="info" />}
        </div>
      ),
    },
    {
      key: 'otp',
      header: 'OTP points',
      render: r => <span className="text-xs text-hh-sub">{r.otpPoints.join(' → ')}</span>,
    },
    {
      key: 'rider',
      header: 'Rider app sync (D8)',
      render: r => <StatusBadge label={r.pushedToRiderApp ? 'Live in Rider app' : 'Draft'} tone={r.pushedToRiderApp ? 'good' : 'neutral'} />,
    },
  ];

  const sortedQuick = [...state.quickActions].sort((a, b) => a.order - b.order);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Service categories & catalog"
        subtitle="Manage doctor specialties, lab tests, User Quick Actions, and dynamic no-update service categories"
        actions={
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-hh-primary px-3.5 text-sm font-medium text-white cursor-pointer"
          >
            <Plus className="h-4 w-4" strokeWidth={1.5} />
            New service category
          </button>
        }
      />

      <div className="flex flex-wrap items-center gap-2 border-b border-hh-line">
        {(
          [
            ['specialties', 'Doctor specialties (D1–D2)'],
            ['lab', 'Lab tests (D3)'],
            ['quick', 'Quick actions (D4)'],
            ['builder', 'Category builder (D5–D8)'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`border-b-2 px-3 pb-2.5 text-sm font-medium transition-colors cursor-pointer ${
              tab === key ? 'border-hh-primary text-hh-link' : 'border-transparent text-hh-sub hover:text-hh-ink'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'specialties' && <DataTable rows={state.specialties} columns={specCols} rowKey={r => r.id} />}
      {tab === 'lab' && <DataTable rows={state.labTests} columns={labCols} rowKey={r => r.id} />}
      {tab === 'builder' && <DataTable rows={state.customCategories} columns={builderCols} rowKey={r => r.id} />}
      {tab === 'quick' && (
        <div className="rounded-xl border border-hh-line bg-hh-surface divide-y divide-hh-line">
          {sortedQuick.map((q, idx) => (
            <div key={q.id} className="flex items-center justify-between gap-3 px-4 py-3">
              <div className="flex items-center gap-3">
                <span className="text-xs tabular-nums text-hh-sub w-5">#{q.order}</span>
                <div>
                  <div className="text-sm font-medium text-hh-ink">{q.label}</div>
                  <div className="text-xs text-hh-sub">Category: {q.category}</div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => moveQuickAction(idx, -1)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-hh-line text-hh-sub hover:text-hh-ink cursor-pointer"
                  aria-label="Move up"
                >
                  <ArrowUp className="h-3.5 w-3.5" strokeWidth={1.5} />
                </button>
                <button
                  type="button"
                  onClick={() => moveQuickAction(idx, 1)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-hh-line text-hh-sub hover:text-hh-ink cursor-pointer"
                  aria-label="Move down"
                >
                  <ArrowDown className="h-3.5 w-3.5" strokeWidth={1.5} />
                </button>
                <button
                  type="button"
                  onClick={() => toggleQuickAction(q.id)}
                  className={`h-8 rounded-lg border px-3 text-xs font-medium cursor-pointer ${
                    q.enabled
                      ? 'border-hh-primary bg-hh-tint text-hh-link'
                      : 'border-hh-line bg-hh-bg text-hh-sub'
                  }`}
                >
                  {q.enabled ? 'Visible' : 'Hidden'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <SplitDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} title="Category builder (D7–D8)" subtitle="Configure engine, delivery modes, Rx, and OTP checkpoints">
        <form onSubmit={handleAddCategory} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-hh-sub">Category name</label>
            <input
              type="text"
              required
              value={catName}
              onChange={e => setCatName(e.target.value)}
              placeholder="e.g. Home Dialysis Support"
              className="mt-1 h-10 w-full rounded-lg border border-hh-line bg-hh-bg px-3 text-sm text-hh-ink"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-hh-sub">Shared engine</label>
            <select
              value={catEngine}
              onChange={e => setCatEngine(e.target.value as CustomServiceCategory['engine'])}
              className="mt-1 h-10 w-full rounded-lg border border-hh-line bg-hh-bg px-3 text-sm text-hh-ink"
            >
              <option value="appointments">Appointments</option>
              <option value="orders">Order & delivery</option>
              <option value="trips">Trip dispatch</option>
              <option value="quotes">Request & quote</option>
              <option value="rentals">Rental, deposit & refill</option>
              <option value="shifts">Shift & package</option>
            </select>
          </div>
          <div className="space-y-2 pt-1">
            <label className="flex items-center gap-2 text-sm text-hh-ink">
              <input type="checkbox" checked={requiresRx} onChange={e => setRequiresRx(e.target.checked)} />
              Mandatory prescription upload
            </label>
            <label className="flex items-center gap-2 text-sm text-hh-ink">
              <input type="checkbox" checked={hasEquip} onChange={e => setHasEquip(e.target.checked)} />
              Includes equipment package
            </label>
            <label className="flex items-center gap-2 text-sm text-hh-ink">
              <input type="checkbox" checked={hasNursing} onChange={e => setHasNursing(e.target.checked)} />
              Includes nursing package
            </label>
          </div>
          <button type="submit" className="h-10 w-full rounded-lg bg-hh-primary text-sm font-medium text-white cursor-pointer">
            Publish to User & Rider apps
          </button>
        </form>
      </SplitDrawer>
    </div>
  );
}
