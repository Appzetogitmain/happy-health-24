import { AlertTriangle, ArrowUpRight, FileWarning, ShieldAlert } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { PageHeader, StatCard, StatusBadge, formatInr } from '../components/ui';
import { useAdmin } from '../store/adminStore';

const TREND_SERIES = [
  { day: '19 Dec', bookings: 118, revenue: 74200 },
  { day: '20 Dec', bookings: 134, revenue: 88900 },
  { day: '21 Dec', bookings: 129, revenue: 81400 },
  { day: '22 Dec', bookings: 152, revenue: 97600 },
  { day: '23 Dec', bookings: 164, revenue: 109400 },
  { day: '24 Dec', bookings: 171, revenue: 114800 },
  { day: '25 Dec', bookings: 186, revenue: 126500 },
];

const CATEGORY_SHARE = [
  { name: 'Doctors & teleconsults', bookings: 420, share: 38 },
  { name: 'Retail pharmacy', bookings: 310, share: 28 },
  { name: 'Laboratory & diagnostics', bookings: 245, share: 22 },
  { name: 'Ambulance & trips', bookings: 88, share: 8 },
  { name: 'Home nursing & rentals', bookings: 44, share: 4 },
];

export function DashboardPage() {
  const { state } = useAdmin();
  const [dateRange, setDateRange] = useState('today');
  const [serviceFilter, setServiceFilter] = useState('all');
  const [stateFilter, setStateFilter] = useState('Gujarat');
  const [districtFilter, setDistrictFilter] = useState('all');

  const metrics = useMemo(() => {
    const filteredBookings = state.bookings.filter(b => {
      if (serviceFilter !== 'all' && b.kind !== serviceFilter) return false;
      if (districtFilter !== 'all' && b.district !== districtFilter) return false;
      return true;
    });

    const pendingVerifications =
      state.partners.filter(p => p.status === 'pending').length +
      state.riders.filter(r => r.status === 'pending').length;

    const openDisputes = state.disputes.filter(
      d => d.status === 'open' || d.status === 'provider_replied',
    ).length;

    const expiringDocs = [
      ...state.partners.flatMap(p =>
        p.docs
          .filter(d => d.status === 'expiring_soon' || d.status === 'expired')
          .map(d => ({ owner: p.businessName, doc: d.label, status: d.status, expiresAt: d.expiresAt })),
      ),
      ...state.riders.flatMap(r =>
        r.docs
          .filter(d => d.status === 'expiring_soon' || d.status === 'expired')
          .map(d => ({ owner: r.name, doc: d.label, status: d.status, expiresAt: d.expiresAt })),
      ),
    ];

    const revenueTotal = filteredBookings.reduce((sum, b) => sum + b.amount, 0);

    return {
      bookingsCount: filteredBookings.length,
      revenueTotal,
      pendingVerifications,
      openDisputes,
      expiringDocs,
    };
  }, [state, serviceFilter, districtFilter]);

  const maxRev = Math.max(...TREND_SERIES.map(d => d.revenue));
  const chartPoints = TREND_SERIES.map((d, idx) => {
    const x = 36 + idx * 92;
    const y = 148 - Math.round((d.revenue / maxRev) * 116);
    return `${x},${y}`;
  }).join(' ');

  return (
    <div className="space-y-6">
      <PageHeader
        title="Operations overview"
        subtitle="Real-time marketplace health across User, Partner, and Rider flows"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={dateRange}
              onChange={e => setDateRange(e.target.value)}
              className="h-9 rounded-lg border border-hh-line bg-hh-surface px-2.5 text-xs font-medium text-hh-ink"
              aria-label="Date range"
            >
              <option value="today">Today (25 Dec 2026)</option>
              <option value="7d">Last 7 days</option>
              <option value="30d">Last 30 days</option>
            </select>
            <select
              value={serviceFilter}
              onChange={e => setServiceFilter(e.target.value)}
              className="h-9 rounded-lg border border-hh-line bg-hh-surface px-2.5 text-xs font-medium text-hh-ink"
              aria-label="Service filter"
            >
              <option value="all">All services</option>
              <option value="doctor">Doctors</option>
              <option value="medicine">Pharmacy</option>
              <option value="lab">Laboratory</option>
              <option value="ambulance">Ambulance</option>
            </select>
            <select
              value={stateFilter}
              onChange={e => setStateFilter(e.target.value)}
              className="h-9 rounded-lg border border-hh-line bg-hh-surface px-2.5 text-xs font-medium text-hh-ink"
              aria-label="State filter"
            >
              <option value="Gujarat">Gujarat</option>
              <option value="All">All states</option>
            </select>
            <select
              value={districtFilter}
              onChange={e => setDistrictFilter(e.target.value)}
              className="h-9 rounded-lg border border-hh-line bg-hh-surface px-2.5 text-xs font-medium text-hh-ink"
              aria-label="District filter"
            >
              <option value="all">All districts</option>
              <option value="Vadodara">Vadodara</option>
              <option value="Ahmedabad">Ahmedabad</option>
              <option value="Surat">Surat</option>
            </select>
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard
          label="Active & today bookings"
          value={metrics.bookingsCount}
          delta="+14% vs yesterday"
          tone="good"
        />
        <StatCard
          label="Gross booking value"
          value={formatInr(metrics.revenueTotal)}
          delta="Sample ledger total"
          tone="neutral"
        />
        <StatCard
          label="Pending verifications"
          value={metrics.pendingVerifications}
          delta="Partners & riders waiting"
          tone={metrics.pendingVerifications > 0 ? 'warn' : 'good'}
        />
        <StatCard
          label="Open disputes"
          value={metrics.openDisputes}
          delta="Payouts held in escrow"
          tone={metrics.openDisputes > 0 ? 'warn' : 'good'}
        />
        <StatCard
          label="Expiring / expired docs"
          value={metrics.expiringDocs.length}
          delta="30 / 15 / 7 day window"
          tone={metrics.expiringDocs.length > 0 ? 'bad' : 'good'}
        />
      </div>

      {/* Primary chart + ranked breakdown (Unslop layout hierarchy) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <section className="rounded-xl border border-hh-line bg-hh-surface p-5 lg:col-span-2">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-hh-ink">Gross revenue trend (7 days)</h2>
              <p className="text-xs text-hh-sub">Completed & active orders across Gujarat</p>
            </div>
            <span className="text-xs font-medium tabular-nums text-hh-link">Peak ₹1,26,500</span>
          </div>

          <div className="mt-4 overflow-x-auto">
            <svg viewBox="0 0 620 180" className="w-full min-w-[460px] h-44" role="img" aria-label="7-day revenue trend">
              {[40, 80, 120, 150].map(y => (
                <line key={y} x1="24" y1={y} x2="600" y2={y} stroke="var(--hh-line)" strokeWidth="1" />
              ))}
              <polyline
                fill="none"
                stroke="var(--hh-primary)"
                strokeWidth="2.5"
                strokeLinejoin="round"
                strokeLinecap="round"
                points={chartPoints}
              />
              {TREND_SERIES.map((d, idx) => {
                const x = 36 + idx * 92;
                const y = 148 - Math.round((d.revenue / maxRev) * 116);
                return (
                  <g key={d.day}>
                    <circle cx={x} cy={y} r="4" fill="var(--hh-surface)" stroke="var(--hh-primary)" strokeWidth="2" />
                    <text x={x} y="170" textAnchor="middle" fontSize="11" fill="var(--hh-sub)">
                      {d.day}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </section>

        <section className="rounded-xl border border-hh-line bg-hh-surface p-5">
          <h2 className="text-sm font-semibold text-hh-ink">Bookings by category</h2>
          <p className="text-xs text-hh-sub">Share of platform volume</p>
          <div className="mt-4 space-y-3.5">
            {CATEGORY_SHARE.map(item => (
              <div key={item.name} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-hh-ink">{item.name}</span>
                  <span className="tabular-nums text-hh-sub">
                    {item.bookings} ({item.share}%)
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-hh-bg">
                  <div
                    className="h-full rounded-full bg-hh-primary"
                    style={{ width: `${item.share}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Needs Attention Queue */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="rounded-xl border border-hh-line bg-hh-surface p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-hh-ink">Compliance & expiry alerts</h2>
            <Link to="/admin/verification" className="inline-flex items-center gap-1 text-xs font-medium text-hh-link hover:underline">
              Open queue <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.5} />
            </Link>
          </div>
          <div className="mt-3 divide-y divide-hh-line">
            {metrics.expiringDocs.map((item, i) => (
              <div key={`${item.owner}-${i}`} className="flex items-center justify-between gap-3 py-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <FileWarning className="h-4 w-4 text-hh-amber shrink-0" strokeWidth={1.5} />
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-hh-ink">{item.owner}</div>
                    <div className="truncate text-xs text-hh-sub">{item.doc} · {item.expiresAt ?? 'No date'}</div>
                  </div>
                </div>
                <StatusBadge
                  label={item.status === 'expired' ? 'Expired (hidden)' : 'Expiring soon'}
                  tone={item.status === 'expired' ? 'bad' : 'warn'}
                />
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-hh-line bg-hh-surface p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-hh-ink">Active escalations & concierge</h2>
            <Link to="/admin/escalations" className="inline-flex items-center gap-1 text-xs font-medium text-hh-link hover:underline">
              View all <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.5} />
            </Link>
          </div>
          <div className="mt-3 divide-y divide-hh-line">
            {state.escalations.map(esc => (
              <div key={esc.id} className="flex items-start justify-between gap-3 py-2.5">
                <div className="flex items-start gap-2.5 min-w-0">
                  {esc.type === 'SOS' ? (
                    <ShieldAlert className="mt-0.5 h-4 w-4 text-hh-bad shrink-0" strokeWidth={1.5} />
                  ) : (
                    <AlertTriangle className="mt-0.5 h-4 w-4 text-hh-amber shrink-0" strokeWidth={1.5} />
                  )}
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-hh-ink">
                      {esc.type}: {esc.subjectName}
                    </div>
                    <div className="text-xs text-hh-sub line-clamp-1">{esc.summary}</div>
                  </div>
                </div>
                <StatusBadge
                  label={esc.status}
                  tone={esc.type === 'SOS' ? 'bad' : 'warn'}
                  liveDot={esc.type === 'SOS'}
                />
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
