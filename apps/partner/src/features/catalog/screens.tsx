import React, { memo, useCallback, useMemo, useRef, useState, type ComponentRef } from 'react';
import { FlatList, Image, KeyboardAvoidingView, Pressable, ScrollView, TextInput, View, type ListRenderItemInfo } from 'react-native';
import { router, useCanGoBack, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { isMobileApiConfigured } from '@core/api';
import { LiveCatalogSetup } from '../onboarding/LivePartnerSetup';
import { useTx } from '@shared/i18n';
import { colors, font, isDark, themed } from '@shared/theme';
import { serviceImages } from '@shared/images';
import {
  BottomBar,
  Button,
  Chip,
  Divider,
  Header,
  Note,
  Row,
  Section,
  SectionTitle,
  ServiceImage,
  T,
  Tag,
  Toggle,
} from '@shared/components/ui';
import { PageBar } from '@shared/components/PageBar';
import { Empty, IconBox, Segments } from '@shared/components/blocks';
import { notify } from '@shared/components/Toast';
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Building2,
  CalendarDays,
  Check,
  ChevronRight,
  CircleAlert,
  ClipboardList,
  Clock,
  FileCheck,
  IndianRupee,
  Landmark,
  Layers,
  LayoutDashboard,
  MapPin,
  Pencil,
  Phone,
  Plus,
  Receipt,
  Search,
  ShieldCheck,
  Upload,
  Users,
  X,
} from '../../components/icons';
import { M3Button, M3Card, M3LinearProgress, M3SearchBar, M3TextField } from '../../components/MD3';
import {
  complianceSummary,
  DocumentsList,
  PartnerNavRail,
  PartnerScreen,
  PartnerSidebar,
  useIsDesktop,
  useWindowClass,
} from '../../components/PartnerUI';
import { hh24Brand, md3, md3Breakpoints, md3Shape, md3Space } from '../../theme/md3';
import { categories, CATEGORY_IDS, type CategoryId } from '../../categories/registry';
import {
  COMMON_BASELINE_FIELDS,
  COMMON_ONBOARDING_DOCS,
  SERVICE_ONBOARDING_CONFIG,
  type AcceptedMime,
  type OnboardingDocDef,
} from '../../config/serviceOnboardingConfig';
import {
  validateBankAccount,
  validateGstin,
  validateIfsc,
  validatePan,
} from '../../lib/onboardingValidators';
import {
  chooseCategory,
  toggleSelectedCategory,
  useStore,
  type CommonKycData,
  type OnboardingStatus,
} from '../../lib/store';

function formatMimeLabel(mimes: AcceptedMime[]): string {
  const hasPdf = mimes.includes('application/pdf');
  const hasImg = mimes.some(m => m.startsWith('image/'));
  if (hasPdf && hasImg) return 'PDF / JPG / PNG';
  if (hasPdf) return 'PDF';
  return 'JPG / PNG';
}

function onboardingStatusMeta(status: OnboardingStatus): { label: string; tone: 'plain' | 'info' | 'warn' | 'ok' | 'bad' } {
  switch (status) {
    case 'APPROVED':
      return { label: 'Approved', tone: 'ok' };
    case 'SUBMITTED':
      return { label: 'Submitted', tone: 'info' };
    case 'UNDER_REVIEW':
      return { label: 'Under review', tone: 'info' };
    case 'CHANGES_REQUESTED':
      return { label: 'Changes requested', tone: 'warn' };
    case 'REJECTED':
      return { label: 'Rejected', tone: 'bad' };
    default:
      return { label: 'Draft', tone: 'plain' };
  }
}

function docAutoFetchKind(
  doc: OnboardingDocDef,
  uploadedDocs: Record<string, { uri?: string } | undefined>,
  common: CommonKycData,
): 'file' | 'id' | null {
  if (uploadedDocs[doc.id] || (doc.sharedKey && uploadedDocs[doc.sharedKey])) return 'file';
  if (!doc.sharedKey) return null;
  if (doc.sharedKey === 'pan' && (common.panNumber ?? '').trim().length > 0) return 'id';
  if (doc.sharedKey === 'gstin' && ((common.gstin ?? '').trim().length > 0 || !!common.gstExempt)) return 'id';
  if (doc.sharedKey === 'hfr_id' && (common.abdmHfrId ?? '').trim().length > 0) return 'id';
  if (doc.sharedKey === 'hpr_id' && (common.abdmHprId ?? '').trim().length > 0) return 'id';
  return null;
}

function fieldIconFor(key: string, label: string, defaultVerify = false) {
  const k = `${key} ${label}`.toLowerCase();
  if (k.includes('phone') || k.includes('contact')) return Phone;
  if (k.includes('hour') || k.includes('time') || k.includes('sla') || k.includes('duration') || k.includes('slot') || k.includes('day') || k.includes('turnaround')) return Clock;
  if (k.includes('year') || k.includes('date')) return CalendarDays;
  if (k.includes('fee') || k.includes('price') || k.includes('rate') || k.includes('deposit') || k.includes('charge') || k.includes('rent') || k.includes('moq') || k.includes('value') || k.includes('package') || k.includes('pass')) return IndianRupee;
  if (k.includes('radius') || k.includes('area') || k.includes('state') || k.includes('district')) return MapPin;
  if (k.includes('count') || k.includes('size') || k.includes('bed') || k.includes('fleet') || k.includes('vehicle') || k.includes('staff')) return Users;
  if (k.includes('authority') || k.includes('council') || k.includes('body') || k.includes('department') || k.includes('clinic') || k.includes('centre') || k.includes('hospital') || k.includes('agency')) return Building2;
  return defaultVerify ? ShieldCheck : FileCheck;
}

// ---------------------------------------------------------------- Memoized service tile

type ServiceTileProps = {
  id: CategoryId;
  title: string;
  blurb: string;
  authority: string;
  verifyCount: number;
  docCount: number;
  image: (typeof categories)[CategoryId]['image'];
  release: 1 | 2;
  isOn: boolean;
  done: boolean;
  desktop: boolean;
  onToggle: (id: CategoryId) => void;
  onSetup: (id: CategoryId) => void;
};

const ServiceTile = memo(function ServiceTile({
  id,
  title,
  blurb,
  authority,
  verifyCount,
  docCount,
  image,
  release,
  isOn,
  done,
  desktop,
  onToggle,
  onSetup,
}: ServiceTileProps) {
  const tx = useTx();
  const dark = isDark();
  const handleToggle = useCallback(() => onToggle(id), [id, onToggle]);
  const handleSetup = useCallback(() => onSetup(id), [id, onSetup]);
  const [confirmRemove, setConfirmRemove] = useState(false);

  return (
    <View
      style={[
        styles.csCard,
        dark && styles.csCardDark,
        isOn && styles.csCardSelected,
        desktop && styles.tileDesktop,
      ]}>
      {/* Top row: bare transparent 3D icon + title + status */}
      <Row gap={12} style={styles.topAlign}>
        <View style={styles.csIconWrap}>
          <Image
            source={serviceImages[image].source}
            style={styles.csIconImg}
            resizeMode="contain"
            accessibilityIgnoresInvertColors
          />
        </View>
        <View style={styles.fill}>
          <Row gap={8} style={styles.csTitleRow}>
            <T size={16} weight={700} color={md3.onSurface} style={styles.fill} numberOfLines={1}>
              {tx(title)}
            </T>
            {isOn ? (
              <View style={done ? styles.csStatusDone : styles.csStatusPending}>
                {done ? (
                  <Check size={11} color={dark ? '#63D193' : '#0A7A43'} strokeWidth={3} />
                ) : (
                  <Clock size={11} color={dark ? '#F4C36E' : '#8A5300'} strokeWidth={2.5} />
                )}
                <T
                  size={10.5}
                  weight={700}
                  color={done ? (dark ? '#63D193' : '#0A7A43') : dark ? '#F4C36E' : '#8A5300'}
                  maxFontSizeMultiplier={1.1}>
                  {done ? tx('Verified') : tx('Pending')}
                </T>
              </View>
            ) : release === 1 ? (
              <View style={styles.csCorePill}>
                <T size={10} weight={700} color={md3.primary} maxFontSizeMultiplier={1.1}>
                  {tx('Core')}
                </T>
              </View>
            ) : null}
          </Row>
          <T size={13} color={md3.onSurfaceVariant} numberOfLines={2} style={styles.csBlurb}>
            {tx(blurb)}
          </T>
        </View>
      </Row>

      {/* Clean authority & requirement line */}
      <View style={styles.csMetaBox}>
        <Row gap={6}>
          <ShieldCheck size={14} color={md3.primary} strokeWidth={2.1} />
          <T size={12} weight={500} color={md3.onSurface} style={styles.fill}>
            {tx(authority)}
          </T>
        </Row>
        <T size={11.5} weight={600} color={md3.onSurfaceVariant} style={styles.csMetaCounts}>
          {tx('{{checks}} checks · {{docs}} docs', { checks: verifyCount, docs: docCount })}
        </T>
      </View>

      {/* Active-voice pill actions */}
      {isOn && confirmRemove ? (
        <View style={styles.csConfirm}>
          <T size={12.5} weight={500} color={md3.onSurface}>
            {tx('Remove this service? Its bookings and prices come back if you add it again.')}
          </T>
          <Row gap={8}>
            <M3Button small variant="outlined" title={tx('Keep')} onPress={() => setConfirmRemove(false)} style={styles.fill} />
            <M3Button
              small
              title={tx('Yes, remove')}
              onPress={() => {
                setConfirmRemove(false);
                handleToggle();
              }}
              style={styles.fill}
            />
          </Row>
        </View>
      ) : isOn ? (
        <Row gap={8}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={tx('Remove')}
            onPress={() => setConfirmRemove(true)}
            style={({ pressed }) => [styles.csBtnRemove, pressed && styles.csPressed]}>
            <X size={15} color={md3.onSurfaceVariant} strokeWidth={2.3} />
            <T size={13.5} weight={600} color={md3.onSurface}>
              {tx('Remove')}
            </T>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={done ? tx('Edit details') : tx('Add details')}
            onPress={handleSetup}
            style={({ pressed }) => [
              done ? styles.csBtnEdit : styles.csBtnPrimary,
              styles.csBtnFlexGrow,
              pressed && styles.csPressed,
            ]}>
            <T
              size={13.5}
              weight={700}
              color={done ? md3.primary : md3.onPrimary}>
              {done ? tx('Edit details') : tx('Add details')}
            </T>
            <ChevronRight
              size={16}
              color={done ? md3.primary : md3.onPrimary}
              strokeWidth={2.4}
            />
          </Pressable>
        </Row>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={tx('Add service')}
          onPress={handleToggle}
          style={({ pressed }) => [styles.csBtnAdd, pressed && styles.csPressed]}>
          <Plus size={16} color={md3.primary} strokeWidth={2.4} />
          <T size={13.5} weight={700} color={md3.primary}>
            {tx('Add service')}
          </T>
        </Pressable>
      )}
    </View>
  );
});

const serviceKeyExtractor = (id: CategoryId) => id;

// ---------------------------------------------------------------- Choose services (All 17 SOW modules!)

export function ChooseServices() {
  const { state } = useStore();
  return isMobileApiConfigured() && state.authToken ? <LiveCatalogSetup /> : <DemoChooseServices />;
}

function DemoChooseServices() {
  const { state, set } = useStore();
  const tx = useTx();
  const insets = useSafeAreaInsets();
  const canGoBack = useCanGoBack();
  const winClass = useWindowClass();
  const desktop = useIsDesktop();
  const dark = isDark();
  const [tab, setTab] = useState(0);
  const [query, setQuery] = useState('');
  const selected = state.selectedCategories ?? [];
  const details = state.serviceDetails ?? {};
  const showNav = state.verified && !!state.business && winClass !== 'compact';
  const wrapStyle = winClass !== 'compact' ? styles.csDeskWrap : styles.csFullW;

  const verifiedCount = useMemo(
    () => selected.filter(id => !!details[id]?.completed).length,
    [selected, details],
  );
  const pendingCount = selected.length - verifiedCount;
  const coreCount = useMemo(
    () => CATEGORY_IDS.filter(id => categories[id].release === 1).length,
    [],
  );
  const moreCount = CATEGORY_IDS.length - coreCount;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CATEGORY_IDS.filter(id => {
      const cat = categories[id];
      if (tab === 1 && cat.release !== 1) return false;
      if (tab === 2 && cat.release !== 2) return false;
      if (tab === 3 && !selected.includes(id)) return false;
      if (!q) return true;
      return `${cat.title} ${cat.shortTitle} ${cat.blurb} ${cat.sowModule} ${cat.engine} ${cat.verification.authority}`
        .toLowerCase()
        .includes(q);
    });
  }, [tab, query, selected]);

  const filterTabs = useMemo(
    () => [
      { id: 0, label: `${tx('All')} ${CATEGORY_IDS.length}` },
      { id: 1, label: `${tx('Core')} ${coreCount}` },
      { id: 2, label: `${tx('More')} ${moreCount}` },
      { id: 3, label: selected.length ? `${tx('Selected')} ${selected.length}` : tx('Selected') },
    ],
    [tx, coreCount, moreCount, selected.length],
  );

  const handleToggle = useCallback(
    (id: CategoryId) => set(s => toggleSelectedCategory(s, id)),
    [set],
  );

  const handleSetup = useCallback(
    (id: CategoryId) => router.push({ pathname: '/setup/[id]', params: { id } }),
    [],
  );

  const handleBack = useCallback(() => router.back(), []);
  const handleGoDashboard = useCallback(() => router.replace('/today'), []);

  const renderItem = useCallback(
    ({ item: id }: ListRenderItemInfo<CategoryId>) => {
      const cat = categories[id];
      return (
        <ServiceTile
          id={id}
          title={cat.title}
          blurb={cat.blurb}
          authority={cat.verification.authority}
          verifyCount={cat.verification.fields.length}
          docCount={cat.docs.length}
          image={cat.image}
          release={cat.release}
          isOn={selected.includes(id)}
          done={!!details[id]?.completed}
          desktop={desktop}
          onToggle={handleToggle}
          onSetup={handleSetup}
        />
      );
    },
    [selected, details, desktop, handleToggle, handleSetup],
  );

  const progressPct = selected.length ? Math.round((verifiedCount / selected.length) * 100) : 0;

  const listHeader = useMemo(
    () => (
      <View style={styles.csHeroBanner}>
        <View style={styles.csHeroArcLg} />
        <View style={styles.csHeroArcSm} />
        <Row gap={12} style={styles.csHeroRow}>
          <View style={styles.fill}>
            <T size={17} weight={700} color={colors.white}>
              {selected.length === 0 ? tx('Pick your services') : tx('Your service setup')}
            </T>
            <T size={12.5} color={colors.onDeep} style={styles.csHeroSub}>
              {selected.length === 0
                ? tx('Add the services you offer to start receiving bookings.')
                : pendingCount > 0
                ? tx('{{done}} verified, {{pending}} need details', { done: verifiedCount, pending: pendingCount })
                : tx('All selected services are verified and ready')}
            </T>
          </View>
          <View style={styles.csHeroCountBox}>
            <T size={19} weight={700} color={colors.white} style={styles.csTabular}>
              {`${selected.length}/${CATEGORY_IDS.length}`}
            </T>
            <T size={10} weight={600} color={colors.onDeep}>
              {tx('Active')}
            </T>
          </View>
        </Row>
        {selected.length > 0 ? (
          <View style={styles.csHeroTrack}>
            <View style={[styles.csHeroFill, { width: `${Math.max(8, progressPct)}%` }]} />
          </View>
        ) : null}
      </View>
    ),
    [selected.length, verifiedCount, pendingCount, progressPct, tx],
  );

  const listEmpty = useMemo(
    () => (
      <View style={[styles.csEmptyCard, dark && styles.csCardDark]}>
        <Image
          source={serviceImages.package.source}
          style={styles.csEmptyImg}
          resizeMode="contain"
          accessibilityIgnoresInvertColors
        />
        <T size={16} weight={700} color={md3.onSurface} style={styles.csCenter}>
          {tab === 3 ? tx('No services selected yet') : tx('No service matches')}
        </T>
        <T size={13} color={md3.onSurfaceVariant} style={styles.csCenter}>
          {tab === 3
            ? tx('Tap All to choose the services you provide.')
            : tx('Try another keyword like lab, blood, oxygen or hearse.')}
        </T>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setQuery('');
            setTab(0);
          }}
          style={({ pressed }) => [styles.csEmptyBtn, pressed && styles.csPressed]}>
          <T size={13.5} weight={700} color={md3.onPrimary}>
            {tx('Show all services')}
          </T>
        </Pressable>
      </View>
    ),
    [tab, tx, dark],
  );

  const page = (
    <View style={styles.page}>
      <PageBar />

      {/* Sticky white navbar (non-collapsing wrapper — zero overlap) */}
      <View
        style={[
          styles.csNavbar,
          dark && styles.csNavbarDark,
          { paddingTop: Math.max(insets.top, 10) + 6 },
        ]}>
        <View style={wrapStyle}>
          <Row gap={10} style={styles.csNavRow}>
            {canGoBack ? (
              <Pressable
                onPress={handleBack}
                accessibilityRole="button"
                accessibilityLabel={tx('Back')}
                style={({ pressed }) => [styles.csNavCircle, pressed && styles.csPressed]}>
                <ArrowLeft size={20} color={md3.onSurface} strokeWidth={2.1} />
              </Pressable>
            ) : (
              <Image
                source={serviceImages.package.source}
                style={styles.csNavImg}
                resizeMode="contain"
                accessibilityIgnoresInvertColors
              />
            )}
            <View style={styles.fill}>
              <T size={19} weight={700} color={md3.onSurface} accessibilityRole="header" numberOfLines={1}>
                {tx('My services')}
              </T>
              <T size={12} color={md3.onSurfaceVariant} numberOfLines={1}>
                {tx('Choose from 17 healthcare services')}
              </T>
            </View>
            <View style={styles.csTotalBadge}>
              <T size={11.5} weight={700} color={md3.primary} style={styles.csTabular}>
                {`${selected.length} ${tx('on')}`}
              </T>
            </View>
          </Row>

          {/* Search pill */}
          <View style={styles.csSearchRow}>
            <View style={styles.csSearchPill}>
              <Search size={18} color={md3.onSurfaceVariant} strokeWidth={2} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder={tx('Search doctor, lab, ambulance...')}
                placeholderTextColor={md3.outline}
                accessibilityLabel={tx('Search services')}
                returnKeyType="search"
                maxFontSizeMultiplier={1.3}
                style={styles.csSearchInput}
              />
              {query ? (
                <Pressable onPress={() => setQuery('')} hitSlop={8} accessibilityRole="button" accessibilityLabel={tx('Clear search')}>
                  <X size={17} color={md3.onSurfaceVariant} />
                </Pressable>
              ) : null}
            </View>
          </View>

          {/* MD3 pill filter strip */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.csFilterStrip}>
            {filterTabs.map(ft => {
              const active = tab === ft.id;
              return (
                <Pressable
                  key={ft.id}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                  onPress={() => setTab(ft.id)}
                  style={({ pressed }) => [
                    styles.csFilterPill,
                    active && styles.csFilterPillOn,
                    pressed && styles.csPressed,
                  ]}>
                  <T
                    size={12.5}
                    weight={active ? 700 : 600}
                    color={active ? md3.onPrimary : md3.onSurfaceVariant}
                    maxFontSizeMultiplier={1.15}>
                    {ft.label}
                  </T>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      </View>

      <FlatList
        key={desktop ? 'cols-2' : 'cols-1'}
        style={styles.fill}
        data={filtered}
        numColumns={desktop ? 2 : 1}
        keyExtractor={serviceKeyExtractor}
        renderItem={renderItem}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={listEmpty}
        columnWrapperStyle={desktop ? styles.columnWrap : undefined}
        contentContainerStyle={[
          styles.csListContent,
          winClass !== 'compact' && styles.listContentWide,
        ]}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      />

      {/* Sticky rounded footer CTA */}
      <View
        style={[
          styles.csFooter,
          dark && styles.csNavbarDark,
          { paddingBottom: Math.max(insets.bottom, md3Space.sm) },
        ]}>
        <View style={[wrapStyle, styles.csFooterInner]}>
          <View style={styles.fill}>
            <T size={14} weight={700} color={md3.onSurface} style={styles.csTabular}>
              {selected.length === 1 ? tx('1 service selected') : tx('{{n}} services selected', { n: selected.length })}
            </T>
            <T size={12} color={md3.onSurfaceVariant} numberOfLines={1}>
              {selected.length === 0
                ? tx('Pick at least one to continue')
                : pendingCount > 0
                ? tx('{{n}} need verification details', { n: pendingCount })
                : tx('Ready on your dashboard')}
            </T>
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={handleGoDashboard}
            style={({ pressed }) => [styles.csFooterBtn, pressed && styles.csPressed]}>
            <T size={14} weight={700} color={md3.onPrimary}>
              {tx('Go to dashboard')}
            </T>
            <ArrowRight size={16} color={md3.onPrimary} strokeWidth={2.4} />
          </Pressable>
        </View>
      </View>
    </View>
  );

  if (!showNav) {
    return page;
  }
  return (
    <View style={styles.desktopShell}>
      {winClass === 'expanded' ? <PartnerSidebar /> : <PartnerNavRail />}
      <View style={styles.fill}>{page}</View>
    </View>
  );
}

// ---------------------------------------------------------------- Tailored Service Details (/setup/[id])

export function ServiceSetup() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state, set } = useStore();
  const tx = useTx();
  const insets = useSafeAreaInsets();
  const canGoBack = useCanGoBack();
  const winClass = useWindowClass();
  const dark = isDark();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const sectionY = useRef<Record<string, number>>({});
  const cat = id && id in categories ? categories[id as CategoryId] : undefined;
  const cfg = cat ? SERVICE_ONBOARDING_CONFIG[cat.id] : undefined;
  const showNav = state.verified && !!state.business && winClass !== 'compact';
  const wrapStyle = winClass !== 'compact' ? styles.csDeskWrap : styles.csFullW;

  const existing = cat ? state.serviceDetails?.[cat.id] : undefined;
  const existingOnboarding = cat ? state.serviceOnboarding?.[cat.id] : undefined;

  // Auto-fetch baseline KYC entered once during registration or an earlier service setup.
  const [commonKyc, setCommonKyc] = useState<CommonKycData>(() => {
    const saved = state.commonKyc ?? {};
    return {
      legalBusinessName: saved.legalBusinessName ?? state.business?.name ?? '',
      ownerName: saved.ownerName ?? state.business?.owner ?? '',
      panNumber: saved.panNumber ?? state.bank?.pan ?? state.business?.pan ?? '',
      gstExempt: saved.gstExempt ?? false,
      gstin: saved.gstin ?? state.bank?.gstin ?? '',
      bankAccount: saved.bankAccount ?? state.bank?.account ?? '',
      ifsc: saved.ifsc ?? state.bank?.ifsc ?? '',
      operationalHours: saved.operationalHours ?? '',
      servicePincodes: saved.servicePincodes ?? state.business?.pincode ?? '',
      whatsappNumber: saved.whatsappNumber ?? state.phone ?? '',
      abdmHfrId: saved.abdmHfrId ?? '',
      abdmHprId: saved.abdmHprId ?? '',
    };
  });

  const initialAutoFetchedCount = useMemo(() => {
    const saved = state.commonKyc ?? {};
    const keys: (keyof CommonKycData)[] = [
      'legalBusinessName',
      'ownerName',
      'panNumber',
      'gstin',
      'bankAccount',
      'ifsc',
      'operationalHours',
      'servicePincodes',
      'whatsappNumber',
      'abdmHfrId',
      'abdmHprId',
    ];
    return keys.filter(k => {
      const v =
        saved[k] ??
        (k === 'legalBusinessName'
          ? state.business?.name
          : k === 'ownerName'
          ? state.business?.owner
          : k === 'panNumber'
          ? state.bank?.pan ?? state.business?.pan
          : k === 'gstin'
          ? state.bank?.gstin
          : k === 'bankAccount'
          ? state.bank?.account
          : k === 'ifsc'
          ? state.bank?.ifsc
          : k === 'servicePincodes'
          ? state.business?.pincode
          : k === 'whatsappNumber'
          ? state.phone
          : undefined);
      return typeof v === 'string' && v.trim().length > 0;
    }).length;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [showBaselineEditor, setShowBaselineEditor] = useState(initialAutoFetchedCount < 3);
  const [fields, setFields] = useState<Record<string, string>>(existing?.fields ?? {});
  const [verificationFields, setVerificationFields] = useState<Record<string, string>>(existing?.verification ?? {});
  const [modes, setModes] = useState<string[]>(existing?.modes ?? (cat ? [cat.modeOptions[0]!] : []));
  const [profile, setProfile] = useState<Record<string, string | boolean | string[]>>(
    existingOnboarding?.profile ?? {},
  );
  const [toggles, setToggles] = useState<Record<string, boolean>>(existingOnboarding?.toggles ?? {});
  const [subType, setSubType] = useState<string | undefined>(
    existingOnboarding?.subType ?? cfg?.subTypes?.[0]?.key,
  );
  const [prices, setPrices] = useState<Record<string, number>>(() => {
    const map: Record<string, number> = {};
    if (cat) {
      cat.services.forEach(s => {
        const mine = state.category === cat.id ? state.services : state.workspaces?.[cat.id]?.services;
        const saved = mine?.find(x => x.id === s.id);
        map[s.id] = saved?.price ?? s.price;
      });
    }
    return map;
  });

  if (!cat || !cfg) {
    return (
      <PartnerScreen title={tx('Service not found')}>
        <Empty image="clipboard" title={tx('This service category does not exist.')} action={tx('Choose services')} onAction={() => router.replace('/choose-services')} />
      </PartnerScreen>
    );
  }

  const toggleMode = (m: string) =>
    setModes(curr => (curr.includes(m) ? curr.filter(x => x !== m) : [...curr, m]));

  const toggleProfileChip = (key: string, opt: string) =>
    setProfile(prev => {
      const curr = Array.isArray(prev[key]) ? (prev[key] as string[]) : [];
      const next = curr.includes(opt) ? curr.filter(x => x !== opt) : [...curr, opt];
      return { ...prev, [key]: next };
    });

  const jumpTo = (sectionKey: string) => {
    const y = sectionY.current[sectionKey] ?? 0;
    scrollRef.current?.scrollTo({ y: Math.max(0, y - 8), animated: true });
  };

  // Live Indian KYC validation feedback (only shown once the field is non-empty).
  const panError = (commonKyc.panNumber ?? '').trim() ? validatePan(commonKyc.panNumber ?? '') : undefined;
  const gstError =
    !commonKyc.gstExempt && (commonKyc.gstin ?? '').trim()
      ? validateGstin(commonKyc.gstin ?? '', commonKyc.gstExempt)
      : undefined;
  const ifscError = (commonKyc.ifsc ?? '').trim() ? validateIfsc(commonKyc.ifsc ?? '') : undefined;
  const bankError = (commonKyc.bankAccount ?? '').trim()
    ? validateBankAccount(commonKyc.bankAccount ?? '')
    : undefined;

  const baselineFilledCount = COMMON_BASELINE_FIELDS.filter(f => {
    if (f.kind === 'boolean') return false;
    if (f.key === 'gstin' && commonKyc.gstExempt) return true;
    const v = commonKyc[f.key as keyof CommonKycData];
    return typeof v === 'string' && v.trim().length > 0;
  }).length;
  const baselineReqFields = COMMON_BASELINE_FIELDS.filter(
    f => f.required && f.kind !== 'boolean',
  );
  const baselineReqDone = baselineReqFields.filter(f => {
    const v = commonKyc[f.key as keyof CommonKycData];
    return typeof v === 'string' && v.trim().length > 0;
  }).length;

  const activeConfigDocs = cfg.docs.filter(doc => {
    if (doc.whenToggle && !toggles[doc.whenToggle]) return false;
    if (doc.whenSubType && (!subType || !doc.whenSubType.includes(subType))) return false;
    return true;
  });

  const autoFetchedSharedDocCount = COMMON_ONBOARDING_DOCS.filter(
    d => docAutoFetchKind(d, state.docs, commonKyc) !== null,
  ).length;

  const persistOnboarding = (status: OnboardingStatus, completed: boolean) => {
    const now = new Date().toISOString();
    const cleanCommon: CommonKycData = {
      ...commonKyc,
      panNumber: (commonKyc.panNumber ?? '').trim().toUpperCase(),
      gstin: (commonKyc.gstin ?? '').trim().toUpperCase(),
      ifsc: (commonKyc.ifsc ?? '').trim().toUpperCase(),
      bankAccount: (commonKyc.bankAccount ?? '').replace(/\s+/g, ''),
    };
    set(s => {
      const selectedCategories = s.selectedCategories.includes(cat.id)
        ? s.selectedCategories
        : [...s.selectedCategories, cat.id];
      const basePatch = !s.category ? chooseCategory(s, cat.id) : {};
      const nextServices =
        (basePatch.category ?? s.category) === cat.id
          ? (basePatch.services ?? s.services).map(svc =>
              svc.id in prices ? { ...svc, price: prices[svc.id]! } : svc,
            )
          : s.services;
      // Prices of a service that is not open are kept with its own work.
      const closed = (basePatch.category ?? s.category) !== cat.id ? s.workspaces?.[cat.id] ?? cat : undefined;
      return {
        ...basePatch,
        selectedCategories,
        services: nextServices,
        ...(closed
          ? {
              workspaces: {
                ...s.workspaces,
                [cat.id]: {
                  bookings: closed.bookings,
                  staff: closed.staff,
                  services: closed.services.map(svc => (svc.id in prices ? { ...svc, price: prices[svc.id]! } : svc)),
                },
              },
            }
          : {}),
        approved: true,
        commonKyc: { ...(s.commonKyc ?? {}), ...cleanCommon },
        serviceOnboarding: {
          ...(s.serviceOnboarding ?? {}),
          [cat.id]: { status, profile, toggles, subType, updatedAt: now },
        },
        serviceDetails: {
          ...(s.serviceDetails ?? {}),
          [cat.id]: {
            fields,
            verification: verificationFields,
            modes,
            completed: completed || !!s.serviceDetails?.[cat.id]?.completed,
            savedAt: now,
          },
        },
      };
    });
  };

  const noPrice = cat.services.find(s => !(prices[s.id]! > 0));

  const saveDraft = () => {
    if (noPrice) {
      notify(tx('Enter a price above ₹0 for {{name}}', { name: tx(noPrice.title) }));
      return;
    }
    persistOnboarding('DRAFT', false);
    notify(tx('{{service}} draft saved', { service: tx(cat.shortTitle) }));
  };

  const save = () => {
    if (noPrice) {
      notify(tx('Enter a price above ₹0 for {{name}}', { name: tx(noPrice.title) }));
      return;
    }
    persistOnboarding('SUBMITTED', true);
    notify(tx('{{service}} details saved', { service: tx(cat.title) }));
    router.replace('/today');
  };

  const missingReq = cat.setupFields.some(f => f.required && !(fields[f.key] ?? '').trim());
  const reqTotal = cat.setupFields.filter(f => f.required).length;
  const reqDone = cat.setupFields.filter(f => f.required && (fields[f.key] ?? '').trim().length > 0).length;
  const enteredVerifyCount = cat.verification.fields.filter(f => (verificationFields[f.key] ?? '').trim().length > 0).length;
  const totalVerifyCount = cat.verification.fields.length;
  const profileReqFields = cfg.profileFields.filter(f => f.required);
  const profileReqDone = profileReqFields.filter(f => {
    const val = profile[f.key];
    if (f.kind === 'chips') return Array.isArray(val) && val.length > 0;
    if (f.kind === 'boolean') return val === true;
    return typeof val === 'string' && val.trim().length > 0;
  }).length;
  const docComp = complianceSummary(cat.docs, state.docs);

  const totalUnits = baselineReqFields.length + totalVerifyCount + Math.max(1, reqTotal) + docComp.total;
  const doneUnits = baselineReqDone + enteredVerifyCount + (reqTotal ? reqDone : 1) + docComp.valid;
  const overallProgress = totalUnits ? doneUnits / totalUnits : 0;
  const currentStatus: OnboardingStatus = existingOnboarding?.status ?? (existing?.completed ? 'SUBMITTED' : 'DRAFT');
  const statusInfo = onboardingStatusMeta(currentStatus);

  const stepBadge = (num: string, done: boolean) => (
    <View style={[styles.stepDot, done && styles.stepDotDone]}>
      {done ? (
        <Check size={14} color={md3.onPrimary} strokeWidth={3} />
      ) : (
        <T size={12.5} weight={700} color={md3.onSecondaryContainer}>
          {num}
        </T>
      )}
    </View>
  );

  const page = (
    <KeyboardAvoidingView behavior="padding" style={styles.page}>
      <PageBar />
      <Header
        title={tx(cat.title)}
        subtitle={`${cfg.moduleId.replace('_', ' ')} · ${tx(cfg.authority)}`}
        backLabel={tx('Back')}
        onBack={canGoBack ? () => router.back() : undefined}
      />

      {/* Sticky non-collapsing readiness progress + 4-step jump strip */}
      <View style={styles.progressBarWrap}>
        <View style={[wrapStyle, styles.progressInner]}>
          <Row gap={8}>
            <T size={12.5} weight={600} color={md3.onSurface} style={styles.fill}>
              {tx('Onboarding readiness')}
            </T>
            <Tag tone={statusInfo.tone} text={tx(statusInfo.label)} />
            <T size={12.5} weight={700} color={md3.primary} style={styles.csTabular}>
              {`${doneUnits}/${totalUnits}`}
            </T>
          </Row>
          <M3LinearProgress progress={overallProgress} label={tx('Onboarding readiness')} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.jumpStrip}>
            {[
              { key: 'baseline', icon: Landmark, label: `${tx('1. KYC')}${baselineReqDone === baselineReqFields.length ? ' ✓' : ` ${baselineReqDone}/${baselineReqFields.length}`}` },
              { key: 'docs', icon: Upload, label: `${tx('2. Docs')}${docComp.valid === docComp.total ? ' ✓' : ` ${docComp.valid}/${docComp.total}`}` },
              { key: 'details', icon: FileCheck, label: `${tx('3. Details')}${!missingReq ? ' ✓' : ''}` },
              { key: 'review', icon: ShieldCheck, label: tx('4. Review') },
            ].map(item => {
              const JumpIcon = item.icon;
              return (
                <Pressable
                  key={item.key}
                  onPress={() => jumpTo(item.key)}
                  accessibilityRole="button"
                  accessibilityLabel={item.label}
                  style={({ pressed }) => [styles.jumpChip, pressed && styles.jumpChipPressed]}>
                  <JumpIcon size={14} color={md3.onSecondaryContainer} strokeWidth={2} />
                  <T size={12.5} weight={600} color={md3.onSecondaryContainer}>
                    {item.label}
                  </T>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      </View>

      <ScrollView
        ref={scrollRef}
        style={styles.fill}
        contentContainerStyle={[styles.setupScroll, { paddingBottom: Math.max(insets.bottom, md3Space.lg) }]}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        <View style={[wrapStyle, styles.setupStack]}>
          {/* Service identity banner with bare transparent 3D icon */}
          <View style={[styles.obHeroCard, dark && styles.csCardDark]}>
            <View style={styles.csHeroArcLg} />
            <Row gap={12} style={styles.obHeroRow}>
              <View style={styles.obHeroIconWrap}>
                <Image
                  source={serviceImages[cat.image].source}
                  style={styles.obHeroIcon}
                  resizeMode="contain"
                  accessibilityIgnoresInvertColors
                />
              </View>
              <View style={styles.fill}>
                <Row gap={6} style={styles.wrapRow}>
                  <View style={styles.obModuleBadge}>
                    <T size={10.5} weight={700} color={colors.white} maxFontSizeMultiplier={1.1}>
                      {cfg.moduleId.replace('_', ' ')}
                    </T>
                  </View>
                  <View style={styles.obModuleBadgeAlt}>
                    <T size={10.5} weight={700} color={colors.white} maxFontSizeMultiplier={1.1}>
                      {cat.release === 1 ? tx('Core') : tx('Extended')}
                    </T>
                  </View>
                </Row>
                <T size={17} weight={700} color={colors.white} style={styles.heroTitle}>
                  {tx(cat.title)}
                </T>
                <T size={12.5} color={colors.onDeep} numberOfLines={2}>
                  {tx(cat.blurb)}
                </T>
              </View>
            </Row>
            <View style={styles.obAutoStrip}>
              <BadgeCheck size={15} color={hh24Brand.aqua} strokeWidth={2.2} />
              <T size={12} weight={500} color={colors.white} style={styles.fill}>
                {tx('Shared KYC auto-fetches across all 17 services — enter it once.')}
              </T>
            </View>
          </View>

          {cat.complianceNote ? <Note tone="warn" text={tx(cat.complianceNote)} /> : null}

          {/* STEP 1: Common Baseline KYC (Auto-fetched once across all services) */}
          <View onLayout={e => { sectionY.current.baseline = e.nativeEvent.layout.y; }}>
            <M3Card variant="outlined" style={styles.stepCard}>
              <Row gap={10}>
                {stepBadge('1', baselineReqDone === baselineReqFields.length)}
                <View style={styles.fill}>
                  <T size={15} weight={700} color={md3.onSurface} accessibilityRole="header">
                    {tx('Common baseline KYC')}
                  </T>
                  <T size={12} color={md3.onSurfaceVariant}>
                    {tx('Collected once · shared across all 17 services')}
                  </T>
                </View>
                <View style={styles.autoPill}>
                  <Check size={11} color={dark ? '#63D193' : '#0A7A43'} strokeWidth={3} />
                  <T size={10.5} weight={700} color={dark ? '#63D193' : '#0A7A43'} maxFontSizeMultiplier={1.1}>
                    {tx('{{n}} fetched', { n: baselineFilledCount })}
                  </T>
                </View>
              </Row>

              {/* Compact auto-fetched summary */}
              <View style={styles.autoSummaryBox}>
                <Row gap={8} style={styles.topAlign}>
                  <Building2 size={15} color={md3.primary} strokeWidth={2} />
                  <View style={styles.fill}>
                    <T size={13.5} weight={600} color={md3.onSurface} numberOfLines={1}>
                      {(commonKyc.legalBusinessName ?? '').trim() || tx('Business name not added')}
                    </T>
                    <T size={12} color={md3.onSurfaceVariant} numberOfLines={2}>
                      {[
                        (commonKyc.ownerName ?? '').trim(),
                        (commonKyc.panNumber ?? '').trim() ? `PAN ${(commonKyc.panNumber ?? '').trim().toUpperCase()}` : '',
                        commonKyc.gstExempt ? tx('GST-exempt') : (commonKyc.gstin ?? '').trim() ? `GST ${(commonKyc.gstin ?? '').trim().toUpperCase()}` : '',
                        (commonKyc.servicePincodes ?? '').trim() ? `PIN ${(commonKyc.servicePincodes ?? '').trim()}` : '',
                        (commonKyc.whatsappNumber ?? '').trim(),
                      ]
                        .filter(Boolean)
                        .join(' · ') || tx('Tap Edit baseline to add entity, PAN, GST & bank details')}
                    </T>
                  </View>
                </Row>

                {/* Shared baseline docs quick status */}
                <View style={styles.sharedDocsGrid}>
                  {COMMON_ONBOARDING_DOCS.map(d => {
                    const kind = docAutoFetchKind(d, state.docs, commonKyc);
                    const isOptional = !d.required || (d.sharedKey === 'gstin' && !!commonKyc.gstExempt);
                    return (
                      <View
                        key={d.id}
                        style={[
                          styles.sharedDocPill,
                          kind ? styles.sharedDocPillOn : styles.sharedDocPillPending,
                        ]}>
                        {kind ? (
                          <Check size={11} color={dark ? '#63D193' : '#0A7A43'} strokeWidth={3} />
                        ) : (
                          <Clock size={11} color={isOptional ? md3.onSurfaceVariant : dark ? '#F4C36E' : '#8A5300'} strokeWidth={2.2} />
                        )}
                        <T
                          size={11}
                          weight={600}
                          color={
                            kind
                              ? dark ? '#63D193' : '#0A7A43'
                              : isOptional
                              ? md3.onSurfaceVariant
                              : dark ? '#F4C36E' : '#8A5300'
                          }
                          numberOfLines={1}
                          maxFontSizeMultiplier={1.15}>
                          {kind === 'file'
                            ? `${tx(d.title)} ✓`
                            : kind === 'id'
                            ? `${tx(d.title)} · ID`
                            : tx(d.title)}
                        </T>
                      </View>
                    );
                  })}
                </View>

                <Row gap={8}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setShowBaselineEditor(curr => !curr)}
                    style={({ pressed }) => [styles.baselineToggleBtn, pressed && styles.csPressed]}>
                    <Pencil size={13} color={md3.primary} strokeWidth={2.2} />
                    <T size={12.5} weight={700} color={md3.primary}>
                      {showBaselineEditor ? tx('Hide baseline editor') : tx('Edit baseline')}
                    </T>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => router.push('/bank-tax')}
                    style={({ pressed }) => [styles.baselineLinkBtn, pressed && styles.csPressed]}>
                    <Landmark size={13} color={md3.onSurfaceVariant} strokeWidth={2} />
                    <T size={12.5} weight={600} color={md3.onSurfaceVariant}>
                      {tx('Bank & docs')}
                    </T>
                  </Pressable>
                </Row>
              </View>

              {showBaselineEditor ? (
                <View style={styles.fieldsStack}>
                  {COMMON_BASELINE_FIELDS.map(f => {
                    if (f.kind === 'boolean') {
                      const on = !!commonKyc.gstExempt;
                      return (
                        <View key={f.key} style={styles.toggleRowBox}>
                          <View style={styles.fill}>
                            <T size={13.5} weight={600} color={md3.onSurface}>
                              {tx(f.label)}
                            </T>
                            {f.helper ? (
                              <T size={11.5} color={md3.onSurfaceVariant}>
                                {tx(f.helper)}
                              </T>
                            ) : null}
                            {cfg.gstExemptEligible ? (
                              <T size={11} weight={600} color={md3.primary} style={styles.eligibleTag}>
                                {tx('Eligible for this service')}
                              </T>
                            ) : null}
                          </View>
                          <Toggle
                            label={tx(f.label)}
                            on={on}
                            onChange={next => setCommonKyc(prev => ({ ...prev, gstExempt: next }))}
                          />
                        </View>
                      );
                    }

                    if (f.key === 'gstin' && commonKyc.gstExempt) {
                      return (
                        <View key={f.key} style={styles.exemptBanner}>
                          <BadgeCheck size={16} color={dark ? '#63D193' : '#0A7A43'} />
                          <T size={12.5} weight={600} color={dark ? '#63D193' : '#0A7A43'} style={styles.fill}>
                            {tx('GSTIN skipped — marked as GST-exempt clinical service')}
                          </T>
                        </View>
                      );
                    }

                    const raw = String(commonKyc[f.key as keyof CommonKycData] ?? '');
                    const uppercaseField = f.key === 'panNumber' || f.key === 'gstin' || f.key === 'ifsc';
                    const errorText =
                      f.key === 'panNumber'
                        ? panError
                        : f.key === 'gstin'
                        ? gstError
                        : f.key === 'ifsc'
                        ? ifscError
                        : f.key === 'bankAccount'
                        ? bankError
                        : undefined;
                    const LeadIcon = fieldIconFor(f.key, f.label, f.key === 'panNumber');

                    return (
                      <M3TextField
                        key={f.key}
                        required={f.required}
                        label={tx(f.label)}
                        placeholder={f.placeholder}
                        value={raw}
                        errorText={errorText}
                        autoCapitalize={uppercaseField ? 'characters' : 'none'}
                        keyboardType={
                          f.kind === 'number'
                            ? 'number-pad'
                            : f.kind === 'phone'
                            ? 'phone-pad'
                            : 'default'
                        }
                        onChangeText={next =>
                          setCommonKyc(prev => ({
                            ...prev,
                            [f.key]: uppercaseField ? next.toUpperCase() : next,
                          }))
                        }
                        leading={
                          <LeadIcon
                            size={17}
                            color={errorText ? md3.error : raw.trim() ? md3.primary : md3.onSurfaceVariant}
                            strokeWidth={1.9}
                          />
                        }
                        trailing={
                          errorText ? (
                            <CircleAlert size={17} color={md3.error} strokeWidth={2.2} />
                          ) : raw.trim() ? (
                            <Check size={17} color={colors.good} strokeWidth={2.5} />
                          ) : undefined
                        }
                      />
                    );
                  })}
                  <T size={11.5} color={md3.onSurfaceVariant}>
                    {tx('{{n}}/{{t}} shared baseline docs detected in profile', {
                      n: autoFetchedSharedDocCount,
                      t: COMMON_ONBOARDING_DOCS.length,
                    })}
                  </T>
                </View>
              ) : null}
            </M3Card>
          </View>

          {/* STEP 2: Conditional toggles, Sub-types & Service-specific documents */}
          <View style={styles.docsHeaderWrap} onLayout={e => { sectionY.current.docs = e.nativeEvent.layout.y; }}>
            <M3Card variant="outlined" style={styles.stepCard}>
              <Row gap={10}>
                {stepBadge('2', docComp.valid === docComp.total)}
                <View style={styles.fill}>
                  <T size={15} weight={700} color={md3.onSurface} accessibilityRole="header">
                    {tx('Required licences & documents')}
                  </T>
                  <T size={12} color={md3.onSurfaceVariant}>
                    {tx('{{valid}} of {{total}} uploaded · {{n}} rules active', {
                      valid: docComp.valid,
                      total: docComp.total,
                      n: activeConfigDocs.length,
                    })}
                  </T>
                </View>
                <Tag tone={docComp.valid === docComp.total ? 'ok' : 'plain'} text={`${docComp.valid}/${docComp.total}`} />
              </Row>

              {/* MODULE_18 Wellness sub-type conditional selector */}
              {cfg.subTypes && cfg.subTypes.length > 0 ? (
                <View style={styles.subTypeBlock}>
                  <T size={12.5} weight={700} color={md3.onSurface}>
                    {tx('Select wellness sub-type')}
                  </T>
                  <View style={styles.modesWrap}>
                    {cfg.subTypes.map(st => {
                      const active = subType === st.key;
                      return (
                        <Pressable
                          key={st.key}
                          onPress={() => setSubType(st.key)}
                          accessibilityRole="radio"
                          accessibilityState={{ checked: active }}
                          style={({ pressed }) => [
                            styles.modeChip,
                            active && styles.modeChipOn,
                            pressed && styles.jumpChipPressed,
                          ]}>
                          {active ? (
                            <Check size={14} color={md3.onSecondaryContainer} strokeWidth={2.5} />
                          ) : null}
                          <T
                            size={13}
                            weight={active ? 700 : 500}
                            color={active ? md3.onSecondaryContainer : md3.onSurface}>
                            {tx(st.label)}
                          </T>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              ) : null}

              {/* Conditional compliance toggles (MODULE_5 cold chain, MODULE_7 USG, MODULE_10 cylinders) */}
              {cfg.conditionalToggles && cfg.conditionalToggles.length > 0 ? (
                <View style={styles.fieldsStack}>
                  {cfg.conditionalToggles.map(ct => {
                    const on = !!toggles[ct.key];
                    return (
                      <View key={ct.key} style={styles.toggleRowBox}>
                        <View style={styles.fill}>
                          <T size={13.5} weight={600} color={md3.onSurface}>
                            {tx(ct.label)}
                          </T>
                          <T size={11.5} color={md3.onSurfaceVariant}>
                            {tx(ct.helper)}
                          </T>
                        </View>
                        <Toggle
                          label={tx(ct.label)}
                          on={on}
                          onChange={next => setToggles(prev => ({ ...prev, [ct.key]: next }))}
                        />
                      </View>
                    );
                  })}
                </View>
              ) : null}

              {/* Dynamic config-driven document checklist showing Auto-fetched vs Service-specific */}
              <View style={styles.docChecklistBox}>
                {activeConfigDocs.map((d, idx) => {
                  const fetchedKind = docAutoFetchKind(d, state.docs, commonKyc);
                  return (
                    <View key={`${d.id}-${idx}`} style={[styles.docChecklistRow, idx > 0 && styles.priceRowBorder]}>
                      <View style={styles.fill}>
                        <Row gap={6} style={styles.wrapRow}>
                          <T size={13} weight={600} color={md3.onSurface}>
                            {tx(d.title)}
                          </T>
                          {d.required ? (
                            <View style={styles.miniReqPill}>
                              <T size={9.5} weight={700} color={md3.primary} maxFontSizeMultiplier={1.1}>
                                {tx('Required')}
                              </T>
                            </View>
                          ) : (
                            <View style={styles.miniOptPill}>
                              <T size={9.5} weight={600} color={md3.onSurfaceVariant} maxFontSizeMultiplier={1.1}>
                                {tx('Optional')}
                              </T>
                            </View>
                          )}
                        </Row>
                        <T size={11.5} color={md3.onSurfaceVariant}>
                          {`${formatMimeLabel(d.acceptedMime)}${d.expires ? ` · ${tx('Expiry tracked')}` : ''}${d.note ? ` · ${tx(d.note)}` : ''}`}
                        </T>
                      </View>
                      {fetchedKind ? (
                        <View style={styles.autoPill}>
                          <Check size={10} color={dark ? '#63D193' : '#0A7A43'} strokeWidth={3} />
                          <T size={10} weight={700} color={dark ? '#63D193' : '#0A7A43'} maxFontSizeMultiplier={1.1}>
                            {fetchedKind === 'file' ? tx('Auto-fetched') : tx('ID ready')}
                          </T>
                        </View>
                      ) : d.sharedKey ? (
                        <View style={styles.sharedLaterPill}>
                          <T size={10} weight={600} color={md3.primary} maxFontSizeMultiplier={1.1}>
                            {tx('Shared')}
                          </T>
                        </View>
                      ) : (
                        <View style={styles.miniOptPill}>
                          <T size={10} weight={600} color={md3.onSurfaceVariant} maxFontSizeMultiplier={1.1}>
                            {tx('Upload')}
                          </T>
                        </View>
                      )}
                    </View>
                  );
                })}
              </View>

              <Note text={tx('Uploads are optional in demo mode')} />
            </M3Card>

            <View style={styles.docsCardList}>
              <DocumentsList
                specs={cat.docs}
                docs={state.docs}
                reviews={state.docReviews}
                onChange={(docId, doc) => set(s => ({ docs: { ...s.docs, [docId]: doc } }))}
              />
            </View>
          </View>

          {/* STEP 3: Modes, Verification Details, Service-specific details, Dynamic Profile & Pricing */}
          <View onLayout={e => { sectionY.current.details = e.nativeEvent.layout.y; }} style={styles.setupStack}>
            {/* Service modes */}
            <M3Card variant="outlined" style={styles.stepCard}>
              <Row gap={10}>
                <Layers size={18} color={md3.primary} strokeWidth={2.1} />
                <View style={styles.fill}>
                  <T size={15} weight={700} color={md3.onSurface}>
                    {tx('Service modes you offer')}
                  </T>
                </View>
                <Tag tone="plain" text={`${modes.length}`} />
              </Row>
              <View style={styles.modesWrap}>
                {cat.modeOptions.map(m => {
                  const selected = modes.includes(m);
                  return (
                    <Pressable
                      key={m}
                      onPress={() => toggleMode(m)}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: selected }}
                      accessibilityLabel={tx(m)}
                      style={({ pressed }) => [styles.modeChip, selected && styles.modeChipOn, pressed && styles.jumpChipPressed]}>
                      {selected ? (
                        <Check size={14} color={md3.onSecondaryContainer} strokeWidth={2.5} />
                      ) : (
                        <Plus size={14} color={md3.onSurfaceVariant} strokeWidth={2} />
                      )}
                      <T size={13} weight={selected ? 600 : 500} color={selected ? md3.onSecondaryContainer : md3.onSurface}>
                        {tx(m)}
                      </T>
                    </Pressable>
                  );
                })}
              </View>
            </M3Card>

            {/* Unique verification details (exact title kept for tests & clarity) */}
            <M3Card variant="outlined" style={styles.stepCard}>
              <Row gap={10}>
                {stepBadge('3', enteredVerifyCount === totalVerifyCount && !missingReq)}
                <View style={styles.fill}>
                  <T size={15} weight={700} color={md3.onSurface} accessibilityRole="header">
                    {tx('Verification details')}
                  </T>
                  <T size={12} color={md3.onSurfaceVariant}>
                    {tx(cat.verification.authority)}
                  </T>
                </View>
                <Tag
                  tone={enteredVerifyCount === totalVerifyCount ? 'ok' : 'warn'}
                  text={`${enteredVerifyCount}/${totalVerifyCount}`}
                />
              </Row>

              <View style={styles.fieldsStack}>
                {cat.verification.fields.map(f => {
                  const val = verificationFields[f.key] ?? '';
                  const filled = val.trim().length > 0;
                  const LeadIcon = fieldIconFor(f.key, f.label, true);
                  return (
                    <M3TextField
                      key={f.key}
                      label={tx(f.label)}
                      placeholder={f.placeholder}
                      multiline={f.kind === 'multiline'}
                      keyboardType={f.kind === 'number' ? 'number-pad' : 'default'}
                      value={val}
                      onChangeText={next => setVerificationFields(prev => ({ ...prev, [f.key]: next }))}
                      leading={<LeadIcon size={17} color={filled ? md3.primary : md3.onSurfaceVariant} strokeWidth={1.9} />}
                      trailing={filled ? <Check size={17} color={colors.good} strokeWidth={2.5} /> : undefined}
                    />
                  );
                })}
              </View>
            </M3Card>

            {/* Core Service-specific details (exact title & 'Primary specialty' kept) */}
            <M3Card variant="outlined" style={styles.stepCard}>
              <Row gap={10}>
                <FileCheck size={18} color={md3.primary} strokeWidth={2.1} />
                <View style={styles.fill}>
                  <T size={15} weight={700} color={md3.onSurface} accessibilityRole="header">
                    {tx('Service-specific details')}
                  </T>
                  <T size={12} color={md3.onSurfaceVariant}>
                    {missingReq ? tx('Complete required fields to save') : tx('All required fields filled')}
                  </T>
                </View>
                <Tag tone={missingReq ? 'warn' : 'ok'} text={missingReq ? tx('Needed') : tx('Ready')} />
              </Row>

              <View style={styles.fieldsStack}>
                {cat.setupFields.map(f => {
                  const val = fields[f.key] ?? '';
                  const filled = val.trim().length > 0;
                  const LeadIcon = fieldIconFor(f.key, f.label, false);
                  return (
                    <M3TextField
                      key={f.key}
                      required={f.required}
                      label={tx(f.label)}
                      placeholder={f.placeholder}
                      multiline={f.kind === 'multiline'}
                      keyboardType={f.kind === 'number' ? 'number-pad' : 'default'}
                      value={val}
                      onChangeText={next => setFields(prev => ({ ...prev, [f.key]: next }))}
                      leading={<LeadIcon size={17} color={filled ? md3.primary : md3.onSurfaceVariant} strokeWidth={1.9} />}
                      trailing={filled ? <Check size={17} color={colors.good} strokeWidth={2.5} /> : undefined}
                    />
                  );
                })}
              </View>
            </M3Card>

            {/* Dynamic module profile fields from serviceOnboardingConfig.ts */}
            <M3Card variant="outlined" style={styles.stepCard}>
              <Row gap={10}>
                <ClipboardList size={18} color={md3.primary} strokeWidth={2.1} />
                <View style={styles.fill}>
                  <T size={15} weight={700} color={md3.onSurface} accessibilityRole="header">
                    {tx('{{mod}} profile fields', { mod: cfg.shortLabel })}
                  </T>
                  <T size={12} color={md3.onSurfaceVariant}>
                    {tx('Shown to patients & verification desk')}
                  </T>
                </View>
                <Tag
                  tone={profileReqDone === profileReqFields.length ? 'ok' : 'plain'}
                  text={`${profileReqDone}/${profileReqFields.length || cfg.profileFields.length}`}
                />
              </Row>

              <View style={styles.fieldsStack}>
                {cfg.profileFields.map(f => {
                  if (f.kind === 'boolean') {
                    const on = !!profile[f.key];
                    return (
                      <View key={f.key} style={styles.toggleRowBox}>
                        <View style={styles.fill}>
                          <T size={13.5} weight={600} color={md3.onSurface}>
                            {tx(f.label)}
                          </T>
                          {f.helper ? (
                            <T size={11.5} color={md3.onSurfaceVariant}>
                              {tx(f.helper)}
                            </T>
                          ) : null}
                        </View>
                        <T size={11.5} weight={700} color={on ? md3.primary : md3.onSurfaceVariant}>
                          {on ? tx('On') : tx('Off')}
                        </T>
                        <Toggle
                          label={tx(f.label)}
                          on={on}
                          onChange={next => setProfile(prev => ({ ...prev, [f.key]: next }))}
                        />
                      </View>
                    );
                  }

                  if (f.kind === 'chips') {
                    const picked = Array.isArray(profile[f.key]) ? (profile[f.key] as string[]) : [];
                    return (
                      <View key={f.key} style={styles.subTypeBlock}>
                        <Row gap={6}>
                          <T size={12.5} weight={600} color={md3.onSurfaceVariant} style={styles.fill}>
                            {tx(f.label)}
                          </T>
                          {f.required ? (
                            <T size={11.5} weight={600} color={md3.primary}>
                              {tx('Required')}
                            </T>
                          ) : null}
                        </Row>
                        <View style={styles.modesWrap}>
                          {(f.options ?? []).map(opt => {
                            const selected = picked.includes(opt);
                            return (
                              <Pressable
                                key={opt}
                                onPress={() => toggleProfileChip(f.key, opt)}
                                accessibilityRole="checkbox"
                                accessibilityState={{ checked: selected }}
                                style={({ pressed }) => [
                                  styles.modeChip,
                                  selected && styles.modeChipOn,
                                  pressed && styles.jumpChipPressed,
                                ]}>
                                {selected ? (
                                  <Check size={14} color={md3.onSecondaryContainer} strokeWidth={2.5} />
                                ) : (
                                  <Plus size={14} color={md3.onSurfaceVariant} strokeWidth={2} />
                                )}
                                <T
                                  size={12.5}
                                  weight={selected ? 600 : 500}
                                  color={selected ? md3.onSecondaryContainer : md3.onSurface}>
                                  {tx(opt)}
                                </T>
                              </Pressable>
                            );
                          })}
                        </View>
                      </View>
                    );
                  }

                  const val = typeof profile[f.key] === 'string' ? (profile[f.key] as string) : '';
                  const filled = val.trim().length > 0;
                  const LeadIcon = fieldIconFor(f.key, f.label, false);
                  return (
                    <M3TextField
                      key={f.key}
                      required={f.required}
                      label={tx(f.label)}
                      placeholder={f.placeholder}
                      multiline={f.kind === 'multiline'}
                      keyboardType={
                        f.kind === 'number'
                          ? 'number-pad'
                          : f.kind === 'phone'
                          ? 'phone-pad'
                          : 'default'
                      }
                      value={val}
                      onChangeText={next => setProfile(prev => ({ ...prev, [f.key]: next }))}
                      leading={<LeadIcon size={17} color={filled ? md3.primary : md3.onSurfaceVariant} strokeWidth={1.9} />}
                      trailing={filled ? <Check size={17} color={colors.good} strokeWidth={2.5} /> : undefined}
                    />
                  );
                })}
              </View>
            </M3Card>

            {/* Compact ₹ pricing rows */}
            <M3Card variant="outlined" style={styles.stepCard}>
              <Row gap={10}>
                <IndianRupee size={18} color={md3.primary} strokeWidth={2.1} />
                <View style={styles.fill}>
                  <T size={15} weight={700} color={md3.onSurface} accessibilityRole="header">
                    {tx(cat.servicesTitle)}
                  </T>
                </View>
              </Row>
              <View style={styles.priceList}>
                {cat.services.map((svc, idx) => (
                  <View key={svc.id} style={[styles.priceRow, idx > 0 && styles.priceRowBorder]}>
                    <View style={styles.priceIcon}>
                      <Receipt size={16} color={md3.onSecondaryContainer} strokeWidth={1.9} />
                    </View>
                    <T size={14} weight={500} color={md3.onSurface} style={styles.fill}>
                      {tx(svc.title)}
                    </T>
                    <M3TextField
                      compact
                      prefixText="₹"
                      label={tx('{{name}}: price in ₹', { name: svc.title })}
                      keyboardType="number-pad"
                      value={String(prices[svc.id] ?? svc.price)}
                      onChangeText={v => setPrices(prev => ({ ...prev, [svc.id]: Number(v.replace(/\D/g, '')) }))}
                      style={styles.priceInput}
                    />
                  </View>
                ))}
              </View>
            </M3Card>
          </View>

          {/* STEP 4: Review & Super Admin Verification Checklist */}
          <View onLayout={e => { sectionY.current.review = e.nativeEvent.layout.y; }}>
            <M3Card variant="outlined" style={styles.stepCard}>
              <Row gap={10}>
                {stepBadge('4', !missingReq && currentStatus !== 'CHANGES_REQUESTED' && currentStatus !== 'REJECTED')}
                <View style={styles.fill}>
                  <T size={15} weight={700} color={md3.onSurface} accessibilityRole="header">
                    {tx('Review & verification checklist')}
                  </T>
                  <T size={12} color={md3.onSurfaceVariant}>
                    {tx('Preview of what our verification team checks')}
                  </T>
                </View>
                <Tag tone={statusInfo.tone} text={tx(statusInfo.label)} />
              </Row>

              <View style={styles.checksBox}>
                <Row gap={6}>
                  <ShieldCheck size={15} color={md3.primary} />
                  <T size={12.5} weight={700} color={md3.onSurface}>
                    {tx('Super Admin KYC checklist ({{mod}})', { mod: cfg.moduleId.replace('_', ' ') })}
                  </T>
                </Row>
                {cfg.adminChecklist.map(chk => (
                  <Row key={chk} gap={8} style={styles.topAlign}>
                    <Check size={14} color={colors.good} strokeWidth={2.5} />
                    <T size={12.5} color={md3.onSurfaceVariant} style={styles.fill}>
                      {tx(chk)}
                    </T>
                  </Row>
                ))}
              </View>

              <Row gap={8} style={styles.reviewMetricsRow}>
                <View style={styles.reviewMetricCell}>
                  <T size={15} weight={700} color={md3.primary} style={styles.csTabular}>
                    {`${baselineFilledCount}`}
                  </T>
                  <T size={11} color={md3.onSurfaceVariant}>
                    {tx('Baseline fetched')}
                  </T>
                </View>
                <View style={styles.reviewMetricCell}>
                  <T size={15} weight={700} color={md3.onSurface} style={styles.csTabular}>
                    {`${autoFetchedSharedDocCount}/${COMMON_ONBOARDING_DOCS.length}`}
                  </T>
                  <T size={11} color={md3.onSurfaceVariant}>
                    {tx('Shared docs')}
                  </T>
                </View>
                <View style={styles.reviewMetricCell}>
                  <T size={15} weight={700} color={md3.onSurface} style={styles.csTabular}>
                    {`${docComp.valid}/${docComp.total}`}
                  </T>
                  <T size={11} color={md3.onSurfaceVariant}>
                    {tx('Service docs')}
                  </T>
                </View>
              </Row>

              <Divider />
              <Row gap={12}>
                <View style={styles.shortcutIcon}>
                  <LayoutDashboard size={18} color={md3.onSecondaryContainer} strokeWidth={1.9} />
                </View>
                <View style={styles.fill}>
                  <T size={14} weight={500} color={md3.onSurface}>
                    {tx('Set as active dashboard workspace')}
                  </T>
                </View>
                <Toggle
                  label={tx('Set as active dashboard workspace')}
                  on={state.category === cat.id}
                  onChange={on => {
                    if (on) {
                      set(s => chooseCategory(s, cat.id));
                    }
                  }}
                />
              </Row>
            </M3Card>
          </View>
        </View>
      </ScrollView>

      {/* Non-collapsing sticky footer with Draft + Submit actions */}
      <View
        style={[
          styles.csFooter,
          dark && styles.csNavbarDark,
          { paddingBottom: Math.max(insets.bottom, md3Space.sm) },
        ]}>
        <View style={[wrapStyle, styles.obFooterStack]}>
          <Row gap={8}>
            <T size={12.5} weight={600} color={md3.onSurface} style={styles.fill} numberOfLines={1}>
              {missingReq ? tx('Required fields missing') : tx('Ready to submit')}
            </T>
            <T size={12} color={md3.onSurfaceVariant} style={styles.csTabular}>
              {tx('{{done}}/{{total}} complete', { done: doneUnits, total: totalUnits })}
            </T>
          </Row>
          <Row gap={8}>
            <M3Button
              variant="outlined"
              small
              title={tx('Save draft')}
              onPress={saveDraft}
            />
            <M3Button
              icon={Check}
              title={tx('Save service details')}
              disabled={missingReq}
              onPress={save}
              style={styles.fill}
            />
          </Row>
        </View>
      </View>
    </KeyboardAvoidingView>
  );

  if (!showNav) {
    return page;
  }
  return (
    <View style={styles.desktopShell}>
      {winClass === 'expanded' ? <PartnerSidebar /> : <PartnerNavRail />}
      <View style={styles.fill}>{page}</View>
    </View>
  );
}

const styles = themed(() => ({
  page: { flex: 1, backgroundColor: md3.surface },
  desktopShell: { flex: 1, flexDirection: 'row', backgroundColor: md3.surface },
  fill: { flex: 1, minWidth: 0 },
  topAlign: { alignItems: 'flex-start' },
  gap: { gap: md3Space.sm },
  searchWrap: {
    backgroundColor: md3.surface,
    paddingHorizontal: md3Space.md,
    paddingVertical: md3Space.xs,
    borderBottomWidth: 1,
    borderBottomColor: md3.outlineVariant,
  },
  listHeader: { paddingBottom: md3Space.xs },
  emptyWrap: { paddingVertical: md3Space.md },
  listContent: {
    paddingHorizontal: md3Space.md,
    paddingTop: md3Space.xs,
    paddingBottom: md3Space.lg,
    gap: md3Space.sm,
    flexGrow: 1,
  },
  csFullW: { width: '100%' },
  csDeskWrap: { width: '100%', maxWidth: md3Breakpoints.maxContentWidth, alignSelf: 'center' },
  csPressed: { opacity: 0.78 },
  csTabular: { fontVariant: ['tabular-nums'] },
  csCenter: { textAlign: 'center' },
  csNavbar: {
    flexShrink: 0,
    backgroundColor: md3.surfaceContainerLowest,
    borderBottomWidth: 1,
    borderBottomColor: md3.outlineVariant,
    boxShadow: '0 2px 10px rgba(38, 55, 70, 0.05)',
    zIndex: 2,
  },
  csNavbarDark: { boxShadow: '0 2px 10px rgba(0, 0, 0, 0.36)' },
  csNavRow: { paddingHorizontal: md3Space.md, paddingBottom: md3Space.xs + 2, alignItems: 'center' },
  csNavCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: md3.surfaceContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  csNavImg: { width: 36, height: 36 },
  csTotalBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: md3Shape.full,
    backgroundColor: md3.primaryContainer,
  },
  csSearchRow: { paddingHorizontal: md3Space.md, paddingBottom: md3Space.xs + 2 },
  csSearchPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 44,
    paddingHorizontal: md3Space.md - 2,
    borderRadius: md3Shape.full,
    borderCurve: 'continuous',
    backgroundColor: md3.surface,
    borderWidth: 1,
    borderColor: md3.outlineVariant,
  },
  csSearchInput: {
    flex: 1,
    minHeight: 42,
    fontFamily: font[400],
    fontSize: 14.5,
    color: md3.onSurface,
    padding: 0,
  },
  csFilterStrip: { paddingHorizontal: md3Space.md, paddingBottom: md3Space.sm, gap: md3Space.xs },
  csFilterPill: {
    minHeight: 36,
    paddingHorizontal: md3Space.md - 2,
    borderRadius: md3Shape.full,
    borderCurve: 'continuous',
    backgroundColor: md3.surfaceContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  csFilterPillOn: { backgroundColor: md3.primary },
  csListContent: {
    paddingHorizontal: md3Space.md,
    paddingTop: md3Space.md,
    paddingBottom: md3Space.lg,
    gap: md3Space.sm + 2,
    flexGrow: 1,
  },
  csHeroBanner: {
    backgroundColor: hh24Brand.trustBlue,
    borderRadius: md3Shape.largeIncreased,
    borderCurve: 'continuous',
    padding: md3Space.md,
    gap: md3Space.sm,
    overflow: 'hidden',
    position: 'relative',
    boxShadow: '0 8px 20px rgba(23, 107, 135, 0.22)',
  },
  csHeroArcLg: {
    position: 'absolute',
    right: -38,
    top: -42,
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: 'rgba(85, 184, 176, 0.28)',
  },
  csHeroArcSm: {
    position: 'absolute',
    left: -24,
    bottom: -36,
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
  },
  csHeroRow: { alignItems: 'center', zIndex: 1 },
  csHeroSub: { marginTop: 2 },
  csConfirm: { gap: 10 },
  csHeroCountBox: {
    backgroundColor: 'rgba(0, 0, 0, 0.2)',
    borderRadius: md3Shape.medium + 2,
    paddingHorizontal: 12,
    paddingVertical: 7,
    alignItems: 'center',
  },
  csHeroTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    overflow: 'hidden',
    zIndex: 1,
  },
  csHeroFill: { height: 6, borderRadius: 3, backgroundColor: hh24Brand.aqua },
  csCard: {
    backgroundColor: md3.surfaceContainerLowest,
    borderRadius: md3Shape.largeIncreased,
    borderCurve: 'continuous',
    padding: md3Space.md,
    gap: md3Space.sm + 2,
    boxShadow: '0 4px 14px rgba(38, 55, 70, 0.07), 0 1px 2px rgba(38, 55, 70, 0.04)',
  },
  csCardDark: { boxShadow: '0 4px 14px rgba(0, 0, 0, 0.34)' },
  csCardSelected: {
    borderWidth: 1.5,
    borderColor: md3.primary,
  },
  csIconWrap: { width: 52, height: 52, alignItems: 'center', justifyContent: 'center' },
  csIconImg: { width: 50, height: 50 },
  csTitleRow: { alignItems: 'center' },
  csBlurb: { marginTop: 3, lineHeight: 18 },
  csStatusDone: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: md3Shape.full,
    backgroundColor: colors.greenTint,
  },
  csStatusPending: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: md3Shape.full,
    backgroundColor: colors.amberTint,
  },
  csCorePill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: md3Shape.full,
    backgroundColor: md3.primaryContainer,
  },
  csMetaBox: {
    backgroundColor: md3.surface,
    borderRadius: md3Shape.medium + 2,
    borderCurve: 'continuous',
    paddingHorizontal: md3Space.sm,
    paddingVertical: md3Space.xs + 2,
    gap: 3,
  },
  csMetaCounts: { paddingLeft: 20 },
  csBtnAdd: {
    minHeight: 44,
    borderRadius: md3Shape.full,
    borderCurve: 'continuous',
    backgroundColor: md3.primaryContainer,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  csBtnRemove: {
    minHeight: 44,
    paddingHorizontal: md3Space.md,
    borderRadius: md3Shape.full,
    borderCurve: 'continuous',
    backgroundColor: md3.surfaceContainer,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  csBtnFlexGrow: { flex: 1 },
  csBtnPrimary: {
    minHeight: 44,
    borderRadius: md3Shape.full,
    borderCurve: 'continuous',
    backgroundColor: md3.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  csBtnEdit: {
    minHeight: 44,
    borderRadius: md3Shape.full,
    borderCurve: 'continuous',
    backgroundColor: md3.primaryContainer,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  csEmptyCard: {
    backgroundColor: md3.surfaceContainerLowest,
    borderRadius: md3Shape.largeIncreased,
    borderCurve: 'continuous',
    paddingVertical: md3Space.xxl,
    paddingHorizontal: md3Space.lg,
    alignItems: 'center',
    gap: md3Space.xs + 2,
    boxShadow: '0 4px 14px rgba(38, 55, 70, 0.07)',
  },
  csEmptyImg: { width: 72, height: 72, marginBottom: 4 },
  csEmptyBtn: {
    marginTop: 6,
    minHeight: 42,
    paddingHorizontal: md3Space.lg,
    borderRadius: md3Shape.full,
    backgroundColor: md3.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  csFooter: {
    flexShrink: 0,
    backgroundColor: md3.surfaceContainerLowest,
    borderTopWidth: 1,
    borderTopColor: md3.outlineVariant,
    paddingTop: md3Space.sm,
    paddingHorizontal: md3Space.md,
    boxShadow: '0 -4px 14px rgba(38, 55, 70, 0.06)',
  },
  csFooterInner: { flexDirection: 'row', alignItems: 'center', gap: md3Space.sm },
  csFooterBtn: {
    minHeight: 46,
    paddingHorizontal: md3Space.md + 2,
    borderRadius: md3Shape.full,
    borderCurve: 'continuous',
    backgroundColor: md3.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  listContentWide: {
    width: '100%',
    maxWidth: md3Breakpoints.maxContentWidth,
    alignSelf: 'center',
  },
  columnWrap: { gap: md3Space.sm },
  tileDesktop: { flex: 1, maxWidth: '49.3%' },
  serviceTile: { gap: md3Space.xs + 2 },
  serviceTileOn: { borderWidth: 1.5, borderColor: md3.primary, backgroundColor: md3.secondaryContainer },
  authLine: { marginTop: 2 },
  metaWrap: { flexWrap: 'wrap', marginTop: 6 },
  checksBox: {
    gap: md3Space.xs,
    padding: md3Space.sm,
    borderRadius: md3Shape.medium,
    borderCurve: 'continuous',
    backgroundColor: md3.surfaceContainerLow,
  },
  checkBadge: {
    width: 22,
    height: 22,
    borderRadius: md3Shape.full,
    backgroundColor: md3.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wrapRow: { flexWrap: 'wrap' },
  progressBarWrap: {
    backgroundColor: md3.surfaceContainerLow,
    borderBottomWidth: 1,
    borderBottomColor: md3.outlineVariant,
    paddingHorizontal: md3Space.md,
    paddingTop: md3Space.xs,
    paddingBottom: md3Space.xs + 2,
  },
  progressInner: { gap: md3Space.xs },
  jumpStrip: { gap: md3Space.xs, paddingTop: 2 },
  jumpChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 34,
    paddingHorizontal: md3Space.sm,
    borderRadius: md3Shape.full,
    borderCurve: 'continuous',
    backgroundColor: md3.secondaryContainer,
  },
  jumpChipPressed: { opacity: 0.85, transform: [{ scale: 0.97 }] },
  setupScroll: { paddingHorizontal: md3Space.md, paddingTop: md3Space.md, flexGrow: 1 },
  setupStack: { gap: md3Space.md },
  heroServiceCard: { backgroundColor: md3.secondaryContainer, gap: md3Space.sm, borderRadius: md3Shape.large },
  heroTitle: { marginTop: 4 },
  stepCard: { gap: md3Space.sm, borderRadius: md3Shape.large },
  stepDot: {
    width: 28,
    height: 28,
    borderRadius: md3Shape.full,
    backgroundColor: md3.secondaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepDotDone: { backgroundColor: md3.primary },
  fieldsStack: { gap: md3Space.sm },
  modesWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: md3Space.xs },
  modeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 38,
    paddingHorizontal: md3Space.sm,
    borderRadius: md3Shape.full,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: md3.outline,
    backgroundColor: md3.surfaceContainerLowest,
  },
  modeChipOn: {
    borderColor: md3.secondaryContainer,
    backgroundColor: md3.secondaryContainer,
  },
  priceList: { gap: 0 },
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: md3Space.xs + 2, paddingVertical: md3Space.xs },
  priceIcon: {
    width: 32,
    height: 32,
    borderRadius: md3Shape.small,
    borderCurve: 'continuous',
    backgroundColor: md3.secondaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  priceRowBorder: { borderTopWidth: 1, borderTopColor: md3.outlineVariant },
  priceInput: { width: 124 },
  docsHeaderWrap: { gap: md3Space.sm },
  docsCardList: {
    borderRadius: md3Shape.large,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: md3.outlineVariant,
    overflow: 'hidden',
    gap: 1,
    backgroundColor: md3.outlineVariant,
  },
  shortcutRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 },
  shortcutIcon: {
    width: 36,
    height: 36,
    borderRadius: md3Shape.medium,
    borderCurve: 'continuous',
    backgroundColor: md3.secondaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  obHeroCard: {
    backgroundColor: hh24Brand.trustBlue,
    borderRadius: md3Shape.largeIncreased,
    borderCurve: 'continuous',
    padding: md3Space.md,
    gap: md3Space.sm,
    overflow: 'hidden',
    position: 'relative',
    boxShadow: '0 8px 20px rgba(23, 107, 135, 0.22)',
  },
  obHeroRow: { alignItems: 'center', zIndex: 1 },
  obHeroIconWrap: { width: 58, height: 58, alignItems: 'center', justifyContent: 'center' },
  obHeroIcon: { width: 54, height: 54 },
  obModuleBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: md3Shape.full,
    backgroundColor: 'rgba(0, 0, 0, 0.2)',
  },
  obModuleBadgeAlt: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: md3Shape.full,
    backgroundColor: 'rgba(0, 0, 0, 0.2)',
  },
  obAutoStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    borderRadius: md3Shape.medium,
    paddingHorizontal: md3Space.sm,
    paddingVertical: md3Space.xs + 2,
    zIndex: 1,
  },
  autoPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: md3Shape.full,
    backgroundColor: colors.greenTint,
  },
  sharedLaterPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: md3Shape.full,
    backgroundColor: md3.primaryContainer,
  },
  autoSummaryBox: {
    backgroundColor: md3.surface,
    borderRadius: md3Shape.medium + 2,
    borderCurve: 'continuous',
    padding: md3Space.sm + 2,
    gap: md3Space.sm,
  },
  sharedDocsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  sharedDocPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: md3Shape.full,
    maxWidth: '100%',
  },
  sharedDocPillOn: { backgroundColor: colors.greenTint },
  sharedDocPillPending: { backgroundColor: md3.surfaceContainer },
  baselineToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 38,
    paddingHorizontal: md3Space.sm + 4,
    borderRadius: md3Shape.full,
    backgroundColor: md3.primaryContainer,
  },
  baselineLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 38,
    paddingHorizontal: md3Space.sm + 2,
    borderRadius: md3Shape.full,
    backgroundColor: md3.surfaceContainer,
  },
  toggleRowBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: md3Space.sm,
    padding: md3Space.sm,
    borderRadius: md3Shape.medium,
    borderCurve: 'continuous',
    backgroundColor: md3.surface,
    borderWidth: 1,
    borderColor: md3.outlineVariant,
  },
  eligibleTag: { marginTop: 2 },
  exemptBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: md3Space.sm,
    borderRadius: md3Shape.medium,
    backgroundColor: colors.greenTint,
  },
  subTypeBlock: { gap: md3Space.xs },
  docChecklistBox: {
    borderRadius: md3Shape.medium,
    borderCurve: 'continuous',
    backgroundColor: md3.surface,
    borderWidth: 1,
    borderColor: md3.outlineVariant,
    paddingHorizontal: md3Space.sm + 2,
  },
  docChecklistRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: md3Space.sm,
    paddingVertical: md3Space.xs + 4,
  },
  miniReqPill: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: md3Shape.full,
    backgroundColor: md3.primaryContainer,
  },
  miniOptPill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: md3Shape.full,
    backgroundColor: md3.surfaceContainer,
  },
  reviewMetricsRow: { gap: md3Space.xs },
  reviewMetricCell: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: md3Space.xs + 4,
    paddingHorizontal: 6,
    borderRadius: md3Shape.medium,
    backgroundColor: md3.surface,
    gap: 2,
  },
  obFooterStack: { gap: 8 },
}));
