import { CheckCircle2, Download, Save } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { DataTable, PageHeader, StatusBadge, formatInr, type Column } from '../components/ui';
import { useAdmin } from '../store/adminStore';
import type { InvoiceRecord, RefundRecord, Rider, SettlementRecord } from '../types';

export function FinancePage() {
  const { state, updateState, logAction } = useAdmin();
  const [tab, setTab] = useState<'settlements' | 'rates' | 'cod' | 'refunds' | 'invoices'>('settlements');
  const [ratesDraft, setRatesDraft] = useState(state.financeRates);
  const [savedNotice, setSavedNotice] = useState(false);

  const settlePayout = (rec: SettlementRecord) => {
    const ref = `UTR${Math.floor(1000000000 + Math.random() * 8999999999)}`;
    updateState(prev => ({
      ...prev,
      settlements: prev.settlements.map(s => (s.id === rec.id ? { ...s, status: 'settled', bankRef: ref } : s)),
    }));
    logAction('Released partner settlement', `${rec.partnerName} (${formatInr(rec.netPayout)}, ${ref})`);
  };

  const settleRiderCod = (rider: Rider) => {
    if (rider.cashHeld <= 0) return;
    const ref = `UPI-${Math.floor(1000000000 + Math.random() * 8999999999)}`;
    updateState(prev => ({
      ...prev,
      riders: prev.riders.map(r => (r.id === rider.id ? { ...r, cashHeld: 0, cashBlocked: false } : r)),
      codSettlements: [
        {
          id: `COD-${Math.floor(100 + Math.random() * 899)}`,
          riderId: rider.id,
          riderName: rider.name,
          amount: rider.cashHeld,
          mode: 'UPI',
          reference: ref,
          date: '2026-12-25 12:15',
        },
        ...prev.codSettlements,
      ],
    }));
    logAction('Settled rider COD balance', `${rider.name} (${formatInr(rider.cashHeld)}, ${ref})`);
  };

  const saveRates = (e: FormEvent) => {
    e.preventDefault();
    updateState(prev => ({
      ...prev,
      financeRates: ratesDraft,
      riders: prev.riders.map(r => ({
        ...r,
        cashBlocked: r.cashHeld >= ratesDraft.riderCashLimit,
      })),
    }));
    logAction('Updated dynamic finance & tax rates', `Effective ${ratesDraft.effectiveFrom}`);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  const settlementCols: Column<SettlementRecord>[] = [
    {
      key: 'id',
      header: 'Booking / Partner',
      render: r => (
        <div>
          <div className="font-medium text-hh-ink">{r.partnerName}</div>
          <div className="text-xs tabular-nums text-hh-sub">{r.bookingId} · {r.date}</div>
        </div>
      ),
    },
    { key: 'gross', header: 'Gross', align: 'right', render: r => formatInr(r.grossAmount) },
    { key: 'fee', header: 'Fee + GST', align: 'right', render: r => formatInr(r.platformFee + r.gstOnFee) },
    { key: 'tax', header: 'TCS / TDS', align: 'right', render: r => formatInr(r.tcs + r.tds) },
    { key: 'net', header: 'Net payout', align: 'right', render: r => <span className="font-semibold">{formatInr(r.netPayout)}</span> },
    {
      key: 'status',
      header: 'Status',
      render: r => (
        <StatusBadge
          label={r.status === 'on_hold' ? 'On hold (dispute)' : r.status}
          tone={r.status === 'settled' ? 'good' : r.status === 'ready' ? 'info' : r.status === 'on_hold' ? 'warn' : 'bad'}
        />
      ),
    },
    {
      key: 'action',
      header: 'Action',
      align: 'right',
      render: r =>
        r.status === 'ready' ? (
          <button
            type="button"
            onClick={() => settlePayout(r)}
            className="h-8 rounded-lg bg-hh-primary px-3 text-xs font-medium text-white cursor-pointer"
          >
            Pay out
          </button>
        ) : (
          <span className="text-xs tabular-nums text-hh-sub">{r.bankRef ?? '—'}</span>
        ),
    },
  ];

  const codCols: Column<Rider>[] = [
    {
      key: 'rider',
      header: 'Rider',
      render: r => (
        <div>
          <div className="font-medium text-hh-ink">{r.name}</div>
          <div className="text-xs text-hh-sub">{r.partnerName}</div>
        </div>
      ),
    },
    { key: 'cash', header: 'Cash held', align: 'right', render: r => formatInr(r.cashHeld) },
    { key: 'limit', header: 'Limit', align: 'right', render: () => formatInr(state.financeRates.riderCashLimit) },
    {
      key: 'blocked',
      header: 'COD dispatch',
      render: r => <StatusBadge label={r.cashBlocked ? 'Blocked (limit hit)' : 'Allowed'} tone={r.cashBlocked ? 'bad' : 'good'} />,
    },
    {
      key: 'action',
      header: 'Settle',
      align: 'right',
      render: r =>
        r.cashHeld > 0 ? (
          <button
            type="button"
            onClick={() => settleRiderCod(r)}
            className="h-8 rounded-lg bg-hh-primary px-3 text-xs font-medium text-white cursor-pointer"
          >
            Mark settled
          </button>
        ) : (
          <span className="text-xs text-hh-sub">Cleared</span>
        ),
    },
  ];

  const refundCols: Column<RefundRecord>[] = [
    { key: 'id', header: 'Refund / Booking', render: r => <span className="tabular-nums font-medium">{r.id} · {r.bookingId}</span> },
    { key: 'patient', header: 'Patient', render: r => r.patientName },
    { key: 'source', header: 'Original source', render: r => r.source },
    { key: 'amount', header: 'Amount', align: 'right', render: r => formatInr(r.amount) },
    { key: 'status', header: 'Status', render: r => <StatusBadge label={r.status} tone={r.status === 'processed' ? 'good' : 'warn'} /> },
  ];

  const invoiceCols: Column<InvoiceRecord>[] = [
    { key: 'id', header: 'Document', render: r => <span className="tabular-nums font-medium">{r.id}</span> },
    { key: 'type', header: 'Type', render: r => <StatusBadge label={r.type} tone="info" /> },
    { key: 'partner', header: 'Partner', render: r => r.partnerName },
    { key: 'amount', header: 'Taxable / Tax', align: 'right', render: r => `${formatInr(r.amount)} (${formatInr(r.taxAmount)})` },
    {
      key: 'dl',
      header: 'Export',
      align: 'right',
      render: () => (
        <button type="button" className="inline-flex h-8 items-center gap-1 rounded-lg border border-hh-line px-2.5 text-xs font-medium text-hh-link cursor-pointer">
          <Download className="h-3.5 w-3.5" strokeWidth={1.5} />
          PDF
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Finance, settlements & dynamic rates"
        subtitle="Configure all commission, GST, TCS, TDS, token advance, and COD limits; manage partner payouts and 3-year audit records"
      />

      <div className="flex flex-wrap items-center gap-2 border-b border-hh-line">
        {(
          [
            ['settlements', 'Settlement ledger (F2)'],
            ['rates', 'Dynamic fees & taxes (F1, F3, F6, F7)'],
            ['cod', 'Rider COD ledger (F8)'],
            ['refunds', 'Refunds (F4)'],
            ['invoices', 'Invoices & TDS/TCS (F9)'],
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

      {tab === 'settlements' && <DataTable rows={state.settlements} columns={settlementCols} rowKey={r => r.id} />}
      {tab === 'cod' && <DataTable rows={state.riders} columns={codCols} rowKey={r => r.id} />}
      {tab === 'refunds' && <DataTable rows={state.refunds} columns={refundCols} rowKey={r => r.id} />}
      {tab === 'invoices' && <DataTable rows={state.invoices} columns={invoiceCols} rowKey={r => r.id} />}

      {tab === 'rates' && (
        <form onSubmit={saveRates} className="rounded-xl border border-hh-line bg-hh-surface p-5 space-y-5 max-w-3xl">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-hh-sub">Default partner commission (%)</label>
              <input
                type="number"
                step="0.1"
                value={ratesDraft.defaultCommissionPct}
                onChange={e => setRatesDraft({ ...ratesDraft, defaultCommissionPct: Number(e.target.value) })}
                className="mt-1 h-10 w-full rounded-lg border border-hh-line bg-hh-bg px-3 text-sm tabular-nums text-hh-ink"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-hh-sub">GST on platform fee (%)</label>
              <input
                type="number"
                step="0.1"
                value={ratesDraft.gstOnFeePct}
                onChange={e => setRatesDraft({ ...ratesDraft, gstOnFeePct: Number(e.target.value) })}
                className="mt-1 h-10 w-full rounded-lg border border-hh-line bg-hh-bg px-3 text-sm tabular-nums text-hh-ink"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-hh-sub">TCS on goods orders (%)</label>
              <input
                type="number"
                step="0.1"
                value={ratesDraft.tcsGoodsPct}
                onChange={e => setRatesDraft({ ...ratesDraft, tcsGoodsPct: Number(e.target.value) })}
                className="mt-1 h-10 w-full rounded-lg border border-hh-line bg-hh-bg px-3 text-sm tabular-nums text-hh-ink"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-hh-sub">TDS rate (%)</label>
              <input
                type="number"
                step="0.1"
                value={ratesDraft.tdsPct}
                onChange={e => setRatesDraft({ ...ratesDraft, tdsPct: Number(e.target.value) })}
                className="mt-1 h-10 w-full rounded-lg border border-hh-line bg-hh-bg px-3 text-sm tabular-nums text-hh-ink"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-hh-sub">Health insurance GST (%)</label>
              <input
                type="number"
                step="0.1"
                value={ratesDraft.insuranceGstPct}
                onChange={e => setRatesDraft({ ...ratesDraft, insuranceGstPct: Number(e.target.value) })}
                className="mt-1 h-10 w-full rounded-lg border border-hh-line bg-hh-bg px-3 text-sm tabular-nums text-hh-ink"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-hh-sub">Rider COD cash limit (₹)</label>
              <input
                type="number"
                value={ratesDraft.riderCashLimit}
                onChange={e => setRatesDraft({ ...ratesDraft, riderCashLimit: Number(e.target.value) })}
                className="mt-1 h-10 w-full rounded-lg border border-hh-line bg-hh-bg px-3 text-sm tabular-nums text-hh-ink"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-hh-sub">Token advance share (%)</label>
              <input
                type="number"
                min={20}
                max={30}
                value={ratesDraft.tokenAdvancePct}
                onChange={e => setRatesDraft({ ...ratesDraft, tokenAdvancePct: Number(e.target.value) })}
                className="mt-1 h-10 w-full rounded-lg border border-hh-line bg-hh-bg px-3 text-sm tabular-nums text-hh-ink"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-hh-sub">Effective from date (F3)</label>
              <input
                type="date"
                value={ratesDraft.effectiveFrom}
                onChange={e => setRatesDraft({ ...ratesDraft, effectiveFrom: e.target.value })}
                className="mt-1 h-10 w-full rounded-lg border border-hh-line bg-hh-bg px-3 text-sm tabular-nums text-hh-ink"
              />
            </div>
          </div>

          <div className="border-t border-hh-line pt-4 space-y-2">
            <label className="flex items-center gap-2 text-sm text-hh-ink">
              <input
                type="checkbox"
                checked={ratesDraft.tokenAdvanceEnabled}
                onChange={e => setRatesDraft({ ...ratesDraft, tokenAdvanceEnabled: e.target.checked })}
              />
              Enable 20–30% token advance on high-value orders (F6)
            </label>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="submit"
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-hh-primary px-4 text-sm font-medium text-white cursor-pointer"
            >
              <Save className="h-4 w-4" strokeWidth={1.5} />
              Save dynamic rates
            </button>
            {savedNotice && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-hh-good">
                <CheckCircle2 className="h-4 w-4" strokeWidth={1.5} />
                Rates updated
              </span>
            )}
          </div>
        </form>
      )}
    </div>
  );
}
