import React from 'react';
import { Image, Linking, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft, ChevronRight, User, X } from '@shared/icons';
import { colors, space, themed } from '@shared/theme';
import type { PhotoName, ServiceImageName } from '@shared/images';
import { PageBar } from '@shared/components/PageBar';
import { Button, Header, IconButton, Page, Photo, Row, ServiceImage, T, Tag } from '@shared/components/ui';
import { Card, Face, Rail, Slot } from '@shared/components/blocks';
import { notify } from '@shared/components/Toast';
import { useTx } from '@shared/i18n';
import { useNav } from '../navigation/routes';
import type { Booking } from '../store/demo';
import { usePeople } from '../store/demo';
import { dayLabel, isoDay, shortDate, weekday } from '../utils/format';

/** A page with the standard header and a back arrow. */
export function Screen({
  title,
  subtitle,
  right,
  top,
  footer,
  children,
  background,
  contentStyle,
  onBack,
}: {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  /** Fixed strip under the header, such as filters. */
  top?: React.ReactNode;
  footer?: React.ReactNode;
  children: React.ReactNode;
  background?: string;
  contentStyle?: StyleProp<ViewStyle>;
  onBack?: () => void;
}) {
  const nav = useNav();
  const tx = useTx();
  const insets = useSafeAreaInsets();
  return (
    <Page
      background={background}
      contentStyle={contentStyle}
      footer={footer}
      header={
        <>
          <Header title={title} subtitle={subtitle} right={right} backLabel={tx('Back')} onBack={onBack ?? nav.goBack} />
          {top}
        </>
      }>
      <PageBar />
      {children}
      {footer ? null : <View style={{ height: insets.bottom }} />}
    </Page>
  );
}

/** A page that starts with a full-width map and a round back button on it. */
export function MapScreen({ map, footer, children }: { map: React.ReactNode; footer?: React.ReactNode; children: React.ReactNode }) {
  const nav = useNav();
  const tx = useTx();
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.page}>
      <PageBar />
      <Page footer={footer}>
        {map}
        {children}
        {footer ? null : <View style={{ height: insets.bottom }} />}
      </Page>
      {/* Keeps the clock readable when the page scrolls up under it. */}
      <View style={[styles.clock, { height: insets.top }]} pointerEvents="none" />
      {/* Outside the scrolling part, so it is always in reach. */}
      <View style={[styles.back, { top: insets.top + 8 }]}>
        <IconButton round icon={ArrowLeft} label={tx('Back')} onPress={nav.goBack} background={colors.surface} />
      </View>
    </View>
  );
}

/** Header of a tab: a large title, no back arrow. */
export function TabHeader({ title, children }: { title: string; children?: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.tabHeader, { paddingTop: insets.top }]}>
      <Row style={styles.tabRow} gap={0}>
        <T size={18} weight={800} style={styles.fill} accessibilityRole="header">
          {title}
        </T>
        {children}
      </Row>
    </View>
  );
}

/** Real emergency numbers. Opens the dialler; the person still has to press call. */
export const callEmergency = (number: '108' | '112') =>
  Linking.openURL(`tel:${number}`).catch(() => notify(`Call ${number} from your phone app`));

/** Sample people have no real phone number, so nothing is dialled. */
export const demoOnly = (what: string) => notify(`Demo build: ${what} comes in a later build`);

/** The account holder's photo, or a plain figure. */
export function MyFace({ box, uri }: { box: number; uri?: string }) {
  const shape = { width: box, height: box, borderRadius: box / 2 };
  return uri ? (
    <Image source={{ uri }} style={shape} />
  ) : (
    <View style={[styles.me, shape]}>
      <User size={Math.round(box * 0.5)} color={colors.link} />
    </View>
  );
}

/** Cards to choose who the booking is for. */
export function PatientPicker({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const people = usePeople();
  const nav = useNav();
  const tx = useTx();
  return (
    <Rail gap={8}>
      {people.map(p => (
        <Card key={p.id} on={p.id === value} onPress={() => onChange(p.id)} style={[styles.person, p.id === value && styles.personOn]}>
          {p.id === 'Myself' ? <MyFace box={38} uri={p.uri} /> : <Face photo={p.photo} name={p.name} box={38} round />}
          <T size={12} weight={600} numberOfLines={1}>
            {tx(p.id)}
          </T>
          <T size={11} color={colors.sub} numberOfLines={1}>
            {p.relation ? tx(p.relation) : tx('You')}
          </T>
        </Card>
      ))}
      <Card onPress={() => nav.navigate('AddMember')} style={styles.person}>
        <Face name="+" box={38} round />
        <T size={12} weight={600}>
          {tx('Add')}
        </T>
        <T size={11} color={colors.sub}>
          {tx('New')}
        </T>
      </Card>
    </Rail>
  );
}

/** The next days as buttons. `value` is YYYY-MM-DD. */
export function DayPicker({
  value,
  onChange,
  from = 0,
  count = 6,
}: {
  value: string;
  onChange: (day: string) => void;
  from?: number;
  count?: number;
}) {
  return (
    <Rail gap={8}>
      {Array.from({ length: count }, (_, i) => isoDay(i + from)).map(d => (
        <Slot
          key={d}
          title={d === isoDay(0) ? dayLabel(d) : weekday(d)}
          text={shortDate(d)}
          on={d === value}
          onPress={() => onChange(d)}
          style={styles.day}
        />
      ))}
    </Rail>
  );
}

/** Tablets use a photo. Syrups, creams and dressings use our own image of that kind of item. */
export const medicinePicture = (m: { photo: PhotoName; image?: ServiceImageName }, box: number) =>
  m.image ? <ServiceImage name={m.image} box={box} /> : <Photo name={m.photo} width={box} height={box} />;

export const bookingPicture = (b: Booking, box = 46) =>
  b.image ? <ServiceImage name={b.image} box={box} /> : <Face photo={b.photo as PhotoName | undefined} name={b.title} box={box} />;

export function StatusTag({ booking: b }: { booking: Booking }) {
  const tx = useTx();
  if (b.status === 'cancelled') {
    return <Tag tone="bad" text={tx('Cancelled')} />;
  }
  if (b.status === 'completed') {
    return <Tag tone="plain" text={tx('Completed')} />;
  }
  const moving = (b.kind === 'medicine' && b.step === 3) || (b.kind === 'ambulance' && b.step >= 2) || (b.kind === 'lab' && b.step === 2);
  return <Tag tone={moving ? 'info' : 'ok'} text={moving ? tx('On the way') : tx('Confirmed')} />;
}

/** Moves the sample story forward, since no real driver or doctor is there to do it. */
export function DemoNext({ title, onPress }: { title: string; onPress: () => void }) {
  const tx = useTx();
  return (
    <View style={styles.demo}>
      <T size={12} weight={600} color={colors.amber} style={styles.fill}>
        {tx('Demo: nothing is really on the way')}
      </T>
      <Button small kind="outline" icon={ChevronRight} title={title} onPress={onPress} />
    </View>
  );
}

/** Shown when a saved link points to something that no longer exists. */
export function Missing() {
  const nav = useNav();
  const tx = useTx();
  return (
    <Screen title={tx('Not found')} background={colors.surface}>
      <View style={styles.missing}>
        <X size={34} color={colors.sub} />
        <T color={colors.sub}>{tx('This booking is no longer here.')}</T>
        <Button small kind="outline" title={tx('Go home')} onPress={() => nav.popTo('Main')} />
      </View>
    </Screen>
  );
}

const styles = themed(() => ({
  fill: { flex: 1, minWidth: 0 },
  page: { flex: 1, backgroundColor: colors.bg },
  clock: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: colors.surface, opacity: 0.92 },
  back: { position: 'absolute', left: 12, borderRadius: 22, elevation: 4 },
  tabHeader: { backgroundColor: colors.bg, borderBottomWidth: 1, borderBottomColor: colors.line },
  tabRow: { minHeight: 60, paddingLeft: space.gutter, paddingRight: 8, paddingVertical: 6 },
  me: { backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center' },
  person: { width: 80, alignItems: 'center', gap: 3, paddingHorizontal: 4, paddingVertical: 8 },
  personOn: { backgroundColor: colors.tint },
  day: { width: 70, minHeight: 56 },
  demo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginHorizontal: space.gutter,
    marginBottom: 12,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.amber,
    backgroundColor: colors.amberTint,
  },
  missing: { alignItems: 'center', gap: 12, paddingTop: 80 },
}));
