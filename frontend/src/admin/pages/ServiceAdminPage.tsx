import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  createCatalogItem,
  fetchAdminBookings,
  fetchAdminPolicies,
  fetchAdminProviders,
  fetchAdminTrips,
  fetchCatalogItems,
  fetchServiceDocumentRules,
  reviewAdminTripFare,
  saveServiceDocumentRule,
  type AdminBookingItem,
  type AdminProviderOrgItem,
  type AdminTripItem,
  type CatalogApiItem,
  type ServiceDocumentItem,
} from '../../lib/api';
import { ServiceFormBuilder } from '../components/ServiceFormBuilder';
import { ServicePoliciesPanel } from '../components/ServicePoliciesPanel';
import { PageHeader, StatCard, StatusBadge, formatInr } from '../components/ui';
import { useAdmin } from '../store/adminStore';

export type ServiceAdminDef = {
  slug: string;
  title: string;
  shortTitle: string;
  release: 1 | 2;
  engine: string;
  description: string;
  backendCategory?: 'doctor' | 'pharmacy' | 'laboratory' | 'ambulance';
  keyDocs: string[];
};

export const SERVICE_ADMIN_LIST: readonly ServiceAdminDef[] = [
  // Release 1 (Live backend categories)
  {
    slug: 'doctors',
    title: 'Doctors & Consultations',
    shortTitle: 'Doctors',
    release: 1,
    engine: 'Appointment',
    description: 'Manage OPD clinic, home visit, video, audio, and chat consultations, specialties, bookings, and pricing policies.',
    backendCategory: 'doctor',
    keyDocs: ['Medical Council Registration', 'Degree Certificate', 'Clinic Registration (OPD)', 'PAN Card'],
  },
  {
    slug: 'pharmacy',
    title: 'Retail Pharmacy',
    shortTitle: 'Pharmacy',
    release: 1,
    engine: 'Order & Delivery + Bidding',
    description: 'Manage retail pharmacies, medicine catalog, prescription orders, quotes, COD limits, and pricing policies.',
    backendCategory: 'pharmacy',
    keyDocs: ['Retail Drug Licence (Form 20/21)', 'Registered Pharmacist Certificate', 'GSTIN', 'Storefront Photo'],
  },
  {
    slug: 'laboratory',
    title: 'Pathology Laboratory',
    shortTitle: 'Laboratory',
    release: 1,
    engine: 'Appointment',
    description: 'Manage pathology labs, test catalog, home/centre sample collections, report-gated payouts, and policies.',
    backendCategory: 'laboratory',
    keyDocs: ['Clinical Establishment / NABL', 'MD Pathology Certificate', 'Phlebotomist Police Verification'],
  },
  {
    slug: 'ambulance',
    title: 'Ambulance Service',
    shortTitle: 'Ambulance',
    release: 1,
    engine: 'Trip Dispatch',
    description: 'Manage private BLS/ALS/ICU ambulance fleets, broadcast emergency trips, fare reviews, and dispatch policies.',
    backendCategory: 'ambulance',
    keyDocs: ['Vehicle RC & Permit', 'Insurance & Fitness', 'PUC Certificate', 'Driver Licence'],
  },
  // Release 2 (Planned categories)
  {
    slug: 'wholesale',
    title: 'Wholesale Pharmacy',
    shortTitle: 'Wholesale',
    release: 2,
    engine: 'Order & Delivery',
    description: 'B2B medicine distributors supplying retail pharmacies and clinics.',
    keyDocs: ['Wholesale Drug Licence (20B/21B)', 'GSTIN', 'PAN Card'],
  },
  {
    slug: 'radiology',
    title: 'Radiology & Imaging',
    shortTitle: 'Radiology',
    release: 2,
    engine: 'Appointment',
    description: 'X-ray, ultrasound, CT, and MRI diagnostic imaging centres.',
    keyDocs: ['AERB / PC-PNDT Registration', 'Radiologist Degree', 'Centre Licence'],
  },
  {
    slug: 'blood',
    title: 'Blood Bank',
    shortTitle: 'Blood bank',
    release: 2,
    engine: 'Request & Quote',
    description: 'Licensed blood banks, blood group availability, and urgent donor requests.',
    keyDocs: ['Blood Bank Licence (Form 28C)', 'Medical Officer Certificate'],
  },
  {
    slug: 'ivf',
    title: 'IVF & Fertility',
    shortTitle: 'IVF',
    release: 2,
    engine: 'Appointment',
    description: 'Fertility clinics, IVF consultations, and treatment packages.',
    keyDocs: ['ART Clinic Registration', 'Specialist Qualification', 'Clinic Licence'],
  },
  {
    slug: 'oxygen',
    title: 'Oxygen Supply',
    shortTitle: 'Oxygen',
    release: 2,
    engine: 'Rental, Deposit & Refill',
    description: 'Medical oxygen cylinders, concentrators, deposit tracking, and refill dispatch.',
    keyDocs: ['Trade / Medical Gas Licence', 'GSTIN', 'Safety Compliance'],
  },
  {
    slug: 'nursing',
    title: 'Home Nursing & Caretakers',
    shortTitle: 'Nursing',
    release: 2,
    engine: 'Shift & Package',
    description: 'Shift-based nurses, attendants, and elderly caretakers at home.',
    keyDocs: ['Nursing Council Registration', 'Police Verification', 'ID Proof'],
  },
  {
    slug: 'rehab',
    title: 'Rehabilitation & Physiotherapy',
    shortTitle: 'Rehab',
    release: 2,
    engine: 'Shift & Package',
    description: 'Physiotherapy sessions, post-op rehab centres, and home rehab plans.',
    keyDocs: ['BPT/MPT Degree', 'Centre Registration', 'Police Verification (Home)'],
  },
  {
    slug: 'hospital',
    title: 'Hospitals',
    shortTitle: 'Hospital',
    release: 2,
    engine: 'Directory + Appointment',
    description: 'Multi-specialty hospitals, departments, bed info, and empanelment listings.',
    keyDocs: ['Clinical Establishment Certificate', 'Fire NOC', 'NABH (Optional)'],
  },
  {
    slug: 'mediclaim',
    title: 'Mediclaim & Health Insurance',
    shortTitle: 'Mediclaim',
    release: 2,
    engine: 'Request & Quote',
    description: 'Health insurance partners, policy quotes, renewals, and portability leads.',
    keyDocs: ['IRDAI Broker / Agency Licence', 'PAN / GSTIN'],
  },
  {
    slug: 'equipment',
    title: 'Medical Equipment & Resale',
    shortTitle: 'Equipment',
    release: 2,
    engine: 'Order / Rental / Quote',
    description: 'Buy, rent, and buy-back home medical devices and mobility equipment.',
    keyDocs: ['Trade Licence', 'GSTIN', 'Quality / Warranty Terms'],
  },
  {
    slug: 'hearse',
    title: 'Hearse Van (Shavvahini)',
    shortTitle: 'Hearse van',
    release: 2,
    engine: 'Trip Dispatch',
    description: 'Dedicated mortuary transport service, kept separate from ambulances.',
    keyDocs: ['Vehicle RC & Permit', 'Insurance & Fitness', 'Driver Licence'],
  },
  {
    slug: 'therapies',
    title: 'Alternative & Allied Therapies',
    shortTitle: 'Therapies',
    release: 2,
    engine: 'Appointment',
    description: 'Ayurveda, homeopathy, nutrition, speech, and wellness therapy providers.',
    keyDocs: ['Practitioner Registration', 'Degree Certificate', 'Clinic Licence'],
  },
  {
    slug: 'other',
    title: 'Other Healthcare Services',
    shortTitle: 'Other',
    release: 2,
    engine: 'Appointment / Order',
    description: 'Opticians, orthotics, sleep studies, hearing aids, dialysis, home ICU, and gyms.',
    keyDocs: ['Business Registration', 'Relevant Professional Licence', 'PAN / GSTIN'],
  },
];

function categoryKeyForDef(def: ServiceAdminDef): string {
  return def.backendCategory ?? def.slug;
}

function slugToKey(label: string): string {
  return label
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 60);
}

function DocumentRulesEditor({ category, title }: { category: string; title: string }) {
  const { authMode } = useAdmin();
  const [docs, setDocs] = useState<ServiceDocumentItem[]>([]);
  const [configured, setConfigured] = useState(false);
  const [version, setVersion] = useState(0);
  const [newLabel, setNewLabel] = useState('');
  const [newKey, setNewKey] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newRequired, setNewRequired] = useState(true);
  const [newExpiry, setNewExpiry] = useState(true);
  const [newNumber, setNewNumber] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    setError('');
    setMsg('');
    if (authMode !== 'server') return;
    fetchServiceDocumentRules([category])
      .then(res => {
        const rule = res.items[0];
        if (rule) {
          setDocs(rule.documents);
          setConfigured(rule.configured);
          setVersion(rule.version);
        }
      })
      .catch(e => setError(e instanceof Error ? e.message : 'Failed to load document rules'));
  }, [authMode, category]);

  const addDoc = () => {
    const label = newLabel.trim();
    const key = slugToKey(newKey || label);
    if (label.length < 2 || !/^[a-z0-9_]{2,60}$/.test(key)) {
      setError('Enter a valid document label (key uses lowercase letters, numbers, underscores).');
      return;
    }
    if (docs.some(d => d.key === key)) {
      setError(`Document key "${key}" already exists.`);
      return;
    }
    setError('');
    setDocs(prev => [
      ...prev,
      { key, label, required: newRequired, requiresExpiry: newExpiry, requiresNumber: newNumber, description: newDesc.trim() },
    ]);
    setNewLabel('');
    setNewKey('');
    setNewDesc('');
  };

  const toggleField = (key: string, field: 'required' | 'requiresExpiry' | 'requiresNumber') => {
    setDocs(prev => prev.map(d => (d.key === key ? { ...d, [field]: !d[field] } : d)));
  };

  const removeDoc = (key: string) => {
    setDocs(prev => prev.filter(d => d.key !== key));
  };

  const save = async () => {
    setBusy(true);
    setError('');
    setMsg('');
    try {
      const saved = await saveServiceDocumentRule(category, docs);
      setDocs(saved.documents);
      setConfigured(saved.configured);
      setVersion(saved.version);
      setMsg(`Saved ${saved.documents.length} document rule(s) for ${title} (v${saved.version}).`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save document rules');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-xl border border-hh-line bg-hh-surface p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-hh-ink">Dynamic required documents — {title}</h2>
          <p className="text-xs text-hh-sub">
            {configured ? `Custom rule v${version} active in database` : 'Using default fallback keys until you save a custom rule.'}
          </p>
        </div>
        {authMode === 'server' && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void save()}
            className="rounded-lg bg-hh-primary px-4 py-2 text-xs font-medium text-white cursor-pointer disabled:opacity-50"
          >
            {busy ? 'Saving...' : 'Save document rules'}
          </button>
        )}
      </div>

      {error && <div className="rounded-lg border border-hh-red/20 bg-hh-red-tint px-3 py-2 text-xs text-hh-bad">{error}</div>}
      {msg && <div className="rounded-lg border border-hh-green/20 bg-hh-green-tint px-3 py-2 text-xs text-hh-good">{msg}</div>}

      <div className="space-y-2">
        {docs.length === 0 ? (
          <p className="text-xs text-hh-sub">No documents configured for this service yet. Add one below.</p>
        ) : (
          docs.map(doc => (
            <div key={doc.key} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-hh-line bg-hh-bg px-3 py-2 text-xs">
              <div className="min-w-[180px]">
                <div className="font-semibold text-hh-ink">{doc.label}</div>
                <div className="text-hh-sub"><code>{doc.key}</code>{doc.description ? ` · ${doc.description}` : ''}</div>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <label className="flex items-center gap-1 cursor-pointer">
                  <input type="checkbox" checked={doc.required} onChange={() => toggleField(doc.key, 'required')} />
                  Required
                </label>
                <label className="flex items-center gap-1 cursor-pointer">
                  <input type="checkbox" checked={doc.requiresNumber} onChange={() => toggleField(doc.key, 'requiresNumber')} />
                  Number
                </label>
                <label className="flex items-center gap-1 cursor-pointer">
                  <input type="checkbox" checked={doc.requiresExpiry} onChange={() => toggleField(doc.key, 'requiresExpiry')} />
                  Expiry
                </label>
                <button type="button" onClick={() => removeDoc(doc.key)} className="text-hh-bad font-medium cursor-pointer">
                  Remove
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="border-t border-hh-line pt-4 space-y-2">
        <div className="text-xs font-semibold text-hh-ink">Add document requirement</div>
        <div className="grid gap-2 sm:grid-cols-3">
          <input
            value={newLabel}
            onChange={e => setNewLabel(e.target.value)}
            placeholder="Label (e.g. Drug Licence Form 20)"
            className="rounded border border-hh-line bg-hh-bg px-3 py-2 text-xs text-hh-ink"
          />
          <input
            value={newKey}
            onChange={e => setNewKey(e.target.value)}
            placeholder={`Key (auto: ${slugToKey(newLabel) || 'doc_key'})`}
            className="rounded border border-hh-line bg-hh-bg px-3 py-2 text-xs text-hh-ink"
          />
          <input
            value={newDesc}
            onChange={e => setNewDesc(e.target.value)}
            placeholder="Helper text (optional)"
            className="rounded border border-hh-line bg-hh-bg px-3 py-2 text-xs text-hh-ink"
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-1 cursor-pointer">
              <input type="checkbox" checked={newRequired} onChange={e => setNewRequired(e.target.checked)} />
              Required
            </label>
            <label className="flex items-center gap-1 cursor-pointer">
              <input type="checkbox" checked={newNumber} onChange={e => setNewNumber(e.target.checked)} />
              Ask document number
            </label>
            <label className="flex items-center gap-1 cursor-pointer">
              <input type="checkbox" checked={newExpiry} onChange={e => setNewExpiry(e.target.checked)} />
              Ask expiry date
            </label>
          </div>
          <button
            type="button"
            onClick={addDoc}
            className="rounded-lg border border-hh-line px-3 py-1.5 text-xs font-medium text-hh-ink cursor-pointer"
          >
            + Add document
          </button>
        </div>
      </div>
    </div>
  );
}

type TabKey = 'overview' | 'form' | 'bookings' | 'catalog' | 'policies' | 'partners';

export function ServiceAdminPage() {
  const { slug } = useParams<{ slug: string }>();
  const { authMode } = useAdmin();
  const def = SERVICE_ADMIN_LIST.find(s => s.slug === slug);

  const [tab, setTab] = useState<TabKey>('overview');
  const [bookings, setBookings] = useState<AdminBookingItem[]>([]);
  const [trips, setTrips] = useState<AdminTripItem[]>([]);
  const [providers, setProviders] = useState<AdminProviderOrgItem[]>([]);
  const [catalog, setCatalog] = useState<CatalogApiItem[]>([]);
  const [pricingPolicies, setPricingPolicies] = useState<Array<Record<string, unknown>>>([]);
  const [cancelPolicies, setCancelPolicies] = useState<Array<Record<string, unknown>>>([]);
  const [codPolicies, setCodPolicies] = useState<Array<Record<string, unknown>>>([]);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    setTab('overview');
    setError('');
    setMsg('');
    if (authMode !== 'server' || !def?.backendCategory) return;
    const cat = def.backendCategory;
    let alive = true;
    Promise.all([
      fetchAdminBookings().catch(() => ({ items: [] as AdminBookingItem[] })),
      fetchAdminProviders().catch(() => ({ items: [] as AdminProviderOrgItem[] })),
      fetchCatalogItems().catch(() => ({ items: [] as CatalogApiItem[] })),
      cat === 'ambulance' ? fetchAdminTrips().catch(() => ({ items: [] as AdminTripItem[] })) : Promise.resolve({ items: [] as AdminTripItem[] }),
      fetchAdminPolicies('pricing').catch(() => ({ items: [] })),
      fetchAdminPolicies('cancellation').catch(() => ({ items: [] })),
      fetchAdminPolicies('cod').catch(() => ({ items: [] })),
    ]).then(([bk, pr, cl, tr, pp, cp, cod]) => {
      if (!alive) return;
      setBookings(bk.items.filter(b => b.category === cat));
      setProviders(pr.items);
      setCatalog(cl.items.filter(c => c.category === cat));
      setTrips(tr.items);
      setPricingPolicies(pp.items.filter(p => p.category === cat));
      setCancelPolicies(cp.items.filter(p => p.category === cat));
      setCodPolicies(cod.items.filter(p => p.category === cat));
    });
    return () => {
      alive = false;
    };
  }, [authMode, def?.backendCategory]);

  const totalRevenue = useMemo(
    () => bookings.reduce((sum, b) => sum + b.totalMinor, 0) / 100,
    [bookings],
  );

  if (!def) {
    return (
      <div className="rounded-xl border border-hh-line bg-hh-surface p-6 text-sm text-hh-sub">
        Service page not found. <Link to="/admin/catalog" className="text-hh-link">Open Categories & catalog</Link>
      </div>
    );
  }

  const addCatalogItem = async (e: FormEvent) => {
    e.preventDefault();
    if (!def.backendCategory || !code.trim() || !name.trim()) return;
    setError('');
    setMsg('');
    try {
      const created = await createCatalogItem({
        category: def.backendCategory,
        code: code.trim().toUpperCase(),
        name: name.trim(),
        description: desc.trim(),
      });
      setCatalog(prev => [created, ...prev]);
      setCode('');
      setName('');
      setDesc('');
      setMsg(`Added catalog item ${created.code}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add catalog item');
    }
  };

  const approveTripFare = async (trip: AdminTripItem) => {
    setError('');
    setMsg('');
    try {
      const target = trip.finalFareMinor ?? trip.fareEstimateMinor;
      await reviewAdminTripFare(trip.id, target, `Approved from ${def.shortTitle} admin page`);
      setTrips(prev => prev.map(t => (t.id === trip.id ? { ...t, fareStatus: 'approved', finalFareMinor: target } : t)));
      setMsg(`Approved fare ${formatInr(target / 100)}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not approve fare');
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={def.title}
        subtitle={def.description}
        actions={
          <StatusBadge
            label={def.release === 1 ? 'Release 1 · Live' : 'Release 2 · Planned'}
            tone={def.release === 1 ? 'good' : 'neutral'}
          />
        }
      />

      {error && <div className="rounded-lg border border-hh-red/20 bg-hh-red-tint px-4 py-3 text-sm text-hh-bad">{error}</div>}
      {msg && <div className="rounded-lg border border-hh-green/20 bg-hh-green-tint px-4 py-3 text-sm text-hh-good">{msg}</div>}

      {def.release === 2 ? (
        <div className="space-y-4">
          <div className="rounded-xl border border-hh-line bg-hh-surface p-5 space-y-2">
            <h2 className="text-sm font-semibold text-hh-ink">Service blueprint</h2>
            <p className="text-xs text-hh-sub">Engine: <span className="font-medium text-hh-ink">{def.engine}</span></p>
            <p className="text-xs text-hh-sub">
              This service is scheduled for Release 2. You can design and publish its dynamic partner onboarding form below right now.
            </p>
          </div>
          {authMode === 'server' ? (
            <ServiceFormBuilder category={categoryKeyForDef(def)} title={def.shortTitle} />
          ) : (
            <DocumentRulesEditor category={categoryKeyForDef(def)} title={def.shortTitle} />
          )}
        </div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-4">
            <StatCard label="Bookings" value={bookings.length} />
            <StatCard label="Catalog items" value={catalog.length} />
            <StatCard label="Active policies" value={pricingPolicies.length + cancelPolicies.length + codPolicies.length} />
            <StatCard label={def.backendCategory === 'ambulance' ? 'Trips' : 'Booking value'} value={def.backendCategory === 'ambulance' ? trips.length : formatInr(totalRevenue)} />
          </div>

          <nav className="flex gap-2 overflow-x-auto border-b border-hh-line pb-2">
            {(['overview', 'form', 'bookings', 'catalog', 'policies', 'partners'] as const).map(t => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={`whitespace-nowrap rounded-lg px-3 py-2 text-xs font-medium capitalize cursor-pointer ${
                  tab === t ? 'bg-hh-primary text-white' : 'text-hh-sub hover:bg-hh-bg'
                }`}
              >
                {t === 'form'
                  ? 'Onboarding form'
                  : t === 'bookings' && def.backendCategory === 'ambulance'
                    ? 'Trips & Bookings'
                    : t}
              </button>
            ))}
          </nav>

          {tab === 'form' && (
            <div key="tab-form" className="hh-admin-tab-enter">
              {authMode === 'server' ? (
                <ServiceFormBuilder category={categoryKeyForDef(def)} title={def.shortTitle} />
              ) : (
                <DocumentRulesEditor category={categoryKeyForDef(def)} title={def.shortTitle} />
              )}
            </div>
          )}

          {tab === 'overview' && (
            <div key="tab-overview" className="hh-admin-tab-enter grid gap-4 lg:grid-cols-2">
              <div className="rounded-xl border border-hh-line bg-hh-surface p-5 space-y-2 text-xs">
                <h2 className="text-sm font-semibold text-hh-ink">Configuration summary</h2>
                <p className="text-hh-sub">Engine: <span className="font-medium text-hh-ink">{def.engine}</span></p>
                <p className="text-hh-sub">Backend category key: <code className="text-hh-ink">{def.backendCategory}</code></p>
                <p className="text-hh-sub">Mode: <span className="font-medium text-hh-ink">{authMode}</span></p>
              </div>
              <div className="rounded-xl border border-hh-line bg-hh-surface p-5 space-y-2 text-xs">
                <h2 className="text-sm font-semibold text-hh-ink">Required partner documents</h2>
                <ul className="list-disc pl-5 text-hh-sub space-y-1">
                  {def.keyDocs.map(doc => <li key={doc}>{doc}</li>)}
                </ul>
              </div>
            </div>
          )}

          {tab === 'bookings' && (
            <div className="space-y-4">
              {def.backendCategory === 'ambulance' && (
                <div className="rounded-xl border border-hh-line bg-hh-surface overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-hh-line bg-hh-bg text-hh-sub">
                      <tr><th className="px-4 py-3">Kind</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Estimate</th><th className="px-4 py-3">Final</th><th className="px-4 py-3">Fare status</th><th className="px-4 py-3">Action</th></tr>
                    </thead>
                    <tbody>
                      {trips.length === 0 ? (
                        <tr><td className="px-4 py-4 text-hh-sub" colSpan={6}>No ambulance trips yet.</td></tr>
                      ) : trips.map(t => (
                        <tr key={t.id} className="border-b border-hh-line last:border-0">
                          <td className="px-4 py-3 font-medium text-hh-ink">{t.requestKind}</td>
                          <td className="px-4 py-3"><StatusBadge label={t.status} tone="info" /></td>
                          <td className="px-4 py-3 tabular-nums">{formatInr(t.fareEstimateMinor / 100)}</td>
                          <td className="px-4 py-3 tabular-nums">{t.finalFareMinor !== null ? formatInr(t.finalFareMinor / 100) : '—'}</td>
                          <td className="px-4 py-3"><StatusBadge label={t.fareStatus} tone={t.fareStatus === 'approved' ? 'good' : 'warn'} /></td>
                          <td className="px-4 py-3">
                            {t.fareStatus === 'pending_review' && (
                              <button type="button" onClick={() => void approveTripFare(t)} className="font-medium text-hh-link cursor-pointer">
                                Approve fare
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="rounded-xl border border-hh-line bg-hh-surface overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-hh-line bg-hh-bg text-hh-sub">
                    <tr><th className="px-4 py-3">Reference</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Payment</th><th className="px-4 py-3">Total</th></tr>
                  </thead>
                  <tbody>
                    {bookings.length === 0 ? (
                      <tr><td className="px-4 py-4 text-hh-sub" colSpan={4}>No {def.shortTitle.toLowerCase()} bookings yet.</td></tr>
                    ) : bookings.map(b => (
                      <tr key={b.id} className="border-b border-hh-line last:border-0">
                        <td className="px-4 py-3 font-medium tabular-nums text-hh-ink">{b.displayRef}</td>
                        <td className="px-4 py-3"><StatusBadge label={b.status} tone="info" /></td>
                        <td className="px-4 py-3"><StatusBadge label={b.paymentStatus} tone="warn" /></td>
                        <td className="px-4 py-3 tabular-nums text-hh-ink">{formatInr(b.totalMinor / 100)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'catalog' && (
            <div className="space-y-4">
              {authMode === 'server' && (
                <form onSubmit={e => void addCatalogItem(e)} className="rounded-xl border border-hh-line bg-hh-surface p-4 flex flex-wrap gap-2">
                  <input value={code} onChange={e => setCode(e.target.value)} placeholder="Code (e.g. DOC-PED)" className="rounded border border-hh-line bg-hh-bg px-3 py-2 text-xs" required />
                  <input value={name} onChange={e => setName(e.target.value)} placeholder="Item name" className="flex-1 min-w-[160px] rounded border border-hh-line bg-hh-bg px-3 py-2 text-xs" required />
                  <input value={desc} onChange={e => setDesc(e.target.value)} placeholder="Description (optional)" className="flex-1 min-w-[160px] rounded border border-hh-line bg-hh-bg px-3 py-2 text-xs" />
                  <button type="submit" className="rounded bg-hh-primary px-4 py-2 text-xs font-medium text-white cursor-pointer">
                    Add to {def.shortTitle}
                  </button>
                </form>
              )}
              <div className="rounded-xl border border-hh-line bg-hh-surface overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-hh-line bg-hh-bg text-hh-sub">
                    <tr><th className="px-4 py-3">Code</th><th className="px-4 py-3">Name</th><th className="px-4 py-3">Description</th></tr>
                  </thead>
                  <tbody>
                    {catalog.length === 0 ? (
                      <tr><td className="px-4 py-4 text-hh-sub" colSpan={3}>No catalog items yet.</td></tr>
                    ) : catalog.map(item => (
                      <tr key={item.id} className="border-b border-hh-line last:border-0">
                        <td className="px-4 py-3 font-medium tabular-nums text-hh-ink">{item.code}</td>
                        <td className="px-4 py-3 text-hh-ink">{item.name}</td>
                        <td className="px-4 py-3 text-hh-sub">{item.description || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'policies' && def.backendCategory && (
            <div key="tab-policies" className="hh-admin-tab-enter">
              <ServicePoliciesPanel
              category={def.backendCategory}
              pricingPolicies={pricingPolicies}
              cancelPolicies={cancelPolicies}
              codPolicies={codPolicies}
              canEdit={authMode === 'server'}
              onSaved={async message => {
                const cat = def.backendCategory!;
                const [pp, cp, cod] = await Promise.all([
                  fetchAdminPolicies('pricing').catch(() => ({ items: [] })),
                  fetchAdminPolicies('cancellation').catch(() => ({ items: [] })),
                  fetchAdminPolicies('cod').catch(() => ({ items: [] })),
                ]);
                setPricingPolicies(pp.items.filter(p => p.category === cat));
                setCancelPolicies(cp.items.filter(p => p.category === cat));
                setCodPolicies(cod.items.filter(p => p.category === cat));
                setMsg(message);
              }}
            />
            </div>
          )}

          {tab === 'partners' && (
            <div className="rounded-xl border border-hh-line bg-hh-surface p-4 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-hh-ink">Registered partner organizations</h3>
                <Link to="/admin/partners" className="text-hh-link font-medium">Open full Partners review →</Link>
              </div>
              {providers.length === 0 ? (
                <p className="text-hh-sub">No provider organizations yet.</p>
              ) : providers.map(p => (
                <div key={p.id} className="flex items-center justify-between border-t border-hh-line pt-2">
                  <div>
                    <div className="font-medium text-hh-ink">{p.displayName}</div>
                    <div className="text-hh-sub">{p.legalName}</div>
                  </div>
                  <StatusBadge label={p.status} tone={p.status === 'active' ? 'good' : p.status === 'suspended' ? 'bad' : 'warn'} />
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
