import { Search, X } from 'lucide-react';
import { useState, type ReactNode } from 'react';

export function formatInr(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
  }).format(amount);
}

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-hh-ink">{title}</h1>
        {subtitle && <p className="mt-0.5 text-sm text-hh-sub">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function StatCard({
  label,
  value,
  delta,
  tone = 'neutral',
}: {
  label: string;
  value: string | number;
  delta?: string;
  tone?: 'neutral' | 'good' | 'warn' | 'bad';
}) {
  const deltaTone =
    tone === 'good'
      ? 'text-hh-good'
      : tone === 'warn'
        ? 'text-hh-amber'
        : tone === 'bad'
          ? 'text-hh-bad'
          : 'text-hh-sub';

  return (
    <div className="rounded-xl border border-hh-line bg-hh-surface p-4">
      <div className="text-xs font-medium text-hh-sub">{label}</div>
      <div className="mt-1.5 text-2xl font-semibold tabular-nums tracking-tight text-hh-ink">{value}</div>
      {delta && <div className={`mt-1 text-xs font-medium ${deltaTone}`}>{delta}</div>}
    </div>
  );
}

type BadgeTone = 'neutral' | 'info' | 'good' | 'warn' | 'bad';

export function StatusBadge({
  label,
  tone = 'neutral',
  liveDot = false,
}: {
  label: string;
  tone?: BadgeTone;
  liveDot?: boolean;
}) {
  const styles: Record<BadgeTone, string> = {
    neutral: 'bg-hh-bg text-hh-sub border-hh-line',
    info: 'bg-hh-tint text-hh-link border-hh-tint-line',
    good: 'bg-hh-green-tint text-hh-good border-hh-green/20',
    warn: 'bg-hh-amber-tint text-hh-amber border-hh-highlight/40',
    bad: 'bg-hh-red-tint text-hh-bad border-hh-red/20',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium ${styles[tone]}`}
    >
      {liveDot && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
      {label}
    </span>
  );
}

export function FilterBar({
  search,
  onSearch,
  placeholder = 'Search',
  children,
}: {
  search: string;
  onSearch: (v: string) => void;
  placeholder?: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
      <div className="relative flex-1 min-w-[200px] max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-hh-sub" strokeWidth={1.5} />
        <input
          type="search"
          value={search}
          onChange={e => onSearch(e.target.value)}
          placeholder={placeholder}
          className="h-9 w-full rounded-lg border border-hh-line bg-hh-surface pl-9 pr-3 text-sm text-hh-ink placeholder:text-hh-sub focus:border-hh-primary focus:outline-none"
        />
      </div>
      {children}
    </div>
  );
}

export interface Column<T> {
  key: string;
  header: string;
  align?: 'left' | 'right';
  render: (row: T) => ReactNode;
}

export function DataTable<T>({
  rows,
  columns,
  rowKey,
  onRowClick,
  emptyText = 'No records match the current filters.',
}: {
  rows: T[];
  columns: Column<T>[];
  rowKey: (row: T) => string;
  onRowClick?: (row: T) => void;
  emptyText?: string;
}) {
  if (rows.length === 0) {
    return (
      <div className="rounded-xl border border-hh-line bg-hh-surface px-4 py-10 text-center text-sm text-hh-sub">
        {emptyText}
      </div>
    );
  }

  return (
    <>
      <div className="hidden md:block overflow-x-auto rounded-xl border border-hh-line bg-hh-surface">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-hh-line bg-hh-bg/60">
              {columns.map(col => (
                <th
                  key={col.key}
                  className={`px-4 py-2.5 text-xs font-medium text-hh-sub ${col.align === 'right' ? 'text-right' : 'text-left'}`}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-hh-line">
            {rows.map(row => (
              <tr
                key={rowKey(row)}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={
                  onRowClick
                    ? 'cursor-pointer transition-colors hover:bg-hh-bg/70'
                    : 'transition-colors hover:bg-hh-bg/40'
                }
              >
                {columns.map(col => (
                  <td
                    key={col.key}
                    className={`px-4 py-3 align-middle text-hh-ink ${col.align === 'right' ? 'text-right tabular-nums' : ''}`}
                  >
                    {col.render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="space-y-2.5 md:hidden">
        {rows.map(row => (
          <div
            key={rowKey(row)}
            onClick={onRowClick ? () => onRowClick(row) : undefined}
            className={`rounded-xl border border-hh-line bg-hh-surface p-3.5 space-y-2 ${
              onRowClick ? 'cursor-pointer active:bg-hh-bg' : ''
            }`}
          >
            {columns.map(col => (
              <div key={col.key} className="flex items-start justify-between gap-3 text-sm">
                <span className="text-xs font-medium text-hh-sub shrink-0">{col.header}</span>
                <div className="text-right text-hh-ink tabular-nums">{col.render(row)}</div>
              </div>
            ))}
          </div>
        ))}
      </div>
    </>
  );
}

export function SplitDrawer({
  open,
  onClose,
  title,
  subtitle,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40">
      <div className="flex h-full w-full max-w-xl flex-col border-l border-hh-line bg-hh-surface">
        <div className="flex items-start justify-between gap-3 border-b border-hh-line px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-hh-ink">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-hh-sub">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-hh-line text-hh-sub hover:bg-hh-bg hover:text-hh-ink cursor-pointer"
            aria-label="Close panel"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-5">{children}</div>
      </div>
    </div>
  );
}

export function ReasonModal({
  open,
  title,
  description,
  confirmLabel = 'View record',
  onCancel,
  onConfirm,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  onCancel: () => void;
  onConfirm: (reason: string) => void;
}) {
  const [reason, setReason] = useState('');
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
      <div className="w-full max-w-md rounded-xl border border-hh-line bg-hh-surface p-5 space-y-4">
        <div>
          <h3 className="text-base font-semibold text-hh-ink">{title}</h3>
          <p className="mt-1 text-sm text-hh-sub">{description}</p>
        </div>
        <div>
          <label className="block text-xs font-medium text-hh-sub">Reason (recorded in audit log)</label>
          <textarea
            rows={3}
            value={reason}
            onChange={e => setReason(e.target.value)}
            placeholder="e.g. Investigating dispute DSP-108"
            className="mt-1.5 w-full rounded-lg border border-hh-line bg-hh-bg p-2.5 text-sm text-hh-ink focus:border-hh-primary focus:outline-none"
          />
        </div>
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => {
              setReason('');
              onCancel();
            }}
            className="h-9 rounded-lg border border-hh-line px-3.5 text-sm font-medium text-hh-ink hover:bg-hh-bg cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={reason.trim().length < 6}
            onClick={() => {
              onConfirm(reason.trim());
              setReason('');
            }}
            className="h-9 rounded-lg bg-hh-primary px-3.5 text-sm font-medium text-white disabled:opacity-40 cursor-pointer"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
