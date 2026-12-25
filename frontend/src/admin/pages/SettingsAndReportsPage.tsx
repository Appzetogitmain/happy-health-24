import { CheckCircle2, Download, Save } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { DataTable, PageHeader, StatCard, StatusBadge, formatInr, type Column } from '../components/ui';
import { useAdmin } from '../store/adminStore';
import type { Partner } from '../types';

export function SettingsPage() {
  const { state, updateState, logAction } = useAdmin();
  const [draft, setDraft] = useState(state.settings);
  const [saved, setSaved] = useState(false);

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    updateState(prev => ({ ...prev, settings: draft }));
    logAction('Updated platform settings', `Web live tracking: ${draft.webLiveTrackingEnabled ? 'ON' : 'OFF'}`);
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  return (
    <div className="space-y-5 max-w-3xl">
      <PageHeader
        title="Platform settings"
        subtitle="Control web live tracking (off by default), serviceability areas, minimum app versions, and maintenance notices"
      />

      <form onSubmit={handleSave} className="rounded-xl border border-hh-line bg-hh-surface p-5 space-y-5">
        <div className="flex items-start justify-between gap-4 rounded-lg border border-hh-line bg-hh-bg p-4">
          <div>
            <div className="text-sm font-medium text-hh-ink">Web app live tracking (J1)</div>
            <div className="text-xs text-hh-sub">Off by default per Web SOW rule. Enables live GPS map on /user and /rider web portals.</div>
          </div>
          <input
            type="checkbox"
            checked={draft.webLiveTrackingEnabled}
            onChange={e => setDraft({ ...draft, webLiveTrackingEnabled: e.target.checked })}
            className="mt-1 h-4 w-4 cursor-pointer"
            aria-label="Enable web live tracking"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-hh-sub">Min Android version (J3)</label>
            <input
              type="text"
              value={draft.minAndroidVersion}
              onChange={e => setDraft({ ...draft, minAndroidVersion: e.target.value })}
              className="mt-1 h-10 w-full rounded-lg border border-hh-line bg-hh-bg px-3 text-sm tabular-nums text-hh-ink"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-hh-sub">Min iOS version (J3)</label>
            <input
              type="text"
              value={draft.minIosVersion}
              onChange={e => setDraft({ ...draft, minIosVersion: e.target.value })}
              className="mt-1 h-10 w-full rounded-lg border border-hh-line bg-hh-bg px-3 text-sm tabular-nums text-hh-ink"
            />
          </div>
        </div>

        <div className="space-y-2">
          <label className="flex items-center gap-2 text-sm text-hh-ink">
            <input
              type="checkbox"
              checked={draft.maintenanceActive}
              onChange={e => setDraft({ ...draft, maintenanceActive: e.target.checked })}
            />
            Show maintenance notice in apps
          </label>
          <input
            type="text"
            value={draft.maintenanceNotice}
            onChange={e => setDraft({ ...draft, maintenanceNotice: e.target.value })}
            placeholder="Scheduled maintenance window message"
            className="h-10 w-full rounded-lg border border-hh-line bg-hh-bg px-3 text-sm text-hh-ink"
          />
        </div>

        <div>
          <div className="text-xs font-medium text-hh-sub mb-2">Service areas (J2)</div>
          <div className="divide-y divide-hh-line rounded-lg border border-hh-line">
            {draft.serviceAreas.map((area, idx) => (
              <div key={`${area.district}-${idx}`} className="flex items-center justify-between px-3.5 py-2.5 text-sm">
                <div>
                  <span className="font-medium text-hh-ink">{area.district}, {area.state}</span>
                  <span className="ml-2 text-xs tabular-nums text-hh-sub">({area.pincodes})</span>
                </div>
                <StatusBadge label={area.active ? 'Active' : 'Paused'} tone={area.active ? 'good' : 'neutral'} />
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button type="submit" className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-hh-primary px-4 text-sm font-medium text-white cursor-pointer">
            <Save className="h-4 w-4" strokeWidth={1.5} />
            Save settings
          </button>
          {saved && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-hh-good">
              <CheckCircle2 className="h-4 w-4" strokeWidth={1.5} />
              Saved
            </span>
          )}
        </div>
      </form>
    </div>
  );
}

export function ReportsPage() {
  const { state, logAction } = useAdmin();

  const totalGross = state.settlements.reduce((s, r) => s + r.grossAmount, 0);
  const totalTax = state.settlements.reduce((s, r) => s + r.gstOnFee + r.tcs + r.tds, 0);
  const totalRefunds = state.refunds.reduce((s, r) => s + r.amount, 0);

  const exportCsv = () => {
    const header = 'Booking,Partner,Gross,PlatformFee,GST,TCS,TDS,NetPayout,Status\n';
    const rows = state.settlements
      .map(s => `${s.bookingId},"${s.partnerName}",${s.grossAmount},${s.platformFee},${s.gstOnFee},${s.tcs},${s.tds},${s.netPayout},${s.status}`)
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'happy-health-24-finance-report.csv';
    a.click();
    URL.revokeObjectURL(url);
    logAction('Exported financial & partner report CSV', 'happy-health-24-finance-report.csv');
  };

  const partnerPerfCols: Column<Partner>[] = [
    { key: 'name', header: 'Partner', render: r => <span className="font-medium text-hh-ink">{r.businessName}</span> },
    { key: 'cat', header: 'Category', render: r => <span className="capitalize">{r.category}</span> },
    { key: 'acc', header: 'Acceptance', align: 'right', render: r => `${r.acceptanceRate}%` },
    { key: 'can', header: 'Cancellation', align: 'right', render: r => `${r.cancellationRate}%` },
    { key: 'rat', header: 'Rating', align: 'right', render: r => `${r.rating} ★` },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Reports & Excel/CSV export"
        subtitle="Bookings, revenue, payouts, taxes, refunds, and partner performance (K1–K2)"
        actions={
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-hh-primary px-3.5 text-sm font-medium text-white cursor-pointer"
          >
            <Download className="h-4 w-4" strokeWidth={1.5} />
            Export CSV (Excel)
          </button>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Settlement gross volume" value={formatInr(totalGross)} />
        <StatCard label="GST + TCS + TDS collected" value={formatInr(totalTax)} />
        <StatCard label="Total refunds" value={formatInr(totalRefunds)} />
      </div>

      <div className="space-y-2">
        <h2 className="text-sm font-semibold text-hh-ink">Partner performance (K2)</h2>
        <DataTable rows={state.partners} columns={partnerPerfCols} rowKey={r => r.id} />
      </div>
    </div>
  );
}
