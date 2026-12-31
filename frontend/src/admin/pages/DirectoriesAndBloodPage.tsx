import { Upload } from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { DataTable, PageHeader, ReasonModal, StatusBadge, formatInr, type Column } from '../components/ui';
import { useAdmin } from '../store/adminStore';
import { LiveEmptyDirectoryView } from './LiveAdminViews';
import { previewDirectoryCsv } from '../store/directoryCsv';
import type { BloodBankItem, DirectoryEntry, ResaleListing } from '../types';

export function DirectoriesAndBloodPage() {
  const { authMode, state, updateState, logAction } = useAdmin();
  if (authMode === 'server') {
    return <LiveEmptyDirectoryView title="Directories & blood banks" />;
  }
  const [params] = useSearchParams();
  const requestedTab = params.get('tab');
  const [tab, setTab] = useState<'directories' | 'mediclaim' | 'blood' | 'resale'>(requestedTab === 'blood' || requestedTab === 'resale' ? requestedTab : 'directories');
  const [uploadPreview, setUploadPreview] = useState<{
    fileName: string;
    rows: DirectoryEntry[];
    errors: { row: number; message: string }[];
  } | null>(null);
  const [uploadError, setUploadError] = useState('');
  const [bloodTarget, setBloodTarget] = useState<BloodBankItem | null>(null);
  const [resaleTarget, setResaleTarget] = useState<ResaleListing | null>(null);

  const readUpload = async (file?: File) => {
    if (!file) return;
    setUploadError('');
    setUploadPreview(null);
    if (!file.name.toLowerCase().endsWith('.csv') || file.size > 1_000_000) {
      setUploadError('Choose a CSV file smaller than 1 MB.');
      return;
    }
    try {
      setUploadPreview({ fileName: file.name, ...previewDirectoryCsv(await file.text()) });
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : 'Could not read CSV');
    }
  };

  const applyValidRows = () => {
    if (!uploadPreview) return;
    updateState(prev => ({
      ...prev,
      directories: [
        ...uploadPreview.rows.map(row => ({ ...row, id: crypto.randomUUID() })),
        ...prev.directories.filter(old => !uploadPreview.rows.some(row =>
          row.directoryType === old.directoryType && row.name === old.name && row.district === old.district)),
      ],
    }));
    logAction('Applied demo directory CSV upload', `${uploadPreview.fileName} (${uploadPreview.rows.length} rows)`);
    setUploadPreview(null);
  };

  const dirCols: Column<DirectoryEntry>[] = [
    { key: 'type', header: 'Directory', render: r => <StatusBadge label={r.directoryType} tone="info" /> },
    { key: 'name', header: 'Name', render: r => <span className="font-medium text-hh-ink">{r.name}</span> },
    { key: 'cat', header: 'Category', render: r => r.category },
    { key: 'loc', header: 'Location', render: r => `${r.district}, ${r.state}` },
    { key: 'upd', header: 'Last updated (I1)', render: r => <span className="text-xs tabular-nums text-hh-sub">{r.lastUpdated}</span> },
    { key: 'details', header: 'Record', align: 'right', render: row => <Link to={`/admin/directories/entries/${row.id}`} className="text-xs font-medium text-hh-link">Open details →</Link> },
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
    { key: 'review', header: 'Review', align: 'right', render: bank => bank.reportedChats > 0 ? <button type="button" onClick={() => setBloodTarget(bank)} className="text-xs font-medium text-hh-link">Review {bank.reportedChats} sample reports</button> : <span className="text-xs text-hh-sub">No reports</span> },
    { key: 'details', header: 'Record', align: 'right', render: row => <Link to={`/admin/directories/blood/${row.id}`} className="text-xs font-medium text-hh-link">Open details →</Link> },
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
              onClick={() => { updateState(prev => ({ ...prev, resaleListings: prev.resaleListings.map(x => (x.id === r.id ? { ...x, status: 'approved' } : x)) })); logAction('Approved demo resale listing', r.id); }}
              className="h-8 rounded-lg bg-hh-primary px-2.5 text-xs font-medium text-white cursor-pointer"
            >
              Approve
            </button>
            <button
              type="button"
              onClick={() => setResaleTarget(r)}
              className="h-8 rounded-lg border border-hh-line px-2.5 text-xs font-medium text-hh-bad cursor-pointer"
            >
              Remove
            </button>
          </div>
        ) : (
          <span className="text-xs text-hh-sub">Reviewed</span>
        ),
    },
    { key: 'details', header: 'Record', align: 'right', render: row => <Link to={`/admin/directories/resale/${row.id}`} className="text-xs font-medium text-hh-link">Open details →</Link> },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Directories, blood & resale"
        subtitle="CSV import preview, Mediclaim toggles, Blood Bank chat moderation, and Resale approvals in the admin demo"
        actions={
          <label className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-hh-primary px-3.5 text-sm font-medium text-white cursor-pointer">
            <Upload className="h-4 w-4" strokeWidth={1.5} />
            Choose CSV
            <input type="file" accept=".csv,text/csv" className="sr-only" onChange={event => { void readUpload(event.target.files?.[0]); event.target.value = ''; }} />
          </label>
        }
      />

      {uploadError && <p role="alert" className="text-sm text-hh-bad">{uploadError}</p>}
      <ReasonModal open={Boolean(bloodTarget)} title="Review sample blood chat reports" description="This records a demo moderation decision. The original chat messages are not present in the fixture." confirmLabel="Resolve sample reports" onCancel={() => setBloodTarget(null)} onConfirm={reason => { if (!bloodTarget) return; updateState(prev => ({ ...prev, bloodBanks: prev.bloodBanks.map(bank => bank.id === bloodTarget.id ? { ...bank, reportedChats: 0 } : bank) })); logAction('Resolved demo blood chat reports', bloodTarget.id, reason); setBloodTarget(null); }} />
      <ReasonModal open={Boolean(resaleTarget)} title="Remove sample resale listing" description="Record the moderation reason in the admin audit trail." confirmLabel="Remove listing" onCancel={() => setResaleTarget(null)} onConfirm={reason => { if (!resaleTarget) return; updateState(prev => ({ ...prev, resaleListings: prev.resaleListings.map(item => item.id === resaleTarget.id ? { ...item, status: 'removed' } : item) })); logAction('Removed demo resale listing', resaleTarget.id, reason); setResaleTarget(null); }} />

      {uploadPreview && (
        <div className="rounded-xl border border-hh-highlight/50 bg-hh-amber-tint p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-sm font-semibold text-hh-ink">Upload preview: {uploadPreview.fileName}</div>
              <div className="text-xs text-hh-amber">
                {uploadPreview.rows.length} valid rows · {uploadPreview.errors.length} rows with errors (I5)
              </div>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => setUploadPreview(null)} className="h-8 rounded-lg border border-hh-line bg-hh-surface px-3 text-xs font-medium text-hh-ink cursor-pointer">
                Discard
              </button>
              <button type="button" onClick={applyValidRows} disabled={!uploadPreview.rows.length} className="h-8 rounded-lg bg-hh-primary px-3 text-xs font-medium text-white cursor-pointer disabled:opacity-50">
                Apply {uploadPreview.rows.length} valid rows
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
