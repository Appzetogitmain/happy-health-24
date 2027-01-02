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
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-hh-ink">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-hh-sub">{subtitle}</p>}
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
      ? 'bg-hh-green-tint text-hh-good'
      : tone === 'warn'
        ? 'bg-hh-amber-tint text-hh-amber'
        : tone === 'bad'
          ? 'bg-hh-red-tint text-hh-bad'
          : 'bg-hh-tint text-hh-sub';

  return (
    <div className="hh-admin-card hh-admin-card-rise hh-admin-lift rounded-[20px] p-5 hover:border-hh-ink/20">
      <div className="text-xs font-medium text-hh-sub">{label}</div>
      <div className="mt-2 text-2xl font-semibold tabular-nums tracking-tight text-hh-ink">{value}</div>
      {delta && (
        <div className="mt-2.5 flex items-center">
          <span className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${deltaTone}`}>
            {delta}
          </span>
        </div>
      )}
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
    neutral: 'bg-hh-tint text-hh-sub border-hh-line',
    info: 'bg-hh-tint text-hh-ink border-hh-tint-line',
    good: 'bg-hh-green-tint text-hh-good border-hh-green/15',
    warn: 'bg-hh-amber-tint text-hh-amber border-hh-amber/20',
    bad: 'bg-hh-red-tint text-hh-bad border-hh-red/15',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-0.5 text-xs font-medium ${styles[tone]}`}
    >
      {liveDot && <span className="hh-admin-live-dot h-1.5 w-1.5 rounded-full bg-current" />}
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
    <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
      <div className="relative flex-1 min-w-[200px] max-w-sm">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-hh-sub" strokeWidth={1.5} />
        <input
          type="search"
          value={search}
          onChange={e => onSearch(e.target.value)}
          placeholder={placeholder}
          className="h-10 w-full rounded-full border border-hh-line bg-hh-surface pl-10 pr-4 text-sm text-hh-ink placeholder:text-hh-sub transition-colors focus:border-hh-ink/40 focus:outline-none"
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
      <div className="hh-admin-card rounded-[20px] px-4 py-12 text-center text-sm text-hh-sub">
        {emptyText}
      </div>
    );
  }

  return (
    <>
      <div className="hh-admin-card hidden md:block overflow-hidden rounded-[22px]">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-hh-line bg-hh-paper">
                {columns.map(col => (
                  <th
                    key={col.key}
                    className={`px-5 py-3 text-xs font-medium text-hh-sub ${col.align === 'right' ? 'text-right' : 'text-left'}`}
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
                      ? 'cursor-pointer transition-colors hover:bg-hh-tint/80'
                      : 'transition-colors hover:bg-hh-tint/50'
                  }
                >
                  {columns.map(col => (
                    <td
                      key={col.key}
                      className={`px-5 py-3.5 align-middle text-hh-ink ${col.align === 'right' ? 'text-right tabular-nums' : ''}`}
                    >
                      {col.render(row)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="space-y-2.5 md:hidden">
        {rows.map(row => (
          <div
            key={rowKey(row)}
            onClick={onRowClick ? () => onRowClick(row) : undefined}
            className={`hh-admin-card rounded-[20px] p-4 space-y-2 transition-transform duration-150 ${
              onRowClick ? 'cursor-pointer active:scale-[0.99] active:bg-hh-tint' : ''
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
    <div className="hh-admin-backdrop-enter fixed inset-0 z-50 flex justify-end bg-black/35 backdrop-blur-[2px]">
      <div className="hh-admin-drawer-right flex h-full w-full max-w-xl flex-col border-l border-hh-line bg-hh-surface shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-hh-line px-6 py-5">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-hh-ink">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-hh-sub">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-hh-line text-hh-sub transition-colors hover:bg-hh-tint hover:text-hh-ink cursor-pointer"
            aria-label="Close panel"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-6">{children}</div>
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
    <div className="hh-admin-backdrop-enter fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]">
      <div className="hh-admin-card hh-admin-modal-enter w-full max-w-md rounded-[24px] p-6 space-y-4">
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
            className="mt-1.5 w-full rounded-2xl border border-hh-line bg-hh-paper p-3 text-sm text-hh-ink focus:border-hh-ink/40 focus:outline-none"
          />
        </div>
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => {
              setReason('');
              onCancel();
            }}
            className="h-9 rounded-full border border-hh-line px-4 text-sm font-medium text-hh-ink transition-colors hover:bg-hh-tint cursor-pointer"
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
            className="hh-admin-cta h-9 rounded-full px-4 text-sm font-medium disabled:opacity-40 cursor-pointer"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
