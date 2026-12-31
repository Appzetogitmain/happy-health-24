import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  FlatList,
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  TextInput,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTx } from '@shared/i18n';
import { colors, font, isDark, radius, space, themed } from '@shared/theme';
import { serviceImages } from '@shared/images';
import {
  Button,
  Chip,
  Divider,
  Field,
  IconButton,
  Note,
  Row,
  Section,
  SectionTitle,
  ServiceImage,
  T,
  Tag,
  Toggle,
} from '@shared/components/ui';
import {
  Bar,
  Card,
  Empty,
  Face,
  IconBox,
  KV,
  Radio,
  SearchBox,
  SearchStrip,
  Segments,
  Steps,
  Total,
} from '@shared/components/blocks';
import { PageBar } from '@shared/components/PageBar';
import { ROUTE, SampleMap } from '@shared/components/SampleMap';
import { notify } from '@shared/components/Toast';
import { inr } from '@core/rules';
import {
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  Ban,
  Bell,
  Camera,
  ChevronRight,
  Clock,
  FileText,
  IndianRupee,
  Languages,
  MapPin,
  MessageCircle,
  Navigation2,
  Palmtree,
  Phone,
  Search,
  Siren,
  Sliders,
  User,
  Video,
  X,
} from '../../components/icons';
import {
  bookingStatusMeta,
  complianceSummary,
  DarkStatusBar,
  DashboardContent,
  DemoBanner,
  HandshakeCode,
  LivePill,
  NavbarBgPattern,
  PartnerScreen,
  PartnerTabHeader,
  PartnerTopBar,
  PhotoDropzone,
  useIsDesktop,
  WorkImage,
  workMeta,
} from '../../components/PartnerUI';
import { advance, flows, stepOf, type Booking } from '../../engines/flow';
import { settle } from '../../engines/money';
import {
  activeHoliday,
  decimalOnly,
  digitsOnly,
  fareInputsOk,
  fareOf,
  holidayError,
  MAX_DELIVERY_MINUTES,
  MAX_ITEM_PRICE,
  MAX_TRIP_KM,
  overCashLimit,
  quoteOk,
  rxBlocks,
  typeDate,
} from '../../engines/checks';
import { isMobileApiConfigured } from '@core/api';
import { LivePartnerBookingDetail, LivePartnerBookings } from './LivePartnerBookings';
import { categories, RELEASE_1_CATEGORIES, type CategoryId } from '../../categories/registry';
import { chooseCategory, listingHidden, openDisputesCount, useStore } from '../../lib/store';
import { hh24Brand, md3, md3Elevation, md3Shape, md3Space, md3Type } from '../../theme/md3';
import { PracticeInsightsPreview } from '../insights/Charts';
import { buildInsightsSnapshot } from '../insights/data';

const REJECT_REASONS = ['Out of stock', 'Too busy right now', 'Closed today', 'Cannot serve location'];

function initialsOf(label: string) {
  return label
    .replace(/[^A-Za-z\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(w => w[0]?.toUpperCase() ?? '')
    .join('') || 'P';
}

function avatarToneFor(id: string) {
  const sum = id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const tones = [
    { bg: '#DCEEF4', fg: '#176B87' }, // Trust Blue tint
    { bg: '#FDF0DA', fg: '#8A5300' }, // Warm Amber tint
    { bg: '#E4F3F2', fg: '#114A47' }, // Aqua tint
    { bg: '#FFECE9', fg: '#9A2E20' }, // Coral tint
  ];
  return tones[sum % tones.length]!;
}

// ---------------------------------------------------------------- shared booking card

type BookingCardProps = {
  id: string;
  work: Booking['work'];
  status: Booking['status'];
  step: number;
  title: string;
  detail: string;
  when: string;
  amount: number;
  beneficiary?: string;
  paymentMode?: Booking['paymentMode'];
  distanceKm?: number;
  disputed?: boolean;
  rejectReason?: string;
  nextStepTitle?: string;
  hidden?: boolean;
  onOpen: (id: string) => void;
  onAccept?: (id: string) => void;
  onDecline?: (id: string) => void;
};

const BookingCard = memo(function BookingCard({
  id,
  work,
  status,
  step,
  title,
  detail,
  when,
  amount,
  beneficiary,
  paymentMode,
  distanceKm,
  disputed,
  rejectReason,
  nextStepTitle,
  hidden,
  onOpen,
  onAccept,
  onDecline,
}: BookingCardProps) {
  const tx = useTx();
  const statusMeta = bookingStatusMeta[status];
  const totalSteps = flows[work].length;
  const progress = status === 'active' ? Math.round((step / totalSteps) * 100) : 0;
  const handleOpen = useCallback(() => onOpen(id), [id, onOpen]);
  const handleAccept = useCallback(() => onAccept?.(id), [id, onAccept]);
  const handleDecline = useCallback(() => onDecline?.(id), [id, onDecline]);

  const avatarTone = avatarToneFor(id);

  return (
    <View style={styles.apptCard}>
      {/* Keep action buttons outside this Pressable so web doesn't nest <button> inside <button>. */}
      <Pressable
        onPress={handleOpen}
        accessibilityRole="button"
        style={({ pressed }) => [styles.apptBody, pressed && styles.cardPressed]}>
        <Row style={styles.topAlign} gap={12}>
          <View style={[styles.apptAvatar, { backgroundColor: avatarTone.bg }]}>
            <T size={13.5} weight={700} color={avatarTone.fg}>
              {initialsOf(title)}
            </T>
          </View>
          <View style={styles.fill}>
            <Row gap={8}>
              <T size={15} weight={600} color={md3.onSurface} style={styles.fill} numberOfLines={2}>
                {title}
              </T>
              <Tag text={tx(statusMeta.label)} tone={statusMeta.tone} />
            </Row>
            <T size={13} color={md3.onSurfaceVariant} numberOfLines={2} style={styles.apptDetail}>
              {detail}
            </T>
            <Row gap={8} style={styles.metaLine}>
              <Row gap={4} style={styles.shrink}>
                <Clock size={12.5} color={md3.primary} strokeWidth={2} />
                <T size={12.5} weight={500} color={md3.onSurface} numberOfLines={1}>
                  {when}
                </T>
              </Row>
              {amount > 0 ? (
                <T size={13.5} weight={700} color={md3.primary} style={[styles.amountRight, styles.tabular]}>
                  {inr(amount)}
                </T>
              ) : status === 'declined' ? null : (
                <T size={12.5} weight={600} color={md3.primary} style={styles.amountRight}>
                  {tx('Quote')}
                </T>
              )}
            </Row>
            {beneficiary || paymentMode || distanceKm ? (
              <Row gap={6} style={styles.badgeStrip}>
                {beneficiary ? <Tag tone="plain" text={tx(beneficiary)} /> : null}
                {paymentMode ? <Tag tone={paymentMode === 'Online' ? 'ok' : 'warn'} text={paymentMode === 'Online' ? tx('Online') : tx('COD')} /> : null}
                {distanceKm ? <Tag tone="plain" text={`${distanceKm} km`} /> : null}
              </Row>
            ) : null}
          </View>
        </Row>

        {disputed ? <Note tone="bad" text={tx('Payment on hold: customer dispute')} /> : null}
        {rejectReason ? <Note tone="bad" text={tx('Reason: {{reason}}', { reason: tx(rejectReason) })} /> : null}

        {status === 'active' && nextStepTitle ? (
          <View style={styles.stepMeter}>
            <Row>
              <T size={12.5} weight={600} color={md3.primary} style={styles.fill} numberOfLines={1}>
                {tx('Next: {{step}}', { step: tx(nextStepTitle) })}
              </T>
              <T size={12} weight={600} color={md3.onSurfaceVariant} style={styles.tabular}>
                {`${step + 1}/${totalSteps}`}
              </T>
            </Row>
            <Bar percent={Math.max(10, progress)} color={hh24Brand.aqua} />
          </View>
        ) : null}
      </Pressable>

      {status === 'new' && onAccept && onDecline ? (
        <Row gap={8} style={styles.apptActions}>
          <Button small kind="softDanger" title={tx('Decline')} onPress={handleDecline} style={styles.fill} />
          <Button small title={tx('Accept')} disabled={hidden} onPress={handleAccept} style={styles.fill} />
        </Row>
      ) : status === 'active' ? (
        <Button small kind="soft" title={tx('Continue step')} onPress={handleOpen} />
      ) : null}
    </View>
  );
});

// ---------------------------------------------------------------- animated urgent beacon icon

const UrgentBeacon = memo(function UrgentBeacon() {
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(pulse, {
        toValue: 1,
        duration: 1400,
        easing: Easing.out(Easing.ease),
        useNativeDriver: Platform.OS !== 'web',
      }),
    );
    loop.start();
    return () => {
      loop.stop();
      pulse.setValue(0);
    };
  }, [pulse]);

  const ringScale = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.88, 1.42] });
  const ringOpacity = pulse.interpolate({ inputRange: [0, 0.7, 1], outputRange: [0.48, 0.14, 0] });
  const iconScale = pulse.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 1.12, 1] });

  return (
    <View style={styles.urgentBeaconBox}>
      <Animated.View
        pointerEvents="none"
        style={[
          styles.urgentRing,
          { opacity: ringOpacity, transform: [{ scale: ringScale }] },
        ]}
      />
      <Animated.View style={[styles.urgentCore, { transform: [{ scale: iconScale }] }]}>
        <Siren size={24} color={colors.white} strokeWidth={2.3} />
      </Animated.View>
    </View>
  );
});

// ---------------------------------------------------------------- Today dashboard tab

export function Today() {
  const { state, set } = useStore();
  const tx = useTx();
  const insets = useSafeAreaInsets();
  const desktop = useIsDesktop();
  const { width: winWidth } = useWindowDimensions();
  const [reqIndex, setReqIndex] = useState(0);
  const cat = state.category ? categories[state.category] : undefined;
  const hidden = listingHidden(state);
  const online = state.online !== false;
  const holiday = activeHoliday(state.holidayUntil);
  const comp = cat ? complianceSummary(cat.docs, state.docs) : { states: [], ok: 0, valid: 0, total: 0, expired: 0, soon: 0, missing: 0 };
  const branches = state.branches ?? [];
  const activeBranch = branches.find(b => b.id === state.activeBranchId) ?? branches[0];
  const openDisputes = openDisputesCount(state);
  const [holidayOpen, setHolidayOpen] = useState(false);
  const [holidayDate, setHolidayDate] = useState(holiday ?? '');
  const [homeQuery, setHomeQuery] = useState('');
  const [filterOpen, setFilterOpen] = useState(false);
  const [homeUrgentOnly, setHomeUrgentOnly] = useState(false);
  const [homePayment, setHomePayment] = useState<'all' | 'online' | 'cod'>('all');
  const [homeSort, setHomeSort] = useState<'default' | 'amount' | 'distance'>('default');
  const [draftUrgent, setDraftUrgent] = useState(false);
  const [draftPayment, setDraftPayment] = useState<'all' | 'online' | 'cod'>('all');
  const [draftSort, setDraftSort] = useState<'default' | 'amount' | 'distance'>('default');
  const selectedIds = state.selectedCategories ?? [];
  const q = homeQuery.trim().toLowerCase();

  // One-time demo upgrade: top up saved bookings with newly seeded sample requests,
  // backfill helpful customer/dispatch fields on existing sample bookings,
  // and clear the legacy auto-seeded DS-104 dispute from older AsyncStorage sessions.
  const syncedDemoCat = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!cat || syncedDemoCat.current === cat.id) {
      return;
    }
    syncedDemoCat.current = cat.id;
    set(s => {
      const seedById = new Map(cat.bookings.map(b => [b.id, b]));
      let patchedAny = false;
      const merged = s.bookings.map(b => {
        const seed = seedById.get(b.id);
        if (!seed || b.customerName) return b;
        patchedAny = true;
        return {
          ...b,
          customerName: seed.customerName,
          customerPhone: seed.customerPhone,
          ageGender: seed.ageGender,
          bloodGroup: seed.bloodGroup,
          emergencyContact: seed.emergencyContact,
          pickupAddress: seed.pickupAddress,
          dropAddress: seed.dropAddress,
          landmark: seed.landmark,
          dispatchNote: seed.dispatchNote,
        };
      });
      const existingIds = new Set(merged.map(b => b.id));
      const missing = cat.bookings.filter(b => !existingIds.has(b.id));
      const prevDisputes = s.disputes ?? [];
      const nextDisputes = prevDisputes.filter(d => !(d.id === 'DS-104' && d.status === 'open' && !d.demoPreview));
      const changedDisputes = nextDisputes.length !== prevDisputes.length;
      if (!missing.length && !patchedAny && !changedDisputes) {
        return {};
      }
      return {
        ...(missing.length || patchedAny ? { bookings: [...merged, ...missing] } : {}),
        ...(changedDisputes ? { disputes: nextDisputes } : {}),
      };
    });
  }, [cat, set]);

  const matchesSearchAndFilter = useCallback(
    (b: Booking, urgentOnly: boolean, payment: 'all' | 'online' | 'cod') => {
      if (urgentOnly && b.when.toLowerCase() !== 'now' && (b.responseSeconds ?? 999) > 90) {
        return false;
      }
      if (payment === 'online' && b.paymentMode !== 'Online') {
        return false;
      }
      if (payment === 'cod' && b.paymentMode !== 'Cash on delivery') {
        return false;
      }
      if (!q) {
        return true;
      }
      return `${b.title} ${b.detail} ${b.id} ${b.customerName ?? ''} ${b.customerPhone ?? ''} ${b.address ?? ''} ${b.pickupAddress ?? ''} ${b.dropAddress ?? ''}`
        .toLowerCase()
        .includes(q);
    },
    [q],
  );

  const sortBookings = useCallback((list: Booking[], mode: 'default' | 'amount' | 'distance') => {
    if (mode === 'amount') {
      return [...list].sort((a, b) => b.amount - a.amount);
    }
    if (mode === 'distance') {
      return [...list].sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999));
    }
    return list;
  }, []);

  const baseNew = hidden || !online || holiday ? [] : state.bookings.filter(b => b.status === 'new');
  const baseActive = state.bookings.filter(b => b.status === 'active');

  const newItems = sortBookings(
    baseNew.filter(b => matchesSearchAndFilter(b, homeUrgentOnly, homePayment)),
    homeSort,
  );
  const activeItems = sortBookings(
    baseActive.filter(b => matchesSearchAndFilter(b, homeUrgentOnly, homePayment)),
    homeSort,
  );
  const draftMatchCount =
    baseNew.filter(b => matchesSearchAndFilter(b, draftUrgent, draftPayment)).length +
    baseActive.filter(b => matchesSearchAndFilter(b, draftUrgent, draftPayment)).length;
  const activeFilterCount =
    (homeUrgentOnly ? 1 : 0) + (homePayment !== 'all' ? 1 : 0) + (homeSort !== 'default' ? 1 : 0);
  const rawNewCount = baseNew.length;
  const dark = isDark();

  const openFilterSheet = () => {
    setDraftUrgent(homeUrgentOnly);
    setDraftPayment(homePayment);
    setDraftSort(homeSort);
    setFilterOpen(true);
  };

  const applyFilterSheet = () => {
    setHomeUrgentOnly(draftUrgent);
    setHomePayment(draftPayment);
    setHomeSort(draftSort);
    setFilterOpen(false);
  };

  const resetAllFilters = () => {
    setHomeUrgentOnly(false);
    setHomePayment('all');
    setHomeSort('default');
  };

  const hasAlerts = hidden || comp.soon > 0 || openDisputes > 0;
  const isOwner = (state.role ?? 'owner') === 'owner';
  const insightsSnapshot = useMemo(() => buildInsightsSnapshot(state, 'week'), [state]);
  const partnerName = state.business?.owner || state.business?.name || tx('Partner');
  const clinicName =
    state.business?.owner && state.business?.name && state.business.name !== state.business.owner
      ? state.business.name
      : undefined;
  const langCode = (state.language ?? 'en').toUpperCase();

  const updateStatus = useCallback(
    (id: string, status: Booking['status']) =>
      set(s => ({ bookings: s.bookings.map(b => (b.id === id ? { ...b, status } : b)) })),
    [set],
  );
  const handleOpenBooking = useCallback(
    (id: string) => router.push({ pathname: '/bookings/[id]', params: { id } }),
    [],
  );
  const handleAcceptBooking = useCallback((id: string) => updateStatus(id, 'active'), [updateStatus]);
  // Declining needs a reason, so it opens the booking with that question.
  const handleDeclineBooking = useCallback(
    (id: string) => router.push({ pathname: '/bookings/[id]', params: { id, decline: '1' } }),
    [],
  );

  const REQ_GAP = md3Space.sm;
  const reqCardWidth = desktop
    ? 340
    : newItems.length > 1
    ? Math.min(winWidth - 52, 340)
    : Math.max(260, winWidth - md3Space.md * 2);
  const reqSnap = reqCardWidth + REQ_GAP;
  const activeReqDot = Math.min(reqIndex, Math.max(0, newItems.length - 1));

  const handleReqScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const idx = Math.round(e.nativeEvent.contentOffset.x / reqSnap);
      setReqIndex(prev => (prev === idx ? prev : idx));
    },
    [reqSnap],
  );

  const renderNewRequest = useCallback(
    ({ item: b }: { item: Booking }) => (
      <View style={{ width: reqCardWidth }}>
        <BookingCard
          id={b.id}
          work={b.work}
          status={b.status}
          step={b.step}
          title={b.title}
          detail={b.detail}
          when={b.when}
          amount={b.amount}
          beneficiary={b.beneficiary}
          paymentMode={b.paymentMode}
          distanceKm={b.distanceKm}
          disputed={b.disputed}
          rejectReason={b.rejectReason}
          nextStepTitle={stepOf(b)?.title}
          hidden={hidden}
          onOpen={handleOpenBooking}
          onAccept={handleAcceptBooking}
          onDecline={handleDeclineBooking}
        />
      </View>
    ),
    [handleAcceptBooking, handleDeclineBooking, handleOpenBooking, hidden, reqCardWidth],
  );
  const reqKeyExtractor = useCallback((b: Booking) => b.id, []);

  const pickServiceFromDashboard = (id: CategoryId) => {
    set(s => chooseCategory(s, id));
    router.push({ pathname: '/setup/[id]', params: { id } });
  };

  type ToolItem = {
    key: string;
    title: string;
    image?: Parameters<typeof ServiceImage>[0]['name'];
    urgent?: boolean;
    badge?: string;
    dotColor?: string;
    onPress: () => void;
  };

  const licenceDot = hidden ? hh24Brand.coral : comp.soon > 0 ? hh24Brand.amber : undefined;

  const allTools: ToolItem[] = [
    {
      key: 'urgent',
      title: tx('Urgent'),
      urgent: true,
      badge: rawNewCount > 0 ? (rawNewCount > 9 ? '9+' : `${rawNewCount}`) : undefined,
      onPress: () =>
        newItems.length === 1
          ? router.push({ pathname: '/bookings/[id]', params: { id: newItems[0]!.id } })
          : router.push('/bookings'),
    },
    { key: 'choose', title: tx('My services'), image: 'package', onPress: () => router.push('/choose-services') },
    {
      key: 'bookings',
      title: tx('Bookings'),
      image: 'clipboard',
      badge: rawNewCount > 0 ? (rawNewCount > 9 ? '9+' : `${rawNewCount}`) : undefined,
      onPress: () => router.push('/bookings'),
    },
    ...(cat ? [{ key: 'services', title: tx(cat.servicesTitle), image: cat.image, onPress: () => router.push('/services') }] : []),
    ...(state.category === 'doctor'
      ? [{ key: 'schedule', title: tx('Schedule'), image: 'monitor' as const, onPress: () => router.push('/schedule') }]
      : []),
    ...(state.category === 'ambulance' || state.category === 'hearse'
      ? [{ key: 'fleet', title: tx('Fleet'), image: 'ambulance' as const, onPress: () => router.push('/fleet') }]
      : []),
    { key: 'staff', title: tx(cat?.staffTitle ?? 'Staff'), image: 'homevisit', onPress: () => router.push('/staff') },
    { key: 'promos', title: tx('Promotions'), image: 'heart', onPress: () => router.push('/promotions') },
    { key: 'insights', title: tx('Insights'), image: 'monitor', onPress: () => router.push('/insights') },
    {
      key: 'reviews',
      title: tx('Reviews'),
      image: 'helpdesk',
      dotColor: openDisputes > 0 ? hh24Brand.coral : undefined,
      onPress: () => router.push('/reviews'),
    },
    {
      key: 'compliance',
      title: tx('Licences'),
      image: 'shield',
      dotColor: licenceDot,
      onPress: () => router.push('/compliance'),
    },
  ];

  const toolCols = desktop ? 5 : 4;
  const toolRows: (ToolItem | null)[][] = [];
  for (let i = 0; i < allTools.length; i += toolCols) {
    const slice: (ToolItem | null)[] = allTools.slice(i, i + toolCols);
    while (slice.length < toolCols) slice.push(null);
    toolRows.push(slice);
  }

  return (
    <View style={styles.page}>
      {desktop ? (
        <PartnerTopBar
          title={state.business?.name ?? tx('Today')}
          subtitle={`${activeBranch?.name ?? tx('Main Branch')}${cat ? ` — ${tx(cat.shortTitle)}` : ''}`}
        />
      ) : (
        <>
          <PageBar />
          {/* Crisp white top navbar with bold HH24 corner swooshes & rounded bottom */}
          <View style={[styles.topNavbarBand, { paddingTop: Math.max(insets.top, 10) + 6 }]}>
            <NavbarBgPattern rounded />
            <Row style={styles.topNavbar}>
              <Pressable
                onPress={() => router.push('/business')}
                accessibilityRole="button"
                accessibilityLabel={tx('Edit profile')}
                style={({ pressed }) => [styles.profileNavBtn, pressed && styles.pressed]}>
                <View style={styles.navAvatarOuter}>
                  <View style={styles.navAvatarWrap}>
                    {state.business?.photo ? (
                      <Image source={{ uri: state.business.photo }} style={styles.navAvatarImg} accessibilityLabel={partnerName} />
                    ) : (
                      <Face name={partnerName} box={40} round />
                    )}
                  </View>
                  <View style={styles.navCameraBadge}>
                    <Camera size={9.5} color={colors.white} strokeWidth={2.5} />
                  </View>
                </View>
                <View style={styles.navNameStack}>
                  <T size={15.5} weight={700} color={md3.onSurface} numberOfLines={1} accessibilityRole="header">
                    {partnerName}
                  </T>
                  {clinicName ? (
                    <T size={12} weight={400} color={md3.onSurfaceVariant} numberOfLines={1}>
                      {clinicName}
                    </T>
                  ) : null}
                </View>
              </Pressable>
              <Row gap={8}>
                <Pressable
                  onPress={() => router.push('/compliance')}
                  hitSlop={4}
                  accessibilityRole="button"
                  accessibilityLabel={hasAlerts ? tx('Compliance alerts') : tx('Notifications')}
                  style={({ pressed }) => [styles.navCircleBtn, pressed && styles.pressed]}>
                  <Bell size={19} color={md3.onSurface} strokeWidth={2} />
                  {hasAlerts ? <View style={styles.bellDot} /> : null}
                </Pressable>
                <Pressable
                  onPress={() => router.push('/language')}
                  hitSlop={4}
                  accessibilityRole="button"
                  accessibilityLabel={tx('Change language')}
                  style={({ pressed }) => [styles.navCircleBtn, styles.navLangBtn, pressed && styles.pressed]}>
                  <Languages size={15} color={md3.onSurface} strokeWidth={2} />
                  <T size={9} weight={700} color={md3.primary} maxFontSizeMultiplier={1} style={styles.navLangCode}>
                    {langCode}
                  </T>
                </Pressable>
              </Row>
            </Row>
          </View>
        </>
      )}

      <ScrollView
        contentContainerStyle={[styles.scrollBody, !desktop && styles.scrollBodyAfterNav]}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        <DashboardContent style={styles.dashStack}>
          {/* Floating pill search bar + in-place filter bottom-sheet button */}
          <View style={styles.searchBlock}>
            <Row gap={10} style={styles.padH}>
              <View style={styles.searchPill}>
                <Search size={19} color={md3.onSurfaceVariant} strokeWidth={2} />
                <TextInput
                  value={homeQuery}
                  onChangeText={setHomeQuery}
                  placeholder={tx('Search patients, bookings...')}
                  placeholderTextColor={md3.outline}
                  accessibilityLabel={tx('Search bookings')}
                  returnKeyType="search"
                  maxFontSizeMultiplier={1.3}
                  style={styles.searchPillInput}
                />
                {homeQuery ? (
                  <Pressable onPress={() => setHomeQuery('')} hitSlop={8} accessibilityRole="button" accessibilityLabel={tx('Clear search')}>
                    <X size={17} color={md3.onSurfaceVariant} />
                  </Pressable>
                ) : null}
              </View>
              <Pressable
                onPress={openFilterSheet}
                accessibilityRole="button"
                accessibilityLabel={
                  activeFilterCount > 0
                    ? tx('Filter bookings ({{n}} active)', { n: activeFilterCount })
                    : tx('Filter bookings')
                }
                style={({ pressed }) => [
                  styles.filterCircle,
                  activeFilterCount > 0 && styles.filterCircleActive,
                  pressed && styles.pressed,
                ]}>
                <Sliders
                  size={20}
                  color={activeFilterCount > 0 ? md3.onPrimary : md3.primary}
                  strokeWidth={2.1}
                />
                {activeFilterCount > 0 ? (
                  <View style={styles.filterCountBadge}>
                    <T size={9.5} weight={700} color={colors.white} maxFontSizeMultiplier={1} style={styles.tabular}>
                      {activeFilterCount}
                    </T>
                  </View>
                ) : null}
              </Pressable>
            </Row>

            {activeFilterCount > 0 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.activeFilterStrip}>
                {homeUrgentOnly ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setHomeUrgentOnly(false)}
                    style={({ pressed }) => [styles.activeFilterPill, styles.activeFilterPillUrgent, pressed && styles.pressed]}>
                    <T size={12} weight={600} color={colors.white}>
                      {tx('Urgent')}
                    </T>
                    <X size={13} color={colors.white} strokeWidth={2.4} />
                  </Pressable>
                ) : null}
                {homePayment !== 'all' ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setHomePayment('all')}
                    style={({ pressed }) => [styles.activeFilterPill, pressed && styles.pressed]}>
                    <T size={12} weight={600} color={md3.primary}>
                      {homePayment === 'online' ? tx('Online') : tx('COD')}
                    </T>
                    <X size={13} color={md3.primary} strokeWidth={2.4} />
                  </Pressable>
                ) : null}
                {homeSort !== 'default' ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setHomeSort('default')}
                    style={({ pressed }) => [styles.activeFilterPill, pressed && styles.pressed]}>
                    <T size={12} weight={600} color={md3.primary}>
                      {homeSort === 'amount' ? tx('Highest amount') : tx('Nearest first')}
                    </T>
                    <X size={13} color={md3.primary} strokeWidth={2.4} />
                  </Pressable>
                ) : null}
                <Pressable
                  accessibilityRole="button"
                  onPress={resetAllFilters}
                  style={({ pressed }) => [styles.clearFilterLink, pressed && styles.pressed]}>
                  <T size={12} weight={600} color={md3.onSurfaceVariant}>
                    {tx('Clear all')}
                  </T>
                </Pressable>
              </ScrollView>
            ) : null}
          </View>

          {/* Signature Trust Blue -> Aqua feature banner (zero random KPI bars) */}
          <View style={styles.padH}>
            <View style={styles.featureBanner}>
              <View style={styles.bannerArcLarge} />
              <View style={styles.bannerArcSmall} />
              <View style={styles.bannerCopy}>
                <T size={18} weight={700} color={colors.white}>
                  {selectedIds.length === 0 ? tx('Choose Services') : tx('Grow Your Practice')}
                </T>
                <T size={13} color={colors.onDeep} numberOfLines={2}>
                  {selectedIds.length === 0
                    ? tx('Start accepting bookings')
                    : selectedIds.length === 1
                    ? tx('1 service active · 17 available')
                    : tx('{{n}} services active · 17 available', { n: selectedIds.length })}
                </T>
                <Pressable
                  onPress={() => router.push('/choose-services')}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.bannerCta, pressed && styles.pressed]}>
                  <T size={13} weight={700} color={hh24Brand.trustBlue}>
                    {selectedIds.length === 0 ? tx('Explore') : tx('My Services')}
                  </T>
                  <ArrowRight size={15} color={hh24Brand.trustBlue} strokeWidth={2.4} />
                </Pressable>
              </View>
              <View style={styles.bannerArtWrap}>
                <Image
                  source={serviceImages[cat?.image ?? 'clipboard'].source}
                  style={styles.bannerIcon}
                  resizeMode="contain"
                  accessibilityIgnoresInvertColors
                />
              </View>
            </View>
          </View>

          {/* Partner tools — borderless rounded white squares with soft elevation */}
          <View style={styles.toolsWrap}>
            <Row>
              <T size={16.5} weight={700} color={md3.onSurface} style={styles.fill} accessibilityRole="header">
                {tx('Partner tools')}
              </T>
              <Pressable
                onPress={() => router.push('/choose-services')}
                hitSlop={8}
                accessibilityRole="button"
                style={styles.viewAllLink}>
                <T size={13} weight={600} color={md3.primary}>
                  {tx('Manage')}
                </T>
                <ChevronRight size={15} color={md3.primary} strokeWidth={2.2} />
              </Pressable>
            </Row>

            <View style={styles.squareGridStack}>
              {toolRows.map((row, rowIdx) => (
                <View key={`row-${rowIdx}`} style={styles.squareRow}>
                  {row.map((tool, colIdx) =>
                    tool ? (
                      <Pressable
                        key={tool.key}
                        onPress={tool.onPress}
                        accessibilityRole="button"
                        accessibilityLabel={tool.title}
                        style={({ pressed }) => [
                          styles.squareToolTile,
                          dark && styles.squareToolTileDark,
                          tool.urgent && styles.squareToolTileUrgent,
                          pressed && styles.cardPressed,
                        ]}>
                        {tool.urgent ? (
                          <UrgentBeacon />
                        ) : tool.image ? (
                          <Image
                            source={serviceImages[tool.image].source}
                            style={styles.squareIcon}
                            resizeMode="contain"
                            accessibilityIgnoresInvertColors
                          />
                        ) : null}
                        <T
                          size={10.5}
                          weight={tool.urgent ? 700 : 600}
                          color={tool.urgent ? colors.white : md3.onSurface}
                          numberOfLines={2}
                          maxFontSizeMultiplier={1.15}
                          style={styles.squareLabel}>
                          {tool.title}
                        </T>
                        {tool.badge ? (
                          <View style={[styles.squareBadge, tool.urgent && styles.squareBadgeUrgent]}>
                            <T
                              size={9}
                              weight={700}
                              color={tool.urgent ? '#C62828' : colors.white}
                              maxFontSizeMultiplier={1}
                              style={styles.tabular}>
                              {tool.badge}
                            </T>
                          </View>
                        ) : tool.dotColor ? (
                          <View style={[styles.squareDot, { backgroundColor: tool.dotColor }]} />
                        ) : null}
                      </Pressable>
                    ) : (
                      <View key={`empty-${rowIdx}-${colIdx}`} style={styles.squareSpacer} />
                    ),
                  )}
                </View>
              ))}
            </View>
          </View>

          {/* Starter picker (first launch only, before any service is chosen) */}
          {selectedIds.length === 0 ? (
            <View style={styles.padH}>
              <View style={styles.starterCard}>
                <T size={md3Type.sectionTitle.size} weight={700} color={md3.onSurface}>
                  {tx('Choose the services you provide')}
                </T>
                <View style={styles.starterGrid}>
                  {RELEASE_1_CATEGORIES.map(id => {
                    const c = categories[id];
                    return (
                      <Pressable
                        key={id}
                        accessibilityRole="button"
                        accessibilityLabel={tx(c.title)}
                        onPress={() => pickServiceFromDashboard(id)}
                        style={({ pressed }) => [styles.starterTile, desktop && styles.starterTileDesk, pressed && styles.cardPressed]}>
                        <ServiceImage name={c.image} box={34} />
                        <T size={13} weight={600} color={md3.onSurface} numberOfLines={2} style={styles.fill}>
                          {tx(c.shortTitle)}
                        </T>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            </View>
          ) : null}

          {/* Actionable alerts only */}
          {hidden || !online || holiday || (comp.soon > 0 && !hidden) ? (
            <View style={styles.alertPad}>
              {hidden ? (
                <Note
                  tone="bad"
                  text={tx('Your listing is hidden because a licence is missing or expired.')}
                  action={tx('Fix')}
                  onAction={() => router.push('/compliance')}
                />
              ) : null}
              {!online ? (
                <Note
                  tone="warn"
                  text={tx('You are offline. New requests are paused.')}
                  action={tx('Go online')}
                  onAction={() => set(() => ({ online: true }))}
                />
              ) : null}
              {holiday ? (
                <Note
                  tone="warn"
                  text={tx('Closed for holiday until {{date}}.', { date: holiday })}
                  action={tx('Reopen')}
                  onAction={() => {
                    set(() => ({ holidayUntil: undefined }));
                    setHolidayDate('');
                  }}
                />
              ) : null}
              {comp.soon > 0 && !hidden ? (
                <Note
                  tone="warn"
                  text={tx('{{n}} licence expires within 30 days.', { n: comp.soon })}
                  action={tx('Renew')}
                  onAction={() => router.push('/compliance')}
                />
              ) : null}
            </View>
          ) : null}

          {/* New requests (horizontal right-to-left swipe carousel) & In progress */}
          <View style={desktop ? styles.twoColDesk : styles.singleCol}>
            <View style={[desktop ? styles.listBlockDesk : styles.reqSection, desktop && styles.fill]}>
              <Row style={desktop ? undefined : styles.padH}>
                <Row gap={8} style={styles.fill}>
                  <T size={16.5} weight={700} color={md3.onSurface} accessibilityRole="header">
                    {tx('New requests')}
                  </T>
                  {newItems.length > 1 ? (
                    <View style={styles.reqCountPill}>
                      <T size={11} weight={700} color={md3.primary} style={styles.tabular} maxFontSizeMultiplier={1.1}>
                        {newItems.length}
                      </T>
                    </View>
                  ) : null}
                </Row>
                {state.bookings.length ? (
                  <Pressable onPress={() => router.push('/bookings')} hitSlop={8} accessibilityRole="button" style={styles.viewAllLink}>
                    <T size={13} weight={600} color={md3.primary}>
                      {tx('View all')}
                    </T>
                    <ChevronRight size={15} color={md3.primary} strokeWidth={2.2} />
                  </Pressable>
                ) : null}
              </Row>
              {newItems.length ? (
                <View style={styles.reqCarouselWrap}>
                  <FlatList
                    horizontal
                    data={newItems}
                    keyExtractor={reqKeyExtractor}
                    renderItem={renderNewRequest}
                    showsHorizontalScrollIndicator={false}
                    snapToInterval={reqSnap}
                    snapToAlignment="start"
                    decelerationRate="fast"
                    onScroll={handleReqScroll}
                    scrollEventThrottle={16}
                    contentContainerStyle={desktop ? styles.reqSliderDesk : styles.reqSliderMob}
                  />
                  {newItems.length > 1 ? (
                    <View style={styles.reqDotsRow} accessibilityElementsHidden>
                      {newItems.map((item, idx) => (
                        <View
                          key={item.id}
                          style={[styles.reqDot, idx === activeReqDot && styles.reqDotActive]}
                        />
                      ))}
                    </View>
                  ) : null}
                </View>
              ) : (
                <View style={desktop ? undefined : styles.padH}>
                  <View style={styles.emptyCard}>
                    <Empty
                      image={cat?.image ?? 'clipboard'}
                      title={!cat ? tx('Pick a service above to receive bookings') : hidden ? tx('Listing paused until licences are updated') : !online || holiday ? tx('New requests paused') : tx('No new requests')}
                      action={!cat ? tx('Choose services') : hidden ? tx('Fix licences') : undefined}
                      onAction={!cat ? () => router.push('/choose-services') : hidden ? () => router.push('/compliance') : undefined}
                    />
                  </View>
                </View>
              )}
            </View>

            <View style={[desktop ? styles.listBlockDesk : styles.listBlock, desktop && styles.fill]}>
              <T size={16.5} weight={700} color={md3.onSurface} accessibilityRole="header">
                {tx('In progress')}
              </T>
              {activeItems.length ? (
                activeItems.map(b => (
                  <BookingCard
                    key={b.id}
                    id={b.id}
                    work={b.work}
                    status={b.status}
                    step={b.step}
                    title={b.title}
                    detail={b.detail}
                    when={b.when}
                    amount={b.amount}
                    beneficiary={b.beneficiary}
                    paymentMode={b.paymentMode}
                    distanceKm={b.distanceKm}
                    disputed={b.disputed}
                    rejectReason={b.rejectReason}
                    nextStepTitle={stepOf(b)?.title}
                    onOpen={handleOpenBooking}
                  />
                ))
              ) : (
                <View style={styles.emptyCard}>
                  <Empty image="clipboard" title={tx('Nothing in progress')} />
                </View>
              )}
            </View>
          </View>

          {/* Practice Insights live preview card */}
          <View style={styles.padH}>
            <Row style={styles.insightsHead}>
              <T size={16.5} weight={700} color={md3.onSurface} style={styles.fill} accessibilityRole="header">
                {tx('Practice insights')}
              </T>
              <Pressable onPress={() => router.push('/insights')} hitSlop={8} accessibilityRole="button" style={styles.viewAllLink}>
                <T size={13} weight={600} color={md3.primary}>
                  {tx('View all')}
                </T>
                <ChevronRight size={15} color={md3.primary} strokeWidth={2.2} />
              </Pressable>
            </Row>
            <PracticeInsightsPreview
              snapshot={insightsSnapshot}
              isOwner={isOwner}
              onPress={() => router.push('/insights')}
            />
          </View>

          {/* Quiet holiday mode strip */}
          <View style={styles.padH}>
            <View style={styles.holidayStrip}>
              <Row gap={12}>
                <IconBox icon={Palmtree} tone={holiday ? 'warn' : 'plain'} box={34} />
                <View style={styles.fill}>
                  <T size={14} weight={600} color={md3.onSurface}>
                    {tx('Holiday mode')}
                  </T>
                  <T size={12.5} color={md3.onSurfaceVariant}>
                    {holiday ? tx('Until {{date}}', { date: holiday }) : tx('Pause when closed')}
                  </T>
                </View>
                <Button
                  small
                  kind="outline"
                  title={holidayOpen ? tx('Close') : tx('Set dates')}
                  onPress={() => setHolidayOpen(!holidayOpen)}
                />
              </Row>
              {holidayOpen ? (
                <Row gap={8} style={styles.holidayRow}>
                  <Field
                    label={tx('Closed until (DD/MM/YYYY)')}
                    placeholder="02/01/2027"
                    keyboardType="number-pad"
                    value={holidayDate}
                    error={holidayDate.length === 10 && holidayError(holidayDate) ? tx(holidayError(holidayDate)!) : undefined}
                    onChangeText={v => setHolidayDate(typeDate(v))}
                    style={styles.fill}
                  />
                  <Button
                    small
                    title={tx('Save')}
                    disabled={!!holidayError(holidayDate)}
                    onPress={() => {
                      set(() => ({ holidayUntil: holidayDate.trim() }));
                      setHolidayOpen(false);
                    }}
                  />
                </Row>
              ) : null}
            </View>
          </View>

          <T size={12} color={md3.onSurfaceVariant} style={styles.sampleFooter}>
            {tx('Demo mode · sample data')}
          </T>
        </DashboardContent>
      </ScrollView>

      {/* In-place Filter Bottom Sheet */}
      <Modal
        visible={filterOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setFilterOpen(false)}>
        <View style={styles.sheetOverlay}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={tx('Close filter')}
            style={styles.sheetBackdrop}
            onPress={() => setFilterOpen(false)}
          />
          <View
            style={[
              styles.sheetCard,
              dark && styles.detailCardDark,
              { paddingBottom: Math.max(insets.bottom, md3Space.md) + md3Space.sm },
            ]}>
            <View style={styles.sheetHandle} />
            <Row style={styles.sheetHeader}>
              <T size={18} weight={700} color={md3.onSurface} style={styles.fill}>
                {tx('Filter bookings')}
              </T>
              {draftUrgent || draftPayment !== 'all' || draftSort !== 'default' ? (
                <Pressable
                  accessibilityRole="button"
                  hitSlop={8}
                  onPress={() => {
                    setDraftUrgent(false);
                    setDraftPayment('all');
                    setDraftSort('default');
                  }}>
                  <T size={13.5} weight={600} color={md3.primary}>
                    {tx('Reset')}
                  </T>
                </Pressable>
              ) : null}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={tx('Close')}
                onPress={() => setFilterOpen(false)}
                style={({ pressed }) => [styles.sheetCloseBtn, pressed && styles.pressed]}>
                <X size={18} color={md3.onSurfaceVariant} strokeWidth={2.2} />
              </Pressable>
            </Row>

            {/* Priority */}
            <View style={styles.sheetGroup}>
              <T size={13} weight={700} color={md3.onSurfaceVariant}>
                {tx('Priority')}
              </T>
              <Row gap={8}>
                {([
                  { label: tx('All'), value: false },
                  { label: tx('Urgent only'), value: true },
                ] as const).map(opt => {
                  const on = draftUrgent === opt.value;
                  return (
                    <Pressable
                      key={String(opt.value)}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: on }}
                      onPress={() => setDraftUrgent(opt.value)}
                      style={({ pressed }) => [
                        styles.sheetChip,
                        on && (opt.value ? styles.sheetChipUrgent : styles.sheetChipOn),
                        pressed && styles.pressed,
                      ]}>
                      <T size={13.5} weight={600} color={on ? colors.white : md3.onSurface}>
                        {opt.label}
                      </T>
                    </Pressable>
                  );
                })}
              </Row>
            </View>

            {/* Payment mode */}
            <View style={styles.sheetGroup}>
              <T size={13} weight={700} color={md3.onSurfaceVariant}>
                {tx('Payment mode')}
              </T>
              <Row gap={8} style={styles.wrap}>
                {([
                  { id: 'all', label: tx('All') },
                  { id: 'online', label: tx('Online') },
                  { id: 'cod', label: tx('COD') },
                ] as const).map(opt => {
                  const on = draftPayment === opt.id;
                  return (
                    <Pressable
                      key={opt.id}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: on }}
                      onPress={() => setDraftPayment(opt.id)}
                      style={({ pressed }) => [
                        styles.sheetChip,
                        on && styles.sheetChipOn,
                        pressed && styles.pressed,
                      ]}>
                      <T size={13.5} weight={600} color={on ? md3.onPrimary : md3.onSurface}>
                        {opt.label}
                      </T>
                    </Pressable>
                  );
                })}
              </Row>
            </View>

            {/* Sort by */}
            <View style={styles.sheetGroup}>
              <T size={13} weight={700} color={md3.onSurfaceVariant}>
                {tx('Sort by')}
              </T>
              <Row gap={8} style={styles.wrap}>
                {([
                  { id: 'default', label: tx('Default') },
                  { id: 'amount', label: tx('Highest amount') },
                  { id: 'distance', label: tx('Nearest first') },
                ] as const).map(opt => {
                  const on = draftSort === opt.id;
                  return (
                    <Pressable
                      key={opt.id}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: on }}
                      onPress={() => setDraftSort(opt.id)}
                      style={({ pressed }) => [
                        styles.sheetChip,
                        on && styles.sheetChipOn,
                        pressed && styles.pressed,
                      ]}>
                      <T size={13.5} weight={600} color={on ? md3.onPrimary : md3.onSurface}>
                        {opt.label}
                      </T>
                    </Pressable>
                  );
                })}
              </Row>
            </View>

            <Pressable
              accessibilityRole="button"
              onPress={applyFilterSheet}
              style={({ pressed }) => [styles.sheetApplyBtn, pressed && styles.pressed]}>
              <T size={15} weight={700} color={md3.onPrimary}>
                {draftMatchCount === 1
                  ? tx('Show 1 booking')
                  : tx('Show {{n}} bookings', { n: draftMatchCount })}
              </T>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

// ---------------------------------------------------------------- Bookings tab

const bookingTabs: Booking['status'][] = ['new', 'active', 'done', 'declined'];
const shortTabLabels: Record<Booking['status'], string> = {
  new: 'New',
  active: 'Active',
  done: 'Done',
  declined: 'Cancelled',
};

type QuickFilter = 'all' | 'urgent' | 'online' | 'cod';

const isUrgentBooking = (b: Booking) =>
  b.status === 'new' && (b.when.toLowerCase() === 'now' || (b.responseSeconds ?? 999) <= 90);

type BookingListCardProps = {
  booking: Booking;
  hidden?: boolean;
  onOpen: (id: string) => void;
  onAccept: (id: string) => void;
  onDecline: (id: string) => void;
};

const BookingListCard = memo(function BookingListCard({
  booking: b,
  hidden,
  onOpen,
  onAccept,
  onDecline,
}: BookingListCardProps) {
  const tx = useTx();
  const dark = isDark();
  const urgent = isUrgentBooking(b);
  const avatarTone = avatarToneFor(b.id);
  const totalSteps = flows[b.work].length;
  const nextStep = stepOf(b)?.title;
  const progress = b.status === 'active' ? Math.max(12, Math.round((b.step / totalSteps) * 100)) : 0;

  const accentColor =
    b.status === 'new'
      ? urgent
        ? '#C62828'
        : md3.primary
      : b.status === 'active'
      ? hh24Brand.aqua
      : b.status === 'done'
      ? colors.good
      : md3.outline;

  const handleOpen = useCallback(() => onOpen(b.id), [b.id, onOpen]);
  const handleAccept = useCallback(() => onAccept(b.id), [b.id, onAccept]);
  const handleDecline = useCallback(() => onDecline(b.id), [b.id, onDecline]);
  const handleCall = useCallback(
    () => notify(tx('Demo build: calling connects with the backend')),
    [tx],
  );

  return (
    <Pressable
      onPress={handleOpen}
      accessibilityRole="button"
      style={({ pressed }) => [styles.bkCard, dark && styles.detailCardDark, pressed && styles.cardPressed]}>
      <View style={[styles.bkAccentBar, { backgroundColor: accentColor }]} />
      <View style={styles.bkCardInner}>
        {/* Top meta row: ID + category + URGENT badge + Amount */}
        <Row gap={6} style={styles.bkMetaTop}>
          <View style={styles.bkIdBadge}>
            <T size={10.5} weight={700} color={md3.onSurfaceVariant} style={styles.tabular}>
              {b.id}
            </T>
          </View>
          <T size={11.5} weight={500} color={md3.onSurfaceVariant} numberOfLines={1} style={styles.shrink}>
            {tx(workMeta[b.work].label)}
          </T>
          {urgent ? (
            <View style={styles.bkUrgentPill}>
              <T size={9.5} weight={700} color={colors.white} maxFontSizeMultiplier={1}>
                {tx('URGENT')}
              </T>
            </View>
          ) : null}
          <T size={15} weight={700} color={md3.primary} style={[styles.amountRight, styles.tabular]}>
            {b.amount > 0 ? inr(b.amount) : b.status === 'declined' ? '—' : tx('Quote')}
          </T>
        </Row>

        {/* Main patient / request row */}
        <Row gap={12} style={styles.topAlign}>
          <View style={[styles.bkAvatar, { backgroundColor: avatarTone.bg }]}>
            <T size={14} weight={700} color={avatarTone.fg}>
              {initialsOf(b.title)}
            </T>
          </View>
          <View style={styles.fill}>
            <T size={15.5} weight={700} color={md3.onSurface} numberOfLines={1}>
              {b.title}
            </T>
            <T size={13} color={md3.onSurfaceVariant} numberOfLines={2} style={styles.bkDetail}>
              {b.detail}
            </T>
          </View>
        </Row>

        {/* Time / Distance / Payment pills */}
        <Row gap={6} style={styles.wrap}>
          <View style={styles.bkInfoChip}>
            <Clock size={12} color={md3.primary} strokeWidth={2.2} />
            <T size={11.5} weight={600} color={md3.onSurface}>
              {b.when}
            </T>
          </View>
          {b.distanceKm ? (
            <View style={styles.bkInfoChip}>
              <MapPin size={12} color={md3.onSurfaceVariant} strokeWidth={2} />
              <T size={11.5} weight={500} color={md3.onSurfaceVariant} style={styles.tabular}>
                {`${b.distanceKm} km`}
              </T>
            </View>
          ) : null}
          {b.paymentMode ? (
            <Tag tone={b.paymentMode === 'Online' ? 'ok' : 'warn'} text={b.paymentMode === 'Online' ? tx('Online') : tx('COD')} />
          ) : null}
        </Row>

        {/* Address / Route line */}
        {b.address ? (
          <Row gap={6} style={styles.bkAddressRow}>
            <MapPin size={13} color={md3.outline} strokeWidth={2} />
            <T size={12} color={md3.onSurfaceVariant} numberOfLines={1} style={styles.fill}>
              {b.address}
            </T>
          </Row>
        ) : null}

        {b.disputed ? <Note tone="bad" text={tx('Payment on hold: customer dispute')} /> : null}

        {/* Status-specific footer */}
        {b.status === 'new' ? (
          <Row gap={10} style={styles.bkFooterNew}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={tx('Decline')}
              onPress={handleDecline}
              style={({ pressed }) => [styles.bkBtnDecline, pressed && styles.pressed]}>
              <T size={13.5} weight={700} color={colors.bad}>
                {tx('Decline')}
              </T>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={tx('Accept')}
              disabled={hidden}
              onPress={handleAccept}
              style={({ pressed }) => [
                styles.bkBtnAccept,
                hidden && styles.bkBtnDisabled,
                pressed && !hidden && styles.pressed,
              ]}>
              <T size={13.5} weight={700} color={md3.onPrimary}>
                {tx('Accept')}
              </T>
            </Pressable>
          </Row>
        ) : b.status === 'active' ? (
          <View style={styles.bkFooterActive}>
            <View style={styles.bkProgressWrap}>
              <Row>
                <T size={12} weight={600} color={md3.primary} numberOfLines={1} style={styles.fill}>
                  {nextStep ? tx('Next: {{step}}', { step: tx(nextStep) }) : tx('In progress')}
                </T>
                <T size={11.5} weight={600} color={md3.onSurfaceVariant} style={styles.tabular}>
                  {`${b.step + 1}/${totalSteps}`}
                </T>
              </Row>
              <Bar percent={progress} color={hh24Brand.aqua} />
            </View>
            <Row gap={8}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={tx('Call')}
                onPress={handleCall}
                style={({ pressed }) => [styles.bkCallCircle, pressed && styles.pressed]}>
                <Phone size={16} color={md3.primary} strokeWidth={2.2} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={handleOpen}
                style={({ pressed }) => [styles.bkBtnContinue, pressed && styles.pressed]}>
                <T size={13} weight={700} color={md3.onPrimary}>
                  {tx('Continue')}
                </T>
                <ChevronRight size={15} color={md3.onPrimary} strokeWidth={2.4} />
              </Pressable>
            </Row>
          </View>
        ) : b.status === 'done' ? (
          <Row style={styles.bkFooterDone}>
            <Tag tone={b.disputed ? 'bad' : 'ok'} text={b.disputed ? tx('On hold') : tx('Completed')} />
            <Row gap={2} style={styles.amountRight}>
              <T size={12.5} weight={600} color={md3.primary}>
                {tx('View receipt')}
              </T>
              <ChevronRight size={15} color={md3.primary} strokeWidth={2.2} />
            </Row>
          </Row>
        ) : (
          <Row style={styles.bkFooterDone}>
            <Tag tone="bad" text={b.rejectReason ? tx(b.rejectReason) : tx('Declined')} />
            <ChevronRight size={16} color={md3.outline} strokeWidth={2} />
          </Row>
        )}
      </View>
    </Pressable>
  );
});

const CORE_BOOKING_ICONS: (keyof typeof serviceImages)[] = [
  'clipboard',
  'doctors',
  'medicines',
  'lab',
  'ambulance',
];

const AnimatedBookingsIcon = memo(function AnimatedBookingsIcon({
  icons,
}: {
  icons: (keyof typeof serviceImages)[];
}) {
  const [idx, setIdx] = useState(0);
  const anim = useRef(new Animated.Value(1)).current;
  const count = icons.length;
  const activeKey = icons[idx % Math.max(1, count)] ?? 'clipboard';

  useEffect(() => {
    if (count <= 1) {
      return;
    }
    let mounted = true;
    const timer = setInterval(() => {
      Animated.timing(anim, {
        toValue: 0,
        duration: 220,
        easing: Easing.in(Easing.ease),
        useNativeDriver: Platform.OS !== 'web',
      }).start(({ finished }) => {
        if (!finished || !mounted) return;
        setIdx(prev => (prev + 1) % count);
        Animated.spring(anim, {
          toValue: 1,
          friction: 6,
          tension: 95,
          useNativeDriver: Platform.OS !== 'web',
        }).start();
      });
    }, 2600);
    return () => {
      mounted = false;
      clearInterval(timer);
      anim.stopAnimation();
    };
  }, [anim, count]);

  const scale = anim.interpolate({ inputRange: [0, 1], outputRange: [0.68, 1] });
  const translateY = anim.interpolate({ inputRange: [0, 1], outputRange: [-4, 0] });

  return (
    <Animated.View
      style={[
        styles.bkNavIconWrap,
        { opacity: anim, transform: [{ scale }, { translateY }] },
      ]}>
      <Image
        source={serviceImages[activeKey].source}
        style={styles.bkNavIcon}
        resizeMode="contain"
        accessibilityIgnoresInvertColors
      />
    </Animated.View>
  );
});

export function Bookings() {
  const { state } = useStore();
  return isMobileApiConfigured() && state.authToken ? <LivePartnerBookings /> : <DemoBookings />;
}

function DemoBookings() {
  const { state, set } = useStore();
  const tx = useTx();
  const insets = useSafeAreaInsets();
  const desktop = useIsDesktop();
  const dark = isDark();
  const cat = state.category ? categories[state.category] : undefined;
  const headerIcons = useMemo<(keyof typeof serviceImages)[]>(() => {
    const picked = (state.selectedCategories ?? []).map(id => categories[id].image);
    const pool = picked.length >= 2 ? picked : [cat?.image, ...CORE_BOOKING_ICONS];
    const seen = new Set<keyof typeof serviceImages>();
    return pool.filter((k): k is keyof typeof serviceImages => !!k && !seen.has(k) && !!seen.add(k));
  }, [cat?.image, state.selectedCategories]);
  const hidden = listingHidden(state);
  const online = state.online !== false;
  const holiday = activeHoliday(state.holidayUntil);
  const [tab, setTab] = useState(0);
  const [filter, setFilter] = useState<QuickFilter>('all');
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');

  const activeStatus = bookingTabs[tab]!;
  const q = query.trim().toLowerCase();
  const counts = bookingTabs.map(st => state.bookings.filter(b => b.status === st).length);
  const tabBookings = useMemo(
    () => state.bookings.filter(b => b.status === activeStatus),
    [state.bookings, activeStatus],
  );
  const hasUrgentInTab = tab === 0 && tabBookings.some(isUrgentBooking);

  const shown = useMemo(
    () =>
      tabBookings.filter(b => {
        if (filter === 'urgent' && !isUrgentBooking(b)) return false;
        if (filter === 'online' && b.paymentMode !== 'Online') return false;
        if (filter === 'cod' && b.paymentMode !== 'Cash on delivery') return false;
        if (q && !`${b.title} ${b.detail} ${b.id} ${b.when} ${b.address ?? ''}`.toLowerCase().includes(q)) {
          return false;
        }
        return true;
      }),
    [tabBookings, filter, q],
  );

  const selectTab = useCallback((idx: number) => {
    setTab(idx);
    setFilter('all');
  }, []);

  const updateStatus = useCallback(
    (id: string, status: Booking['status']) =>
      set(s => ({ bookings: s.bookings.map(b => (b.id === id ? { ...b, status } : b)) })),
    [set],
  );
  const handleOpenBooking = useCallback(
    (id: string) => router.push({ pathname: '/bookings/[id]', params: { id } }),
    [],
  );
  const handleAcceptBooking = useCallback((id: string) => updateStatus(id, 'active'), [updateStatus]);
  // Declining needs a reason, so it opens the booking with that question.
  const handleDeclineBooking = useCallback(
    (id: string) => router.push({ pathname: '/bookings/[id]', params: { id, decline: '1' } }),
    [],
  );

  const bkWrapStyle = desktop ? styles.bkDeskWrap : styles.bkFullW;

  const renderBooking = useCallback(
    ({ item }: { item: Booking }) => (
      <View style={[bkWrapStyle, styles.bkDeskPad]}>
        <BookingListCard
          booking={item}
          hidden={hidden}
          onOpen={handleOpenBooking}
          onAccept={handleAcceptBooking}
          onDecline={handleDeclineBooking}
        />
      </View>
    ),
    [bkWrapStyle, handleAcceptBooking, handleDeclineBooking, handleOpenBooking, hidden],
  );
  const bookingKeyExtractor = useCallback((b: Booking) => b.id, []);

  const waitingCount = counts[0] ?? 0;
  const headerSubtitle = !cat
    ? tx('Pick a service to start')
    : waitingCount > 0
    ? `${tx(cat.shortTitle)} · ${tx('{{n}} waiting', { n: waitingCount })}`
    : `${tx(cat.shortTitle)} · ${tx('All caught up')}`;

  const filterChips: { key: QuickFilter; label: string }[] = [
    { key: 'all', label: tx('All') },
    ...(hasUrgentInTab ? [{ key: 'urgent' as const, label: tx('Urgent') }] : []),
    { key: 'online', label: tx('Online') },
    { key: 'cod', label: tx('COD') },
  ];

  const listHeader = (
    <View style={[bkWrapStyle, styles.bkListHeader]}>
      {/* Pause banners only when New tab is affected */}
      {tab === 0 && (hidden || !online || holiday) ? (
        <View style={styles.bkAlertStack}>
          {hidden ? (
            <Note
              tone="bad"
              text={tx('Your listing is hidden because a licence is missing or expired.')}
              action={tx('Fix')}
              onAction={() => router.push('/compliance')}
            />
          ) : null}
          {!online ? (
            <Note
              tone="warn"
              text={tx('You are offline. New requests are paused.')}
              action={tx('Go online')}
              onAction={() => set(() => ({ online: true }))}
            />
          ) : null}
          {holiday ? (
            <Note
              tone="warn"
              text={tx('Closed for holiday until {{date}}.', { date: holiday })}
              action={tx('Reopen')}
              onAction={() => set(() => ({ holidayUntil: undefined }))}
            />
          ) : null}
        </View>
      ) : null}

      {/* Quick filter chips */}
      {tabBookings.length > 1 && (tab === 0 || tab === 1) ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.bkFilterStrip}>
          {filterChips.map(fc => {
            const on = filter === fc.key;
            return (
              <Pressable
                key={fc.key}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                onPress={() => setFilter(fc.key)}
                style={({ pressed }) => [
                  styles.bkFilterChip,
                  on && (fc.key === 'urgent' ? styles.bkFilterChipUrgent : styles.bkFilterChipOn),
                  pressed && styles.pressed,
                ]}>
                <T
                  size={12.5}
                  weight={on ? 700 : 600}
                  color={on ? (fc.key === 'urgent' ? colors.white : md3.onPrimary) : fc.key === 'urgent' ? colors.bad : md3.onSurfaceVariant}>
                  {fc.label}
                </T>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}
    </View>
  );

  const hasActiveFilter = !!q || filter !== 'all';

  return (
    <View style={styles.page}>
      {desktop ? (
        <PartnerTopBar title={tx('Bookings')} subtitle={headerSubtitle} />
      ) : (
        <PageBar />
      )}

      {/* Proper sticky white navbar + integrated status tabs */}
      <View
        style={[
          styles.bkNavbar,
          dark && styles.bkNavbarDark,
          !desktop && { paddingTop: Math.max(insets.top, 10) + 6 },
        ]}>
        <View style={bkWrapStyle}>
          {desktop ? null : (
            <Row style={styles.bkNavTopRow} gap={10}>
              <AnimatedBookingsIcon icons={headerIcons} />
              <View style={styles.fill}>
                <T size={19} weight={700} color={md3.onSurface} accessibilityRole="header" numberOfLines={1}>
                  {tx('Bookings')}
                </T>
                <T size={12} weight={500} color={md3.onSurfaceVariant} numberOfLines={1}>
                  {headerSubtitle}
                </T>
              </View>
              <Pressable
                onPress={() => {
                  setSearchOpen(prev => {
                    if (prev) setQuery('');
                    return !prev;
                  });
                }}
                accessibilityRole="button"
                accessibilityLabel={searchOpen ? tx('Close search') : tx('Search bookings')}
                style={({ pressed }) => [
                  styles.bkNavBtn,
                  searchOpen && styles.bkNavBtnActive,
                  pressed && styles.pressed,
                ]}>
                {searchOpen ? (
                  <X size={18} color={md3.primary} strokeWidth={2.2} />
                ) : (
                  <Search size={18} color={md3.onSurface} strokeWidth={2} />
                )}
              </Pressable>
              <Pressable
                onPress={() => router.push('/choose-services')}
                accessibilityRole="button"
                accessibilityLabel={tx('My services')}
                style={({ pressed }) => [styles.bkNavBtn, pressed && styles.pressed]}>
                <Sliders size={18} color={md3.primary} strokeWidth={2} />
              </Pressable>
            </Row>
          )}

          {/* Expandable search pill (always available on desktop, toggled cleanly on mobile) */}
          {searchOpen || desktop ? (
            <View style={styles.bkSearchTray}>
              <View style={styles.bkSearchBar}>
                <Search size={17} color={md3.onSurfaceVariant} strokeWidth={2} />
                <TextInput
                  autoFocus={!desktop && searchOpen}
                  value={query}
                  onChangeText={setQuery}
                  placeholder={tx('Search name, ID or address...')}
                  placeholderTextColor={md3.outline}
                  accessibilityLabel={tx('Search bookings')}
                  returnKeyType="search"
                  maxFontSizeMultiplier={1.3}
                  style={styles.bkSearchInput}
                />
                {query ? (
                  <Pressable onPress={() => setQuery('')} hitSlop={8} accessibilityRole="button" accessibilityLabel={tx('Clear search')}>
                    <X size={16} color={md3.onSurfaceVariant} />
                  </Pressable>
                ) : null}
              </View>
            </View>
          ) : null}

          {/* Integrated 4-tab status bar (single source of truth) */}
          <View style={styles.bkTabBar} accessibilityRole="tablist">
            {bookingTabs.map((st, idx) => {
              const active = tab === idx;
              const cnt = counts[idx] ?? 0;
              return (
                <Pressable
                  key={st}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                  onPress={() => selectTab(idx)}
                  style={({ pressed }) => [styles.bkTabBtn, pressed && styles.pressed]}>
                  <Row gap={3} style={styles.bkTabLabelRow}>
                    <T
                      size={12}
                      weight={active ? 700 : 500}
                      color={active ? md3.primary : md3.onSurfaceVariant}
                      numberOfLines={1}
                      maxFontSizeMultiplier={1.1}>
                      {tx(shortTabLabels[st])}
                    </T>
                    {cnt > 0 ? (
                      <View
                        style={[
                          styles.bkTabCount,
                          idx === 0
                            ? styles.bkTabCountNew
                            : active
                            ? styles.bkTabCountActive
                            : styles.bkTabCountIdle,
                        ]}>
                        <T
                          size={9.5}
                          weight={700}
                          color={idx === 0 ? colors.white : active ? md3.primary : md3.onSurfaceVariant}
                          style={styles.tabular}
                          maxFontSizeMultiplier={1}>
                          {cnt > 9 ? '9+' : cnt}
                        </T>
                      </View>
                    ) : null}
                  </Row>
                  {active ? <View style={styles.bkTabIndicator} /> : null}
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>

      <FlatList
        data={shown}
        keyExtractor={bookingKeyExtractor}
        renderItem={renderBooking}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={
          <View style={[bkWrapStyle, styles.bkDeskPad]}>
            <View style={[styles.bkEmptyCard, dark && styles.detailCardDark]}>
              <Image
                source={serviceImages[cat?.image ?? 'clipboard'].source}
                style={styles.bkEmptyIcon}
                resizeMode="contain"
                accessibilityIgnoresInvertColors
              />
              <T size={15.5} weight={700} color={md3.onSurface} style={styles.squareLabel}>
                {!cat
                  ? tx('Choose services first')
                  : hasActiveFilter
                  ? tx('No booking matches')
                  : tx('No {{status}} bookings', { status: tx(shortTabLabels[activeStatus]).toLowerCase() })}
              </T>
              <T size={13} color={md3.onSurfaceVariant} style={styles.squareLabel}>
                {!cat
                  ? tx('Pick the services you provide to receive bookings.')
                  : hasActiveFilter
                  ? tx('Try clearing your search or filter.')
                  : tx('New updates will appear here automatically.')}
              </T>
              {!cat ? (
                <Button small title={tx('Choose services')} onPress={() => router.push('/choose-services')} />
              ) : hasActiveFilter ? (
                <Button
                  small
                  kind="outline"
                  title={tx('Clear filters')}
                  onPress={() => {
                    setQuery('');
                    setFilter('all');
                  }}
                />
              ) : null}
            </View>
          </View>
        }
        contentContainerStyle={styles.bkListContent}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

// ---------------------------------------------------------------- step panels

function Quote({ booking, onSend }: { booking: Booking; onSend: (amount: number, summary: string) => void }) {
  const tx = useTx();
  const items = booking.items ?? [];
  const [prices, setPrices] = useState<string[]>(items.map(() => ''));
  const [discount, setDiscount] = useState('0');
  const [eta, setEta] = useState('45');

  const off = Number(discount) || 0;
  const sum = prices.reduce((t, p) => t + (Number(p) || 0), 0);
  const discAmt = Math.round(sum * off) / 100;
  const total = Math.round(sum * (100 - off)) / 100;
  const ok = quoteOk(prices, discount, eta);
  const tooMuch = tx('Up to {{max}}', { max: inr(MAX_ITEM_PRICE) });

  return (
    <Section style={styles.formGap}>
      <Row gap={10}>
        <IconBox icon={FileText} tone="info" box={38} />
        <View style={styles.fill}>
          <T size={15} weight={700}>
            {tx('Send your quote')}
          </T>
          <T size={12} color={colors.sub}>
            {tx('Enter MRP or selling price for each item.')}
          </T>
        </View>
      </Row>
      <Note tone="warn" text={tx('Check the prescription first. Schedule X medicines cannot be sold online.')} />
      {items.map((item, i) => (
        <Field
          key={item}
          label={item}
          placeholder="₹ 0"
          keyboardType="decimal-pad"
          value={prices[i]}
          error={Number(prices[i]) > MAX_ITEM_PRICE ? tooMuch : undefined}
          onChangeText={v => setPrices(p => p.map((x, j) => (j === i ? decimalOnly(v) : x)))}
        />
      ))}
      <Row gap={10} style={styles.topAlign}>
        <Field label={tx('Discount %')} keyboardType="number-pad" value={discount} error={off > 99 ? tx('Up to {{max}}', { max: '99%' }) : undefined} onChangeText={v => setDiscount(digitsOnly(v))} style={styles.fill} />
        <Field label={tx('Delivery in minutes')} keyboardType="number-pad" value={eta} error={Number(eta) > MAX_DELIVERY_MINUTES ? tx('Up to {{max}}', { max: '1440' }) : undefined} onChangeText={v => setEta(digitsOnly(v))} style={styles.fill} />
      </Row>
      <Card style={styles.quoteSummary}>
        <KV k={tx('Items subtotal')} v={inr(sum)} />
        {discAmt > 0 ? <KV k={tx('Discount ({{n}}%)', { n: off })} v={inr(-discAmt)} color={colors.good} /> : null}
        <Divider />
        <Total k={tx('Quote total')} v={inr(ok ? total : 0)} />
      </Card>
      <Button title={tx('Submit quote')} disabled={!ok} onPress={() => onSend(total, `${inr(total)}, ${eta} min`)} />
    </Section>
  );
}

function StepPanel({ booking, onDone }: { booking: Booking; onDone: (entry?: string, more?: Partial<Booking>) => void }) {
  const tx = useTx();
  const { state } = useStore();
  const [text, setText] = useState('');
  const [labAdvice, setLabAdvice] = useState(booking.labAdvice ?? '');
  const [picked, setPicked] = useState('');
  const step = stepOf(booking)!;
  const title = tx(step.title);

  switch (step.kind) {
    case 'code':
      return (
        <HandshakeCode
          title={title}
          offlineCapable={booking.offlineOtp}
          expected={booking.code}
          onOk={() => onDone('Verified')}
        />
      );
    case 'quote':
      return <Quote booking={booking} onSend={(amount, summary) => onDone(summary, { amount })} />;
    case 'assign':
      return (
        <Section style={styles.formGap}>
          <Row>
            <T size={15} weight={700} style={styles.fill}>
              {title}
            </T>
            {state.autoAssignStaff ? <Tag tone="ok" text={tx('Auto-assign on')} /> : null}
          </Row>
          {state.staff.length ? (
            state.staff.map(p => (
              <Radio
                key={p.id}
                left={<Face name={p.name} box={36} round />}
                title={p.name}
                text={`${p.role ?? tx('Staff')}${p.codLimit && (p.codHeld ?? 0) >= p.codLimit ? ` · ${tx('COD limit reached')}` : ''}`}
                on={picked === p.name}
                onPress={() =>
                  overCashLimit(p, booking)
                    ? notify(tx('{{name}} is at the cash limit. Pick someone else for this cash order.', { name: p.name }))
                    : setPicked(p.name)
                }
              />
            ))
          ) : (
            <Note tone="warn" text={tx('No staff added yet.')} action={tx('Add')} onAction={() => router.push('/staff')} />
          )}
          <Button title={tx('Assign')} disabled={!picked} onPress={() => onDone(picked, { assignedStaff: picked })} />
        </Section>
      );
    case 'write':
      return (
        <Section style={styles.formGap}>
          <Row gap={10}>
            <IconBox icon={FileText} tone="info" box={38} />
            <View style={styles.fill}>
              <T size={15} weight={700}>
                {title}
              </T>
              <T size={12} color={colors.sub}>
                {tx('Digitally saved to the patient Health Locker and WhatsApp.')}
              </T>
            </View>
          </Row>
          <Field
            label={title}
            multiline
            placeholder={tx('Medicines, dosage, rest and follow-up advice')}
            value={text}
            onChangeText={setText}
          />
          {booking.work === 'video' || booking.work === 'clinic' || booking.work === 'home' ? (
            <Field
              label={tx('Lab test advice (optional)')}
              placeholder={tx('e.g. HbA1c, CBC, Thyroid panel')}
              value={labAdvice}
              onChangeText={setLabAdvice}
            />
          ) : null}
          <Note tone="warn" text={tx('Do not prescribe Schedule X or narcotic medicines on a teleconsultation.')} />
          <Button
            title={tx('Send to patient')}
            disabled={!text.trim()}
            onPress={() => onDone(text.trim(), { labAdvice: labAdvice.trim() || undefined })}
          />
        </Section>
      );
    case 'photo':
      return (
        <Section style={styles.formGap}>
          <PhotoDropzone
            label={title}
            hint={tx('Attach the pathologist-signed report (PDF/photo)')}
            uri={text || undefined}
            onChange={setText}
          />
          <Button title={tx('Upload report')} disabled={!text} onPress={() => onDone(text)} />
        </Section>
      );
    case 'action':
      return (
        <Section style={styles.formGap}>
          <Row gap={10}>
            <IconBox icon={booking.work === 'video' ? Video : BadgeCheck} tone="info" box={40} />
            <View style={styles.fill}>
              <T size={15} weight={700}>
                {title}
              </T>
              <T size={12} color={colors.sub}>
                {booking.work === 'video'
                  ? tx('15-minute video room. Check patient consent and shared reports before joining.')
                  : tx('Confirm all items, batch numbers and expiry dates before sealing.')}
              </T>
            </View>
          </Row>
          <Button
            icon={booking.work === 'video' ? Video : BadgeCheck}
            title={title}
            onPress={() => {
              if (booking.work === 'video') {
                notify(tx('Demo build: calls come with the backend'));
              }
              onDone();
            }}
          />
        </Section>
      );
    case 'wait':
      return (
        <Section style={styles.formGap}>
          <Note tone="info" text={title} />
          <DemoBanner
            text={tx('Demo: simulate the next status update.')}
            action={tx('Demo: next update')}
            onAction={() => onDone()}
          />
        </Section>
      );
  }
}

// ---------------------------------------------------------------- Booking detail

export function BookingDetail() {
  const { state } = useStore();
  return isMobileApiConfigured() && state.authToken ? <LivePartnerBookingDetail /> : <DemoBookingDetail />;
}

function DemoBookingDetail() {
  const { id, decline } = useLocalSearchParams<{ id: string; decline?: string }>();
  const { state, set } = useStore();
  const tx = useTx();
  const booking = state.bookings.find(b => b.id === id);

  const [showCancel, setShowCancel] = useState(decline === '1' && booking?.status === 'new');
  const [cancelReason, setCancelReason] = useState(REJECT_REASONS[0]!);
  const [subName, setSubName] = useState('');
  const [subSalt, setSubSalt] = useState('');
  const [subPrice, setSubPrice] = useState('');
  const [actualKm, setActualKm] = useState(String(booking?.actualKm ?? booking?.distanceKm ?? 7));
  const [waitingCharge, setWaitingCharge] = useState(String(booking?.waitingCharge ?? 0));
  const [tollCharge, setTollCharge] = useState(String(booking?.tollCharge ?? 0));
  const [fareReason, setFareReason] = useState(booking?.fareReason ?? '');

  if (!booking) {
    return (
      <PartnerScreen title={tx('Not found')}>
        <Empty image="clipboard" title={tx('This booking is no longer here.')} action={tx('Go to bookings')} onAction={() => router.replace('/bookings')} />
      </PartnerScreen>
    );
  }

  const hidden = listingHidden(state);
  const dark = isDark();
  const status = bookingStatusMeta[booking.status];
  const change = (to: (b: Booking) => Booking) =>
    set(s => ({ bookings: s.bookings.map(b => (b.id === id ? to(b) : b)) }));
  const allSteps = flows[booking.work];
  const doneCount = booking.status === 'done' ? allSteps.length : booking.step;
  const settlement = booking.status === 'done' ? settle(booking.amount, booking.work === 'order') : null;
  const avatarTone = avatarToneFor(booking.id);
  const serviceImg = serviceImages[workMeta[booking.work].image].source;

  // The first estimate stays fixed, so small raises cannot add up without a reason.
  const estFare = booking.estimatedFare ?? booking.amount;
  const calcFare = fareOf(actualKm, waitingCharge, tollCharge);
  const fareOk = fareInputsOk(actualKm, waitingCharge, tollCharge);
  const canEditFare = booking.status === 'active';
  const rxEditable = booking.status === 'new' || (booking.status === 'active' && (booking.step === 0 || rxBlocks(booking)));
  const canSubstitute = booking.status === 'new' || (booking.status === 'active' && booking.step < 3);
  const subPriceOk = Number(subPrice) > 0 && Number(subPrice) <= MAX_ITEM_PRICE;
  const needsFareReason = booking.work === 'trip' && calcFare > estFare + 100;

  return (
    <PartnerScreen
      title={tx(workMeta[booking.work].label)}
      subtitle={booking.id}
      footer={
        booking.status === 'new' ? (
          <Row gap={12} style={styles.fill}>
            <Button
              kind="softDanger"
              title={tx('Decline')}
              style={styles.fill}
              onPress={() => setShowCancel(true)}
            />
            <Button
              title={tx('Accept')}
              style={styles.fill}
              disabled={hidden}
              onPress={() => change(b => ({ ...b, status: 'active' }))}
            />
          </Row>
        ) : undefined
      }>
      <View style={styles.detailStack}>
        {/* Cancel / reject with reason */}
        {showCancel && (booking.status === 'new' || booking.status === 'active') ? (
          <View style={[styles.detailCard, styles.cancelCard]}>
            <Note tone="bad" text={tx('Partner cancellations refund the customer in full and add a penalty point.')} />
            <T size={12.5} weight={700} color={md3.onSurface}>
              {tx('Select reason')}
            </T>
            <Row gap={6} style={styles.wrap}>
              {REJECT_REASONS.map(r => (
                <Chip key={r} title={tx(r)} selected={cancelReason === r} onPress={() => setCancelReason(r)} />
              ))}
            </Row>
            <Row gap={8}>
              <Button small kind="outline" title={tx('Keep booking')} onPress={() => setShowCancel(false)} style={styles.fill} />
              <Button
                small
                kind="danger"
                title={tx('Confirm decline')}
                onPress={() => {
                  change(b => ({ ...b, status: 'declined', rejectReason: cancelReason }));
                  setShowCancel(false);
                  if (decline && router.canGoBack()) {
                    router.back();
                  }
                }}
                style={styles.fill}
              />
            </Row>
          </View>
        ) : null}

        {booking.disputed ? (
          <Note
            tone="bad"
            text={tx('The customer raised a dispute. Payment is on hold.')}
            action={tx('Reply')}
            onAction={() => router.push({ pathname: '/reviews', params: { tab: 'disputes' } })}
          />
        ) : null}

        {hidden && booking.status === 'new' ? (
          <Note
            tone="bad"
            text={tx('Update your expired or missing licence before accepting requests.')}
            action={tx('Fix')}
            onAction={() => router.push('/compliance')}
          />
        ) : null}

        {/* Hero request card */}
        <View style={[styles.detailCard, dark && styles.detailCardDark]}>
          <Row style={styles.topAlign} gap={12}>
            <View style={[styles.heroAvatar, { backgroundColor: avatarTone.bg }]}>
              <T size={16} weight={700} color={avatarTone.fg}>
                {initialsOf(booking.title)}
              </T>
            </View>
            <View style={styles.fill}>
              <Row gap={8} style={styles.topAlign}>
                <T size={17.5} weight={700} color={md3.onSurface} style={styles.fill} numberOfLines={2}>
                  {booking.title}
                </T>
                <Tag text={tx(status.label)} tone={status.tone} />
              </Row>
              <T size={13} color={md3.onSurfaceVariant} style={styles.detailHeroSub}>
                {booking.detail}
              </T>
            </View>
          </Row>

          {/* Compact meta strip: Time + Amount + Service icon */}
          <View style={styles.detailMetaGrid}>
            <View style={styles.detailMetaBox}>
              <Row gap={6}>
                <Clock size={14} color={md3.primary} strokeWidth={2.2} />
                <T size={11} weight={600} color={md3.onSurfaceVariant}>
                  {tx('Scheduled')}
                </T>
              </Row>
              <T size={13.5} weight={700} color={md3.onSurface} numberOfLines={2}>
                {booking.when}
              </T>
            </View>
            <View style={styles.detailMetaDivider} />
            <View style={styles.detailMetaBox}>
              <Row gap={6}>
                <IndianRupee size={14} color={md3.primary} strokeWidth={2.2} />
                <T size={11} weight={600} color={md3.onSurfaceVariant}>
                  {booking.amount > 0 ? tx('Amount') : tx('Pricing')}
                </T>
              </Row>
              <T size={15} weight={700} color={md3.primary} style={styles.tabular} numberOfLines={1}>
                {booking.amount > 0 ? inr(booking.amount) : tx('Send quote')}
              </T>
            </View>
            <Image source={serviceImg} style={styles.detailHeroIcon} resizeMode="contain" accessibilityIgnoresInvertColors />
          </View>

          {/* Attribute pills */}
          {booking.beneficiary || booking.paymentMode || booking.distanceKm || booking.followUpDays ? (
            <Row gap={6} style={styles.wrap}>
              {booking.beneficiary ? <Tag tone="plain" text={tx('For {{who}}', { who: tx(booking.beneficiary) })} /> : null}
              {booking.paymentMode ? <Tag tone={booking.paymentMode === 'Online' ? 'ok' : 'warn'} text={tx(booking.paymentMode)} /> : null}
              {booking.distanceKm ? <Tag tone="plain" text={`${booking.distanceKm} km`} /> : null}
              {booking.followUpDays ? <Tag tone="info" text={tx('Free {{n}}d follow-up', { n: booking.followUpDays })} /> : null}
            </Row>
          ) : null}

          {/* Location pill (shown only when dedicated customer dispatch card has no pickup/drop) */}
          {booking.address && !booking.pickupAddress && !booking.dropAddress ? (
            <Row gap={8} style={styles.detailAddressBox}>
              <MapPin size={15} color={md3.primary} strokeWidth={2.1} />
              <T size={12.5} weight={500} color={md3.onSurface} style={styles.fill}>
                {booking.address}
              </T>
            </Row>
          ) : null}
        </View>

        {/* Quick contact & navigation pills */}
        <Row gap={10}>
          <Pressable
            accessibilityRole="button"
            onPress={() => notify(tx('Demo build: in-app chat connects with the backend'))}
            style={({ pressed }) => [styles.quickPillBtn, dark && styles.detailCardDark, pressed && styles.cardPressed]}>
            <MessageCircle size={17} color={md3.primary} strokeWidth={2.1} />
            <T size={13} weight={600} color={md3.onSurface}>
              {tx('Chat')}
            </T>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => notify(tx('Demo build: calling connects with the backend'))}
            style={({ pressed }) => [styles.quickPillBtn, dark && styles.detailCardDark, pressed && styles.cardPressed]}>
            <Phone size={17} color={md3.primary} strokeWidth={2.1} />
            <T size={13} weight={600} color={md3.onSurface} numberOfLines={1}>
              {booking.work === 'trip' ? tx('Direct call') : tx('Masked call')}
            </T>
          </Pressable>
          {booking.status === 'active' ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => setShowCancel(!showCancel)}
              style={({ pressed }) => [styles.quickCancelBtn, pressed && styles.cardPressed]}>
              <Ban size={16} color={colors.bad} strokeWidth={2.1} />
              <T size={13} weight={600} color={colors.bad}>
                {tx('Cancel')}
              </T>
            </Pressable>
          ) : null}
        </Row>

        {/* Customer & dispatch details card (helpful for riders, ambulance crews, phlebotomists & doctors) */}
        {booking.customerName || booking.customerPhone || booking.pickupAddress || booking.dropAddress || booking.emergencyContact || booking.dispatchNote ? (
          <View style={[styles.detailCard, dark && styles.detailCardDark]}>
            <Row gap={8}>
              <User size={16} color={md3.primary} strokeWidth={2.2} />
              <T size={14.5} weight={700} color={md3.onSurface} style={styles.fill}>
                {tx('Customer & dispatch details')}
              </T>
              {booking.bloodGroup ? (
                <View style={styles.bloodBadge}>
                  <T size={11} weight={700} color="#C62828" maxFontSizeMultiplier={1}>
                    {booking.bloodGroup}
                  </T>
                </View>
              ) : null}
            </Row>

            {/* Primary contact */}
            {booking.customerName || booking.customerPhone ? (
              <Row gap={10} style={styles.dispatchRow}>
                <View style={[styles.dispatchIconWell, { backgroundColor: md3.primaryContainer }]}>
                  <User size={16} color={md3.primary} strokeWidth={2.1} />
                </View>
                <View style={styles.fill}>
                  <T size={14} weight={700} color={md3.onSurface} numberOfLines={1}>
                    {booking.customerName ?? booking.title}
                  </T>
                  <T size={12} color={md3.onSurfaceVariant} numberOfLines={1}>
                    {[booking.ageGender, booking.customerPhone].filter(Boolean).join(' · ')}
                  </T>
                </View>
                {booking.customerPhone ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={tx('Call customer')}
                    onPress={() => notify(tx('Demo build: calling {{phone}} connects with the backend', { phone: booking.customerPhone ?? '' }))}
                    style={({ pressed }) => [styles.dispatchActionCircle, pressed && styles.pressed]}>
                    <Phone size={15} color={md3.primary} strokeWidth={2.2} />
                  </Pressable>
                ) : null}
              </Row>
            ) : null}

            {/* Pickup location + landmark */}
            {booking.pickupAddress ? (
              <Row gap={10} style={[styles.dispatchRow, styles.topAlign]}>
                <View style={[styles.dispatchIconWell, { backgroundColor: dark ? '#0D2928' : hh24Brand.aquaSoft }]}>
                  <MapPin size={16} color={dark ? '#5EC4BC' : '#0E6B64'} strokeWidth={2.2} />
                </View>
                <View style={styles.fill}>
                  <T size={11} weight={700} color={md3.onSurfaceVariant}>
                    {booking.work === 'trip' ? tx('Pickup location') : tx('Customer address')}
                  </T>
                  <T size={13.5} weight={600} color={md3.onSurface}>
                    {booking.pickupAddress}
                  </T>
                  {booking.landmark ? (
                    <T size={12} color={md3.onSurfaceVariant} style={styles.dispatchSub}>
                      {tx('Landmark: {{text}}', { text: booking.landmark })}
                    </T>
                  ) : null}
                </View>
              </Row>
            ) : null}

            {/* Drop / Hospital destination (ambulance / transfers) */}
            {booking.dropAddress ? (
              <Row gap={10} style={[styles.dispatchRow, styles.topAlign]}>
                <View style={[styles.dispatchIconWell, { backgroundColor: md3.primaryContainer }]}>
                  <Navigation2 size={15} color={md3.primary} strokeWidth={2.2} />
                </View>
                <View style={styles.fill}>
                  <T size={11} weight={700} color={md3.onSurfaceVariant}>
                    {tx('Drop destination')}
                  </T>
                  <T size={13.5} weight={600} color={md3.onSurface}>
                    {booking.dropAddress}
                  </T>
                </View>
                {booking.distanceKm ? (
                  <View style={styles.reqCountPill}>
                    <T size={11} weight={700} color={md3.primary} style={styles.tabular}>
                      {`${booking.distanceKm} km`}
                    </T>
                  </View>
                ) : null}
              </Row>
            ) : null}

            {/* Emergency contact */}
            {booking.emergencyContact ? (
              <Row gap={10} style={styles.dispatchRow}>
                <View style={[styles.dispatchIconWell, { backgroundColor: dark ? '#5C221B' : hh24Brand.coralSoft }]}>
                  <Phone size={15} color={dark ? '#FF9A8C' : '#C62828'} strokeWidth={2.2} />
                </View>
                <View style={styles.fill}>
                  <T size={11} weight={700} color={md3.onSurfaceVariant}>
                    {tx('Emergency contact')}
                  </T>
                  <T size={13} weight={600} color={md3.onSurface}>
                    {booking.emergencyContact}
                  </T>
                </View>
              </Row>
            ) : null}

            {/* Special instruction / rider or ambulance note */}
            {booking.dispatchNote ? (
              <Row gap={9} style={[styles.dispatchNoteBox, dark && styles.dispatchNoteBoxDark]}>
                <AlertTriangle size={16} color={dark ? '#F4C36E' : '#8A5300'} strokeWidth={2.2} />
                <View style={styles.fill}>
                  <T size={11} weight={700} color={dark ? '#F4C36E' : '#8A5300'}>
                    {booking.work === 'trip'
                      ? tx('Ambulance crew note')
                      : booking.work === 'order'
                      ? tx('Rider instruction')
                      : tx('Visit note')}
                  </T>
                  <T size={12.5} weight={500} color={md3.onSurface}>
                    {booking.dispatchNote}
                  </T>
                </View>
              </Row>
            ) : null}

            {/* One-tap Navigate action for field/delivery/ambulance requests */}
            {booking.pickupAddress || booking.dropAddress ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => notify(tx('Demo build: turn-by-turn navigation opens with live maps'))}
                style={({ pressed }) => [styles.navigateBtn, pressed && styles.pressed]}>
                <Navigation2 size={15} color={md3.primary} strokeWidth={2.2} />
                <T size={13} weight={700} color={md3.primary}>
                  {booking.dropAddress ? tx('Navigate route') : tx('Navigate to location')}
                </T>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        {/* Shared documents & prescription items */}
        {booking.sharedDocs?.length ? (
          <View style={[styles.detailCard, dark && styles.detailCardDark]}>
            <Row gap={8}>
              <FileText size={16} color={md3.primary} strokeWidth={2.2} />
              <T size={14} weight={700} color={md3.onSurface} style={styles.fill}>
                {tx('Patient shared records & consent')}
              </T>
            </Row>
            {booking.consentAccepted ? <Tag tone="ok" text={tx('Telemedicine consent accepted')} /> : null}
            <View style={styles.detailBulletList}>
              {booking.sharedDocs.map(doc => (
                <Row key={doc} gap={8}>
                  <View style={styles.detailBulletDot} />
                  <T size={13} weight={500} color={md3.onSurface} style={styles.fill}>
                    {doc}
                  </T>
                </Row>
              ))}
            </View>
          </View>
        ) : null}

        {booking.items?.length ? (
          <View style={[styles.detailCard, dark && styles.detailCardDark]}>
            <Row gap={8}>
              <FileText size={16} color={md3.primary} strokeWidth={2.2} />
              <T size={14} weight={700} color={md3.onSurface} style={styles.fill}>
                {tx('Prescription items')}
              </T>
            </Row>
            <View style={styles.detailBulletList}>
              {booking.items.map(item => (
                <Row key={item} gap={8}>
                  <View style={styles.detailBulletDot} />
                  <T size={13.5} weight={500} color={md3.onSurface} style={styles.fill}>
                    {item}
                  </T>
                </Row>
              ))}
            </View>
          </View>
        ) : null}

        {/* Pharmacy: Prescription check + generic substitute + GST batch/expiry */}
        {booking.work === 'order' ? (
          <View style={[styles.detailCard, dark && styles.detailCardDark]}>
            <T size={15} weight={700} color={md3.onSurface}>
              {tx('Pharmacist prescription check')}
            </T>
            <Row gap={6} style={styles.wrap}>
              {(['approved', 'reupload', 'rejected'] as const).map(decision => (
                <Chip
                  key={decision}
                  title={
                    decision === 'approved'
                      ? tx('Approve Rx')
                      : decision === 'reupload'
                      ? tx('Request clearer photo')
                      : tx('Reject Rx')
                  }
                  selected={booking.rxDecision === decision}
                  onPress={() =>
                    rxEditable
                      ? change(b => ({ ...b, rxDecision: decision }))
                      : notify(tx('The prescription decision cannot change after the quote is sent.'))
                  }
                />
              ))}
            </Row>
            {canSubstitute ? (
              <>
                <Divider />
                <T size={13} weight={700} color={md3.onSurface}>
                  {tx('Suggest generic substitute')}
                </T>
                <Row gap={8} style={styles.topAlign}>
                  <Field label={tx('Substitute medicine')} placeholder="Generic name" value={subName} onChangeText={setSubName} style={styles.fill} />
                  <Field label={tx('Same salt')} placeholder="Salt" value={subSalt} onChangeText={setSubSalt} style={styles.fill} />
                </Row>
                <Row gap={8} style={styles.endAlign}>
                  <Field label={tx('New price (₹)')} keyboardType="number-pad" placeholder="₹" value={subPrice} error={subPrice && !subPriceOk ? tx('Enter a price from ₹1 to {{max}}', { max: inr(MAX_ITEM_PRICE) }) : undefined} onChangeText={v => setSubPrice(decimalOnly(v))} style={styles.fill} />
                  <Button
                    small
                    kind="outline"
                    title={tx('Propose')}
                    disabled={!subName.trim() || !subSalt.trim() || !subPriceOk}
                    onPress={() => {
                      change(b => ({
                        ...b,
                        genericSubstitute: {
                          original: b.items?.[0] ?? 'Prescribed item',
                          substitute: subName.trim(),
                          salt: subSalt.trim(),
                          price: Number(subPrice) || 0,
                        },
                      }));
                      notify(tx('Sent to customer for approval before packing'));
                    }}
                  />
                </Row>
              </>
            ) : null}
            {booking.genericSubstitute ? (
              <Note
                tone="info"
                text={tx('Suggested: {{sub}} ({{salt}}) at {{price}}. Waiting for customer approval.', {
                  sub: booking.genericSubstitute.substitute,
                  salt: booking.genericSubstitute.salt,
                  price: inr(booking.genericSubstitute.price),
                })}
              />
            ) : null}
            <KV k={tx('Batch & expiry (GST invoice)')} v={`${booking.batchNo ?? '—'} · ${booking.expiry ?? '—'}`} />
          </View>
        ) : null}

        {/* Ambulance: Live route map + final fare adjustment */}
        {booking.work === 'trip' ? (
          <View style={[styles.detailCard, dark && styles.detailCardDark]}>
            <T size={15} weight={700} color={md3.onSurface}>
              {tx('Live trip tracking & fare')}
            </T>
            <View style={styles.mapFrame}>
              <SampleMap height={180} route={ROUTE} />
            </View>
            {canEditFare ? (
              <Row gap={8} style={styles.topAlign}>
                <Field label={tx('Actual km')} keyboardType="decimal-pad" value={actualKm} onChangeText={v => setActualKm(decimalOnly(v))} style={styles.fill} />
                <Field label={tx('Waiting (₹)')} keyboardType="number-pad" value={waitingCharge} onChangeText={v => setWaitingCharge(digitsOnly(v))} style={styles.fill} />
                <Field label={tx('Tolls (₹)')} keyboardType="number-pad" value={tollCharge} onChangeText={v => setTollCharge(digitsOnly(v))} style={styles.fill} />
              </Row>
            ) : null}
            {canEditFare && !fareOk ? (
              <Note tone="bad" text={tx('Enter the real distance (up to {{km}} km), waiting and tolls.', { km: MAX_TRIP_KM })} />
            ) : null}
            {canEditFare && needsFareReason ? (
              <Field
                required
                label={tx('Reason for fare above estimate')}
                placeholder={tx('e.g. Traffic detour, extra waiting time')}
                value={fareReason}
                onChangeText={setFareReason}
              />
            ) : null}
            <View style={styles.fareSummaryBox}>
              <KV k={tx('Estimated fare')} v={inr(estFare)} />
              {canEditFare || booking.status === 'done' ? (
                <>
                  <Divider />
                  <Total
                    k={canEditFare ? tx('Calculated final fare') : tx('Final fare')}
                    v={inr(canEditFare ? calcFare : booking.amount)}
                  />
                </>
              ) : null}
            </View>
            {canEditFare ? (
              <Button
                small
                kind="outline"
                title={tx('Update final fare')}
                disabled={!fareOk || (needsFareReason && !fareReason.trim())}
                onPress={() => {
                  change(b => ({
                    ...b,
                    actualKm: Number(actualKm) || 0,
                    waitingCharge: Number(waitingCharge) || 0,
                    tollCharge: Number(tollCharge) || 0,
                    fareReason: fareReason.trim() || undefined,
                    amount: calcFare,
                    estimatedFare: estFare,
                  }));
                  notify(tx('Final fare updated'));
                }}
              />
            ) : null}
          </View>
        ) : null}

        {/* Active step panel */}
        {stepOf(booking) ? (
          <View style={[styles.stepCardWrap, dark && styles.detailCardDark]}>
            {rxBlocks(booking) ? (
              <Note
                tone="warn"
                style={styles.rxBlockNote}
                text={
                  booking.rxDecision === 'rejected'
                    ? tx('Prescription rejected. Cancel this order, or change the decision above.')
                    : booking.rxDecision === 'reupload'
                    ? tx('Waiting for a clearer prescription photo. Approve it above to continue.')
                    : tx('Approve the prescription above to send your quote.')
                }
              />
            ) : (
              <StepPanel
                key={booking.step}
                booking={booking}
                onDone={(entry, more) => change(b => advance({ ...b, ...more }, entry))}
              />
            )}
          </View>
        ) : null}

        {/* Category exception controls */}
        {booking.status === 'active' && (booking.work === 'video' || booking.work === 'clinic') ? (
          <View style={[styles.detailCard, dark && styles.detailCardDark]}>
            <Row gap={10}>
              <T size={12.5} color={md3.onSurfaceVariant} style={styles.fill}>
                {tx('Patient did not join within 10 minutes?')}
              </T>
              <Button
                small
                kind="outline"
                title={tx('Mark no-show')}
                onPress={() => {
                  change(b => ({ ...b, noShow: true, status: 'declined', rejectReason: 'Patient no-show' }));
                  notify(tx('Marked as no-show. Cancellation rule applied.'));
                }}
              />
            </Row>
          </View>
        ) : null}

        {booking.status === 'active' && booking.work === 'lab' ? (
          <View style={[styles.detailCard, dark && styles.detailCardDark]}>
            <Row gap={10}>
              <T size={12.5} color={md3.onSurfaceVariant} style={styles.fill}>
                {tx('Sample rejected at the lab? Schedule a free re-collection.')}
              </T>
              <Button
                small
                kind="outline"
                title={tx('Re-collection')}
                onPress={() => {
                  change(b => ({ ...b, recollection: true, step: 0 }));
                  notify(tx('Free re-collection scheduled'));
                }}
              />
            </Row>
          </View>
        ) : null}

        {/* Progress timeline */}
        <View style={[styles.detailCard, dark && styles.detailCardDark]}>
          <Row>
            <T size={15} weight={700} color={md3.onSurface} style={styles.fill}>
              {tx('Progress')}
            </T>
            <View style={styles.reqCountPill}>
              <T size={11} weight={700} color={md3.primary} style={styles.tabular}>
                {`${doneCount}/${allSteps.length}`}
              </T>
            </View>
          </Row>
          <Steps
            items={allSteps.map((s, i) => [
              tx(s.title),
              i < doneCount ? tx('Done') : booking.status === 'active' && i === doneCount ? tx('Now') : '',
            ])}
            done={doneCount}
          />
        </View>

        {Object.keys(booking.entries).length ? (
          <View style={[styles.detailCard, dark && styles.detailCardDark]}>
            <T size={15} weight={700} color={md3.onSurface}>
              {tx('Recorded updates')}
            </T>
            {Object.entries(booking.entries).map(([step, entry]) => (
              <KV key={step} k={tx(step)} v={entry.startsWith('file:') ? tx('Added') : entry} />
            ))}
            {booking.labAdvice ? <KV k={tx('Lab test advice')} v={booking.labAdvice} /> : null}
          </View>
        ) : null}

        {settlement ? (
          <View style={[styles.detailCard, dark && styles.detailCardDark]}>
            <Note
              tone={booking.disputed ? 'bad' : 'ok'}
              text={
                booking.disputed
                  ? tx('Order finished, but payout is on hold until the dispute closes.')
                  : tx('Finished and added to your wallet payout ledger.')
              }
            />
            <View style={styles.fareSummaryBox}>
              <KV k={tx('Order amount')} v={inr(settlement.gross)} />
              <KV
                k={tx('Fees & taxes')}
                v={inr(-(settlement.fee + settlement.gst + settlement.tcs + settlement.tds))}
              />
              <Divider />
              <Total k={tx('You receive')} v={inr(settlement.net)} />
            </View>
            <Button small kind="outline" icon={IndianRupee} title={tx('View in Wallet')} onPress={() => router.push('/wallet')} />
          </View>
        ) : null}
      </View>
    </PartnerScreen>
  );
}

const styles = themed(() => ({
  fill: { flex: 1, minWidth: 0 },
  shrink: { flexShrink: 1 },
  wrap: { flexWrap: 'wrap' },
  topAlign: { alignItems: 'flex-start' },
  pressed: { opacity: 0.78 },
  cardPressed: { opacity: 0.92, transform: [{ scale: 0.985 }] },
  page: { flex: 1, backgroundColor: md3.surface },
  topNavbarBand: {
    position: 'relative',
    backgroundColor: md3.surfaceContainerLowest,
    paddingBottom: 14,
    borderBottomLeftRadius: 26,
    borderBottomRightRadius: 26,
    borderCurve: 'continuous',
    borderBottomWidth: 1,
    borderBottomColor: md3.outlineVariant,
    boxShadow: '0 6px 18px rgba(23, 107, 135, 0.08)',
  },
  topNavbar: {
    paddingHorizontal: md3Space.md,
    gap: md3Space.sm,
    minHeight: 48,
    alignItems: 'center',
    zIndex: 1,
  },
  profileNavBtn: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: md3Space.sm,
  },
  navAvatarOuter: {
    width: 44,
    height: 44,
    position: 'relative',
  },
  navAvatarWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: md3.surfaceContainerLowest,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    backgroundColor: md3.primaryContainer,
    ...md3Elevation.level1,
  },
  navCameraBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: md3.primary,
    borderWidth: 1.5,
    borderColor: md3.surfaceContainerLowest,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navAvatarImg: { width: 40, height: 40, borderRadius: 20 },
  navNameStack: { flex: 1, minWidth: 0, gap: 1 },
  navCircleBtn: {
    width: 42,
    height: 42,
    borderRadius: md3Shape.full,
    backgroundColor: md3.surfaceContainerLowest,
    alignItems: 'center',
    justifyContent: 'center',
    ...md3Elevation.level1,
  },
  navLangBtn: { gap: 1 },
  navLangCode: { lineHeight: 10, letterSpacing: 0.2 },
  bellDot: {
    position: 'absolute',
    top: 9,
    right: 10,
    width: 8,
    height: 8,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: md3.surfaceContainerLowest,
    backgroundColor: hh24Brand.coral,
  },
  searchPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: md3Space.xs + 2,
    minHeight: 48,
    borderRadius: md3Shape.full,
    borderCurve: 'continuous',
    backgroundColor: md3.surfaceContainerLowest,
    paddingHorizontal: md3Space.md,
    borderWidth: 1,
    borderColor: md3.outlineVariant,
    ...md3Elevation.level1,
  },
  searchPillInput: {
    flex: 1,
    minHeight: 44,
    fontFamily: font[400],
    fontSize: 14.5,
    color: md3.onSurface,
    padding: 0,
  },
  searchBlock: { gap: md3Space.xs },
  filterCircle: {
    width: 48,
    height: 48,
    borderRadius: md3Shape.full,
    backgroundColor: md3.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: md3.outlineVariant,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    ...md3Elevation.level1,
  },
  filterCircleActive: {
    backgroundColor: md3.primary,
    borderColor: md3.primary,
  },
  filterCountBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    backgroundColor: '#C62828',
    borderWidth: 1.5,
    borderColor: md3.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeFilterStrip: { paddingHorizontal: md3Space.md, gap: md3Space.xs, alignItems: 'center' },
  activeFilterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 30,
    paddingHorizontal: 11,
    borderRadius: md3Shape.full,
    backgroundColor: md3.primaryContainer,
  },
  activeFilterPillUrgent: { backgroundColor: '#C62828' },
  clearFilterLink: { paddingHorizontal: 8, paddingVertical: 6 },
  sheetOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheetBackdrop: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
  },
  sheetCard: {
    backgroundColor: md3.surfaceContainerLowest,
    borderTopLeftRadius: md3Shape.extraLarge,
    borderTopRightRadius: md3Shape.extraLarge,
    paddingHorizontal: md3Space.lg,
    paddingTop: md3Space.sm,
    gap: md3Space.lg,
    boxShadow: '0 -8px 28px rgba(0, 0, 0, 0.22)',
  },
  sheetHandle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: md3.outlineVariant,
  },
  sheetHeader: { alignItems: 'center', gap: md3Space.sm },
  sheetCloseBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: md3.surfaceContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetGroup: { gap: md3Space.xs + 2 },
  sheetChip: {
    minHeight: 40,
    paddingHorizontal: md3Space.md,
    borderRadius: md3Shape.full,
    borderCurve: 'continuous',
    backgroundColor: md3.surfaceContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetChipOn: { backgroundColor: md3.primary },
  sheetChipUrgent: { backgroundColor: '#C62828' },
  sheetApplyBtn: {
    minHeight: 50,
    borderRadius: md3Shape.full,
    borderCurve: 'continuous',
    backgroundColor: md3.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: md3Space.xs,
  },
  featureBanner: {
    borderRadius: md3Shape.largeIncreased,
    borderCurve: 'continuous',
    backgroundColor: hh24Brand.trustBlue,
    padding: md3Space.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: md3Space.sm,
    overflow: 'hidden',
    position: 'relative',
    ...md3Elevation.level2,
  },
  bannerArcLarge: {
    position: 'absolute',
    right: -36,
    top: -40,
    width: 170,
    height: 170,
    borderRadius: 85,
    backgroundColor: 'rgba(85, 184, 176, 0.30)',
  },
  bannerArcSmall: {
    position: 'absolute',
    right: 46,
    bottom: -48,
    width: 112,
    height: 112,
    borderRadius: 56,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
  },
  bannerCopy: { flex: 1, minWidth: 0, gap: 6, zIndex: 1 },
  bannerCta: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
    paddingHorizontal: md3Space.md,
    paddingVertical: 8,
    borderRadius: md3Shape.full,
    borderCurve: 'continuous',
    backgroundColor: colors.white,
  },
  bannerArtWrap: { zIndex: 1 },
  bannerIcon: { width: 84, height: 84 },
  scrollBody: { paddingBottom: 104 },
  scrollBodyAfterNav: { paddingTop: 4 },
  dashStack: { gap: md3Space.md + 2, paddingTop: md3Space.xs },
  viewAllLink: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  starterCard: {
    gap: md3Space.sm,
    padding: md3Space.md,
    borderRadius: md3Shape.largeIncreased,
    borderCurve: 'continuous',
    backgroundColor: md3.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: md3.outlineVariant,
  },
  starterGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: md3Space.xs },
  starterTile: {
    width: '48.2%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: md3Space.xs + 2,
    paddingVertical: md3Space.xs + 2,
    paddingHorizontal: md3Space.sm,
    borderRadius: md3Shape.medium,
    borderCurve: 'continuous',
    backgroundColor: md3.surface,
    borderWidth: 1,
    borderColor: md3.outlineVariant,
  },
  starterTileDesk: { width: '23.8%' },
  alertPad: { paddingHorizontal: md3Space.md, gap: md3Space.xs },
  padH: { paddingHorizontal: md3Space.md },
  toolsWrap: { paddingHorizontal: md3Space.md, gap: md3Space.sm },
  squareGridStack: { gap: md3Space.xs },
  squareRow: { flexDirection: 'row', gap: md3Space.xs },
  squareToolTile: {
    flex: 1,
    minWidth: 0,
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingHorizontal: 3,
    paddingVertical: 4,
    borderRadius: md3Shape.medium + 2,
    borderCurve: 'continuous',
    backgroundColor: md3.surfaceContainerLowest,
    borderWidth: 0,
    position: 'relative',
    boxShadow: '0 4px 14px rgba(38, 55, 70, 0.08), 0 1px 3px rgba(38, 55, 70, 0.04)',
  },
  squareToolTileUrgent: {
    backgroundColor: '#C62828',
    boxShadow: '0 6px 16px rgba(198, 40, 40, 0.38), 0 2px 6px rgba(198, 40, 40, 0.22)',
  },
  squareIcon: { width: 46, height: 46 },
  urgentBeaconBox: {
    width: 46,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  urgentRing: {
    position: 'absolute',
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.white,
  },
  urgentCore: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  squareBadgeUrgent: { backgroundColor: colors.white },
  squareToolTileDark: {
    boxShadow: '0 4px 12px rgba(0, 0, 0, 0.30)',
  },
  squareSpacer: { flex: 1, minWidth: 0, aspectRatio: 1 },
  squareLabel: { textAlign: 'center' },
  squareBadge: {
    position: 'absolute',
    top: 5,
    right: 5,
    minWidth: 16,
    height: 16,
    paddingHorizontal: 4,
    borderRadius: md3Shape.full,
    backgroundColor: '#C62828',
    alignItems: 'center',
    justifyContent: 'center',
  },
  squareDot: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  apptCard: {
    backgroundColor: md3.surfaceContainerLowest,
    borderRadius: md3Shape.largeIncreased,
    borderCurve: 'continuous',
    padding: md3Space.md,
    gap: md3Space.sm,
    borderWidth: 1,
    borderColor: md3.outlineVariant,
    ...md3Elevation.level1,
  },
  apptBody: { gap: md3Space.sm },
  apptAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  apptDetail: { marginTop: 1 },
  apptActions: { paddingTop: 2 },
  twoColDesk: { flexDirection: 'row', gap: md3Space.md, alignItems: 'flex-start', paddingHorizontal: md3Space.md },
  listBlock: { paddingHorizontal: md3Space.md, gap: md3Space.sm },
  listBlockDesk: { paddingHorizontal: 0, gap: md3Space.sm },
  reqSection: { gap: md3Space.sm },
  reqCarouselWrap: { gap: md3Space.xs + 2 },
  reqSliderMob: { paddingHorizontal: md3Space.md, gap: md3Space.sm, paddingVertical: 2 },
  reqSliderDesk: { gap: md3Space.sm, paddingVertical: 2 },
  reqCountPill: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 6,
    borderRadius: md3Shape.full,
    backgroundColor: md3.primaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reqDotsRow: { flexDirection: 'row', gap: 5, justifyContent: 'center', alignItems: 'center' },
  reqDot: {
    width: 6,
    height: 5,
    borderRadius: 3,
    backgroundColor: md3.outlineVariant,
  },
  reqDotActive: {
    width: 18,
    backgroundColor: md3.primary,
  },
  emptyCard: {
    backgroundColor: md3.surfaceContainerLowest,
    borderRadius: md3Shape.largeIncreased,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: md3.outlineVariant,
    overflow: 'hidden',
  },
  insightsHead: { marginBottom: md3Space.xs + 2 },
  holidayStrip: {
    gap: md3Space.xs,
    paddingHorizontal: md3Space.md,
    paddingVertical: md3Space.sm,
    borderRadius: md3Shape.large,
    borderCurve: 'continuous',
    backgroundColor: md3.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: md3.outlineVariant,
  },
  holidayRow: { alignItems: 'flex-end' },
  singleCol: { gap: md3Space.lg },
  bkNavbar: {
    flexShrink: 0,
    backgroundColor: md3.surfaceContainerLowest,
    borderBottomWidth: 1,
    borderBottomColor: md3.outlineVariant,
    boxShadow: '0 2px 10px rgba(38, 55, 70, 0.05)',
    zIndex: 2,
  },
  bkNavbarDark: {
    boxShadow: '0 2px 10px rgba(0, 0, 0, 0.28)',
  },
  bkFullW: { width: '100%' },
  bkDeskWrap: { width: '100%', maxWidth: 1040, alignSelf: 'center' },
  bkNavTopRow: { paddingHorizontal: md3Space.md, paddingBottom: md3Space.xs + 2, alignItems: 'center' },
  bkNavIconWrap: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  bkNavIcon: { width: 38, height: 38 },
  bkNavBtn: {
    width: 40,
    height: 40,
    borderRadius: md3Shape.full,
    backgroundColor: md3.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bkNavBtnActive: { backgroundColor: md3.primaryContainer },
  bkSearchTray: { paddingHorizontal: md3Space.md, paddingBottom: md3Space.xs + 2 },
  bkSearchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 42,
    borderRadius: md3Shape.full,
    borderCurve: 'continuous',
    backgroundColor: md3.surface,
    paddingHorizontal: md3Space.md - 2,
    borderWidth: 1,
    borderColor: md3.outlineVariant,
  },
  bkSearchInput: {
    flex: 1,
    minHeight: 40,
    fontFamily: font[400],
    fontSize: 14,
    color: md3.onSurface,
    padding: 0,
  },
  bkTabBar: { flexDirection: 'row', paddingHorizontal: md3Space.xs },
  bkTabBtn: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    paddingHorizontal: 4,
  },
  bkTabLabelRow: { alignItems: 'center' },
  bkTabCount: {
    minWidth: 16,
    height: 16,
    paddingHorizontal: 4,
    borderRadius: md3Shape.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bkTabCountNew: { backgroundColor: '#C62828' },
  bkTabCountActive: { backgroundColor: md3.primaryContainer },
  bkTabCountIdle: { backgroundColor: md3.surfaceContainer },
  bkTabIndicator: {
    position: 'absolute',
    bottom: 0,
    left: 12,
    right: 12,
    height: 3,
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
    backgroundColor: md3.primary,
  },
  bkListContent: { paddingTop: md3Space.sm + 2, paddingBottom: 112, gap: md3Space.sm + 2, flexGrow: 1 },
  bkListHeader: { gap: md3Space.xs + 2 },
  bkAlertStack: { paddingHorizontal: md3Space.md, gap: md3Space.xs },
  bkFilterStrip: { paddingHorizontal: md3Space.md, gap: md3Space.xs, paddingBottom: 2 },
  bkFilterChip: {
    minHeight: 34,
    paddingHorizontal: md3Space.md - 2,
    borderRadius: md3Shape.full,
    borderCurve: 'continuous',
    backgroundColor: md3.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: md3.outlineVariant,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bkFilterChipOn: { backgroundColor: md3.primary, borderColor: md3.primary },
  bkFilterChipUrgent: { backgroundColor: '#C62828', borderColor: '#C62828' },
  bkDeskPad: { paddingHorizontal: md3Space.md },
  bkCard: {
    flexDirection: 'row',
    backgroundColor: md3.surfaceContainerLowest,
    borderRadius: md3Shape.large + 2,
    borderCurve: 'continuous',
    overflow: 'hidden',
    boxShadow: '0 4px 14px rgba(38, 55, 70, 0.08), 0 1px 3px rgba(38, 55, 70, 0.04)',
  },
  bkAccentBar: { width: 4 },
  bkCardInner: { flex: 1, minWidth: 0, padding: md3Space.md - 2, gap: 9 },
  bkMetaTop: { alignItems: 'center' },
  bkIdBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: md3.surface,
  },
  bkUrgentPill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: md3Shape.full,
    backgroundColor: '#C62828',
  },
  bkAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bkDetail: { marginTop: 2 },
  bkInfoChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: md3Shape.full,
    backgroundColor: md3.surface,
  },
  bkAddressRow: { alignItems: 'center' },
  bkFooterNew: { paddingTop: 4 },
  bkBtnDecline: {
    flex: 1,
    minHeight: 42,
    borderRadius: md3Shape.full,
    borderCurve: 'continuous',
    backgroundColor: colors.redTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bkBtnAccept: {
    flex: 1.4,
    minHeight: 42,
    borderRadius: md3Shape.full,
    borderCurve: 'continuous',
    backgroundColor: md3.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bkBtnDisabled: { opacity: 0.45 },
  bkFooterActive: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 4 },
  bkProgressWrap: { flex: 1, minWidth: 0, gap: 6 },
  bkCallCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: md3.primaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bkBtnContinue: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: md3Shape.full,
    borderCurve: 'continuous',
    backgroundColor: md3.primary,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  bkFooterDone: { paddingTop: 4, alignItems: 'center' },
  bkEmptyCard: {
    backgroundColor: md3.surfaceContainerLowest,
    borderRadius: md3Shape.largeIncreased,
    borderCurve: 'continuous',
    paddingVertical: md3Space.xxl,
    paddingHorizontal: md3Space.lg,
    alignItems: 'center',
    gap: md3Space.xs + 2,
    boxShadow: '0 4px 14px rgba(38, 55, 70, 0.07)',
  },
  bkEmptyIcon: { width: 76, height: 76, marginBottom: 4 },
  metaLine: { marginTop: 4 },
  badgeStrip: { flexWrap: 'wrap', marginTop: 6 },
  amountRight: { marginLeft: 'auto' },
  tabular: { fontVariant: ['tabular-nums'] },
  stepMeter: { gap: 6, paddingTop: 4 },
  sampleFooter: { textAlign: 'center', paddingHorizontal: md3Space.lg, paddingTop: md3Space.xs },
  formGap: { gap: 11 },
  rxBlockNote: { margin: md3Space.sm },
  detailStack: { paddingHorizontal: md3Space.md, paddingTop: md3Space.xs + 2, paddingBottom: md3Space.lg, gap: md3Space.md },
  detailCard: {
    backgroundColor: md3.surfaceContainerLowest,
    borderRadius: md3Shape.largeIncreased,
    borderCurve: 'continuous',
    padding: md3Space.md,
    gap: md3Space.sm + 2,
    boxShadow: '0 4px 14px rgba(38, 55, 70, 0.08), 0 1px 3px rgba(38, 55, 70, 0.04)',
  },
  detailCardDark: {
    boxShadow: '0 4px 12px rgba(0, 0, 0, 0.30)',
  },
  stepCardWrap: {
    backgroundColor: md3.surfaceContainerLowest,
    borderRadius: md3Shape.largeIncreased,
    borderCurve: 'continuous',
    overflow: 'hidden',
    boxShadow: '0 4px 14px rgba(38, 55, 70, 0.08), 0 1px 3px rgba(38, 55, 70, 0.04)',
  },
  cancelCard: { borderWidth: 1, borderColor: colors.red },
  heroAvatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailHeroSub: { marginTop: 2 },
  detailMetaGrid: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: md3Space.sm,
    backgroundColor: md3.surface,
    borderRadius: md3Shape.large,
    borderCurve: 'continuous',
    paddingVertical: md3Space.sm,
    paddingHorizontal: md3Space.sm + 2,
  },
  detailMetaBox: { flex: 1, minWidth: 0, gap: 2 },
  detailMetaDivider: { width: 1, height: 32, backgroundColor: md3.outlineVariant },
  detailHeroIcon: { width: 42, height: 42 },
  detailAddressBox: {
    backgroundColor: md3.surface,
    borderRadius: md3Shape.medium + 2,
    borderCurve: 'continuous',
    paddingVertical: md3Space.xs + 2,
    paddingHorizontal: md3Space.sm,
  },
  quickPillBtn: {
    flex: 1,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: md3Space.sm,
    borderRadius: md3Shape.full,
    borderCurve: 'continuous',
    backgroundColor: md3.surfaceContainerLowest,
    boxShadow: '0 3px 10px rgba(38, 55, 70, 0.07)',
  },
  quickCancelBtn: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: md3Space.md,
    borderRadius: md3Shape.full,
    borderCurve: 'continuous',
    backgroundColor: colors.redTint,
  },
  bloodBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: md3Shape.full,
    backgroundColor: '#FDECEC',
  },
  dispatchRow: { alignItems: 'center', paddingVertical: 2 },
  dispatchIconWell: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dispatchSub: { marginTop: 2 },
  dispatchActionCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: md3.primaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dispatchNoteBox: {
    backgroundColor: '#FDF0DA',
    borderRadius: md3Shape.medium + 2,
    borderCurve: 'continuous',
    paddingVertical: md3Space.xs + 2,
    paddingHorizontal: md3Space.sm,
    alignItems: 'flex-start',
  },
  dispatchNoteBoxDark: { backgroundColor: '#3A2C14' },
  navigateBtn: {
    minHeight: 40,
    borderRadius: md3Shape.full,
    borderCurve: 'continuous',
    backgroundColor: md3.primaryContainer,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  detailBulletList: { gap: 6 },
  detailBulletDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: hh24Brand.aqua },
  fareSummaryBox: {
    backgroundColor: md3.surface,
    borderRadius: md3Shape.large,
    borderCurve: 'continuous',
    padding: md3Space.sm + 2,
    gap: 8,
  },
  endAlign: { alignItems: 'flex-end' },
  quoteSummary: { backgroundColor: colors.bg, gap: 7 },
  mapFrame: { borderRadius: md3Shape.large, borderCurve: 'continuous', overflow: 'hidden' },
}));
