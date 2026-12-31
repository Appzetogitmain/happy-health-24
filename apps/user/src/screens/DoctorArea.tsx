import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Image, KeyboardAvoidingView, Pressable, ScrollView, type ScrollViewInstance, Share, StatusBar, StyleSheet, TextInput, View } from 'react-native';
import { PageBar } from '@shared/components/PageBar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowLeft,
  Check,
  Clock,
  FileText,
  House,
  IndianRupee,
  MapPin,
  MessageSquare,
  Mic,
  MicOff,
  Navigation,
  Phone,
  Plus,
  Search,
  Share as ShareIcon,
  ShieldCheck,
  Star,
  SwitchCamera,
  Video,
  VideoOff,
  X,
  CalendarDays,
  type LucideIcon,
} from '@shared/icons';
import { colors, font, radius, space, themed } from '@shared/theme';
import { photos } from '@shared/images';
import {
  BottomBar,
  Button,
  CheckRow,
  Divider,
  Field,
  IconButton,
  Note,
  Photo,
  Rating,
  Row,
  Section,
  SectionTitle,
  ServiceImage,
  T,
  Tag,
} from '@shared/components/ui';
import {
  Card,
  Choices,
  Code,
  Empty,
  Face,
  FilterBar,
  Grid,
  IconBox,
  Item,
  KV,
  LinkText,
  PayBar,
  Panel,
  Radio,
  SearchBox,
  Segments,
  Slot,
  Steps,
  Total,
} from '@shared/components/blocks';
import { ROUTE, SampleMap } from '@shared/components/SampleMap';
import { notify } from '@shared/components/Toast';
import { useTx } from '@shared/i18n';
import { DayPicker, DemoNext, demoOnly, MapScreen, Missing, MyFace, Screen } from '../components/Screen';
import { useBeneficiary } from '../components/Beneficiary';
import { CabLinks, Contact, openMap } from '../components/Places';
import { FileRow, UploadSources } from '../components/Upload';
import {
  bands,
  doctorOf,
  doctors,
  freeTimes,
  groupsOf,
  modes,
  pillars,
  specialities,
  specialityOf,
  type Doctor,
  type Mode,
} from '../data/catalog';
import { fetchOfferings, isUserApiConfigured, type LiveOffering } from '../lib/api';
import { LiveBookingSheet } from '../components/LiveBookingSheet';
import { useNav, type ScreenProps } from '../navigation/routes';
import {
  billTotal,
  changeBooking,
  doctorBill,
  finishVisit,
  shareRecords,
  totalText,
  useDemo,
  type Booking,
  type FileItem,
} from '../store/demo';
import { useSession } from '../store/session';
import { ageOn, dayLabel, inr, isoDay, longDate, minutes, shortDate } from '../utils/format';

const visitNames: Record<Mode, string> = {
  clinic: 'Clinic visit',
  home: 'Home visit',
  video: 'Video consult',
  audio: 'Audio consult',
  chat: 'Chat consult',
};
const visitIcons: Record<Mode, LucideIcon> = { clinic: MapPin, home: House, video: Video, audio: Phone, chat: MessageSquare };
/** First day and time a doctor is free. */
const nextFree = (mode: Mode) => {
  const offset = freeTimes(mode, 0).length ? 0 : 1;
  return { day: isoDay(offset), time: freeTimes(mode, offset)[0]! };
};

// ---------------------------------------------------------------- specialities

export function SpecialtiesScreen() {
  const nav = useNav();
  const tx = useTx();
  const [pillar, setPillar] = useState(0);
  const shown = specialities.filter(s => s.pillar === pillars[pillar]);
  const card = (s: (typeof shown)[number]) => {
    const count = doctors.filter(d => d.speciality === s.id).length;
    return (
      <Card key={s.id} style={styles.special} onPress={() => nav.navigate('DoctorList', { speciality: s.id })}>
        <ServiceImage name={s.image} box={38} />
        <View style={styles.fill}>
          <T tight size={12.5} weight={700}>
            {tx(s.title)}
          </T>
          <T size={11.5} color={colors.sub}>
            {count === 1 ? tx('1 doctor') : tx('{{n}} doctors', { n: count })}
          </T>
        </View>
      </Card>
    );
  };
  return (
    <Screen
      title={tx('Find a doctor')}
      right={<IconButton icon={Search} label={tx('Search')} onPress={() => nav.navigate('Search')} />}
      top={<Segments items={pillars.map(p => tx(p))} value={pillar} onChange={setPillar} />}
      contentStyle={styles.pad}>
      {groupsOf(pillars[pillar]!).map(g => (
        <React.Fragment key={g}>
          <SectionTitle title={tx(g)} />
          <Grid n={2}>{shown.filter(s => s.group === g).map(card)}</Grid>
        </React.Fragment>
      ))}
    </Screen>
  );
}

// ---------------------------------------------------------------- list

type Filter = 'today' | 'video' | 'home' | 'cheap' | 'female';
export const cheapest = (d: Doctor) => Math.min(...Object.values(d.fees));
/** Nearest first, as the SOW asks. `text` looks in the name, the clinic and the speciality. */
export function filterDoctors(speciality: string | undefined, filters: readonly Filter[], text = '') {
  const q = text.trim().toLowerCase();
  return doctors
    .filter(
      d =>
        (!speciality || d.speciality === speciality) &&
        (!q || `${d.name} ${d.place} ${specialityOf(d.speciality).doctor} ${specialityOf(d.speciality).title}`.toLowerCase().includes(q)) &&
        (!filters.includes('video') || d.fees.video !== undefined) &&
        (!filters.includes('home') || d.fees.home !== undefined) &&
        (!filters.includes('cheap') || cheapest(d) < 500) &&
        (!filters.includes('female') || d.female) &&
        (!filters.includes('today') || freeTimes('clinic', 0).length > 0),
    )
    .sort((a, b) => a.km - b.km);
}

const PAGE = 15;
export function DoctorListScreen({ route }: ScreenProps<'DoctorList'>) {
  const nav = useNav();
  const tx = useTx();
  const isServer = isUserApiConfigured();
  const { speciality, mode } = route.params ?? {};
  const [filters, setFilters] = useState<Filter[]>(mode === 'video' || mode === 'home' ? [mode] : []);
  const [text, setText] = useState('');
  const [limit, setLimit] = useState(PAGE);
  const [liveDoctors, setLiveDoctors] = useState<LiveOffering[]>([]);
  const [selectedOffering, setSelectedOffering] = useState<LiveOffering | null>(null);
  const [loadingLive, setLoadingLive] = useState(isServer);
  useEffect(() => {
    if (!isServer) return;
    setLoadingLive(true);
    fetchOfferings('doctor')
      .then(res => setLiveDoctors(res.items))
      .catch(() => setLiveDoctors([]))
      .finally(() => setLoadingLive(false));
  }, [isServer]);
  const list = useMemo(() => filterDoctors(speciality, filters, text), [speciality, filters, text]);
  const title = speciality ? specialityOf(speciality).doctor : mode ? visitNames[mode] : 'Doctors';
  const free = nextFree('clinic');

  if (isServer) {
    const shown = text.trim()
      ? liveDoctors.filter(d => `${d.title} ${d.orgDisplayName ?? ''}`.toLowerCase().includes(text.trim().toLowerCase()))
      : liveDoctors;
    return (
      <Screen
        title={tx(title)}
        top={<SearchBox value={text} onChange={setText} placeholder={tx('Search doctors')} />}>
        {loadingLive ? (
          <Section><T color={colors.sub}>{tx('Loading doctors...')}</T></Section>
        ) : shown.length === 0 ? (
          <Section>
            <Empty
              image="doctors"
              title={tx('No doctors available yet')}
              text={tx('Once providers are approved on the server, they will appear here.')}
            />
          </Section>
        ) : (
          <Section>
            {shown.map((d, i) => (
              <Item
                key={d.id}
                first={i === 0}
                left={<ServiceImage name="doctors" box={48} />}
                title={d.title}
                text={`${d.orgDisplayName ?? tx('Approved clinic')} · ₹${Math.round(d.priceMinor / 100)}${d.availableSlotsCount !== null ? ` · ${d.availableSlotsCount} slots` : ''}`}
                right={<T weight={700} color={colors.link}>{tx('Book')}</T>}
                onPress={() => setSelectedOffering(d)}
              />
            ))}
          </Section>
        )}
        <LiveBookingSheet
          offering={selectedOffering}
          onClose={() => setSelectedOffering(null)}
          onBooked={() => {
            setSelectedOffering(null);
            nav.navigate('Main', { screen: 'bookings' });
          }}
        />
      </Screen>
    );
  }

  return (
    <Screen
      title={tx(title)}
      subtitle="Karelibaug, Vadodara"
      top={
        <>
          <View style={styles.searchRow}>
            <SearchBox value={text} onChange={setText} placeholder={tx('Search by name, clinic or speciality')} />
          </View>
          <FilterBar
            items={[
              { id: 'today', title: tx('Available today') },
              { id: 'video', title: tx('Video') },
              { id: 'home', title: tx('Home visit') },
              { id: 'cheap', title: tx('Under ₹500') },
              { id: 'female', title: tx('Female doctor') },
            ]}
            value={filters}
            onChange={f => setFilters(filters.includes(f) ? filters.filter(x => x !== f) : [...filters, f])}
          />
        </>
      }>
      <Row style={styles.count}>
        <T size={12.5} weight={600} color={colors.sub} style={styles.fill}>
          {list.length === 1 ? tx('1 doctor') : tx('{{n}} doctors', { n: list.length })}
        </T>
      </Row>
      {list.slice(0, limit).map(d => {
        const open = (m?: Mode) => nav.navigate('DoctorProfile', { id: d.id, mode: m });
        const second: Mode | null = filters.includes('home') && d.fees.home ? 'home' : d.fees.video ? 'video' : null;
        return (
          <Section key={d.id}>
            <Pressable onPress={() => open()} accessibilityRole="button" accessibilityLabel={d.name}>
              <Row gap={12} style={styles.top}>
                {d.photo ? <Photo name={d.photo} width={72} height={84} label={d.name} /> : <Face name={d.name} box={72} />}
                <View style={styles.fill}>
                  <Row gap={6}>
                    <T size={14} weight={700} style={styles.fill}>
                      {d.name}
                    </T>
                    <Rating value={d.rating} />
                  </Row>
                  <T size={12.5} color={colors.sub}>{`${tx(specialityOf(d.speciality).doctor)}, ${d.degree}`}</T>
                  <T size={12.5} color={colors.sub}>
                    {tx('{{n}} years experience', { n: d.years })}
                  </T>
                  <T size={12.5} color={colors.sub}>{`${d.place}, ${d.km} km`}</T>
                </View>
              </Row>
            </Pressable>
            <Row gap={5}>
              <Clock size={14} color={colors.good} strokeWidth={2.2} />
              <T size={12} weight={600} color={colors.good} style={styles.fill}>
                {tx('Next slot: {{when}}', { when: `${tx(dayLabel(free.day))}, ${free.time}` })}
              </T>
              <T size={12} color={colors.sub}>
                {tx('{{n}} reviews', { n: d.reviews })}
              </T>
            </Row>
            <Row gap={8}>
              <Button
                small
                kind="outline"
                style={styles.fill}
                title={tx('Clinic visit {{fee}}', { fee: inr(d.fees.clinic!) })}
                onPress={() => open('clinic')}
              />
              {second ? (
                <Button
                  small
                  icon={visitIcons[second]}
                  style={styles.fill}
                  title={`${tx(second === 'home' ? 'Home' : 'Video')} ${inr(d.fees[second]!)}`}
                  onPress={() => open(second)}
                />
              ) : null}
            </Row>
          </Section>
        );
      })}
      {list.length > limit ? (
        <Button kind="outline" style={styles.more} title={tx('Show more')} onPress={() => setLimit(limit + PAGE)} />
      ) : null}
      {list.length ? null : (
        <Empty
          image="doctors"
          title={tx('No doctor matches these filters')}
          text={tx('Remove a filter, or let our care team find one for you.')}
          action={tx('Help me book')}
          onAction={() => nav.navigate('HelpMeBook')}
        />
      )}
    </Screen>
  );
}

// ---------------------------------------------------------------- profile and slots

export function DoctorProfileScreen({ route }: ScreenProps<'DoctorProfile'>) {
  const nav = useNav();
  const tx = useTx();
  const d = doctorOf(route.params.id);
  const offered = modes.filter(m => d.fees[m.id] !== undefined);
  const wanted = route.params.mode;
  const [mode, setMode] = useState<Mode>(wanted && d.fees[wanted] !== undefined ? wanted : d.fees.video ? 'video' : 'clinic');
  const first = nextFree(mode);
  const [day, setDay] = useState(first.day);
  const [time, setTime] = useState<string>(first.time);
  const free = freeTimes(mode, day === isoDay(0) ? 0 : 1);
  const picked = free.includes(time) ? time : undefined;
  const stats: [string, string][] = [
    [tx('{{n}} yrs', { n: d.years }), tx('Experience')],
    [d.rating, tx('{{n}} reviews', { n: d.reviews })],
    [d.patients, tx('Patients')],
    [`${d.km} km`, tx('Away')],
  ];

  return (
    <Screen
      title={tx('Doctor profile')}
      right={
        <IconButton
          icon={ShareIcon}
          label={tx('Share')}
          onPress={() =>
            Share.share({ message: `${d.name}, ${specialityOf(d.speciality).doctor}, ${d.place}, Vadodara. Happy Health 24` }).catch(
              () => {},
            )
          }
        />
      }
      footer={
        <PayBar
          amount={inr(d.fees[mode]!)}
          text={picked ? `${tx(modes.find(m => m.id === mode)!.title)}, ${tx(dayLabel(day))}, ${picked}` : tx('Choose a time')}
          button={tx('Continue')}
          disabled={!picked}
          onPress={() => nav.navigate('Checkout', { doctorId: d.id, mode, day, time: picked! })}
        />
      }>
      <Section>
        <Row gap={12} style={styles.top}>
          {d.photo ? <Photo name={d.photo} width={84} height={98} label={d.name} /> : <Face name={d.name} box={84} />}
          <View style={styles.lines}>
            <T size={16} weight={700} accessibilityRole="header">
              {d.name}
            </T>
            <T size={12.5} color={colors.sub}>{`${tx(specialityOf(d.speciality).doctor)}, ${d.degree}`}</T>
            <T size={12} color={colors.sub}>
              {d.place}
            </T>
            <T size={12} color={colors.sub}>
              {tx('Reg. no. {{n}} (sample)', { n: d.reg })}
            </T>
            <Row gap={4}>
              <ShieldCheck size={15} color={colors.good} />
              <T size={12} weight={600} color={colors.good}>
                {tx('Registration verified')}
              </T>
            </Row>
            <T size={12} color={colors.sub}>
              {tx('Speaks Hindi, Gujarati, English')}
            </T>
          </View>
        </Row>
        <Row gap={0} style={styles.stats}>
          {stats.map(([v, l]) => (
            <View key={l} style={styles.stat}>
              <T size={14} weight={700}>
                {v}
              </T>
              <T size={11} color={colors.sub} numberOfLines={1}>
                {l}
              </T>
            </View>
          ))}
        </Row>
      </Section>
      <Section>
        <SectionTitle title={tx('Consultation type')} />
        <Row gap={6}>
          {offered.map(m => (
            <Slot
              key={m.id}
              title={tx(m.title)}
              text={inr(d.fees[m.id]!)}
              on={m.id === mode}
              onPress={() => setMode(m.id)}
              style={[styles.fill, styles.modeSlot]}
            />
          ))}
        </Row>
      </Section>
      <Section>
        <SectionTitle title={mode === 'home' ? tx('Choose a 2-hour window') : tx('Choose a time')} />
        <DayPicker value={day} onChange={setDay} />
        {free.length ? (
          bands.map(b => {
            const times = free.filter(t => minutes(t) >= b.from && minutes(t) < b.to);
            return times.length ? (
              <View key={b.title} style={styles.band}>
                <T size={12} weight={600} color={colors.sub}>
                  {tx(b.title)}
                </T>
                <Grid n={mode === 'home' ? 2 : 4}>
                  {times.map(t => (
                    <Slot key={t} title={t} on={t === time} onPress={() => setTime(t)} />
                  ))}
                </Grid>
              </View>
            ) : null;
          })
        ) : (
          <Note tone="warn" text={tx('No time is left today. Choose another day.')} />
        )}
      </Section>
      <Contact address={d.address} km={d.km} phone={d.phone} cab />
      <Section>
        <SectionTitle title={tx('Patient reviews')} />
        <Row style={styles.top}>
          <Photo name="woman" width={32} height={32} round />
          <View style={styles.fill}>
            <Row>
              <T size={12.5} weight={600} style={styles.fill}>
                Sushila P.
              </T>
              <Rating value="5.0" />
            </Row>
            <T size={12.5} color={colors.sub}>
              {tx('Explained my report clearly and did not rush. Medicines were easy to follow.')}
            </T>
          </View>
        </Row>
      </Section>
    </Screen>
  );
}

// ---------------------------------------------------------------- review and pay

export type PayId = 'UPI' | 'Card' | 'Net banking' | 'Wallet' | 'Cash on delivery' | 'Cash' | 'Cash to driver';
export function PayOptions({ options, value, onChange }: { options: readonly PayId[]; value: PayId; onChange: (id: PayId) => void }) {
  const tx = useTx();
  const info: Record<PayId, [string, string, LucideIcon]> = {
    UPI: ['UPI', 'Any UPI app', IndianRupee],
    Card: ['Credit or debit card', 'Indian and international', FileText],
    'Net banking': ['Net banking', 'All major banks', House],
    Wallet: ['Wallet', 'Paytm, PhonePe and others', IndianRupee],
    Cash: ['Cash', 'Pay in person', IndianRupee],
    'Cash on delivery': ['Cash on delivery', 'Pay the rider', IndianRupee],
    'Cash to driver': ['Cash', 'Pay the driver', IndianRupee],
  };
  return (
    <Section>
      <SectionTitle title={tx('Pay with')} />
      {options.map(id => (
        <Radio
          key={id}
          left={<IconBox icon={info[id][2]} box={34} />}
          title={tx(info[id][0])}
          text={tx(info[id][1])}
          on={id === value}
          onPress={() => onChange(id)}
        />
      ))}
      <T size={11.5} color={colors.sub}>
        {tx('Demo build: no money is taken.')}
      </T>
    </Section>
  );
}

export function CheckoutScreen({ route }: ScreenProps<'Checkout'>) {
  const nav = useNav();
  const tx = useTx();
  const { doctorId, mode, day, time } = route.params;
  const d = doctorOf(doctorId);
  const { demo, set, book, unlocked } = useDemo();
  const who = useBeneficiary();
  const [files, setFiles] = useState<FileItem[]>([]);
  const [reason, setReason] = useState('');
  const [shared, setShared] = useState<string[]>([]);
  const [choosing, setChoosing] = useState(false);
  const [pay, setPay] = useState<PayId>('UPI');
  const bill = doctorBill(d.fees[mode]!);
  const total = inr(billTotal(bill));
  const Icon = visitIcons[mode];

  const submit = () => {
    if (!who.check()) {
      notify(tx('Fill in who it is for'));
      return;
    }
    const b = book({
      kind: 'doctor',
      mode,
      doctorId,
      title: d.name,
      text: visitNames[mode],
      photo: d.photo,
      image: d.photo ? undefined : 'doctors',
      day,
      time,
      ...who.booking,
      step: 2,
      bill,
      pay,
      reason: reason.trim() || undefined,
      shared,
      files,
    });
    if (shared.length) {
      set(s => shareRecords(s, d.name, d.photo, shared, 'until the visit ends'));
    }
    // Back from here must not return to the payment page.
    nav.popTo('Main');
    nav.navigate('Confirmed', { id: b.id });
  };

  return (
    <Screen title={tx('Review and pay')} footer={<PayBar amount={total} text={tx(pay)} button={tx('Pay and book')} onPress={submit} />}>
      <Section>
        <Row>
          <Face photo={d.photo} name={d.name} box={54} />
          <View style={styles.fill}>
            <T size={14} weight={700}>
              {d.name}
            </T>
            <T size={12} color={colors.sub}>
              {tx(specialityOf(d.speciality).doctor)}
            </T>
            <Row gap={5}>
              <Icon size={14} color={colors.link} />
              <T size={12.5} weight={600} style={styles.fill}>{`${tx(visitNames[mode])}, ${tx(dayLabel(day))}, ${time}`}</T>
            </Row>
          </View>
          <LinkText title={tx('Change')} onPress={nav.goBack} />
        </Row>
      </Section>
      {who.view}
      <Section>
        <SectionTitle title={tx('Share with the doctor')} />
        <UploadSources
          onFile={f => setFiles([...files, f])}
          onLocker={() => (unlocked ? setChoosing(!choosing) : nav.navigate('LockerGate'))}
        />
        {files.map((f, i) => (
          <FileRow
            key={f.uri}
            first
            file={f}
            text={tx('Shared until the visit ends')}
            onRemove={() => setFiles(files.filter((_, x) => x !== i))}
          />
        ))}
        {demo.records
          .filter(r => shared.includes(r.id))
          .map(r => (
            <Row key={r.id}>
              <IconBox icon={FileText} box={34} />
              <View style={styles.fill}>
                <T weight={600}>{`${tx(r.title)}, ${shortDate(r.day)}`}</T>
                <T size={11.5} color={colors.sub}>
                  {tx('Shared until the visit ends')}
                </T>
              </View>
              <IconButton
                icon={X}
                box={36}
                color={colors.sub}
                label={tx('Remove {{name}}', { name: tx(r.title) })}
                onPress={() => setShared(shared.filter(x => x !== r.id))}
              />
            </Row>
          ))}
        {choosing && unlocked ? (
          <Choices
            items={demo.records.filter(r => !shared.includes(r.id)).map(r => ({ id: r.id, title: `+ ${tx(r.title)}` }))}
            value={[]}
            onChange={id => setShared([...shared, id])}
          />
        ) : null}
        <Field
          multiline
          label={tx('What is the problem?')}
          placeholder={tx('Symptoms, and since when')}
          value={reason}
          onChangeText={setReason}
          maxLength={500}
        />
      </Section>
      <Section>
        <SectionTitle title={tx('Bill details')} />
        {bill.map(([k, v]) => (
          <KV key={k} k={tx(k)} v={inr(v)} />
        ))}
        <Divider />
        <Total k={tx('To pay')} v={total} />
        <Row gap={5}>
          <ShieldCheck size={15} color={colors.good} />
          <T size={12} weight={500} color={colors.good} style={styles.fill}>
            {tx('Refunds go back to the account you paid from')}
          </T>
        </Row>
      </Section>
      <PayOptions options={['UPI', 'Card', 'Net banking', 'Wallet']} value={pay} onChange={setPay} />
    </Screen>
  );
}

// ---------------------------------------------------------------- confirmed

export function ConfirmedScreen({ route }: ScreenProps<'Confirmed'>) {
  const nav = useNav();
  const tx = useTx();
  const insets = useSafeAreaInsets();
  const b = useDemo().demo.bookings.find(x => x.id === route.params.id);
  if (!b) {
    return <Missing />;
  }
  const next: [string, string][] =
    b.mode === 'clinic'
      ? [
          ['Show the check-in code at reception', b.time],
          ['Prescription saved in your Health Locker', tx('After the visit')],
        ]
      : b.mode === 'home'
      ? [
          ['Follow the doctor on the map', b.time],
          ['Share the start code at your door', ''],
          ['Prescription saved in your Health Locker', tx('After the visit')],
        ]
      : [
          ['Join from Home or Bookings', b.time],
          ['Prescription saved in your Health Locker', tx('After the call')],
        ];
  const actions: [LucideIcon, string, () => void][] = [
    [FileText, 'Invoice', () => nav.navigate('Invoice', { id: b.id })],
    [CalendarDays, 'Reschedule', () => nav.navigate('Reschedule', { id: b.id })],
    [MessageSquare, 'Help', () => nav.navigate('HelpSupport')],
  ];
  return (
    <View style={styles.page}>
      <StatusBar barStyle="light-content" />
      <View style={[styles.done, { paddingTop: insets.top + 24 }]}>
        <View style={styles.doneTick}>
          <Check size={30} color={colors.good} strokeWidth={3.2} />
        </View>
        <T size={20} weight={700} color={colors.white} accessibilityRole="header">
          {tx('Booking confirmed')}
        </T>
        <T color={colors.greenTint}>{tx('Paid {{amount}}. Booking {{id}}', { amount: totalText(b), id: b.id })}</T>
      </View>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Section>
          <Row>
            {b.image ? <ServiceImage name={b.image} box={52} /> : <Face photo={b.photo} name={b.title} box={52} />}
            <View style={styles.fill}>
              <T size={14} weight={700}>
                {b.title}
              </T>
              <T size={12.5} color={colors.sub}>
                {`${tx(b.text)}, ${tx(b.patient)}`}
              </T>
              <T weight={600}>{b.kind === 'medicine' ? b.time : `${tx(dayLabel(b.day))}, ${b.time}`}</T>
            </View>
            <Tag text={tx('Confirmed')} />
          </Row>
          {b.kind === 'doctor' ? <Divider /> : null}
          {b.kind === 'doctor' ? (
            <Row gap={4}>
              {actions.map(([icon, title, open]) => (
                <Pressable key={title} onPress={open} accessibilityRole="button" style={styles.action}>
                  <IconBox icon={icon} />
                  <T size={11.5} weight={600}>
                    {tx(title)}
                  </T>
                </Pressable>
              ))}
            </Row>
          ) : null}
        </Section>
        {b.kind === 'doctor' ? (
          <Section>
            <SectionTitle title={tx('What happens next')} />
            <Steps done={1} items={[[tx('Payment received'), b.bookedAt] as const, ...next.map(([a, t]) => [tx(a), t] as const)]} />
          </Section>
        ) : null}
      </ScrollView>
      <BottomBar>
        <Button kind="outline" style={styles.fill} title={tx('Go home')} onPress={() => nav.popTo('Main', { screen: 'home' })} />
        <Button
          style={styles.fill}
          title={tx('View booking')}
          onPress={() => nav.replace(b.kind === 'medicine' ? 'OrderTracking' : 'BookingDetail', { id: b.id })}
        />
      </BottomBar>
    </View>
  );
}

// ---------------------------------------------------------------- waiting room

export function WaitingRoomScreen({ route }: ScreenProps<'WaitingRoom'>) {
  const nav = useNav();
  const tx = useTx();
  const { demo } = useDemo();
  const [agree, setAgree] = useState(false);
  const b = demo.bookings.find(x => x.id === route.params.id);
  if (!b) {
    return <Missing />;
  }
  const records = demo.records.filter(r => b.shared?.includes(r.id));
  const audioOnly = b.mode === 'audio';
  return (
    <Screen
      title={tx('Waiting room')}
      subtitle={`${tx(dayLabel(b.day))}, ${b.time}`}
      footer={
        <BottomBar>
          {audioOnly ? null : (
            <Button
              kind="outline"
              disabled={!agree}
              style={styles.fill}
              title={tx('Audio only')}
              onPress={() => nav.replace('AudioCall', { id: b.id })}
            />
          )}
          <Button
            icon={audioOnly ? Phone : Video}
            disabled={!agree}
            style={styles.fill}
            title={audioOnly ? tx('Join call') : tx('Join video')}
            onPress={() => nav.replace(audioOnly ? 'AudioCall' : 'VideoCall', { id: b.id })}
          />
        </BottomBar>
      }>
      <Section style={styles.hero}>
        <Face photo={b.photo} name={b.title} box={96} round />
        <T size={18} weight={800} style={styles.center} accessibilityRole="header">
          {tx('{{name}} will join soon', { name: b.title })}
        </T>
        <T size={13.5} weight={600} color={colors.good}>
          {tx('You are next. About 4 minutes')}
        </T>
      </Section>
      <Section>
        <SectionTitle title={tx('Shared with the doctor')} />
        {records.length ? (
          <View>
            {records.map((r, i) => (
              <Item
                key={r.id}
                first={i === 0}
                left={<ServiceImage name={r.image} box={42} />}
                title={`${tx(r.title)}, ${shortDate(r.day)}`}
                text={tx('Until the visit ends')}
              />
            ))}
          </View>
        ) : (
          <T color={colors.sub}>{tx('No records shared.')}</T>
        )}
      </Section>
      <Section>
        <CheckRow
          required
          title={tx('I agree to an online consultation')}
          subtitle={tx('The doctor may ask you to visit a clinic if needed')}
          checked={agree}
          onChange={setAgree}
        />
      </Section>
    </Screen>
  );
}

// ---------------------------------------------------------------- calls

function useSeconds(from = 0) {
  const [s, setS] = useState(from);
  useEffect(() => {
    const timer = setInterval(() => setS(x => x + 1), 1000);
    return () => clearInterval(timer);
  }, []);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}
function CallButton({
  icon,
  label,
  onPress,
  background = '#35525A',
}: {
  icon: LucideIcon;
  label: string;
  onPress: () => void;
  background?: string;
}) {
  return <IconButton round box={56} icon={icon} label={label} color={colors.white} background={background} onPress={onPress} />;
}
/** Files the prescription and opens it. Going back from it returns to the tabs, not to the call. */
function useFinish(id: string) {
  const nav = useNav();
  const { set } = useDemo();
  return () => {
    set(d => finishVisit(d, id));
    nav.popTo('Main');
    nav.navigate('Prescription', { id });
  };
}

export function VideoCallScreen({ route }: ScreenProps<'VideoCall'>) {
  const nav = useNav();
  const tx = useTx();
  const insets = useSafeAreaInsets();
  const time = useSeconds();
  const { session } = useSession();
  const { demo } = useDemo();
  const [muted, setMuted] = useState(false);
  const [camera, setCamera] = useState(true);
  const finish = useFinish(route.params.id);
  const b = demo.bookings.find(x => x.id === route.params.id);
  if (!b) {
    return <Missing />;
  }
  return (
    <View style={styles.call}>
      <StatusBar barStyle="light-content" />
      <Image source={photos.call2} style={styles.callPhoto} resizeMode="cover" accessibilityLabel={tx('Doctor on the video call')} />
      <View style={[styles.callTop, { paddingTop: insets.top + 10 }]}>
        <View style={styles.fill}>
          <T size={15} weight={700} color={colors.white}>
            {b.title}
          </T>
          <T size={12.5} color={colors.onDeep}>
            {tx('{{time}} of 15:00. Demo picture', { time })}
          </T>
        </View>
        <View style={styles.signal}>
          <T size={12} weight={600} color={colors.white}>
            {tx('Good signal')}
          </T>
        </View>
      </View>
      <View style={[styles.self, { top: insets.top + 78 }]}>
        {camera ? <MyFace box={64} uri={session.profile?.photoUri} /> : <VideoOff size={28} color={colors.white} />}
        <T size={11} weight={600} color={colors.white}>
          {camera ? tx('You') : tx('Camera off')}
        </T>
      </View>
      <View style={[styles.callBar, { paddingBottom: insets.bottom + 16 }]}>
        <Row style={styles.between}>
          <CallButton icon={muted ? MicOff : Mic} label={muted ? tx('Unmute') : tx('Mute')} onPress={() => setMuted(!muted)} />
          <CallButton
            icon={camera ? Video : VideoOff}
            label={camera ? tx('Camera off') : tx('Camera on')}
            onPress={() => setCamera(!camera)}
          />
          <CallButton icon={SwitchCamera} label={tx('Switch camera')} onPress={() => demoOnly('switching the camera')} />
          <CallButton icon={MessageSquare} label={tx('Chat')} onPress={() => nav.navigate('ChatConsult', { id: b.id })} />
          <CallButton icon={Phone} label={tx('End call')} background={colors.red} onPress={finish} />
        </Row>
        <T size={12} color={colors.onDeep} style={styles.center}>
          {tx('Either of you can end the call once all questions are covered')}
        </T>
      </View>
    </View>
  );
}

export function AudioCallScreen({ route }: ScreenProps<'AudioCall'>) {
  const nav = useNav();
  const tx = useTx();
  const insets = useSafeAreaInsets();
  const time = useSeconds();
  const { demo } = useDemo();
  const [muted, setMuted] = useState(false);
  const finish = useFinish(route.params.id);
  const b = demo.bookings.find(x => x.id === route.params.id);
  if (!b) {
    return <Missing />;
  }
  return (
    <View style={[styles.audio, { paddingTop: insets.top + 60, paddingBottom: insets.bottom + 34 }]}>
      <StatusBar barStyle="light-content" />
      <Face photo={b.photo} name={b.title} box={132} round />
      <T size={22} weight={800} color={colors.white} style={styles.audioName}>
        {b.title}
      </T>
      {b.doctorId ? (
        <T size={14} color={colors.onDeep}>
          {tx(specialityOf(doctorOf(b.doctorId).speciality).doctor)}
        </T>
      ) : null}
      <T size={30} weight={700} color={colors.white}>
        {time}
      </T>
      <T color={colors.onDeep}>{tx('15-minute audio consultation, demo')}</T>
      {b.shared?.length ? (
        <View style={styles.audioShared}>
          <FileText size={20} color={colors.white} />
          <T weight={600} color={colors.white} style={styles.fill}>
            {b.shared.length === 1 ? tx('1 record shared') : tx('{{n}} records shared', { n: b.shared.length })}
          </T>
        </View>
      ) : null}
      <Row gap={22} style={styles.audioBar}>
        <CallButton
          background={colors.primary}
          icon={muted ? MicOff : Mic}
          label={muted ? tx('Unmute') : tx('Mute')}
          onPress={() => setMuted(!muted)}
        />
        <CallButton background={colors.red} icon={Phone} label={tx('End call')} onPress={finish} />
        <CallButton
          background={colors.primary}
          icon={MessageSquare}
          label={tx('Chat')}
          onPress={() => nav.navigate('ChatConsult', { id: b.id })}
        />
      </Row>
    </View>
  );
}

// ---------------------------------------------------------------- chat

type Message = { text: string; time: string; mine: boolean };
export function ChatConsultScreen({ route }: ScreenProps<'ChatConsult'>) {
  const nav = useNav();
  const tx = useTx();
  const insets = useSafeAreaInsets();
  const { demo } = useDemo();
  const { session } = useSession();
  const b = demo.bookings.find(x => x.id === route.params.id);
  const [text, setText] = useState('');
  const [messages, setMessages] = useState<Message[]>([
    {
      text: tx('Hello {{name}}. I have seen your records. When does the problem come?', {
        name: session.profile?.name.split(' ')[0] ?? '',
      }),
      time: '5:31 pm',
      mine: false,
    },
    { text: tx('Mostly while climbing stairs. It goes away when I rest.'), time: '5:32 pm', mine: true },
    { text: tx('Any sweating, or pain in the left arm?'), time: '5:33 pm', mine: false },
  ]);
  const scroll = useRef<ScrollViewInstance>(null);
  const finish = useFinish(route.params.id);
  const reply = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(reply.current), []);
  if (!b) {
    return <Missing />;
  }
  const send = () => {
    const body = text.trim();
    if (!body) {
      return;
    }
    setMessages(m => [...m, { text: body, time: tx('Now'), mine: true }]);
    setText('');
    clearTimeout(reply.current);
    reply.current = setTimeout(
      () => setMessages(m => [...m, { text: tx('Thank you. This is a sample reply, not medical advice.'), time: tx('Now'), mine: false }]),
      1500,
    );
  };
  return (
    <KeyboardAvoidingView behavior="padding" style={styles.page}>
      <PageBar />
      <View style={[styles.chatTop, { paddingTop: insets.top }]}>
        <IconButton icon={ArrowLeft} label={tx('Back')} onPress={nav.goBack} />
        <Face photo={b.photo} name={b.title} box={36} round />
        <View style={styles.fill}>
          <T size={14} weight={700} accessibilityRole="header">
            {b.title}
          </T>
          <T size={11.5} color={colors.good}>
            {tx('Online. Sample chat')}
          </T>
        </View>
        {b.mode === 'chat' && b.status === 'confirmed' ? <Button small kind="softDanger" title={tx('End visit')} onPress={finish} /> : null}
      </View>
      <ScrollView
        ref={scroll}
        contentContainerStyle={styles.chat}
        onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })}>
        {messages.map((m, i) => (
          <View key={i} style={[styles.bubble, m.mine && styles.mine]}>
            <T size={13.5}>{m.text}</T>
            <T size={11} color={colors.sub} style={styles.right}>
              {m.time}
            </T>
          </View>
        ))}
        <Card style={styles.advice}>
          <Row>
            <ServiceImage name="lab" box={42} />
            <View style={styles.fill}>
              <T weight={700}>{tx('Test advised: Lipid profile')}</T>
              <T size={12} color={colors.sub}>
                {tx('Fast for 10 hours')}
              </T>
            </View>
          </Row>
          <Button small title={tx('Book this test')} onPress={() => nav.navigate('TestDetail', { id: 'lipid' })} />
        </Card>
      </ScrollView>
      <View style={[styles.chatBar, { paddingBottom: Math.max(insets.bottom, 10) }]}>
        <IconButton icon={Plus} label={tx('Attach file')} background={colors.bg} onPress={() => demoOnly('sending files in chat')} />
        <TextInput
          value={text}
          onChangeText={setText}
          onSubmitEditing={send}
          placeholder={tx('Write a message')}
          accessibilityLabel={tx('Message')}
          placeholderTextColor={colors.sub}
          style={styles.chatInput}
        />
        <IconButton round icon={Navigation} label={tx('Send')} color={colors.white} background={colors.primary} onPress={send} />
      </View>
    </KeyboardAvoidingView>
  );
}

// ---------------------------------------------------------------- home visit

export function HomeVisitTrackingScreen({ route }: ScreenProps<'HomeVisitTracking'>) {
  const nav = useNav();
  const tx = useTx();
  const { demo, set } = useDemo();
  const finish = useFinish(route.params.id);
  const b = demo.bookings.find(x => x.id === route.params.id);
  if (!b) {
    return <Missing />;
  }
  const started = b.step >= 3;
  const d = doctorOf(b.doctorId!);
  return (
    <MapScreen
      map={
        <SampleMap height={330} route={ROUTE}>
          <View style={styles.marker}>
            <Face photo={b.photo} name={b.title} box={44} round />
          </View>
        </SampleMap>
      }>
      <Panel>
        <Section>
          <Row>
            <View style={styles.fill}>
              <T size={18} weight={800} accessibilityRole="header">
                {started ? tx('Visit in progress') : tx('Doctor arrives in 14 minutes')}
              </T>
              <T size={12.5} color={colors.sub}>{`${tx('Home visit')}, ${tx(dayLabel(b.day))}, ${b.time}`}</T>
            </View>
            <Tag tone={started ? 'ok' : 'info'} text={started ? tx('Started') : tx('On the way')} />
          </Row>
        </Section>
        <Section>
          <Row>
            <Face photo={b.photo} name={b.title} box={50} />
            <View style={styles.fill}>
              <T size={14} weight={700}>
                {b.title}
              </T>
              <T size={12} color={colors.sub}>{`${tx(specialityOf(d.speciality).doctor)}, ${d.degree}`}</T>
              <Row gap={6}>
                <Rating value={d.rating} />
                <T size={12} weight={600} color={colors.good}>
                  {tx('Registration verified')}
                </T>
              </Row>
            </View>
            <IconButton
              icon={MessageSquare}
              label={tx('Chat')}
              color={colors.link}
              background={colors.tint}
              onPress={() => nav.navigate('ChatConsult', { id: b.id })}
            />
            <IconButton
              icon={Phone}
              label={tx('Call')}
              color={colors.white}
              background={colors.primary}
              onPress={() => demoOnly('calling the doctor')}
            />
          </Row>
        </Section>
        <Section>
          <Row>
            <View style={styles.fill}>
              <T weight={700}>{tx('Visit start code')}</T>
              <T size={12} color={colors.sub}>
                {started ? tx('Used') : tx('Share when the doctor arrives')}
              </T>
            </View>
            {started ? <Tag tone="plain" text={tx('Done')} /> : <Code value={b.code} box={34} />}
          </Row>
          <Divider />
          <Row>
            <View style={styles.fill}>
              <T weight={700}>{tx('Visit end code')}</T>
              <T size={12} color={colors.sub}>
                {started ? tx('Share when the visit is over') : tx('Shown after the visit starts')}
              </T>
            </View>
            {started ? <Code value={b.endCode ?? b.code} box={34} /> : <Tag tone="plain" text={tx('Locked')} />}
          </Row>
        </Section>
        <Section>
          <Item
            first
            left={<IconBox icon={ShieldCheck} tone="bad" />}
            title={tx('Report an issue or misconduct')}
            onPress={() => nav.navigate('RaiseIssue', { id: b.id })}
          />
        </Section>
      </Panel>
      {b.status === 'confirmed' ? (
        <DemoNext
          title={started ? tx('End visit') : tx('Doctor arrived')}
          onPress={started ? finish : () => set(s => changeBooking(s, b.id, { step: 3 }))}
        />
      ) : null}
    </MapScreen>
  );
}

// ---------------------------------------------------------------- clinic visit

export function ClinicCheckinScreen({ route }: ScreenProps<'ClinicCheckin'>) {
  const nav = useNav();
  const tx = useTx();
  const { demo } = useDemo();
  const finish = useFinish(route.params.id);
  const b = demo.bookings.find(x => x.id === route.params.id);
  if (!b) {
    return <Missing />;
  }
  const place = b.doctorId ? doctorOf(b.doctorId).place : '';
  return (
    <Screen
      title={tx('Clinic visit')}
      subtitle={`${tx(dayLabel(b.day))}, ${b.time}`}
      right={<IconButton icon={Phone} color={colors.link} label={tx('Call clinic')} onPress={() => demoOnly('calling the clinic')} />}
      footer={
        <BottomBar>
          <Button kind="outline" style={styles.fill} title={tx('Reschedule')} onPress={() => nav.navigate('Reschedule', { id: b.id })} />
          <Button kind="outline" style={styles.fill} title={tx('Cancel')} onPress={() => nav.navigate('CancelBooking', { id: b.id })} />
        </BottomBar>
      }>
      <Section>
        <Row>
          <Face photo={b.photo} name={b.title} box={54} />
          <View style={styles.fill}>
            <T size={14} weight={700}>
              {b.title}
            </T>
            <T size={12.5} color={colors.sub}>{`${place}, KARELIBAUG`}</T>
            <T size={12.5} color={colors.sub}>
              {tx('For {{name}}', { name: tx(b.patient) })}
            </T>
          </View>
          <Tag text={tx('Confirmed')} />
        </Row>
      </Section>
      <Section style={styles.checkin}>
        <T size={13.5} weight={600} color={colors.sub}>
          {tx('Show this code at reception')}
        </T>
        <Code value={b.code} box={58} />
        <T size={14} weight={700}>
          {b.time}
        </T>
      </Section>
      <Section>
        <SectionTitle title={tx('Getting there')} />
        <View style={styles.mapCard}>
          <SampleMap height={140} pin={[195, 160]} />
        </View>
        <Button kind="soft" icon={Navigation} title={tx('Directions')} onPress={openMap} />
        <CabLinks />
      </Section>
      {b.status === 'confirmed' ? <DemoNext title={tx('Visit finished')} onPress={finish} /> : null}
    </Screen>
  );
}

// ---------------------------------------------------------------- prescription

export function PrescriptionScreen({ route }: ScreenProps<'Prescription'>) {
  const nav = useNav();
  const tx = useTx();
  const { demo, set } = useDemo();
  const { session } = useSession();
  const b: Booking | undefined = demo.bookings.find(x => x.id === route.params?.id);
  const doctor = b?.title ?? 'DR. MEERA SHAH';
  const day = b?.day && b.day < isoDay() ? b.day : b ? isoDay() : isoDay(-10);
  const profile = session.profile;
  const patient =
    !b || b.patient === 'Myself' ? `${profile?.name ?? ''}${profile ? `, ${ageOn(profile.dob)}, ${tx(profile.gender)}` : ''}` : b.patient;
  const order = () => {
    set(d => ({ ...d, rx: { title: `Prescription by ${doctor}` } }));
    nav.navigate('PharmacyQuotes');
  };
  const rows: [string, string][] = [
    ['TELMISARTAN 40 MG', '1 tablet, morning after food'],
    ['METFORMIN 500 MG', '1 tablet, morning and night'],
    ['ATORVASTATIN 10 MG', '1 tablet at night'],
  ];
  return (
    <Screen
      title={tx('Prescription')}
      subtitle={longDate(day)}
      right={<IconButton icon={ShareIcon} label={tx('Share')} onPress={() => nav.navigate('ShareRecord')} />}
      footer={
        <BottomBar>
          {b && b.rating === undefined ? (
            <Button kind="outline" title={tx('Rate visit')} onPress={() => nav.navigate('RateVisit', { id: b.id })} />
          ) : (
            <Button kind="outline" title={tx('Save PDF')} onPress={() => demoOnly('the PDF')} />
          )}
          <Button style={styles.fill} title={tx('Order medicines')} onPress={order} />
        </BottomBar>
      }>
      <Section>
        <Row>
          <Face photo={b ? b.photo : 'priya'} name={doctor} box={46} />
          <View style={styles.fill}>
            <T size={14} weight={700}>
              {doctor}
            </T>
            <T size={12} color={colors.sub}>
              {tx('Reg. no. G-00000, sample')}
            </T>
          </View>
          <Tag text={tx('Saved in locker')} />
        </Row>
        <Divider />
        <KV k={tx('Patient')} v={patient} />
        <KV k={tx('Reason')} v={b?.reason ?? tx('Raised blood pressure')} />
      </Section>
      <Section>
        <SectionTitle title={tx('Medicines')} />
        <View>
          {rows.map(([name, how], i) => (
            <Item
              key={name}
              first={i === 0}
              left={<ServiceImage name="medicines" box={42} />}
              title={name}
              text={tx(how)}
              right={
                <T size={12} weight={600} color={colors.link}>
                  {tx('{{n}} days', { n: 30 })}
                </T>
              }
            />
          ))}
        </View>
      </Section>
      <Section>
        <SectionTitle title={tx('Tests advised')} />
        <Item
          first
          left={<ServiceImage name="lab" box={42} />}
          title={tx('Lipid profile')}
          text={tx('Fast for 10 hours')}
          right={<Button small kind="outline" title={tx('Book')} onPress={() => nav.navigate('TestDetail', { id: 'lipid' })} />}
        />
      </Section>
      <Section>
        <SectionTitle title={tx('Advice')} />
        <T>{tx('Walk 30 minutes daily. Reduce salt. Check BP every morning and note it.')}</T>
        <KV k={tx('Next visit')} v={longDate(isoDay(31))} strong />
      </Section>
      <Note tone="warn" style={styles.note} text={tx('Sample prescription for the demo. Do not follow it.')} />
    </Screen>
  );
}

// ---------------------------------------------------------------- rating

export function RateVisitScreen({ route }: ScreenProps<'RateVisit'>) {
  const nav = useNav();
  const tx = useTx();
  const { demo, set } = useDemo();
  const b = demo.bookings.find(x => x.id === route.params.id);
  const [stars, setStars] = useState(0);
  const [text, setText] = useState('');
  if (!b) {
    return <Missing />;
  }
  const home = () => nav.popTo('Main', { screen: 'home' });
  return (
    <Screen
      title={tx('Rate and review')}
      right={
        <View style={styles.skip}>
          <LinkText title={tx('Skip')} onPress={home} />
        </View>
      }
      footer={
        <BottomBar>
          <Button
            disabled={!stars}
            style={styles.fill}
            title={stars ? tx('Send rating') : tx('Tap the stars to rate')}
            onPress={() => {
              set(d => changeBooking(d, b.id, { rating: stars }));
              notify(tx('Thank you for your rating'));
              home();
            }}
          />
        </BottomBar>
      }>
      <Section style={styles.hero}>
        {b.image ? <ServiceImage name={b.image} box={84} /> : <Face photo={b.photo} name={b.title} box={84} round />}
        <T size={18} weight={800} style={styles.center} accessibilityRole="header">
          {tx('How was it with {{name}}?', { name: b.title })}
        </T>
        <Row gap={2}>
          {[1, 2, 3, 4, 5].map(n => (
            <Pressable
              key={n}
              onPress={() => setStars(n)}
              accessibilityRole="button"
              accessibilityLabel={tx('{{n}} stars', { n })}
              accessibilityState={{ selected: n === stars }}
              style={styles.star}>
              <Star size={36} color={n <= stars ? '#F0A81C' : '#C9D5D8'} fill={n <= stars ? '#F0A81C' : '#EEF2F3'} />
            </Pressable>
          ))}
        </Row>
      </Section>
      <Section>
        <Field
          multiline
          label={tx('Add a comment, optional')}
          placeholder={tx('Help others choose')}
          value={text}
          onChangeText={setText}
          maxLength={500}
        />
      </Section>
    </Screen>
  );
}

const styles = themed(() => ({
  page: { flex: 1, backgroundColor: colors.bg },
  fill: { flex: 1, minWidth: 0 },
  lines: { flex: 1, minWidth: 0, gap: 3 },
  top: { alignItems: 'flex-start' },
  center: { textAlign: 'center' },
  right: { textAlign: 'right' },
  between: { justifyContent: 'space-between' },
  pad: { padding: space.gutter, gap: 10 },
  scroll: { gap: space.section, paddingBottom: 16 },
  note: { marginHorizontal: space.gutter, marginBottom: 12 },
  count: { paddingHorizontal: space.gutter, paddingTop: 10, paddingBottom: 2 },
  searchRow: { backgroundColor: colors.surface, paddingHorizontal: space.gutter, paddingTop: 9 },
  more: { marginHorizontal: space.gutter, marginBottom: 14 },
  special: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 8, paddingVertical: 9, minHeight: 68 },
  stats: { backgroundColor: colors.bg, borderRadius: radius.md, paddingVertical: 9 },
  stat: { flex: 1, alignItems: 'center', gap: 1 },
  modeSlot: { minHeight: 54 },
  band: { gap: 8 },
  done: { backgroundColor: colors.green, alignItems: 'center', gap: 3, paddingBottom: 20, paddingHorizontal: space.gutter },
  doneTick: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  action: { flex: 1, alignItems: 'center', gap: 5, minHeight: 60 },
  hero: { alignItems: 'center', paddingVertical: 22, gap: 8 },
  call: { flex: 1, backgroundColor: '#0B1A1E', justifyContent: 'space-between' },
  callPhoto: { ...StyleSheet.absoluteFill, width: '100%', height: '100%' },
  callTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingBottom: 12,
    backgroundColor: 'rgba(8,28,33,0.72)',
  },
  signal: { backgroundColor: colors.green, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4 },
  self: {
    position: 'absolute',
    right: 14,
    width: 96,
    height: 128,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: colors.white,
    backgroundColor: '#35525A',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  callBar: {
    backgroundColor: 'rgba(8,28,33,0.88)',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 18,
    paddingTop: 16,
    gap: 14,
  },
  audio: { flex: 1, backgroundColor: colors.deep, alignItems: 'center', paddingHorizontal: 20, gap: 6 },
  audioName: { marginTop: 14 },
  audioShared: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    alignSelf: 'stretch',
    marginTop: 26,
    backgroundColor: colors.primary,
    borderRadius: 14,
    padding: 14,
  },
  audioBar: { marginTop: 'auto' },
  chatTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
    paddingHorizontal: 4,
    paddingBottom: 6,
    paddingRight: 12,
  },
  chat: { padding: space.gutter, gap: 9 },
  bubble: {
    alignSelf: 'flex-start',
    maxWidth: '78%',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 14,
    borderBottomLeftRadius: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  mine: {
    alignSelf: 'flex-end',
    backgroundColor: colors.tint,
    borderColor: colors.tintLine,
    borderBottomLeftRadius: 14,
    borderBottomRightRadius: 4,
  },
  advice: { width: '80%' },
  chatBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingHorizontal: 12,
    paddingTop: 10,
  },
  chatInput: {
    flex: 1,
    minHeight: 44,
    borderWidth: 1,
    borderColor: colors.field,
    borderRadius: 22,
    paddingHorizontal: 16,
    fontFamily: font[400],
    fontSize: 14,
    color: colors.ink,
  },
  marker: { position: 'absolute', left: '24%', top: 118, borderWidth: 3, borderColor: colors.white, borderRadius: 26, elevation: 4 },
  checkin: { alignItems: 'center', gap: 12, paddingVertical: 22 },
  mapCard: { borderRadius: radius.lg, overflow: 'hidden' },
  star: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  skip: { paddingHorizontal: 12 },
}));
