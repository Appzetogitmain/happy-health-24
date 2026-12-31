import React, { memo, useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { router, useCanGoBack } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTx } from '@shared/i18n';
import { colors, isDark, themed } from '@shared/theme';
import { PageBar } from '@shared/components/PageBar';
import { Row, T } from '@shared/components/ui';
import { notify } from '@shared/components/Toast';
import { isMobileApiConfigured } from '@core/api';
import { inr } from '@core/rules';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  ChevronRight,
  CircleAlert,
  Clock,
  FileSpreadsheet,
  Info,
  Lock,
  Megaphone,
  ShieldCheck,
  Star,
  Users,
  WalletIcon,
} from '../../components/icons';
import { NavbarBgPattern, PartnerNavRail, PartnerSidebar, useWindowClass } from '../../components/PartnerUI';
import { hh24Brand, md3, md3Breakpoints, md3Elevation, md3Shape, md3Space } from '../../theme/md3';
import { useStore } from '../../lib/store';
import {
  DeltaPill,
  ExportSheet,
  PeakHoursMatrix,
  QualityArc,
  RatingDistribution,
  StackedShareBar,
  TrendChart,
  type ExportFormat,
} from './Charts';
import {
  buildInsightsSnapshot,
  formatCompactInr,
  formatDeltaPct,
  formatDurationSec,
  PERIOD_OPTIONS,
  type ActionInsight,
  type InsightsTab,
  type MetricMode,
  type PeriodId,
  type QualityMetric,
  type ServiceMixItem,
} from './data';

const MIX_COLOR: Record<ServiceMixItem['tone'], string> = {
  primary: hh24Brand.trustBlue,
  aqua: hh24Brand.aqua,
  amber: hh24Brand.amber,
  coral: hh24Brand.coral,
};

function mixColorFor(tone: ServiceMixItem['tone']): string {
  return tone === 'primary' ? md3.primary : MIX_COLOR[tone];
}

// ---------------------------------------------------------------- Clean Reusable Cells & Rows

const KpiCell = memo(function KpiCell({
  label,
  value,
  deltaLabel,
  positive,
  neutral,
  meta,
  star,
  onPress,
  borderLeft,
  borderTop,
}: {
  label: string;
  value: string;
  deltaLabel: string;
  positive?: boolean;
  neutral?: boolean;
  meta?: string;
  star?: boolean;
  onPress?: () => void;
  borderLeft?: boolean;
  borderTop?: boolean;
}) {
  const cellStyle = [
    styles.kpiCell,
    borderLeft && styles.kpiBorderLeft,
    borderTop && styles.kpiBorderTop,
  ];
  const inner = (
    <>
      <Row gap={4} style={styles.kpiLabelRow}>
        <T size={12.5} weight={400} color={md3.onSurfaceVariant} style={styles.fill} numberOfLines={1}>
          {label}
        </T>
        {onPress ? <ChevronRight size={14} color={md3.outline} strokeWidth={1.8} /> : null}
      </Row>
      <Row gap={4} style={styles.kpiValRow}>
        <T size={22} weight={600} color={md3.onSurface} style={styles.tabular} numberOfLines={1}>
          {value}
        </T>
        {star ? <Star size={14} color={hh24Brand.amber} fill={hh24Brand.amber} strokeWidth={1.6} /> : null}
      </Row>
      <Row gap={8} style={styles.kpiFootRow}>
        <DeltaPill label={deltaLabel} positive={positive} neutral={neutral} />
        {meta ? (
          <T size={11.5} color={md3.onSurfaceVariant} style={styles.fill} numberOfLines={1}>
            {meta}
          </T>
        ) : null}
      </Row>
    </>
  );

  return onPress ? (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value}, ${deltaLabel}`}
      style={({ pressed }) => [cellStyle, pressed && styles.rowPressed]}>
      {inner}
    </Pressable>
  ) : (
    <View style={cellStyle}>{inner}</View>
  );
});

const ActionRow = memo(function ActionRow({
  item,
  first,
  onPress,
}: {
  item: ActionInsight;
  first: boolean;
  onPress: (route: string) => void;
}) {
  const tx = useTx();
  const dark = isDark();
  const tonePalette =
    item.tone === 'bad'
      ? { bg: colors.redTint, fg: dark ? '#FCA5A5' : colors.bad, Icon: CircleAlert }
      : item.tone === 'warn'
      ? { bg: colors.amberTint, fg: colors.amber, Icon: Clock }
      : item.tone === 'ok'
      ? { bg: colors.greenTint, fg: colors.good, Icon: Award }
      : { bg: md3.primaryContainer, fg: md3.onPrimaryContainer, Icon: Info };

  const Icon = tonePalette.Icon;
  const handlePress = useCallback(() => onPress(item.route), [onPress, item.route]);

  return (
    <Pressable
      onPress={handlePress}
      accessibilityRole="button"
      accessibilityLabel={`${tx(item.title)}. ${tx(item.ctaLabel)}`}
      style={({ pressed }) => [styles.actionRow, !first && styles.rowDivider, pressed && styles.rowPressed]}>
      <View style={[styles.actionIconBox, { backgroundColor: tonePalette.bg }]}>
        <Icon size={16} color={tonePalette.fg} strokeWidth={1.8} />
      </View>
      <View style={styles.fill}>
        <T size={13.5} weight={500} color={md3.onSurface} numberOfLines={2}>
          {tx(item.title)}
        </T>
        <T size={12.5} color={md3.onSurfaceVariant} numberOfLines={2}>
          {tx(item.detail)}
        </T>
      </View>
      <Row gap={4} style={styles.actionTrail}>
        <T size={12.5} weight={600} color={md3.primary} numberOfLines={1}>
          {tx(item.ctaLabel)}
        </T>
        <ChevronRight size={15} color={md3.primary} strokeWidth={2} />
      </Row>
    </Pressable>
  );
});

const QualityRow = memo(function QualityRow({
  metric,
  first,
}: {
  metric: QualityMetric;
  first: boolean;
}) {
  const tx = useTx();
  const barColor =
    metric.tone === 'ok'
      ? colors.good
      : metric.tone === 'warn'
      ? hh24Brand.amber
      : metric.tone === 'bad'
      ? colors.bad
      : md3.primary;

  return (
    <View style={[styles.qRow, !first && styles.rowDivider]}>
      <Row gap={8} style={styles.qHeadRow}>
        <T size={14} weight={500} color={md3.onSurface} style={styles.fill}>
          {tx(metric.label)}
        </T>
        <DeltaPill label={tx(metric.deltaLabel)} positive={metric.good} />
        <T size={15} weight={600} color={md3.onSurface} style={styles.tabular}>
          {metric.valueLabel}
        </T>
      </Row>
      <View style={styles.qTrack}>
        <View style={[styles.qFill, { width: `${Math.max(4, Math.min(100, metric.pct))}%`, backgroundColor: barColor }]} />
        <View style={[styles.qTargetTick, { left: `${metric.targetPct}%` }]} />
      </View>
      <Row gap={8}>
        <T size={12} color={md3.onSurfaceVariant} style={styles.fill}>
          {tx(metric.note)}
        </T>
        <T size={11.5} weight={500} color={md3.onSurfaceVariant} style={styles.tabular}>
          {tx(metric.targetLabel)}
        </T>
      </Row>
    </View>
  );
});

// ---------------------------------------------------------------- Main Screen

export function Insights() {
  const { state } = useStore();
  const tx = useTx();
  const insets = useSafeAreaInsets();
  const canGoBack = useCanGoBack();
  const winClass = useWindowClass();
  const isExpanded = winClass === 'expanded';
  const showNav = state.verified && !!state.business && winClass !== 'compact';
  const wrapStyle = winClass !== 'compact' ? styles.deskWrap : styles.fullW;

  const isOwner = (state.role ?? 'owner') === 'owner';

  const [tab, setTab] = useState<InsightsTab>('overview');
  const [period, setPeriod] = useState<PeriodId>('week');
  const [metric, setMetric] = useState<MetricMode>(isOwner ? 'revenue' : 'orders');
  const [selectedPointByPeriod, setSelectedPointByPeriod] = useState<Record<PeriodId, string>>({
    week: 'sat',
    month: 'w4',
    quarter: 'dec',
  });
  const [exportOpen, setExportOpen] = useState(false);

  const effectiveMetric: MetricMode = isOwner ? metric : 'orders';
  const snap = useMemo(() => buildInsightsSnapshot(state, period), [state, period]);
  const selectedId = selectedPointByPeriod[period];

  if (isMobileApiConfigured()) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
        <PageBar />
        <View style={{ paddingTop: insets.top + 12, paddingHorizontal: 16, paddingBottom: 12, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel={tx('Back')}>
            <ArrowLeft size={22} color={colors.ink} />
          </Pressable>
          <T size={18} weight={700}>{tx('Business Insights')}</T>
        </View>
        <View style={{ padding: 20, gap: 8 }}>
          <T size={15} weight={700}>{tx('No live analytics yet')}</T>
          <T size={13} color={colors.sub}>
            {tx('Sample time-series charts are disabled in server mode. Insights will populate from committed bookings and ledger entries.')}
          </T>
        </View>
      </View>
    );
  }

  const handleSelectPoint = useCallback(
    (id: string) => setSelectedPointByPeriod(prev => ({ ...prev, [period]: id })),
    [period],
  );

  const handleBack = useCallback(() => router.back(), []);
  const handleNavigate = useCallback((route: string) => router.push(route as never), []);

  const handleExportConfirm = useCallback(
    (format: ExportFormat, sections: string[], fileName: string) => {
      setExportOpen(false);
      notify(
        tx('Demo build: {{file}} ({{count}} sections) is ready with the live backend', {
          file: fileName,
          count: sections.length,
          format: format.toUpperCase(),
        }),
      );
    },
    [tx],
  );

  const revDelta = snap.totals.revDeltaPct;
  const ordersDelta = snap.totals.ordersDeltaPct;
  const cancelImproved = snap.totals.cancelDeltaPts <= 0;
  const respImproved = snap.totals.responseDeltaSec <= 0;

  const tabItems: { id: InsightsTab; label: string }[] = [
    { id: 'overview', label: tx('Overview') },
    { id: 'breakdown', label: tx('Breakdown') },
    { id: 'quality', label: tx('Quality') },
  ];

  // -------------------------------------------------------------- Hero Trend Card (the single bright focal moment)

  const heroCard = (
    <View style={styles.heroCard}>
      <View style={styles.heroHead}>
        <Row gap={12} style={styles.heroTopRow}>
          <T size={13} weight={500} color={md3.onSurfaceVariant} style={styles.fill}>
            {isOwner
              ? tx(effectiveMetric === 'revenue' ? 'Gross revenue' : `Completed ${snap.terms.unitPlural}`)
              : tx(`Completed ${snap.terms.unitPlural}`)}
          </T>

          {isOwner ? (
            <View style={styles.metricSwitch} accessibilityRole="radiogroup" accessibilityLabel={tx('Chart metric')}>
              {(['revenue', 'orders'] as const).map(m => {
                const active = effectiveMetric === m;
                return (
                  <Pressable
                    key={m}
                    onPress={() => setMetric(m)}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: active }}
                    style={[styles.metricBtn, active && styles.metricBtnOn]}>
                    <T size={12} weight={active ? 600 : 500} color={active ? md3.onSurface : md3.onSurfaceVariant}>
                      {m === 'revenue' ? tx('Revenue') : tx('Volume')}
                    </T>
                  </Pressable>
                );
              })}
            </View>
          ) : null}
        </Row>

        <Row gap={12} style={styles.heroValueRow}>
          <T size={32} weight={600} color={md3.onSurface} style={styles.tabular}>
            {isOwner && effectiveMetric === 'revenue' ? inr(snap.totals.rev) : String(snap.totals.orders)}
          </T>
          <DeltaPill
            label={`${formatDeltaPct(isOwner && effectiveMetric === 'revenue' ? revDelta : ordersDelta)} ${tx(snap.compareLabel)}`}
            positive={(isOwner && effectiveMetric === 'revenue' ? revDelta : ordersDelta) >= 0}
          />
        </Row>

        <T size={13} color={md3.onSurfaceVariant} style={styles.tabular}>
          {isOwner
            ? `${snap.totals.orders} ${tx(snap.terms.unitPlural)} · ${inr(snap.totals.avgOrderValue)} ${tx('avg ticket')} · ${snap.peakPoint.label} ${tx('peak')}`
            : `${formatDurationSec(snap.totals.responseSec)} ${tx('avg response')} · ${snap.totals.cancellationRate}% ${tx('cancellations')}`}
        </T>
      </View>

      {isOwner ? (
        <Pressable
          onPress={() => router.push('/wallet')}
          accessibilityRole="button"
          style={({ pressed }) => [styles.netStrip, pressed && styles.rowPressed]}>
          <WalletIcon size={16} color={md3.primary} strokeWidth={1.8} />
          <T size={13} weight={500} color={md3.onSurfaceVariant} style={styles.fill}>
            {tx('Estimated net payout')}
          </T>
          <T size={14} weight={600} color={md3.onSurface} style={styles.tabular}>
            {inr(snap.totals.netPayout)}
          </T>
          <ChevronRight size={15} color={md3.outline} strokeWidth={1.8} />
        </Pressable>
      ) : (
        <Pressable
          onPress={() => router.push('/branches')}
          accessibilityRole="button"
          style={({ pressed }) => [styles.roleBanner, pressed && styles.rowPressed]}>
          <Lock size={15} color={md3.onSurfaceVariant} strokeWidth={1.8} />
          <T size={12.5} color={md3.onSurfaceVariant} style={styles.fill}>
            {tx('Revenue & payout figures are visible to the owner only.')}
          </T>
          <T size={12.5} weight={600} color={md3.primary}>
            {tx('Roles')}
          </T>
        </Pressable>
      )}

      <TrendChart
        data={snap.series}
        mode={effectiveMetric}
        selectedId={selectedId}
        onSelect={handleSelectPoint}
        avgValue={effectiveMetric === 'revenue' ? snap.totals.avgRevPerPoint : snap.totals.avgOrdersPerPoint}
        unitPlural={snap.terms.unitPlural}
        compareLabel={snap.compareLabel}
      />
    </View>
  );

  // -------------------------------------------------------------- Unified 2x2 KPI Hairline Matrix

  const kpiMatrix = (
    <View style={styles.matrixCard}>
      {isOwner ? (
        <>
          <View style={styles.matrixRow}>
            <KpiCell
              label={tx(`Repeat ${snap.terms.customerPlural}`)}
              value={`${snap.totals.repeatRate}%`}
              deltaLabel={`${snap.totals.repeatDeltaPts > 0 ? '+' : ''}${snap.totals.repeatDeltaPts} pts`}
              positive={snap.totals.repeatDeltaPts >= 0}
            />
            <KpiCell
              label={tx('Avg rating')}
              value={snap.rating.isLive ? snap.rating.avg.toFixed(1) : '—'}
              star={snap.rating.isLive}
              deltaLabel={
                snap.rating.isLive
                  ? `${snap.rating.count} ${tx(snap.rating.count === 1 ? 'review' : 'reviews')}`
                  : tx('No reviews')
              }
              neutral={!snap.rating.isLive}
              positive={snap.rating.avg >= 4}
              onPress={() => router.push('/reviews')}
              borderLeft
            />
          </View>
          <View style={styles.matrixRow}>
            <KpiCell
              label={tx('Response time')}
              value={formatDurationSec(snap.totals.responseSec)}
              deltaLabel={`${snap.totals.responseDeltaSec}s`}
              positive={respImproved}
              meta={tx(`SLA <${formatDurationSec(snap.terms.slaTargetSec)}`)}
              borderTop
            />
            <KpiCell
              label={tx('Cancellations')}
              value={`${snap.totals.cancellationRate}%`}
              deltaLabel={`${snap.totals.cancelDeltaPts > 0 ? '+' : ''}${snap.totals.cancelDeltaPts} pts`}
              positive={cancelImproved}
              meta={`${snap.totals.cancelledCount} ${tx('total')}`}
              onPress={() => router.push('/bookings')}
              borderLeft
              borderTop
            />
          </View>
        </>
      ) : (
        <>
          <View style={styles.matrixRow}>
            <KpiCell
              label={tx('Avg rating')}
              value={snap.rating.isLive ? snap.rating.avg.toFixed(1) : '—'}
              star={snap.rating.isLive}
              deltaLabel={snap.rating.isLive ? `${snap.rating.count} ${tx('reviews')}` : tx('No reviews')}
              neutral={!snap.rating.isLive}
              positive={snap.rating.avg >= 4}
              onPress={() => router.push('/reviews')}
            />
            <KpiCell
              label={tx('Response time')}
              value={formatDurationSec(snap.totals.responseSec)}
              deltaLabel={`${snap.totals.responseDeltaSec}s`}
              positive={respImproved}
              borderLeft
            />
          </View>
          <View style={styles.matrixRow}>
            <KpiCell
              label={tx('On-time rate')}
              value={`${snap.quality.onTimePct}%`}
              deltaLabel={tx('Target 92%+')}
              positive={snap.quality.onTimePct >= 92}
              borderTop
            />
            <KpiCell
              label={tx('Cancellations')}
              value={`${snap.totals.cancellationRate}%`}
              deltaLabel={`${snap.totals.cancelDeltaPts > 0 ? '+' : ''}${snap.totals.cancelDeltaPts} pts`}
              positive={cancelImproved}
              onPress={() => router.push('/bookings')}
              borderLeft
              borderTop
            />
          </View>
        </>
      )}
    </View>
  );

  // -------------------------------------------------------------- Next Steps & Pulse Cards

  const actionsCard = (
    <View style={styles.card}>
      <Row gap={8}>
        <T size={15.5} weight={600} color={md3.onSurface} style={styles.fill} accessibilityRole="header">
          {tx('Recommended next steps')}
        </T>
        <T size={12} weight={500} color={md3.onSurfaceVariant} style={styles.tabular}>
          {`${snap.actions.length} ${tx(snap.actions.length === 1 ? 'item' : 'items')}`}
        </T>
      </Row>
      <View style={styles.listBleed}>
        {snap.actions.map((item, idx) => (
          <ActionRow key={item.id} item={item} first={idx === 0} onPress={handleNavigate} />
        ))}
      </View>
    </View>
  );

  const quickPulseCard = isOwner ? (
    <Pressable
      onPress={() => setTab('breakdown')}
      accessibilityRole="button"
      style={({ pressed }) => [styles.card, pressed && styles.pressedCard]}>
      <Row gap={8}>
        <T size={15} weight={600} color={md3.onSurface} style={styles.fill}>
          {tx('Payment mix')}
        </T>
        <Row gap={4}>
          <T size={12.5} weight={600} color={md3.primary}>
            {tx('See breakdown')}
          </T>
          <ArrowRight size={14} color={md3.primary} strokeWidth={2} />
        </Row>
      </Row>
      <StackedShareBar
        segments={[
          { id: 'online', pct: snap.paymentSplit.onlinePct, color: md3.primary },
          { id: 'cod', pct: snap.paymentSplit.codPct, color: hh24Brand.amber },
        ]}
      />
      <Row gap={16} style={styles.wrapRow}>
        <Row gap={8} style={styles.fill}>
          <View style={[styles.dot, { backgroundColor: md3.primary }]} />
          <T size={12.5} color={md3.onSurfaceVariant} style={styles.tabular}>
            {`${tx('Online')} ${snap.paymentSplit.onlinePct}% (${formatCompactInr(snap.paymentSplit.onlineAmount)})`}
          </T>
        </Row>
        <Row gap={8}>
          <View style={[styles.dot, { backgroundColor: hh24Brand.amber }]} />
          <T size={12.5} color={md3.onSurfaceVariant} style={styles.tabular}>
            {`${tx('COD')} ${snap.paymentSplit.codPct}% (${formatCompactInr(snap.paymentSplit.codAmount)})`}
          </T>
        </Row>
      </Row>
    </Pressable>
  ) : (
    <Pressable
      onPress={() => router.push('/bookings')}
      accessibilityRole="button"
      style={({ pressed }) => [styles.card, pressed && styles.pressedCard]}>
      <Row gap={8}>
        <T size={15} weight={600} color={md3.onSurface} style={styles.fill}>
          {tx('Live bookings queue')}
        </T>
        <ChevronRight size={16} color={md3.primary} strokeWidth={2} />
      </Row>
      <View style={styles.inlineStats}>
        {[
          { label: tx('New'), val: snap.liveBookings.newCount, tone: md3.primary },
          { label: tx('Active'), val: snap.liveBookings.activeCount, tone: colors.amber },
          { label: tx('Done'), val: snap.liveBookings.doneCount, tone: colors.good },
        ].map((stat, idx) => (
          <View key={stat.label} style={[styles.inlineStatCell, idx > 0 && styles.kpiBorderLeft]}>
            <T size={20} weight={600} color={stat.tone} style={styles.tabular}>
              {String(stat.val)}
            </T>
            <T size={12} color={md3.onSurfaceVariant}>
              {stat.label}
            </T>
          </View>
        ))}
      </View>
    </Pressable>
  );

  // -------------------------------------------------------------- Breakdown Tab Sections

  const serviceMixCard = (
    <View style={styles.card}>
      <Row gap={8}>
        <View style={styles.fill}>
          <T size={15.5} weight={600} color={md3.onSurface} accessibilityRole="header">
            {tx(snap.terms.mixTitle)}
          </T>
          <T size={12.5} color={md3.onSurfaceVariant}>
            {`${snap.categoryLabel} · ${tx(snap.periodLabel)}`}
          </T>
        </View>
        <T size={12} color={md3.onSurfaceVariant} style={styles.tabular}>
          {`${snap.totals.avgOrdersPerPoint} / ${tx(snap.avgUnitLabel)}`}
        </T>
      </Row>

      <StackedShareBar
        height={10}
        segments={snap.serviceMix.map(m => ({ id: m.id, pct: m.sharePct, color: mixColorFor(m.tone) }))}
      />

      <View style={styles.listBleed}>
        {snap.serviceMix.map((item, idx) => (
          <View key={item.id} style={[styles.mixRow, idx > 0 && styles.rowDivider]}>
            <View style={[styles.dotLg, { backgroundColor: mixColorFor(item.tone) }]} />
            <View style={styles.fill}>
              <T size={14} weight={500} color={md3.onSurface}>
                {tx(item.label)}
              </T>
              <T size={12} color={md3.onSurfaceVariant} style={styles.tabular}>
                {`${item.orders} ${tx(snap.terms.unitPlural)} · ${item.sharePct}%`}
              </T>
            </View>
            <View style={styles.mixRight}>
              <T size={14} weight={600} color={md3.onSurface} style={styles.tabular}>
                {isOwner ? inr(item.rev) : `${item.sharePct}%`}
              </T>
              <DeltaPill label={formatDeltaPct(item.deltaPct)} positive={item.deltaPct >= 0} />
            </View>
          </View>
        ))}
      </View>
    </View>
  );

  const peakHoursCard = (
    <View style={styles.card}>
      <View>
        <T size={15.5} weight={600} color={md3.onSurface} accessibilityRole="header">
          {tx('Peak demand windows')}
        </T>
        <T size={12.5} color={md3.onSurfaceVariant}>
          {tx('Tap a slot to see staffing load and average volume')}
        </T>
      </View>
      <PeakHoursMatrix
        slots={snap.peakHours}
        unitPlural={snap.terms.unitPlural}
        avgUnitLabel={snap.avgUnitLabel}
      />
    </View>
  );

  const paymentCard = isOwner ? (
    <View style={styles.card}>
      <Row gap={8}>
        <T size={15.5} weight={600} color={md3.onSurface} style={styles.fill} accessibilityRole="header">
          {tx('Payments & payouts')}
        </T>
        <Pressable onPress={() => router.push('/wallet')} accessibilityRole="button" hitSlop={8}>
          <T size={13} weight={600} color={md3.primary}>
            {tx('Open wallet')}
          </T>
        </Pressable>
      </Row>
      <StackedShareBar
        height={10}
        segments={[
          { id: 'online', pct: snap.paymentSplit.onlinePct, color: md3.primary },
          { id: 'cod', pct: snap.paymentSplit.codPct, color: hh24Brand.amber },
        ]}
      />
      <View style={styles.inlineStats}>
        <View style={styles.splitCol}>
          <Row gap={6}>
            <View style={[styles.dot, { backgroundColor: md3.primary }]} />
            <T size={12.5} color={md3.onSurfaceVariant}>
              {tx('Online payments')}
            </T>
          </Row>
          <T size={20} weight={600} color={md3.onSurface} style={styles.tabular}>
            {inr(snap.paymentSplit.onlineAmount)}
          </T>
          <T size={12} color={md3.onSurfaceVariant} style={styles.tabular}>
            {`${snap.paymentSplit.onlinePct}% · ${snap.paymentSplit.onlineOrders} ${tx(snap.terms.unitPlural)}`}
          </T>
        </View>
        <View style={[styles.splitCol, styles.kpiBorderLeft]}>
          <Row gap={6}>
            <View style={[styles.dot, { backgroundColor: hh24Brand.amber }]} />
            <T size={12.5} color={md3.onSurfaceVariant}>
              {tx('Cash on delivery')}
            </T>
          </Row>
          <T size={20} weight={600} color={md3.onSurface} style={styles.tabular}>
            {inr(snap.paymentSplit.codAmount)}
          </T>
          <T size={12} color={md3.onSurfaceVariant} style={styles.tabular}>
            {`${snap.paymentSplit.codPct}% · ${snap.paymentSplit.codOrders} ${tx(snap.terms.unitPlural)}`}
          </T>
        </View>
      </View>
      <View style={styles.netSummaryBar}>
        <Row gap={8}>
          <T size={12.5} color={md3.onSurfaceVariant} style={styles.fill}>
            {tx('Estimated platform fee, GST & TDS/TCS')}
          </T>
          <T size={13} weight={500} color={md3.onSurface} style={styles.tabular}>
            {inr(-snap.totals.deductions)}
          </T>
        </Row>
        <View style={styles.rowDivider} />
        <Row gap={8}>
          <T size={13.5} weight={600} color={md3.onSurface} style={styles.fill}>
            {tx('Estimated net payout')}
          </T>
          <T size={16} weight={600} color={colors.good} style={styles.tabular}>
            {inr(snap.totals.netPayout)}
          </T>
        </Row>
        {snap.paymentSplit.codFeeBalance > 0 ? (
          <T size={12} color={colors.amber}>
            {tx('Pending COD platform fee balance: {{amt}}', { amt: inr(snap.paymentSplit.codFeeBalance) })}
          </T>
        ) : null}
      </View>
    </View>
  ) : (
    <View style={styles.card}>
      <Row gap={8}>
        <T size={15.5} weight={600} color={md3.onSurface} style={styles.fill} accessibilityRole="header">
          {tx('Live bookings pipeline')}
        </T>
        <Pressable onPress={() => router.push('/bookings')} accessibilityRole="button" hitSlop={8}>
          <T size={13} weight={600} color={md3.primary}>
            {tx('Open bookings')}
          </T>
        </Pressable>
      </Row>
      <View style={styles.inlineStats}>
        {[
          { label: tx('New'), val: snap.liveBookings.newCount, tone: md3.primary },
          { label: tx('Active'), val: snap.liveBookings.activeCount, tone: colors.amber },
          { label: tx('Done'), val: snap.liveBookings.doneCount, tone: colors.good },
          { label: tx('Disputed'), val: snap.liveBookings.disputedCount, tone: colors.bad },
        ].map((item, idx) => (
          <View key={item.label} style={[styles.inlineStatCell, idx > 0 && styles.kpiBorderLeft]}>
            <T size={20} weight={600} color={item.tone} style={styles.tabular}>
              {String(item.val)}
            </T>
            <T size={12} color={md3.onSurfaceVariant}>
              {item.label}
            </T>
          </View>
        ))}
      </View>
    </View>
  );

  const funnelCard = (
    <View style={styles.card}>
      <Row gap={12}>
        <View style={styles.softIconBox}>
          <Megaphone size={16} color={md3.onSurfaceVariant} strokeWidth={1.8} />
        </View>
        <View style={styles.fill}>
          <T size={15.5} weight={600} color={md3.onSurface} accessibilityRole="header">
            {tx('Promotions funnel')}
          </T>
          <T size={12} color={md3.onSurfaceVariant}>
            {tx('Live from your active banner campaigns')}
          </T>
        </View>
        <Pressable onPress={() => router.push('/promotions')} accessibilityRole="button" hitSlop={8}>
          <T size={13} weight={600} color={md3.primary}>
            {tx('Promotions')}
          </T>
        </Pressable>
      </Row>

      {snap.adsFunnel.totalAds > 0 ? (
        <View style={styles.funnelWrap}>
          {[
            {
              label: tx('Banner views'),
              val: snap.adsFunnel.views.toLocaleString(),
              pct: 100,
              color: md3.primary,
              meta: `${snap.adsFunnel.activeAds} ${tx('live')} / ${snap.adsFunnel.totalAds}`,
            },
            {
              label: tx('Profile taps'),
              val: snap.adsFunnel.taps.toLocaleString(),
              pct: snap.adsFunnel.views > 0 ? Math.max(12, Math.round((snap.adsFunnel.taps / snap.adsFunnel.views) * 100)) : 0,
              color: hh24Brand.aqua,
              meta: `${snap.adsFunnel.ctrPct}% CTR`,
            },
            {
              label: tx('Bookings generated'),
              val: String(snap.adsFunnel.bookings),
              pct: snap.adsFunnel.views > 0 ? Math.max(8, Math.round((snap.adsFunnel.bookings / snap.adsFunnel.views) * 100) * 6) : 0,
              color: colors.good,
              meta: `${snap.adsFunnel.cvrPct}% ${tx('from taps')}`,
            },
          ].map(step => (
            <View key={step.label} style={styles.funnelStep}>
              <Row gap={8}>
                <T size={13.5} weight={500} color={md3.onSurface} style={styles.fill}>
                  {step.label}
                </T>
                <T size={12} color={md3.onSurfaceVariant} style={styles.tabular}>
                  {step.meta}
                </T>
                <T size={14} weight={600} color={md3.onSurface} style={styles.tabular}>
                  {step.val}
                </T>
              </Row>
              <View style={styles.qTrack}>
                <View style={[styles.qFill, { width: `${Math.min(100, step.pct)}%`, backgroundColor: step.color }]} />
              </View>
            </View>
          ))}
          {isOwner && snap.adsFunnel.spend > 0 ? (
            <T size={12} color={md3.onSurfaceVariant} style={styles.tabular}>
              {`${tx('Ad spend')}: ${inr(snap.adsFunnel.spend)} · ${tx('Est. booking value')}: ${inr(snap.adsFunnel.estimatedRev)}`}
            </T>
          ) : null}
        </View>
      ) : (
        <View style={styles.emptyInline}>
          <T size={13} color={md3.onSurfaceVariant} style={styles.fill}>
            {tx('No banners running yet. Promote checkups or delivery to fill quiet afternoon slots.')}
          </T>
          <Pressable
            onPress={() => router.push('/promotions')}
            accessibilityRole="button"
            style={({ pressed }) => [styles.quietBtn, pressed && styles.pressed]}>
            <T size={12.5} weight={600} color={md3.primary}>
              {tx('Create ad')}
            </T>
          </Pressable>
        </View>
      )}
    </View>
  );

  const teamCard = (
    <View style={styles.card}>
      <Row gap={12}>
        <View style={styles.softIconBox}>
          <Users size={16} color={md3.onSurfaceVariant} strokeWidth={1.8} />
        </View>
        <View style={styles.fill}>
          <T size={15.5} weight={600} color={md3.onSurface} accessibilityRole="header">
            {tx('Team performance')}
          </T>
          <T size={12} color={md3.onSurfaceVariant}>
            {tx('Live from your staff roster')}
          </T>
        </View>
        <Pressable onPress={() => router.push('/staff')} accessibilityRole="button" hitSlop={8}>
          <T size={13} weight={600} color={md3.primary}>
            {tx('Manage')}
          </T>
        </Pressable>
      </Row>

      {snap.team.total > 0 ? (
        <View style={styles.teamBody}>
          <View style={styles.inlineStats}>
            <View style={styles.inlineStatCell}>
              <T size={20} weight={600} color={md3.onSurface} style={styles.tabular}>
                {`${snap.team.available}/${snap.team.total}`}
              </T>
              <T size={12} color={md3.onSurfaceVariant}>
                {tx('Available')}
              </T>
            </View>
            <View style={[styles.inlineStatCell, styles.kpiBorderLeft]}>
              <T size={20} weight={600} color={colors.good} style={styles.tabular}>
                {snap.team.avgOnTimePct ? `${snap.team.avgOnTimePct}%` : '—'}
              </T>
              <T size={12} color={md3.onSurfaceVariant}>
                {tx('Avg on-time')}
              </T>
            </View>
            <View style={[styles.inlineStatCell, styles.kpiBorderLeft]}>
              <T size={20} weight={600} color={md3.primary} style={styles.tabular}>
                {String(snap.team.tasksDone)}
              </T>
              <T size={12} color={md3.onSurfaceVariant}>
                {tx('Tasks done')}
              </T>
            </View>
          </View>
          {snap.team.topPerformer ? (
            <View style={styles.topPerformerBar}>
              <Award size={16} color={colors.good} strokeWidth={1.8} />
              <View style={styles.fill}>
                <T size={13} weight={600} color={md3.onSurface}>
                  {`${tx('Top performer')}: ${snap.team.topPerformer.name}`}
                </T>
                <T size={12} color={md3.onSurfaceVariant} style={styles.tabular}>
                  {`${tx(snap.team.topPerformer.role)} · ${snap.team.topPerformer.onTimePct}% ${tx('on-time')} · ${snap.team.topPerformer.rating} / 5`}
                </T>
              </View>
            </View>
          ) : null}
        </View>
      ) : (
        <View style={styles.emptyInline}>
          <T size={13} color={md3.onSurfaceVariant} style={styles.fill}>
            {tx('Add riders, phlebotomists, or desk staff to track on-time completion here.')}
          </T>
          <Pressable
            onPress={() => router.push('/staff')}
            accessibilityRole="button"
            style={({ pressed }) => [styles.quietBtn, pressed && styles.pressed]}>
            <T size={12.5} weight={600} color={md3.primary}>
              {tx('Add staff')}
            </T>
          </Pressable>
        </View>
      )}
    </View>
  );

  // -------------------------------------------------------------- Quality Tab Sections

  const qualityHeroCard = (
    <View style={styles.heroCard}>
      <Row gap={16} style={styles.qualityHeroRow}>
        <QualityArc score={snap.quality.score} tier={snap.quality.tier} size={120} />
        <View style={styles.fill}>
          <View
            style={[
              styles.tierPill,
              {
                backgroundColor:
                  snap.quality.tierTone === 'ok'
                    ? colors.greenTint
                    : snap.quality.tierTone === 'warn'
                    ? colors.amberTint
                    : md3.primaryContainer,
              },
            ]}>
            <T
              size={12}
              weight={600}
              color={
                snap.quality.tierTone === 'ok'
                  ? colors.good
                  : snap.quality.tierTone === 'warn'
                  ? colors.amber
                  : md3.onPrimaryContainer
              }>
              {tx(`${snap.quality.tier} in {{city}}`, { city: snap.city })}
            </T>
          </View>
          <T size={17} weight={600} color={md3.onSurface} style={styles.qualityTitle}>
            {snap.compliance.hidden
              ? tx('Listing paused until docs are updated')
              : snap.quality.score >= 90
              ? tx('Ranked high in local search')
              : tx('Consistent service keeps you visible')}
          </T>
          <T size={12.5} color={md3.onSurfaceVariant}>
            {tx('Score combines acceptance, on-time completion, cancellations, response speed, and active licences.')}
          </T>
          <Row gap={8} style={styles.visChipWrap}>
            <View
              style={[
                styles.dot,
                { backgroundColor: snap.compliance.hidden ? colors.bad : colors.good },
              ]}
            />
            <T size={12.5} weight={500} color={snap.compliance.hidden ? colors.bad : colors.good}>
              {snap.compliance.hidden ? tx('Visibility at risk') : tx('Listing live & discoverable')}
            </T>
          </Row>
        </View>
      </Row>
    </View>
  );

  const benchmarksCard = (
    <View style={styles.card}>
      <T size={15.5} weight={600} color={md3.onSurface} accessibilityRole="header">
        {tx('Service benchmarks')}
      </T>
      <View style={styles.listBleedBench}>
        {snap.quality.metrics.map((m, idx) => (
          <QualityRow key={m.id} metric={m} first={idx === 0} />
        ))}
      </View>
    </View>
  );

  const ratingsCard = (
    <View style={styles.card}>
      <Row gap={8}>
        <T size={15.5} weight={600} color={md3.onSurface} style={styles.fill} accessibilityRole="header">
          {tx('Patient ratings')}
        </T>
        <Pressable onPress={() => router.push('/reviews')} accessibilityRole="button" hitSlop={8}>
          <T size={13} weight={600} color={md3.primary}>
            {tx('All reviews')}
          </T>
        </Pressable>
      </Row>

      {snap.rating.isLive ? (
        <View style={styles.ratingBody}>
          <Row gap={20} style={styles.ratingTopRow}>
            <View style={styles.ratingScoreCol}>
              <T size={32} weight={600} color={md3.onSurface} style={styles.tabular}>
                {snap.rating.avg.toFixed(1)}
              </T>
              <Row gap={2}>
                {[1, 2, 3, 4, 5].map(n => (
                  <Star
                    key={n}
                    size={12}
                    color={hh24Brand.amber}
                    fill={n <= Math.round(snap.rating.avg) ? hh24Brand.amber : 'transparent'}
                    strokeWidth={1.6}
                  />
                ))}
              </Row>
              <T size={12} color={md3.onSurfaceVariant}>
                {`${snap.rating.count} ${tx(snap.rating.count === 1 ? 'review' : 'reviews')}`}
              </T>
            </View>
            <View style={styles.fill}>
              <RatingDistribution rows={snap.rating.distribution} />
            </View>
          </Row>

          {snap.rating.unansweredCount > 0 ? (
            <Pressable
              onPress={() => router.push({ pathname: '/reviews', params: { filter: 'unanswered' } })}
              accessibilityRole="button"
              style={({ pressed }) => [styles.nudgeBar, pressed && styles.rowPressed]}>
              <Info size={16} color={md3.primary} strokeWidth={1.8} />
              <T size={12.5} weight={500} color={md3.onSurface} style={styles.fill}>
                {snap.rating.unansweredCount === 1
                  ? tx('1 patient review waiting for your public reply')
                  : tx('{{n}} patient reviews waiting for your public reply', { n: snap.rating.unansweredCount })}
              </T>
              <T size={12.5} weight={600} color={md3.primary}>
                {tx('Reply')}
              </T>
            </Pressable>
          ) : null}
        </View>
      ) : (
        <View style={styles.emptyInline}>
          <T size={13} color={md3.onSurfaceVariant} style={styles.fill}>
            {tx('Patient ratings appear here once bookings are completed.')}
          </T>
          <Pressable
            onPress={() => router.push('/reviews')}
            accessibilityRole="button"
            style={({ pressed }) => [styles.quietBtn, pressed && styles.pressed]}>
            <T size={12.5} weight={600} color={md3.primary}>
              {tx('Open reviews')}
            </T>
          </Pressable>
        </View>
      )}
    </View>
  );

  const complianceCard = (
    <View style={styles.card}>
      <Row gap={12}>
        <View
          style={[
            styles.actionIconBox,
            {
              backgroundColor:
                snap.compliance.hidden || snap.compliance.expired > 0
                  ? colors.redTint
                  : snap.compliance.soon > 0
                  ? colors.amberTint
                  : colors.greenTint,
            },
          ]}>
          <ShieldCheck
            size={17}
            color={
              snap.compliance.hidden || snap.compliance.expired > 0
                ? colors.bad
                : snap.compliance.soon > 0
                ? colors.amber
                : colors.good
            }
            strokeWidth={1.8}
          />
        </View>
        <View style={styles.fill}>
          <T size={15} weight={600} color={md3.onSurface}>
            {tx('Compliance & ranking impact')}
          </T>
          <T size={12.5} color={md3.onSurfaceVariant}>
            {snap.compliance.total > 0
              ? `${snap.compliance.valid}/${snap.compliance.total} ${tx('licences valid')} · ${snap.compliance.openDisputes} ${tx('open disputes')}`
              : tx('Select a service to track required licences')}
          </T>
        </View>
        <Pressable
          onPress={() => router.push('/compliance')}
          accessibilityRole="button"
          style={({ pressed }) => [styles.quietBtn, pressed && styles.pressed]}>
          <T size={12.5} weight={600} color={md3.primary}>
            {tx('View docs')}
          </T>
        </Pressable>
      </Row>
      {snap.compliance.expired > 0 || snap.compliance.soon > 0 ? (
        <Row gap={8} style={styles.wrapRow}>
          {snap.compliance.expired > 0 ? (
            <DeltaPill label={`${snap.compliance.expired} ${tx('expired')}`} positive={false} />
          ) : null}
          {snap.compliance.soon > 0 ? (
            <View style={styles.soonChip}>
              <T size={11.5} weight={600} color={colors.amber}>
                {`${snap.compliance.soon} ${tx('expiring soon')}`}
              </T>
            </View>
          ) : null}
        </Row>
      ) : null}
    </View>
  );

  // -------------------------------------------------------------- Page Shell

  const page = (
    <View style={styles.page}>
      <PageBar />

      {/* Crisp HH24 Header matching Today navbar identity + underline section tabs */}
      <View style={[styles.topBar, { paddingTop: Math.max(insets.top, 8) + 4 }]}>
        <NavbarBgPattern />
        <View style={[wrapStyle, styles.topBarLayer]}>
          <Row gap={12} style={styles.topRow}>
            {canGoBack ? (
              <Pressable
                onPress={handleBack}
                accessibilityRole="button"
                accessibilityLabel={tx('Back')}
                style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]}>
                <ArrowLeft size={20} color={md3.onSurface} strokeWidth={2} />
              </Pressable>
            ) : null}
            <View style={styles.fill}>
              <T size={20} weight={600} color={md3.onSurface} accessibilityRole="header" numberOfLines={1}>
                {tx('Practice insights')}
              </T>
              <T size={12.5} color={md3.onSurfaceVariant} numberOfLines={1}>
                {`${snap.branchName} · ${tx(snap.categoryLabel)}`}
              </T>
            </View>
            <Pressable
              onPress={() => setExportOpen(true)}
              accessibilityRole="button"
              accessibilityLabel={tx('Export report')}
              style={({ pressed }) => [styles.exportBtn, pressed && styles.pressed]}>
              <FileSpreadsheet size={15} color={md3.onSurface} strokeWidth={1.8} />
              <T size={13} weight={600} color={md3.onSurface}>
                {tx('Export')}
              </T>
            </Pressable>
          </Row>

          <View style={styles.underlineBar} accessibilityRole="tablist">
            {tabItems.map(item => {
              const active = tab === item.id;
              return (
                <Pressable
                  key={item.id}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                  onPress={() => setTab(item.id)}
                  style={styles.underlineTab}>
                  <T size={14} weight={active ? 600 : 400} color={active ? md3.primary : md3.onSurfaceVariant}>
                    {item.label}
                  </T>
                  {active ? <View style={styles.underlineIndicator} /> : null}
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>

      {/* Scrollable Insights Workspace */}
      <ScrollView
        style={styles.fill}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, 24) + 16 },
        ]}
        showsVerticalScrollIndicator={false}>
        <View style={[wrapStyle, styles.stack]}>
          {/* Global Period Switcher + Honest Source Line */}
          <Row gap={12} style={styles.controlsBar}>
            <View style={styles.periodGroup} accessibilityRole="radiogroup" accessibilityLabel={tx('Time period')}>
              {PERIOD_OPTIONS.map(opt => {
                const active = period === opt.id;
                return (
                  <Pressable
                    key={opt.id}
                    onPress={() => setPeriod(opt.id)}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: active }}
                    accessibilityLabel={tx(opt.label)}
                    style={({ pressed }) => [
                      styles.periodPill,
                      active && styles.periodPillOn,
                      pressed && styles.pressed,
                    ]}>
                    <T
                      size={13}
                      weight={active ? 600 : 400}
                      color={active ? md3.onSurface : md3.onSurfaceVariant}
                      numberOfLines={1}>
                      {tx(opt.label)}
                    </T>
                  </Pressable>
                );
              })}
            </View>
            <Row gap={8} style={styles.sourceNote}>
              <View style={styles.sourceDot} />
              <T size={12} color={md3.onSurfaceVariant} numberOfLines={1}>
                {winClass !== 'compact'
                  ? tx('Sample trend · Live reviews, ads & team')
                  : tx('Sample trend · Live store data')}
              </T>
            </Row>
          </Row>

          {/* TAB 1: OVERVIEW */}
          {tab === 'overview' ? (
            isExpanded ? (
              <View style={styles.overviewDesk}>
                <View style={styles.overviewMain}>
                  {heroCard}
                  {quickPulseCard}
                </View>
                <View style={styles.overviewSide}>
                  {kpiMatrix}
                  {actionsCard}
                </View>
              </View>
            ) : (
              <View style={styles.stack}>
                {heroCard}
                {kpiMatrix}
                {actionsCard}
                {quickPulseCard}
              </View>
            )
          ) : null}

          {/* TAB 2: BREAKDOWN */}
          {tab === 'breakdown' ? (
            isExpanded ? (
              <View style={styles.stack}>
                <View style={styles.twoCol}>
                  <View style={styles.colFill}>{serviceMixCard}</View>
                  <View style={styles.colFill}>{peakHoursCard}</View>
                </View>
                <View style={styles.twoCol}>
                  <View style={styles.colFill}>{paymentCard}</View>
                  <View style={styles.colFill}>{funnelCard}</View>
                </View>
                {teamCard}
              </View>
            ) : (
              <View style={styles.stack}>
                {serviceMixCard}
                {peakHoursCard}
                {paymentCard}
                {funnelCard}
                {teamCard}
              </View>
            )
          ) : null}

          {/* TAB 3: QUALITY */}
          {tab === 'quality' ? (
            isExpanded ? (
              <View style={styles.twoCol}>
                <View style={styles.colStack}>
                  {qualityHeroCard}
                  {complianceCard}
                  {ratingsCard}
                </View>
                <View style={styles.colFill}>{benchmarksCard}</View>
              </View>
            ) : (
              <View style={styles.stack}>
                {qualityHeroCard}
                {benchmarksCard}
                {ratingsCard}
                {complianceCard}
              </View>
            )
          ) : null}
        </View>
      </ScrollView>

      <ExportSheet
        visible={exportOpen}
        onClose={() => setExportOpen(false)}
        onConfirm={handleExportConfirm}
        branchName={snap.branchName}
        period={period}
        periodLabel={snap.periodLabel}
        isOwner={isOwner}
        isExpanded={winClass !== 'compact'}
      />
    </View>
  );

  if (!showNav) {
    return page;
  }
  return (
    <View style={styles.deskShell}>
      {winClass === 'expanded' ? <PartnerSidebar /> : <PartnerNavRail />}
      <View style={styles.fill}>{page}</View>
    </View>
  );
}

const styles = themed(() => ({
  fill: { flex: 1, minWidth: 0 },
  fullW: { width: '100%' },
  tabular: { fontVariant: ['tabular-nums'] },
  pressed: { opacity: 0.8 },
  pressedCard: { opacity: 0.92, transform: [{ scale: 0.99 }] },
  rowPressed: { backgroundColor: md3.surfaceContainerLow },
  wrapRow: { flexWrap: 'wrap', alignItems: 'center' },
  deskShell: { flex: 1, flexDirection: 'row', backgroundColor: md3.surface },
  deskWrap: { width: '100%', maxWidth: md3Breakpoints.maxContentWidth, alignSelf: 'center' },
  page: { flex: 1, backgroundColor: md3.surface },

  // Header & underline tabs (4px rhythm, HH24 swoosh backdrop)
  topBar: {
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: md3.surfaceContainerLowest,
    borderBottomWidth: 1,
    borderBottomColor: md3.outlineVariant,
    paddingHorizontal: md3Space.md,
  },
  topBarLayer: { zIndex: 1 },
  topRow: { alignItems: 'center', minHeight: 52 },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: md3.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  exportBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: md3Space.xs,
    backgroundColor: md3.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: md3.outlineVariant,
    paddingHorizontal: md3Space.md,
    minHeight: 36,
    borderRadius: md3Shape.full,
    borderCurve: 'continuous',
  },
  underlineBar: {
    flexDirection: 'row',
    gap: md3Space.xl,
    marginTop: md3Space.xxs,
  },
  underlineTab: {
    paddingVertical: md3Space.sm,
    position: 'relative',
  },
  underlineIndicator: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 2,
    borderTopLeftRadius: 2,
    borderTopRightRadius: 2,
    backgroundColor: md3.primary,
  },

  // Main layout (strict 4px scale)
  scrollContent: {
    paddingHorizontal: md3Space.md,
    paddingTop: md3Space.md,
  },
  stack: { gap: md3Space.md },
  twoCol: { flexDirection: 'row', gap: md3Space.md, alignItems: 'flex-start' },
  colFill: { flex: 1, minWidth: 0 },
  colStack: { flex: 1, minWidth: 0, gap: md3Space.md },
  overviewDesk: { flexDirection: 'row', gap: md3Space.md, alignItems: 'flex-start' },
  overviewMain: { flex: 1.5, minWidth: 0, gap: md3Space.md },
  overviewSide: { flex: 1, minWidth: 0, gap: md3Space.md },

  // Global Period Switcher
  controlsBar: {
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
  },
  periodGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: md3.surfaceContainerLow,
    borderRadius: md3Shape.full,
    borderCurve: 'continuous',
    padding: 4,
    gap: 4,
    borderWidth: 1,
    borderColor: md3.outlineVariant,
  },
  periodPill: {
    minHeight: 32,
    paddingHorizontal: md3Space.sm,
    borderRadius: md3Shape.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  periodPillOn: {
    backgroundColor: md3.surfaceContainerLowest,
    ...md3Elevation.level1,
  },
  sourceNote: {
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  sourceDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: hh24Brand.amber,
  },

  // Surface Cards (calm hairlines, hero carries subtle elevation)
  heroCard: {
    backgroundColor: md3.surfaceContainerLowest,
    borderRadius: md3Shape.largeIncreased,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: md3.outlineVariant,
    padding: md3Space.lg,
    gap: md3Space.md,
    ...md3Elevation.level1,
  },
  card: {
    backgroundColor: md3.surfaceContainerLowest,
    borderRadius: md3Shape.large,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: md3.outlineVariant,
    padding: md3Space.md,
    gap: md3Space.sm,
  },
  rowDivider: { borderTopWidth: 1, borderTopColor: md3.outlineVariant },

  // Hero Performance Header
  heroHead: { gap: 4 },
  heroTopRow: { alignItems: 'center' },
  heroValueRow: { alignItems: 'center', flexWrap: 'wrap' },
  metricSwitch: {
    flexDirection: 'row',
    backgroundColor: md3.surfaceContainerLow,
    borderRadius: md3Shape.full,
    padding: 4,
    gap: 4,
    borderWidth: 1,
    borderColor: md3.outlineVariant,
  },
  metricBtn: {
    minHeight: 28,
    paddingHorizontal: md3Space.sm,
    borderRadius: md3Shape.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metricBtnOn: {
    backgroundColor: md3.surfaceContainerLowest,
    ...md3Elevation.level1,
  },
  netStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: md3Space.xs,
    backgroundColor: md3.surfaceContainerLow,
    paddingHorizontal: md3Space.sm,
    minHeight: 44,
    borderRadius: md3Shape.medium,
    borderCurve: 'continuous',
  },
  roleBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: md3Space.xs,
    backgroundColor: md3.surfaceContainerLow,
    paddingHorizontal: md3Space.sm,
    paddingVertical: 12,
    borderRadius: md3Shape.medium,
    borderCurve: 'continuous',
  },

  // Unified 2x2 KPI Hairline Matrix
  matrixCard: {
    backgroundColor: md3.surfaceContainerLowest,
    borderRadius: md3Shape.large,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: md3.outlineVariant,
    overflow: 'hidden',
  },
  matrixRow: { flexDirection: 'row' },
  kpiCell: {
    flex: 1,
    minWidth: 0,
    padding: md3Space.md,
    gap: md3Space.xs,
  },
  kpiBorderLeft: { borderLeftWidth: 1, borderLeftColor: md3.outlineVariant },
  kpiBorderTop: { borderTopWidth: 1, borderTopColor: md3.outlineVariant },
  kpiLabelRow: { alignItems: 'center' },
  kpiValRow: { alignItems: 'center' },
  kpiFootRow: { alignItems: 'center', flexWrap: 'wrap' },

  // List Bleed & Action Rows
  listBleed: { marginHorizontal: -md3Space.md, marginBottom: -md3Space.xs },
  listBleedBench: { marginBottom: -md3Space.xs },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: md3Space.sm,
    paddingHorizontal: md3Space.md,
    paddingVertical: md3Space.sm,
  },
  actionIconBox: {
    width: 32,
    height: 32,
    borderRadius: md3Shape.small,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionTrail: { alignItems: 'center' },
  softIconBox: {
    width: 32,
    height: 32,
    borderRadius: md3Shape.small,
    borderCurve: 'continuous',
    backgroundColor: md3.surfaceContainerLow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quietBtn: {
    backgroundColor: md3.primaryContainer,
    paddingHorizontal: md3Space.sm,
    minHeight: 32,
    borderRadius: md3Shape.full,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Breakdown elements
  dot: { width: 8, height: 8, borderRadius: 4 },
  dotLg: { width: 10, height: 10, borderRadius: 5 },
  mixRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: md3Space.sm,
    paddingHorizontal: md3Space.md,
    paddingVertical: md3Space.sm,
  },
  mixRight: { alignItems: 'flex-end', gap: 4 },
  inlineStats: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: md3.outlineVariant,
    paddingTop: md3Space.sm,
  },
  inlineStatCell: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: md3Space.xs,
  },
  splitCol: {
    flex: 1,
    minWidth: 0,
    gap: 4,
    paddingHorizontal: md3Space.sm,
  },
  netSummaryBar: {
    backgroundColor: md3.surfaceContainerLow,
    borderRadius: md3Shape.medium,
    borderCurve: 'continuous',
    padding: md3Space.sm,
    gap: md3Space.xs,
  },

  // Funnel & Team
  funnelWrap: { gap: md3Space.sm, paddingTop: 4 },
  funnelStep: { gap: 4 },
  teamBody: { gap: md3Space.sm },
  topPerformerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: md3Space.sm,
    backgroundColor: colors.greenTint,
    borderRadius: md3Shape.medium,
    borderCurve: 'continuous',
    paddingHorizontal: md3Space.sm,
    paddingVertical: md3Space.sm,
  },
  emptyInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: md3Space.sm,
    backgroundColor: md3.surfaceContainerLow,
    borderRadius: md3Shape.medium,
    borderCurve: 'continuous',
    padding: md3Space.sm,
  },

  // Quality Tab
  qualityHeroRow: { alignItems: 'center' },
  tierPill: {
    alignSelf: 'flex-start',
    paddingHorizontal: md3Space.sm,
    paddingVertical: 4,
    borderRadius: md3Shape.full,
    marginBottom: md3Space.xs,
  },
  qualityTitle: { marginBottom: 4 },
  visChipWrap: { alignItems: 'center', marginTop: md3Space.xs },
  qRow: { paddingVertical: md3Space.sm, gap: md3Space.xs },
  qHeadRow: { alignItems: 'center' },
  qTrack: {
    height: 6,
    borderRadius: md3Shape.full,
    backgroundColor: md3.surfaceContainerHigh,
    overflow: 'hidden',
    position: 'relative',
  },
  qFill: { height: '100%', borderRadius: md3Shape.full },
  qTargetTick: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 2,
    backgroundColor: md3.onSurface,
    opacity: 0.45,
  },
  ratingBody: { gap: md3Space.md },
  ratingTopRow: { alignItems: 'center' },
  ratingScoreCol: { alignItems: 'center', gap: 4, minWidth: 72 },
  nudgeBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: md3Space.xs,
    backgroundColor: md3.surfaceContainerLow,
    borderRadius: md3Shape.medium,
    borderCurve: 'continuous',
    paddingHorizontal: md3Space.sm,
    paddingVertical: md3Space.sm,
  },
  soonChip: {
    backgroundColor: colors.amberTint,
    paddingHorizontal: md3Space.xs,
    paddingVertical: 2,
    borderRadius: md3Shape.full,
  },
}));
