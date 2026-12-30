import { AlertTriangle, ArrowUpRight, FileWarning, ShieldAlert } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { PageHeader, StatCard, StatusBadge, formatInr } from '../components/ui';
import { canAccessSection, useAdmin } from '../store/adminStore';
import { LiveDashboardView } from './LiveAdminViews';
import { DEMO_TODAY, documentStatus } from '../store/demoRules';

export function DashboardPage() {
  const { auth, authMode, state } = useAdmin();
  if (authMode === 'server') {
    return <LiveDashboardView />;
  }
  const [dateRange, setDateRange] = useState('today');
  const [serviceFilter, setServiceFilter] = useState('all');
  const [stateFilter, setStateFilter] = useState('all');
  const [districtFilter, setDistrictFilter] = useState('all');

  const metrics = useMemo(() => {
    const from = new Date(`${DEMO_TODAY}T00:00:00Z`);
    from.setUTCDate(from.getUTCDate() - (dateRange === 'today' ? 0 : dateRange === '7d' ? 6 : 29));
    const fromDay = from.toISOString().slice(0, 10);
    const filteredBookings = state.bookings.filter(b => {
      if (b.createdAt.slice(0, 10) < fromDay || b.createdAt.slice(0, 10) > DEMO_TODAY) return false;
      if (serviceFilter !== 'all' && b.kind !== serviceFilter) return false;
      if (stateFilter !== 'all' && b.state !== stateFilter) return false;
      if (districtFilter !== 'all' && b.district !== districtFilter) return false;
      return true;
    });
    const regionMatches = (stateName: string, district: string) =>
      (stateFilter === 'all' || stateName === stateFilter) && (districtFilter === 'all' || district === districtFilter);
    const pendingVerifications =
      state.partners.filter(p => p.status === 'pending' && regionMatches(p.state, p.city)).length +
      state.riders.filter(r => r.status === 'pending' && regionMatches(
        state.partners.find(p => p.code === r.partnerCode)?.state ?? '', r.city)).length;

    const openDisputes = state.disputes.filter(
      d => (d.status === 'open' || d.status === 'provider_replied') &&
        filteredBookings.some(b => b.id === d.bookingId),
    ).length;

    const expiringDocs = [
      ...state.partners.flatMap(p =>
        regionMatches(p.state, p.city) ? p.docs
          .filter(d => ['expiring_soon', 'expired'].includes(documentStatus(d)))
          .map(d => ({ id: p.id, owner: p.businessName, doc: d.label, status: documentStatus(d), expiresAt: d.expiresAt })) : [],
      ),
      ...state.riders.flatMap(r =>
        regionMatches(state.partners.find(p => p.code === r.partnerCode)?.state ?? '', r.city) ? r.docs
          .filter(d => ['expiring_soon', 'expired'].includes(documentStatus(d)))
          .map(d => ({ id: r.id, owner: r.name, doc: d.label, status: documentStatus(d), expiresAt: d.expiresAt })) : [],
      ),
    ];

    const revenueTotal = filteredBookings.reduce((sum, b) => sum + b.paidAmount, 0);
    const days = dateRange === 'today' ? 1 : dateRange === '7d' ? 7 : 30;
    const trendSeries = Array.from({ length: days }, (_, i) => {
      const day = new Date(`${fromDay}T00:00:00Z`);
      day.setUTCDate(day.getUTCDate() + i);
      const iso = day.toISOString().slice(0, 10);
      return { day: iso.slice(5), revenue: filteredBookings.filter(b => b.createdAt.startsWith(iso))
        .reduce((sum, b) => sum + b.paidAmount, 0) };
    });
    const categoryShare = [...new Set(filteredBookings.map(b => b.kind))].map(kind => {
      const bookings = filteredBookings.filter(b => b.kind === kind).length;
      return { name: kind, bookings, share: Math.round(bookings / filteredBookings.length * 100) };
    }).sort((a, b) => b.bookings - a.bookings);

    return {
      bookingsCount: filteredBookings.length,
      revenueTotal,
      pendingVerifications,
      openDisputes,
      expiringDocs,
      trendSeries,
      categoryShare,
    };
  }, [state, dateRange, serviceFilter, stateFilter, districtFilter]);

  const maxRev = Math.max(1, ...metrics.trendSeries.map(d => d.revenue));
  const chartPoints = metrics.trendSeries.map((d, idx) => {
    const x = 36 + idx * (548 / Math.max(1, metrics.trendSeries.length - 1));
    const y = 148 - Math.round((d.revenue / maxRev) * 116);
    return `${x},${y}`;
  }).join(' ');

  return (
    <div className="space-y-6">
      <PageHeader
        title="Operations overview"
        subtitle={`Admin sample data as of ${DEMO_TODAY}; filters apply to dated bookings and linked disputes`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={dateRange}
              onChange={e => setDateRange(e.target.value)}
              className="h-9 rounded-lg border border-hh-line bg-hh-surface px-2.5 text-xs font-medium text-hh-ink"
              aria-label="Date range"
            >
              <option value="today">Today ({DEMO_TODAY})</option>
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
              onChange={e => { setStateFilter(e.target.value); setDistrictFilter('all'); }}
              className="h-9 rounded-lg border border-hh-line bg-hh-surface px-2.5 text-xs font-medium text-hh-ink"
              aria-label="State filter"
            >
              <option value="all">All states</option>
              {[...new Set(state.bookings.map(b => b.state))].map(name => <option key={name} value={name}>{name}</option>)}
            </select>
            <select
              value={districtFilter}
              onChange={e => setDistrictFilter(e.target.value)}
              className="h-9 rounded-lg border border-hh-line bg-hh-surface px-2.5 text-xs font-medium text-hh-ink"
              aria-label="District filter"
            >
              <option value="all">All districts</option>
              {[...new Set(state.bookings.filter(b => stateFilter === 'all' || b.state === stateFilter).map(b => b.district))]
                .map(name => <option key={name} value={name}>{name}</option>)}
            </select>
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard
          label="Bookings created"
          value={metrics.bookingsCount}
          delta="Selected date range"
          tone="good"
        />
        <StatCard
          label="Payments recorded"
          value={formatInr(metrics.revenueTotal)}
          delta="Sample paid amounts"
          tone="neutral"
        />
        <StatCard
          label="Pending verifications"
          value={metrics.pendingVerifications}
          delta="Current regional queue"
          tone={metrics.pendingVerifications > 0 ? 'warn' : 'good'}
        />
        <StatCard
          label="Open disputes"
          value={metrics.openDisputes}
          delta="Linked to selected bookings"
          tone={metrics.openDisputes > 0 ? 'warn' : 'good'}
        />
        <StatCard
          label="Expiring / expired docs"
          value={metrics.expiringDocs.length}
          delta="Current regional documents"
          tone={metrics.expiringDocs.length > 0 ? 'bad' : 'good'}
        />
      </div>

      {/* Primary chart + ranked breakdown (Unslop layout hierarchy) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <section className="rounded-xl border border-hh-line bg-hh-surface p-5 lg:col-span-2">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-hh-ink">Recorded payments by day</h2>
              <p className="text-xs text-hh-sub">Selected booking date range and region</p>
            </div>
            <span className="text-xs font-medium tabular-nums text-hh-link">Peak {formatInr(maxRev === 1 ? 0 : maxRev)}</span>
          </div>

          <div className="mt-4 overflow-x-auto">
            <svg viewBox="0 0 620 180" className="w-full min-w-[460px] h-44" role="img" aria-label="Recorded payment trend">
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
              {metrics.trendSeries.map((d, idx) => {
                const x = 36 + idx * (548 / Math.max(1, metrics.trendSeries.length - 1));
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
          <p className="text-xs text-hh-sub">Share of selected bookings</p>
          <div className="mt-4 space-y-3.5">
            {metrics.categoryShare.length === 0 && <p className="text-xs text-hh-sub">No bookings match these filters.</p>}
            {metrics.categoryShare.map(item => (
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
      {(canAccessSection(auth.role, 'verification') || canAccessSection(auth.role, 'escalations')) && <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {canAccessSection(auth.role, 'verification') &&
        <section className="rounded-xl border border-hh-line bg-hh-surface p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-hh-ink">Compliance & expiry alerts</h2>
            <Link to="/admin/verification" className="inline-flex items-center gap-1 text-xs font-medium text-hh-link hover:underline">
              Open queue <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.5} />
            </Link>
          </div>
          <div className="mt-3 divide-y divide-hh-line">
            {metrics.expiringDocs.map((item, i) => (
              <Link to={`/admin/verification?id=${item.id}`} key={`${item.owner}-${i}`} className="flex items-center justify-between gap-3 py-2.5 hover:bg-hh-bg">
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
              </Link>
            ))}
          </div>
        </section>}

        {canAccessSection(auth.role, 'escalations') &&
        <section className="rounded-xl border border-hh-line bg-hh-surface p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-hh-ink">Escalation reports</h2>
            <Link to="/admin/escalations" className="inline-flex items-center gap-1 text-xs font-medium text-hh-link hover:underline">
              View all <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.5} />
            </Link>
          </div>
          <div className="mt-3 divide-y divide-hh-line">
            {state.escalations.map(esc => (
              <Link to={`/admin/escalations/${esc.id}`} key={esc.id} className="flex items-start justify-between gap-3 py-2.5 hover:bg-hh-bg">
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
                  tone={esc.status === 'resolved' ? 'good' : esc.type === 'SOS' ? 'bad' : 'warn'}
                  liveDot={esc.status !== 'resolved' && esc.type === 'SOS'}
                />
              </Link>
            ))}
          </div>
        </section>}
      </div>}
    </div>
  );
}
