import {
  Activity,
  CalendarCheck,
  ClipboardCheck,
  IndianRupee,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import arjunPhoto from '../../assets/photos/arjun.webp';
import manPhoto from '../../assets/photos/man.webp';
import priyaPhoto from '../../assets/photos/priya.webp';
import rameshPhoto from '../../assets/photos/ramesh.webp';
import womanPhoto from '../../assets/photos/woman.webp';
import ambulanceThumb from '../../assets/services/ambulance.webp';
import doctorsThumb from '../../assets/services/doctors.webp';
import homevisitThumb from '../../assets/services/homevisit.webp';
import labThumb from '../../assets/services/lab.webp';
import medicinesThumb from '../../assets/services/medicines.webp';
import shieldThumb from '../../assets/services/shield.webp';
import {
  DirectoryHighlightsCard,
  KpiMetricsRow,
  PriorityListCard,
  ServiceMixCard,
  TabbedFeedCard,
  VolumeBarChartCard,
  type DirectoryPersonRow,
  type FeedEntry,
  type KpiMetricItem,
  type PriorityRowItem,
  type ServiceMixItem,
} from '../components/DashboardBento';
import { formatInr } from '../components/ui';
import { canAccessSection, useAdmin } from '../store/adminStore';
import { DEMO_TODAY, documentStatus } from '../store/demoRules';
import type { PartnerCategory } from '../types';
import { LiveDashboardView } from './LiveAdminViews';

const DEMO_AVATARS = [arjunPhoto, priyaPhoto, rameshPhoto, womanPhoto, manPhoto];

const PARTNER_THUMBS: Record<PartnerCategory, string> = {
  doctor: doctorsThumb,
  pharmacy: medicinesThumb,
  laboratory: labThumb,
  ambulance: ambulanceThumb,
  nursing: homevisitThumb,
  oxygen: shieldThumb,
  therapy: homevisitThumb,
};

const BOOKING_THUMBS: Record<string, string> = {
  doctor: doctorsThumb,
  medicine: medicinesThumb,
  lab: labThumb,
  ambulance: ambulanceThumb,
  camp: homevisitThumb,
  service: homevisitThumb,
  blood: shieldThumb,
  policy: shieldThumb,
  resale: homevisitThumb,
};

function DemoDashboardView() {
  const { auth, state } = useAdmin();
  const [dateRange, setDateRange] = useState<'today' | '7d' | '30d'>('7d');
  const [serviceFilter, setServiceFilter] = useState('all');
  const [stateFilter, setStateFilter] = useState('all');
  const [districtFilter, setDistrictFilter] = useState('all');
  const [chartMode, setChartMode] = useState<'gmv' | 'count'>('gmv');

  const metrics = useMemo(() => {
    const from = new Date(`${DEMO_TODAY}T00:00:00Z`);
    from.setUTCDate(from.getUTCDate() - (dateRange === 'today' ? 0 : dateRange === '7d' ? 6 : 29));
    const fromDay = from.toISOString().slice(0, 10);

    const filteredBookings = state.bookings.filter(b => {
      const day = b.createdAt.slice(0, 10);
      if (day < fromDay || day > DEMO_TODAY) return false;
      if (serviceFilter !== 'all' && b.kind !== serviceFilter) return false;
      if (stateFilter !== 'all' && b.state !== stateFilter) return false;
      if (districtFilter !== 'all' && b.district !== districtFilter) return false;
      return true;
    });

    const regionMatches = (stateName: string, district: string) =>
      (stateFilter === 'all' || stateName === stateFilter) &&
      (districtFilter === 'all' || district === districtFilter);

    const pendingVerifications =
      state.partners.filter(p => p.status === 'pending' && regionMatches(p.state, p.city)).length +
      state.riders.filter(
        r =>
          r.status === 'pending' &&
          regionMatches(state.partners.find(p => p.code === r.partnerCode)?.state ?? '', r.city),
      ).length;

    const openDisputes = state.disputes.filter(
      d =>
        (d.status === 'open' || d.status === 'provider_replied') &&
        filteredBookings.some(b => b.id === d.bookingId),
    ).length;

    const expiringDocs = [
      ...state.partners.flatMap(p =>
        regionMatches(p.state, p.city)
          ? p.docs
              .filter(d => ['expiring_soon', 'expired'].includes(documentStatus(d)))
              .map(d => ({
                id: p.id,
                owner: p.businessName,
                doc: d.label,
                status: documentStatus(d),
                expiresAt: d.expiresAt,
              }))
          : [],
      ),
      ...state.riders.flatMap(r =>
        regionMatches(state.partners.find(p => p.code === r.partnerCode)?.state ?? '', r.city)
          ? r.docs
              .filter(d => ['expiring_soon', 'expired'].includes(documentStatus(d)))
              .map(d => ({
                id: r.id,
                owner: r.name,
                doc: d.label,
                status: documentStatus(d),
                expiresAt: d.expiresAt,
              }))
          : [],
      ),
    ];

    const revenueTotal = filteredBookings.reduce((sum, b) => sum + b.paidAmount, 0);
    const completedCount = filteredBookings.filter(b => b.status === 'completed').length;

    const barDays = dateRange === '30d' ? 10 : 7;
    const chartFrom = new Date(`${DEMO_TODAY}T00:00:00Z`);
    chartFrom.setUTCDate(chartFrom.getUTCDate() - (barDays - 1));
    const trendBars = Array.from({ length: barDays }, (_, i) => {
      const day = new Date(chartFrom);
      day.setUTCDate(chartFrom.getUTCDate() + i);
      const iso = day.toISOString().slice(0, 10);
      const dayBookings = state.bookings.filter(b => {
        if (!b.createdAt.startsWith(iso)) return false;
        if (serviceFilter !== 'all' && b.kind !== serviceFilter) return false;
        if (stateFilter !== 'all' && b.state !== stateFilter) return false;
        if (districtFilter !== 'all' && b.district !== districtFilter) return false;
        return true;
      });
      const revenue = dayBookings.reduce((sum, b) => sum + b.paidAmount, 0);
      return {
        key: iso,
        label: iso.slice(5),
        revenue,
        count: dayBookings.length,
      };
    });

    const filteredPartners = state.partners
      .filter(p => regionMatches(p.state, p.city))
      .filter(p => {
        if (serviceFilter === 'all') return true;
        if (serviceFilter === 'medicine') return p.category === 'pharmacy';
        if (serviceFilter === 'lab') return p.category === 'laboratory';
        return p.category === serviceFilter;
      })
      .sort((a, b) => b.pendingPayout - a.pendingPayout || b.rating - a.rating);

    const categoryMix: ServiceMixItem[] = [...new Set(filteredBookings.map(b => b.kind))]
      .map(kind => {
        const count = filteredBookings.filter(b => b.kind === kind).length;
        const share = filteredBookings.length > 0 ? Math.round((count / filteredBookings.length) * 100) : 0;
        return {
          key: kind,
          label: kind,
          count,
          share,
          imageUrl: BOOKING_THUMBS[kind],
        };
      })
      .sort((a, b) => b.count - a.count);

    return {
      bookingsCount: filteredBookings.length,
      completedCount,
      revenueTotal,
      pendingVerifications,
      openDisputes,
      expiringDocs,
      trendBars,
      filteredPartners,
      categoryMix,
    };
  }, [state, dateRange, serviceFilter, stateFilter, districtFilter]);

  const unresolvedSos = state.escalations.filter(e => e.status !== 'resolved').length;

  const kpiItems: KpiMetricItem[] = [
    {
      id: 'bookings',
      label: 'Total bookings',
      value: String(metrics.bookingsCount),
      badge: `${metrics.completedCount} completed`,
      badgeTone: metrics.bookingsCount > 0 ? 'good' : 'neutral',
      caption: dateRange === 'today' ? 'Today' : dateRange === '7d' ? 'Last 7 days' : 'Last 30 days',
      icon: CalendarCheck,
      to: canAccessSection(auth.role, 'bookings') ? '/admin/bookings' : undefined,
    },
    {
      id: 'revenue',
      label: 'Captured revenue',
      value: formatInr(metrics.revenueTotal),
      badge: metrics.openDisputes > 0 ? `${metrics.openDisputes} disputes` : 'Settled',
      badgeTone: metrics.openDisputes > 0 ? 'warn' : 'good',
      caption: 'Paid booking total',
      icon: IndianRupee,
      to: canAccessSection(auth.role, 'finance') ? '/admin/finance/settlements' : undefined,
    },
    {
      id: 'verification',
      label: 'Verification queue',
      value: String(metrics.pendingVerifications),
      badge: `${metrics.expiringDocs.length} doc alerts`,
      badgeTone: metrics.pendingVerifications > 0 || metrics.expiringDocs.length > 0 ? 'warn' : 'good',
      caption: 'Partners & riders',
      icon: ClipboardCheck,
      to: canAccessSection(auth.role, 'verification') ? '/admin/verification' : undefined,
    },
    {
      id: 'dispatches',
      label: 'Active dispatches',
      value: String(state.liveTrips.length),
      badge: unresolvedSos > 0 ? `${unresolvedSos} SOS open` : 'No active SOS',
      badgeTone: unresolvedSos > 0 ? 'bad' : 'good',
      caption: 'Ambulance & field trips',
      icon: Activity,
      to: canAccessSection(auth.role, 'escalations')
        ? '/admin/escalations'
        : canAccessSection(auth.role, 'live-trips')
          ? '/admin/live-trips'
          : undefined,
    },
  ];

  const bars = metrics.trendBars.map(d => ({
    key: d.key,
    label: d.label,
    value: chartMode === 'gmv' ? d.revenue : d.count,
    displayValue: chartMode === 'gmv' ? formatInr(d.revenue) : `${d.count} orders`,
  }));

  const peakMetric = Math.max(0, ...bars.map(b => b.value));

  const directoryRows: DirectoryPersonRow[] = useMemo(
    () =>
      state.users.slice(0, 4).map((u, idx) => ({
        id: u.id,
        name: u.name,
        meta: `${u.city} · ${u.familyMembers} family`,
        countLabel: `${u.bookingsCount} orders`,
        avatarUrl: DEMO_AVATARS[idx % DEMO_AVATARS.length],
        to: canAccessSection(auth.role, 'users') ? `/admin/users/${u.id}` : '/admin',
      })),
    [state.users, auth.role],
  );

  const partnerRows: PriorityRowItem[] = useMemo(
    () =>
      metrics.filteredPartners.slice(0, 5).map(partner => {
        const statusLabel =
          partner.status === 'approved'
            ? 'Active'
            : partner.status === 'pending'
              ? 'Pending'
              : 'Offline';
        const statusTone =
          partner.status === 'approved'
            ? 'good'
            : partner.status === 'pending'
              ? 'warn'
              : 'bad';
        return {
          id: partner.id,
          title: partner.businessName,
          subtitle: `${partner.city}, ${partner.state}`,
          metric: formatInr(partner.pendingPayout),
          statusLabel,
          statusTone,
          imageUrl: PARTNER_THUMBS[partner.category],
          to: canAccessSection(auth.role, 'partners') ? `/admin/partners/${partner.id}` : '/admin',
        };
      }),
    [metrics.filteredPartners, auth.role],
  );

  const feedTabs = useMemo(() => {
    const tabs: Array<{
      id: string;
      label: string;
      items: FeedEntry[];
      footerLabel: string;
      footerTo: string;
    }> = [];

    if (canAccessSection(auth.role, 'escalations')) {
      tabs.push({
        id: 'escalations',
        label: 'Safety',
        items: state.escalations.slice(0, 4).map(esc => ({
          id: esc.id,
          title: `${esc.type} · ${esc.subjectName}`,
          meta: `${esc.reporterName} · ${esc.district}`,
          timestamp: esc.createdAt.slice(11, 16) || esc.createdAt.slice(0, 10),
          summary: esc.summary,
          tone: esc.status === 'resolved' ? 'neutral' : esc.type === 'SOS' ? 'critical' : 'warn',
          to: `/admin/escalations/${esc.id}`,
        })),
        footerLabel: 'Handle escalations',
        footerTo: '/admin/escalations',
      });
    }

    if (canAccessSection(auth.role, 'verification')) {
      tabs.push({
        id: 'compliance',
        label: 'Compliance',
        items: metrics.expiringDocs.slice(0, 4).map((doc, idx) => ({
          id: `${doc.id}-${idx}`,
          title: doc.owner,
          meta: doc.doc,
          timestamp: doc.expiresAt ?? 'No date',
          summary:
            doc.status === 'expired'
              ? 'Expired license hidden from dispatch until renewed.'
              : 'Expiring soon; review provider upload.',
          tone: doc.status === 'expired' ? 'critical' : 'warn',
          to: `/admin/verification?id=${doc.id}`,
        })),
        footerLabel: 'Open verification queue',
        footerTo: '/admin/verification',
      });
    }

    return tabs;
  }, [auth.role, state.escalations, metrics.expiringDocs]);

  const availableStates = [...new Set(state.bookings.map(b => b.state))];
  const availableDistricts = [
    ...new Set(
      state.bookings
        .filter(b => stateFilter === 'all' || b.state === stateFilter)
        .map(b => b.district),
    ),
  ];

  return (
    <div className="space-y-6">
      {/* Slim command & filter strip */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-2 text-xs text-hh-sub">
          <span className="h-2 w-2 rounded-full bg-hh-green" />
          <span>
            Operations snapshot · <strong className="font-medium text-hh-ink">{DEMO_TODAY}</strong>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="inline-flex rounded-full border border-hh-line bg-hh-surface p-0.5"
            role="group"
            aria-label="Date range"
          >
            {(
              [
                ['today', 'Today'],
                ['7d', '7D'],
                ['30d', '30D'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setDateRange(key)}
                className={`h-8 rounded-full px-3 text-xs font-medium transition-colors cursor-pointer ${
                  dateRange === key
                    ? 'bg-[#DF0B12] text-white'
                    : 'text-hh-sub hover:text-hh-ink'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <select
            value={serviceFilter}
            onChange={e => setServiceFilter(e.target.value)}
            aria-label="Service filter"
            className="h-9 rounded-full border border-hh-line bg-hh-surface px-3.5 text-xs font-medium text-hh-ink focus:border-[#DF0B12]/50 focus:outline-none cursor-pointer"
          >
            <option value="all">All services</option>
            <option value="doctor">Doctors</option>
            <option value="medicine">Pharmacy</option>
            <option value="lab">Laboratory</option>
            <option value="ambulance">Ambulance</option>
          </select>

          <select
            value={stateFilter}
            onChange={e => {
              setStateFilter(e.target.value);
              setDistrictFilter('all');
            }}
            aria-label="State filter"
            className="h-9 rounded-full border border-hh-line bg-hh-surface px-3.5 text-xs font-medium text-hh-ink focus:border-[#DF0B12]/50 focus:outline-none cursor-pointer"
          >
            <option value="all">All states</option>
            {availableStates.map(name => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>

          <select
            value={districtFilter}
            onChange={e => setDistrictFilter(e.target.value)}
            aria-label="District filter"
            className="h-9 rounded-full border border-hh-line bg-hh-surface px-3.5 text-xs font-medium text-hh-ink focus:border-[#DF0B12]/50 focus:outline-none cursor-pointer"
          >
            <option value="all">All districts</option>
            {availableDistricts.map(name => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Primary KPI row */}
      <KpiMetricsRow items={kpiItems} />

      {/* Main executive grid: 8 left analytics + 4 right operations stack */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-8">
          <VolumeBarChartCard
            title="Revenue & booking cadence"
            subtitle={
              dateRange === '30d'
                ? 'Trailing 10 daily windows in selected region'
                : 'Trailing 7 daily windows ending today'
            }
            heroValue={
              chartMode === 'gmv' ? formatInr(metrics.revenueTotal) : `${metrics.bookingsCount} orders`
            }
            heroDelta={
              chartMode === 'gmv'
                ? `Peak day ${formatInr(peakMetric)}`
                : `Peak day ${peakMetric} orders`
            }
            mode={chartMode}
            onModeChange={val => setChartMode(val as 'gmv' | 'count')}
            modeOptions={[
              { value: 'gmv', label: 'Revenue' },
              { value: 'count', label: 'Orders' },
            ]}
            bars={bars}
          />

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <ServiceMixCard
              title="Bookings by service"
              subtitle="Share across active healthcare verticals"
              items={metrics.categoryMix}
              footerLabel={
                canAccessSection(auth.role, 'catalog') ? 'Manage catalog' : undefined
              }
              footerTo={canAccessSection(auth.role, 'catalog') ? '/admin/catalog' : undefined}
            />

            <DirectoryHighlightsCard
              title="Recent patient accounts"
              subtitle={`${state.users.length} active customer households`}
              rows={directoryRows}
              footerLabel="All users"
              footerTo={canAccessSection(auth.role, 'users') ? '/admin/users' : '/admin'}
            />
          </div>
        </div>

        <div className="space-y-5 lg:col-span-4">
          <PriorityListCard
            title="Top partners"
            subtitle="Pending payouts and compliance standing"
            items={partnerRows}
            footerLabel="All partners"
            footerTo={canAccessSection(auth.role, 'partners') ? '/admin/partners' : '/admin'}
            emptyMessage="No partner providers match the current filter."
          />

          {feedTabs.length > 0 && (
            <TabbedFeedCard
              title="Operations attention"
              tabs={feedTabs}
              emptyMessage="No active alerts or expiring documents."
            />
          )}
        </div>
      </div>
    </div>
  );
}

export function DashboardPage() {
  const { authMode } = useAdmin();
  if (authMode === 'server') {
    return <LiveDashboardView />;
  }
  return <DemoDashboardView />;
}
