import { docState, inr } from '@core/rules';
import { categories, type CategoryId } from '../../categories/registry';
import { isMobileApiConfigured } from '@core/api';
import { settle } from '../../engines/money';
import { listingHidden, openDisputesCount, type State } from '../../lib/store';

export type PeriodId = 'week' | 'month' | 'quarter';
export type InsightsTab = 'overview' | 'breakdown' | 'quality';
export type MetricMode = 'revenue' | 'orders';

export type SeriesPoint = {
  id: string;
  label: string;
  fullLabel: string;
  orders: number;
  rev: number;
  prevOrders: number;
  prevRev: number;
  cancelled: number;
  avgResponseSec: number;
};

export type ServiceMixItem = {
  id: string;
  label: string;
  sharePct: number;
  orders: number;
  rev: number;
  deltaPct: number;
  tone: 'primary' | 'aqua' | 'amber' | 'coral';
};

export type PeakHourSlot = {
  id: string;
  label: string;
  shortLabel: string;
  sharePct: number;
  avgOrders: number;
  level: 'quiet' | 'steady' | 'peak';
  tip: string;
};

export type QualityMetric = {
  id: string;
  label: string;
  valueLabel: string;
  pct: number;
  targetLabel: string;
  targetPct: number;
  deltaLabel: string;
  good: boolean;
  tone: 'ok' | 'info' | 'warn' | 'bad';
  note: string;
};

export type ActionInsight = {
  id: string;
  tone: 'bad' | 'warn' | 'info' | 'ok';
  title: string;
  detail: string;
  ctaLabel: string;
  route: string;
};

export type CategoryTerms = {
  unitSingular: string;
  unitPlural: string;
  customerPlural: string;
  mixTitle: string;
  goods: boolean;
  slaTargetSec: number;
  scheduleRoute: string;
  scheduleCta: string;
};

export type InsightsSnapshot = {
  period: PeriodId;
  periodLabel: string;
  compareLabel: string;
  avgUnitLabel: string;
  terms: CategoryTerms;
  city: string;
  branchName: string;
  categoryLabel: string;
  series: SeriesPoint[];
  totals: {
    orders: number;
    prevOrders: number;
    ordersDeltaPct: number;
    rev: number;
    prevRev: number;
    revDeltaPct: number;
    netPayout: number;
    deductions: number;
    avgOrderValue: number;
    prevAvgOrderValue: number;
    aovDeltaPct: number;
    repeatRate: number;
    prevRepeatRate: number;
    repeatDeltaPts: number;
    cancelledCount: number;
    cancellationRate: number;
    prevCancellationRate: number;
    cancelDeltaPts: number;
    responseSec: number;
    prevResponseSec: number;
    responseDeltaSec: number;
    avgOrdersPerPoint: number;
    avgRevPerPoint: number;
  };
  peakPoint: SeriesPoint & { revSharePct: number; orderSharePct: number };
  liveBookings: {
    total: number;
    newCount: number;
    activeCount: number;
    doneCount: number;
    declinedCount: number;
    disputedCount: number;
  };
  paymentSplit: {
    onlinePct: number;
    codPct: number;
    onlineAmount: number;
    codAmount: number;
    onlineOrders: number;
    codOrders: number;
    codFeeBalance: number;
  };
  serviceMix: ServiceMixItem[];
  peakHours: PeakHourSlot[];
  rating: {
    avg: number;
    count: number;
    unansweredCount: number;
    distribution: { stars: number; count: number; pct: number }[];
    isLive: boolean;
  };
  adsFunnel: {
    totalAds: number;
    activeAds: number;
    views: number;
    taps: number;
    bookings: number;
    ctrPct: number;
    cvrPct: number;
    spend: number;
    estimatedRev: number;
  };
  team: {
    total: number;
    available: number;
    onTask: number;
    tasksDone: number;
    avgOnTimePct: number;
    avgRating: number;
    topPerformer?: { name: string; role: string; tasksDone: number; onTimePct: number; rating: number };
  };
  compliance: {
    valid: number;
    total: number;
    expired: number;
    soon: number;
    missing: number;
    hidden: boolean;
    openDisputes: number;
  };
  quality: {
    score: number;
    tier: 'Top tier' | 'Strong' | 'Needs attention';
    tierTone: 'ok' | 'info' | 'warn';
    acceptancePct: number;
    onTimePct: number;
    completionPct: number;
    metrics: QualityMetric[];
  };
  actions: ActionInsight[];
};

// ---------------------------------------------------------------- Period Series (sample baselines)

const WEEK_SERIES: SeriesPoint[] = [
  { id: 'mon', label: 'Mon', fullLabel: 'Monday', orders: 9, rev: 5400, prevOrders: 8, prevRev: 4800, cancelled: 0, avgResponseSec: 46 },
  { id: 'tue', label: 'Tue', fullLabel: 'Tuesday', orders: 12, rev: 7200, prevOrders: 11, prevRev: 6500, cancelled: 1, avgResponseSec: 44 },
  { id: 'wed', label: 'Wed', fullLabel: 'Wednesday', orders: 10, rev: 6100, prevOrders: 9, prevRev: 5400, cancelled: 0, avgResponseSec: 41 },
  { id: 'thu', label: 'Thu', fullLabel: 'Thursday', orders: 14, rev: 8600, prevOrders: 12, prevRev: 7100, cancelled: 0, avgResponseSec: 39 },
  { id: 'fri', label: 'Fri', fullLabel: 'Friday', orders: 16, rev: 9400, prevOrders: 14, prevRev: 8300, cancelled: 0, avgResponseSec: 40 },
  { id: 'sat', label: 'Sat', fullLabel: 'Saturday', orders: 19, rev: 11200, prevOrders: 16, prevRev: 9600, cancelled: 1, avgResponseSec: 45 },
  { id: 'sun', label: 'Sun', fullLabel: 'Sunday', orders: 7, rev: 4100, prevOrders: 7, prevRev: 4000, cancelled: 0, avgResponseSec: 38 },
];

const MONTH_SERIES: SeriesPoint[] = [
  { id: 'w1', label: 'W1', fullLabel: 'Week 1 (1–7 Dec)', orders: 64, rev: 38200, prevOrders: 58, prevRev: 34400, cancelled: 2, avgResponseSec: 48 },
  { id: 'w2', label: 'W2', fullLabel: 'Week 2 (8–14 Dec)', orders: 78, rev: 46800, prevOrders: 69, prevRev: 41200, cancelled: 1, avgResponseSec: 44 },
  { id: 'w3', label: 'W3', fullLabel: 'Week 3 (15–21 Dec)', orders: 84, rev: 51400, prevOrders: 75, prevRev: 45600, cancelled: 2, avgResponseSec: 41 },
  { id: 'w4', label: 'W4', fullLabel: 'Week 4 (22–28 Dec)', orders: 87, rev: 52000, prevOrders: 77, prevRev: 45700, cancelled: 1, avgResponseSec: 39 },
];

const QUARTER_SERIES: SeriesPoint[] = [
  { id: 'oct', label: 'Oct', fullLabel: 'October 2026', orders: 286, rev: 171200, prevOrders: 248, prevRev: 148400, cancelled: 6, avgResponseSec: 51 },
  { id: 'nov', label: 'Nov', fullLabel: 'November 2026', orders: 318, rev: 192400, prevOrders: 274, prevRev: 164800, cancelled: 6, avgResponseSec: 45 },
  { id: 'dec', label: 'Dec', fullLabel: 'December 2026', orders: 338, rev: 204600, prevOrders: 296, prevRev: 176200, cancelled: 5, avgResponseSec: 41 },
];

export const PERIOD_OPTIONS: { id: PeriodId; label: string; short: string; compareLabel: string; avgUnit: string }[] = [
  { id: 'week', label: 'This week', short: 'Week', compareLabel: 'vs last week', avgUnit: 'day' },
  { id: 'month', label: 'This month', short: 'Month', compareLabel: 'vs last month', avgUnit: 'week' },
  { id: 'quarter', label: '90 days', short: '90 days', compareLabel: 'vs prev quarter', avgUnit: 'month' },
];

// ---------------------------------------------------------------- Category Terminology & Mix

export function categoryTerms(category?: CategoryId): CategoryTerms {
  switch (category) {
    case 'doctor':
      return {
        unitSingular: 'consultation',
        unitPlural: 'consultations',
        customerPlural: 'patients',
        mixTitle: 'Consultation mix',
        goods: false,
        slaTargetSec: 180,
        scheduleRoute: '/schedule',
        scheduleCta: 'Review slots',
      };
    case 'pharmacy':
    case 'wholesale_pharmacy':
      return {
        unitSingular: 'order',
        unitPlural: 'orders',
        customerPlural: 'customers',
        mixTitle: 'Order channel mix',
        goods: true,
        slaTargetSec: 180,
        scheduleRoute: '/services',
        scheduleCta: 'Check catalogue',
      };
    case 'laboratory':
    case 'radiology':
      return {
        unitSingular: 'test booking',
        unitPlural: 'test bookings',
        customerPlural: 'patients',
        mixTitle: 'Collection mix',
        goods: false,
        slaTargetSec: 180,
        scheduleRoute: '/services',
        scheduleCta: 'Manage packages',
      };
    case 'ambulance':
    case 'hearse':
      return {
        unitSingular: 'trip',
        unitPlural: 'trips',
        customerPlural: 'families',
        mixTitle: 'Trip type mix',
        goods: false,
        slaTargetSec: 60,
        scheduleRoute: '/fleet',
        scheduleCta: 'Check fleet',
      };
    case 'equipment':
      return {
        unitSingular: 'order',
        unitPlural: 'orders',
        customerPlural: 'families',
        mixTitle: 'Order mix',
        goods: true,
        slaTargetSec: 180,
        scheduleRoute: '/services',
        scheduleCta: 'Manage catalogue',
      };
    default:
      return {
        unitSingular: 'booking',
        unitPlural: 'bookings',
        customerPlural: 'patients',
        mixTitle: 'Service mix',
        goods: false,
        slaTargetSec: 180,
        scheduleRoute: '/bookings',
        scheduleCta: 'Open bookings',
      };
  }
}

type MixTemplate = { id: string; label: string; sharePct: number; deltaPct: number; tone: ServiceMixItem['tone'] }[];

function mixTemplateFor(category?: CategoryId): MixTemplate {
  switch (category) {
    case 'doctor':
      return [
        { id: 'clinic', label: 'Clinic OPD visits', sharePct: 44, deltaPct: 9, tone: 'primary' },
        { id: 'video', label: 'Video consults', sharePct: 31, deltaPct: 22, tone: 'aqua' },
        { id: 'home', label: 'Home visits', sharePct: 16, deltaPct: 6, tone: 'amber' },
        { id: 'audio_chat', label: 'Audio & chat', sharePct: 9, deltaPct: -3, tone: 'coral' },
      ];
    case 'pharmacy':
    case 'wholesale_pharmacy':
      return [
        { id: 'delivery', label: 'Home delivery', sharePct: 58, deltaPct: 16, tone: 'primary' },
        { id: 'pickup', label: 'Store pickup', sharePct: 24, deltaPct: 4, tone: 'aqua' },
        { id: 'refills', label: 'Repeat Rx refills', sharePct: 18, deltaPct: 19, tone: 'amber' },
      ];
    case 'laboratory':
    case 'radiology':
      return [
        { id: 'home_col', label: 'Home collection', sharePct: 51, deltaPct: 18, tone: 'primary' },
        { id: 'packages', label: 'Health packages', sharePct: 29, deltaPct: 14, tone: 'aqua' },
        { id: 'walkin', label: 'Centre walk-in', sharePct: 20, deltaPct: 2, tone: 'amber' },
      ];
    case 'ambulance':
    case 'hearse':
      return [
        { id: 'ac', label: 'AC ambulance', sharePct: 48, deltaPct: 11, tone: 'primary' },
        { id: 'icu', label: 'ICU / ALS transfer', sharePct: 32, deltaPct: 15, tone: 'coral' },
        { id: 'regular', label: 'Standard transport', sharePct: 20, deltaPct: -4, tone: 'aqua' },
      ];
    default:
      return [
        { id: 'core', label: 'Primary service', sharePct: 52, deltaPct: 12, tone: 'primary' },
        { id: 'home', label: 'Home visit / delivery', sharePct: 30, deltaPct: 17, tone: 'aqua' },
        { id: 'packages', label: 'Packages & follow-ups', sharePct: 18, deltaPct: 8, tone: 'amber' },
      ];
  }
}

function allocateByShares(total: number, shares: number[]): number[] {
  const raw = shares.map(p => Math.floor((total * p) / 100));
  let remainder = total - raw.reduce((s, n) => s + n, 0);
  for (let i = 0; i < raw.length && remainder > 0; i += 1) {
    raw[i] = raw[i]! + 1;
    remainder -= 1;
  }
  return raw;
}

function peakHourTemplateFor(category: CategoryId | undefined, avgPerPoint: number): PeakHourSlot[] {
  const weights: { id: string; label: string; shortLabel: string; sharePct: number; tip: string }[] =
    category === 'laboratory' || category === 'radiology'
      ? [
          { id: 'h1', label: '7–9 am', shortLabel: '7–9a', sharePct: 32, tip: 'Fasting sample rush — keep all phlebotomists active early.' },
          { id: 'h2', label: '9–11 am', shortLabel: '9–11a', sharePct: 24, tip: 'Strong morning walk-in window for routine panels.' },
          { id: 'h3', label: '11–1 pm', shortLabel: '11–1p', sharePct: 15, tip: 'Steady bookings; good slot for report QC and follow-ups.' },
          { id: 'h4', label: '1–4 pm', shortLabel: '1–4p', sharePct: 9, tip: 'Quiet midday window — ideal for package promotions.' },
          { id: 'h5', label: '4–7 pm', shortLabel: '4–7p', sharePct: 13, tip: 'Post-work pickup demand builds for non-fasting tests.' },
          { id: 'h6', label: '7–10 pm', shortLabel: '7–10p', sharePct: 7, tip: 'Light late demand; next-day fasting bookings come in.' },
        ]
      : category === 'pharmacy' || category === 'wholesale_pharmacy'
      ? [
          { id: 'h1', label: '7–9 am', shortLabel: '7–9a', sharePct: 9, tip: 'Morning chronic refills trickle in before clinics open.' },
          { id: 'h2', label: '9–11 am', shortLabel: '9–11a', sharePct: 17, tip: 'Post-OPD prescription quotes start rising fast.' },
          { id: 'h3', label: '11–1 pm', shortLabel: '11–1p', sharePct: 22, tip: 'Peak noon rush — stage riders to stay under 3-min quotes.' },
          { id: 'h4', label: '1–4 pm', shortLabel: '1–4p', sharePct: 12, tip: 'Quieter window — restock fast movers and verify batches.' },
          { id: 'h5', label: '4–7 pm', shortLabel: '4–7p', sharePct: 18, tip: 'Evening clinic prescriptions pick up steadily.' },
          { id: 'h6', label: '7–10 pm', shortLabel: '7–10p', sharePct: 22, tip: 'Peak dinner-hour delivery window; keep COD cash limits clear.' },
        ]
      : category === 'ambulance' || category === 'hearse'
      ? [
          { id: 'h1', label: '7–9 am', shortLabel: '7–9a', sharePct: 13, tip: 'Morning hospital transfers pick up steadily.' },
          { id: 'h2', label: '9–11 am', shortLabel: '9–11a', sharePct: 19, tip: 'Scheduled discharges and diagnostic transfers peak.' },
          { id: 'h3', label: '11–1 pm', shortLabel: '11–1p', sharePct: 16, tip: 'Steady demand; verify oxygen & fuel between trips.' },
          { id: 'h4', label: '1–4 pm', shortLabel: '1–4p', sharePct: 14, tip: 'Moderate load; ideal window for vehicle PUC & checks.' },
          { id: 'h5', label: '4–7 pm', shortLabel: '4–7p', sharePct: 20, tip: 'Peak rush-hour dispatches — keep standby driver ready.' },
          { id: 'h6', label: '7–10 pm', shortLabel: '7–10p', sharePct: 18, tip: 'Elevated evening urgency; maintain <60 sec response.' },
        ]
      : [
          { id: 'h1', label: '7–9 am', shortLabel: '7–9a', sharePct: 8, tip: 'Quiet early window — good for follow-up lab review.' },
          { id: 'h2', label: '9–11 am', shortLabel: '9–11a', sharePct: 24, tip: 'Busiest morning slot — keep extra OPD slots open.' },
          { id: 'h3', label: '11–1 pm', shortLabel: '11–1p', sharePct: 20, tip: 'High video + clinic overlap; stagger buffer times.' },
          { id: 'h4', label: '1–4 pm', shortLabel: '1–4p', sharePct: 10, tip: 'Slowest window — offer instant tele-consult slots.' },
          { id: 'h5', label: '4–7 pm', shortLabel: '4–7p', sharePct: 25, tip: 'Peak evening consultations — protect on-time rate.' },
          { id: 'h6', label: '7–10 pm', shortLabel: '7–10p', sharePct: 13, tip: 'Late urgent tele-consults; keep online toggle flexible.' },
        ];

  const maxShare = Math.max(...weights.map(w => w.sharePct));
  return weights.map(w => ({
    ...w,
    avgOrders: Math.max(1, Math.round((avgPerPoint * w.sharePct) / 100)),
    level: w.sharePct >= maxShare - 3 ? 'peak' : w.sharePct >= 14 ? 'steady' : 'quiet',
  }));
}

// ---------------------------------------------------------------- Formatting Helpers

export function formatCompactInr(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 100000) {
    const lakhs = abs / 100000;
    return `${sign}₹${lakhs >= 10 ? lakhs.toFixed(1) : lakhs.toFixed(2)}L`;
  }
  if (abs >= 1000) {
    const k = abs / 1000;
    return `${sign}₹${Number.isInteger(k) ? k : k.toFixed(1)}k`;
  }
  return `${sign}₹${Math.round(abs)}`;
}

export function formatDeltaPct(pct: number): string {
  const rounded = Math.round(pct * 10) / 10;
  const sign = rounded > 0 ? '+' : '';
  return `${sign}${Number.isInteger(rounded) ? rounded : rounded.toFixed(1)}%`;
}

export function pctChange(current: number, previous: number): number {
  if (previous <= 0) return current > 0 ? 100 : 0;
  return ((current - previous) / previous) * 100;
}

export function formatDurationSec(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  if (s >= 60) {
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return rem ? `${m}m ${rem}s` : `${m}m`;
  }
  return `${s} sec`;
}

// ---------------------------------------------------------------- Main Snapshot Builder

export function buildInsightsSnapshot(state: State, period: PeriodId): InsightsSnapshot {
  const periodMeta = PERIOD_OPTIONS.find(p => p.id === period) ?? PERIOD_OPTIONS[0]!;
  const rawSeries = period === 'week' ? WEEK_SERIES : period === 'month' ? MONTH_SERIES : QUARTER_SERIES;
  // Never emit fabricated revenue/orders charts in server mode (fixes A22).
  const series = isMobileApiConfigured()
    ? rawSeries.map(d => ({ ...d, orders: 0, prevOrders: 0, rev: 0, prevRev: 0, cancelled: 0, avgResponseSec: 0 }))
    : rawSeries;
  const terms = categoryTerms(state.category);
  const cat = state.category ? categories[state.category] : undefined;
  const branches = state.branches ?? [];
  const activeBranch = branches.find(b => b.id === state.activeBranchId) ?? branches[0];
  const city = state.business?.city?.trim() || activeBranch?.city || '';

  // Period totals
  const orders = series.reduce((s, d) => s + d.orders, 0);
  const prevOrders = series.reduce((s, d) => s + d.prevOrders, 0);
  const rev = series.reduce((s, d) => s + d.rev, 0);
  const prevRev = series.reduce((s, d) => s + d.prevRev, 0);
  const cancelledCount = series.reduce((s, d) => s + d.cancelled, 0);
  const responseSec = Math.round(series.reduce((s, d) => s + d.avgResponseSec, 0) / series.length);
  const prevResponseSec = responseSec + (period === 'week' ? 6 : period === 'month' ? 8 : 10);

  const settled = settle(rev, terms.goods);
  const avgOrderValue = orders ? Math.round(rev / orders) : 0;
  const prevAvgOrderValue = prevOrders ? Math.round(prevRev / prevOrders) : 0;

  const isServer = isMobileApiConfigured();
  const repeatRate = isServer ? 0 : period === 'week' ? 38 : period === 'month' ? 44 : 47;
  const prevRepeatRate = isServer ? 0 : period === 'week' ? 34 : period === 'month' ? 40 : 41;
  const cancellationRate = orders ? Math.round((cancelledCount / orders) * 1000) / 10 : 0;
  const prevCancellationRate = isServer ? 0 : period === 'week' ? 2.6 : period === 'month' ? 2.4 : 2.2;

  const peakRaw = series.reduce((best, d) => (d.rev > best.rev ? d : best), series[0]!);
  const peakPoint = {
    ...peakRaw,
    revSharePct: rev ? Math.round((peakRaw.rev / rev) * 100) : 0,
    orderSharePct: orders ? Math.round((peakRaw.orders / orders) * 100) : 0,
  };

  // Live store bookings pipeline
  const bookings = state.bookings ?? [];
  const liveBookings = {
    total: bookings.length,
    newCount: bookings.filter(b => b.status === 'new').length,
    activeCount: bookings.filter(b => b.status === 'active').length,
    doneCount: bookings.filter(b => b.status === 'done').length,
    declinedCount: bookings.filter(b => b.status === 'declined').length,
    disputedCount: bookings.filter(b => !!b.disputed).length,
  };

  // Payment split (weighted smoothly by live bookings when available)
  const liveOnline = bookings.filter(b => b.paymentMode !== 'Cash on delivery').length;
  const liveOnlinePct = bookings.length >= 2 ? Math.round((liveOnline / bookings.length) * 100) : 74;
  const onlinePct = bookings.length >= 2 ? Math.round(liveOnlinePct * 0.4 + 76 * 0.6) : 76;
  const codPct = 100 - onlinePct;
  const onlineAmount = Math.round((rev * onlinePct) / 100);
  const codAmount = rev - onlineAmount;
  const onlineOrders = Math.round((orders * onlinePct) / 100);
  const codOrders = orders - onlineOrders;

  // Service / channel mix guaranteed to sum to exact totals
  const template = mixTemplateFor(state.category);
  const shares = template.map(t => t.sharePct);
  const mixOrders = allocateByShares(orders, shares);
  const mixRevs = allocateByShares(rev, shares);
  const serviceMix: ServiceMixItem[] = template.map((t, idx) => ({
    ...t,
    orders: mixOrders[idx]!,
    rev: mixRevs[idx]!,
  }));

  // Peak demand windows scaled to average volume per point
  const avgOrdersPerPoint = Math.max(1, Math.round(orders / series.length));
  const avgRevPerPoint = Math.round(rev / series.length);
  const peakHours = peakHourTemplateFor(state.category, avgOrdersPerPoint);

  // Live reviews rating distribution
  const reviews = state.reviews ?? [];
  const hasLiveReviews = reviews.length > 0;
  const ratingCounts = [5, 4, 3, 2, 1].map(stars => ({
    stars,
    count: reviews.filter(r => Math.round(r.rating) === stars).length,
  }));
  const ratingAvg = hasLiveReviews
    ? Math.round((reviews.reduce((s, r) => s + r.rating, 0) / reviews.length) * 10) / 10
    : 0;
  const distribution = ratingCounts.map(rc => ({
    ...rc,
    pct: hasLiveReviews ? Math.round((rc.count / reviews.length) * 100) : 0,
  }));
  const unansweredCount = reviews.filter(r => !r.reply).length;

  // Live promotions funnel
  const ads = state.ads ?? [];
  const views = ads.reduce((s, a) => s + a.views, 0);
  const taps = ads.reduce((s, a) => s + a.taps, 0);
  const adBookings = ads.reduce((s, a) => s + a.bookings, 0);
  const spend = ads.reduce((s, a) => s + a.price, 0);
  const ctrPct = views > 0 ? Math.round((taps / views) * 1000) / 10 : 0;
  const cvrPct = taps > 0 ? Math.round((adBookings / taps) * 1000) / 10 : 0;

  // Live team snapshot
  const staff = state.staff ?? [];
  const available = staff.filter(p => (p.status ?? 'available') === 'available').length;
  const onTask = staff.filter(p => p.status === 'on_task').length;
  const tasksDone = staff.reduce((s, p) => s + (p.tasksDone ?? 0), 0);
  const ratedStaff = staff.filter(p => typeof p.rating === 'number');
  const timedStaff = staff.filter(p => typeof p.onTimePct === 'number');
  const avgStaffRating = ratedStaff.length
    ? Math.round((ratedStaff.reduce((s, p) => s + (p.rating ?? 0), 0) / ratedStaff.length) * 10) / 10
    : 0;
  const avgOnTimePct = timedStaff.length
    ? Math.round(timedStaff.reduce((s, p) => s + (p.onTimePct ?? 0), 0) / timedStaff.length)
    : 0;
  const bestMember = [...staff].sort((a, b) => (b.onTimePct ?? 0) - (a.onTimePct ?? 0) || (b.tasksDone ?? 0) - (a.tasksDone ?? 0))[0];

  // Live compliance snapshot
  const docSpecs = cat?.docs ?? [];
  const docStates = docSpecs.map(spec => docState(spec, state.docs[spec.id]));
  const expired = docStates.filter(d => d === 'expired').length;
  const soon = docStates.filter(d => d === 'soon').length;
  const missing = docStates.filter(d => d === 'missing').length;
  const valid = docStates.filter(d => d === 'ok' || d === 'soon').length;
  const hidden = listingHidden(state);
  const openDisputes = openDisputesCount(state);

  // Quality score & benchmarks
  const acceptancePct = period === 'week' ? 94 : period === 'month' ? 95 : 96;
  const onTimePct = period === 'week' ? 96 : period === 'month' ? 95 : 96;
  const completionPct = Math.max(0, Math.round((100 - cancellationRate) * 10) / 10);
  const responseScore = Math.max(0, Math.min(100, Math.round((1 - Math.max(0, responseSec - 20) / terms.slaTargetSec) * 100)));
  const penalty = (hidden ? 18 : 0) + openDisputes * 4 + (expired > 0 ? 10 : 0);
  const rawScore = Math.round(acceptancePct * 0.3 + onTimePct * 0.3 + completionPct * 0.25 + responseScore * 0.15) - penalty;
  const score = Math.max(40, Math.min(100, rawScore));
  const tier: InsightsSnapshot['quality']['tier'] =
    hidden || score < 75 ? 'Needs attention' : score >= 90 ? 'Top tier' : 'Strong';
  const tierTone: InsightsSnapshot['quality']['tierTone'] =
    tier === 'Top tier' ? 'ok' : tier === 'Strong' ? 'info' : 'warn';

  const qualityMetrics: QualityMetric[] = [
    {
      id: 'accept',
      label: 'Acceptance rate',
      valueLabel: `${acceptancePct}%`,
      pct: acceptancePct,
      targetLabel: 'Target 90%+',
      targetPct: 90,
      deltaLabel: period === 'week' ? '+2 pts' : '+3 pts',
      good: acceptancePct >= 90,
      tone: acceptancePct >= 90 ? 'ok' : 'warn',
      note: 'Higher acceptance keeps your profile near the top of search results.',
    },
    {
      id: 'ontime',
      label: 'On-time completion',
      valueLabel: `${onTimePct}%`,
      pct: onTimePct,
      targetLabel: 'Target 92%+',
      targetPct: 92,
      deltaLabel: period === 'week' ? '+1 pt' : '+2 pts',
      good: onTimePct >= 92,
      tone: onTimePct >= 92 ? 'ok' : 'warn',
      note: 'Counts visits and handovers completed within the promised slot window.',
    },
    {
      id: 'response',
      label: 'Response speed',
      valueLabel: formatDurationSec(responseSec),
      pct: responseScore,
      targetLabel: `SLA under ${formatDurationSec(terms.slaTargetSec)}`,
      targetPct: 80,
      deltaLabel:
        responseSec === prevResponseSec
          ? 'No change'
          : `${Math.abs(responseSec - prevResponseSec)}s ${responseSec < prevResponseSec ? 'faster' : 'slower'}`,
      good: responseSec <= terms.slaTargetSec,
      tone: responseSec <= terms.slaTargetSec ? 'ok' : 'bad',
      note: 'Average time taken to accept or decline a new patient request.',
    },
    {
      id: 'cancel',
      label: 'Cancellation rate',
      valueLabel: `${cancellationRate}%`,
      pct: Math.min(100, Math.round(cancellationRate * 10)),
      targetLabel: 'Keep under 3%',
      targetPct: 30,
      deltaLabel:
        cancellationRate === prevCancellationRate
          ? 'No change'
          : `${Math.round((cancellationRate - prevCancellationRate) * 10) / 10 > 0 ? '+' : ''}${Math.round((cancellationRate - prevCancellationRate) * 10) / 10} pts`,
      good: cancellationRate <= 3,
      tone: cancellationRate <= 3 ? 'ok' : 'bad',
      note: 'Lower is better. Partner cancellations refund patients in full.',
    },
  ];

  // Actionable next-best steps (up to 4, prioritized by real business urgency)
  const actions: ActionInsight[] = [];
  if (hidden || expired > 0) {
    actions.push({
      id: 'compliance_expired',
      tone: 'bad',
      title: 'Listing visibility at risk',
      detail: expired > 0 ? `${expired} expired document needs renewal to stay visible.` : 'Required compliance documents need attention.',
      ctaLabel: 'Fix docs',
      route: '/compliance',
    });
  }
  if (openDisputes > 0) {
    actions.push({
      id: 'dispute_open',
      tone: 'bad',
      title: `${openDisputes} open ${openDisputes === 1 ? 'dispute' : 'disputes'} holding payout`,
      detail: 'Share timeline or proof so support can release the held amount.',
      ctaLabel: 'Respond',
      route: '/reviews?tab=disputes',
    });
  }
  if (unansweredCount > 0) {
    actions.push({
      id: 'review_reply',
      tone: 'info',
      title: `Reply to ${unansweredCount} patient ${unansweredCount === 1 ? 'review' : 'reviews'}`,
      detail: 'Public replies build trust with new patients comparing listings.',
      ctaLabel: 'Reply',
      route: '/reviews?filter=unanswered',
    });
  }
  if (soon > 0 && !hidden) {
    actions.push({
      id: 'compliance_soon',
      tone: 'warn',
      title: `${soon} licence${soon === 1 ? '' : 's'} expiring within 30 days`,
      detail: 'Renew early to avoid automatic pause in patient discovery.',
      ctaLabel: 'Renew',
      route: '/compliance',
    });
  }
  const peakSlot = peakHours.reduce((best, s) => (s.sharePct > best.sharePct ? s : best), peakHours[0]!);
  actions.push({
    id: 'peak_capacity',
    tone: 'ok',
    title: `${peakPoint.fullLabel} drives ${peakPoint.revSharePct}% of volume`,
    detail: `Peak window is ${peakSlot.label} (${peakSlot.sharePct}% share). Keep slots staffed.`,
    ctaLabel: terms.scheduleCta,
    route: terms.scheduleRoute,
  });
  if ((state.codFeeBalance ?? 0) > 0 && (state.role ?? 'owner') === 'owner') {
    actions.push({
      id: 'cod_due',
      tone: 'warn',
      title: `COD platform fee due: ${inr(state.codFeeBalance ?? 0)}`,
      detail: 'Pay now or auto-deduct from your next online settlement cycle.',
      ctaLabel: 'Wallet',
      route: '/wallet',
    });
  }
  if (ads.length === 0) {
    actions.push({
      id: 'promo_start',
      tone: 'info',
      title: 'Boost quiet midday windows',
      detail: 'Run a local banner in your city to fill low-demand afternoon slots.',
      ctaLabel: 'Promote',
      route: '/promotions',
    });
  } else if (adBookings > 0) {
    actions.push({
      id: 'promo_live',
      tone: 'ok',
      title: `Campaigns drove ${adBookings} bookings (${ctrPct}% CTR)`,
      detail: `${views.toLocaleString()} views and ${taps} taps across your banners.`,
      ctaLabel: 'View ads',
      route: '/promotions',
    });
  }

  return {
    period,
    periodLabel: periodMeta.label,
    compareLabel: periodMeta.compareLabel,
    avgUnitLabel: periodMeta.avgUnit,
    terms,
    city,
    branchName: activeBranch?.name ?? 'Main Branch',
    categoryLabel: cat?.shortTitle ?? 'All services',
    series,
    totals: {
      orders,
      prevOrders,
      ordersDeltaPct: pctChange(orders, prevOrders),
      rev,
      prevRev,
      revDeltaPct: pctChange(rev, prevRev),
      netPayout: settled.net,
      deductions: Math.round((rev - settled.net) * 100) / 100,
      avgOrderValue,
      prevAvgOrderValue,
      aovDeltaPct: pctChange(avgOrderValue, prevAvgOrderValue),
      repeatRate,
      prevRepeatRate,
      repeatDeltaPts: repeatRate - prevRepeatRate,
      cancelledCount,
      cancellationRate,
      prevCancellationRate,
      cancelDeltaPts: Math.round((cancellationRate - prevCancellationRate) * 10) / 10,
      responseSec,
      prevResponseSec,
      responseDeltaSec: responseSec - prevResponseSec,
      avgOrdersPerPoint,
      avgRevPerPoint,
    },
    peakPoint,
    liveBookings,
    paymentSplit: {
      onlinePct,
      codPct,
      onlineAmount,
      codAmount,
      onlineOrders,
      codOrders,
      codFeeBalance: state.codFeeBalance ?? 0,
    },
    serviceMix,
    peakHours,
    rating: {
      avg: ratingAvg,
      count: reviews.length,
      unansweredCount,
      distribution,
      isLive: hasLiveReviews,
    },
    adsFunnel: {
      totalAds: ads.length,
      activeAds: ads.filter(a => a.status === 'approved').length,
      views,
      taps,
      bookings: adBookings,
      ctrPct,
      cvrPct,
      spend,
      estimatedRev: adBookings * Math.max(avgOrderValue, 450),
    },
    team: {
      total: staff.length,
      available,
      onTask,
      tasksDone,
      avgOnTimePct,
      avgRating: avgStaffRating,
      topPerformer: bestMember
        ? {
            name: bestMember.name,
            role: bestMember.role ?? 'Staff',
            tasksDone: bestMember.tasksDone ?? 0,
            onTimePct: bestMember.onTimePct ?? 0,
            rating: bestMember.rating ?? 0,
          }
        : undefined,
    },
    compliance: {
      valid,
      total: docSpecs.length,
      expired,
      soon,
      missing,
      hidden,
      openDisputes,
    },
    quality: {
      score,
      tier,
      tierTone,
      acceptancePct,
      onTimePct,
      completionPct,
      metrics: qualityMetrics,
    },
    actions: actions.slice(0, 4),
  };
}
