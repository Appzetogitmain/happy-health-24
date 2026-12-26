import React, { memo, useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { router, useCanGoBack } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTx } from '@shared/i18n';
import { colors, isDark, themed } from '@shared/theme';
import { PageBar } from '@shared/components/PageBar';
import { Row, T } from '@shared/components/ui';
import { notify } from '@shared/components/Toast';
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
  RefreshCw,
  ShieldCheck,
  Star,
  TrendingUp,
  Users,
  WalletIcon,
} from '../../components/icons';
import { PartnerNavRail, PartnerSidebar, useWindowClass } from '../../components/PartnerUI';
import { hh24Brand, md3, md3Breakpoints, md3Shape, md3Space } from '../../theme/md3';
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

// ---------------------------------------------------------------- Small Reusable Tiles

const KpiTile = memo(function KpiTile({
  label,
  value,
  deltaLabel,
  positive,
  neutral,
  sublabel,
  icon: Icon,
  onPress,
}: {
  label: string;
  value: string;
  deltaLabel: string;
  positive?: boolean;
  neutral?: boolean;
  sublabel?: string;
  icon: typeof TrendingUp;
  onPress?: () => void;
}) {
  const inner = (
    <View style={styles.kpiTile}>
      <Row gap={6}>
        <View style={styles.kpiIconBox}>
          <Icon size={15} color={md3.onSecondaryContainer} strokeWidth={2.1} />
        </View>
        <T size={12.5} weight={600} color={md3.onSurfaceVariant} style={styles.fill} numberOfLines={2}>
          {label}
        </T>
        {onPress ? <ChevronRight size={15} color={md3.onSurfaceVariant} /> : null}
      </Row>
      <T size={22} weight={800} color={md3.onSurface} style={styles.tabular} numberOfLines={1}>
        {value}
      </T>
      <Row gap={6} style={styles.kpiFooter}>
        <DeltaPill label={deltaLabel} positive={positive} neutral={neutral} />
        {sublabel ? (
          <T size={11.5} color={md3.onSurfaceVariant} style={styles.fill} numberOfLines={1}>
            {sublabel}
          </T>
        ) : null}
      </Row>
    </View>
  );

  return onPress ? (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value}, ${deltaLabel}`}
      style={({ pressed }) => [styles.kpiTouch, pressed && styles.pressed]}>
      {inner}
    </Pressable>
  ) : (
    <View style={styles.kpiTouch}>{inner}</View>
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
        <Icon size={17} color={tonePalette.fg} strokeWidth={2.1} />
      </View>
      <View style={styles.fill}>
        <T size={13.5} weight={700} color={md3.onSurface} numberOfLines={2}>
          {tx(item.title)}
        </T>
        <T size={12.5} color={md3.onSurfaceVariant} numberOfLines={2}>
          {tx(item.detail)}
        </T>
      </View>
      <View style={styles.actionPill}>
        <T size={12} weight={700} color={md3.primary} numberOfLines={1}>
          {tx(item.ctaLabel)}
        </T>
      </View>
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
      <Row gap={8}>
        <T size={14} weight={600} color={md3.onSurface} style={styles.fill}>
          {tx(metric.label)}
        </T>
        <DeltaPill label={tx(metric.deltaLabel)} positive={metric.good} />
        <T size={15} weight={800} color={md3.onSurface} style={styles.tabular}>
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
        <T size={11.5} weight={600} color={md3.onSurfaceVariant} style={styles.tabular}>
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

  // Shared hero blocks for clean responsive placement
  const heroCard = (
    <View style={styles.card}>
      <Row gap={8} style={styles.heroHeaderRow}>
        <View style={styles.fill}>
          <T size={12.5} weight={600} color={md3.onSurfaceVariant}>
            {isOwner
              ? tx(effectiveMetric === 'revenue' ? 'Gross revenue' : `Completed ${snap.terms.unitPlural}`)
              : tx(`Completed ${snap.terms.unitPlural}`)}
          </T>
          <Row gap={8} style={styles.heroValueRow}>
            <T size={32} weight={800} color={md3.onSurface} style={styles.tabular}>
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
      </Row>

      {/* Owner Net Payout Estimate vs Manager Access Note */}
      {isOwner ? (
        <Row gap={8} style={styles.heroSubStrip}>
          <Pressable
            onPress={() => router.push('/wallet')}
            accessibilityRole="button"
            style={({ pressed }) => [styles.netChip, pressed && styles.pressed]}>
            <WalletIcon size={15} color={md3.onPrimaryContainer} strokeWidth={2.1} />
            <T size={12.5} weight={600} color={md3.onPrimaryContainer} style={styles.tabular}>
              {`${tx('Est. net payout')}: ${inr(snap.totals.netPayout)}`}
            </T>
            <ChevronRight size={14} color={md3.onPrimaryContainer} />
          </Pressable>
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
                  <T size={12} weight={active ? 700 : 500} color={active ? md3.onPrimary : md3.onSurfaceVariant}>
                    {m === 'revenue' ? tx('Revenue') : tx('Volume')}
                  </T>
                </Pressable>
              );
            })}
          </View>
        </Row>
      ) : (
        <Pressable
          onPress={() => router.push('/branches')}
          accessibilityRole="button"
          style={({ pressed }) => [styles.roleBanner, pressed && styles.pressed]}>
          <Lock size={14} color={md3.onSurfaceVariant} />
          <T size={12.5} color={md3.onSurfaceVariant} style={styles.fill}>
            {tx('Revenue & payout figures are visible to the owner only.')}
          </T>
          <T size={12} weight={700} color={md3.primary}>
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

  const supportingKpis = (
    <View style={styles.kpiGrid}>
      {isOwner ? (
        <>
          <KpiTile
            label={tx(`Repeat ${snap.terms.customerPlural}`)}
            value={`${snap.totals.repeatRate}%`}
            deltaLabel={`${snap.totals.repeatDeltaPts > 0 ? '+' : ''}${snap.totals.repeatDeltaPts} pts`}
            positive={snap.totals.repeatDeltaPts >= 0}
            icon={RefreshCw}
          />
          <KpiTile
            label={tx('Avg rating')}
            value={snap.rating.isLive ? `${snap.rating.avg.toFixed(1)} ★` : '—'}
            deltaLabel={
              snap.rating.isLive
                ? `${snap.rating.count} ${tx(snap.rating.count === 1 ? 'review' : 'reviews')}`
                : tx('No reviews')
            }
            neutral={!snap.rating.isLive}
            positive={snap.rating.avg >= 4}
            icon={Star}
            onPress={() => router.push('/reviews')}
          />
          <KpiTile
            label={tx('Response time')}
            value={formatDurationSec(snap.totals.responseSec)}
            deltaLabel={`${snap.totals.responseDeltaSec}s`}
            positive={respImproved}
            sublabel={tx(`SLA <${formatDurationSec(snap.terms.slaTargetSec)}`)}
            icon={Clock}
          />
          <KpiTile
            label={tx('Cancellations')}
            value={`${snap.totals.cancellationRate}%`}
            deltaLabel={`${snap.totals.cancelDeltaPts > 0 ? '+' : ''}${snap.totals.cancelDeltaPts} pts`}
            positive={cancelImproved}
            sublabel={`${snap.totals.cancelledCount} ${tx('total')}`}
            icon={CircleAlert}
            onPress={() => router.push('/bookings')}
          />
        </>
      ) : (
        <>
          <KpiTile
            label={tx('Avg rating')}
            value={snap.rating.isLive ? `${snap.rating.avg.toFixed(1)} ★` : '—'}
            deltaLabel={snap.rating.isLive ? `${snap.rating.count} ${tx('reviews')}` : tx('No reviews')}
            neutral={!snap.rating.isLive}
            positive={snap.rating.avg >= 4}
            icon={Star}
            onPress={() => router.push('/reviews')}
          />
          <KpiTile
            label={tx('Response time')}
            value={formatDurationSec(snap.totals.responseSec)}
            deltaLabel={`${snap.totals.responseDeltaSec}s`}
            positive={respImproved}
            icon={Clock}
          />
          <KpiTile
            label={tx('On-time rate')}
            value={`${snap.quality.onTimePct}%`}
            deltaLabel={tx('Target 92%+')}
            positive={snap.quality.onTimePct >= 92}
            icon={Award}
          />
          <KpiTile
            label={tx('Cancellations')}
            value={`${snap.totals.cancellationRate}%`}
            deltaLabel={`${snap.totals.cancelDeltaPts > 0 ? '+' : ''}${snap.totals.cancelDeltaPts} pts`}
            positive={cancelImproved}
            icon={CircleAlert}
            onPress={() => router.push('/bookings')}
          />
        </>
      )}
    </View>
  );

  const actionsCard = (
    <View style={styles.card}>
      <Row gap={8}>
        <T size={15.5} weight={700} color={md3.onSurface} style={styles.fill} accessibilityRole="header">
          {tx('Recommended next steps')}
        </T>
        <View style={styles.countChip}>
          <T size={11.5} weight={700} color={md3.onSecondaryContainer}>
            {String(snap.actions.length)}
          </T>
        </View>
      </Row>
      <View style={styles.actionList}>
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
      style={({ pressed }) => [styles.card, styles.pulseCard, pressed && styles.pressed]}>
      <Row gap={8}>
        <T size={14.5} weight={700} color={md3.onSurface} style={styles.fill}>
          {tx('Payment mix')}
        </T>
        <Row gap={4}>
          <T size={12.5} weight={700} color={md3.primary}>
            {tx('See breakdown')}
          </T>
          <ArrowRight size={14} color={md3.primary} strokeWidth={2.2} />
        </Row>
      </Row>
      <StackedShareBar
        segments={[
          { id: 'online', pct: snap.paymentSplit.onlinePct, color: md3.primary },
          { id: 'cod', pct: snap.paymentSplit.codPct, color: hh24Brand.amber },
        ]}
      />
      <Row gap={12}>
        <Row gap={6} style={styles.fill}>
          <View style={[styles.dot, { backgroundColor: md3.primary }]} />
          <T size={12.5} color={md3.onSurfaceVariant} style={styles.tabular}>
            {`${tx('Online')} ${snap.paymentSplit.onlinePct}% (${formatCompactInr(snap.paymentSplit.onlineAmount)})`}
          </T>
        </Row>
        <Row gap={6}>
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
      style={({ pressed }) => [styles.card, styles.pulseCard, pressed && styles.pressed]}>
      <Row gap={8}>
        <T size={14.5} weight={700} color={md3.onSurface} style={styles.fill}>
          {tx('Live bookings queue')}
        </T>
        <ChevronRight size={16} color={md3.primary} />
      </Row>
      <Row gap={10}>
        {[
          { label: tx('New'), val: snap.liveBookings.newCount, tone: md3.primary },
          { label: tx('Active'), val: snap.liveBookings.activeCount, tone: colors.amber },
          { label: tx('Done'), val: snap.liveBookings.doneCount, tone: colors.good },
        ].map(stat => (
          <View key={stat.label} style={styles.queueCell}>
            <T size={19} weight={800} color={stat.tone} style={styles.tabular}>
              {String(stat.val)}
            </T>
            <T size={11.5} color={md3.onSurfaceVariant}>
              {stat.label}
            </T>
          </View>
        ))}
      </Row>
    </Pressable>
  );

  // Breakdown Tab Sections
  const serviceMixCard = (
    <View style={styles.card}>
      <Row gap={8}>
        <View style={styles.fill}>
          <T size={15.5} weight={700} color={md3.onSurface} accessibilityRole="header">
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
        height={12}
        segments={snap.serviceMix.map(m => ({ id: m.id, pct: m.sharePct, color: mixColorFor(m.tone) }))}
      />

      <View style={styles.mixList}>
        {snap.serviceMix.map((item, idx) => (
          <View key={item.id} style={[styles.mixRow, idx > 0 && styles.rowDivider]}>
            <View style={[styles.dotLg, { backgroundColor: mixColorFor(item.tone) }]} />
            <View style={styles.fill}>
              <T size={14} weight={600} color={md3.onSurface}>
                {tx(item.label)}
              </T>
              <T size={12} color={md3.onSurfaceVariant} style={styles.tabular}>
                {`${item.orders} ${tx(snap.terms.unitPlural)} · ${item.sharePct}%`}
              </T>
            </View>
            <View style={styles.mixRight}>
              {isOwner ? (
                <T size={14} weight={700} color={md3.onSurface} style={styles.tabular}>
                  {inr(item.rev)}
                </T>
              ) : (
                <T size={14} weight={700} color={md3.onSurface} style={styles.tabular}>
                  {`${item.sharePct}%`}
                </T>
              )}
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
        <T size={15.5} weight={700} color={md3.onSurface} accessibilityRole="header">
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
        <T size={15.5} weight={700} color={md3.onSurface} style={styles.fill} accessibilityRole="header">
          {tx('Payments & payouts')}
        </T>
        <Pressable onPress={() => router.push('/wallet')} accessibilityRole="button" hitSlop={8}>
          <T size={13} weight={700} color={md3.primary}>
            {tx('Open wallet')}
          </T>
        </Pressable>
      </Row>
      <StackedShareBar
        height={12}
        segments={[
          { id: 'online', pct: snap.paymentSplit.onlinePct, color: md3.primary },
          { id: 'cod', pct: snap.paymentSplit.codPct, color: hh24Brand.amber },
        ]}
      />
      <Row gap={10}>
        <View style={styles.splitStat}>
          <Row gap={6}>
            <View style={[styles.dot, { backgroundColor: md3.primary }]} />
            <T size={12.5} weight={600} color={md3.onSurfaceVariant}>
              {tx('Online payments')}
            </T>
          </Row>
          <T size={18} weight={800} color={md3.onSurface} style={styles.tabular}>
            {inr(snap.paymentSplit.onlineAmount)}
          </T>
          <T size={12} color={md3.onSurfaceVariant} style={styles.tabular}>
            {`${snap.paymentSplit.onlinePct}% · ${snap.paymentSplit.onlineOrders} ${tx(snap.terms.unitPlural)}`}
          </T>
        </View>
        <View style={styles.splitStat}>
          <Row gap={6}>
            <View style={[styles.dot, { backgroundColor: hh24Brand.amber }]} />
            <T size={12.5} weight={600} color={md3.onSurfaceVariant}>
              {tx('Cash on delivery')}
            </T>
          </Row>
          <T size={18} weight={800} color={md3.onSurface} style={styles.tabular}>
            {inr(snap.paymentSplit.codAmount)}
          </T>
          <T size={12} color={md3.onSurfaceVariant} style={styles.tabular}>
            {`${snap.paymentSplit.codPct}% · ${snap.paymentSplit.codOrders} ${tx(snap.terms.unitPlural)}`}
          </T>
        </View>
      </Row>
      <View style={styles.netSummaryBar}>
        <Row gap={8}>
          <T size={12.5} color={md3.onSurfaceVariant} style={styles.fill}>
            {tx('Estimated platform fee, GST & TDS/TCS')}
          </T>
          <T size={12.5} weight={700} color={md3.onSurface} style={styles.tabular}>
            {inr(-snap.totals.deductions)}
          </T>
        </Row>
        <Row gap={8}>
          <T size={13.5} weight={700} color={md3.onSurface} style={styles.fill}>
            {tx('Estimated net payout')}
          </T>
          <T size={16} weight={800} color={colors.good} style={styles.tabular}>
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
        <T size={15.5} weight={700} color={md3.onSurface} style={styles.fill} accessibilityRole="header">
          {tx('Live bookings pipeline')}
        </T>
        <Pressable onPress={() => router.push('/bookings')} accessibilityRole="button" hitSlop={8}>
          <T size={13} weight={700} color={md3.primary}>
            {tx('Open bookings')}
          </T>
        </Pressable>
      </Row>
      <Row gap={8}>
        {[
          { label: tx('New'), val: snap.liveBookings.newCount, tone: md3.primary },
          { label: tx('Active'), val: snap.liveBookings.activeCount, tone: colors.amber },
          { label: tx('Done'), val: snap.liveBookings.doneCount, tone: colors.good },
          { label: tx('Disputed'), val: snap.liveBookings.disputedCount, tone: colors.bad },
        ].map(item => (
          <View key={item.label} style={styles.queueCell}>
            <T size={20} weight={800} color={item.tone} style={styles.tabular}>
              {String(item.val)}
            </T>
            <T size={11.5} color={md3.onSurfaceVariant}>
              {item.label}
            </T>
          </View>
        ))}
      </Row>
    </View>
  );

  const funnelCard = (
    <View style={styles.card}>
      <Row gap={8}>
        <View style={styles.kpiIconBox}>
          <Megaphone size={16} color={md3.onSecondaryContainer} strokeWidth={2.1} />
        </View>
        <View style={styles.fill}>
          <T size={15.5} weight={700} color={md3.onSurface} accessibilityRole="header">
            {tx('Promotions funnel')}
          </T>
          <T size={12} color={md3.onSurfaceVariant}>
            {tx('Live from your active banner campaigns')}
          </T>
        </View>
        <Pressable onPress={() => router.push('/promotions')} accessibilityRole="button" hitSlop={8}>
          <T size={13} weight={700} color={md3.primary}>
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
                <T size={13} weight={600} color={md3.onSurface} style={styles.fill}>
                  {step.label}
                </T>
                <T size={12} color={md3.onSurfaceVariant} style={styles.tabular}>
                  {step.meta}
                </T>
                <T size={14} weight={800} color={md3.onSurface} style={styles.tabular}>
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
            style={({ pressed }) => [styles.actionPill, pressed && styles.pressed]}>
            <T size={12.5} weight={700} color={md3.primary}>
              {tx('Create ad')}
            </T>
          </Pressable>
        </View>
      )}
    </View>
  );

  const teamCard = (
    <View style={styles.card}>
      <Row gap={8}>
        <View style={styles.kpiIconBox}>
          <Users size={16} color={md3.onSecondaryContainer} strokeWidth={2.1} />
        </View>
        <View style={styles.fill}>
          <T size={15.5} weight={700} color={md3.onSurface} accessibilityRole="header">
            {tx('Team performance')}
          </T>
          <T size={12} color={md3.onSurfaceVariant}>
            {tx('Live from your staff roster')}
          </T>
        </View>
        <Pressable onPress={() => router.push('/staff')} accessibilityRole="button" hitSlop={8}>
          <T size={13} weight={700} color={md3.primary}>
            {tx('Manage')}
          </T>
        </Pressable>
      </Row>

      {snap.team.total > 0 ? (
        <View style={styles.teamBody}>
          <Row gap={8}>
            <View style={styles.queueCell}>
              <T size={19} weight={800} color={md3.onSurface} style={styles.tabular}>
                {`${snap.team.available}/${snap.team.total}`}
              </T>
              <T size={11.5} color={md3.onSurfaceVariant}>
                {tx('Available')}
              </T>
            </View>
            <View style={styles.queueCell}>
              <T size={19} weight={800} color={colors.good} style={styles.tabular}>
                {snap.team.avgOnTimePct ? `${snap.team.avgOnTimePct}%` : '—'}
              </T>
              <T size={11.5} color={md3.onSurfaceVariant}>
                {tx('Avg on-time')}
              </T>
            </View>
            <View style={styles.queueCell}>
              <T size={19} weight={800} color={md3.primary} style={styles.tabular}>
                {String(snap.team.tasksDone)}
              </T>
              <T size={11.5} color={md3.onSurfaceVariant}>
                {tx('Tasks done')}
              </T>
            </View>
          </Row>
          {snap.team.topPerformer ? (
            <View style={styles.topPerformerBar}>
              <Award size={16} color={colors.good} strokeWidth={2.2} />
              <View style={styles.fill}>
                <T size={13} weight={700} color={md3.onSurface}>
                  {`${tx('Top performer')}: ${snap.team.topPerformer.name}`}
                </T>
                <T size={12} color={md3.onSurfaceVariant} style={styles.tabular}>
                  {`${tx(snap.team.topPerformer.role)} · ${snap.team.topPerformer.onTimePct}% ${tx('on-time')} · ${snap.team.topPerformer.rating} ★`}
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
            style={({ pressed }) => [styles.actionPill, pressed && styles.pressed]}>
            <T size={12.5} weight={700} color={md3.primary}>
              {tx('Add staff')}
            </T>
          </Pressable>
        </View>
      )}
    </View>
  );

  // Quality Tab Sections
  const qualityHeroCard = (
    <View style={styles.card}>
      <Row gap={16} style={styles.qualityHeroRow}>
        <QualityArc score={snap.quality.score} tier={snap.quality.tier} size={130} />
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
              weight={700}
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
          <T size={17} weight={800} color={md3.onSurface} style={styles.qualityTitle}>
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
                styles.visDot,
                { backgroundColor: snap.compliance.hidden ? colors.bad : colors.good },
              ]}
            />
            <T size={12.5} weight={600} color={snap.compliance.hidden ? colors.bad : colors.good}>
              {snap.compliance.hidden ? tx('Visibility at risk') : tx('Listing live & discoverable')}
            </T>
          </Row>
        </View>
      </Row>
    </View>
  );

  const benchmarksCard = (
    <View style={styles.card}>
      <T size={15.5} weight={700} color={md3.onSurface} accessibilityRole="header">
        {tx('Service benchmarks')}
      </T>
      <View>
        {snap.quality.metrics.map((m, idx) => (
          <QualityRow key={m.id} metric={m} first={idx === 0} />
        ))}
      </View>
    </View>
  );

  const ratingsCard = (
    <View style={styles.card}>
      <Row gap={8}>
        <T size={15.5} weight={700} color={md3.onSurface} style={styles.fill} accessibilityRole="header">
          {tx('Patient ratings')}
        </T>
        <Pressable onPress={() => router.push('/reviews')} accessibilityRole="button" hitSlop={8}>
          <T size={13} weight={700} color={md3.primary}>
            {tx('All reviews')}
          </T>
        </Pressable>
      </Row>

      {snap.rating.isLive ? (
        <View style={styles.ratingBody}>
          <Row gap={18} style={styles.ratingTopRow}>
            <View style={styles.ratingScoreCol}>
              <T size={34} weight={800} color={md3.onSurface} style={styles.tabular}>
                {snap.rating.avg.toFixed(1)}
              </T>
              <Row gap={3}>
                {[1, 2, 3, 4, 5].map(n => (
                  <Star
                    key={n}
                    size={13}
                    color={hh24Brand.amber}
                    fill={n <= Math.round(snap.rating.avg) ? hh24Brand.amber : 'transparent'}
                    strokeWidth={1.8}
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
              style={({ pressed }) => [styles.nudgeBar, pressed && styles.pressed]}>
              <Info size={16} color={md3.onPrimaryContainer} />
              <T size={12.5} weight={600} color={md3.onPrimaryContainer} style={styles.fill}>
                {snap.rating.unansweredCount === 1
                  ? tx('1 patient review waiting for your public reply')
                  : tx('{{n}} patient reviews waiting for your public reply', { n: snap.rating.unansweredCount })}
              </T>
              <T size={12.5} weight={700} color={md3.primary}>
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
            style={({ pressed }) => [styles.actionPill, pressed && styles.pressed]}>
            <T size={12.5} weight={700} color={md3.primary}>
              {tx('Open reviews')}
            </T>
          </Pressable>
        </View>
      )}
    </View>
  );

  const complianceCard = (
    <View style={styles.card}>
      <Row gap={10}>
        <View
          style={[
            styles.kpiIconBox,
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
            strokeWidth={2.2}
          />
        </View>
        <View style={styles.fill}>
          <T size={15} weight={700} color={md3.onSurface}>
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
          style={({ pressed }) => [styles.actionPill, pressed && styles.pressed]}>
          <T size={12.5} weight={700} color={md3.primary}>
            {tx('View docs')}
          </T>
        </Pressable>
      </Row>
      {snap.compliance.expired > 0 || snap.compliance.soon > 0 ? (
        <Row gap={8} style={styles.docSummaryRow}>
          {snap.compliance.expired > 0 ? (
            <DeltaPill label={`${snap.compliance.expired} ${tx('expired')}`} positive={false} />
          ) : null}
          {snap.compliance.soon > 0 ? (
            <View style={styles.soonChip}>
              <T size={11.5} weight={700} color={colors.amber}>
                {`${snap.compliance.soon} ${tx('expiring soon')}`}
              </T>
            </View>
          ) : null}
        </Row>
      ) : null}
    </View>
  );

  const page = (
    <View style={styles.page}>
      <PageBar />

      {/* Minimal airy top header with Export action and underline tabs */}
      <View style={[styles.topBar, { paddingTop: Math.max(insets.top, 10) + 4 }]}>
        <View style={wrapStyle}>
          <Row gap={10} style={styles.topRow}>
            {canGoBack ? (
              <Pressable
                onPress={handleBack}
                accessibilityRole="button"
                accessibilityLabel={tx('Back')}
                style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]}>
                <ArrowLeft size={21} color={md3.onSurface} strokeWidth={2.1} />
              </Pressable>
            ) : null}
            <View style={styles.fill}>
              <T size={22} weight={700} color={md3.onSurface} accessibilityRole="header" numberOfLines={1}>
                {tx('Insights')}
              </T>
              <T size={12} color={md3.onSurfaceVariant} numberOfLines={1}>
                {`${snap.branchName} · ${tx(snap.categoryLabel)}`}
              </T>
            </View>
            <Pressable
              onPress={() => setExportOpen(true)}
              accessibilityRole="button"
              accessibilityLabel={tx('Export report')}
              style={({ pressed }) => [styles.exportBtn, pressed && styles.pressed]}>
              <FileSpreadsheet size={15} color={md3.onPrimary} strokeWidth={2.2} />
              <T size={13} weight={700} color={md3.onPrimary}>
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
                  <T size={14} weight={active ? 700 : 500} color={active ? md3.primary : md3.onSurfaceVariant}>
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
          {/* Global Period Switcher + Honest Live/Demo Source Badge */}
          <Row gap={10} style={styles.controlsBar}>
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
                      size={12.5}
                      weight={active ? 700 : 500}
                      color={active ? md3.onSecondaryContainer : md3.onSurfaceVariant}
                      numberOfLines={1}>
                      {tx(opt.label)}
                    </T>
                  </Pressable>
                );
              })}
            </View>
            {winClass !== 'compact' ? (
              <View style={styles.sourceBadge}>
                <View style={styles.sourceDot} />
                <T size={11.5} weight={500} color={md3.onSurfaceVariant} numberOfLines={1}>
                  {tx('Sample trend · Live reviews, ads & team')}
                </T>
              </View>
            ) : null}
          </Row>

          {/* Compact honest source line */}
          {winClass === 'compact' ? (
            <Row gap={6} style={styles.sourceInline}>
              <View style={styles.sourceDot} />
              <T size={11.5} color={md3.onSurfaceVariant}>
                {tx('Sample trend data · Live store reviews, ads & team')}
              </T>
            </Row>
          ) : null}

          {/* TAB 1: OVERVIEW */}
          {tab === 'overview' ? (
            isExpanded ? (
              <View style={styles.overviewDesk}>
                <View style={styles.overviewMain}>
                  {heroCard}
                  {quickPulseCard}
                </View>
                <View style={styles.overviewSide}>
                  {supportingKpis}
                  {actionsCard}
                </View>
              </View>
            ) : (
              <View style={styles.stack}>
                {heroCard}
                {supportingKpis}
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
  pressed: { opacity: 0.82, transform: [{ scale: 0.985 }] },
  rowPressed: { backgroundColor: md3.surfaceContainerLow },
  deskShell: { flex: 1, flexDirection: 'row', backgroundColor: md3.surface },
  deskWrap: { width: '100%', maxWidth: md3Breakpoints.maxContentWidth, alignSelf: 'center' },
  page: { flex: 1, backgroundColor: md3.surface },

  // Header & underline tabs (matching Promotions craft)
  topBar: {
    backgroundColor: md3.surfaceContainerLowest,
    borderBottomWidth: 1,
    borderBottomColor: md3.outlineVariant,
    paddingHorizontal: md3Space.md,
  },
  topRow: { alignItems: 'center', minHeight: 50 },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: -8,
  },
  exportBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: md3.primary,
    paddingHorizontal: 14,
    minHeight: 38,
    borderRadius: md3Shape.full,
    borderCurve: 'continuous',
  },
  underlineBar: {
    flexDirection: 'row',
    gap: 24,
    marginTop: 6,
  },
  underlineTab: {
    paddingVertical: 12,
    position: 'relative',
  },
  underlineIndicator: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 3,
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
    backgroundColor: md3.primary,
  },

  // Main layout & spacing
  scrollContent: {
    paddingHorizontal: md3Space.md,
    paddingTop: md3Space.md,
  },
  stack: { gap: 14 },
  twoCol: { flexDirection: 'row', gap: 14, alignItems: 'flex-start' },
  colFill: { flex: 1, minWidth: 0 },
  colStack: { flex: 1, minWidth: 0, gap: 14 },
  overviewDesk: { flexDirection: 'row', gap: 14, alignItems: 'flex-start' },
  overviewMain: { flex: 1.48, minWidth: 0, gap: 14 },
  overviewSide: { flex: 1, minWidth: 0, gap: 14 },

  // Global Period Controls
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
    minHeight: 34,
    paddingHorizontal: 12,
    borderRadius: md3Shape.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  periodPillOn: {
    backgroundColor: md3.secondaryContainer,
  },
  sourceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: md3Shape.full,
    backgroundColor: md3.surfaceContainerLow,
  },
  sourceInline: {
    marginTop: -6,
    paddingHorizontal: 2,
    alignItems: 'center',
  },
  sourceDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: hh24Brand.amber,
  },

  // Surface Cards (clean hairline, zero heavy shadows)
  card: {
    backgroundColor: md3.surfaceContainerLowest,
    borderRadius: md3Shape.large,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: md3.outlineVariant,
    padding: md3Space.md,
    gap: md3Space.sm + 2,
  },
  pulseCard: { gap: 10 },
  rowDivider: { borderTopWidth: 1, borderTopColor: md3.outlineVariant },

  // Hero Performance Header
  heroHeaderRow: { alignItems: 'flex-start' },
  heroValueRow: { alignItems: 'center', flexWrap: 'wrap', marginTop: 2, marginBottom: 2 },
  heroSubStrip: { alignItems: 'center', flexWrap: 'wrap', justifyContent: 'space-between' },
  netChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: md3.primaryContainer,
    paddingHorizontal: 11,
    minHeight: 34,
    borderRadius: md3Shape.full,
    borderCurve: 'continuous',
  },
  metricSwitch: {
    flexDirection: 'row',
    backgroundColor: md3.surfaceContainerLow,
    borderRadius: md3Shape.full,
    padding: 3,
    gap: 2,
  },
  metricBtn: {
    minHeight: 28,
    paddingHorizontal: 11,
    borderRadius: md3Shape.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metricBtnOn: {
    backgroundColor: md3.primary,
  },
  roleBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: md3.surfaceContainerLow,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: md3Shape.medium,
  },

  // 2x2 Supporting KPI Tiles
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  kpiTouch: {
    width: '48.3%',
    flexGrow: 1,
    minWidth: 146,
  },
  kpiTile: {
    backgroundColor: md3.surfaceContainerLowest,
    borderRadius: md3Shape.large,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: md3.outlineVariant,
    padding: 13,
    gap: 8,
  },
  kpiIconBox: {
    width: 30,
    height: 30,
    borderRadius: md3Shape.small + 2,
    borderCurve: 'continuous',
    backgroundColor: md3.secondaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiFooter: { alignItems: 'center', flexWrap: 'wrap' },

  // Next Best Actions
  countChip: {
    minWidth: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: md3.secondaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 7,
  },
  actionList: { marginHorizontal: -md3Space.md, marginBottom: -6 },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingHorizontal: md3Space.md,
    paddingVertical: 12,
  },
  actionIconBox: {
    width: 36,
    height: 36,
    borderRadius: md3Shape.medium,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionPill: {
    backgroundColor: md3.primaryContainer,
    paddingHorizontal: 11,
    minHeight: 32,
    borderRadius: md3Shape.full,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Breakdown elements
  dot: { width: 8, height: 8, borderRadius: 4 },
  dotLg: { width: 10, height: 10, borderRadius: 5 },
  mixList: { marginHorizontal: -md3Space.md, marginBottom: -6 },
  mixRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingHorizontal: md3Space.md,
    paddingVertical: 12,
  },
  mixRight: { alignItems: 'flex-end', gap: 3 },
  splitStat: {
    flex: 1,
    backgroundColor: md3.surfaceContainerLow,
    borderRadius: md3Shape.medium,
    padding: 12,
    gap: 3,
  },
  netSummaryBar: {
    backgroundColor: md3.surfaceContainerLow,
    borderRadius: md3Shape.medium,
    padding: 12,
    gap: 6,
  },
  queueCell: {
    flex: 1,
    backgroundColor: md3.surfaceContainerLow,
    borderRadius: md3Shape.medium,
    paddingVertical: 11,
    paddingHorizontal: 8,
    alignItems: 'center',
    gap: 2,
  },

  // Funnel & Team
  funnelWrap: { gap: 12 },
  funnelStep: { gap: 5 },
  teamBody: { gap: 10 },
  topPerformerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.greenTint,
    borderRadius: md3Shape.medium,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  emptyInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: md3.surfaceContainerLow,
    borderRadius: md3Shape.medium,
    padding: 12,
  },

  // Quality Tab
  qualityHeroRow: { alignItems: 'center' },
  tierPill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: md3Shape.full,
    marginBottom: 6,
  },
  qualityTitle: { marginBottom: 4 },
  visChipWrap: { alignItems: 'center', marginTop: 8 },
  visDot: { width: 8, height: 8, borderRadius: 4 },
  qRow: { paddingVertical: 12, gap: 7 },
  qTrack: {
    height: 8,
    borderRadius: md3Shape.full,
    backgroundColor: md3.surfaceContainerHighest,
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
    opacity: 0.55,
  },
  ratingBody: { gap: 12 },
  ratingTopRow: { alignItems: 'center' },
  ratingScoreCol: { alignItems: 'center', gap: 3, minWidth: 74 },
  nudgeBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: md3.primaryContainer,
    borderRadius: md3Shape.medium,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  docSummaryRow: { flexWrap: 'wrap' },
  soonChip: {
    backgroundColor: colors.amberTint,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: md3Shape.full,
  },
}));
