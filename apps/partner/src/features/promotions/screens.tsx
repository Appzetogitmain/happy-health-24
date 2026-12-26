import React, { memo, useCallback, useMemo, useState } from 'react';
import {
  FlatList,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  View,
  type ListRenderItemInfo,
} from 'react-native';
import { router, useCanGoBack } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTx } from '@shared/i18n';
import { colors, isDark, themed } from '@shared/theme';
import { serviceImages, type ServiceImageName } from '@shared/images';
import { Row, T } from '@shared/components/ui';
import { PageBar } from '@shared/components/PageBar';
import { notify } from '@shared/components/Toast';
import { pickPhoto } from '@core/kit';
import { inr } from '@core/rules';
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  Camera,
  Check,
  Clock,
  Megaphone,
  Pencil,
  Plus,
  Power,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from '../../components/icons';
import { M3TextField } from '../../components/MD3';
import {
  PartnerNavRail,
  PartnerSidebar,
  useWindowClass,
} from '../../components/PartnerUI';
import { hh24Brand, md3, md3Breakpoints, md3Shape, md3Space } from '../../theme/md3';
import type { PromoAd } from '../../categories/registry';
import { useStore } from '../../lib/store';

type ThemePreset = { id: string; label: string; bg: string; blob: string; pill: string; pillText: string };

const THEMES: ThemePreset[] = [
  { id: 'ocean', label: 'Ocean', bg: '#176B87', blob: 'rgba(85,184,176,0.34)', pill: '#F2B65D', pillText: '#1F2937' },
  { id: 'teal', label: 'Teal', bg: '#0F766E', blob: 'rgba(153,246,228,0.22)', pill: '#FFFFFF', pillText: '#0F766E' },
  { id: 'coral', label: 'Coral', bg: '#C2410C', blob: 'rgba(253,186,116,0.28)', pill: '#FFFFFF', pillText: '#9A3412' },
  { id: 'midnight', label: 'Slate', bg: '#1E293B', blob: 'rgba(56,189,248,0.24)', pill: '#55B8B0', pillText: '#0F172A' },
];

type PlacementOption = {
  id: PromoAd['placement'];
  title: string;
  hint: string;
  sharedPrice: number;
  wholePrice: number;
};

const PLACEMENTS: PlacementOption[] = [
  { id: 'carousel', title: 'Home carousel', hint: 'Top poster', sharedPrice: 1500, wholePrice: 3750 },
  { id: 'offer_strip', title: 'Offer strip', hint: 'Mid home feed', sharedPrice: 750, wholePrice: 1800 },
  { id: 'category', title: 'Service banner', hint: 'Category top', sharedPrice: 900, wholePrice: 2200 },
  { id: 'sponsored', title: 'Top of search', hint: 'Search result', sharedPrice: 1100, wholePrice: 2600 },
];

const WEEKS = ['5–11 Jan', '12–18 Jan', '19–25 Jan', '26 Jan–1 Feb'];
const CTAS: PromoAd['cta'][] = ['Book now', 'Order now', 'View offer'];

const ART_CHOICES: { id: ServiceImageName; label: string }[] = [
  { id: 'lab', label: 'Lab' },
  { id: 'doctors', label: 'Doctor' },
  { id: 'medicines', label: 'Meds' },
  { id: 'heart', label: 'Heart' },
  { id: 'shield', label: 'Care' },
  { id: 'homevisit', label: 'Home' },
  { id: 'monitor', label: 'Scan' },
  { id: 'package', label: 'Offer' },
];

const IDEAS = [
  { id: 'checkup', label: 'Checkup 20%', headline: 'Full Body Checkup', detail: 'Same-day reports · Home pickup', offer: '20% OFF', cta: 'Book now' as const, image: 'lab' as ServiceImageName, theme: THEMES[0]! },
  { id: 'delivery', label: 'Free delivery', headline: 'Free Meds Delivery', detail: 'Orders over ₹499 within 6 km', offer: 'FREE', cta: 'Order now' as const, image: 'medicines' as ServiceImageName, theme: THEMES[1]! },
  { id: 'senior', label: 'Senior ₹200', headline: 'Senior Care Check', detail: 'Priority morning slots (60+)', offer: '₹200 OFF', cta: 'Book now' as const, image: 'heart' as ServiceImageName, theme: THEMES[2]! },
  { id: 'opd', label: 'Walk-in OPD', headline: 'OPD Slots Open Today', detail: 'No wait · Morning & evening', offer: 'SAME DAY', cta: 'Book now' as const, image: 'doctors' as ServiceImageName, theme: THEMES[3]! },
];

const adKeyExtractor = (ad: PromoAd) => ad.id;

function findTheme(accentHex?: string): ThemePreset {
  return THEMES.find(t => t.bg === accentHex) ?? THEMES[0]!;
}

function placementTitle(id: PromoAd['placement']): string {
  return PLACEMENTS.find(p => p.id === id)?.title ?? 'Banner';
}

function formatCompact(n: number): string {
  if (n >= 1000) return `${(n / 1000).toFixed(n % 1000 === 0 ? 0 : 1)}k`;
  return String(n);
}

function statusStyle(status: PromoAd['status'], dark: boolean) {
  if (status === 'approved') {
    return { label: 'Live', dot: '#10B981', bg: dark ? '#0B3B2E' : 'rgba(255,255,255,0.92)', fg: dark ? '#6EE7B7' : '#047857' };
  }
  if (status === 'rejected') {
    return { label: 'Needs fix', dot: '#EF4444', bg: dark ? 'rgba(239,68,68,0.22)' : 'rgba(255,255,255,0.94)', fg: dark ? '#FCA5A5' : '#B91C1C' };
  }
  if (status === 'paused') {
    return { label: 'Paused', dot: '#64748B', bg: dark ? 'rgba(100,116,139,0.28)' : 'rgba(255,255,255,0.92)', fg: dark ? '#CBD5E1' : '#334155' };
  }
  return { label: 'In review', dot: '#F59E0B', bg: dark ? '#4B3412' : 'rgba(255,255,255,0.94)', fg: dark ? '#FCD34D' : '#92400E' };
}

// ---------------------------------------------------------------- Full-bleed Poster Artwork

const BannerPoster = memo(function BannerPoster({
  headline,
  detail,
  offerLabel,
  cta,
  image,
  theme,
  photoUri,
  badge,
}: {
  headline: string;
  detail: string;
  offerLabel: string;
  cta: PromoAd['cta'];
  image: ServiceImageName;
  theme: ThemePreset;
  photoUri?: string;
  badge?: { label: string; dot: string; bg: string; fg: string };
}) {
  const tx = useTx();
  return (
    <View style={[styles.poster, { backgroundColor: theme.bg }]}>
      {photoUri ? (
        <>
          <Image source={{ uri: photoUri }} style={styles.posterPhotoBg} resizeMode="cover" />
          <View style={styles.posterScrim} />
        </>
      ) : (
        <>
          <View style={[styles.posterOrbLg, { backgroundColor: theme.blob }]} />
          <View style={styles.posterOrbSm} />
        </>
      )}

      {/* Top row: AD + Offer tag + optional status glass chip */}
      <Row gap={6} style={styles.posterTopRow}>
        <View style={styles.adChip}>
          <T size={9.5} weight={700} color={colors.white} maxFontSizeMultiplier={1.1}>
            {'AD'}
          </T>
        </View>
        {offerLabel.trim() ? (
          <View style={[styles.offerChip, { backgroundColor: theme.pill }]}>
            <T size={10} weight={700} color={theme.pillText} maxFontSizeMultiplier={1.1}>
              {offerLabel.trim()}
            </T>
          </View>
        ) : null}
        <View style={styles.fill} />
        {badge ? (
          <View style={[styles.statusGlass, { backgroundColor: badge.bg }]}>
            <View style={[styles.statusDot, { backgroundColor: badge.dot }]} />
            <T size={10.5} weight={700} color={badge.fg} maxFontSizeMultiplier={1.1}>
              {tx(badge.label)}
            </T>
          </View>
        ) : null}
      </Row>

      {/* Main content */}
      <Row gap={12} style={styles.posterMidRow}>
        <View style={styles.fill}>
          <T size={19} weight={700} color={colors.white} numberOfLines={2} style={styles.posterHeadline}>
            {headline.trim() || tx('Your headline here')}
          </T>
          <T size={12.5} color="rgba(255,255,255,0.86)" numberOfLines={2} style={styles.posterDetail}>
            {detail.trim() || tx('Short offer detail for patients')}
          </T>
          <View style={styles.posterCta}>
            <T size={12} weight={700} color={theme.bg}>
              {tx(cta)}
            </T>
          </View>
        </View>
        {photoUri ? null : (
          <Image
            source={serviceImages[image].source}
            style={styles.posterArt}
            resizeMode="contain"
            accessibilityIgnoresInvertColors
          />
        )}
      </Row>
    </View>
  );
});

// ---------------------------------------------------------------- Mini Patient Phone Wireframe

function SlotWireframe({ placement, active }: { placement: PromoAd['placement']; active: boolean }) {
  const hi = active ? md3.primary : md3.outlineVariant;
  const muted = md3.surfaceContainerHigh;
  return (
    <View style={[styles.phoneMini, active && styles.phoneMiniOn]}>
      <View style={styles.phoneMiniBar} />
      {placement === 'carousel' ? (
        <>
          <View style={[styles.phoneSlotBig, { backgroundColor: hi }]} />
          <View style={[styles.phoneLine, { backgroundColor: muted }]} />
          <View style={styles.phoneMiniRow}>
            <View style={[styles.phoneBoxSm, { backgroundColor: muted }]} />
            <View style={[styles.phoneBoxSm, { backgroundColor: muted }]} />
          </View>
        </>
      ) : null}
      {placement === 'offer_strip' ? (
        <>
          <View style={styles.phoneMiniRow}>
            <View style={[styles.phoneBoxSm, { backgroundColor: muted }]} />
            <View style={[styles.phoneBoxSm, { backgroundColor: muted }]} />
          </View>
          <View style={[styles.phoneSlotStrip, { backgroundColor: hi }]} />
          <View style={[styles.phoneLine, { backgroundColor: muted }]} />
        </>
      ) : null}
      {placement === 'category' ? (
        <>
          <View style={[styles.phoneLineShort, { backgroundColor: muted }]} />
          <View style={[styles.phoneSlotMed, { backgroundColor: hi }]} />
          <View style={[styles.phoneLine, { backgroundColor: muted }]} />
          <View style={[styles.phoneLine, { backgroundColor: muted }]} />
        </>
      ) : null}
      {placement === 'sponsored' ? (
        <>
          <View style={[styles.phoneSearchPill, { backgroundColor: muted }]} />
          <View style={[styles.phoneSlotMed, { backgroundColor: hi }]} />
          <View style={[styles.phoneLine, { backgroundColor: muted }]} />
        </>
      ) : null}
    </View>
  );
}

// ---------------------------------------------------------------- Poster-First Gallery Card (My ads)

const GalleryAdCard = memo(function GalleryAdCard({
  ad,
  dark,
  confirmingDelete,
  onTogglePause,
  onEditCopy,
  onAskDelete,
  onConfirmDelete,
}: {
  ad: PromoAd;
  dark: boolean;
  confirmingDelete: boolean;
  onTogglePause: (ad: PromoAd) => void;
  onEditCopy: (ad: PromoAd) => void;
  onAskDelete: (id: string | null) => void;
  onConfirmDelete: (ad: PromoAd) => void;
}) {
  const tx = useTx();
  const theme = findTheme(ad.accentHex);
  const st = statusStyle(ad.status, dark);
  const canPause = ad.status === 'approved' || ad.status === 'paused';

  const handlePause = useCallback(() => onTogglePause(ad), [onTogglePause, ad]);
  const handleEdit = useCallback(() => onEditCopy(ad), [onEditCopy, ad]);
  const handleAsk = useCallback(
    () => onAskDelete(confirmingDelete ? null : ad.id),
    [confirmingDelete, onAskDelete, ad.id],
  );
  const handleDelete = useCallback(() => onConfirmDelete(ad), [onConfirmDelete, ad]);

  return (
    <View style={styles.galleryItem}>
      <BannerPoster
        headline={ad.headline}
        detail={ad.detail}
        offerLabel={ad.offerLabel}
        cta={ad.cta}
        image={ad.image}
        theme={theme}
        photoUri={ad.photoUri}
        badge={st}
      />

      {/* Quiet metadata directly beneath poster — no nested grey boxes */}
      <View style={styles.galleryMeta}>
        <Row gap={8}>
          <T size={13.5} weight={700} color={md3.onSurface} style={styles.fill} numberOfLines={1}>
            {`${tx(placementTitle(ad.placement))} · ${ad.week}`}
          </T>
          <T size={13} weight={600} color={md3.onSurfaceVariant} style={styles.tabular}>
            {inr(ad.price)}
          </T>
        </Row>

        <T size={12.5} color={md3.onSurfaceVariant}>
          {`${ad.district} · ${ad.shareMode === 'whole' ? tx('Exclusive') : tx('Shared')}   •   ${formatCompact(ad.views)} ${tx('views')}   •   ${formatCompact(ad.taps)} ${tx('taps')}   •   ${ad.bookings} ${tx('booked')}`}
        </T>

        {ad.status === 'rejected' && ad.reason ? (
          <View style={[styles.rejectBanner, dark && styles.rejectBannerDark]}>
            <T size={12} color={dark ? '#FCA5A5' : '#B91C1C'}>
              {ad.reason}
            </T>
          </View>
        ) : null}

        {confirmingDelete ? (
          <Row gap={8} style={styles.confirmBar}>
            <T size={12.5} weight={600} color={dark ? '#FCA5A5' : '#B91C1C'} style={styles.fill}>
              {tx('Delete this banner?')}
            </T>
            <Pressable onPress={handleAsk} style={({ pressed }) => [styles.miniTextBtn, pressed && styles.pressed]}>
              <T size={12.5} weight={600} color={md3.onSurface}>
                {tx('Keep')}
              </T>
            </Pressable>
            <Pressable onPress={handleDelete} style={({ pressed }) => [styles.miniDangerBtn, pressed && styles.pressed]}>
              <T size={12.5} weight={700} color={colors.white}>
                {tx('Delete')}
              </T>
            </Pressable>
          </Row>
        ) : (
          <Row gap={14} style={styles.galleryActions}>
            {canPause ? (
              <Pressable accessibilityRole="button" onPress={handlePause} style={({ pressed }) => [styles.inlineAction, pressed && styles.pressed]}>
                <Power size={15} color={md3.primary} strokeWidth={2.2} />
                <T size={13} weight={700} color={md3.primary}>
                  {ad.status === 'paused' ? tx('Resume') : tx('Pause')}
                </T>
              </Pressable>
            ) : (
              <Row gap={5}>
                <Clock size={14} color={dark ? '#FCD34D' : '#B45309'} strokeWidth={2.1} />
                <T size={12.5} weight={600} color={dark ? '#FCD34D' : '#B45309'}>
                  {tx('Waiting for review')}
                </T>
              </Row>
            )}

            <Pressable accessibilityRole="button" onPress={handleEdit} style={({ pressed }) => [styles.inlineAction, pressed && styles.pressed]}>
              <Pencil size={14} color={md3.onSurface} strokeWidth={2.1} />
              <T size={13} weight={600} color={md3.onSurface}>
                {tx('Reuse')}
              </T>
            </Pressable>

            <View style={styles.fill} />

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={tx('Delete banner')}
              onPress={handleAsk}
              hitSlop={8}
              style={({ pressed }) => [styles.inlineAction, pressed && styles.pressed]}>
              <Trash2 size={15} color={dark ? '#FCA5A5' : '#DC2626'} strokeWidth={2} />
            </Pressable>
          </Row>
        )}
      </View>
    </View>
  );
});

// ---------------------------------------------------------------- Main Screen

export function Promotions() {
  const { state, set } = useStore();
  const tx = useTx();
  const insets = useSafeAreaInsets();
  const canGoBack = useCanGoBack();
  const winClass = useWindowClass();
  const dark = isDark();

  const ads = state.ads ?? [];
  const waitlist = state.waitlist ?? [];
  const showNav = state.verified && !!state.business && winClass !== 'compact';
  const wrapStyle = winClass !== 'compact' ? styles.deskWrap : styles.fullW;

  const [tab, setTab] = useState<'ads' | 'create' | 'waitlist'>(ads.length > 0 ? 'ads' : 'create');
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Studio draft state
  const [themeId, setThemeId] = useState<string>(THEMES[0]!.id);
  const [visualMode, setVisualMode] = useState<'art' | 'photo'>('art');
  const [photoUri, setPhotoUri] = useState<string | undefined>(undefined);
  const [image, setImage] = useState<ServiceImageName>('lab');
  const [headline, setHeadline] = useState('Full Body Checkup');
  const [detail, setDetail] = useState('Same-day reports · Home pickup');
  const [offerLabel, setOfferLabel] = useState('20% OFF');
  const [cta, setCta] = useState<PromoAd['cta']>('Book now');
  const [placement, setPlacement] = useState<PromoAd['placement']>('carousel');
  const [shareMode, setShareMode] = useState<'shared' | 'whole'>('shared');
  const [district, setDistrict] = useState(state.business?.city || 'Vadodara');
  const [week, setWeek] = useState(WEEKS[0]!);

  // Waitlist state
  const [wlPlacement, setWlPlacement] = useState<PromoAd['placement']>('carousel');
  const [wlDistrict, setWlDistrict] = useState(state.business?.city || 'Vadodara');
  const [wlWeek, setWlWeek] = useState(WEEKS[0]!);

  const activeTheme = THEMES.find(t => t.id === themeId) ?? THEMES[0]!;
  const slot = PLACEMENTS.find(p => p.id === placement) ?? PLACEMENTS[0]!;
  const slotFee = shareMode === 'whole' ? slot.wholePrice : slot.sharedPrice;
  const gst = Math.round(slotFee * 0.18);
  const total = slotFee + gst;

  const summary = useMemo(() => {
    let views = 0;
    let bookings = 0;
    for (const a of ads) {
      views += a.views;
      bookings += a.bookings;
    }
    return { views, bookings };
  }, [ads]);

  const startFresh = useCallback(() => {
    setStep(1);
    setTab('create');
  }, []);

  const applyIdea = useCallback((idea: (typeof IDEAS)[number]) => {
    setHeadline(idea.headline);
    setDetail(idea.detail);
    setOfferLabel(idea.offer);
    setCta(idea.cta);
    setImage(idea.image);
    setThemeId(idea.theme.id);
    setVisualMode('art');
    setPhotoUri(undefined);
  }, []);

  const submitAd = useCallback(() => {
    if (!headline.trim()) return;
    const ad: PromoAd = {
      id: `AD-${Math.floor(400 + Math.random() * 500)}`,
      placement,
      position: placement === 'carousel' ? 2 : 1,
      district: district.trim() || 'Vadodara',
      week,
      shareMode,
      headline: headline.trim(),
      detail: detail.trim(),
      offerLabel: offerLabel.trim(),
      cta,
      target: state.business?.name || 'Partner profile',
      image,
      accentHex: activeTheme.bg,
      photoUri: visualMode === 'photo' ? photoUri : undefined,
      price: total,
      status: 'pending',
      views: 0,
      taps: 0,
      bookings: 0,
    };
    set(s => ({ ads: [ad, ...(s.ads ?? [])] }));
    setTab('ads');
    setStep(1);
    notify(tx('Banner sent for review'));
  }, [headline, placement, district, week, shareMode, detail, offerLabel, cta, state.business?.name, image, activeTheme.bg, visualMode, photoUri, total, set, tx]);

  const handleTogglePause = useCallback(
    (ad: PromoAd) => {
      const next: PromoAd['status'] = ad.status === 'paused' ? 'approved' : 'paused';
      set(s => ({ ads: (s.ads ?? []).map(x => (x.id === ad.id ? { ...x, status: next } : x)) }));
      notify(next === 'paused' ? tx('Banner paused') : tx('Banner live again'));
    },
    [set, tx],
  );

  const handleEditCopy = useCallback((ad: PromoAd) => {
    setHeadline(ad.headline);
    setDetail(ad.detail);
    setOfferLabel(ad.offerLabel);
    setCta(ad.cta);
    setImage(ad.image);
    setPlacement(ad.placement);
    setShareMode(ad.shareMode);
    setDistrict(ad.district);
    setWeek(ad.week);
    setThemeId(findTheme(ad.accentHex).id);
    if (ad.photoUri) {
      setVisualMode('photo');
      setPhotoUri(ad.photoUri);
    } else {
      setVisualMode('art');
      setPhotoUri(undefined);
    }
    setStep(1);
    setTab('create');
  }, []);

  const handleConfirmDelete = useCallback(
    (ad: PromoAd) => {
      setConfirmDeleteId(null);
      set(s => ({ ads: (s.ads ?? []).filter(x => x.id !== ad.id) }));
      notify(tx('Banner deleted'));
    },
    [set, tx],
  );

  const joinWaitlist = useCallback(() => {
    const label = placementTitle(wlPlacement);
    const city = wlDistrict.trim() || 'Vadodara';
    if (waitlist.some(w => w.placement === label && w.district.toLowerCase() === city.toLowerCase() && w.week === wlWeek)) {
      notify(tx('Already saved for that week'));
      return;
    }
    set(s => ({
      waitlist: [{ id: `WL-${Date.now()}`, placement: label, district: city, week: wlWeek }, ...(s.waitlist ?? [])],
    }));
    notify(tx('Alert saved'));
  }, [wlPlacement, wlDistrict, wlWeek, waitlist, set, tx]);

  const leaveWaitlist = useCallback(
    (id: string) => {
      set(s => ({ waitlist: (s.waitlist ?? []).filter(w => w.id !== id) }));
      notify(tx('Alert removed'));
    },
    [set, tx],
  );

  const renderAd = useCallback(
    ({ item }: ListRenderItemInfo<PromoAd>) => (
      <GalleryAdCard
        ad={item}
        dark={dark}
        confirmingDelete={confirmDeleteId === item.id}
        onTogglePause={handleTogglePause}
        onEditCopy={handleEditCopy}
        onAskDelete={setConfirmDeleteId}
        onConfirmDelete={handleConfirmDelete}
      />
    ),
    [dark, confirmDeleteId, handleTogglePause, handleEditCopy, handleConfirmDelete],
  );

  const adsHeader = useMemo(
    () => (
      <View style={styles.adsIntro}>
        <T size={22} weight={700} color={md3.onSurface} style={styles.tabular}>
          {`${formatCompact(summary.views)} ${tx('views')}`}
        </T>
        <T size={13.5} color={md3.onSurfaceVariant}>
          {`${ads.length} ${tx(ads.length === 1 ? 'banner' : 'banners')} · ${summary.bookings} ${tx('bookings generated')}`}
        </T>
      </View>
    ),
    [summary.views, summary.bookings, ads.length, tx],
  );

  const adsEmpty = useMemo(
    () => (
      <View style={styles.emptyWrap}>
        <Image source={serviceImages.package.source} style={styles.emptyArt} resizeMode="contain" accessibilityIgnoresInvertColors />
        <T size={18} weight={700} color={md3.onSurface} style={styles.center}>
          {tx('Your first banner takes 1 minute')}
        </T>
        <T size={13.5} color={md3.onSurfaceVariant} style={styles.center}>
          {tx('Pick a color, add your offer, and see it live on the patient screen.')}
        </T>
        <Pressable accessibilityRole="button" onPress={startFresh} style={({ pressed }) => [styles.primaryPill, pressed && styles.pressed]}>
          <Plus size={17} color={md3.onPrimary} strokeWidth={2.5} />
          <T size={14} weight={700} color={md3.onPrimary}>
            {tx('Create a banner')}
          </T>
        </Pressable>
      </View>
    ),
    [tx, startFresh],
  );

  const handleBack = useCallback(() => router.back(), []);

  const stepLabels = [
    { num: 1 as const, label: tx('Design') },
    { num: 2 as const, label: tx('Spot & week') },
    { num: 3 as const, label: tx('Launch') },
  ];

  const page = (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.page}>
      <PageBar />

      {/* Minimal airy header with clean underline tabs */}
      <View
        style={[
          styles.topBar,
          { paddingTop: Math.max(insets.top, 10) + 4 },
        ]}>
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
            <T size={22} weight={700} color={md3.onSurface} style={styles.fill} accessibilityRole="header" numberOfLines={1}>
              {tx('Promotions')}
            </T>
            {tab !== 'create' ? (
              <Pressable
                accessibilityRole="button"
                onPress={startFresh}
                style={({ pressed }) => [styles.newBtn, pressed && styles.pressed]}>
                <Plus size={15} color={md3.onPrimary} strokeWidth={2.6} />
                <T size={13} weight={700} color={md3.onPrimary}>
                  {tx('New')}
                </T>
              </Pressable>
            ) : null}
          </Row>

          <View style={styles.underlineBar}>
            {[
              { id: 'ads' as const, label: ads.length ? `${tx('My banners')} (${ads.length})` : tx('My banners') },
              { id: 'create' as const, label: tx('Studio') },
              { id: 'waitlist' as const, label: waitlist.length ? `${tx('Waitlist')} (${waitlist.length})` : tx('Waitlist') },
            ].map(item => {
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

      {/* MY BANNERS — Clean Poster Gallery */}
      {tab === 'ads' ? (
        <FlatList
          style={styles.fill}
          data={ads}
          keyExtractor={adKeyExtractor}
          renderItem={renderAd}
          ListHeaderComponent={ads.length > 0 ? adsHeader : null}
          ListEmptyComponent={adsEmpty}
          ItemSeparatorComponent={() => <View style={styles.gallerySep} />}
          contentContainerStyle={[
            styles.galleryList,
            winClass !== 'compact' && styles.listWide,
            { paddingBottom: Math.max(insets.bottom, 24) + 12 },
          ]}
          showsVerticalScrollIndicator={false}
        />
      ) : null}

      {/* STUDIO — Clean 3-Step Visual Banner Builder */}
      {tab === 'create' ? (
        <View style={styles.fill}>
          {/* Compact 3-step indicator */}
          <View style={styles.stepStrip}>
            <View style={[wrapStyle, styles.stepStripInner]}>
              {stepLabels.map((s, idx) => {
                const active = step === s.num;
                const done = step > s.num;
                return (
                  <React.Fragment key={s.num}>
                    {idx > 0 ? <View style={[styles.stepConnector, done && styles.stepConnectorDone]} /> : null}
                    <Pressable
                      onPress={() => setStep(s.num)}
                      accessibilityRole="button"
                      style={styles.stepNode}>
                      <View style={[styles.stepCircle, active && styles.stepCircleOn, done && styles.stepCircleDone]}>
                        {done ? (
                          <Check size={12} color={colors.white} strokeWidth={3} />
                        ) : (
                          <T size={11.5} weight={700} color={active ? colors.white : md3.onSurfaceVariant}>
                            {String(s.num)}
                          </T>
                        )}
                      </View>
                      <T size={12.5} weight={active ? 700 : 500} color={active ? md3.onSurface : md3.onSurfaceVariant}>
                        {s.label}
                      </T>
                    </Pressable>
                  </React.Fragment>
                );
              })}
            </View>
          </View>

          <ScrollView
            style={styles.fill}
            contentContainerStyle={[
              styles.studioScroll,
              winClass !== 'compact' && styles.listWide,
              { paddingBottom: 24 },
            ]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}>
            {/* STEP 1: Design */}
            {step === 1 ? (
              <>
                {/* Realistic patient phone frame */}
                <View style={styles.phonePreviewWrap}>
                  <Row gap={6} style={styles.phonePreviewTop}>
                    <View style={styles.phoneDot} />
                    <T size={11} weight={600} color={md3.onSurfaceVariant} style={styles.fill}>
                      {tx('Patient app preview')}
                    </T>
                    <T size={10.5} color={md3.onSurfaceVariant}>
                      {tx(slot.title)}
                    </T>
                  </Row>
                  <BannerPoster
                    headline={headline}
                    detail={detail}
                    offerLabel={offerLabel}
                    cta={cta}
                    image={image}
                    theme={activeTheme}
                    photoUri={visualMode === 'photo' ? photoUri : undefined}
                  />
                  <Row gap={5} style={styles.carouselDots}>
                    <View style={styles.cDotMuted} />
                    <View style={[styles.cDotActive, { backgroundColor: activeTheme.bg }]} />
                    <View style={styles.cDotMuted} />
                  </Row>
                </View>

                {/* Quick idea pills */}
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.ideaRow}>
                  {IDEAS.map(idea => (
                    <Pressable
                      key={idea.id}
                      onPress={() => applyIdea(idea)}
                      style={({ pressed }) => [styles.ideaChip, pressed && styles.pressed]}>
                      <T size={12.5} weight={600} color={md3.onSurface}>
                        {tx(idea.label)}
                      </T>
                    </Pressable>
                  ))}
                </ScrollView>

                {/* Color swatches + Art/Photo switcher */}
                <View style={styles.studioBlock}>
                  <Row gap={12}>
                    <View style={styles.swatchRow}>
                      {THEMES.map(t => {
                        const on = themeId === t.id;
                        return (
                          <Pressable
                            key={t.id}
                            accessibilityRole="radio"
                            accessibilityState={{ checked: on }}
                            accessibilityLabel={t.label}
                            onPress={() => setThemeId(t.id)}
                            style={[styles.swatchRing, on && { borderColor: t.bg }]}>
                            <View style={[styles.swatchFill, { backgroundColor: t.bg }]}>
                              {on ? <Check size={13} color={colors.white} strokeWidth={3} /> : null}
                            </View>
                          </Pressable>
                        );
                      })}
                    </View>
                    <View style={styles.fill} />
                    <View style={styles.modeToggle}>
                      <Pressable
                        onPress={() => setVisualMode('art')}
                        style={[styles.modeToggleBtn, visualMode === 'art' && styles.modeToggleBtnOn]}>
                        <T size={12} weight={700} color={visualMode === 'art' ? md3.onSurface : md3.onSurfaceVariant}>
                          {tx('Icon')}
                        </T>
                      </Pressable>
                      <Pressable
                        onPress={() => setVisualMode('photo')}
                        style={[styles.modeToggleBtn, visualMode === 'photo' && styles.modeToggleBtnOn]}>
                        <T size={12} weight={700} color={visualMode === 'photo' ? md3.onSurface : md3.onSurfaceVariant}>
                          {tx('Photo')}
                        </T>
                      </Pressable>
                    </View>
                  </Row>

                  {visualMode === 'art' ? (
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.artRow}>
                      {ART_CHOICES.map(a => {
                        const on = image === a.id;
                        return (
                          <Pressable
                            key={a.id}
                            onPress={() => setImage(a.id)}
                            style={({ pressed }) => [styles.artPick, on && styles.artPickOn, pressed && styles.pressed]}>
                            <Image source={serviceImages[a.id].source} style={styles.artThumb} resizeMode="contain" accessibilityIgnoresInvertColors />
                            <T size={10.5} weight={on ? 700 : 500} color={on ? md3.primary : md3.onSurfaceVariant}>
                              {tx(a.label)}
                            </T>
                          </Pressable>
                        );
                      })}
                    </ScrollView>
                  ) : (
                    <Row gap={8}>
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => pickPhoto('camera', setPhotoUri)}
                        style={({ pressed }) => [styles.uploadPill, styles.fill, pressed && styles.pressed]}>
                        <Camera size={16} color={md3.primary} strokeWidth={2.2} />
                        <T size={13} weight={700} color={md3.primary}>
                          {tx('Take photo')}
                        </T>
                      </Pressable>
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => pickPhoto('gallery', setPhotoUri)}
                        style={({ pressed }) => [styles.uploadPill, styles.fill, pressed && styles.pressed]}>
                        <Upload size={16} color={md3.primary} strokeWidth={2.2} />
                        <T size={13} weight={700} color={md3.primary}>
                          {photoUri ? tx('Replace') : tx('Gallery')}
                        </T>
                      </Pressable>
                      {photoUri ? (
                        <Pressable onPress={() => setPhotoUri(undefined)} style={styles.clearPhotoBtn} accessibilityLabel={tx('Remove photo')}>
                          <X size={16} color={dark ? '#FCA5A5' : '#DC2626'} />
                        </Pressable>
                      ) : null}
                    </Row>
                  )}
                </View>

                {/* Minimal text fields */}
                <View style={styles.studioBlock}>
                  <M3TextField
                    required
                    label={tx('Headline')}
                    placeholder="Full Body Checkup"
                    maxLength={38}
                    value={headline}
                    onChangeText={setHeadline}
                  />
                  <M3TextField
                    label={tx('Short subtitle')}
                    placeholder="Same-day reports · Home pickup"
                    maxLength={64}
                    value={detail}
                    onChangeText={setDetail}
                  />
                  <M3TextField
                    label={tx('Offer badge')}
                    placeholder="20% OFF"
                    maxLength={16}
                    autoCapitalize="characters"
                    value={offerLabel}
                    onChangeText={setOfferLabel}
                  />
                  <Row gap={8}>
                    {CTAS.map(c => {
                      const on = cta === c;
                      return (
                        <Pressable
                          key={c}
                          onPress={() => setCta(c)}
                          style={({ pressed }) => [styles.ctaChip, styles.fill, on && styles.ctaChipOn, pressed && styles.pressed]}>
                          <T size={12.5} weight={on ? 700 : 600} color={on ? md3.onPrimary : md3.onSurface}>
                            {tx(c)}
                          </T>
                        </Pressable>
                      );
                    })}
                  </Row>
                </View>
              </>
            ) : null}

            {/* STEP 2: Spot & Week */}
            {step === 2 ? (
              <>
                <View style={styles.studioBlock}>
                  <T size={16} weight={700} color={md3.onSurface}>
                    {tx('Where should patients see it?')}
                  </T>
                  <View style={styles.grid2}>
                    {PLACEMENTS.map(p => {
                      const active = placement === p.id;
                      const fee = shareMode === 'whole' ? p.wholePrice : p.sharedPrice;
                      return (
                        <Pressable
                          key={p.id}
                          accessibilityRole="radio"
                          accessibilityState={{ checked: active }}
                          onPress={() => setPlacement(p.id)}
                          style={({ pressed }) => [
                            styles.spotTile,
                            active && styles.spotTileOn,
                            pressed && styles.pressed,
                          ]}>
                          <SlotWireframe placement={p.id} active={active} />
                          <T size={13.5} weight={700} color={md3.onSurface} numberOfLines={1}>
                            {tx(p.title)}
                          </T>
                          <Row gap={6} style={styles.spotPriceRow}>
                            <T size={11.5} color={md3.onSurfaceVariant} style={styles.fill} numberOfLines={1}>
                              {tx(p.hint)}
                            </T>
                            <T size={12.5} weight={700} color={active ? md3.primary : md3.onSurface} style={styles.tabular}>
                              {inr(fee)}
                            </T>
                          </Row>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                <View style={styles.studioBlock}>
                  <T size={15} weight={700} color={md3.onSurface}>
                    {tx('Visibility')}
                  </T>
                  <Row gap={8}>
                    <Pressable
                      onPress={() => setShareMode('shared')}
                      style={({ pressed }) => [styles.visCard, styles.fill, shareMode === 'shared' && styles.visCardOn, pressed && styles.pressed]}>
                      <T size={14} weight={700} color={shareMode === 'shared' ? md3.primary : md3.onSurface}>
                        {tx('Shared')}
                      </T>
                      <T size={11.5} color={md3.onSurfaceVariant}>
                        {tx('1 of 3 rotation')}
                      </T>
                    </Pressable>
                    <Pressable
                      onPress={() => setShareMode('whole')}
                      style={({ pressed }) => [styles.visCard, styles.fill, shareMode === 'whole' && styles.visCardOn, pressed && styles.pressed]}>
                      <T size={14} weight={700} color={shareMode === 'whole' ? md3.primary : md3.onSurface}>
                        {tx('Exclusive')}
                      </T>
                      <T size={11.5} color={md3.onSurfaceVariant}>
                        {tx('Only your banner')}
                      </T>
                    </Pressable>
                  </Row>
                </View>

                <View style={styles.studioBlock}>
                  <M3TextField
                    label={tx('City or district')}
                    placeholder="Vadodara"
                    value={district}
                    onChangeText={setDistrict}
                  />
                  <T size={13} weight={600} color={md3.onSurface}>
                    {tx('Choose week')}
                  </T>
                  <View style={styles.wrapGap}>
                    {WEEKS.map(w => {
                      const on = week === w;
                      return (
                        <Pressable
                          key={w}
                          onPress={() => setWeek(w)}
                          style={({ pressed }) => [styles.weekChip, on && styles.ctaChipOn, pressed && styles.pressed]}>
                          <T size={13} weight={on ? 700 : 500} color={on ? md3.onPrimary : md3.onSurface}>
                            {w}
                          </T>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              </>
            ) : null}

            {/* STEP 3: Review & Launch */}
            {step === 3 ? (
              <>
                <BannerPoster
                  headline={headline}
                  detail={detail}
                  offerLabel={offerLabel}
                  cta={cta}
                  image={image}
                  theme={activeTheme}
                  photoUri={visualMode === 'photo' ? photoUri : undefined}
                />

                <View style={styles.receipt}>
                  <Row style={styles.receiptRow}>
                    <T size={13.5} color={md3.onSurfaceVariant}>{tx('Placement')}</T>
                    <T size={13.5} weight={700} color={md3.onSurface}>{tx(slot.title)}</T>
                  </Row>
                  <Row style={styles.receiptRow}>
                    <T size={13.5} color={md3.onSurfaceVariant}>{tx('Area & week')}</T>
                    <T size={13.5} weight={600} color={md3.onSurface}>{`${district.trim() || 'Vadodara'} · ${week}`}</T>
                  </Row>
                  <Row style={styles.receiptRow}>
                    <T size={13.5} color={md3.onSurfaceVariant}>{tx('Visibility')}</T>
                    <T size={13.5} weight={600} color={md3.onSurface}>{shareMode === 'whole' ? tx('Exclusive') : tx('Shared (1 of 3)')}</T>
                  </Row>
                  <View style={styles.receiptLine} />
                  <Row style={styles.receiptRow}>
                    <T size={13.5} color={md3.onSurfaceVariant}>{tx('Weekly slot fee')}</T>
                    <T size={13.5} weight={600} color={md3.onSurface} style={styles.tabular}>{inr(slotFee)}</T>
                  </Row>
                  <Row style={styles.receiptRow}>
                    <T size={13.5} color={md3.onSurfaceVariant}>{tx('GST (18%)')}</T>
                    <T size={13.5} weight={600} color={md3.onSurface} style={styles.tabular}>{inr(gst)}</T>
                  </Row>
                  <View style={styles.receiptLine} />
                  <Row style={styles.receiptRow}>
                    <T size={15.5} weight={700} color={md3.onSurface}>{tx('Total payable')}</T>
                    <T size={19} weight={700} color={md3.primary} style={styles.tabular}>{inr(total)}</T>
                  </Row>
                </View>

                <Row gap={8} style={styles.quietPolicy}>
                  <ShieldCheck size={16} color={md3.onSurfaceVariant} strokeWidth={2} />
                  <T size={12} color={md3.onSurfaceVariant} style={styles.fill}>
                    {tx('Reviewed before publishing. Never shown on SOS, ambulance, hearse, blood, prescriptions, bills, or reports.')}
                  </T>
                </Row>
              </>
            ) : null}
          </ScrollView>

          {/* Clean step navigation footer */}
          <View style={[styles.stepFooter, { paddingBottom: Math.max(insets.bottom, 12) }]}>
            <View style={[wrapStyle, styles.footerRow]}>
              {step > 1 ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setStep(curr => (curr === 3 ? 2 : 1))}
                  style={({ pressed }) => [styles.ghostBtn, pressed && styles.pressed]}>
                  <ArrowLeft size={17} color={md3.onSurface} strokeWidth={2.2} />
                  <T size={14} weight={700} color={md3.onSurface}>
                    {tx('Back')}
                  </T>
                </Pressable>
              ) : (
                <View style={styles.priceHint}>
                  <T size={11} color={md3.onSurfaceVariant}>
                    {tx('Starts at')}
                  </T>
                  <T size={15} weight={700} color={md3.onSurface} style={styles.tabular}>
                    {inr(PLACEMENTS[1]!.sharedPrice)}
                  </T>
                </View>
              )}

              {step < 3 ? (
                <Pressable
                  accessibilityRole="button"
                  disabled={step === 1 && !headline.trim()}
                  onPress={() => setStep(curr => (curr === 1 ? 2 : 3))}
                  style={({ pressed }) => [
                    styles.primaryPill,
                    styles.fill,
                    step === 1 && !headline.trim() && styles.disabled,
                    pressed && styles.pressed,
                  ]}>
                  <T size={14.5} weight={700} color={md3.onPrimary}>
                    {step === 1 ? tx('Choose spot') : tx('Review price')}
                  </T>
                  <ArrowRight size={17} color={md3.onPrimary} strokeWidth={2.3} />
                </Pressable>
              ) : (
                <Pressable
                  accessibilityRole="button"
                  disabled={!headline.trim()}
                  onPress={submitAd}
                  style={({ pressed }) => [
                    styles.primaryPill,
                    styles.fill,
                    !headline.trim() && styles.disabled,
                    pressed && styles.pressed,
                  ]}>
                  <Megaphone size={17} color={md3.onPrimary} strokeWidth={2.2} />
                  <T size={14.5} weight={700} color={md3.onPrimary}>
                    {tx('Submit for review')}
                  </T>
                </Pressable>
              )}
            </View>
          </View>
        </View>
      ) : null}

      {/* WAITLIST — Simple Slot Alert List */}
      {tab === 'waitlist' ? (
        <ScrollView
          style={styles.fill}
          contentContainerStyle={[
            styles.studioScroll,
            winClass !== 'compact' && styles.listWide,
            { paddingBottom: Math.max(insets.bottom, 24) + 12 },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <View style={styles.studioBlock}>
            <T size={18} weight={700} color={md3.onSurface}>
              {tx('Notify me when a spot opens')}
            </T>
            <T size={13} color={md3.onSurfaceVariant}>
              {tx('Busy week sold out? Save a quick alert.')}
            </T>

            <View style={styles.wrapGap}>
              {PLACEMENTS.map(p => {
                const on = wlPlacement === p.id;
                return (
                  <Pressable
                    key={p.id}
                    onPress={() => setWlPlacement(p.id)}
                    style={({ pressed }) => [styles.weekChip, on && styles.ctaChipOn, pressed && styles.pressed]}>
                    <T size={12.5} weight={on ? 700 : 500} color={on ? md3.onPrimary : md3.onSurface}>
                      {tx(p.title)}
                    </T>
                  </Pressable>
                );
              })}
            </View>

            <M3TextField
              label={tx('City or district')}
              placeholder="Vadodara"
              value={wlDistrict}
              onChangeText={setWlDistrict}
            />

            <View style={styles.wrapGap}>
              {WEEKS.map(w => {
                const on = wlWeek === w;
                return (
                  <Pressable
                    key={w}
                    onPress={() => setWlWeek(w)}
                    style={({ pressed }) => [styles.weekChip, on && styles.ctaChipOn, pressed && styles.pressed]}>
                    <T size={12.5} weight={on ? 700 : 500} color={on ? md3.onPrimary : md3.onSurface}>
                      {w}
                    </T>
                  </Pressable>
                );
              })}
            </View>

            <Pressable accessibilityRole="button" onPress={joinWaitlist} style={({ pressed }) => [styles.primaryPill, pressed && styles.pressed]}>
              <Bell size={16} color={md3.onPrimary} strokeWidth={2.2} />
              <T size={14} weight={700} color={md3.onPrimary}>
                {tx('Save waitlist alert')}
              </T>
            </Pressable>
          </View>

          {waitlist.length > 0 ? (
            <View style={styles.waitList}>
              <T size={13} weight={700} color={md3.onSurfaceVariant}>
                {tx('Saved alerts')}
              </T>
              {waitlist.map(w => (
                <View key={w.id} style={styles.waitRow}>
                  <Bell size={16} color={md3.primary} strokeWidth={2.1} />
                  <View style={styles.fill}>
                    <T size={14} weight={600} color={md3.onSurface}>{tx(w.placement)}</T>
                    <T size={12} color={md3.onSurfaceVariant}>{`${w.district} · ${w.week}`}</T>
                  </View>
                  <Pressable accessibilityRole="button" onPress={() => leaveWaitlist(w.id)} hitSlop={8}>
                    <T size={13} weight={700} color={dark ? '#FCA5A5' : '#DC2626'}>
                      {tx('Remove')}
                    </T>
                  </Pressable>
                </View>
              ))}
            </View>
          ) : (
            <T size={13} color={md3.onSurfaceVariant} style={styles.center}>
              {tx('No saved waitlist alerts yet.')}
            </T>
          )}
        </ScrollView>
      ) : null}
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
  page: { flex: 1, backgroundColor: md3.surfaceContainerLowest },
  desktopShell: { flex: 1, flexDirection: 'row', backgroundColor: md3.surfaceContainerLowest },
  fill: { flex: 1, minWidth: 0 },
  fullW: { width: '100%' },
  deskWrap: { width: '100%', maxWidth: md3Breakpoints.maxContentWidth, alignSelf: 'center' },
  listWide: { width: '100%', maxWidth: md3Breakpoints.maxContentWidth, alignSelf: 'center' },
  pressed: { opacity: 0.78 },
  disabled: { opacity: 0.42 },
  tabular: { fontVariant: ['tabular-nums'] },
  center: { textAlign: 'center' },
  wrapGap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },

  topBar: {
    flexShrink: 0,
    backgroundColor: md3.surfaceContainerLowest,
    borderBottomWidth: 1,
    borderBottomColor: md3.outlineVariant,
  },
  topRow: { paddingHorizontal: md3Space.md, paddingBottom: 8, alignItems: 'center' },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  newBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 36,
    paddingHorizontal: 14,
    borderRadius: md3Shape.full,
    backgroundColor: md3.primary,
  },

  underlineBar: { flexDirection: 'row', paddingHorizontal: md3Space.md, gap: 24 },
  underlineTab: { paddingVertical: 12, position: 'relative', alignItems: 'center' },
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

  // Poster artwork
  poster: {
    borderRadius: 22,
    borderCurve: 'continuous',
    padding: 18,
    gap: 14,
    overflow: 'hidden',
    position: 'relative',
    minHeight: 158,
    justifyContent: 'space-between',
    boxShadow: '0 10px 24px rgba(15, 23, 42, 0.14)',
  },
  posterPhotoBg: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, width: '100%', height: '100%' },
  posterScrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.56)',
  },
  posterOrbLg: {
    position: 'absolute',
    right: -34,
    top: -40,
    width: 156,
    height: 156,
    borderRadius: 78,
  },
  posterOrbSm: {
    position: 'absolute',
    left: -26,
    bottom: -38,
    width: 108,
    height: 108,
    borderRadius: 54,
    backgroundColor: 'rgba(255,255,255,0.10)',
  },
  posterTopRow: { alignItems: 'center', zIndex: 1 },
  adChip: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
    backgroundColor: 'rgba(0,0,0,0.28)',
  },
  offerChip: { paddingHorizontal: 8, paddingVertical: 2.5, borderRadius: 6 },
  statusGlass: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: md3Shape.full,
  },
  statusDot: { width: 7, height: 7, borderRadius: 4 },
  posterMidRow: { alignItems: 'center', zIndex: 1 },
  posterHeadline: { lineHeight: 23, letterSpacing: -0.3 },
  posterDetail: { marginTop: 4, lineHeight: 17 },
  posterCta: {
    marginTop: 12,
    alignSelf: 'flex-start',
    backgroundColor: colors.white,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: md3Shape.full,
  },
  posterArt: { width: 80, height: 80 },

  // Gallery tab
  galleryList: { paddingHorizontal: md3Space.md, paddingTop: md3Space.md, flexGrow: 1 },
  adsIntro: { marginBottom: md3Space.md, gap: 2 },
  gallerySep: { height: 24 },
  galleryItem: { gap: 10 },
  galleryMeta: { gap: 5, paddingHorizontal: 2 },
  galleryActions: { marginTop: 4, alignItems: 'center' },
  inlineAction: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: 6 },
  rejectBanner: { backgroundColor: '#FEE2E2', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6 },
  rejectBannerDark: { backgroundColor: '#3B1111' },
  confirmBar: { marginTop: 4, alignItems: 'center' },
  miniTextBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: md3Shape.full, backgroundColor: md3.surfaceContainer },
  miniDangerBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: md3Shape.full, backgroundColor: '#DC2626' },

  // Studio step bar
  stepStrip: {
    flexShrink: 0,
    backgroundColor: md3.surface,
    borderBottomWidth: 1,
    borderBottomColor: md3.outlineVariant,
    paddingVertical: 11,
    paddingHorizontal: md3Space.md,
  },
  stepStripInner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  stepNode: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  stepCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: md3.surfaceContainerHigh,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepCircleOn: { backgroundColor: md3.primary },
  stepCircleDone: { backgroundColor: '#10B981' },
  stepConnector: { flex: 1, height: 2, backgroundColor: md3.outlineVariant, marginHorizontal: 8 },
  stepConnectorDone: { backgroundColor: '#10B981' },

  studioScroll: { paddingHorizontal: md3Space.md, paddingTop: md3Space.md, gap: 18, flexGrow: 1 },
  phonePreviewWrap: {
    backgroundColor: md3.surface,
    borderRadius: 24,
    padding: 12,
    gap: 10,
    borderWidth: 1,
    borderColor: md3.outlineVariant,
  },
  phonePreviewTop: { alignItems: 'center', paddingHorizontal: 4 },
  phoneDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: hh24Brand.aqua },
  carouselDots: { justifyContent: 'center', alignItems: 'center' },
  cDotMuted: { width: 6, height: 6, borderRadius: 3, backgroundColor: md3.outlineVariant },
  cDotActive: { width: 18, height: 6, borderRadius: 3 },

  ideaRow: { gap: 8 },
  ideaChip: {
    minHeight: 36,
    paddingHorizontal: 14,
    borderRadius: md3Shape.full,
    backgroundColor: md3.surface,
    borderWidth: 1,
    borderColor: md3.outlineVariant,
    alignItems: 'center',
    justifyContent: 'center',
  },

  studioBlock: { gap: 12 },
  swatchRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  swatchRing: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 2,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatchFill: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },

  modeToggle: {
    flexDirection: 'row',
    backgroundColor: md3.surfaceContainer,
    borderRadius: md3Shape.full,
    padding: 3,
  },
  modeToggleBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: md3Shape.full },
  modeToggleBtnOn: { backgroundColor: md3.surfaceContainerLowest },

  artRow: { gap: 8 },
  artPick: {
    width: 66,
    paddingVertical: 8,
    borderRadius: 14,
    backgroundColor: md3.surface,
    alignItems: 'center',
    gap: 3,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  artPickOn: { borderColor: md3.primary, backgroundColor: md3.primaryContainer },
  artThumb: { width: 42, height: 42 },

  uploadPill: {
    minHeight: 44,
    borderRadius: md3Shape.full,
    backgroundColor: md3.primaryContainer,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  clearPhotoBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: md3.surfaceContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaChip: {
    minHeight: 40,
    borderRadius: md3Shape.full,
    backgroundColor: md3.surface,
    borderWidth: 1,
    borderColor: md3.outlineVariant,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaChipOn: { backgroundColor: md3.primary, borderColor: md3.primary },
  weekChip: {
    minHeight: 38,
    paddingHorizontal: 14,
    borderRadius: md3Shape.full,
    backgroundColor: md3.surface,
    borderWidth: 1,
    borderColor: md3.outlineVariant,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Placement visual wireframe grid
  grid2: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  spotTile: {
    width: '48.2%',
    backgroundColor: md3.surface,
    borderRadius: 18,
    padding: 12,
    gap: 8,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  spotTileOn: { borderColor: md3.primary, backgroundColor: md3.primaryContainer },
  spotPriceRow: { alignItems: 'center' },
  phoneMini: {
    height: 92,
    borderRadius: 12,
    backgroundColor: md3.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: md3.outlineVariant,
    padding: 8,
    gap: 6,
    justifyContent: 'flex-start',
  },
  phoneMiniOn: { borderColor: md3.primary },
  phoneMiniBar: { width: 26, height: 3, borderRadius: 2, backgroundColor: md3.outlineVariant, alignSelf: 'center' },
  phoneSlotBig: { height: 28, borderRadius: 6 },
  phoneSlotMed: { height: 22, borderRadius: 6 },
  phoneSlotStrip: { height: 14, borderRadius: 5 },
  phoneSearchPill: { height: 10, borderRadius: 5 },
  phoneLine: { height: 7, borderRadius: 4, width: '100%' },
  phoneLineShort: { height: 7, borderRadius: 4, width: '55%' },
  phoneMiniRow: { flexDirection: 'row', gap: 6 },
  phoneBoxSm: { flex: 1, height: 22, borderRadius: 5 },

  visCard: {
    padding: 14,
    borderRadius: 16,
    backgroundColor: md3.surface,
    borderWidth: 1.5,
    borderColor: 'transparent',
    gap: 2,
  },
  visCardOn: { borderColor: md3.primary, backgroundColor: md3.primaryContainer },

  receipt: {
    backgroundColor: md3.surface,
    borderRadius: 20,
    padding: 16,
    gap: 12,
  },
  receiptRow: { justifyContent: 'space-between', alignItems: 'center' },
  receiptLine: { height: 1, backgroundColor: md3.outlineVariant },
  quietPolicy: { alignItems: 'flex-start', paddingHorizontal: 4 },

  stepFooter: {
    flexShrink: 0,
    backgroundColor: md3.surfaceContainerLowest,
    borderTopWidth: 1,
    borderTopColor: md3.outlineVariant,
    paddingTop: 10,
    paddingHorizontal: md3Space.md,
  },
  footerRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  priceHint: { minWidth: 74 },
  ghostBtn: {
    minHeight: 48,
    paddingHorizontal: 16,
    borderRadius: md3Shape.full,
    backgroundColor: md3.surfaceContainer,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  primaryPill: {
    minHeight: 48,
    paddingHorizontal: 18,
    borderRadius: md3Shape.full,
    backgroundColor: md3.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },

  waitList: { gap: 10, marginTop: 6 },
  waitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: md3.outlineVariant,
  },

  emptyWrap: { alignItems: 'center', paddingVertical: 56, paddingHorizontal: 24, gap: 10 },
  emptyArt: { width: 84, height: 84, marginBottom: 4 },
}));
