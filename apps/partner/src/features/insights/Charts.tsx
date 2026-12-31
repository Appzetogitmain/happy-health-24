import React, { memo, useState } from 'react';
import { Modal, Pressable, View } from 'react-native';
import Svg, { Circle, Line, Rect } from 'react-native-svg';
import { useTx } from '@shared/i18n';
import { colors, isDark, themed } from '@shared/theme';
import { Row, T } from '@shared/components/ui';
import { inr } from '@core/rules';
import {
  Check,
  ChevronRight,
  CircleAlert,
  Clock,
  Download,
  FileSpreadsheet,
  FileText,
  Info,
  Star,
  X,
} from '../../components/icons';
import { hh24Brand, md3, md3Elevation, md3Shape, md3Space } from '../../theme/md3';
import {
  formatCompactInr,
  formatDeltaPct,
  formatDurationSec,
  pctChange,
  type InsightsSnapshot,
  type MetricMode,
  type PeakHourSlot,
  type PeriodId,
  type SeriesPoint,
} from './data';

// ---------------------------------------------------------------- Delta Pill (quiet semantic badge)

export const DeltaPill = memo(function DeltaPill({
  label,
  positive = true,
  neutral = false,
}: {
  label: string;
  positive?: boolean;
  neutral?: boolean;
}) {
  const dark = isDark();
  const bg = neutral
    ? md3.surfaceContainerHigh
    : positive
    ? colors.greenTint
    : colors.redTint;
  const fg = neutral
    ? md3.onSurfaceVariant
    : positive
    ? colors.good
    : dark
    ? '#FCA5A5'
    : colors.bad;

  return (
    <View style={[styles.deltaPill, { backgroundColor: bg }]}>
      <T size={11.5} weight={600} color={fg} style={styles.tabular} maxFontSizeMultiplier={1.2}>
        {label}
      </T>
    </View>
  );
});

// ---------------------------------------------------------------- Practice Insights Dashboard Preview Card

/** Live weekly snapshot card for the Partner Dashboard (Today tab). Single Pressable root (web-safe). */
export const PracticeInsightsPreview = memo(function PracticeInsightsPreview({
  snapshot,
  isOwner,
  onPress,
}: {
  snapshot: InsightsSnapshot;
  isOwner: boolean;
  onPress: () => void;
}) {
  const tx = useTx();
  const dark = isDark();
  const primaryVal = isOwner ? inr(snapshot.totals.rev) : String(snapshot.totals.orders);
  const deltaVal = isOwner ? snapshot.totals.revDeltaPct : snapshot.totals.ordersDeltaPct;
  const primaryLabel = isOwner
    ? tx('This week · {{unit}}', { unit: tx(snapshot.terms.unitPlural) })
    : tx('Completed {{unit}}', { unit: tx(snapshot.terms.unitPlural) });
  const subSummary = isOwner
    ? `${snapshot.totals.orders} ${tx(snapshot.terms.unitPlural)} · ${inr(snapshot.totals.avgOrderValue)} ${tx('avg')}`
    : `${formatDurationSec(snapshot.totals.responseSec)} ${tx('avg response')} · ${snapshot.totals.cancellationRate}% ${tx('cancelled')}`;

  // Miniature 7-day SVG sparkline bars with peak highlighted in Trust Blue
  const values = snapshot.series.map(d => (isOwner ? d.rev : d.orders));
  const maxVal = Math.max(1, ...values);
  const svgW = 127;
  const svgH = 56;
  const barGap = 6;
  const count = Math.max(1, values.length);
  const barW = Math.floor((svgW - barGap * (count - 1)) / count);
  const plotW = barW * count + barGap * (count - 1);
  const peakIdx = values.reduce((best, v, idx) => (v > values[best]! ? idx : best), 0);
  const idleBarColor = dark ? '#1E3A44' : '#DCEEF4';
  const peakBarColor = md3.primary;

  // Compact 3-column metrics strip (owner vs manager safe)
  const metrics = isOwner
    ? [
        {
          label: tx('Repeat'),
          value: `${snapshot.totals.repeatRate}%`,
          tone: md3.onSurface,
        },
        {
          label: tx('Rating'),
          value: snapshot.rating.isLive ? snapshot.rating.avg.toFixed(1) : '—',
          star: snapshot.rating.isLive,
          tone: md3.onSurface,
        },
        {
          label: tx('Quality'),
          value: `${snapshot.quality.score}/100`,
          tone: snapshot.compliance.hidden ? colors.bad : colors.good,
        },
      ]
    : [
        {
          label: tx('On-time'),
          value: `${snapshot.quality.onTimePct}%`,
          tone: snapshot.quality.onTimePct >= 92 ? colors.good : md3.onSurface,
        },
        {
          label: tx('Rating'),
          value: snapshot.rating.isLive ? snapshot.rating.avg.toFixed(1) : '—',
          star: snapshot.rating.isLive,
          tone: md3.onSurface,
        },
        {
          label: tx('Response'),
          value: formatDurationSec(snapshot.totals.responseSec),
          tone: md3.onSurface,
        },
      ];

  const topAction = snapshot.actions[0];
  const actionTone =
    topAction?.tone === 'bad'
      ? { bg: colors.redTint, fg: dark ? '#FCA5A5' : colors.bad, Icon: CircleAlert }
      : topAction?.tone === 'warn'
      ? { bg: colors.amberTint, fg: colors.amber, Icon: Clock }
      : { bg: md3.surfaceContainerLow, fg: md3.primary, Icon: Info };

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${tx('Practice insights')}: ${primaryVal}, ${formatDeltaPct(deltaVal)} ${tx(snapshot.compareLabel)}. ${tx('Tap to view full report')}`}
      style={({ pressed }) => [styles.previewCard, pressed && styles.pressedCard]}>
      {/* Top Row: Headline figure + miniature 7-day SVG bar trend */}
      <View style={styles.previewTop}>
        <View style={styles.previewLeft}>
          <Row gap={8} style={styles.previewEyebrowRow}>
            <T size={12} weight={500} color={md3.onSurfaceVariant} numberOfLines={1}>
              {primaryLabel}
            </T>
          </Row>
          <Row gap={8} style={styles.previewValRow}>
            <T size={28} weight={600} color={md3.onSurface} style={styles.tabular} numberOfLines={1}>
              {primaryVal}
            </T>
            <DeltaPill label={formatDeltaPct(deltaVal)} positive={deltaVal >= 0} />
          </Row>
          <T size={12.5} color={md3.onSurfaceVariant} style={styles.tabular} numberOfLines={1}>
            {subSummary}
          </T>
        </View>

        <View style={styles.previewChartBox} accessibilityElementsHidden>
          <Svg width={plotW} height={svgH}>
            <Line
              x1={0}
              y1={svgH - 1}
              x2={plotW}
              y2={svgH - 1}
              stroke={md3.outlineVariant}
              strokeWidth={1}
            />
            {values.map((v, i) => {
              const h = Math.max(8, Math.round((v / maxVal) * (svgH - 10)));
              const x = i * (barW + barGap);
              const y = svgH - 2 - h;
              const isPeak = i === peakIdx;
              return (
                <React.Fragment key={snapshot.series[i]?.id ?? i}>
                  <Rect
                    x={x}
                    y={y}
                    width={barW}
                    height={h}
                    rx={4}
                    ry={4}
                    fill={isPeak ? peakBarColor : idleBarColor}
                  />
                  {isPeak ? (
                    <Circle
                      cx={x + barW / 2}
                      cy={y - 5}
                      r={2.5}
                      fill={hh24Brand.aqua}
                    />
                  ) : null}
                </React.Fragment>
              );
            })}
          </Svg>
          <View style={[styles.previewDays, { width: plotW, gap: barGap }]}>
            {snapshot.series.map((pt, i) => (
              <T
                key={pt.id}
                size={10}
                weight={i === peakIdx ? 700 : 500}
                color={i === peakIdx ? md3.primary : md3.onSurfaceVariant}
                maxFontSizeMultiplier={1}
                style={[styles.previewDayText, { width: barW }]}>
                {pt.label.slice(0, 1)}
              </T>
            ))}
          </View>
        </View>
      </View>

      {/* Aligned 3-Column Metrics Strip */}
      <View style={styles.previewStats}>
        {metrics.map((m, idx) => (
          <View key={m.label} style={[styles.previewStatCell, idx > 0 && styles.previewStatDivider]}>
            <T size={12} color={md3.onSurfaceVariant} numberOfLines={1}>
              {m.label}
            </T>
            <Row gap={4} style={styles.previewStatValRow}>
              <T size={16} weight={600} color={m.tone} style={styles.tabular} numberOfLines={1}>
                {m.value}
              </T>
              {m.star ? (
                <Star size={12} color={hh24Brand.amber} fill={hh24Brand.amber} strokeWidth={1.6} />
              ) : null}
            </Row>
          </View>
        ))}
      </View>

      {/* Single Highest-Priority Insight Line */}
      {topAction ? (
        <View style={[styles.previewFoot, { backgroundColor: actionTone.bg }]}>
          <actionTone.Icon size={15} color={actionTone.fg} strokeWidth={2} />
          <T size={12.5} weight={500} color={topAction.tone === 'ok' || topAction.tone === 'info' ? md3.onSurface : actionTone.fg} style={styles.fill} numberOfLines={1}>
            {tx(topAction.title)}
          </T>
          <ChevronRight size={15} color={actionTone.fg} strokeWidth={2} />
        </View>
      ) : null}
    </Pressable>
  );
});

// ---------------------------------------------------------------- Interactive Period Trend Chart

const CHART_HEIGHT = 176;

export const TrendChart = memo(function TrendChart({
  data,
  mode,
  selectedId,
  onSelect,
  avgValue,
  unitPlural,
  compareLabel,
}: {
  data: SeriesPoint[];
  mode: MetricMode;
  selectedId: string;
  onSelect: (id: string) => void;
  avgValue: number;
  unitPlural: string;
  compareLabel: string;
}) {
  const tx = useTx();
  const dark = isDark();
  const isRev = mode === 'revenue';
  const activeBarColor = isRev ? md3.primary : hh24Brand.aqua;
  const idleBarColor = isRev
    ? dark ? '#183640' : '#DCEEF4'
    : dark ? '#163836' : '#DCEFEB';
  const prevBarColor = dark ? '#2C2C33' : '#E2E9EE';

  const valueOf = (d: SeriesPoint) => (isRev ? d.rev : d.orders);
  const prevOf = (d: SeriesPoint) => (isRev ? d.prevRev : d.prevOrders);

  const maxVal = Math.max(
    1,
    avgValue,
    ...data.map(d => Math.max(valueOf(d), prevOf(d))),
  );
  const scaleMax = maxVal * 1.16;
  const avgPctBottom = Math.min(92, Math.max(6, (avgValue / scaleMax) * 100));

  const peakItem = data.reduce((best, d) => (valueOf(d) > valueOf(best) ? d : best), data[0]!);
  const selected = data.find(d => d.id === selectedId) ?? peakItem;
  const selVal = valueOf(selected);
  const selPrev = prevOf(selected);
  const selDelta = pctChange(selVal, selPrev);
  const isPeak = selected.id === peakItem.id;
  const selAvgTicket = selected.orders ? Math.round(selected.rev / selected.orders) : 0;

  return (
    <View style={styles.trendWrap}>
      {/* Calm Integrated Datum Readout (no nested grey box) */}
      <View style={styles.inspector}>
        <View style={styles.fill}>
          <Row gap={8} style={styles.inspectorTitleRow}>
            <View style={[styles.inspectorDot, { backgroundColor: activeBarColor }]} />
            <T size={13.5} weight={600} color={md3.onSurface}>
              {selected.fullLabel}
            </T>
            {isPeak ? (
              <View style={styles.peakTag}>
                <T size={11} weight={600} color={md3.onSecondaryContainer} maxFontSizeMultiplier={1.1}>
                  {tx('Peak')}
                </T>
              </View>
            ) : null}
          </Row>
          <T size={12.5} color={md3.onSurfaceVariant} style={styles.tabular}>
            {isRev
              ? `${selected.orders} ${tx(unitPlural)} · ${inr(selAvgTicket)} ${tx('avg')} · ${formatCompactInr(selPrev)} ${tx('prev')}`
              : `${inr(selected.rev)} · ${selPrev} ${tx('prev')} · ${selected.avgResponseSec}s ${tx('resp')}`}
          </T>
        </View>
        <View style={styles.inspectorRight}>
          <T size={18} weight={600} color={md3.onSurface} style={styles.tabular}>
            {isRev ? inr(selVal) : `${selVal}`}
          </T>
          <DeltaPill
            label={formatDeltaPct(selDelta)}
            positive={selDelta >= 0}
            neutral={selDelta === 0}
          />
        </View>
      </View>

      {/* Hairline-Gridded Bar Plot */}
      <View style={styles.plotOuter}>
        <View style={styles.yAxis}>
          <T size={11} weight={400} color={md3.onSurfaceVariant} style={styles.tabular} maxFontSizeMultiplier={1.1}>
            {isRev ? formatCompactInr(Math.round(scaleMax)) : `${Math.round(scaleMax)}`}
          </T>
          <T size={11} weight={400} color={md3.onSurfaceVariant} style={styles.tabular} maxFontSizeMultiplier={1.1}>
            {isRev ? formatCompactInr(Math.round(scaleMax / 2)) : `${Math.round(scaleMax / 2)}`}
          </T>
          <T size={11} weight={400} color={md3.onSurfaceVariant} style={styles.tabular} maxFontSizeMultiplier={1.1}>
            {'0'}
          </T>
        </View>

        <View style={styles.plotCanvas}>
          <View style={styles.svgLayer} pointerEvents="none">
            <Svg width="100%" height={CHART_HEIGHT}>
              <Line x1="0" y1="1" x2="100%" y2="1" stroke={md3.outlineVariant} strokeWidth="1" strokeOpacity="0.65" />
              <Line x1="0" y1={CHART_HEIGHT * 0.5} x2="100%" y2={CHART_HEIGHT * 0.5} stroke={md3.outlineVariant} strokeWidth="1" strokeOpacity="0.45" />
              <Line x1="0" y1={CHART_HEIGHT - 1} x2="100%" y2={CHART_HEIGHT - 1} stroke={md3.outlineVariant} strokeWidth="1" />
              <Line
                x1="0"
                y1={CHART_HEIGHT - (avgPctBottom / 100) * CHART_HEIGHT}
                x2="100%"
                y2={CHART_HEIGHT - (avgPctBottom / 100) * CHART_HEIGHT}
                stroke={md3.primary}
                strokeWidth="1.25"
                strokeDasharray="4 4"
                strokeOpacity="0.55"
              />
            </Svg>
          </View>

          <View style={styles.barsRow}>
            {data.map(d => {
              const cur = valueOf(d);
              const prev = prevOf(d);
              const curH = Math.max(8, Math.round((cur / scaleMax) * CHART_HEIGHT));
              const prevH = Math.max(6, Math.round((prev / scaleMax) * CHART_HEIGHT));
              const isSelected = d.id === selected.id;
              const isPointPeak = d.id === peakItem.id;
              const isSparse = data.length <= 4;
              const mainWidth = isSparse ? 28 : 14;
              const ghostWidth = isSparse ? 10 : 5;
              const a11yVal = isRev ? inr(cur) : `${cur} ${unitPlural}`;

              return (
                <Pressable
                  key={d.id}
                  onPress={() => onSelect(d.id)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  accessibilityLabel={`${d.fullLabel}, ${a11yVal}${isPointPeak ? ', peak' : ''}. Tap to inspect.`}
                  style={({ pressed }) => [styles.barTouchCol, pressed && styles.pressedBar]}>
                  <View style={[styles.barPair, isSelected && styles.barPairActive]}>
                    <View
                      style={[
                        styles.ghostBar,
                        {
                          width: ghostWidth,
                          height: prevH,
                          backgroundColor: prevBarColor,
                        },
                      ]}
                    />
                    <View
                      style={[
                        styles.mainBar,
                        {
                          width: mainWidth,
                          height: curH,
                          backgroundColor: isSelected ? activeBarColor : idleBarColor,
                        },
                      ]}
                    />
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>

      {/* X-Axis Labels with signature underline notch on active datum */}
      <View style={styles.xAxisRow}>
        <View style={styles.xAxisSpacer} />
        <View style={styles.xAxisLabels}>
          {data.map(d => {
            const isSelected = d.id === selected.id;
            return (
              <Pressable key={d.id} onPress={() => onSelect(d.id)} style={styles.xLabelCol} hitSlop={4}>
                <View style={[styles.xNotch, isSelected && { backgroundColor: activeBarColor }]} />
                <T
                  size={12}
                  weight={isSelected ? 600 : 400}
                  color={isSelected ? md3.onSurface : md3.onSurfaceVariant}
                  numberOfLines={1}
                  maxFontSizeMultiplier={1.15}>
                  {d.label}
                </T>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Quiet Single-Line Legend */}
      <Row gap={16} style={styles.legendRow}>
        <Row gap={6}>
          <View style={[styles.legendSwatch, { backgroundColor: activeBarColor }]} />
          <T size={12} color={md3.onSurfaceVariant}>
            {tx('Current period')}
          </T>
        </Row>
        <Row gap={6}>
          <View style={[styles.legendSwatch, { backgroundColor: prevBarColor }]} />
          <T size={12} color={md3.onSurfaceVariant}>
            {tx(compareLabel.replace(/^vs /, 'Previous '))}
          </T>
        </Row>
        <Row gap={6}>
          <View style={[styles.legendDash, { borderColor: md3.primary }]} />
          <T size={12} color={md3.onSurfaceVariant} style={styles.tabular}>
            {`${tx('Average')}: ${isRev ? formatCompactInr(avgValue) : avgValue}`}
          </T>
        </Row>
      </Row>
    </View>
  );
});

// ---------------------------------------------------------------- Segmented Share Bar

export const StackedShareBar = memo(function StackedShareBar({
  segments,
  height = 8,
}: {
  segments: { id: string; pct: number; color: string }[];
  height?: number;
}) {
  return (
    <View style={[styles.shareTrack, { height }]} accessibilityRole="summary">
      {segments.map(seg => (
        <View
          key={seg.id}
          style={[
            styles.shareSeg,
            {
              flex: Math.max(0.01, seg.pct),
              backgroundColor: seg.color,
            },
          ]}
        />
      ))}
    </View>
  );
});

// ---------------------------------------------------------------- Radial Quality Score Gauge (SVG)

export const QualityArc = memo(function QualityArc({
  score,
  tier,
  size = 120,
}: {
  score: number;
  tier: 'Top tier' | 'Strong' | 'Needs attention';
  size?: number;
}) {
  const tx = useTx();
  const clamped = Math.max(0, Math.min(100, score));
  const stroke = 8;
  const r = (size - stroke) / 2;
  const circumference = 2 * Math.PI * r;
  const offset = circumference * (1 - clamped / 100);
  const arcColor =
    tier === 'Top tier' ? colors.good : tier === 'Strong' ? md3.primary : hh24Brand.coral;

  return (
    <View
      style={[styles.arcBox, { width: size, height: size }]}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`${tx('Quality score')} ${clamped} ${tx('out of 100')}`}
      accessibilityValue={{ min: 0, max: 100, now: clamped }}>
      <Svg width={size} height={size}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={md3.surfaceContainerHigh}
          strokeWidth={stroke}
          fill="none"
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={arcColor}
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={offset}
          rotation="-90"
          originX={size / 2}
          originY={size / 2}
        />
      </Svg>
      <View style={styles.arcCenter}>
        <T size={30} weight={600} color={md3.onSurface} style={styles.tabular} maxFontSizeMultiplier={1.15}>
          {String(clamped)}
        </T>
        <T size={11.5} weight={400} color={md3.onSurfaceVariant} maxFontSizeMultiplier={1.1}>
          {tx('out of 100')}
        </T>
      </View>
    </View>
  );
});

// ---------------------------------------------------------------- Interactive Peak Hours Matrix

export const PeakHoursMatrix = memo(function PeakHoursMatrix({
  slots,
  unitPlural,
  avgUnitLabel,
}: {
  slots: PeakHourSlot[];
  unitPlural: string;
  avgUnitLabel: string;
}) {
  const tx = useTx();
  const dark = isDark();
  const maxSlot = slots.reduce((best, s) => (s.sharePct > best.sharePct ? s : best), slots[0]!);
  const [activeId, setActiveId] = useState<string>(maxSlot.id);
  const selected = slots.find(s => s.id === activeId) ?? maxSlot;
  const maxShare = Math.max(1, maxSlot.sharePct);

  return (
    <View style={styles.peakWrap}>
      <View style={styles.peakCols}>
        {slots.map(slot => {
          const isSelected = slot.id === selected.id;
          const heightPct = Math.max(14, Math.round((slot.sharePct / maxShare) * 100));
          const idleColor =
            slot.level === 'peak'
              ? dark ? '#1C4B5C' : '#BBDDE9'
              : slot.level === 'steady'
              ? dark ? '#1A3E3C' : '#CBECE8'
              : md3.surfaceContainerHigh;
          const fillBg = isSelected ? md3.primary : idleColor;

          return (
            <Pressable
              key={slot.id}
              onPress={() => setActiveId(slot.id)}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              accessibilityLabel={`${slot.label}, ${slot.sharePct}% share, ${slot.level}`}
              style={({ pressed }) => [styles.peakCol, pressed && styles.pressedBar]}>
              <T
                size={11.5}
                weight={isSelected ? 600 : 400}
                color={isSelected ? md3.primary : md3.onSurfaceVariant}
                style={styles.tabular}>
                {`${slot.sharePct}%`}
              </T>
              <View style={styles.peakTrack}>
                <View
                  style={[
                    styles.peakFill,
                    {
                      height: `${heightPct}%`,
                      backgroundColor: fillBg,
                    },
                  ]}
                />
              </View>
              <View style={[styles.xNotch, isSelected && styles.peakNotchOn]} />
              <T
                size={11.5}
                weight={isSelected ? 600 : 400}
                color={isSelected ? md3.onSurface : md3.onSurfaceVariant}
                numberOfLines={1}>
                {slot.shortLabel}
              </T>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.peakReadout}>
        <Row gap={8}>
          <T size={13.5} weight={600} color={md3.onSurface} style={styles.fill}>
            {`${selected.label} · ${tx(selected.level === 'peak' ? 'Peak window' : selected.level === 'steady' ? 'Steady demand' : 'Quiet window')}`}
          </T>
          <T size={12.5} weight={600} color={md3.primary} style={styles.tabular}>
            {`~${selected.avgOrders} ${tx(unitPlural)} / ${tx(avgUnitLabel)}`}
          </T>
        </Row>
        <T size={12.5} color={md3.onSurfaceVariant}>
          {tx(selected.tip)}
        </T>
      </View>
    </View>
  );
});

// ---------------------------------------------------------------- Rating Distribution Bars

export const RatingDistribution = memo(function RatingDistribution({
  rows,
}: {
  rows: { stars: number; count: number; pct: number }[];
}) {
  return (
    <View style={styles.ratingList}>
      {rows.map(row => (
        <Row key={row.stars} gap={8} style={styles.ratingRow}>
          <Row gap={4} style={styles.starCol}>
            <T size={12.5} weight={500} color={md3.onSurface} style={styles.tabular}>
              {String(row.stars)}
            </T>
            <Star size={12} color={hh24Brand.amber} fill={hh24Brand.amber} strokeWidth={1.6} />
          </Row>
          <View style={styles.ratingTrack}>
            <View
              style={[
                styles.ratingFill,
                {
                  width: `${row.pct}%`,
                  backgroundColor: row.stars >= 4 ? colors.good : row.stars === 3 ? hh24Brand.amber : colors.bad,
                },
              ]}
            />
          </View>
          <T size={12} weight={500} color={md3.onSurfaceVariant} style={[styles.ratingCount, styles.tabular]}>
            {String(row.count)}
          </T>
        </Row>
      ))}
    </View>
  );
});

// ---------------------------------------------------------------- Export Report Sheet (Modal)

export type ExportFormat = 'xlsx' | 'csv' | 'pdf';

export const ExportSheet = memo(function ExportSheet({
  visible,
  onClose,
  onConfirm,
  branchName,
  period,
  periodLabel,
  isOwner,
  isExpanded,
}: {
  visible: boolean;
  onClose: () => void;
  onConfirm: (format: ExportFormat, sections: string[], fileName: string) => void;
  branchName: string;
  period: PeriodId;
  periodLabel: string;
  isOwner: boolean;
  isExpanded: boolean;
}) {
  const tx = useTx();
  const [format, setFormat] = useState<ExportFormat>('xlsx');
  const [selectedSections, setSelectedSections] = useState<Record<string, boolean>>({
    overview: true,
    trend: true,
    mix: true,
    payouts: true,
    quality: true,
  });

  const sections = [
    { id: 'overview', label: tx('Performance summary KPIs') },
    { id: 'trend', label: tx('Period trend breakdown') },
    { id: 'mix', label: tx('Service mix & peak hours') },
    ...(isOwner ? [{ id: 'payouts', label: tx('Gross, fees, GST/TDS & net payout') }] : []),
    { id: 'quality', label: tx('Quality scores & ratings') },
  ];

  const activeIds = sections.filter(s => selectedSections[s.id]).map(s => s.id);
  const slug = branchName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'partner';
  const fileName = `${slug}-insights-${period}-2026-12.${format}`;

  const toggle = (id: string) => setSelectedSections(prev => ({ ...prev, [id]: !prev[id] }));

  const formatOptions: { id: ExportFormat; label: string; hint: string; icon: typeof FileSpreadsheet }[] = [
    { id: 'xlsx', label: 'Excel', hint: tx('.xlsx for CA'), icon: FileSpreadsheet },
    { id: 'csv', label: 'CSV', hint: tx('Raw table'), icon: FileText },
    { id: 'pdf', label: 'PDF', hint: tx('Summary'), icon: Download },
  ];

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={[styles.modalBackdrop, isExpanded && styles.modalCenter]}>
        <Pressable style={styles.modalDismiss} onPress={onClose} accessibilityLabel={tx('Close export sheet')} />
        <View style={[styles.sheetCard, isExpanded && styles.sheetDialog]}>
          {!isExpanded ? <View style={styles.sheetHandle} /> : null}
          <Row gap={12}>
            <View style={styles.fill}>
              <T size={18} weight={600} color={md3.onSurface} accessibilityRole="header">
                {tx('Export insights report')}
              </T>
              <T size={12.5} color={md3.onSurfaceVariant}>
                {`${branchName} · ${tx(periodLabel)}`}
              </T>
            </View>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel={tx('Close')}
              style={({ pressed }) => [styles.closeBtn, pressed && styles.pressedBar]}>
              <X size={18} color={md3.onSurface} strokeWidth={1.8} />
            </Pressable>
          </Row>

          {/* Format Picker */}
          <View style={styles.sheetGroup}>
            <T size={12.5} weight={500} color={md3.onSurfaceVariant}>
              {tx('File format')}
            </T>
            <Row gap={8}>
              {formatOptions.map(opt => {
                const active = format === opt.id;
                const Icon = opt.icon;
                return (
                  <Pressable
                    key={opt.id}
                    onPress={() => setFormat(opt.id)}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: active }}
                    style={({ pressed }) => [
                      styles.formatOption,
                      active && styles.formatOptionOn,
                      pressed && styles.pressedBar,
                    ]}>
                    <Icon size={18} color={active ? md3.primary : md3.onSurfaceVariant} strokeWidth={1.8} />
                    <T size={13} weight={600} color={active ? md3.onPrimaryContainer : md3.onSurface} numberOfLines={1}>
                      {opt.label}
                    </T>
                    <T size={11.5} color={active ? md3.onPrimaryContainer : md3.onSurfaceVariant} numberOfLines={1}>
                      {opt.hint}
                    </T>
                  </Pressable>
                );
              })}
            </Row>
          </View>

          {/* Section Checkboxes */}
          <View style={styles.sheetGroup}>
            <T size={12.5} weight={500} color={md3.onSurfaceVariant}>
              {tx('Include sections')}
            </T>
            <View style={styles.checkList}>
              {sections.map((sec, idx) => {
                const checked = !!selectedSections[sec.id];
                return (
                  <Pressable
                    key={sec.id}
                    onPress={() => toggle(sec.id)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked }}
                    style={({ pressed }) => [
                      styles.checkRow,
                      idx > 0 && styles.checkDivider,
                      pressed && styles.pressedBar,
                    ]}>
                    <View style={[styles.checkBox, checked && styles.checkBoxOn]}>
                      {checked ? <Check size={12} color={md3.onPrimary} strokeWidth={2.5} /> : null}
                    </View>
                    <T size={13.5} weight={400} color={md3.onSurface} style={styles.fill}>
                      {sec.label}
                    </T>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* File Preview */}
          <View style={styles.filePreview}>
            <FileSpreadsheet size={16} color={md3.onSurfaceVariant} strokeWidth={1.8} />
            <T size={12.5} weight={500} color={md3.onSurface} style={styles.fill} numberOfLines={1}>
              {fileName}
            </T>
            <T size={12} color={md3.onSurfaceVariant} style={styles.tabular}>
              {`${activeIds.length} ${tx(activeIds.length === 1 ? 'section' : 'sections')}`}
            </T>
          </View>

          {/* Action Buttons */}
          <Row gap={12}>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              style={({ pressed }) => [styles.cancelPill, pressed && styles.pressedBar]}>
              <T size={14} weight={500} color={md3.onSurface}>
                {tx('Cancel')}
              </T>
            </Pressable>
            <Pressable
              disabled={activeIds.length === 0}
              onPress={() => onConfirm(format, activeIds, fileName)}
              accessibilityRole="button"
              accessibilityState={{ disabled: activeIds.length === 0 }}
              style={({ pressed }) => [
                styles.confirmPill,
                activeIds.length === 0 && styles.btnDisabled,
                pressed && styles.pressedBar,
              ]}>
              <Download size={16} color={md3.onPrimary} strokeWidth={2} />
              <T size={14} weight={600} color={md3.onPrimary}>
                {tx('Download report')}
              </T>
            </Pressable>
          </Row>
        </View>
      </View>
    </Modal>
  );
});

const styles = themed(() => ({
  fill: { flex: 1, minWidth: 0 },
  tabular: { fontVariant: ['tabular-nums'] },
  pressedBar: { opacity: 0.78 },
  pressedCard: { opacity: 0.92, transform: [{ scale: 0.99 }] },
  btnDisabled: { opacity: 0.4 },

  deltaPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: md3Shape.full,
    borderCurve: 'continuous',
    alignSelf: 'flex-start',
  },

  // PracticeInsightsPreview (Dashboard Today card)
  previewCard: {
    backgroundColor: md3.surfaceContainerLowest,
    borderRadius: md3Shape.largeIncreased,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: md3.outlineVariant,
    padding: md3Space.md,
    gap: md3Space.md,
    ...md3Elevation.level1,
  },
  previewTop: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: md3Space.md,
  },
  previewLeft: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  previewEyebrowRow: {
    alignItems: 'center',
  },
  previewValRow: {
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  previewChartBox: {
    alignItems: 'center',
    gap: 4,
  },
  previewDays: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  previewDayText: {
    width: 14,
    textAlign: 'center',
  },
  previewStats: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: md3.outlineVariant,
    paddingTop: md3Space.sm,
  },
  previewStatCell: {
    flex: 1,
    minWidth: 0,
    gap: 2,
    paddingHorizontal: md3Space.xs,
  },
  previewStatDivider: {
    borderLeftWidth: 1,
    borderLeftColor: md3.outlineVariant,
  },
  previewStatValRow: {
    alignItems: 'center',
  },
  previewFoot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: md3Space.xs,
    borderRadius: md3Shape.medium,
    borderCurve: 'continuous',
    paddingHorizontal: md3Space.sm,
    paddingVertical: 10,
  },

  // TrendChart
  trendWrap: { gap: md3Space.sm },
  inspector: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: md3Space.sm,
    borderTopWidth: 1,
    borderTopColor: md3.outlineVariant,
    paddingTop: md3Space.sm,
  },
  inspectorTitleRow: { alignItems: 'center' },
  inspectorDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  inspectorRight: { alignItems: 'flex-end', gap: 4 },
  peakTag: {
    backgroundColor: md3.secondaryContainer,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: md3Shape.full,
    borderCurve: 'continuous',
  },
  plotOuter: {
    flexDirection: 'row',
    gap: md3Space.xs,
    alignItems: 'stretch',
    paddingTop: md3Space.xs,
  },
  yAxis: {
    width: 44,
    height: CHART_HEIGHT,
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  plotCanvas: {
    flex: 1,
    height: CHART_HEIGHT,
    position: 'relative',
  },
  svgLayer: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
  },
  barsRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-end',
    height: CHART_HEIGHT,
    gap: 4,
  },
  barTouchCol: {
    flex: 1,
    height: CHART_HEIGHT,
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  barPair: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 2,
    opacity: 0.92,
  },
  barPairActive: {
    opacity: 1,
  },
  ghostBar: {
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
    borderBottomLeftRadius: 1,
    borderBottomRightRadius: 1,
  },
  mainBar: {
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
    borderBottomLeftRadius: 1,
    borderBottomRightRadius: 1,
  },
  xAxisRow: { flexDirection: 'row', gap: md3Space.xs, marginTop: -4 },
  xAxisSpacer: { width: 44 },
  xAxisLabels: { flex: 1, flexDirection: 'row', gap: 4 },
  xLabelCol: { flex: 1, alignItems: 'center', gap: 4, paddingVertical: 2 },
  xNotch: {
    width: 16,
    height: 2,
    borderRadius: 1,
    backgroundColor: 'transparent',
  },
  legendRow: {
    flexWrap: 'wrap',
    paddingTop: md3Space.xs,
    borderTopWidth: 1,
    borderTopColor: md3.outlineVariant,
  },
  legendSwatch: { width: 8, height: 8, borderRadius: 2 },
  legendDash: { width: 14, borderTopWidth: 1.5, borderStyle: 'dashed' },

  // Stacked Share Bar
  shareTrack: {
    flexDirection: 'row',
    gap: 2,
    borderRadius: md3Shape.full,
    overflow: 'hidden',
    backgroundColor: md3.surfaceContainerHigh,
  },
  shareSeg: { height: '100%', borderRadius: 4 },

  // Quality Arc
  arcBox: { position: 'relative', alignItems: 'center', justifyContent: 'center' },
  arcCenter: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },

  // Peak Hours Matrix
  peakWrap: { gap: md3Space.md },
  peakCols: {
    flexDirection: 'row',
    gap: md3Space.xs,
    alignItems: 'flex-end',
    paddingTop: md3Space.xs,
    borderBottomWidth: 1,
    borderBottomColor: md3.outlineVariant,
    paddingBottom: md3Space.xs,
  },
  peakCol: { flex: 1, alignItems: 'center', gap: 6 },
  peakTrack: {
    width: '100%',
    maxWidth: 40,
    height: 100,
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  peakFill: {
    width: '78%',
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
  },
  peakNotchOn: {
    backgroundColor: md3.primary,
  },
  peakReadout: {
    backgroundColor: md3.surfaceContainerLow,
    borderRadius: md3Shape.medium,
    borderCurve: 'continuous',
    paddingHorizontal: md3Space.sm,
    paddingVertical: md3Space.sm,
    gap: 4,
  },

  // Rating distribution
  ratingList: { gap: md3Space.xs },
  ratingRow: { alignItems: 'center' },
  starCol: { width: 32, alignItems: 'center' },
  ratingTrack: {
    flex: 1,
    height: 6,
    borderRadius: md3Shape.full,
    backgroundColor: md3.surfaceContainerHigh,
    overflow: 'hidden',
  },
  ratingFill: { height: '100%', borderRadius: md3Shape.full },
  ratingCount: { width: 24, textAlign: 'right' },

  // Export Modal Sheet
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  modalCenter: { justifyContent: 'center', alignItems: 'center', padding: md3Space.xl },
  modalDismiss: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  sheetCard: {
    backgroundColor: md3.surfaceContainerLowest,
    borderTopLeftRadius: md3Shape.extraLarge,
    borderTopRightRadius: md3Shape.extraLarge,
    borderCurve: 'continuous',
    paddingHorizontal: md3Space.lg,
    paddingTop: md3Space.sm,
    paddingBottom: md3Space.xl,
    gap: md3Space.md,
    boxShadow: '0 -8px 28px rgba(0, 0, 0, 0.16)',
  },
  sheetDialog: {
    width: '100%',
    maxWidth: 460,
    borderRadius: md3Shape.extraLarge,
    paddingTop: md3Space.lg,
  },
  sheetHandle: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: md3.outlineVariant,
    marginBottom: 4,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: md3.surfaceContainerLow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetGroup: { gap: md3Space.xs },
  formatOption: {
    flex: 1,
    borderRadius: md3Shape.medium,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: md3.outlineVariant,
    backgroundColor: md3.surfaceContainerLow,
    paddingHorizontal: md3Space.sm,
    paddingVertical: md3Space.sm,
    gap: 4,
    alignItems: 'flex-start',
  },
  formatOptionOn: {
    borderColor: md3.primary,
    backgroundColor: md3.primaryContainer,
  },
  checkList: {
    borderRadius: md3Shape.medium,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: md3.outlineVariant,
    overflow: 'hidden',
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: md3Space.sm,
    minHeight: 48,
    paddingHorizontal: md3Space.sm,
    backgroundColor: md3.surfaceContainerLowest,
  },
  checkDivider: { borderTopWidth: 1, borderTopColor: md3.outlineVariant },
  checkBox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: md3.outline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkBoxOn: {
    backgroundColor: md3.primary,
    borderColor: md3.primary,
  },
  filePreview: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: md3Space.xs,
    backgroundColor: md3.surfaceContainerLow,
    borderRadius: md3Shape.medium,
    paddingHorizontal: md3Space.sm,
    paddingVertical: 12,
  },
  cancelPill: {
    minHeight: 48,
    paddingHorizontal: md3Space.lg,
    borderRadius: md3Shape.full,
    borderWidth: 1,
    borderColor: md3.outlineVariant,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmPill: {
    flex: 1,
    minHeight: 48,
    flexDirection: 'row',
    gap: md3Space.xs,
    borderRadius: md3Shape.full,
    backgroundColor: md3.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: md3Space.md,
  },
}));
