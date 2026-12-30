import { CheckCircle2, FileText, XCircle } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { DataTable, FilterBar, PageHeader, SplitDrawer, StatusBadge, type Column } from '../components/ui';
import { useAdmin } from '../store/adminStore';
import { LiveVerificationView } from './LiveAdminViews';
import { DEMO_TODAY, documentStatus, documentsReady } from '../store/demoRules';
import type { ComplianceDoc, DocStatus, VerificationCheck } from '../types';

type QueueItem = {
  id: string;
  kind: 'Partner' | 'Rider';
  name: string;
  subLabel: string;
  city: string;
  status: string;
  checks: VerificationCheck;
  docs: ComplianceDoc[];
};

const DOC_TONE: Record<DocStatus, 'good' | 'info' | 'warn' | 'bad'> = {
  verified: 'good',
  pending: 'info',
  expiring_soon: 'warn',
  expired: 'bad',
  rejected: 'bad',
};

export function VerificationPage() {
  const { authMode, state, updateState, logAction } = useAdmin();
  if (authMode === 'server') {
    return <LiveVerificationView />;
  }
  const [params] = useSearchParams();
  const [tab, setTab] = useState<'pending' | 'expiring' | 'expired' | 'all'>('pending');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(params.get('id'));
  const [rejectDocId, setRejectDocId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [renewalDate, setRenewalDate] = useState('');

  const items: QueueItem[] = useMemo(() => {
    const pItems: QueueItem[] = state.partners.map(p => ({
      id: p.id,
      kind: 'Partner',
      name: p.businessName,
      subLabel: `${p.category} · ${p.code}`,
      city: p.city,
      status: p.status,
      checks: p.checks,
      docs: p.docs,
    }));
    const rItems: QueueItem[] = state.riders.map(r => ({
      id: r.id,
      kind: 'Rider',
      name: r.name,
      subLabel: `${r.role} · ${r.partnerCode}`,
      city: r.city,
      status: r.status,
      checks: r.checks,
      docs: r.docs,
    }));
    return [...pItems, ...rItems];
  }, [state.partners, state.riders]);

  const filtered = items.filter(item => {
    if (search && !`${item.name} ${item.subLabel} ${item.city}`.toLowerCase().includes(search.toLowerCase())) {
      return false;
    }
    if (tab === 'pending') {
      return item.status === 'pending' || item.docs.some(d => documentStatus(d) === 'pending');
    }
    if (tab === 'expiring') {
      return item.docs.some(d => documentStatus(d) === 'expiring_soon');
    }
    if (tab === 'expired') {
      return item.docs.some(d => documentStatus(d) === 'expired');
    }
    return true;
  });

  const selected = items.find(i => i.id === selectedId) ?? null;

  const updateDoc = (item: QueueItem, docId: string, nextStatus: DocStatus, reason?: string, expiresAt?: string) => {
    if (item.kind === 'Partner') {
      updateState(prev => ({
        ...prev,
        partners: prev.partners.map(p => {
          if (p.id !== item.id) return p;
          const docs = p.docs.map(d =>
            d.id === docId ? { ...d, status: nextStatus, rejectionReason: reason, expiresAt: expiresAt ?? d.expiresAt } : d,
          );
          const allVerified = documentsReady(docs) && Object.values(p.checks).every(check => check === 'passed' || check === 'na');
          const canAutoApprove = p.status === 'pending' || p.status === 'hidden';
          return {
            ...p,
            docs,
            status: canAutoApprove && allVerified ? 'approved' : p.status,
            listingVisible: (p.status === 'approved' || canAutoApprove) && allVerified,
          };
        }),
      }));
    } else {
      updateState(prev => ({
        ...prev,
        riders: prev.riders.map(r => {
          if (r.id !== item.id) return r;
          const docs = r.docs.map(d =>
            d.id === docId ? { ...d, status: nextStatus, rejectionReason: reason, expiresAt: expiresAt ?? d.expiresAt } : d,
          );
          const allVerified = documentsReady(docs) && Object.values(r.checks).every(check => check === 'passed' || check === 'na');
          const canAutoApprove = r.status === 'pending';
          return {
            ...r,
            docs,
            status: canAutoApprove && allVerified ? 'approved' : r.status,
          };
        }),
      }));
    }
    logAction(
      nextStatus === 'verified' ? 'Approved demo document' : 'Rejected demo document',
      `${item.name} (${docId})`,
      reason,
    );
  };

  const cols: Column<QueueItem>[] = [
    {
      key: 'name',
      header: 'Entity',
      render: r => (
        <div>
          <div className="font-medium text-hh-ink">{r.name}</div>
          <div className="text-xs text-hh-sub">{r.subLabel} · {r.city}</div>
        </div>
      ),
    },
    {
      key: 'kind',
      header: 'Type',
      render: r => <StatusBadge label={r.kind} tone="info" />,
    },
    {
      key: 'checks',
      header: 'Auto checks (C2)',
      render: r => {
        const passed = [
          r.checks.bankPennyDrop,
          r.checks.panCheck,
          r.checks.gstinCheck,
          r.checks.abdmRegistry,
          r.checks.vehicleRc,
        ].filter(v => v === 'passed').length;
        return <span className="text-xs tabular-nums text-hh-sub">{passed} passed</span>;
      },
    },
    {
      key: 'docs',
      header: 'Documents',
      render: r => {
        const pending = r.docs.filter(d => documentStatus(d) === 'pending').length;
        const expired = r.docs.filter(d => documentStatus(d) === 'expired').length;
        const soon = r.docs.filter(d => documentStatus(d) === 'expiring_soon').length;
        if (expired > 0) return <StatusBadge label={`${expired} expired`} tone="bad" />;
        if (pending > 0) return <StatusBadge label={`${pending} pending`} tone="info" />;
        if (soon > 0) return <StatusBadge label={`${soon} expiring`} tone="warn" />;
        return <StatusBadge label="All verified" tone="good" />;
      },
    },
    {
      key: 'action',
      header: 'Review',
      align: 'right',
      render: r => (
        <button
          type="button"
          onClick={e => {
            e.stopPropagation();
            setSelectedId(r.id);
          }}
          className="h-8 rounded-lg border border-hh-line px-3 text-xs font-medium text-hh-link hover:bg-hh-bg cursor-pointer"
        >
          Inspect
        </button>
      ),
    },
  ];

  const checkBadges = (c: VerificationCheck) => [
    { label: 'Bank penny-drop', val: c.bankPennyDrop },
    { label: 'PAN', val: c.panCheck },
    { label: 'GSTIN', val: c.gstinCheck },
    { label: 'ABDM HFR/HPR', val: c.abdmRegistry },
    { label: 'Vehicle RC', val: c.vehicleRc },
    { label: 'Insurance', val: c.vehicleInsurance },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Verification & compliance queue"
        subtitle="Review KYC, automated API checks (Bank, PAN, GSTIN, ABDM, RC), and 30/15/7-day licence expiries"
      />

      <div className="flex flex-wrap items-center gap-2 border-b border-hh-line">
        {(
          [
            ['pending', 'Pending review'],
            ['expiring', 'Expiring soon (30/15/7d)'],
            ['expired', 'Expired (auto-hidden)'],
            ['all', 'All entities'],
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

      <FilterBar search={search} onSearch={setSearch} />

      <DataTable rows={filtered} columns={cols} rowKey={r => r.id} onRowClick={r => setSelectedId(r.id)} />

      <SplitDrawer
        open={Boolean(selected)}
        onClose={() => {
          setSelectedId(null);
          setRejectDocId(null);
        }}
        title={selected?.name ?? ''}
        subtitle={selected ? `${selected.kind} · ${selected.subLabel} · ${selected.city}` : ''}
      >
        {selected && (
          <div className="space-y-6">
            <div>
              <h3 className="text-xs font-medium text-hh-sub mb-2">Automated verification checks (C2)</h3>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {checkBadges(selected.checks).map(b => (
                  <div key={b.label} className="rounded-lg border border-hh-line bg-hh-bg px-3 py-2">
                    <div className="text-[11px] text-hh-sub">{b.label}</div>
                    <div className="mt-1">
                      <StatusBadge
                        label={b.val === 'na' ? 'Not required' : b.val}
                        tone={b.val === 'passed' ? 'good' : b.val === 'failed' ? 'bad' : 'neutral'}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              <h3 className="text-xs font-medium text-hh-sub">Category licence checklist</h3>
              {selected.docs.map(doc => (
                <div key={doc.id} className="rounded-xl border border-hh-line bg-hh-bg p-3.5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-medium text-hh-ink">{doc.label}</div>
                      <div className="mt-0.5 text-xs tabular-nums text-hh-sub">
                        {doc.number ? `No: ${doc.number}` : 'No number'}
                        {doc.expiresAt ? ` · Expires ${doc.expiresAt}` : ''}
                      </div>
                    </div>
                    <StatusBadge label={documentStatus(doc).replace('_', ' ')} tone={DOC_TONE[documentStatus(doc)]} />
                  </div>

                  <div className="flex items-center gap-2 rounded-lg border border-dashed border-hh-line bg-hh-surface px-3 py-2 text-xs text-hh-sub">
                    <FileText className="h-4 w-4 text-hh-link shrink-0" strokeWidth={1.5} />
                    <span className="truncate">{doc.previewLabel}</span>
                  </div>

                  {doc.rejectionReason && (
                    <div className="text-xs text-hh-bad">Rejected reason: {doc.rejectionReason}</div>
                  )}

                  {documentStatus(doc) === 'expired' && (
                    <label className="block text-xs text-hh-sub">Renewed expiry date
                      <input type="date" min={DEMO_TODAY} value={renewalDate} onChange={e => setRenewalDate(e.target.value)} className="mt-1 h-9 w-full rounded-lg border border-hh-line bg-hh-surface px-3 text-sm text-hh-ink" />
                    </label>
                  )}

                  {rejectDocId === doc.id ? (
                    <div className="space-y-2">
                      <input
                        type="text"
                        value={rejectReason}
                        onChange={e => setRejectReason(e.target.value)}
                        placeholder="Reason visible to partner/rider"
                        className="h-9 w-full rounded-lg border border-hh-line bg-hh-surface px-3 text-xs text-hh-ink"
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            if (!rejectReason.trim()) return;
                            updateDoc(selected, doc.id, 'rejected', rejectReason.trim());
                            setRejectDocId(null);
                            setRejectReason('');
                          }}
                          className="h-8 rounded-lg bg-hh-red px-3 text-xs font-medium text-white cursor-pointer"
                        >
                          Confirm reject
                        </button>
                        <button
                          type="button"
                          onClick={() => setRejectDocId(null)}
                          className="h-8 rounded-lg border border-hh-line px-3 text-xs text-hh-sub cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => { updateDoc(selected, doc.id, 'verified', undefined, documentStatus(doc) === 'expired' ? renewalDate : undefined); setRenewalDate(''); }}
                        disabled={documentStatus(doc) === 'expired' && (!renewalDate || renewalDate <= DEMO_TODAY)}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-hh-primary px-3 text-xs font-medium text-white cursor-pointer disabled:opacity-50"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                        {documentStatus(doc) === 'expired' ? 'Approve renewal' : 'Approve'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setRejectDocId(doc.id);
                          setRejectReason('');
                        }}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-hh-line bg-hh-surface px-3 text-xs font-medium text-hh-bad hover:bg-hh-red-tint cursor-pointer"
                      >
                        <XCircle className="h-3.5 w-3.5" strokeWidth={1.5} />
                        Reject
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </SplitDrawer>
    </div>
  );
}
