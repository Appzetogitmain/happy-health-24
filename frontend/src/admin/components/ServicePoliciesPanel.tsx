import { useState, type FormEvent } from 'react';
import {
  createAdminCancellationPolicy,
  createAdminCodPolicy,
  createAdminPricingPolicy,
} from '../../lib/api';
import { StatusBadge, formatInr } from './ui';

type PolicyRow = Record<string, unknown>;

function num(val: unknown, fallback = 0): number {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

function fmtDate(val: unknown): string {
  if (typeof val !== 'string' || Number.isNaN(Date.parse(val))) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(val));
}

function fmtCutoff(minutes: number): string {
  if (minutes === 0) return 'any time before start';
  if (minutes % 60 === 0) {
    const hrs = minutes / 60;
    return `${hrs} ${hrs === 1 ? 'hour' : 'hours'}`;
  }
  return `${minutes} minutes`;
}

function latestOf(rows: PolicyRow[]): PolicyRow | null {
  if (rows.length === 0) return null;
  return [...rows].sort((a, b) => num(b.version) - num(a.version))[0] ?? null;
}

export function ServicePoliciesPanel({
  category,
  pricingPolicies,
  cancelPolicies,
  codPolicies,
  canEdit,
  onSaved,
}: {
  category: string;
  pricingPolicies: PolicyRow[];
  cancelPolicies: PolicyRow[];
  codPolicies: PolicyRow[];
  canEdit: boolean;
  onSaved: (message: string) => Promise<void>;
}) {
  const latestPricing = latestOf(pricingPolicies);
  const latestCancel = latestOf(cancelPolicies);
  const latestCod = latestOf(codPolicies);

  const [editing, setEditing] = useState<'pricing' | 'cancellation' | 'cod' | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [showHistory, setShowHistory] = useState<Record<string, boolean>>({});

  // Pricing form state (human units: ₹ and %)
  const [feeRupees, setFeeRupees] = useState('25');
  const [feePct, setFeePct] = useState('0');
  const [deliveryRupees, setDeliveryRupees] = useState('0');
  const [taxPct, setTaxPct] = useState('18');

  // Cancellation form state
  const [cutoffValue, setCutoffValue] = useState('1');
  const [cutoffUnit, setCutoffUnit] = useState<'hours' | 'minutes'>('hours');
  const [refundBefore, setRefundBefore] = useState('100');
  const [refundAfter, setRefundAfter] = useState('50');

  // COD form state
  const [codEnabled, setCodEnabled] = useState(true);
  const [hasCodLimit, setHasCodLimit] = useState(true);
  const [codLimitRupees, setCodLimitRupees] = useState('5000');

  const openPricing = () => {
    setError('');
    setFeeRupees(String(num(latestPricing?.platformFeeMinor) / 100));
    setFeePct(String(num(latestPricing?.platformFeeBps) / 100));
    setDeliveryRupees(String(num(latestPricing?.deliveryFeeMinor) / 100));
    setTaxPct(String(num(latestPricing?.taxBps, 1800) / 100));
    setEditing('pricing');
  };

  const openCancel = () => {
    setError('');
    const mins = num(latestCancel?.cutoffMinutesBeforeStart, 60);
    if (mins > 0 && mins % 60 === 0) {
      setCutoffUnit('hours');
      setCutoffValue(String(mins / 60));
    } else {
      setCutoffUnit('minutes');
      setCutoffValue(String(mins));
    }
    setRefundBefore(String(num(latestCancel?.refundPercentBeforeCutoff, 100)));
    setRefundAfter(String(num(latestCancel?.refundPercentAfterCutoff, 50)));
    setEditing('cancellation');
  };

  const openCod = () => {
    setError('');
    setCodEnabled(latestCod ? Boolean(latestCod.enabled) : true);
    const maxMinor = latestCod?.maxExposureMinor;
    const hasLimit = maxMinor !== null && maxMinor !== undefined;
    setHasCodLimit(hasLimit);
    setCodLimitRupees(hasLimit ? String(num(maxMinor) / 100) : '5000');
    setEditing('cod');
  };

  const savePricing = async (e: FormEvent) => {
    e.preventDefault();
    const fixed = Number(feeRupees);
    const pct = Number(feePct);
    const deliv = Number(deliveryRupees);
    const tax = Number(taxPct);
    if ([fixed, pct, deliv, tax].some(n => !Number.isFinite(n) || n < 0)) {
      setError('Enter valid non-negative numbers for all pricing fields.');
      return;
    }
    if (pct > 100 || tax > 100) {
      setError('Percentages must be between 0% and 100%.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const created = await createAdminPricingPolicy({
        category,
        platformFeeMinor: Math.round(fixed * 100),
        platformFeeBps: Math.round(pct * 100),
        deliveryFeeMinor: Math.round(deliv * 100),
        taxBps: Math.round(tax * 100),
      });
      setEditing(null);
      await onSaved(`Saved Pricing Policy v${created.version}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save pricing policy.');
    } finally {
      setBusy(false);
    }
  };

  const saveCancel = async (e: FormEvent) => {
    e.preventDefault();
    const rawCut = Number(cutoffValue);
    const before = Number(refundBefore);
    const after = Number(refundAfter);
    if (!Number.isFinite(rawCut) || rawCut < 0) {
      setError('Enter a valid cutoff time.');
      return;
    }
    if (!Number.isFinite(before) || before < 0 || before > 100 || !Number.isFinite(after) || after < 0 || after > 100) {
      setError('Refund percentages must be between 0% and 100%.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const created = await createAdminCancellationPolicy({
        category,
        cutoffMinutesBeforeStart: Math.round(cutoffUnit === 'hours' ? rawCut * 60 : rawCut),
        refundPercentBeforeCutoff: Math.round(before),
        refundPercentAfterCutoff: Math.round(after),
      });
      setEditing(null);
      await onSaved(`Saved Cancellation Policy v${created.version}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save cancellation policy.');
    } finally {
      setBusy(false);
    }
  };

  const saveCod = async (e: FormEvent) => {
    e.preventDefault();
    const limit = Number(codLimitRupees);
    if (codEnabled && hasCodLimit && (!Number.isFinite(limit) || limit < 0)) {
      setError('Enter a valid cash limit in ₹.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const created = await createAdminCodPolicy({
        category,
        enabled: codEnabled,
        maxExposureMinor: codEnabled && hasCodLimit ? Math.round(limit * 100) : null,
      });
      setEditing(null);
      await onSaved(`Saved Cash on Delivery Policy v${created.version}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save COD policy.');
    } finally {
      setBusy(false);
    }
  };

  // Live ₹500 booking preview for Pricing editor
  const exFixed = Math.max(0, Number(feeRupees) || 0);
  const exPctAmt = Math.round(((500 * Math.max(0, Number(feePct) || 0)) / 100) * 100) / 100;
  const exDeliv = Math.max(0, Number(deliveryRupees) || 0);
  const exFees = exFixed + exPctAmt;
  const exTax = Math.round(((exFees + exDeliv) * Math.max(0, Number(taxPct) || 0)) / 100 * 100) / 100;
  const exTotal = 500 + exFees + exDeliv + exTax;

  return (
    <div className="space-y-4">
      {error && (
        <div className="rounded-lg border border-hh-red/20 bg-hh-red-tint px-4 py-2.5 text-xs text-hh-bad">
          {error}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-3 text-xs">
        {/* 1. Pricing Policy */}
        <div className="rounded-xl border border-hh-line bg-hh-surface p-5 space-y-4 flex flex-col">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-hh-ink">Pricing & Fees</h3>
              <p className="text-[11px] text-hh-sub">Platform fee, delivery charge & GST</p>
            </div>
            {latestPricing ? (
              <StatusBadge label={`v${num(latestPricing.version)} Active`} tone="good" />
            ) : (
              <StatusBadge label="Not set" tone="neutral" />
            )}
          </div>

          {editing === 'pricing' ? (
            <form onSubmit={e => void savePricing(e)} className="space-y-3">
              <label className="block space-y-1">
                <span className="font-medium text-hh-ink">Fixed platform fee (₹)</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={feeRupees}
                  onChange={e => setFeeRupees(e.target.value)}
                  className="w-full rounded-lg border border-hh-line bg-hh-bg px-3 py-2 text-xs text-hh-ink"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-medium text-hh-ink">Platform fee percentage (%)</span>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  value={feePct}
                  onChange={e => setFeePct(e.target.value)}
                  className="w-full rounded-lg border border-hh-line bg-hh-bg px-3 py-2 text-xs text-hh-ink"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-medium text-hh-ink">Delivery / visit fee (₹)</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={deliveryRupees}
                  onChange={e => setDeliveryRupees(e.target.value)}
                  className="w-full rounded-lg border border-hh-line bg-hh-bg px-3 py-2 text-xs text-hh-ink"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-medium text-hh-ink">GST / Tax rate (%)</span>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  value={taxPct}
                  onChange={e => setTaxPct(e.target.value)}
                  className="w-full rounded-lg border border-hh-line bg-hh-bg px-3 py-2 text-xs text-hh-ink"
                />
              </label>
              <div className="rounded-lg bg-hh-bg border border-hh-line p-2.5 text-[11px] text-hh-sub">
                Example on a <strong>₹500</strong> booking: Fee {formatInr(exFees)} + Delivery {formatInr(exDeliv)} + GST {formatInr(exTax)} → Patient pays <strong className="text-hh-ink">{formatInr(exTotal)}</strong>.
              </div>
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-lg bg-hh-primary px-4 py-2 text-xs font-medium text-white cursor-pointer disabled:opacity-50"
                >
                  {busy ? 'Saving…' : 'Save new version'}
                </button>
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="rounded-lg border border-hh-line px-3 py-2 text-xs text-hh-sub cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <>
              {latestPricing ? (
                <div className="space-y-2 rounded-lg border border-hh-line bg-hh-bg p-3 flex-1">
                  <div className="flex justify-between gap-2">
                    <span className="text-hh-sub">Fixed platform fee</span>
                    <span className="font-semibold tabular-nums text-hh-ink">{formatInr(num(latestPricing.platformFeeMinor) / 100)}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-hh-sub">Platform fee %</span>
                    <span className="font-semibold tabular-nums text-hh-ink">{(num(latestPricing.platformFeeBps) / 100).toFixed(2).replace(/\.00$/, '')}%</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-hh-sub">Delivery / visit fee</span>
                    <span className="font-semibold tabular-nums text-hh-ink">{formatInr(num(latestPricing.deliveryFeeMinor) / 100)}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-hh-sub">GST / Tax rate</span>
                    <span className="font-semibold tabular-nums text-hh-ink">{(num(latestPricing.taxBps) / 100).toFixed(2).replace(/\.00$/, '')}%</span>
                  </div>
                  <div className="border-t border-hh-line pt-2 text-[11px] text-hh-sub">
                    Effective {fmtDate(latestPricing.effectiveAt)}
                  </div>
                </div>
              ) : (
                <p className="text-hh-sub flex-1">No pricing policy configured yet.</p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2">
                {canEdit && (
                  <button
                    type="button"
                    onClick={openPricing}
                    className="rounded-lg bg-hh-primary px-3.5 py-2 text-xs font-medium text-white cursor-pointer"
                  >
                    {latestPricing ? 'Update pricing policy' : '+ Add pricing policy'}
                  </button>
                )}
                {pricingPolicies.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setShowHistory(h => ({ ...h, pricing: !h.pricing }))}
                    className="text-hh-link font-medium cursor-pointer"
                  >
                    {showHistory.pricing ? 'Hide history' : `History (${pricingPolicies.length})`}
                  </button>
                )}
              </div>

              {showHistory.pricing && (
                <div className="space-y-1 border-t border-hh-line pt-2 text-[11px] text-hh-sub">
                  {[...pricingPolicies].sort((a, b) => num(b.version) - num(a.version)).map(p => (
                    <div key={String(p._id ?? p.version)} className="flex justify-between gap-2">
                      <span>v{num(p.version)} · {fmtDate(p.effectiveAt)}</span>
                      <span className="tabular-nums">{formatInr(num(p.platformFeeMinor) / 100)} + {(num(p.taxBps) / 100)}% tax</span>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>

        {/* 2. Cancellation Policy */}
        <div className="rounded-xl border border-hh-line bg-hh-surface p-5 space-y-4 flex flex-col">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-hh-ink">Cancellation & Refund</h3>
              <p className="text-[11px] text-hh-sub">Cutoff time & patient refund rules</p>
            </div>
            {latestCancel ? (
              <StatusBadge label={`v${num(latestCancel.version)} Active`} tone="good" />
            ) : (
              <StatusBadge label="Not set" tone="neutral" />
            )}
          </div>

          {editing === 'cancellation' ? (
            <form onSubmit={e => void saveCancel(e)} className="space-y-3">
              <div className="space-y-1">
                <span className="font-medium text-hh-ink block">Cutoff before start time</span>
                <div className="flex gap-2">
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={cutoffValue}
                    onChange={e => setCutoffValue(e.target.value)}
                    className="flex-1 rounded-lg border border-hh-line bg-hh-bg px-3 py-2 text-xs text-hh-ink"
                  />
                  <select
                    value={cutoffUnit}
                    onChange={e => setCutoffUnit(e.target.value as 'hours' | 'minutes')}
                    className="rounded-lg border border-hh-line bg-hh-bg px-3 py-2 text-xs text-hh-ink"
                  >
                    <option value="hours">Hours</option>
                    <option value="minutes">Minutes</option>
                  </select>
                </div>
              </div>
              <label className="block space-y-1">
                <span className="font-medium text-hh-ink">Refund if cancelled BEFORE cutoff (%)</span>
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={refundBefore}
                  onChange={e => setRefundBefore(e.target.value)}
                  className="w-full rounded-lg border border-hh-line bg-hh-bg px-3 py-2 text-xs text-hh-ink"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-medium text-hh-ink">Refund if cancelled AFTER cutoff (%)</span>
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={refundAfter}
                  onChange={e => setRefundAfter(e.target.value)}
                  className="w-full rounded-lg border border-hh-line bg-hh-bg px-3 py-2 text-xs text-hh-ink"
                />
              </label>
              <div className="rounded-lg bg-hh-bg border border-hh-line p-2.5 text-[11px] text-hh-sub">
                If a patient cancels <strong>{fmtCutoff(Math.round(cutoffUnit === 'hours' ? (Number(cutoffValue) || 0) * 60 : Number(cutoffValue) || 0))}</strong> or earlier before start, they get <strong>{refundBefore || 0}%</strong> back. After that, <strong>{refundAfter || 0}%</strong>.
              </div>
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-lg bg-hh-primary px-4 py-2 text-xs font-medium text-white cursor-pointer disabled:opacity-50"
                >
                  {busy ? 'Saving…' : 'Save new version'}
                </button>
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="rounded-lg border border-hh-line px-3 py-2 text-xs text-hh-sub cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <>
              {latestCancel ? (
                <div className="space-y-2 rounded-lg border border-hh-line bg-hh-bg p-3 flex-1">
                  <div className="flex justify-between gap-2">
                    <span className="text-hh-sub">Cutoff time</span>
                    <span className="font-semibold text-hh-ink">{fmtCutoff(num(latestCancel.cutoffMinutesBeforeStart))}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-hh-sub">Refund before cutoff</span>
                    <span className="font-semibold tabular-nums text-hh-good">{num(latestCancel.refundPercentBeforeCutoff)}%</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-hh-sub">Refund after cutoff</span>
                    <span className="font-semibold tabular-nums text-hh-ink">{num(latestCancel.refundPercentAfterCutoff)}%</span>
                  </div>
                  <p className="border-t border-hh-line pt-2 text-[11px] text-hh-sub">
                    Cancel {fmtCutoff(num(latestCancel.cutoffMinutesBeforeStart))}+ before start → {num(latestCancel.refundPercentBeforeCutoff)}% refund; later → {num(latestCancel.refundPercentAfterCutoff)}%.
                  </p>
                </div>
              ) : (
                <p className="text-hh-sub flex-1">No cancellation policy configured yet.</p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2">
                {canEdit && (
                  <button
                    type="button"
                    onClick={openCancel}
                    className="rounded-lg bg-hh-primary px-3.5 py-2 text-xs font-medium text-white cursor-pointer"
                  >
                    {latestCancel ? 'Update cancellation policy' : '+ Add cancellation policy'}
                  </button>
                )}
                {cancelPolicies.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setShowHistory(h => ({ ...h, cancel: !h.cancel }))}
                    className="text-hh-link font-medium cursor-pointer"
                  >
                    {showHistory.cancel ? 'Hide history' : `History (${cancelPolicies.length})`}
                  </button>
                )}
              </div>

              {showHistory.cancel && (
                <div className="space-y-1 border-t border-hh-line pt-2 text-[11px] text-hh-sub">
                  {[...cancelPolicies].sort((a, b) => num(b.version) - num(a.version)).map(p => (
                    <div key={String(p._id ?? p.version)} className="flex justify-between gap-2">
                      <span>v{num(p.version)} · {fmtDate(p.effectiveAt)}</span>
                      <span>{num(p.refundPercentBeforeCutoff)}% / {num(p.refundPercentAfterCutoff)}%</span>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>

        {/* 3. Cash on Delivery (COD) Policy */}
        <div className="rounded-xl border border-hh-line bg-hh-surface p-5 space-y-4 flex flex-col">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-hh-ink">Cash on Delivery (COD)</h3>
              <p className="text-[11px] text-hh-sub">Allow cash payments & max exposure cap</p>
            </div>
            {latestCod ? (
              <StatusBadge label={`v${num(latestCod.version)} Active`} tone="good" />
            ) : (
              <StatusBadge label="Not set" tone="neutral" />
            )}
          </div>

          {editing === 'cod' ? (
            <form onSubmit={e => void saveCod(e)} className="space-y-3">
              <label className="flex items-center gap-2 font-medium text-hh-ink cursor-pointer">
                <input
                  type="checkbox"
                  checked={codEnabled}
                  onChange={e => setCodEnabled(e.target.checked)}
                />
                Allow Cash on Delivery for this service
              </label>
              {codEnabled && (
                <>
                  <label className="flex items-center gap-2 text-hh-sub cursor-pointer">
                    <input
                      type="checkbox"
                      checked={hasCodLimit}
                      onChange={e => setHasCodLimit(e.target.checked)}
                    />
                    Set a maximum cash limit
                  </label>
                  {hasCodLimit && (
                    <label className="block space-y-1">
                      <span className="font-medium text-hh-ink">Maximum cash limit (₹)</span>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={codLimitRupees}
                        onChange={e => setCodLimitRupees(e.target.value)}
                        className="w-full rounded-lg border border-hh-line bg-hh-bg px-3 py-2 text-xs text-hh-ink"
                      />
                    </label>
                  )}
                </>
              )}
              <div className="rounded-lg bg-hh-bg border border-hh-line p-2.5 text-[11px] text-hh-sub">
                {codEnabled
                  ? hasCodLimit
                    ? `Cash on delivery is enabled up to ${formatInr(Number(codLimitRupees) || 0)} max exposure.`
                    : 'Cash on delivery is enabled with no maximum cash limit.'
                  : 'Cash on delivery is disabled — patients pay online only.'}
              </div>
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-lg bg-hh-primary px-4 py-2 text-xs font-medium text-white cursor-pointer disabled:opacity-50"
                >
                  {busy ? 'Saving…' : 'Save new version'}
                </button>
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="rounded-lg border border-hh-line px-3 py-2 text-xs text-hh-sub cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <>
              {latestCod ? (
                <div className="space-y-2 rounded-lg border border-hh-line bg-hh-bg p-3 flex-1">
                  <div className="flex justify-between gap-2">
                    <span className="text-hh-sub">Cash on delivery</span>
                    <StatusBadge label={latestCod.enabled ? 'Enabled' : 'Disabled'} tone={latestCod.enabled ? 'good' : 'warn'} />
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-hh-sub">Max cash limit</span>
                    <span className="font-semibold tabular-nums text-hh-ink">
                      {!latestCod.enabled
                        ? '—'
                        : latestCod.maxExposureMinor === null || latestCod.maxExposureMinor === undefined
                          ? 'No limit'
                          : formatInr(num(latestCod.maxExposureMinor) / 100)}
                    </span>
                  </div>
                  <div className="border-t border-hh-line pt-2 text-[11px] text-hh-sub">
                    Effective {fmtDate(latestCod.effectiveAt)}
                  </div>
                </div>
              ) : (
                <p className="text-hh-sub flex-1">No COD policy configured yet.</p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2">
                {canEdit && (
                  <button
                    type="button"
                    onClick={openCod}
                    className="rounded-lg bg-hh-primary px-3.5 py-2 text-xs font-medium text-white cursor-pointer"
                  >
                    {latestCod ? 'Update COD policy' : '+ Add COD policy'}
                  </button>
                )}
                {codPolicies.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setShowHistory(h => ({ ...h, cod: !h.cod }))}
                    className="text-hh-link font-medium cursor-pointer"
                  >
                    {showHistory.cod ? 'Hide history' : `History (${codPolicies.length})`}
                  </button>
                )}
              </div>

              {showHistory.cod && (
                <div className="space-y-1 border-t border-hh-line pt-2 text-[11px] text-hh-sub">
                  {[...codPolicies].sort((a, b) => num(b.version) - num(a.version)).map(p => (
                    <div key={String(p._id ?? p.version)} className="flex justify-between gap-2">
                      <span>v{num(p.version)} · {fmtDate(p.effectiveAt)}</span>
                      <span>
                        {p.enabled
                          ? p.maxExposureMinor !== null && p.maxExposureMinor !== undefined
                            ? formatInr(num(p.maxExposureMinor) / 100)
                            : 'No limit'
                          : 'Disabled'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
