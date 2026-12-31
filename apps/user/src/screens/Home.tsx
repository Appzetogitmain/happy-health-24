import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Image, type LayoutChangeEvent, Pressable, ScrollView, type ScrollViewInstance, StatusBar, useWindowDimensions, View } from 'react-native';
import Svg, { ClipPath, Defs, G, Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useIsFocused } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { Bell, ChevronDown, MapPin, Mic, Phone, Search, Video } from '@shared/icons';
import { colors, isDark, radius, space, themed } from '@shared/theme';
import { photos } from '@shared/images';
import { useTx } from '@shared/i18n';
import { Button, Photo, Rating, Row, Section, SectionTitle, ServiceImage, T } from '@shared/components/ui';
import { callEmergency } from '../components/Screen';
import { fetchOfferings, isUserApiConfigured } from '../lib/api';
import { useDemo } from '../store/demo';
import { useSos } from '../components/useSos';
import { availableDoctors, concerns, refill, services } from '../data/home';
import { useNav } from '../navigation/routes';
import { dayLabel } from '../utils/format';
import { openVisit } from './BookingArea';
import { useAlerts } from './AccountArea';
import { AddressPickerSheet } from './HomeArea';

export function HomeScreen() {
  const focused = useIsFocused();
  return (
    <>
      {focused ? <StatusBar barStyle={isDark() ? 'light-content' : 'dark-content'} /> : null}
      <FullHome />
    </>
  );
}

function FullHome() {
  const { t } = useTranslation();
  const tx = useTx();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [headerBox, setHeaderBox] = useState({ w: 0, h1: 62, h2: 58 });
  const [pickingAddress, setPickingAddress] = useState(false);
  const [liveDoctors, setLiveDoctors] = useState<Array<{ id: string; title: string; priceMinor: number }>>([]);
  const isServer = isUserApiConfigured();
  const nav = useNav();

  useEffect(() => {
    if (!isServer) return;
    fetchOfferings('doctor')
      .then(res => setLiveDoctors(res.items.map(i => ({ id: i.id, title: i.title, priceMinor: i.priceMinor }))))
      .catch(() => setLiveDoctors([]));
  }, [isServer]);
  const { demo } = useDemo();
  const sos = useSos();
  const alerts = useAlerts();
  const unread = alerts.filter(a => !demo.readAlerts.includes(a.id)).length;
  const headerW = headerBox.w || width;
  const onBandLayout = (band: 'h1' | 'h2') => (e: LayoutChangeEvent) => {
    const { width: lw, height: lh } = e.nativeEvent.layout;
    setHeaderBox(prev =>
      Math.abs(lw - prev.w) > 0.5 || Math.abs(lh - prev[band]) > 0.5 ? { ...prev, w: lw, [band]: lh } : prev,
    );
  };
  // Four equal columns on phones, more on tablets.
  const columns = width >= 600 ? 8 : 4;
  const cell = { width: Math.floor((width - space.gutter * 2 - 12 * (columns - 1)) / columns) };
  const bannerWidth = Math.min(width * 0.8, 360);
  const banner = useSlides(2, bannerWidth + 10);
  const address = demo.addresses.find(a => a.id === demo.addressId) ?? demo.addresses[0];
  const next = demo.bookings.filter(b => b.kind === 'doctor' && b.status === 'confirmed').sort((a, b) => a.day.localeCompare(b.day))[0];

  const openService: Record<(typeof services)[number]['key'], () => void> = {
    doctors: () => nav.navigate('Specialties'),
    medicines: () => nav.navigate('Medicines'),
    lab: () => nav.navigate('LabHome'),
    ambulance: () => nav.navigate('AmbulanceBook'),
    video: () => nav.navigate('DoctorList', { mode: 'video' }),
    homevisit: () => nav.navigate('DoctorList', { mode: 'home' }),
    drop: () => nav.navigate('BloodHome'),
    helpdesk: () => nav.navigate('HelpMeBook'),
  };

  return (
    <View style={styles.page}>
      <View style={[styles.statusBand, { height: insets.top }]} />
      <ScrollView style={styles.fill} stickyHeaderIndices={[1]} showsVerticalScrollIndicator={false}>
      <View style={styles.top} onLayout={onBandLayout('h1')}>
        <HeaderPattern width={headerW} height={headerBox.h1} totalHeight={headerBox.h1 + headerBox.h2} offsetY={0} />
        <Row gap={8}>
          <MapPin size={20} color={colors.ink} />
          <Pressable style={styles.fill} onPress={() => setPickingAddress(true)} accessibilityRole="button">
            <Row gap={3}>
              <T size={14} weight={700} color={colors.ink}>
                {tx(address?.label ?? 'Add address')}
              </T>
              <ChevronDown size={15} color={colors.ink} />
            </Row>
            <T size={11} color={colors.sub} numberOfLines={1}>
              {address?.line ?? ''}
            </T>
          </Pressable>
          <Pressable onPress={sos} accessibilityRole="button" accessibilityLabel={t('home.sosLabel')} hitSlop={6} style={styles.sos}>
            <T weight={800} color={colors.white}>
              {t('home.sos')}
            </T>
          </Pressable>
          <Pressable
            onPress={() => nav.navigate('Main', { screen: 'alerts' })}
            accessibilityRole="button"
            accessibilityLabel={unread ? tx('Notifications, {{n}} new', { n: unread }) : tx('Notifications')}
            hitSlop={6}
            style={styles.bell}>
            <Bell size={21} color={colors.ink} />
            {unread ? <View style={styles.bellDot} /> : null}
          </Pressable>
        </Row>
      </View>
      <View onLayout={onBandLayout('h2')}>
        <HeaderPattern
          width={headerW}
          height={headerBox.h2}
          totalHeight={headerBox.h1 + headerBox.h2}
          offsetY={headerBox.h1}
          bottomRadius={26}
        />
        <Pressable style={styles.search} onPress={() => nav.navigate('Search')} accessibilityRole="search">
          <Search size={18} color={colors.sub} />
          <T size={13.5} color={colors.sub} style={styles.fill} numberOfLines={1}>
            {t('home.search')}
          </T>
          <Mic size={18} color={colors.link} />
        </Pressable>
      </View>

      <View style={styles.content}>
        <Section>
          <View style={styles.grid}>
            {services.map(s => {
              const label = t(`home.services.${s.key}`);
              return (
                <Pressable key={s.key} style={cell} onPress={openService[s.key]} accessibilityRole="button" accessibilityLabel={label}>
                  <ServiceImage name={s.key} box={72} wide />
                  <T tight size={12} weight={600} style={styles.cellText} numberOfLines={2}>
                    {label}
                  </T>
                </Pressable>
              );
            })}
          </View>
          <Button small kind="soft" title={tx('See all services')} onPress={() => nav.navigate('AllServices')} />
        </Section>

        {next ? (
          <Section>
            <Row>
              <Pressable
                style={styles.fill}
                onPress={() => nav.navigate('BookingDetail', { id: next.id })}
                accessibilityRole="button"
                accessibilityLabel={next.title}>
                <Row>
                  {next.photo ? (
                    <Photo name={next.photo} width={44} height={44} label={next.title} />
                  ) : (
                    <ServiceImage name="doctors" box={44} />
                  )}
                  <View style={styles.fill}>
                    <T weight={700}>{next.title}</T>
                    <T size={12} color={colors.sub}>
                      {`${tx(next.text)}, ${tx(dayLabel(next.day))} ${next.time}`}
                    </T>
                  </View>
                </Row>
              </Pressable>
              <Button
                small
                icon={next.mode === 'video' ? Video : undefined}
                title={next.mode === 'clinic' || next.mode === 'home' ? tx('View') : t('home.join')}
                onPress={() => openVisit(nav, next)}
              />
            </Row>
          </Section>
        ) : null}

        {!isServer ? (
          <Section>
            <ScrollView
              ref={banner.ref}
              onScrollBeginDrag={banner.stop}
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.bleed}
              contentContainerStyle={styles.rail}
              snapToInterval={bannerWidth + 10}
              decelerationRate="fast">
              <View style={[styles.banner, { width: bannerWidth, backgroundColor: colors.primary }]}>
                <View style={styles.bannerText}>
                  <T size={16} weight={700} color={colors.white}>
                    {t('home.checkup')}
                  </T>
                  <T size={12} color={colors.onDeep}>
                    {t('home.checkupText')}
                  </T>
                  <Row gap={6}>
                    <T size={17} weight={800} color={colors.white}>
                      ₹1,499
                    </T>
                    <T size={12} color={colors.onDeep} style={styles.strike}>
                      ₹2,999
                    </T>
                  </Row>
                  <Button
                    small
                    kind="accent"
                    title={t('home.bookNow')}
                    style={styles.bannerButton}
                    onPress={() => nav.navigate('TestDetail', { id: 'fullbody' })}
                  />
                </View>
                <Image source={photos.lab} style={styles.bannerImage} resizeMode="cover" />
              </View>
              <View style={[styles.banner, styles.campBanner, { width: bannerWidth }]}>
                <View style={styles.bannerText}>
                  <T size={16} weight={700} color={colors.onAccent}>
                    {t('home.camp')}
                  </T>
                  <T size={12} color={colors.onAccent}>
                    {tx('This Sunday, 9 am, Karelibaug')}
                  </T>
                  <Button small title={t('home.joinCamp')} style={styles.bannerButton} onPress={() => nav.navigate('CampDetail')} />
                </View>
                <Image source={photos.couple} style={styles.bannerImage} resizeMode="cover" />
              </View>
            </ScrollView>
          </Section>
        ) : null}

        <Section>
          <SectionTitle title={t('home.findDoctor')} action={t('home.allServices')} onAction={() => nav.navigate('AllServices')} />
          <View style={styles.grid}>
            {concerns.map(c => (
              <Pressable
                key={c.key}
                style={cell}
                onPress={() => nav.navigate('DoctorList', { speciality: c.key })}
                accessibilityRole="button"
                accessibilityLabel={t(`home.${c.key}`)}>
                <ServiceImage name={c.image} box={66} wide />
                <T tight size={11.5} weight={500} style={styles.cellText} numberOfLines={2}>
                  {t(`home.${c.key}`)}
                </T>
              </Pressable>
            ))}
          </View>
        </Section>

        <Section>
          <SectionTitle title={t('home.available')} action={t('common.seeAll')} onAction={() => nav.navigate('DoctorList')} />
          {isServer ? (
            liveDoctors.length === 0 ? (
              <T size={12.5} color={colors.sub}>
                {tx('No doctors available yet. Once providers are approved, they will appear here.')}
              </T>
            ) : (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.rail}>
                {liveDoctors.map(d => (
                  <View key={d.id} style={styles.doctor}>
                    <ServiceImage name="doctors" box={72} />
                    <T size={12.5} weight={700} numberOfLines={2} style={styles.doctorName}>
                      {d.title}
                    </T>
                    <T weight={700}>₹{Math.round(d.priceMinor / 100)}</T>
                  </View>
                ))}
              </ScrollView>
            )
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.rail}>
              {availableDoctors.map(d => (
                <Pressable
                  key={d.name}
                  style={styles.doctor}
                  onPress={() => nav.navigate('DoctorProfile', { id: d.id })}
                  accessibilityRole="button"
                  accessibilityLabel={d.name}>
                  <Photo name={d.photo} width={118} height={96} label={d.name} />
                  <T size={12.5} weight={700} numberOfLines={1} style={styles.doctorName}>
                    {d.name}
                  </T>
                  <T size={11.5} color={colors.sub} numberOfLines={1}>
                    {t(`home.${d.speciality}`)}
                  </T>
                  <Row gap={5}>
                    <Rating value={d.rating} />
                    <T size={11} weight={600} color={colors.good}>
                      {d.next}
                    </T>
                  </Row>
                  <T weight={700}>₹{d.fee}</T>
                </Pressable>
              ))}
            </ScrollView>
          )}
        </Section>

        {!isServer ? (
          <Section>
            <Row>
              <ServiceImage name="medicines" box={48} />
              <View style={styles.fill}>
                <T weight={700}>{t('home.refill', { medicine: refill.medicine, days: refill.days })}</T>
                <T size={12} color={colors.sub}>
                  {t('home.refillText')}
                </T>
              </View>
              <Button small kind="outline" title={t('home.reorder')} onPress={() => nav.navigate('Refills')} />
            </Row>
          </Section>
        ) : null}

        <View style={styles.emergency}>
          <Row gap={6}>
            <Phone size={16} color={colors.bad} />
            <T size={12.5} weight={600} style={styles.fill}>
              {t('home.emergency')}
            </T>
          </Row>
          <Row gap={8}>
            {(['108', '112'] as const).map(n => (
              <Pressable key={n} onPress={() => callEmergency(n)} accessibilityRole="button" style={styles.emergencyButton}>
                <T weight={700} color={colors.bad}>
                  {n === '108' ? t('home.ambulance108') : t('home.police112')}
                </T>
              </Pressable>
            ))}
          </Row>
        </View>
        {!isServer ? (
          <T size={11.5} color={colors.sub} style={styles.sample}>
            {t('home.sample')}
          </T>
        ) : null}
      </View>
      </ScrollView>
      <AddressPickerSheet visible={pickingAddress} onClose={() => setPickingAddress(false)} />
    </View>
  );
}

/** Moves the banners every 5 seconds, until touched or when the phone asks for less motion. */
function useSlides(count: number, step: number) {
  const ref = useRef<ScrollViewInstance>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled()
      .then(less => setOn(!less))
      .catch(() => {});
  }, []);
  useEffect(() => {
    if (!on) {
      return;
    }
    let i = 0;
    const timer = setInterval(() => {
      i = (i + 1) % count;
      ref.current?.scrollTo({ x: i * step, animated: true });
    }, 5000);
    return () => clearInterval(timer);
  }, [on, count, step]);
  return { ref, stop: () => setOn(false) };
}

/** Scales the 400x104 header ribbon into exact view coords; Android SVG ignores preserveAspectRatio="none" and View bottom-radius clipping. */
export function headerBandPaths(width: number, height: number, totalHeight: number, offsetY: number, bottomRadius = 0) {
  const sx = width / 400;
  const sy = totalHeight / 104;
  const pt = (x: number, y: number) => `${+(x * sx).toFixed(2)},${+(y * sy - offsetY).toFixed(2)}`;
  const aqua = `M${pt(238, 104)} C${pt(288, 88)} ${pt(318, 36)} ${pt(392, 0)} L${pt(400, 0)} L${pt(400, 104)} Z`;
  const primary = `M${pt(306, 104)} C${pt(344, 88)} ${pt(370, 52)} ${pt(400, 22)} L${pt(400, 104)} Z`;
  const r = Math.min(bottomRadius, height / 2, width / 2);
  const clip =
    r > 0
      ? `M0,0 H${width} V${height - r} A${r},${r} 0 0 1 ${width - r},${height} H${r} A${r},${r} 0 0 1 0,${height - r} Z`
      : '';
  const br = Math.max(r - 0.5, 0);
  const border =
    r > 0
      ? `M0.5,${height - r} A${br},${br} 0 0 0 ${r},${height - 0.5} H${width - r} A${br},${br} 0 0 0 ${width - 0.5},${height - r}`
      : '';
  return { aqua, primary, clip, border };
}

function HeaderPattern({
  width,
  height,
  totalHeight,
  offsetY,
  bottomRadius = 0,
}: {
  width: number;
  height: number;
  totalHeight: number;
  offsetY: number;
  bottomRadius?: number;
}) {
  if (width <= 0 || height <= 0 || totalHeight <= 0) {
    return null;
  }
  const { aqua, primary, clip, border } = headerBandPaths(width, height, totalHeight, offsetY, bottomRadius);
  const ribbons = (
    <>
      <Path d={aqua} fill={colors.aqua} fillOpacity={0.62} />
      <Path d={primary} fill={colors.primary} fillOpacity={0.92} />
    </>
  );
  return (
    <View style={styles.pattern} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
        {clip ? (
          <>
            <Defs>
              <ClipPath id="home-search-clip">
                <Path d={clip} />
              </ClipPath>
            </Defs>
            <G clipPath="url(#home-search-clip)">
              <Path d={`M0,0 H${width} V${height} H0 Z`} fill={colors.tint} />
              {ribbons}
            </G>
            <Path d={border} fill="none" stroke={colors.line} strokeWidth={1} />
          </>
        ) : (
          ribbons
        )}
      </Svg>
    </View>
  );
}

const styles = themed(() => ({
  page: { flex: 1, backgroundColor: colors.bg },
  fill: { flex: 1, minWidth: 0 },
  statusBand: { backgroundColor: colors.tint },
  top: {
    backgroundColor: colors.tint,
    paddingHorizontal: space.gutter,
    paddingTop: 10,
    paddingBottom: 10,
    overflow: 'hidden',
  },
  pattern: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  sos: {
    backgroundColor: colors.red,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: '#E98A8A',
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  bell: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  bellDot: {
    position: 'absolute',
    top: 5,
    right: 6,
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: colors.surface,
    backgroundColor: colors.accent,
  },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 44,
    marginHorizontal: space.gutter,
    marginBottom: 14,
    borderRadius: radius.md,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 12,
  },
  content: { gap: space.section, paddingTop: space.section, paddingBottom: 16 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 14 },
  cellText: { textAlign: 'center', marginTop: 6 },
  bleed: { marginHorizontal: -space.gutter },
  rail: { paddingHorizontal: space.gutter, gap: 10 },
  banner: { minHeight: 124, borderRadius: radius.xl, flexDirection: 'row', overflow: 'hidden' },
  campBanner: { backgroundColor: colors.highlight },
  bannerText: { flex: 1, paddingVertical: 12, paddingLeft: 14, paddingRight: 8, gap: 3 },
  bannerImage: { width: 108, height: '100%' },
  bannerButton: { alignSelf: 'flex-start', marginTop: 'auto' },
  strike: { textDecorationLine: 'line-through' },
  doctor: {
    width: 136,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.lg,
    padding: 8,
    gap: 3,
  },
  doctorName: { marginTop: 5 },
  emergency: {
    marginHorizontal: space.gutter,
    marginTop: 4,
    padding: 12,
    gap: 10,
    borderRadius: radius.md,
    backgroundColor: colors.redTint,
  },
  emergencyButton: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
  },
  sample: { textAlign: 'center', paddingHorizontal: space.gutter },
}));
