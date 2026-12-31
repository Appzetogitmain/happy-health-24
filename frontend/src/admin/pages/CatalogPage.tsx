import { ArrowDown, ArrowUp, Plus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { DataTable, PageHeader, SplitDrawer, StatusBadge, formatInr, type Column } from '../components/ui';
import { useAdmin } from '../store/adminStore';
import { LiveCatalogView } from './LiveAdminViews';
import type { CatalogSpecialty, CustomServiceCategory, LabTestItem } from '../types';

export function CatalogPage() {
  const { authMode, state, updateState, logAction } = useAdmin();
  if (authMode === 'server') {
    return <LiveCatalogView />;
  }
  const [params] = useSearchParams();
  const requestedTab = params.get('tab');
  const [tab, setTab] = useState<'specialties' | 'lab' | 'quick' | 'builder'>(requestedTab === 'lab' || requestedTab === 'quick' || requestedTab === 'builder' ? requestedTab : 'specialties');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [specialtyOpen, setSpecialtyOpen] = useState(requestedTab === 'specialties' && Boolean(params.get('id')));
  const [specialtyId, setSpecialtyId] = useState<string | null>(requestedTab === 'specialties' ? params.get('id') : null);
  const [labOpen, setLabOpen] = useState(requestedTab === 'lab' && Boolean(params.get('id')));
  const [labId, setLabId] = useState<string | null>(requestedTab === 'lab' ? params.get('id') : null);
  const [editorError, setEditorError] = useState('');

  const [catName, setCatName] = useState('');
  const [catEngine, setCatEngine] = useState<CustomServiceCategory['engine']>('shifts');
  const [requiresRx, setRequiresRx] = useState(false);
  const [hasEquip, setHasEquip] = useState(false);
  const [hasNursing, setHasNursing] = useState(false);
  const [catModes, setCatModes] = useState<CustomServiceCategory['deliveryModes']>([]);
  const [catOtp, setCatOtp] = useState('');
  const [catError, setCatError] = useState('');
  const selectedSpecialty = state.specialties.find(item => item.id === specialtyId);
  const selectedLab = state.labTests.find(item => item.id === labId);

  const saveSpecialty = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const name = String(data.get('name')).trim();
    const pillar = String(data.get('pillar')) as CatalogSpecialty['pillar'];
    if (!name || state.specialties.some(item => item.id !== specialtyId && item.name.toLowerCase() === name.toLowerCase())) { setEditorError('Use a unique specialty name.'); return; }
    const item: CatalogSpecialty = { id: specialtyId ?? crypto.randomUUID(), name, pillar,
      enabled: selectedSpecialty?.enabled ?? false, doctorsCount: selectedSpecialty?.doctorsCount ?? 0,
      disabledStates: String(data.get('disabledStates')).split(',').map(value => value.trim()).filter(Boolean) };
    updateState(prev => ({ ...prev, specialties: specialtyId ? prev.specialties.map(old => old.id === specialtyId ? item : old) : [item, ...prev.specialties] }));
    logAction(specialtyId ? 'Edited demo specialty' : 'Created demo specialty', item.name);
    setSpecialtyOpen(false);
    setEditorError('');
  };

  const saveLab = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const name = String(data.get('name')).trim();
    const section = String(data.get('section')) as LabTestItem['section'];
    const tatHours = Number(data.get('tatHours'));
    const mrp = Number(data.get('mrp'));
    if (!name || !String(data.get('sampleType')).trim() || !Number.isFinite(tatHours) || tatHours <= 0 || !Number.isFinite(mrp) || mrp < 0 || state.labTests.some(item => item.id !== labId && item.name.toLowerCase() === name.toLowerCase())) { setEditorError('Enter a unique test name, sample, positive turnaround hours and valid MRP.'); return; }
    const item: LabTestItem = { id: labId ?? crypto.randomUUID(), name, section, sampleType: String(data.get('sampleType')).trim(), tatHours, mrp, fastingRequired: data.get('fastingRequired') === 'on', enabled: selectedLab?.enabled ?? false };
    updateState(prev => ({ ...prev, labTests: labId ? prev.labTests.map(old => old.id === labId ? item : old) : [item, ...prev.labTests] }));
    logAction(labId ? 'Edited demo lab test' : 'Created demo lab test', item.name);
    setLabOpen(false);
    setEditorError('');
  };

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
    if (!catName.trim() || !catModes.length || state.customCategories.some(item => item.name.toLowerCase() === catName.trim().toLowerCase())) {
      setCatError('Enter a unique name and choose at least one delivery mode.');
      return;
    }
    const item: CustomServiceCategory = {
      id: crypto.randomUUID(),
      name: catName.trim(),
      engine: catEngine,
      deliveryModes: catModes,
      requiresRx,
      hasEquipmentPackage: hasEquip,
      hasNursingPackage: hasNursing,
      otpPoints: catOtp.split(',').map(point => point.trim()).filter(Boolean),
      tokenAdvanceEligible: false,
      pushedToRiderApp: false,
      active: false,
    };
    updateState(prev => ({ ...prev, customCategories: [item, ...prev.customCategories] }));
    logAction('Created admin-only demo service draft', `${item.name} (${item.engine})`);
    setCatName('');
    setCatModes([]);
    setCatOtp('');
    setCatError('');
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
          onClick={event => { event.stopPropagation(); toggleSpecialty(r); }}
          className="h-8 rounded-lg border border-hh-line px-2.5 text-xs font-medium text-hh-ink hover:bg-hh-bg cursor-pointer"
        >
          {r.enabled ? 'Enabled' : 'Disabled'}
        </button>
      ),
    },
    { key: 'details', header: 'Record', align: 'right', render: item => <Link to={`/admin/catalog/specialties/${item.id}`} onClick={event => event.stopPropagation()} className="text-xs font-medium text-hh-link">Open details →</Link> },
  ];

  const labCols: Column<LabTestItem>[] = [
    { key: 'name', header: 'Test / package', render: r => <span className="font-medium text-hh-ink">{r.name}</span> },
    { key: 'section', header: 'Section', render: r => r.section },
    { key: 'sample', header: 'Sample / TAT', render: r => `${r.sampleType} · ${r.tatHours}h` },
    { key: 'mrp', header: 'MRP', align: 'right', render: r => formatInr(r.mrp) },
    { key: 'status', header: 'Status', render: r => <button type="button" onClick={event => { event.stopPropagation(); updateState(prev => ({ ...prev, labTests: prev.labTests.map(item => item.id === r.id ? { ...item, enabled: !item.enabled } : item) })); logAction('Toggled demo lab test', r.id); }} className="text-xs font-medium text-hh-link">{r.enabled ? 'Active · hide' : 'Hidden · activate'}</button> },
    { key: 'details', header: 'Record', align: 'right', render: item => <Link to={`/admin/catalog/lab-tests/${item.id}`} onClick={event => event.stopPropagation()} className="text-xs font-medium text-hh-link">Open details →</Link> },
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
    { key: 'rider', header: 'Admin sample state', render: r => <button type="button" onClick={() => { updateState(prev => ({ ...prev, customCategories: prev.customCategories.map(item => item.id === r.id ? { ...item, active: !item.active } : item) })); logAction('Toggled admin-only service draft', r.id); }} className="text-xs font-medium text-hh-link">{r.active ? 'Active in admin · pause' : 'Draft · activate in admin'}</button> },
    { key: 'details', header: 'Record', align: 'right', render: item => <Link to={`/admin/catalog/categories/${item.id}`} className="text-xs font-medium text-hh-link">Open details →</Link> },
  ];

  const sortedQuick = [...state.quickActions].sort((a, b) => a.order - b.order);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Service categories & catalog"
        subtitle="Manage sample specialties, lab tests, quick actions, and admin-only service drafts"
        actions={
          <button
            type="button"
            onClick={() => { setEditorError(''); if (tab === 'specialties') { setSpecialtyId(null); setSpecialtyOpen(true); } else if (tab === 'lab') { setLabId(null); setLabOpen(true); } else setDrawerOpen(true); }}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-hh-primary px-3.5 text-sm font-medium text-white cursor-pointer"
          >
            <Plus className="h-4 w-4" strokeWidth={1.5} />
            {tab === 'specialties' ? 'New specialty' : tab === 'lab' ? 'New lab test' : 'New service category'}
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

      {tab === 'specialties' && <DataTable rows={state.specialties} columns={specCols} rowKey={r => r.id} onRowClick={item => { setSpecialtyId(item.id); setEditorError(''); setSpecialtyOpen(true); }} />}
      {tab === 'lab' && <DataTable rows={state.labTests} columns={labCols} rowKey={r => r.id} onRowClick={item => { setLabId(item.id); setEditorError(''); setLabOpen(true); }} />}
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
                  <Link to={`/admin/catalog/quick-actions/${q.id}`} className="text-xs font-medium text-hh-link">Open details →</Link>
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

      <SplitDrawer open={specialtyOpen} onClose={() => setSpecialtyOpen(false)} title={selectedSpecialty ? 'Edit specialty' : 'New specialty'} subtitle="Admin demo specialty and regional availability">
        <form key={specialtyId ?? 'new'} onSubmit={saveSpecialty} className="space-y-3"><label className="block text-xs">Name<input name="name" required defaultValue={selectedSpecialty?.name} className="mt-1 h-9 w-full rounded-lg border border-hh-line px-2" /></label><label className="block text-xs">Pillar<select name="pillar" defaultValue={selectedSpecialty?.pillar ?? 'Allopathy'} className="mt-1 h-9 w-full rounded-lg border border-hh-line px-2">{(['Allopathy', 'AYUSH', 'Dental', 'Physiotherapy'] as const).map(value => <option key={value}>{value}</option>)}</select></label><label className="block text-xs">Disabled states, comma separated<input name="disabledStates" defaultValue={selectedSpecialty?.disabledStates.join(', ')} className="mt-1 h-9 w-full rounded-lg border border-hh-line px-2" /></label>{editorError && <p role="alert" className="text-xs text-hh-bad">{editorError}</p>}<button type="submit" className="h-9 rounded-lg bg-hh-primary px-3 text-xs text-white">Save specialty</button></form>
      </SplitDrawer>
      <SplitDrawer open={labOpen} onClose={() => setLabOpen(false)} title={selectedLab ? 'Edit lab test' : 'New lab test'} subtitle="Admin demo test details and visibility">
        <form key={labId ?? 'new'} onSubmit={saveLab} className="space-y-3"><label className="block text-xs">Name<input name="name" required defaultValue={selectedLab?.name} className="mt-1 h-9 w-full rounded-lg border border-hh-line px-2" /></label><label className="block text-xs">Section<select name="section" defaultValue={selectedLab?.section ?? 'Pathology'} className="mt-1 h-9 w-full rounded-lg border border-hh-line px-2">{(['Pathology', 'Histopathology & Cytopathology', 'Allergy', 'Packages'] as const).map(value => <option key={value}>{value}</option>)}</select></label><label className="block text-xs">Sample type<input name="sampleType" required defaultValue={selectedLab?.sampleType} className="mt-1 h-9 w-full rounded-lg border border-hh-line px-2" /></label><label className="block text-xs">Turnaround hours<input name="tatHours" type="number" min="1" required defaultValue={selectedLab?.tatHours} className="mt-1 h-9 w-full rounded-lg border border-hh-line px-2" /></label><label className="block text-xs">MRP (₹)<input name="mrp" type="number" min="0" required defaultValue={selectedLab?.mrp} className="mt-1 h-9 w-full rounded-lg border border-hh-line px-2" /></label><label className="text-xs"><input name="fastingRequired" type="checkbox" defaultChecked={selectedLab?.fastingRequired} /> Fasting required</label>{editorError && <p role="alert" className="text-xs text-hh-bad">{editorError}</p>}<button type="submit" className="block h-9 rounded-lg bg-hh-primary px-3 text-xs text-white">Save lab test</button></form>
      </SplitDrawer>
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
            <div className="text-xs font-medium text-hh-sub">Delivery modes</div>
            {(['clinic', 'home_visit', 'pickup_drop'] as const).map(mode => <label key={mode} className="flex items-center gap-2 text-sm text-hh-ink"><input type="checkbox" checked={catModes.includes(mode)} onChange={event => setCatModes(prev => event.target.checked ? [...prev, mode] : prev.filter(item => item !== mode))} />{mode.replace('_', ' ')}</label>)}
            <label className="block text-xs font-medium text-hh-sub">OTP points, comma separated<input value={catOtp} onChange={event => setCatOtp(event.target.value)} className="mt-1 h-10 w-full rounded-lg border border-hh-line bg-hh-bg px-3 text-sm" /></label>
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
          {catError && <p role="alert" className="text-xs text-hh-bad">{catError}</p>}
          <button type="submit" className="h-10 w-full rounded-lg bg-hh-primary text-sm font-medium text-white cursor-pointer">
            Save admin demo draft
          </button>
        </form>
      </SplitDrawer>
    </div>
  );
}
