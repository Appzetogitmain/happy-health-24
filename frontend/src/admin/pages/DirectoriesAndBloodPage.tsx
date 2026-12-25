import { Upload } from 'lucide-react';
import { useState } from 'react';
import { DataTable, PageHeader, StatusBadge, formatInr, type Column } from '../components/ui';
import { useAdmin } from '../store/adminStore';
import type { BloodBankItem, DirectoryEntry, ResaleListing } from '../types';

export function DirectoriesAndBloodPage() {
  const { state, updateState, logAction } = useAdmin();
  const [tab, setTab] = useState<'directories' | 'mediclaim' | 'blood' | 'resale'>('directories');
  const [uploadPreview, setUploadPreview] = useState<{
    fileName: string;
    validRows: number;
    errors: { row: number; message: string }[];
  } | null>(null);

  const simulateBulkUpload = () => {
    setUploadPreview({
      fileName: 'pmjay_gujarat_dec2026.csv',
      validRows: 148,
      errors: [
        { row: 19, message: 'Missing district name' },
        { row: 84, message: 'Invalid helpline phone format' },
      ],
    });
  };

  const applyValidRows = () => {
    if (!uploadPreview) return;
    updateState(prev => ({
      ...prev,
      directories: [
        {
          id: `DIR-${Math.floor(10 + Math.random() * 89)}`,
          directoryType: 'PM-JAY',
          name: 'Bhailal Amin General Hospital (Bulk Import)',
          category: 'Trust / Charitable',
          district: 'Vadodara',
          state: 'Gujarat',
          helpline: '0265-2280300',
          lastUpdated: '2026-12-25',
        },
        ...prev.directories,
      ],
    }));
    logAction('Applied bulk directory upload', `${uploadPreview.fileName} (${uploadPreview.validRows} rows)`);
    setUploadPreview(null);
  };

  const dirCols: Column<DirectoryEntry>[] = [
    { key: 'type', header: 'Directory', render: r => <StatusBadge label={r.directoryType} tone="info" /> },
    { key: 'name', header: 'Name', render: r => <span className="font-medium text-hh-ink">{r.name}</span> },
    { key: 'cat', header: 'Category', render: r => r.category },
    { key: 'loc', header: 'Location', render: r => `${r.district}, ${r.state}` },
    { key: 'upd', header: 'Last updated (I1)', render: r => <span className="text-xs tabular-nums text-hh-sub">{r.lastUpdated}</span> },
  ];

  const bloodCols: Column<BloodBankItem>[] = [
    { key: 'name', header: 'Blood bank', render: r => <span className="font-medium text-hh-ink">{r.name}</span> },
    { key: 'loc', header: 'District', render: r => r.district },
    { key: 'lic', header: 'Licence', render: r => <span className="text-xs tabular-nums text-hh-sub">{r.licenceNo}</span> },
    { key: 'units', header: 'Units', align: 'right', render: r => r.unitsAvailable },
    {
      key: 'chat',
      header: 'Chat reports (E6)',
      align: 'right',
      render: r => (
        <StatusBadge label={r.reportedChats > 0 ? `${r.reportedChats} flagged` : 'Clean'} tone={r.reportedChats > 0 ? 'warn' : 'good'} />
      ),
    },
  ];

  const resaleCols: Column<ResaleListing>[] = [
    { key: 'item', header: 'Equipment', render: r => <span className="font-medium text-hh-ink">{r.itemName}</span> },
    { key: 'seller', header: 'Seller', render: r => `${r.sellerName} · ${r.district}` },
    { key: 'price', header: 'Price', align: 'right', render: r => formatInr(r.price) },
    { key: 'status', header: 'Status', render: r => <StatusBadge label={r.status} tone={r.status === 'approved' ? 'good' : r.status === 'pending' ? 'info' : 'bad'} /> },
    {
      key: 'act',
      header: 'Moderate',
      align: 'right',
      render: r =>
        r.status === 'pending' ? (
          <div className="flex justify-end gap-1.5">
            <button
              type="button"
              onClick={() => updateState(prev => ({ ...prev, resaleListings: prev.resaleListings.map(x => (x.id === r.id ? { ...x, status: 'approved' } : x)) }))}
              className="h-8 rounded-lg bg-hh-primary px-2.5 text-xs font-medium text-white cursor-pointer"
            >
              Approve
            </button>
            <button
              type="button"
              onClick={() => updateState(prev => ({ ...prev, resaleListings: prev.resaleListings.map(x => (x.id === r.id ? { ...x, status: 'removed' } : x)) }))}
              className="h-8 rounded-lg border border-hh-line px-2.5 text-xs font-medium text-hh-bad cursor-pointer"
            >
              Remove
            </button>
          </div>
        ) : (
          <span className="text-xs text-hh-sub">Reviewed</span>
        ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Directories, blood & resale"
        subtitle="Bulk CSV/Excel uploads with pre-apply error preview, Mediclaim toggles, Blood Bank chat moderation, and Resale approvals"
        actions={
          <button
            type="button"
            onClick={simulateBulkUpload}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-hh-primary px-3.5 text-sm font-medium text-white cursor-pointer"
          >
            <Upload className="h-4 w-4" strokeWidth={1.5} />
            Upload CSV / Excel
          </button>
        }
      />

      {uploadPreview && (
        <div className="rounded-xl border border-hh-highlight/50 bg-hh-amber-tint p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-sm font-semibold text-hh-ink">Upload preview: {uploadPreview.fileName}</div>
              <div className="text-xs text-hh-amber">
                {uploadPreview.validRows} valid rows · {uploadPreview.errors.length} rows with errors (I5)
              </div>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => setUploadPreview(null)} className="h-8 rounded-lg border border-hh-line bg-hh-surface px-3 text-xs font-medium text-hh-ink cursor-pointer">
                Discard
              </button>
              <button type="button" onClick={applyValidRows} className="h-8 rounded-lg bg-hh-primary px-3 text-xs font-medium text-white cursor-pointer">
                Apply {uploadPreview.validRows} valid rows
              </button>
            </div>
          </div>
          <ul className="space-y-1 text-xs text-hh-ink">
            {uploadPreview.errors.map(err => (
              <li key={err.row}>Row {err.row}: {err.message}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 border-b border-hh-line">
        {(
          [
            ['directories', 'PM-JAY, Hospitals & Insurers (I1, I2, I4)'],
            ['mediclaim', 'Mediclaim sub-modules (I3)'],
            ['blood', 'Blood banks & chat reports (E6)'],
            ['resale', 'Used equipment resale'],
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

      {tab === 'directories' && <DataTable rows={state.directories} columns={dirCols} rowKey={r => r.id} />}
      {tab === 'blood' && <DataTable rows={state.bloodBanks} columns={bloodCols} rowKey={r => r.id} />}
      {tab === 'resale' && <DataTable rows={state.resaleListings} columns={resaleCols} rowKey={r => r.id} />}

      {tab === 'mediclaim' && (
        <div className="rounded-xl border border-hh-line bg-hh-surface divide-y divide-hh-line max-w-xl">
          {state.settings.mediclaimModules.map(mod => (
            <div key={mod.id} className="flex items-center justify-between px-4 py-3">
              <span className="text-sm font-medium text-hh-ink">{mod.name}</span>
              <button
                type="button"
                onClick={() =>
                  updateState(prev => ({
                    ...prev,
                    settings: {
                      ...prev.settings,
                      mediclaimModules: prev.settings.mediclaimModules.map(m =>
                        m.id === mod.id ? { ...m, enabled: !m.enabled } : m,
                      ),
                    },
                  }))
                }
                className={`h-8 rounded-lg border px-3 text-xs font-medium cursor-pointer ${
                  mod.enabled ? 'border-hh-primary bg-hh-tint text-hh-link' : 'border-hh-line bg-hh-bg text-hh-sub'
                }`}
              >
                {mod.enabled ? 'Enabled' : 'Disabled'}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
