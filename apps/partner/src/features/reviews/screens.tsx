import React, { memo, useCallback, useEffect, useMemo, useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  TextInput,
  View,
} from 'react-native';
import { router, useCanGoBack, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTx } from '@shared/i18n';
import { colors, font, isDark, themed } from '@shared/theme';
import { PageBar } from '@shared/components/PageBar';
import { Row, T } from '@shared/components/ui';
import { notify } from '@shared/components/Toast';
import { pickPhoto } from '@core/kit';
import { inr } from '@core/rules';
import {
  ArrowLeft,
  Camera,
  Check,
  CheckCircle2,
  ChevronRight,
  CircleAlert,
  Clock,
  Info,
  Lock,
  MessageSquare,
  ShieldCheck,
  Star,
  Upload,
  WalletIcon,
  X,
} from '../../components/icons';
import { PartnerNavRail, PartnerSidebar, useWindowClass } from '../../components/PartnerUI';
import { defaultDisputes, type DisputeAttachment, type DisputeItem, type ReviewItem } from '../../categories/registry';
import { hh24Brand, md3, md3Breakpoints, md3Shape, md3Space } from '../../theme/md3';
import { useStore } from '../../lib/store';
import {
  computeDisputeStats,
  computeReviewStats,
  disputeAttachmentsOf,
  disputeStepOf,
  EVIDENCE_CHECKS,
  filterDisputes,
  filterReviews,
  formatTodayLabel,
  REPLY_MAX_LEN,
  REPLY_TEMPLATES,
  REPORT_REASONS,
  sentimentOf,
  type DisputeFilterId,
  type ReviewFilterId,
  type ReviewSortId,
  type ReviewsTabId,
} from './logic';

// ---------------------------------------------------------------- Sentiment Star Pill (never green for 1–2★!)

const SentimentRating = memo(function SentimentRating({ rating }: { rating: number }) {
  const tx = useTx();
  const dark = isDark();
  const s = sentimentOf(rating);
  const bg =
    s === 'good'
      ? colors.greenTint
      : s === 'mid'
      ? colors.amberTint
      : colors.redTint;
  const fg =
    s === 'good'
      ? colors.good
      : s === 'mid'
      ? colors.amber
      : dark
      ? '#FCA5A5'
      : colors.bad;

  return (
    <View
      accessible
      accessibilityLabel={tx('Rated {{n}} out of 5 stars', { n: rating })}
      style={[styles.ratingPill, { backgroundColor: bg }]}>
      <T size={13} weight={800} color={fg} style={styles.tabular}>
        {rating.toFixed(1)}
      </T>
      <Star size={12} color={fg} fill={fg} strokeWidth={1.8} />
    </View>
  );
});

// ---------------------------------------------------------------- 4-Step Dispute Progress Tracker

const DisputeTimeline = memo(function DisputeTimeline({ step }: { step: number }) {
  const tx = useTx();
  const labels = [tx('Raised'), tx('Your reply'), tx('Admin review'), tx('Resolved')];
  return (
    <View style={styles.timelineWrap} accessibilityRole="summary">
      {labels.map((label, idx) => {
        const num = idx + 1;
        const done = num < step || step === 4;
        const active = num === step && step < 4;
        return (
          <React.Fragment key={label}>
            {idx > 0 ? <View style={[styles.tLine, num <= step && styles.tLineOn]} /> : null}
            <View style={styles.tNode}>
              <View style={[styles.tDot, done && styles.tDotDone, active && styles.tDotActive]}>
                {done ? (
                  <Check size={11} color={colors.white} strokeWidth={3} />
                ) : (
                  <T size={10} weight={700} color={active ? md3.onPrimary : md3.onSurfaceVariant}>
                    {String(num)}
                  </T>
                )}
              </View>
              <T
                size={11}
                weight={done || active ? 600 : 500}
                color={active ? md3.primary : done ? md3.onSurface : md3.onSurfaceVariant}
                numberOfLines={1}>
                {label}
              </T>
            </View>
          </React.Fragment>
        );
      })}
    </View>
  );
});

// ---------------------------------------------------------------- Evidence Thumbnail Row (persists after submit!)

const EvidenceStrip = memo(function EvidenceStrip({
  attachments,
  editable,
  contextLabel,
  onAdd,
  onRemove,
  onPreview,
}: {
  attachments: DisputeAttachment[];
  editable: boolean;
  contextLabel: string;
  onAdd?: (uri: string) => void;
  onRemove?: (uri: string) => void;
  onPreview: (uri: string, label?: string) => void;
}) {
  const tx = useTx();
  const dark = isDark();

  return (
    <View style={styles.evWrap}>
      <Row gap={8}>
        <T size={12.5} weight={700} color={md3.onSurfaceVariant} style={styles.fill}>
          {attachments.length
            ? `${tx('Evidence attached')} (${attachments.length})`
            : tx('Supporting evidence')}
        </T>
        {!editable && attachments.length === 0 ? (
          <T size={12} color={md3.onSurfaceVariant}>
            {tx('None attached')}
          </T>
        ) : null}
      </Row>

      {attachments.length > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.evRow}>
          {attachments.map((att, idx) => (
            <View key={`${att.uri}-${idx}`} style={styles.evThumbCard}>
              <Pressable
                onPress={() => onPreview(att.uri, att.label ?? tx('Evidence {{n}}', { n: idx + 1 }))}
                accessibilityRole="button"
                accessibilityLabel={tx('Preview evidence {{n}} for {{ctx}}', { n: idx + 1, ctx: contextLabel })}
                style={({ pressed }) => [pressed && styles.pressed]}>
                <Image source={{ uri: att.uri }} style={styles.evThumbImg} resizeMode="cover" />
              </Pressable>
              {editable && onRemove ? (
                <Pressable
                  onPress={() => onRemove(att.uri)}
                  accessibilityRole="button"
                  accessibilityLabel={tx('Remove evidence {{n}} for {{ctx}}', { n: idx + 1, ctx: contextLabel })}
                  style={[styles.evRemoveBtn, dark && styles.evRemoveBtnDark]}>
                  <X size={12} color={colors.white} strokeWidth={2.8} />
                </Pressable>
              ) : null}
            </View>
          ))}
        </ScrollView>
      ) : null}

      {editable && onAdd ? (
        <Row gap={8}>
          <Pressable
            onPress={() => pickPhoto('camera', onAdd)}
            accessibilityRole="button"
            accessibilityLabel={tx('Camera for {{ctx}}', { ctx: contextLabel })}
            style={({ pressed }) => [styles.evAddBtn, pressed && styles.pressed]}>
            <Camera size={16} color={md3.primary} strokeWidth={2.1} />
            <T size={13} weight={600} color={md3.primary}>
              {tx('Camera')}
            </T>
          </Pressable>
          <Pressable
            onPress={() => pickPhoto('gallery', onAdd)}
            accessibilityRole="button"
            accessibilityLabel={tx('Gallery for {{ctx}}', { ctx: contextLabel })}
            style={({ pressed }) => [styles.evAddBtn, pressed && styles.pressed]}>
            <Upload size={16} color={md3.primary} strokeWidth={2.1} />
            <T size={13} weight={600} color={md3.primary}>
              {tx('Gallery')}
            </T>
          </Pressable>
        </Row>
      ) : null}
    </View>
  );
});

// ---------------------------------------------------------------- Main Reviews & Disputes Screen

export function Reviews() {
  const { state, set } = useStore();
  const tx = useTx();
  const insets = useSafeAreaInsets();
  const canGoBack = useCanGoBack();
  const params = useLocalSearchParams<{ tab?: string; filter?: string }>();
  const winClass = useWindowClass();
  const isExpanded = winClass === 'expanded';
  const dark = isDark();
  const showNav = state.verified && !!state.business && winClass !== 'compact';
  const wrapStyle = winClass !== 'compact' ? styles.deskWrap : styles.fullW;

  const isOwner = (state.role ?? 'owner') === 'owner';
  const reviews = state.reviews ?? [];
  const disputes = state.disputes ?? [];
  const bookingsById = useMemo(
    () => new Map(state.bookings.map(b => [b.id, b])),
    [state.bookings],
  );

  const reviewStats = useMemo(() => computeReviewStats(reviews), [reviews]);
  const disputeStats = useMemo(() => computeDisputeStats(disputes), [disputes]);

  const initialTab: ReviewsTabId =
    params.tab === 'disputes'
      ? 'disputes'
      : params.tab === 'reviews'
      ? 'reviews'
      : disputeStats.openCount > 0
      ? 'disputes'
      : 'reviews';

  const initialReviewFilter: ReviewFilterId =
    params.filter === 'unanswered' || params.filter === 'low' || params.filter === 'replied'
      ? params.filter
      : 'all';

  const [tab, setTab] = useState<ReviewsTabId>(initialTab);
  const [reviewFilter, setReviewFilter] = useState<ReviewFilterId>(initialReviewFilter);
  const [reviewSort, setReviewSort] = useState<ReviewSortId>('newest');
  const [starFilter, setStarFilter] = useState<number | null>(null);
  const [disputeFilter, setDisputeFilter] = useState<DisputeFilterId>('all');

  // Single-active collapsible review composer + confirmation modal
  const [activeReplyId, setActiveReplyId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [pendingConfirm, setPendingConfirm] = useState<{ review: ReviewItem; text: string } | null>(null);

  // Report review modal
  const [reportTarget, setReportTarget] = useState<ReviewItem | null>(null);
  const [reportReason, setReportReason] = useState<string>(REPORT_REASONS[0]!.id);

  // Disputes composer state + master-detail selection on expanded desktop
  const [selectedDisputeId, setSelectedDisputeId] = useState<string | null>(disputes[0]?.id ?? null);
  const [disputeReplies, setDisputeReplies] = useState<Record<string, string>>({});
  const [disputeChecks, setDisputeChecks] = useState<Record<string, string[]>>({});
  const [disputeError, setDisputeError] = useState<Record<string, string>>({});
  const [previewImage, setPreviewImage] = useState<{ uri: string; label?: string } | null>(null);

  // Keep deep-link query params reactive when navigating while mounted
  useEffect(() => {
    if (params.tab === 'disputes') setTab('disputes');
    else if (params.tab === 'reviews') setTab('reviews');
  }, [params.tab]);

  useEffect(() => {
    if (params.filter === 'unanswered' || params.filter === 'low' || params.filter === 'replied') {
      setReviewFilter(params.filter);
      setStarFilter(null);
    }
  }, [params.filter]);

  // Keep desktop active dispute valid when list changes
  useEffect(() => {
    if (disputes.length > 0 && !disputes.some(d => d.id === selectedDisputeId)) {
      setSelectedDisputeId(disputes[0]!.id);
    }
  }, [disputes, selectedDisputeId]);

  const visibleReviews = useMemo(
    () => filterReviews(reviews, reviewFilter, reviewSort, starFilter),
    [reviews, reviewFilter, reviewSort, starFilter],
  );

  const visibleDisputes = useMemo(
    () => filterDisputes(disputes, disputeFilter),
    [disputes, disputeFilter],
  );

  const activeBranch = (state.branches ?? []).find(b => b.id === state.activeBranchId) ?? (state.branches ?? [])[0];
  const headerSubtitle =
    tab === 'disputes'
      ? disputeStats.openCount > 0
        ? tx('{{n}} dispute needs your reply', { n: disputeStats.openCount })
        : tx('{{branch}} · Payout protection', { branch: activeBranch?.name ?? 'Main Branch' })
      : reviewStats.count > 0
      ? `${activeBranch?.name ?? 'Main Branch'} · ${reviewStats.avg.toFixed(1)} ★ · ${reviewStats.unansweredCount} ${tx('unanswered')}`
      : activeBranch?.name ?? 'Main Branch';

  const handleBack = useCallback(() => router.back(), []);

  const handleOpenBooking = useCallback((id: string) => {
    router.push({ pathname: '/bookings/[id]', params: { id } });
  }, []);

  const handlePublishConfirmed = useCallback(() => {
    if (!pendingConfirm) return;
    const { review, text } = pendingConfirm;
    set(s => ({
      reviews: (s.reviews ?? []).map(x =>
        x.id === review.id ? { ...x, reply: text, replyAt: formatTodayLabel() } : x,
      ),
    }));
    setDrafts(d => {
      const next = { ...d };
      delete next[review.id];
      return next;
    });
    setActiveReplyId(null);
    setPendingConfirm(null);
    notify(tx('Public reply published'));
  }, [pendingConfirm, set, tx]);

  const handleSubmitReport = useCallback(() => {
    if (!reportTarget) return;
    const picked = REPORT_REASONS.find(r => r.id === reportReason) ?? REPORT_REASONS[0]!;
    set(s => ({
      reviews: (s.reviews ?? []).map(x =>
        x.id === reportTarget.id
          ? { ...x, reportedReason: picked.label, reportedAt: formatTodayLabel() }
          : x,
      ),
    }));
    setReportTarget(null);
    notify(tx('Review flagged for moderation'));
  }, [reportTarget, reportReason, set, tx]);

  const handleAddAttachment = useCallback(
    (disputeId: string, uri: string) => {
      set(s => ({
        disputes: (s.disputes ?? []).map(x => {
          if (x.id !== disputeId) return x;
          const prev = disputeAttachmentsOf(x);
          return {
            ...x,
            attachmentUri: uri,
            attachments: [...prev, { uri, label: `Evidence ${prev.length + 1}` }],
          };
        }),
      }));
      notify(tx('Evidence attached'));
    },
    [set, tx],
  );

  const handleRemoveAttachment = useCallback(
    (disputeId: string, uri: string) => {
      set(s => ({
        disputes: (s.disputes ?? []).map(x => {
          if (x.id !== disputeId) return x;
          const next = disputeAttachmentsOf(x).filter(a => a.uri !== uri);
          return {
            ...x,
            attachmentUri: next[0]?.uri,
            attachments: next,
          };
        }),
      }));
    },
    [set],
  );

  const toggleDisputeCheck = useCallback((disputeId: string, checkId: string) => {
    setDisputeChecks(prev => {
      const cur = prev[disputeId] ?? [];
      const exists = cur.includes(checkId);
      return {
        ...prev,
        [disputeId]: exists ? cur.filter(c => c !== checkId) : [...cur, checkId],
      };
    });
  }, []);

  const handleSubmitDispute = useCallback(
    (ds: DisputeItem) => {
      const text = (disputeReplies[ds.id] ?? '').trim();
      if (text.length < 10) {
        setDisputeError(prev => ({
          ...prev,
          [ds.id]: tx('Write at least 10 characters explaining the timeline for support.'),
        }));
        return;
      }
      setDisputeError(prev => ({ ...prev, [ds.id]: '' }));
      const checks = (disputeChecks[ds.id] ?? [])
        .map(id => EVIDENCE_CHECKS.find(c => c.id === id)?.label)
        .filter((v): v is string => !!v);
      set(s => ({
        disputes: (s.disputes ?? []).map(x =>
          x.id === ds.id
            ? {
                ...x,
                partnerReply: text,
                partnerReplyAt: formatTodayLabel(),
                checklist: checks,
                status: 'under_review',
              }
            : x,
        ),
      }));
      notify(tx('Response sent to admin review'));
    },
    [disputeReplies, disputeChecks, set, tx],
  );

  const handleDemoResolve = useCallback(
    (ds: DisputeItem) => {
      set(s => ({
        disputes: (s.disputes ?? []).map(x =>
          x.id === ds.id
            ? {
                ...x,
                status: 'resolved',
                resolutionNote: 'Resolved in partner favour (demo). Held amount queued for next settlement batch.',
              }
            : x,
        ),
        bookings: s.bookings.map(b =>
          b.id === ds.bookingId ? { ...b, disputed: false } : b,
        ),
      }));
      notify(tx('Dispute marked resolved (demo)'));
    },
    [set, tx],
  );

  // ---------------------------------------------------------------- Sub-views: Reviews Tab

  const ratingSummaryCard = (
    <View style={styles.card}>
      <Row gap={16} style={styles.sumTop}>
        <View style={styles.sumBigCol}>
          <T size={34} weight={800} color={md3.onSurface} style={styles.tabular}>
            {reviewStats.count ? reviewStats.avg.toFixed(1) : '—'}
          </T>
          <Row gap={3}>
            {[1, 2, 3, 4, 5].map(n => (
              <Star
                key={n}
                size={13}
                color={hh24Brand.amber}
                fill={reviewStats.count && n <= Math.round(reviewStats.avg) ? hh24Brand.amber : 'transparent'}
                strokeWidth={1.8}
              />
            ))}
          </Row>
          <T size={12} color={md3.onSurfaceVariant} style={styles.tabular}>
            {`${reviewStats.count} ${tx(reviewStats.count === 1 ? 'review' : 'reviews')}`}
          </T>
        </View>

        <View style={styles.fill}>
          {reviewStats.distribution.map(row => {
            const active = starFilter === row.stars;
            return (
              <Pressable
                key={row.stars}
                onPress={() => setStarFilter(prev => (prev === row.stars ? null : row.stars))}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                accessibilityLabel={tx('Filter {{n}}-star reviews ({{count}})', { n: row.stars, count: row.count })}
                style={({ pressed }) => [styles.distRow, active && styles.distRowOn, pressed && styles.pressed]}>
                <Row gap={3} style={styles.distStar}>
                  <T size={12} weight={700} color={active ? md3.primary : md3.onSurface} style={styles.tabular}>
                    {String(row.stars)}
                  </T>
                  <Star size={11} color={hh24Brand.amber} fill={hh24Brand.amber} strokeWidth={1.6} />
                </Row>
                <View style={styles.distTrack}>
                  <View
                    style={[
                      styles.distFill,
                      {
                        width: `${row.pct}%`,
                        backgroundColor: row.stars >= 4 ? colors.good : row.stars === 3 ? hh24Brand.amber : colors.bad,
                      },
                    ]}
                  />
                </View>
                <T size={12} weight={600} color={md3.onSurfaceVariant} style={[styles.distCount, styles.tabular]}>
                  {String(row.count)}
                </T>
              </Pressable>
            );
          })}
        </View>
      </Row>

      <View style={styles.statStrip}>
        <View style={styles.miniStat}>
          <T size={15} weight={800} color={md3.onSurface} style={styles.tabular}>
            {`${reviewStats.responseRatePct}%`}
          </T>
          <T size={11.5} color={md3.onSurfaceVariant}>
            {tx('Replied rate')}
          </T>
        </View>
        <View style={styles.miniDivider} />
        <View style={styles.miniStat}>
          <T size={15} weight={800} color={reviewStats.unansweredCount > 0 ? md3.primary : colors.good} style={styles.tabular}>
            {String(reviewStats.unansweredCount)}
          </T>
          <T size={11.5} color={md3.onSurfaceVariant}>
            {tx('Needs reply')}
          </T>
        </View>
        <View style={styles.miniDivider} />
        <View style={styles.miniStat}>
          <T size={15} weight={800} color={reviewStats.lowCount > 0 ? colors.bad : colors.good} style={styles.tabular}>
            {String(reviewStats.lowCount)}
          </T>
          <T size={11.5} color={md3.onSurfaceVariant}>
            {tx('1–3★ alerts')}
          </T>
        </View>
      </View>

      <Row gap={6} style={styles.privacyHint}>
        <ShieldCheck size={14} color={md3.onSurfaceVariant} />
        <T size={11.5} color={md3.onSurfaceVariant} style={styles.fill}>
          {tx('Patient names are shortened to protect privacy. Public replies can be posted once.')}
        </T>
      </Row>
    </View>
  );

  const reviewFiltersBar = (
    <View style={styles.filterBlock}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
        {[
          { id: 'all' as const, label: tx('All'), count: reviewStats.count },
          { id: 'unanswered' as const, label: tx('Needs reply'), count: reviewStats.unansweredCount },
          { id: 'low' as const, label: tx('1–3★'), count: reviewStats.lowCount },
          { id: 'replied' as const, label: tx('Replied'), count: reviewStats.repliedCount },
        ].map(chip => {
          const active = reviewFilter === chip.id;
          return (
            <Pressable
              key={chip.id}
              onPress={() => setReviewFilter(chip.id)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              style={({ pressed }) => [styles.filterChip, active && styles.filterChipOn, pressed && styles.pressed]}>
              <T size={12.5} weight={active ? 700 : 500} color={active ? md3.onSecondaryContainer : md3.onSurface}>
                {`${chip.label} (${chip.count})`}
              </T>
            </Pressable>
          );
        })}
      </ScrollView>

      <Row gap={8} style={styles.sortRow}>
        {starFilter !== null ? (
          <Pressable
            onPress={() => setStarFilter(null)}
            accessibilityRole="button"
            style={({ pressed }) => [styles.clearStarPill, pressed && styles.pressed]}>
            <T size={12} weight={700} color={md3.primary}>
              {tx('{{n}}★ only · Clear', { n: starFilter })}
            </T>
          </Pressable>
        ) : (
          <View style={styles.fill} />
        )}
        <Pressable
          onPress={() => setReviewSort(prev => (prev === 'newest' ? 'lowest' : 'newest'))}
          accessibilityRole="button"
          style={({ pressed }) => [styles.sortPill, pressed && styles.pressed]}>
          <T size={12} weight={600} color={md3.onSurface}>
            {reviewSort === 'newest' ? tx('Sort: Newest') : tx('Sort: Lowest first')}
          </T>
        </Pressable>
      </Row>
    </View>
  );

  const renderReviewCard = (rv: ReviewItem) => {
    const linkedBooking = bookingsById.get(rv.bookingId);
    const isComposing = activeReplyId === rv.id;
    const draft = drafts[rv.id] ?? '';
    const trimmed = draft.trim();
    const canPublish = trimmed.length >= 4;

    return (
      <View key={rv.id} style={styles.card}>
        <Row gap={10} style={styles.topAlign}>
          <View style={styles.avatarCircle}>
            <T size={12.5} weight={700} color={md3.onSecondaryContainer}>
              {rv.patient.replace(/[^A-Za-z]/g, '').slice(0, 2).toUpperCase() || 'PT'}
            </T>
          </View>
          <View style={styles.fill}>
            <Row gap={6} style={styles.wrapRow}>
              <T size={15} weight={700} color={md3.onSurface}>
                {rv.patient}
              </T>
              {rv.reportedReason ? (
                <View style={styles.flaggedPill}>
                  <T size={10.5} weight={700} color={colors.amber}>
                    {tx('Reported')}
                  </T>
                </View>
              ) : null}
            </Row>
            <Row gap={6} style={styles.wrapRow}>
              <T size={12} color={md3.onSurfaceVariant}>
                {rv.serviceLabel ? `${tx(rv.serviceLabel)} · ${rv.date}` : rv.date}
              </T>
              {linkedBooking ? (
                <Pressable
                  onPress={() => handleOpenBooking(rv.bookingId)}
                  accessibilityRole="button"
                  hitSlop={6}
                  style={styles.bookingLinkChip}>
                  <T size={11.5} weight={700} color={md3.primary} style={styles.tabular}>
                    {`#${rv.bookingId}`}
                  </T>
                  <ChevronRight size={12} color={md3.primary} />
                </Pressable>
              ) : (
                <T size={11.5} weight={600} color={md3.onSurfaceVariant} style={styles.tabular}>
                  {`#${rv.bookingId}`}
                </T>
              )}
            </Row>
          </View>
          <SentimentRating rating={rv.rating} />
        </Row>

        <T size={14} color={md3.onSurface} style={styles.commentText}>
          {rv.comment}
        </T>

        {rv.reply ? (
          <View style={styles.replyThread}>
            <Row gap={6}>
              <MessageSquare size={14} color={md3.primary} strokeWidth={2.1} />
              <T size={12} weight={700} color={md3.primary} style={styles.fill}>
                {rv.replyAt ? `${tx('Your public reply')} · ${rv.replyAt}` : tx('Your public reply')}
              </T>
            </Row>
            <T size={13.5} color={md3.onSurface}>
              {rv.reply}
            </T>
          </View>
        ) : isComposing ? (
          <View style={styles.composerBox}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.templateRow}>
              {REPLY_TEMPLATES.map(tpl => (
                <Pressable
                  key={tpl.id}
                  onPress={() => setDrafts(d => ({ ...d, [rv.id]: tx(tpl.text) }))}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.templateChip, pressed && styles.pressed]}>
                  <T size={12} weight={600} color={md3.onPrimaryContainer}>
                    {tx(tpl.label)}
                  </T>
                </Pressable>
              ))}
            </ScrollView>

            <TextInput
              value={draft}
              onChangeText={t => setDrafts(d => ({ ...d, [rv.id]: t.slice(0, REPLY_MAX_LEN) }))}
              placeholder={tx('Write a calm, helpful public reply…')}
              placeholderTextColor={md3.outline}
              accessibilityLabel={tx('Public reply to {{patient}} for booking {{id}}', {
                patient: rv.patient,
                id: rv.bookingId,
              })}
              multiline
              maxLength={REPLY_MAX_LEN}
              style={styles.textArea}
            />

            <Row gap={8}>
              <T size={11.5} color={md3.onSurfaceVariant} style={styles.fill}>
                {tx('One-time & public. Never share diagnosis or phone numbers.')}
              </T>
              <T size={11.5} weight={600} color={md3.onSurfaceVariant} style={styles.tabular}>
                {`${draft.length}/${REPLY_MAX_LEN}`}
              </T>
            </Row>

            <Row gap={8}>
              <Pressable
                onPress={() => setActiveReplyId(null)}
                accessibilityRole="button"
                style={({ pressed }) => [styles.secondaryPill, pressed && styles.pressed]}>
                <T size={13.5} weight={600} color={md3.onSurface}>
                  {tx('Cancel')}
                </T>
              </Pressable>
              <Pressable
                disabled={!canPublish}
                onPress={() => setPendingConfirm({ review: rv, text: trimmed })}
                accessibilityRole="button"
                accessibilityState={{ disabled: !canPublish }}
                style={({ pressed }) => [
                  styles.primaryPill,
                  !canPublish && styles.btnDisabled,
                  pressed && styles.pressed,
                ]}>
                <T size={13.5} weight={700} color={md3.onPrimary}>
                  {tx('Review & post')}
                </T>
              </Pressable>
            </Row>
          </View>
        ) : (
          <Row gap={10} style={styles.reviewFooter}>
            <Pressable
              onPress={() => setActiveReplyId(rv.id)}
              accessibilityRole="button"
              accessibilityLabel={tx('Reply to {{patient}}', { patient: rv.patient })}
              style={({ pressed }) => [styles.replyBtn, pressed && styles.pressed]}>
              <MessageSquare size={15} color={md3.onPrimaryContainer} strokeWidth={2.2} />
              <T size={13} weight={700} color={md3.onPrimaryContainer}>
                {tx('Reply')}
              </T>
            </Pressable>

            <View style={styles.fill} />

            {!rv.reportedReason ? (
              <Pressable
                onPress={() => {
                  setReportReason(REPORT_REASONS[0]!.id);
                  setReportTarget(rv);
                }}
                accessibilityRole="button"
                accessibilityLabel={tx('Report review by {{patient}}', { patient: rv.patient })}
                hitSlop={6}
                style={({ pressed }) => [styles.ghostBtn, pressed && styles.pressed]}>
                <T size={12.5} weight={600} color={md3.onSurfaceVariant}>
                  {tx('Report')}
                </T>
              </Pressable>
            ) : null}
          </Row>
        )}

        {rv.reply && !rv.reportedReason ? (
          <Row gap={8} style={styles.reviewFooterReplied}>
            <View style={styles.fill} />
            <Pressable
              onPress={() => {
                setReportReason(REPORT_REASONS[0]!.id);
                setReportTarget(rv);
              }}
              accessibilityRole="button"
              accessibilityLabel={tx('Report review by {{patient}}', { patient: rv.patient })}
              hitSlop={6}
              style={({ pressed }) => [styles.ghostBtn, pressed && styles.pressed]}>
              <T size={12} weight={600} color={md3.onSurfaceVariant}>
                {tx('Report')}
              </T>
            </Pressable>
          </Row>
        ) : null}
      </View>
    );
  };

  // ---------------------------------------------------------------- Sub-views: Disputes Tab

  const renderDisputeDetail = (ds: DisputeItem) => {
    const linkedBooking = bookingsById.get(ds.bookingId);
    const attachments = disputeAttachmentsOf(ds);
    const step = disputeStepOf(ds);
    const isOpen = ds.status === 'open';
    const isReview = ds.status === 'under_review';
    const isResolved = ds.status === 'resolved';
    const checks = disputeChecks[ds.id] ?? [];
    const replyText = disputeReplies[ds.id] ?? '';
    const errText = disputeError[ds.id];

    const statusBadge = isResolved
      ? { label: tx('Resolved'), bg: colors.greenTint, fg: colors.good }
      : isReview
      ? { label: tx('Under review'), bg: md3.primaryContainer, fg: md3.onPrimaryContainer }
      : { label: tx('Needs reply'), bg: colors.redTint, fg: dark ? '#FCA5A5' : colors.bad };

    return (
      <View key={ds.id} style={styles.card}>
        <Row gap={10} style={styles.topAlign}>
          <View style={styles.fill}>
            <Row gap={6} style={styles.wrapRow}>
              <T size={12} weight={700} color={md3.onSurfaceVariant} style={styles.tabular}>
                {ds.id}
              </T>
              {ds.dueBy && isOpen ? (
                <View style={styles.duePill}>
                  <Clock size={11} color={colors.amber} strokeWidth={2.2} />
                  <T size={11} weight={700} color={colors.amber}>
                    {tx('Reply by {{date}}', { date: ds.dueBy })}
                  </T>
                </View>
              ) : null}
            </Row>
            <T size={16} weight={700} color={md3.onSurface}>
              {ds.title}
            </T>
            <Row gap={6} style={styles.wrapRow}>
              {ds.raisedAt ? (
                <T size={12} color={md3.onSurfaceVariant}>
                  {tx('Raised {{date}}', { date: ds.raisedAt })}
                </T>
              ) : null}
              {linkedBooking ? (
                <Pressable
                  onPress={() => handleOpenBooking(ds.bookingId)}
                  accessibilityRole="button"
                  hitSlop={6}
                  style={styles.bookingLinkChip}>
                  <T size={11.5} weight={700} color={md3.primary} style={styles.tabular}>
                    {tx('Booking #{{id}}', { id: ds.bookingId })}
                  </T>
                  <ChevronRight size={12} color={md3.primary} />
                </Pressable>
              ) : (
                <T size={12} color={md3.onSurfaceVariant} style={styles.tabular}>
                  {tx('Booking #{{id}}', { id: ds.bookingId })}
                </T>
              )}
            </Row>
          </View>
          <View style={[styles.statusBadge, { backgroundColor: statusBadge.bg }]}>
            <T size={11.5} weight={700} color={statusBadge.fg}>
              {statusBadge.label}
            </T>
          </View>
        </Row>

        <DisputeTimeline step={step} />

        <View style={styles.reasonBox}>
          <T size={12} weight={700} color={md3.onSurfaceVariant}>
            {tx('Patient report')}
          </T>
          <T size={14} color={md3.onSurface}>
            {ds.reason}
          </T>
        </View>

        {/* Owner-only payout hold figure */}
        {isOwner ? (
          <View style={[styles.payoutStrip, isResolved && styles.payoutStripOk]}>
            <WalletIcon size={17} color={isResolved ? colors.good : colors.bad} strokeWidth={2.1} />
            <View style={styles.fill}>
              <T size={12} weight={600} color={md3.onSurfaceVariant}>
                {isResolved ? tx('Released to next payout batch') : tx('Held for this order only')}
              </T>
              <T size={16} weight={800} color={isResolved ? colors.good : colors.bad} style={styles.tabular}>
                {inr(ds.amount)}
              </T>
            </View>
            <Pressable onPress={() => router.push('/wallet')} accessibilityRole="button" hitSlop={6}>
              <T size={12.5} weight={700} color={md3.primary}>
                {tx('Wallet')}
              </T>
            </Pressable>
          </View>
        ) : (
          <Row gap={8} style={styles.roleNote}>
            <Lock size={14} color={md3.onSurfaceVariant} />
            <T size={12} color={md3.onSurfaceVariant} style={styles.fill}>
              {tx('Only the owner sees the held rupee amount. You can still submit visit timeline & evidence.')}
            </T>
          </Row>
        )}

        {/* Evidence Gallery ALWAYS persists after submission! */}
        <EvidenceStrip
          attachments={attachments}
          editable={isOpen}
          contextLabel={ds.id}
          onAdd={uri => handleAddAttachment(ds.id, uri)}
          onRemove={uri => handleRemoveAttachment(ds.id, uri)}
          onPreview={(uri, label) => setPreviewImage({ uri, label })}
        />

        {/* Proper status-driven state machine */}
        {isResolved ? (
          <View style={styles.resolvedBox}>
            <CheckCircle2 size={18} color={colors.good} strokeWidth={2.2} />
            <T size={13} color={colors.good} style={styles.fill}>
              {ds.resolutionNote ?? tx('Resolved. Any held payout moves to your next settlement batch.')}
            </T>
          </View>
        ) : isReview ? (
          <View style={styles.reviewBox}>
            <Row gap={8}>
              <Info size={16} color={md3.onPrimaryContainer} />
              <T size={13} weight={700} color={md3.onPrimaryContainer} style={styles.fill}>
                {ds.partnerReplyAt
                  ? tx('Submitted to Admin on {{date}}', { date: ds.partnerReplyAt })
                  : tx('Under Admin review')}
              </T>
            </Row>
            {ds.partnerReply ? (
              <T size={13.5} color={md3.onSurface}>
                {ds.partnerReply}
              </T>
            ) : null}
            {ds.checklist?.length ? (
              <T size={12} color={md3.onSurfaceVariant}>
                {`${tx('Checks confirmed')}: ${ds.checklist.join(' · ')}`}
              </T>
            ) : null}
            <View style={styles.demoBar}>
              <T size={12} weight={600} color={colors.amber} style={styles.fill}>
                {tx('Demo build: admin resolution runs in the live panel')}
              </T>
              <Pressable
                onPress={() => handleDemoResolve(ds)}
                accessibilityRole="button"
                style={({ pressed }) => [styles.demoBtn, pressed && styles.pressed]}>
                <T size={12} weight={700} color={colors.amber}>
                  {tx('Simulate resolved')}
                </T>
              </Pressable>
            </View>
          </View>
        ) : (
          <View style={styles.composerBox}>
            <T size={12.5} weight={700} color={md3.onSurfaceVariant}>
              {tx('Help support resolve this faster')}
            </T>
            <View style={styles.checkWrap}>
              {EVIDENCE_CHECKS.map(item => {
                const checked = checks.includes(item.id);
                return (
                  <Pressable
                    key={item.id}
                    onPress={() => toggleDisputeCheck(ds.id, item.id)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked }}
                    style={styles.checkRow}>
                    <View style={[styles.checkBox, checked && styles.checkBoxOn]}>
                      {checked ? <Check size={12} color={md3.onPrimary} strokeWidth={3} /> : null}
                    </View>
                    <T size={13} color={md3.onSurface} style={styles.fill}>
                      {tx(item.label)}
                    </T>
                  </Pressable>
                );
              })}
            </View>

            <TextInput
              value={replyText}
              onChangeText={t => {
                setDisputeReplies(d => ({ ...d, [ds.id]: t }));
                if (errText) setDisputeError(prev => ({ ...prev, [ds.id]: '' }));
              }}
              placeholder={tx('Share what happened, arrival time, OTP or call log…')}
              placeholderTextColor={md3.outline}
              accessibilityLabel={tx('Dispute response for {{id}}, booking {{booking}}', {
                id: ds.id,
                booking: ds.bookingId,
              })}
              multiline
              style={styles.textArea}
            />
            {errText ? (
              <T size={12} color={colors.bad} accessibilityLiveRegion="polite">
                {errText}
              </T>
            ) : null}

            <Pressable
              onPress={() => handleSubmitDispute(ds)}
              accessibilityRole="button"
              style={({ pressed }) => [styles.primaryPill, pressed && styles.pressed]}>
              <T size={14} weight={700} color={md3.onPrimary}>
                {tx('Submit response & evidence')}
              </T>
            </Pressable>
          </View>
        )}
      </View>
    );
  };

  const disputeSummaryCard = (
    <View style={styles.card}>
      <Row gap={10}>
        {isOwner ? (
          <View style={styles.fill}>
            <T size={12} weight={600} color={md3.onSurfaceVariant}>
              {tx('Total payout on hold')}
            </T>
            <T
              size={26}
              weight={800}
              color={disputeStats.heldAmount > 0 ? colors.bad : colors.good}
              style={styles.tabular}>
              {inr(disputeStats.heldAmount)}
            </T>
            <T size={12} color={md3.onSurfaceVariant}>
              {tx('Only the disputed order is held — other settlements run normally.')}
            </T>
          </View>
        ) : (
          <View style={styles.fill}>
            <T size={15} weight={700} color={md3.onSurface}>
              {tx('Dispute resolution desk')}
            </T>
            <T size={12.5} color={md3.onSurfaceVariant}>
              {tx('Help support verify timelines with clear evidence.')}
            </T>
          </View>
        )}
      </Row>

      <View style={styles.statStrip}>
        <View style={styles.miniStat}>
          <T size={16} weight={800} color={disputeStats.openCount > 0 ? colors.bad : md3.onSurface} style={styles.tabular}>
            {String(disputeStats.openCount)}
          </T>
          <T size={11.5} color={md3.onSurfaceVariant}>
            {tx('Needs reply')}
          </T>
        </View>
        <View style={styles.miniDivider} />
        <View style={styles.miniStat}>
          <T size={16} weight={800} color={md3.primary} style={styles.tabular}>
            {String(disputeStats.reviewCount)}
          </T>
          <T size={11.5} color={md3.onSurfaceVariant}>
            {tx('In review')}
          </T>
        </View>
        <View style={styles.miniDivider} />
        <View style={styles.miniStat}>
          <T size={16} weight={800} color={colors.good} style={styles.tabular}>
            {String(disputeStats.resolvedCount)}
          </T>
          <T size={11.5} color={md3.onSurfaceVariant}>
            {tx('Resolved')}
          </T>
        </View>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
        {[
          { id: 'all' as const, label: tx('All'), count: disputeStats.total },
          { id: 'open' as const, label: tx('Needs reply'), count: disputeStats.openCount },
          { id: 'under_review' as const, label: tx('Under review'), count: disputeStats.reviewCount },
          { id: 'resolved' as const, label: tx('Resolved'), count: disputeStats.resolvedCount },
        ].map(chip => {
          const active = disputeFilter === chip.id;
          return (
            <Pressable
              key={chip.id}
              onPress={() => setDisputeFilter(chip.id)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              style={({ pressed }) => [styles.filterChip, active && styles.filterChipOn, pressed && styles.pressed]}>
              <T size={12.5} weight={active ? 700 : 500} color={active ? md3.onSecondaryContainer : md3.onSurface}>
                {`${chip.label} (${chip.count})`}
              </T>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );

  const disputeEmptyCard = (
    <View style={styles.stack}>
      <View style={styles.emptyCard}>
        <ShieldCheck size={34} color={colors.good} strokeWidth={1.8} />
        <T size={17} weight={700} color={md3.onSurface}>
          {disputes.length === 0 ? tx('No open disputes') : tx('No disputes in this filter')}
        </T>
        <T size={13} color={md3.onSurfaceVariant} style={styles.center}>
          {disputes.length === 0
            ? tx('All eligible payouts are clear for your next T+2 settlement batch.')
            : tx('Clear the filter to see your other cases.')}
        </T>
        {disputes.length > 0 ? (
          <Pressable
            onPress={() => setDisputeFilter('all')}
            accessibilityRole="button"
            style={({ pressed }) => [styles.secondaryPill, pressed && styles.pressed]}>
            <T size={13} weight={700} color={md3.primary}>
              {tx('Show all disputes')}
            </T>
          </Pressable>
        ) : null}
      </View>

      {disputes.length === 0 ? (
        <View style={styles.demoBar}>
          <T size={12} weight={600} color={colors.amber} style={styles.fill}>
            {tx('Demo build: load a sample case to test evidence upload')}
          </T>
          <Pressable
            onPress={() => {
              set(() => ({ disputes: defaultDisputes }));
              setSelectedDisputeId(defaultDisputes[0]!.id);
            }}
            accessibilityRole="button"
            style={({ pressed }) => [styles.demoBtn, pressed && styles.pressed]}>
            <T size={12} weight={700} color={colors.amber}>
              {tx('Preview sample')}
            </T>
          </Pressable>
        </View>
      ) : null}
    </View>
  );

  const activeDesktopDispute =
    visibleDisputes.find(d => d.id === selectedDisputeId) ?? visibleDisputes[0];

  const page = (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.page}>
      <PageBar />

      {/* Minimal airy top app bar matching Promotions & Insights */}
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
                {tx('Reviews & disputes')}
              </T>
              <T size={12} color={md3.onSurfaceVariant} numberOfLines={1}>
                {headerSubtitle}
              </T>
            </View>
          </Row>

          <View style={styles.underlineBar} accessibilityRole="tablist">
            {[
              {
                id: 'reviews' as const,
                label: reviewStats.count ? `${tx('Reviews')} (${reviewStats.count})` : tx('Reviews'),
                badge: 0,
              },
              {
                id: 'disputes' as const,
                label: tx('Disputes'),
                badge: disputeStats.openCount,
              },
            ].map(item => {
              const active = tab === item.id;
              return (
                <Pressable
                  key={item.id}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                  onPress={() => setTab(item.id)}
                  style={styles.underlineTab}>
                  <Row gap={6}>
                    <T size={14} weight={active ? 700 : 500} color={active ? md3.primary : md3.onSurfaceVariant}>
                      {item.label}
                    </T>
                    {item.badge > 0 ? (
                      <View style={styles.tabBadge}>
                        <T size={10.5} weight={700} color={colors.white} style={styles.tabular}>
                          {String(item.badge)}
                        </T>
                      </View>
                    ) : null}
                  </Row>
                  {active ? <View style={styles.underlineIndicator} /> : null}
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>

      <ScrollView
        style={styles.fill}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, 24) + 16 },
        ]}
        showsVerticalScrollIndicator={false}>
        <View style={[wrapStyle, styles.stack]}>
          {/* REVIEWS TAB */}
          {tab === 'reviews' ? (
            <>
              {disputeStats.openCount > 0 ? (
                <Pressable
                  onPress={() => setTab('disputes')}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.urgentBanner, pressed && styles.pressed]}>
                  <CircleAlert size={18} color={dark ? '#FCA5A5' : colors.bad} strokeWidth={2.2} />
                  <T size={13} weight={700} color={dark ? '#FCA5A5' : colors.bad} style={styles.fill}>
                    {tx('{{n}} open dispute holding payout', { n: disputeStats.openCount })}
                  </T>
                  <T size={12.5} weight={700} color={dark ? '#FCA5A5' : colors.bad}>
                    {tx('Review now')}
                  </T>
                </Pressable>
              ) : null}

              {isExpanded ? (
                <View style={styles.twoCol}>
                  <View style={styles.sideCol}>
                    {ratingSummaryCard}
                    {reviewFiltersBar}
                  </View>
                  <View style={styles.mainCol}>
                    {visibleReviews.length > 0 ? (
                      visibleReviews.map(renderReviewCard)
                    ) : (
                      <View style={styles.emptyCard}>
                        <Star size={32} color={md3.outline} strokeWidth={1.7} />
                        <T size={16.5} weight={700} color={md3.onSurface}>
                          {reviews.length === 0 ? tx('No reviews yet') : tx('No matching reviews')}
                        </T>
                        <T size={13} color={md3.onSurfaceVariant} style={styles.center}>
                          {reviews.length === 0
                            ? tx('Patient ratings appear here once visits and orders complete.')
                            : tx('Try clearing the active filter or star rating selection.')}
                        </T>
                        {reviews.length > 0 ? (
                          <Pressable
                            onPress={() => {
                              setReviewFilter('all');
                              setStarFilter(null);
                            }}
                            accessibilityRole="button"
                            style={({ pressed }) => [styles.secondaryPill, pressed && styles.pressed]}>
                            <T size={13} weight={700} color={md3.primary}>
                              {tx('Clear filters')}
                            </T>
                          </Pressable>
                        ) : null}
                      </View>
                    )}
                  </View>
                </View>
              ) : (
                <View style={styles.stack}>
                  {ratingSummaryCard}
                  {reviewFiltersBar}
                  {visibleReviews.length > 0 ? (
                    visibleReviews.map(renderReviewCard)
                  ) : (
                    <View style={styles.emptyCard}>
                      <Star size={32} color={md3.outline} strokeWidth={1.7} />
                      <T size={16.5} weight={700} color={md3.onSurface}>
                        {reviews.length === 0 ? tx('No reviews yet') : tx('No matching reviews')}
                      </T>
                      <T size={13} color={md3.onSurfaceVariant} style={styles.center}>
                        {reviews.length === 0
                          ? tx('Patient ratings appear here once visits and orders complete.')
                          : tx('Try clearing the active filter or star rating selection.')}
                      </T>
                      {reviews.length > 0 ? (
                        <Pressable
                          onPress={() => {
                            setReviewFilter('all');
                            setStarFilter(null);
                          }}
                          accessibilityRole="button"
                          style={({ pressed }) => [styles.secondaryPill, pressed && styles.pressed]}>
                          <T size={13} weight={700} color={md3.primary}>
                            {tx('Clear filters')}
                          </T>
                        </Pressable>
                      ) : null}
                    </View>
                  )}
                </View>
              )}
            </>
          ) : null}

          {/* DISPUTES TAB */}
          {tab === 'disputes' ? (
            isExpanded && visibleDisputes.length > 0 ? (
              <View style={styles.stack}>
                {disputeSummaryCard}
                <View style={styles.twoCol}>
                  <View style={styles.sideCol}>
                    {visibleDisputes.map(ds => {
                      const active = ds.id === activeDesktopDispute?.id;
                      const badgeTone =
                        ds.status === 'resolved'
                          ? colors.good
                          : ds.status === 'under_review'
                          ? md3.primary
                          : colors.bad;
                      return (
                        <Pressable
                          key={ds.id}
                          onPress={() => setSelectedDisputeId(ds.id)}
                          accessibilityRole="button"
                          accessibilityState={{ selected: active }}
                          style={({ pressed }) => [
                            styles.queueCard,
                            active && styles.queueCardOn,
                            pressed && styles.pressed,
                          ]}>
                          <Row gap={8}>
                            <T size={12} weight={700} color={md3.onSurfaceVariant} style={styles.tabular}>
                              {ds.id}
                            </T>
                            <View style={styles.fill} />
                            <T size={11.5} weight={700} color={badgeTone}>
                              {tx(
                                ds.status === 'resolved'
                                  ? 'Resolved'
                                  : ds.status === 'under_review'
                                  ? 'Under review'
                                  : 'Needs reply',
                              )}
                            </T>
                          </Row>
                          <T size={14.5} weight={700} color={md3.onSurface} numberOfLines={2}>
                            {ds.title}
                          </T>
                          <Row gap={8}>
                            <T size={12} color={md3.onSurfaceVariant} style={styles.fill}>
                              {tx('Booking #{{id}}', { id: ds.bookingId })}
                            </T>
                            {isOwner ? (
                              <T size={13} weight={800} color={md3.onSurface} style={styles.tabular}>
                                {inr(ds.amount)}
                              </T>
                            ) : null}
                          </Row>
                        </Pressable>
                      );
                    })}
                  </View>
                  <View style={styles.mainCol}>
                    {activeDesktopDispute ? renderDisputeDetail(activeDesktopDispute) : null}
                  </View>
                </View>
              </View>
            ) : (
              <View style={styles.stack}>
                {disputeSummaryCard}
                {visibleDisputes.length > 0 ? visibleDisputes.map(renderDisputeDetail) : disputeEmptyCard}
              </View>
            )
          ) : null}
        </View>
      </ScrollView>

      {/* One-Time Public Reply Confirmation Modal */}
      <Modal
        visible={!!pendingConfirm}
        transparent
        animationType="fade"
        onRequestClose={() => setPendingConfirm(null)}>
        <View style={styles.modalBackdrop}>
          <Pressable style={styles.modalDismiss} onPress={() => setPendingConfirm(null)} />
          <View style={styles.dialogCard}>
            <Row gap={10}>
              <View style={styles.warnIconBox}>
                <Info size={20} color={md3.onPrimaryContainer} />
              </View>
              <View style={styles.fill}>
                <T size={17} weight={700} color={md3.onSurface} accessibilityRole="header">
                  {tx('Post public reply?')}
                </T>
                <T size={12.5} color={md3.onSurfaceVariant}>
                  {tx('This reply is permanent and cannot be edited or deleted.')}
                </T>
              </View>
            </Row>

            <View style={styles.previewQuote}>
              <T size={13.5} color={md3.onSurface}>
                {pendingConfirm?.text}
              </T>
            </View>

            <T size={12} color={md3.onSurfaceVariant}>
              {tx('Confirm that no phone number, diagnosis, or prescription detail is included.')}
            </T>

            <Row gap={10}>
              <Pressable
                onPress={() => setPendingConfirm(null)}
                accessibilityRole="button"
                style={({ pressed }) => [styles.secondaryPill, pressed && styles.pressed]}>
                <T size={14} weight={600} color={md3.onSurface}>
                  {tx('Keep editing')}
                </T>
              </Pressable>
              <Pressable
                onPress={handlePublishConfirmed}
                accessibilityRole="button"
                style={({ pressed }) => [styles.primaryPill, pressed && styles.pressed]}>
                <T size={14} weight={700} color={md3.onPrimary}>
                  {tx('Post permanently')}
                </T>
              </Pressable>
            </Row>
          </View>
        </View>
      </Modal>

      {/* Report Review Modal */}
      <Modal
        visible={!!reportTarget}
        transparent
        animationType="fade"
        onRequestClose={() => setReportTarget(null)}>
        <View style={styles.modalBackdrop}>
          <Pressable style={styles.modalDismiss} onPress={() => setReportTarget(null)} />
          <View style={styles.dialogCard}>
            <Row gap={10}>
              <View style={styles.fill}>
                <T size={17} weight={700} color={md3.onSurface} accessibilityRole="header">
                  {tx('Report review')}
                </T>
                <T size={12.5} color={md3.onSurfaceVariant}>
                  {reportTarget ? `${reportTarget.patient} · #${reportTarget.bookingId}` : ''}
                </T>
              </View>
              <Pressable onPress={() => setReportTarget(null)} accessibilityRole="button" accessibilityLabel={tx('Close')}>
                <X size={20} color={md3.onSurface} />
              </Pressable>
            </Row>

            <View style={styles.reasonList}>
              {REPORT_REASONS.map(opt => {
                const selected = reportReason === opt.id;
                return (
                  <Pressable
                    key={opt.id}
                    onPress={() => setReportReason(opt.id)}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: selected }}
                    style={({ pressed }) => [
                      styles.reportOption,
                      selected && styles.reportOptionOn,
                      pressed && styles.pressed,
                    ]}>
                    <View style={styles.fill}>
                      <T size={13.5} weight={700} color={md3.onSurface}>
                        {tx(opt.label)}
                      </T>
                      <T size={12} color={md3.onSurfaceVariant}>
                        {tx(opt.detail)}
                      </T>
                    </View>
                    <View style={[styles.radioDot, selected && styles.radioDotOn]} />
                  </Pressable>
                );
              })}
            </View>

            <Row gap={10}>
              <Pressable
                onPress={() => setReportTarget(null)}
                accessibilityRole="button"
                style={({ pressed }) => [styles.secondaryPill, pressed && styles.pressed]}>
                <T size={14} weight={600} color={md3.onSurface}>
                  {tx('Cancel')}
                </T>
              </Pressable>
              <Pressable
                onPress={handleSubmitReport}
                accessibilityRole="button"
                style={({ pressed }) => [styles.primaryPill, pressed && styles.pressed]}>
                <T size={14} weight={700} color={md3.onPrimary}>
                  {tx('Submit report')}
                </T>
              </Pressable>
            </Row>
          </View>
        </View>
      </Modal>

      {/* Full-Screen Evidence Image Preview Modal */}
      <Modal
        visible={!!previewImage}
        transparent
        animationType="fade"
        onRequestClose={() => setPreviewImage(null)}>
        <View style={styles.viewerBackdrop}>
          <Row style={[styles.viewerTop, { paddingTop: Math.max(insets.top, 16) }]}>
            <T size={15} weight={700} color={colors.white} style={styles.fill}>
              {previewImage?.label ?? tx('Evidence preview')}
            </T>
            <Pressable
              onPress={() => setPreviewImage(null)}
              accessibilityRole="button"
              accessibilityLabel={tx('Close preview')}
              style={styles.viewerClose}>
              <X size={20} color={colors.white} />
            </Pressable>
          </Row>
          {previewImage ? (
            <Image source={{ uri: previewImage.uri }} style={styles.viewerImg} resizeMode="contain" />
          ) : null}
          <Row style={[styles.viewerBottom, { paddingBottom: Math.max(insets.bottom, 20) }]}>
            <Pressable
              onPress={() => setPreviewImage(null)}
              accessibilityRole="button"
              style={styles.viewerDoneBtn}>
              <T size={14} weight={700} color={md3.onSurface}>
                {tx('Done')}
              </T>
            </Pressable>
          </Row>
        </View>
      </Modal>
    </KeyboardAvoidingView>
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
  center: { textAlign: 'center' },
  topAlign: { alignItems: 'flex-start' },
  wrapRow: { flexWrap: 'wrap', alignItems: 'center' },
  pressed: { opacity: 0.82, transform: [{ scale: 0.985 }] },
  btnDisabled: { opacity: 0.4 },
  deskShell: { flex: 1, flexDirection: 'row', backgroundColor: md3.surface },
  deskWrap: { width: '100%', maxWidth: md3Breakpoints.maxContentWidth, alignSelf: 'center' },
  page: { flex: 1, backgroundColor: md3.surface },

  // Header & underline tabs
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
  underlineBar: { flexDirection: 'row', gap: 24, marginTop: 6 },
  underlineTab: { paddingVertical: 12, position: 'relative' },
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
  tabBadge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.bad,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },

  scrollContent: { paddingHorizontal: md3Space.md, paddingTop: md3Space.md },
  stack: { gap: 14 },
  twoCol: { flexDirection: 'row', gap: 14, alignItems: 'flex-start' },
  sideCol: { flex: 0.92, minWidth: 270, maxWidth: 360, gap: 12 },
  mainCol: { flex: 1.5, minWidth: 0, gap: 12 },

  urgentBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.redTint,
    borderRadius: md3Shape.large,
    borderCurve: 'continuous',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },

  card: {
    backgroundColor: md3.surfaceContainerLowest,
    borderRadius: md3Shape.large,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: md3.outlineVariant,
    padding: md3Space.md,
    gap: 12,
  },

  // Rating summary card
  sumTop: { alignItems: 'center' },
  sumBigCol: { alignItems: 'center', gap: 3, minWidth: 74 },
  distRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 4,
    paddingHorizontal: 6,
    borderRadius: md3Shape.small,
  },
  distRowOn: { backgroundColor: md3.primaryContainer },
  distStar: { width: 28, alignItems: 'center' },
  distTrack: {
    flex: 1,
    height: 8,
    borderRadius: md3Shape.full,
    backgroundColor: md3.surfaceContainerHighest,
    overflow: 'hidden',
  },
  distFill: { height: '100%', borderRadius: md3Shape.full },
  distCount: { width: 20, textAlign: 'right' },
  statStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: md3.surfaceContainerLow,
    borderRadius: md3Shape.medium,
    paddingVertical: 10,
  },
  miniStat: { flex: 1, alignItems: 'center', gap: 2 },
  miniDivider: { width: 1, height: 28, backgroundColor: md3.outlineVariant },
  privacyHint: { alignItems: 'center' },

  // Filters
  filterBlock: { gap: 8 },
  chipRow: { gap: 8, paddingVertical: 2 },
  filterChip: {
    minHeight: 36,
    paddingHorizontal: 13,
    borderRadius: md3Shape.full,
    borderWidth: 1,
    borderColor: md3.outlineVariant,
    backgroundColor: md3.surfaceContainerLowest,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterChipOn: {
    backgroundColor: md3.secondaryContainer,
    borderColor: md3.secondaryContainer,
  },
  sortRow: { alignItems: 'center' },
  clearStarPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: md3Shape.full,
    backgroundColor: md3.primaryContainer,
  },
  sortPill: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: md3Shape.full,
    backgroundColor: md3.surfaceContainerLow,
  },

  // Review Card
  avatarCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: md3.secondaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ratingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: md3Shape.full,
  },
  bookingLinkChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: md3.primaryContainer,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: md3Shape.full,
  },
  flaggedPill: {
    backgroundColor: colors.amberTint,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: md3Shape.full,
  },
  commentText: { lineHeight: 21 },
  replyThread: {
    borderLeftWidth: 3,
    borderLeftColor: md3.primary,
    backgroundColor: md3.surfaceContainerLow,
    borderTopRightRadius: md3Shape.medium,
    borderBottomRightRadius: md3Shape.medium,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 4,
  },
  reviewFooter: { alignItems: 'center' },
  reviewFooterReplied: { marginTop: -4 },
  replyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: md3Shape.full,
    backgroundColor: md3.primaryContainer,
  },
  ghostBtn: { minHeight: 36, paddingHorizontal: 10, justifyContent: 'center' },

  // Composer
  composerBox: {
    backgroundColor: md3.surfaceContainerLow,
    borderRadius: md3Shape.medium,
    padding: 12,
    gap: 10,
  },
  templateRow: { gap: 8 },
  templateChip: {
    minHeight: 32,
    paddingHorizontal: 11,
    borderRadius: md3Shape.full,
    backgroundColor: md3.primaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textArea: {
    minHeight: 88,
    backgroundColor: md3.surfaceContainerLowest,
    borderRadius: md3Shape.medium,
    borderWidth: 1,
    borderColor: md3.outlineVariant,
    padding: 12,
    fontFamily: font[400],
    fontSize: 14,
    color: md3.onSurface,
    textAlignVertical: 'top',
  },
  primaryPill: {
    flex: 1,
    minHeight: 44,
    borderRadius: md3Shape.full,
    backgroundColor: md3.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  secondaryPill: {
    minHeight: 44,
    borderRadius: md3Shape.full,
    borderWidth: 1,
    borderColor: md3.outlineVariant,
    backgroundColor: md3.surfaceContainerLowest,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },

  // Disputes
  queueCard: {
    backgroundColor: md3.surfaceContainerLowest,
    borderRadius: md3Shape.large,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: md3.outlineVariant,
    padding: 14,
    gap: 6,
  },
  queueCardOn: {
    borderColor: md3.primary,
    backgroundColor: md3.primaryContainer,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: md3Shape.full,
  },
  duePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.amberTint,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: md3Shape.full,
  },
  timelineWrap: { flexDirection: 'row', alignItems: 'flex-start', paddingVertical: 4 },
  tNode: { alignItems: 'center', gap: 4, width: 64 },
  tDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: md3.surfaceContainerHighest,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tDotActive: { backgroundColor: md3.primary },
  tDotDone: { backgroundColor: colors.good },
  tLine: { flex: 1, height: 2, backgroundColor: md3.outlineVariant, marginTop: 10 },
  tLineOn: { backgroundColor: colors.good },
  reasonBox: {
    backgroundColor: md3.surfaceContainerLow,
    borderRadius: md3Shape.medium,
    padding: 12,
    gap: 3,
  },
  payoutStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.redTint,
    borderRadius: md3Shape.medium,
    padding: 12,
  },
  payoutStripOk: { backgroundColor: colors.greenTint },
  roleNote: {
    backgroundColor: md3.surfaceContainerLow,
    borderRadius: md3Shape.medium,
    padding: 10,
    alignItems: 'center',
  },
  evWrap: { gap: 8 },
  evRow: { gap: 10 },
  evThumbCard: { position: 'relative' },
  evThumbImg: {
    width: 82,
    height: 82,
    borderRadius: md3Shape.medium,
    backgroundColor: md3.surfaceContainerHighest,
  },
  evRemoveBtn: {
    position: 'absolute',
    top: -4,
    right: -4,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.bad,
    alignItems: 'center',
    justifyContent: 'center',
  },
  evRemoveBtnDark: { backgroundColor: '#DC2626' },
  evAddBtn: {
    flex: 1,
    minHeight: 44,
    flexDirection: 'row',
    gap: 6,
    borderRadius: md3Shape.full,
    borderWidth: 1,
    borderColor: md3.outlineVariant,
    backgroundColor: md3.surfaceContainerLowest,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkWrap: { gap: 6 },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 36 },
  checkBox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: md3.outline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkBoxOn: { backgroundColor: md3.primary, borderColor: md3.primary },
  resolvedBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.greenTint,
    borderRadius: md3Shape.medium,
    padding: 12,
  },
  reviewBox: {
    backgroundColor: md3.primaryContainer,
    borderRadius: md3Shape.medium,
    padding: 12,
    gap: 8,
  },
  demoBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: md3Shape.medium,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.amber,
    backgroundColor: colors.amberTint,
  },
  demoBtn: {
    minHeight: 34,
    paddingHorizontal: 11,
    borderRadius: md3Shape.full,
    borderWidth: 1,
    borderColor: colors.amber,
    alignItems: 'center',
    justifyContent: 'center',
  },

  emptyCard: {
    backgroundColor: md3.surfaceContainerLowest,
    borderRadius: md3Shape.large,
    borderWidth: 1,
    borderColor: md3.outlineVariant,
    padding: md3Space.xl,
    alignItems: 'center',
    gap: 10,
  },

  // Modals
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: md3Space.lg,
  },
  modalDismiss: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  dialogCard: {
    width: '100%',
    maxWidth: 440,
    backgroundColor: md3.surfaceContainerLowest,
    borderRadius: md3Shape.extraLarge,
    borderCurve: 'continuous',
    padding: md3Space.lg,
    gap: md3Space.md,
  },
  warnIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: md3.primaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewQuote: {
    backgroundColor: md3.surfaceContainerLow,
    borderRadius: md3Shape.medium,
    padding: 12,
    borderLeftWidth: 3,
    borderLeftColor: md3.primary,
  },
  reasonList: { gap: 8 },
  reportOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: md3Shape.medium,
    borderWidth: 1,
    borderColor: md3.outlineVariant,
    backgroundColor: md3.surfaceContainerLow,
  },
  reportOptionOn: {
    borderColor: md3.primary,
    backgroundColor: md3.primaryContainer,
  },
  radioDot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: md3.outline,
  },
  radioDotOn: {
    borderColor: md3.primary,
    borderWidth: 5,
  },

  // Fullscreen image viewer
  viewerBackdrop: { flex: 1, backgroundColor: '#000000' },
  viewerTop: { paddingHorizontal: 16, paddingBottom: 12, alignItems: 'center' },
  viewerClose: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewerImg: { flex: 1, width: '100%' },
  viewerBottom: { paddingHorizontal: 16, justifyContent: 'center' },
  viewerDoneBtn: {
    minHeight: 46,
    minWidth: 140,
    borderRadius: md3Shape.full,
    backgroundColor: md3.surfaceContainerLowest,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
}));
