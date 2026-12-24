import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Image, Pressable, ScrollView, type ScrollViewInstance, StatusBar, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useIsFocused } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { ALargeSmall, Bell, ChevronDown, Languages, MapPin, Mic, Phone, Search, Users, Video, type LucideIcon } from '@shared/icons';
import { colors, radius, space, themed } from '@shared/theme';
import { photos } from '@shared/images';
import { languages, useTx } from '@shared/i18n';
import { Button, Photo, Rating, Row, Section, SectionTitle, ServiceImage, T } from '@shared/components/ui';
import { callEmergency } from '../components/Screen';
import { useSession } from '../store/session';
import { seniorMode, useDemo, usePeople } from '../store/demo';
import { useSos } from '../components/useSos';
import { availableDoctors, concerns, refill, services } from '../data/home';
import { useNav } from '../navigation/routes';
import { dayLabel } from '../utils/format';
import { openVisit } from './BookingArea';
import { useAlerts } from './AccountArea';

export function HomeScreen() {
  const focused = useIsFocused();
  return (
    <>
      {focused ? <StatusBar barStyle="light-content" /> : null}
      <FullHome />
    </>
  );
}

function FullHome() {
  const { t } = useTranslation();
  const tx = useTx();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const nav = useNav();
  const { session } = useSession();
  const { demo, set } = useDemo();
  const sos = useSos();
  const people = usePeople();
  const alerts = useAlerts();
  const unread = alerts.filter(a => !demo.readAlerts.includes(a.id)).length;
  const [choosing, setChoosing] = useState(false);
  const person = people.some(p => p.id === demo.activePerson) ? demo.activePerson : 'Myself';
  const language = languages.find(l => l.code === (session.language ?? 'en'));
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
      <View style={[styles.top, { paddingTop: insets.top + 10 }]}>
        <Row gap={8}>
          <MapPin size={20} color={colors.white} />
          <Pressable style={styles.fill} onPress={() => nav.navigate('AddressPicker')} accessibilityRole="button">
            <Row gap={3}>
              <T size={14} weight={700} color={colors.white}>
                {tx(address?.label ?? 'Add address')}
              </T>
              <ChevronDown size={15} color={colors.white} />
            </Row>
            <T size={11} color={colors.onDeep} numberOfLines={1}>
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
            <Bell size={21} color={colors.white} />
            {unread ? <View style={styles.bellDot} /> : null}
          </Pressable>
        </Row>
        <Pressable style={styles.search} onPress={() => nav.navigate('Search')} accessibilityRole="search">
          <Search size={18} color={colors.sub} />
          <T size={13.5} color={colors.sub} style={styles.fill} numberOfLines={1}>
            {t('home.search')}
          </T>
          <Mic size={18} color={colors.link} />
        </Pressable>
        <Row gap={8}>
          <Pill
            icon={Users}
            title={tx('For {{name}}', { name: tx(person) })}
            label={tx('Choose family member')}
            open={choosing}
            onPress={() => setChoosing(!choosing)}
          />
          <Pill
            icon={Languages}
            title={language?.name ?? 'English'}
            label={tx('Change language')}
            onPress={() => nav.navigate('Language', { change: true })}
          />
          <Pill
            icon={ALargeSmall}
            title={demo.contrast ? tx('Large on') : tx('Large text')}
            label={tx('Large text and high contrast')}
            onPress={() => set(seniorMode)}
          />
        </Row>
        {choosing ? (
          <Row gap={8} style={styles.wrap}>
            {people.map(p => (
              <Pill
                key={p.id}
                on={p.id === person}
                title={tx(p.id)}
                label={p.name}
                onPress={() => {
                  set(d => ({ ...d, activePerson: p.id }));
                  setChoosing(false);
                }}
              />
            ))}
            <Pill title={tx('My family')} label={tx('My family')} onPress={() => nav.navigate('FamilyCluster')} />
          </Row>
        ) : null}
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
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
        </Section>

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
        <T size={11.5} color={colors.sub} style={styles.sample}>
          {t('home.sample')}
        </T>
      </ScrollView>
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

function Pill({
  icon: Icon,
  title,
  label,
  on,
  open,
  onPress,
}: {
  icon?: LucideIcon;
  title: string;
  label: string;
  on?: boolean;
  open?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${title}`}
      accessibilityState={{ selected: on, expanded: open }}
      hitSlop={6}
      style={[styles.pill, on && styles.pillOn]}>
      {Icon ? <Icon size={14} color={colors.white} /> : null}
      <T tight size={12} weight={600} color={colors.white} numberOfLines={1}>
        {title}
      </T>
    </Pressable>
  );
}

const styles = themed(() => ({
  page: { flex: 1, backgroundColor: colors.bg },
  fill: { flex: 1, minWidth: 0 },
  top: { backgroundColor: colors.deep, paddingHorizontal: space.gutter, paddingBottom: 14, gap: 10 },
  sos: {
    backgroundColor: colors.red,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: '#E98A8A',
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  bell: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  bellDot: {
    position: 'absolute',
    top: 5,
    right: 6,
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: colors.deep,
    backgroundColor: colors.accent,
  },
  wrap: { flexWrap: 'wrap' },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 32,
    flexShrink: 1,
    paddingHorizontal: 10,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
  },
  pillOn: { backgroundColor: 'rgba(255,255,255,0.22)', borderColor: colors.white },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 44,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    paddingHorizontal: 12,
  },
  content: { gap: space.section, paddingBottom: 16 },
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
