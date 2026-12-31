import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { PageBar } from '@shared/components/PageBar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowLeft,
  Camera,
  MapPin,
  Mic,
  Navigation,
  Phone,
  Plus,
  Search as SearchIcon,
  Share as ShareIcon,
  X,
  House,
  CalendarDays,
} from '@shared/icons';
import { colors, radius, space, themed } from '@shared/theme';
import { photos, type ServiceImageName } from '@shared/images';
import {
  BottomBar,
  Button,
  Divider,
  IconButton,
  Note,
  Page,
  Photo,
  Rating,
  Row,
  Section,
  SectionTitle,
  ServiceImage,
  T,
  Tag,
} from '@shared/components/ui';
import { Card, Code, Face, Grid, IconBox, Item, KV, LinkText, SearchBox, Slot, Tile, Total } from '@shared/components/blocks';
import { SampleMap } from '@shared/components/SampleMap';
import { notify } from '@shared/components/Toast';
import { useTx } from '@shared/i18n';
import { demoOnly, medicinePicture, Missing, Screen } from '../components/Screen';
import { doctors, medicines, specialityOf, tests } from '../data/catalog';
import { useSos } from '../components/useSos';
import { serviceOf } from '../data/services';
import { cancelCampRegistration, fetchCatalog, isUserApiConfigured } from '../lib/api';
import { useNav, type ScreenProps } from '../navigation/routes';
import { billTotal, useDemo, type BillLine } from '../store/demo';
import { useSession } from '../store/session';
import { dayLabel, inr, isoDay } from '../utils/format';
import { pickPhoto } from '../utils/photo';
import { formatPhone } from '../utils/validate';

/** The next Sunday, so the sample camp is always ahead. */
const campDay = () => isoDay(7 - new Date().getDay());

// ---------------------------------------------------------------- all services

type Entry = [image: ServiceImageName, title: string, open: () => void];
/** Every service in the User SOW. Search uses the same list. */
export function useServiceGroups(): { title: string; items: Entry[] }[] {
  const nav = useNav();
  const sos = useSos();
  const more = (id: string): Entry => [serviceOf(id).image, serviceOf(id).title, () => nav.navigate('ServiceHome', { id })];
  return [
    {
      title: 'Doctors',
      items: [
        ['doctors', 'Book a doctor', () => nav.navigate('Specialties')],
        ['video', 'Video consult', () => nav.navigate('DoctorList', { mode: 'video' })],
        ['homevisit', 'Home visit', () => nav.navigate('DoctorList', { mode: 'home' })],
        ['helpdesk', 'Help me book', () => nav.navigate('HelpMeBook')],
      ],
    },
    {
      title: 'Medicines, tests and blood',
      items: [
        ['medicines', 'Medicines', () => nav.navigate('Medicines')],
        ['lab', 'Laboratory', () => nav.navigate('LabHome')],
        ['drop', 'Blood bank', () => nav.navigate('BloodHome')],
        more('oxygen'),
      ],
    },
    {
      title: 'Emergency and transport',
      items: [
        ['ambulance', 'Ambulance', () => nav.navigate('AmbulanceBook')],
        ['heart', 'Family SOS', sos],
        ['homevisit', 'Shavvahini', () => nav.navigate('AmbulanceBook', { hearse: true })],
        more('homeicu'),
      ],
    },
    { title: 'Care at home and recovery', items: [more('nursing'), more('rehab'), more('therapy'), more('gym')] },
    {
      title: 'Special care',
      items: [more('ivf'), more('dialysis'), more('sleep'), more('hearing'), more('optician'), more('orthotics'), more('equipment')],
    },
    {
      title: 'Hospitals and insurance',
      items: [
        ['monitor', 'Hospitals', () => nav.navigate('Hospitals')],
        ['shield', 'PM-JAY hospitals', () => nav.navigate('Pmjay')],
        ['clipboard', 'Health insurance', () => nav.navigate('Mediclaim')],
      ],
    },
    {
      title: 'My health',
      items: [
        ['locker', 'Health Locker', () => nav.navigate('Main', { screen: 'locker' })],
        ['syringe', 'Vaccination', () => nav.navigate('Vaccination')],
      ],
    },
  ];
}

export function AllServicesScreen() {
  const nav = useNav();
  const tx = useTx();
  const groups = useServiceGroups();
  return (
    <Screen title={tx('All services')} right={<IconButton icon={SearchIcon} label={tx('Search')} onPress={() => nav.navigate('Search')} />}>
      {groups.map(g => (
        <Section key={g.title}>
          <SectionTitle title={tx(g.title)} />
          <Grid n={4} gap={10} rowGap={14}>
            {g.items.map(([image, title, open]) => (
              <Tile key={title} image={image} title={tx(title)} onPress={open} />
            ))}
          </Grid>
        </Section>
      ))}
    </Screen>
  );
}

// ---------------------------------------------------------------- search

const complaints: Record<string, string[]> = {
  heart: ['chest', 'heart', 'bp', 'pressure'],
  general: ['fever', 'cold', 'cough', 'weak'],
  skin: ['skin', 'hair', 'rash', 'itch'],
  dental: ['tooth', 'teeth', 'dental'],
  bones: ['bone', 'knee', 'back', 'joint'],
  stomach: ['stomach', 'acidity', 'gas'],
  diabetes: ['sugar', 'diabetes'],
  eyes: ['eye', 'vision'],
  child: ['baby', 'child'],
  brain: ['headache', 'migraine', 'nerve'],
};
const URGENT = /chest pain|heart attack|stroke|not breathing|unconscious|bleeding|accident/;

/** Finds sample doctors, medicines and tests for a word or a complaint. */
export function findAll(text: string) {
  const q = text.trim().toLowerCase();
  if (q.length < 2) {
    return { doctors: [], medicines: [], tests: [], urgent: false };
  }
  const has = (...fields: string[]) => fields.some(f => f.toLowerCase().includes(q));
  const bySymptom = Object.entries(complaints)
    .filter(([, words]) => words.some(w => q.includes(w) || (q.length > 2 && w.startsWith(q))))
    .map(([id]) => id);
  return {
    doctors: doctors.filter(d => {
      const s = specialityOf(d.speciality);
      return has(d.name, s.title, s.doctor) || bySymptom.includes(d.speciality);
    }),
    medicines: medicines.filter(m => has(m.name, m.salt)),
    tests: tests.filter(
      t => has(t.name, t.about, ...t.includes) || (bySymptom.includes('heart') && ['lipid', 'hearthealth'].includes(t.id)),
    ),
    urgent: URGENT.test(q),
  };
}

export function SearchScreen() {
  const nav = useNav();
  const tx = useTx();
  const insets = useSafeAreaInsets();
  const isServer = isUserApiConfigured();
  const [text, setText] = useState('');
  const [liveCatalog, setLiveCatalog] = useState<Array<{ id: string; category: string; name: string; description: string }>>([]);
  useEffect(() => {
    if (!isServer) return;
    fetchCatalog()
      .then(r => setLiveCatalog(r.items))
      .catch(() => setLiveCatalog([]));
  }, [isServer]);

  if (isServer) {
    const q = text.trim().toLowerCase();
    const matches = q
      ? liveCatalog.filter(item => `${item.name} ${item.category} ${item.description}`.toLowerCase().includes(q))
      : liveCatalog;
    return (
      <View style={styles.page}>
        <PageBar />
        <View style={[styles.searchTop, { paddingTop: insets.top + 5 }]}>
          <IconButton icon={ArrowLeft} label={tx('Back')} onPress={nav.goBack} />
          <View style={styles.fill}>
            <SearchBox autoFocus value={text} onChange={setText} placeholder={tx('Search doctors, medicines, lab tests')} />
          </View>
        </View>
        <ScrollView contentContainerStyle={{ padding: space.gutter, gap: 10 }}>
          {matches.length === 0 ? (
            <T color={colors.sub}>{tx('No matching catalog items on the server.')}</T>
          ) : (
            matches.map(item => (
              <Item key={item.id} title={item.name} text={`${item.category} · ${item.description}`} />
            ))
          )}
        </ScrollView>
      </View>
    );
  }

  const found = useMemo(() => findAll(text), [text]);
  const q = text.trim().toLowerCase();
  const all = useServiceGroups().flatMap(g => g.items);
  const foundServices = q.length < 2 ? [] : all.filter(([, title]) => title.toLowerCase().includes(q));
  const count = found.doctors.length + found.medicines.length + found.tests.length + foundServices.length;
  return (
    <View style={styles.page}>
      <PageBar />
      <View style={[styles.searchTop, { paddingTop: insets.top + 5 }]}>
        <IconButton icon={ArrowLeft} label={tx('Back')} onPress={nav.goBack} />
        <View style={styles.fill}>
          <SearchBox
            autoFocus
            value={text}
            onChange={setText}
            placeholder={tx('Doctor, medicine, test or problem')}
            right={
              text ? (
                <Pressable onPress={() => setText('')} hitSlop={10} accessibilityRole="button" accessibilityLabel={tx('Clear')}>
                  <X size={17} color={colors.sub} />
                </Pressable>
              ) : (
                <Pressable
                  onPress={() => demoOnly('voice search')}
                  hitSlop={10}
                  accessibilityRole="button"
                  accessibilityLabel={tx('Voice search')}>
                  <Mic size={18} color={colors.link} />
                </Pressable>
              )
            }
          />
        </View>
      </View>
      <Page>
        {found.urgent ? (
          <Note
            tone="bad"
            style={styles.note}
            text={tx('This can be an emergency. Do not wait for an appointment.')}
            action={tx('Get help')}
            onAction={() => nav.navigate('AmbulanceBook')}
          />
        ) : null}
        {foundServices.length ? (
          <Section>
            <SectionTitle title={tx('Services')} />
            <View>
              {foundServices.map(([image, title, open], i) => (
                <Item key={title} first={i === 0} left={<ServiceImage name={image} box={44} />} title={tx(title)} onPress={open} />
              ))}
            </View>
          </Section>
        ) : null}
        {found.doctors.length ? (
          <Section>
            <SectionTitle
              title={tx('Doctors')}
              action={tx('See all')}
              onAction={() => nav.navigate('DoctorList', { speciality: found.doctors[0]!.speciality })}
            />
            <View>
              {found.doctors.slice(0, 4).map((d, i) => (
                <Item
                  key={d.id}
                  first={i === 0}
                  left={<Face photo={d.photo} name={d.name} box={44} />}
                  title={d.name}
                  text={`${tx(specialityOf(d.speciality).doctor)}, ${d.km} km`}
                  right={<Rating value={d.rating} />}
                  onPress={() => nav.navigate('DoctorProfile', { id: d.id })}
                />
              ))}
            </View>
          </Section>
        ) : null}
        {found.medicines.length ? (
          <Section>
            <SectionTitle title={tx('Medicines')} />
            <View>
              {found.medicines.slice(0, 4).map((m, i) => (
                <Item
                  key={m.id}
                  first={i === 0}
                  left={medicinePicture(m, 44)}
                  title={m.name}
                  text={`${m.salt}, ${m.pack}`}
                  right={<T weight={700}>{inr(m.price)}</T>}
                  onPress={() => nav.navigate('Medicines')}
                />
              ))}
            </View>
          </Section>
        ) : null}
        {found.tests.length ? (
          <Section>
            <SectionTitle title={tx('Tests')} action={tx('See all')} onAction={() => nav.navigate('LabHome')} />
            <View>
              {found.tests.slice(0, 4).map((t, i) => (
                <Item
                  key={t.id}
                  first={i === 0}
                  left={<ServiceImage name={t.image} box={44} />}
                  title={tx(t.name)}
                  text={tx(t.before)}
                  right={<T weight={700}>{inr(t.price)}</T>}
                  onPress={() => nav.navigate('TestDetail', { id: t.id })}
                />
              ))}
            </View>
          </Section>
        ) : null}
        {text.trim().length >= 2 && !count ? (
          <Section>
            <T weight={600}>{tx('Nothing found for "{{text}}"', { text: text.trim() })}</T>
            <T color={colors.sub}>{tx('Our care team can find it for you.')}</T>
            <Button small kind="outline" title={tx('Help me book')} onPress={() => nav.navigate('HelpMeBook')} style={styles.start} />
          </Section>
        ) : null}
      </Page>
    </View>
  );
}

// ---------------------------------------------------------------- address

function AddressPickerOptions({
  query,
  onSelect,
  onAddNew,
}: {
  query: string;
  onSelect: () => void;
  onAddNew: () => void;
}) {
  const tx = useTx();
  const { demo, set } = useDemo();
  const shown = demo.addresses.filter(a => `${a.label} ${a.line} ${a.pincode}`.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <>
      <Section>
        <View>
          <Item
            first
            left={<IconBox icon={Navigation} />}
            title={tx('Use current location')}
            text={tx('Needs the live map')}
            onPress={() => demoOnly('finding your location')}
          />
          <Item
            left={<IconBox icon={Plus} />}
            title={tx('Add new address')}
            text={tx('Building, floor and landmark')}
            onPress={onAddNew}
          />
        </View>
      </Section>
      <Section>
        <SectionTitle title={tx('Saved')} />
        <View>
          {shown.map((a, i) => (
            <Item
              key={a.id}
              first={i === 0}
              left={<IconBox icon={a.id === 'home' ? House : MapPin} />}
              title={tx(a.label)}
              text={`${a.line}, ${a.pincode}`}
              right={a.id === demo.addressId ? <Tag text={tx('Selected')} /> : undefined}
              onPress={() => {
                set(d => ({ ...d, addressId: a.id }));
                onSelect();
              }}
            />
          ))}
          {shown.length ? null : <T color={colors.sub}>{tx('No saved address matches.')}</T>}
        </View>
      </Section>
    </>
  );
}

export function AddressPickerScreen() {
  const nav = useNav();
  const tx = useTx();
  const [text, setText] = useState('');
  return (
    <Screen
      title={tx('Choose address')}
      top={
        <View style={styles.strip}>
          <SearchBox value={text} onChange={setText} placeholder={tx('Search saved addresses')} />
        </View>
      }>
      <SampleMap height={190} pin={[195, 150]} />
      <AddressPickerOptions query={text} onSelect={nav.goBack} onAddNew={() => nav.navigate('Addresses')} />
    </Screen>
  );
}

/** Bottom-sheet modal for picking or adding a delivery address from the Home header. */
export function AddressPickerSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const nav = useNav();
  const tx = useTx();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [mounted, setMounted] = useState(visible);
  const [text, setText] = useState('');
  const slide = useRef(new Animated.Value(0)).current;
  const travel = Math.max(Math.round(height * 0.85), 420);

  useEffect(() => {
    if (!visible) {
      setMounted(false);
      slide.setValue(0);
      return;
    }
    setText('');
    setMounted(true);
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled()
      .then(less => {
        if (cancelled) {
          return;
        }
        if (less) {
          slide.setValue(1);
        } else {
          slide.setValue(0);
          Animated.timing(slide, { toValue: 1, duration: 280, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
        }
      })
      .catch(() => {
        if (!cancelled) {
          slide.setValue(1);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [visible, slide]);

  const dismiss = () => {
    Animated.timing(slide, { toValue: 0, duration: 220, easing: Easing.in(Easing.cubic), useNativeDriver: true }).start(() => {
      setMounted(false);
      onClose();
    });
  };

  if (!mounted) {
    return null;
  }

  const translateY = slide.interpolate({ inputRange: [0, 1], outputRange: [travel, 0] });
  return (
    <Modal visible={mounted} transparent animationType="none" statusBarTranslucent onRequestClose={dismiss}>
      <KeyboardAvoidingView behavior="padding" enabled={Platform.OS === 'ios'} style={styles.sheetRoot}>
        <Animated.View style={[styles.backdrop, { opacity: slide }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={dismiss} accessibilityRole="button" accessibilityLabel={tx('Close')} />
        </Animated.View>
        <Animated.View style={[styles.sheet, { maxHeight: Math.round(height * 0.82), transform: [{ translateY }] }]}>
          <View style={styles.sheetTop}>
            <View style={styles.sheetHandle} />
            <Row style={styles.sheetHeader}>
              <T size={17} weight={700} style={styles.fill} accessibilityRole="header">
                {tx('Choose address')}
              </T>
              <IconButton icon={X} label={tx('Close')} onPress={dismiss} />
            </Row>
            <SearchBox value={text} onChange={setText} placeholder={tx('Search saved addresses')} />
          </View>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[styles.sheetContent, { paddingBottom: Math.max(insets.bottom, 16) }]}>
            <AddressPickerOptions
              query={text}
              onSelect={dismiss}
              onAddNew={() => {
                setMounted(false);
                onClose();
                nav.navigate('Addresses');
              }}
            />
          </ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// ---------------------------------------------------------------- health camp

export function CampDetailScreen() {
  const nav = useNav();
  const tx = useTx();
  const { demo, book } = useDemo();
  const [people, setPeople] = useState(2);
  const joined = demo.bookings.find(b => b.kind === 'camp' && b.status === 'confirmed');
  const day = campDay();
  const join = () => {
    const b = book({
      kind: 'camp',
      title: 'Free heart health camp',
      text: `${people} people`,
      image: 'heart',
      day,
      time: '9:00 am',
      patient: 'Myself',
      bill: [],
      pay: 'Free',
      items: [String(people)],
    });
    nav.replace('CampPass', { id: b.id });
  };
  return (
    <Screen
      title={tx('Free health camp')}
      right={
        <IconButton
          icon={ShareIcon}
          label={tx('Share')}
          onPress={() =>
            Share.share({ message: `Free heart health camp, ${dayLabel(day)}, 9:00 am, COMMUNITY HALL, KARELIBAUG` }).catch(() => {})
          }
        />
      }
      footer={
        <BottomBar>
          {joined ? (
            <Button style={styles.fill} title={tx('View my pass')} onPress={() => nav.navigate('CampPass', { id: joined.id })} />
          ) : (
            <Button
              style={styles.fill}
              title={people === 1 ? tx('I will join') : tx('I will join, {{n}} people', { n: people })}
              onPress={join}
            />
          )}
        </BottomBar>
      }>
      <Image source={photos.couple} style={styles.hero} resizeMode="cover" accessibilityLabel={tx('Older couple smiling')} />
      <Section>
        <Row gap={6}>
          <Tag text={tx('Free')} />
        </Row>
        <T size={19} weight={800} accessibilityRole="header">
          {tx('Free heart health camp')}
        </T>
        <View>
          <Item
            first
            left={<IconBox icon={CalendarDays} />}
            title={`${dayLabel(day)}, 9:00 am to 1:00 pm`}
            text={tx('Reminder the evening before')}
          />
          <Item
            left={<IconBox icon={MapPin} />}
            title="COMMUNITY HALL, KARELIBAUG"
            text={tx('{{km}} km away', { km: 1.2 })}
            right={<LinkText title={tx('Map')} onPress={() => demoOnly('the map')} />}
          />
        </View>
      </Section>
      <Section>
        <SectionTitle title={tx('What is included')} />
        <Grid n={4} gap={10}>
          <Tile image="heart" title={tx('ECG')} height={62} />
          <Tile image="drop" title={tx('Sugar test')} height={62} />
          <Tile image="monitor" title={tx('BP check')} height={62} />
          <Tile image="doctors" title={tx('Doctor advice')} height={62} />
        </Grid>
      </Section>
      {joined ? null : (
        <Section>
          <SectionTitle title={tx('How many people are coming?')} />
          <Row gap={8}>
            {[1, 2, 3, 4, 5].map(n => (
              <Slot key={n} title={String(n)} on={n === people} onPress={() => setPeople(n)} style={styles.fill} />
            ))}
          </Row>
        </Section>
      )}
    </Screen>
  );
}

export function CampPassScreen({ route }: ScreenProps<'CampPass'>) {
  const nav = useNav();
  const tx = useTx();
  const { demo, set } = useDemo();
  const { session } = useSession();
  const b = demo.bookings.find(x => x.id === route.params.id);
  if (!b) {
    return <Missing />;
  }
  return (
    <Screen
      title={tx('Your camp pass')}
      footer={
        <BottomBar>
          {b.status === 'confirmed' ? (
            <Button
              kind="outline"
              style={styles.fill}
              title={tx('Cancel pass')}
              onPress={() => {
                if (isUserApiConfigured() && session.authToken && b.items?.[1]) {
                  cancelCampRegistration(session.authToken, b.items[1], b.id)
                    .then(() => {
                      set(d => ({ ...d, bookings: d.bookings.map(x => (x.id === b.id ? { ...x, status: 'cancelled' } : x)) }));
                      notify(tx('Pass cancelled'));
                      nav.popTo('Main');
                    })
                    .catch(() => notify(tx('Could not cancel pass')));
                  return;
                }
                set(d => ({ ...d, bookings: d.bookings.map(x => (x.id === b.id ? { ...x, status: 'cancelled' } : x)) }));
                notify(tx('Pass cancelled'));
                nav.popTo('Main');
              }}
            />
          ) : null}
          <Button style={styles.fill} title={tx('Done')} onPress={() => nav.popTo('Main')} />
        </BottomBar>
      }>
      <View style={styles.pad}>
        <Card style={styles.pass}>
          <Row>
            <ServiceImage name="heart" box={58} />
            <View style={styles.fill}>
              <T size={17} weight={800}>
                {tx(b.title)}
              </T>
              <T weight={600} color={colors.link}>{`${dayLabel(b.day)}, ${b.time}`}</T>
            </View>
          </Row>
          <Divider />
          <KV k={tx('Name')} v={session.profile?.name ?? ''} />
          <KV k={tx('People')} v={b.items?.[0] ?? '1'} />
          <KV k={tx('Place')} v="COMMUNITY HALL, KARELIBAUG" />
          <KV k={tx('Pass number')} v={b.id.replace('HH', 'CAMP')} strong />
          <Divider />
          <T size={12.5} weight={500} color={colors.sub} style={styles.center}>
            {tx('Show this code at the desk')}
          </T>
          <View style={styles.middle}>
            <Code value={b.code} box={44} />
          </View>
        </Card>
        <Note tone="ok" text={tx('A reminder comes the evening before.')} />
      </View>
    </Screen>
  );
}

// ---------------------------------------------------------------- help me book

export function HelpMeBookScreen() {
  const nav = useNav();
  const tx = useTx();
  const { session } = useSession();
  const [photo, setPhoto] = useState<string>();
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    if (!recording) {
      return;
    }
    const timer = setInterval(() => setSeconds(s => Math.min(s + 1, 60)), 1000);
    return () => clearInterval(timer);
  }, [recording]);
  useEffect(() => {
    if (seconds >= 60) {
      setRecording(false);
    }
  }, [seconds]);

  const add = async (from: 'camera' | 'gallery') => {
    const uri = await pickPhoto(from);
    if (uri) {
      setPhoto(uri);
    }
  };
  const ready = !!photo || (seconds > 0 && !recording);

  return (
    <Screen
      title={tx('Help me book')}
      subtitle={tx('Our team calls you back')}
      footer={
        <BottomBar>
          <Button
            style={styles.fill}
            disabled={!ready}
            title={ready ? tx('Request a call') : tx('Add a photo or voice note')}
            onPress={() => nav.navigate('ConciergeCart')}
          />
        </BottomBar>
      }>
      <Section>
        <Row>
          <Photo name="agent" width={58} height={58} round label={tx('Care team member')} />
          <View style={styles.fill}>
            <T size={16} weight={700}>
              {tx('Tell us what you need')}
            </T>
            <T size={12.5} color={colors.sub}>
              {tx('We prepare the booking. You only confirm and pay.')}
            </T>
          </View>
        </Row>
      </Section>
      <Section>
        <SectionTitle title={tx('Send a photo')} />
        <Row>
          <Button icon={Camera} title={tx('Take photo')} onPress={() => add('camera')} style={styles.fill} />
          <Button kind="outline" title={tx('From gallery')} onPress={() => add('gallery')} style={styles.fill} />
        </Row>
        {photo ? (
          <Row>
            <Image source={{ uri: photo }} style={styles.thumb} />
            <View style={styles.fill}>
              <T weight={600}>{tx('Photo added')}</T>
              <T size={12} color={colors.sub}>
                {tx('Added just now')}
              </T>
            </View>
            <IconButton icon={X} label={tx('Remove photo')} color={colors.sub} onPress={() => setPhoto(undefined)} />
          </Row>
        ) : null}
      </Section>
      <Section>
        <SectionTitle title={tx('Or record a voice note')} />
        <Row gap={14}>
          <Pressable
            onPress={() => {
              if (!recording) {
                setSeconds(0);
              }
              setRecording(!recording);
            }}
            accessibilityRole="button"
            accessibilityLabel={recording ? tx('Stop') : tx('Record')}
            style={styles.record}>
            {recording ? <View style={styles.stop} /> : <Mic size={26} color={colors.white} />}
          </Pressable>
          <View style={styles.fill}>
            <T size={18} weight={700} color={recording ? colors.bad : colors.ink}>
              {`0:${String(seconds).padStart(2, '0')}`}
            </T>
            <T size={12} color={colors.sub}>
              {recording
                ? tx('Tap the square to stop')
                : seconds
                ? tx('Voice note ready. Tap to record again')
                : tx('Speak in any language, up to 1 minute')}
            </T>
          </View>
        </Row>
        <T size={11.5} color={colors.sub}>
          {tx('Demo build: only the time is counted. Your voice is not recorded.')}
        </T>
      </Section>
      <Section>
        <KV k={tx('We will call')} v={session.phone ? `+91 ${formatPhone(session.phone)}` : session.profile?.email ?? ''} strong />
      </Section>
    </Screen>
  );
}

export function ConciergeCartScreen() {
  const nav = useNav();
  const tx = useTx();
  const { book } = useDemo();
  const [keep, setKeep] = useState({ medicines: true, visit: true });
  const bill: BillLine[] = [
    ...(keep.medicines ? ([['Medicines', 328]] as BillLine[]) : []),
    ...(keep.visit ? ([['Consultation fee', 600]] as BillLine[]) : []),
  ];
  const total = billTotal(bill);
  const pay = () => {
    let first = '';
    if (keep.medicines) {
      first = book({
        kind: 'medicine',
        title: 'SHREE MEDICAL STORE',
        text: '2 medicines',
        image: 'medicines',
        day: isoDay(),
        time: 'Arriving in 45 minutes',
        patient: 'Myself',
        bill: [['Medicines', 328]],
        pay: 'UPI',
        items: ['telma', 'glycomet'],
      }).id;
    }
    if (keep.visit) {
      first = book({
        kind: 'doctor',
        mode: 'video',
        doctorId: 'meera',
        title: 'DR. MEERA SHAH',
        text: 'Video consult',
        photo: 'priya',
        day: isoDay(1),
        time: '5:30 pm',
        patient: 'Myself',
        step: 2,
        bill: bill.filter(([n]) => n !== 'Medicines'),
        pay: 'UPI',
      }).id;
    }
    nav.popTo('Main');
    nav.navigate('Confirmed', { id: first });
  };
  return (
    <Screen
      title={tx('Prepared for you')}
      subtitle={tx('By Anita, care team')}
      right={<IconButton icon={Phone} color={colors.link} label={tx('Call care team')} onPress={() => demoOnly('calling the care team')} />}
      footer={
        <BottomBar>
          <Button kind="outline" title={tx('Change')} onPress={nav.goBack} />
          <Button
            style={styles.fill}
            disabled={!total}
            title={total ? tx('Pay {{amount}}', { amount: inr(total) }) : tx('Nothing to pay')}
            onPress={pay}
          />
        </BottomBar>
      }>
      <Note style={styles.note} text={tx('Sample of what the care team sends after the call. Check it before paying.')} />
      <Section>
        <SectionTitle
          title={tx('Medicines, {{shop}}', { shop: 'SHREE MEDICAL STORE' })}
          action={keep.medicines ? tx('Remove') : tx('Add back')}
          onAction={() => setKeep(k => ({ ...k, medicines: !k.medicines }))}
        />
        {keep.medicines ? (
          <View>
            <Item
              first
              left={<ServiceImage name="medicines" box={42} />}
              title="TELMA 40 MG"
              text="30 tablets"
              right={<T weight={700}>₹186</T>}
            />
            <Item
              left={<ServiceImage name="medicines" box={42} />}
              title="GLYCOMET 500 MG"
              text="60 tablets"
              right={<T weight={700}>₹142</T>}
            />
          </View>
        ) : null}
      </Section>
      <Section>
        <SectionTitle
          title={tx('Doctor visit')}
          action={keep.visit ? tx('Remove') : tx('Add back')}
          onAction={() => setKeep(k => ({ ...k, visit: !k.visit }))}
        />
        {keep.visit ? (
          <Item
            first
            left={<Photo name="priya" width={42} height={42} />}
            title="DR. MEERA SHAH"
            text={`Video, ${dayLabel(isoDay(1))} 5:30 pm`}
            right={<T weight={700}>₹600</T>}
          />
        ) : null}
      </Section>
      <Section>
        {bill.map(([k, v]) => (
          <KV key={k} k={tx(k)} v={inr(v)} />
        ))}
        <Divider />
        <Total k={tx('To pay')} v={inr(total)} />
        <T size={11.5} color={colors.sub}>
          {tx('Demo build: no money is taken.')}
        </T>
      </Section>
    </Screen>
  );
}

const styles = themed(() => ({
  page: { flex: 1, backgroundColor: colors.bg },
  fill: { flex: 1, minWidth: 0 },
  start: { alignSelf: 'flex-start' },
  center: { textAlign: 'center' },
  middle: { alignItems: 'center' },
  pressed: { opacity: 0.75 },
  pad: { paddingHorizontal: space.gutter, paddingVertical: 14, gap: 12 },
  note: { marginHorizontal: space.gutter, marginTop: 12 },
  strip: { backgroundColor: colors.surface, paddingHorizontal: space.gutter, paddingVertical: 9 },
  searchTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.surface,
    paddingLeft: 4,
    paddingRight: space.gutter,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  hero: { width: '100%', height: 210 },
  pass: { padding: 18, gap: 11 },
  thumb: { width: 52, height: 52, borderRadius: radius.md },
  record: { width: 58, height: 58, borderRadius: 29, backgroundColor: colors.red, alignItems: 'center', justifyContent: 'center' },
  stop: { width: 20, height: 20, borderRadius: 3, backgroundColor: colors.white },
  sheetRoot: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: {
    backgroundColor: colors.bg,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: 'hidden',
  },
  sheetTop: {
    backgroundColor: colors.surface,
    paddingHorizontal: space.gutter,
    paddingTop: 10,
    paddingBottom: 12,
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  sheetHandle: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.control,
  },
  sheetHeader: { paddingLeft: 2 },
  sheetContent: { paddingTop: space.section, gap: space.section },
}));
