import { ArrowDownRight, ArrowUpRight, ChevronRight } from 'lucide-react';
import { useState, type ComponentType } from 'react';
import { Link } from 'react-router-dom';

export interface KpiMetricItem {
  id: string;
  label: string;
  value: string;
  caption?: string;
  badge?: string;
  badgeTone?: 'good' | 'warn' | 'bad' | 'neutral';
  icon: ComponentType<{ className?: string; strokeWidth?: number }>;
  to?: string;
}

export function KpiMetricsRow({ items }: { items: KpiMetricItem[] }) {
  const toneClasses: Record<NonNullable<KpiMetricItem['badgeTone']>, string> = {
    good: 'bg-hh-green-tint text-hh-good',
    warn: 'bg-hh-amber-tint text-hh-amber',
    bad: 'bg-hh-red-tint text-hh-bad',
    neutral: 'bg-hh-tint text-hh-sub',
  };

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {items.map((item, idx) => {
        const Icon = item.icon;
        const badgeStyle = toneClasses[item.badgeTone ?? 'neutral'];
        const inner = (
          <div
            style={{ animationDelay: `${Math.min(idx, 5) * 40}ms` }}
            className="hh-admin-card hh-admin-card-rise hh-admin-lift group flex h-full flex-col justify-between rounded-[22px] p-5 hover:border-hh-ink/20"
          >
            <div className="flex items-center justify-between gap-3">
              <span className="text-[13px] font-medium text-hh-sub">{item.label}</span>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-hh-tint text-hh-ink transition-[background-color,color,transform] duration-200 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-hover:scale-110 group-hover:-rotate-3 group-hover:bg-[#FB0A11]/10 group-hover:text-[#DF0B12] dark:group-hover:text-[#FF8A8E]">
                <Icon className="h-4 w-4" strokeWidth={1.5} />
              </span>
            </div>

            <div className="mt-4">
              <div className="text-[28px] sm:text-[30px] font-semibold leading-none tracking-tight tabular-nums text-hh-ink">
                {item.value}
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                {item.badge && (
                  <span
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium tabular-nums ${badgeStyle}`}
                  >
                    {item.badgeTone === 'good' && (
                      <ArrowUpRight className="h-3 w-3 shrink-0" strokeWidth={1.75} />
                    )}
                    {item.badgeTone === 'bad' && (
                      <ArrowDownRight className="h-3 w-3 shrink-0" strokeWidth={1.75} />
                    )}
                    {item.badge}
                  </span>
                )}
                {item.caption && <span className="text-xs text-hh-sub truncate">{item.caption}</span>}
              </div>
            </div>
          </div>
        );

        return item.to ? (
          <Link key={item.id} to={item.to} className="block focus:outline-none">
            {inner}
          </Link>
        ) : (
          <div key={item.id}>{inner}</div>
        );
      })}
    </div>
  );
}

export interface VolumeBarDatum {
  key: string;
  label: string;
  value: number;
  displayValue: string;
}

export function VolumeBarChartCard({
  title,
  subtitle,
  heroValue,
  heroDelta,
  mode,
  modeOptions,
  onModeChange,
  bars,
  emptyMessage = 'No telemetry available for the selected range.',
}: {
  title: string;
  subtitle?: string;
  heroValue: string;
  heroDelta?: string;
  mode?: string;
  modeOptions?: Array<{ value: string; label: string }>;
  onModeChange?: (value: string) => void;
  bars: VolumeBarDatum[];
  emptyMessage?: string;
}) {
  const defaultPeakIndex = bars.reduce(
    (best, bar, i, arr) => (bar.value > (arr[best]?.value ?? -1) ? i : best),
    0,
  );
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const activeIndex = hoveredIndex !== null && bars[hoveredIndex] ? hoveredIndex : defaultPeakIndex;
  const maxValue = Math.max(...bars.map(b => b.value), 1);

  return (
    <section className="hh-admin-card rounded-[24px] p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-base font-semibold tracking-tight text-hh-ink">{title}</h2>
          <div className="mt-2 flex flex-wrap items-baseline gap-2.5">
            <span className="text-[32px] sm:text-[36px] font-semibold leading-none tracking-tight tabular-nums text-hh-ink">
              {heroValue}
            </span>
            {heroDelta && (
              <span className="inline-flex items-center rounded-md bg-hh-tint px-2 py-0.5 text-xs font-medium text-hh-sub">
                {heroDelta}
              </span>
            )}
          </div>
          {subtitle && <p className="mt-1.5 text-xs text-hh-sub">{subtitle}</p>}
        </div>

        {modeOptions && onModeChange && (() => {
          const activeOptIdx = Math.max(0, modeOptions.findIndex(o => o.value === mode));
          return (
            <div
              className="relative inline-grid self-start rounded-full border border-hh-line bg-hh-tint p-1"
              style={{ gridTemplateColumns: `repeat(${modeOptions.length}, minmax(0, 1fr))` }}
              role="group"
              aria-label="Chart metric"
            >
              <span
                aria-hidden="true"
                className="hh-admin-seg-thumb pointer-events-none absolute top-1 bottom-1 left-1 rounded-full bg-hh-surface shadow-xs"
                style={{
                  width: `calc((100% - 8px) / ${modeOptions.length})`,
                  transform: `translate3d(${activeOptIdx * 100}%, 0, 0)`,
                }}
              />
              {modeOptions.map(opt => {
                const selected = opt.value === mode;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      setHoveredIndex(null);
                      onModeChange(opt.value);
                    }}
                    aria-pressed={selected}
                    className={`relative z-10 h-8 rounded-full px-3.5 text-xs font-medium transition-colors cursor-pointer ${
                      selected
                        ? 'text-hh-ink'
                        : 'text-hh-sub hover:text-hh-ink'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          );
        })()}
      </div>

      {bars.length === 0 ? (
        <div className="mt-8 flex h-44 items-center justify-center rounded-2xl border border-dashed border-hh-line bg-hh-paper/60 text-sm text-hh-sub">
          {emptyMessage}
        </div>
      ) : (
        <div className="relative mt-6 pt-8">
          {/* Subtle reference gridlines */}
          <div className="pointer-events-none absolute inset-x-0 bottom-7 top-10 flex flex-col justify-between">
            {[0, 1, 2, 3].map(line => (
              <div key={line} className="h-px w-full bg-hh-line/65" />
            ))}
          </div>

          <div
            className="relative flex h-[196px] items-end justify-between gap-2 sm:gap-3.5"
            role="listbox"
            aria-label={title}
          >
            {bars.map((bar, idx) => {
              const isSelected = idx === activeIndex;
              const pct = bar.value <= 0 ? 6 : Math.max(12, Math.round((bar.value / maxValue) * 100));
              return (
                <button
                  key={bar.key}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setHoveredIndex(idx)}
                  onClick={() => setHoveredIndex(idx)}
                  className="group relative flex h-full flex-1 flex-col items-center justify-end focus:outline-none cursor-pointer"
                >
                  {isSelected && (
                    <div key={`${bar.key}-${bar.displayValue}`} className="hh-admin-tooltip-pop mb-1.5 flex flex-col items-center">
                      <span className="whitespace-nowrap rounded-lg bg-[#111114] px-2.5 py-1 text-[11px] font-medium tabular-nums text-white shadow-sm dark:bg-white dark:text-[#111114]">
                        {bar.displayValue}
                      </span>
                      <span className="mt-1 h-2.5 w-2.5 rounded-full border-[2.5px] border-[#DF0B12] bg-hh-surface" />
                    </div>
                  )}

                  <div className="flex w-full flex-1 items-end justify-center">
                    <span
                      style={{ height: `${pct}%`, animationDelay: `${Math.min(idx, 8) * 35}ms` }}
                      className={`hh-admin-bar-grow block w-full max-w-[40px] rounded-t-[10px] transition-[opacity,box-shadow,transform] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-y-0.5 ${
                        isSelected
                          ? 'hh-admin-bar-active shadow-[0_6px_16px_-6px_rgba(251,10,17,0.45)]'
                          : 'hh-admin-bar-muted group-hover:opacity-85'
                      }`}
                    />
                  </div>
                  <span
                    className={`mt-2.5 text-[11px] font-medium tabular-nums ${
                      isSelected ? 'text-hh-ink' : 'text-hh-sub'
                    }`}
                  >
                    {bar.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}

export interface ServiceMixItem {
  key: string;
  label: string;
  count: number;
  share: number;
  imageUrl?: string;
}

export function ServiceMixCard({
  title,
  subtitle,
  items,
  footerLabel,
  footerTo,
  emptyMessage = 'No category activity in the selected filter.',
}: {
  title: string;
  subtitle?: string;
  items: ServiceMixItem[];
  footerLabel?: string;
  footerTo?: string;
  emptyMessage?: string;
}) {
  return (
    <section className="hh-admin-card flex flex-col rounded-[24px] p-6">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold tracking-tight text-hh-ink">{title}</h2>
          {subtitle && <p className="mt-0.5 text-xs text-hh-sub">{subtitle}</p>}
        </div>
      </div>

      {items.length === 0 ? (
        <p className="my-8 flex-1 text-sm text-hh-sub">{emptyMessage}</p>
      ) : (
        <div className="mt-5 flex-1 space-y-4">
          {items.map((item, idx) => (
            <div key={item.key} className="space-y-1.5 group">
              <div className="flex items-center justify-between gap-3 text-xs">
                <div className="flex min-w-0 items-center gap-2.5">
                  {item.imageUrl ? (
                    <img
                      src={item.imageUrl}
                      alt=""
                      className="h-7 w-7 shrink-0 rounded-lg object-cover ring-1 ring-hh-line transition-transform duration-200 group-hover:scale-105"
                    />
                  ) : (
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-hh-tint text-[11px] font-semibold text-hh-ink transition-transform duration-200 group-hover:scale-105">
                      {item.label.charAt(0).toUpperCase()}
                    </span>
                  )}
                  <span className="truncate font-medium capitalize text-hh-ink">{item.label}</span>
                </div>
                <span className="shrink-0 tabular-nums text-hh-sub">
                  {item.count} · {item.share}%
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-hh-tint">
                <div
                  className="hh-admin-fill-grow h-full w-full rounded-full bg-[#DF0B12] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                  style={{
                    transform: `scaleX(${Math.max(0.04, item.share / 100)})`,
                    animationDelay: `${Math.min(idx, 6) * 45}ms`,
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      )}

      {footerLabel && footerTo && (
        <Link
          to={footerTo}
          className="hh-admin-cta mt-5 flex h-10 w-full items-center justify-center rounded-full text-xs font-medium"
        >
          {footerLabel}
        </Link>
      )}
    </section>
  );
}

export interface DirectoryPersonRow {
  id: string;
  name: string;
  meta: string;
  countLabel: string;
  to: string;
  avatarUrl?: string;
}

export function DirectoryHighlightsCard({
  title,
  subtitle,
  rows,
  footerLabel,
  footerTo,
  emptyMessage = 'No accounts returned yet.',
}: {
  title: string;
  subtitle?: string;
  rows: DirectoryPersonRow[];
  footerLabel: string;
  footerTo: string;
  emptyMessage?: string;
}) {
  return (
    <section className="hh-admin-card flex flex-col rounded-[24px] p-6">
      <div>
        <h2 className="text-base font-semibold tracking-tight text-hh-ink">{title}</h2>
        {subtitle && <p className="mt-0.5 text-xs text-hh-sub">{subtitle}</p>}
      </div>

      {rows.length === 0 ? (
        <p className="my-8 flex-1 text-sm text-hh-sub">{emptyMessage}</p>
      ) : (
        <div className="mt-4 flex-1 divide-y divide-hh-line/65">
          {rows.slice(0, 4).map(row => (
            <Link
              key={row.id}
              to={row.to}
              className="group flex items-center justify-between gap-3 py-2.5 transition-colors hover:bg-hh-tint/60 -mx-2 px-2 rounded-xl"
            >
              <div className="flex min-w-0 items-center gap-3">
                {row.avatarUrl ? (
                  <img
                    src={row.avatarUrl}
                    alt=""
                    className="h-9 w-9 shrink-0 rounded-full object-cover ring-1 ring-hh-line"
                  />
                ) : (
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-hh-line bg-hh-tint text-xs font-semibold text-hh-ink">
                    {row.name.trim().charAt(0).toUpperCase() || '?'}
                  </span>
                )}
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium text-hh-ink">{row.name}</div>
                  <div className="truncate text-xs text-hh-sub">{row.meta}</div>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1.5 text-xs font-medium tabular-nums text-hh-sub group-hover:text-hh-ink">
                <span>{row.countLabel}</span>
                <ChevronRight className="h-3.5 w-3.5 transition-transform duration-180 group-hover:translate-x-0.5" strokeWidth={1.5} />
              </div>
            </Link>
          ))}
        </div>
      )}

      <Link
        to={footerTo}
        className="hh-admin-cta mt-4 flex h-10 w-full items-center justify-center rounded-full text-xs font-medium"
      >
        {footerLabel}
      </Link>
    </section>
  );
}

export interface PriorityRowItem {
  id: string;
  title: string;
  subtitle: string;
  metric: string;
  statusLabel: string;
  statusTone: 'good' | 'warn' | 'bad' | 'neutral';
  to: string;
  imageUrl?: string;
  icon?: ComponentType<{ className?: string; strokeWidth?: number }>;
}

export function PriorityListCard({
  title,
  subtitle,
  items,
  footerLabel,
  footerTo,
  emptyMessage = 'No records in this view yet.',
}: {
  title: string;
  subtitle?: string;
  items: PriorityRowItem[];
  footerLabel: string;
  footerTo: string;
  emptyMessage?: string;
}) {
  const statusStyles: Record<PriorityRowItem['statusTone'], string> = {
    good: 'bg-hh-green-tint text-hh-good',
    warn: 'bg-hh-amber-tint text-hh-amber',
    bad: 'bg-hh-red-tint text-hh-bad',
    neutral: 'bg-hh-tint text-hh-sub',
  };

  return (
    <section className="hh-admin-card flex flex-col rounded-[24px] p-6">
      <div>
        <h2 className="text-base font-semibold tracking-tight text-hh-ink">{title}</h2>
        {subtitle && <p className="mt-0.5 text-xs text-hh-sub">{subtitle}</p>}
      </div>

      {items.length === 0 ? (
        <div className="my-8 flex-1 text-sm text-hh-sub">{emptyMessage}</div>
      ) : (
        <div className="mt-4 flex-1 space-y-1.5">
          {items.map(item => {
            const Icon = item.icon;
            return (
              <Link
                key={item.id}
                to={item.to}
                className="group flex items-center justify-between gap-3 rounded-2xl p-2.5 transition-colors hover:bg-hh-tint"
              >
                <div className="flex min-w-0 items-center gap-3">
                  {item.imageUrl ? (
                    <img
                      src={item.imageUrl}
                      alt=""
                      className="h-10 w-10 shrink-0 rounded-xl object-cover bg-hh-tint ring-1 ring-hh-line transition-transform duration-200 group-hover:scale-105"
                    />
                  ) : (
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-hh-line bg-hh-paper text-hh-sub transition-transform duration-200 group-hover:scale-105">
                      {Icon ? (
                        <Icon className="h-4 w-4" strokeWidth={1.5} />
                      ) : (
                        <span className="text-xs font-semibold text-hh-ink">
                          {item.title.trim().charAt(0).toUpperCase() || '?'}
                        </span>
                      )}
                    </span>
                  )}
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-hh-ink">{item.title}</div>
                    <div className="truncate text-xs text-hh-sub">{item.subtitle}</div>
                  </div>
                </div>

                <div className="flex shrink-0 flex-col items-end gap-1">
                  <span className="text-sm font-semibold tabular-nums text-hh-ink">{item.metric}</span>
                  <span
                    className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-medium ${statusStyles[item.statusTone]}`}
                  >
                    {item.statusLabel}
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      <Link
        to={footerTo}
        className="hh-admin-cta mt-4 flex h-11 w-full items-center justify-center rounded-full text-sm font-medium"
      >
        {footerLabel}
      </Link>
    </section>
  );
}

export interface FeedEntry {
  id: string;
  title: string;
  meta: string;
  timestamp: string;
  summary: string;
  tone?: 'critical' | 'warn' | 'neutral';
  to: string;
}

export function TabbedFeedCard({
  title,
  tabs,
  emptyMessage = 'No open items in this queue.',
}: {
  title: string;
  tabs: Array<{
    id: string;
    label: string;
    items: FeedEntry[];
    footerLabel: string;
    footerTo: string;
  }>;
  emptyMessage?: string;
}) {
  const [activeId, setActiveId] = useState(tabs[0]?.id ?? '');
  const currentTab = tabs.find(t => t.id === activeId) ?? tabs[0];

  const dotStyle: Record<NonNullable<FeedEntry['tone']>, string> = {
    critical: 'bg-[#FB0A11]',
    warn: 'bg-hh-amber',
    neutral: 'bg-hh-sub',
  };

  return (
    <section className="hh-admin-card flex flex-col rounded-[24px] p-6">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-semibold tracking-tight text-hh-ink">{title}</h2>
      </div>

      {tabs.length > 1 && (() => {
        const activeIdx = Math.max(0, tabs.findIndex(t => t.id === currentTab?.id));
        return (
          <div
            className="relative mt-3.5 grid gap-1 rounded-full border border-hh-line bg-hh-tint p-1"
            style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}
            role="tablist"
          >
            <span
              aria-hidden="true"
              className="hh-admin-seg-thumb pointer-events-none absolute top-1 bottom-1 left-1 rounded-full bg-hh-surface shadow-xs"
              style={{
                width: `calc((100% - ${4 * (tabs.length + 1)}px) / ${tabs.length})`,
                transform: `translate3d(calc(${activeIdx * 100}% + ${activeIdx * 4}px), 0, 0)`,
              }}
            />
            {tabs.map(tab => {
              const active = tab.id === currentTab?.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveId(tab.id)}
                  className={`relative z-10 h-8 rounded-full px-3 text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? 'text-hh-ink'
                      : 'text-hh-sub hover:text-hh-ink'
                  }`}
                >
                  {tab.label} ({tab.items.length})
                </button>
              );
            })}
          </div>
        );
      })()}

      {!currentTab || currentTab.items.length === 0 ? (
        <p key={currentTab?.id ?? 'empty'} className="hh-admin-title-enter my-8 flex-1 text-sm text-hh-sub">
          {emptyMessage}
        </p>
      ) : (
        <div key={currentTab.id} className="hh-admin-title-enter mt-4 flex-1 divide-y divide-hh-line/65">
          {currentTab.items.slice(0, 4).map(entry => (
            <Link
              key={entry.id}
              to={entry.to}
              className="group block rounded-xl -mx-2 px-2 py-2.5 transition-colors hover:bg-hh-tint/65"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="flex min-w-0 items-center gap-2 font-medium text-hh-ink">
                  <span
                    className={`h-2 w-2 shrink-0 rounded-full ${dotStyle[entry.tone ?? 'neutral']}`}
                  />
                  <span className="truncate">{entry.title}</span>
                </span>
                <span className="shrink-0 text-[11px] tabular-nums text-hh-sub">
                  {entry.timestamp}
                </span>
              </div>
              <div className="mt-0.5 pl-4 text-[11px] font-medium text-hh-sub truncate">
                {entry.meta}
              </div>
              <p className="mt-1 pl-4 line-clamp-2 text-xs leading-relaxed text-hh-sub">
                {entry.summary}
              </p>
            </Link>
          ))}
        </div>
      )}

      {currentTab && (
        <Link
          to={currentTab.footerTo}
          className="hh-admin-cta mt-4 flex h-11 w-full items-center justify-center rounded-full text-sm font-medium"
        >
          {currentTab.footerLabel}
        </Link>
      )}
    </section>
  );
}
