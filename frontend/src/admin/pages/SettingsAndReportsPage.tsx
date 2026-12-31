import { CheckCircle2, Download, Save } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { DataTable, PageHeader, StatCard, formatInr, type Column } from '../components/ui';
import { useAdmin } from '../store/adminStore';
import { LiveReportsExportView, LiveSettingsView } from './LiveAdminViews';
import { csvCell } from '../store/csv';
import type { Partner } from '../types';

export function SettingsPage() {
  const { authMode, state, updateState, logAction } = useAdmin();
  if (authMode === 'server') {
    return <LiveSettingsView />;
  }
  const [draft, setDraft] = useState(state.settings);
  const [saved, setSaved] = useState(false);
  const [areaState, setAreaState] = useState('');
  const [areaDistrict, setAreaDistrict] = useState('');
  const [areaPins, setAreaPins] = useState('');
  const [areaError, setAreaError] = useState('');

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
        subtitle="Edit admin demo settings for tracking, service areas, app versions, and maintenance notices"
      />

      <form onSubmit={handleSave} className="rounded-xl border border-hh-line bg-hh-surface p-5 space-y-5">
        <div className="flex items-start justify-between gap-4 rounded-lg border border-hh-line bg-hh-bg p-4">
          <div>
            <div className="text-sm font-medium text-hh-ink">Web app live tracking (J1)</div>
            <div className="text-xs text-hh-sub">Admin demo toggle only. The current web shells have no live GPS map.</div>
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
            Mark demo maintenance notice active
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
                <button type="button" onClick={() => setDraft(prev => ({ ...prev, serviceAreas: prev.serviceAreas.map((item, index) => index === idx ? { ...item, active: !item.active } : item) }))} className="text-xs font-medium text-hh-link">{area.active ? 'Active · pause' : 'Paused · activate'}</button>
              </div>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap gap-2"><input value={areaState} onChange={event => setAreaState(event.target.value)} placeholder="State" aria-label="New area state" className="h-9 rounded-lg border border-hh-line px-2 text-xs" /><input value={areaDistrict} onChange={event => setAreaDistrict(event.target.value)} placeholder="District" aria-label="New area district" className="h-9 rounded-lg border border-hh-line px-2 text-xs" /><input value={areaPins} onChange={event => setAreaPins(event.target.value)} placeholder="6-digit PINs, comma separated" aria-label="New area PIN codes" className="h-9 rounded-lg border border-hh-line px-2 text-xs" /><button type="button" onClick={() => { const stateName = areaState.trim(); const districtName = areaDistrict.trim(); const pins = areaPins.replaceAll(' ', ''); if (!stateName || !districtName || !/^\d{6}(,\d{6})*$/.test(pins) || draft.serviceAreas.some(area => area.state.toLowerCase() === stateName.toLowerCase() && area.district.toLowerCase() === districtName.toLowerCase())) { setAreaError('Enter a new state and district with comma-separated 6-digit PINs.'); return; } setDraft(prev => ({ ...prev, serviceAreas: [...prev.serviceAreas, { state: stateName, district: districtName, pincodes: pins, active: true }] })); setAreaState(''); setAreaDistrict(''); setAreaPins(''); setAreaError(''); }} className="h-9 rounded-lg border border-hh-line px-3 text-xs font-medium">Add area</button></div>
          {areaError && <p role="alert" className="mt-1 text-xs text-hh-bad">{areaError}</p>}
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
  const { authMode, state, logAction } = useAdmin();
  if (authMode === 'server') {
    return <LiveReportsExportView />;
  }
  const [district, setDistrict] = useState('all');
  const [service, setService] = useState('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  const filteredSettlements = state.settlements.filter(row => {
    const booking = state.bookings.find(item => item.id === row.bookingId);
    return (district === 'all' || booking?.district === district) && (service === 'all' || booking?.kind === service) &&
      (!from || row.date.slice(0, 10) >= from) && (!to || row.date.slice(0, 10) <= to);
  });
  const totalGross = filteredSettlements.reduce((s, r) => s + r.grossAmount, 0);
  const totalTax = filteredSettlements.reduce((s, r) => s + r.gstOnFee + r.tcs + r.tds, 0);
  const totalRefunds = state.refunds.filter(refund => filteredSettlements.some(row => row.bookingId === refund.bookingId)).reduce((s, r) => s + r.amount, 0);

  const exportCsv = () => {
    const header = 'Booking,Partner,Gross,PlatformFee,GST,TCS,TDS,NetPayout,Status\n';
    const rows = filteredSettlements
      .map(s => [s.bookingId, s.partnerName, s.grossAmount, s.platformFee, s.gstOnFee, s.tcs, s.tds, s.netPayout, s.status].map(csvCell).join(','))
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'happy-health-24-finance-report.csv';
    a.click();
    URL.revokeObjectURL(url);
    logAction('Exported filtered demo settlement CSV', 'happy-health-24-finance-report.csv');
  };

  const partnerPerfCols: Column<Partner>[] = [
    { key: 'name', header: 'Partner', render: r => <Link to={`/admin/partners/${r.id}`} className="font-medium text-hh-link">{r.businessName}</Link> },
    { key: 'cat', header: 'Category', render: r => <span className="capitalize">{r.category}</span> },
    { key: 'acc', header: 'Acceptance', align: 'right', render: r => `${r.acceptanceRate}%` },
    { key: 'can', header: 'Cancellation', align: 'right', render: r => `${r.cancellationRate}%` },
    { key: 'rat', header: 'Rating', align: 'right', render: r => `${r.rating} ★` },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Reports & CSV export"
        subtitle="Filtered sample settlement totals and partner performance (K1–K2)"
        actions={
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-hh-primary px-3.5 text-sm font-medium text-white cursor-pointer"
          >
            <Download className="h-4 w-4" strokeWidth={1.5} />
            Export filtered CSV
          </button>
        }
      />

      <div className="flex flex-wrap gap-2"><select value={district} onChange={event => setDistrict(event.target.value)} aria-label="District" className="h-9 rounded-lg border border-hh-line px-2"><option value="all">All districts</option>{[...new Set(state.bookings.map(booking => booking.district))].map(value => <option key={value}>{value}</option>)}</select><select value={service} onChange={event => setService(event.target.value)} aria-label="Service" className="h-9 rounded-lg border border-hh-line px-2"><option value="all">All services</option>{[...new Set(state.bookings.map(booking => booking.kind))].map(value => <option key={value}>{value}</option>)}</select><input type="date" value={from} onChange={event => setFrom(event.target.value)} aria-label="From date" className="h-9 rounded-lg border border-hh-line px-2" /><input type="date" value={to} onChange={event => setTo(event.target.value)} aria-label="To date" className="h-9 rounded-lg border border-hh-line px-2" /></div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Settlement gross volume" value={formatInr(totalGross)} />
        <StatCard label="Sample GST + TCS + TDS lines" value={formatInr(totalTax)} />
        <StatCard label="Linked sample refunds" value={formatInr(totalRefunds)} />
      </div>

      <div className="rounded-xl border border-hh-line bg-hh-surface p-4 text-sm text-hh-ink"><h2 className="font-semibold">Settlement rows in this report</h2>{filteredSettlements.length ? filteredSettlements.map(row => <div key={row.id} className="flex justify-between border-t border-hh-line py-2"><Link to={`/admin/finance/settlements/${row.id}`} className="text-hh-link">{row.bookingId} · {row.partnerName}</Link><span>{formatInr(row.grossAmount)} gross · {formatInr(row.netPayout)} payout</span></div>) : <p className="pt-2 text-hh-sub">No settlement rows for these filters.</p>}</div>

      <div className="space-y-2">
        <h2 className="text-sm font-semibold text-hh-ink">Partner performance (K2)</h2>
        <DataTable rows={state.partners.filter(partner => (district === 'all' || partner.city === district) && (service === 'all' || partner.category === service))} columns={partnerPerfCols} rowKey={r => r.id} />
      </div>
    </div>
  );
}
