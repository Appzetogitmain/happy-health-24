import React, { useEffect, useState } from 'react';
import { Pressable, Share, View } from 'react-native';
import {
  CalendarDays,
  Check,
  ChevronDown,
  Clock,
  FileText,
  House,
  MessageSquare,
  Navigation,
  Phone,
  Share as ShareIcon,
  ShoppingCart,
} from '@shared/icons';
import { colors, space, themed } from '@shared/theme';
import {
  BottomBar,
  Button,
  Divider,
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
  type Tone,
} from '@shared/components/ui';
import {
  Card,
  Code,
  Empty,
  Grid,
  IconBox,
  Item,
  KV,
  LinkText,
  Panel,
  PayBar,
  Rail,
  SearchBox,
  SearchStrip,
  Slot,
  Steps,
  Total,
  Was,
} from '@shared/components/blocks';
import { ROUTE, SampleMap } from '@shared/components/SampleMap';
import { notify } from '@shared/components/Toast';
import { useTx } from '@shared/i18n';
import { DayPicker, DemoNext, demoOnly, MapScreen, Missing, Screen } from '../components/Screen';
import { useBeneficiary } from '../components/Beneficiary';
import { CabLinks, openMap } from '../components/Places';
import { labOf, labs, labSections, labTimes, testOf, tests, type LabTest } from '../data/catalog';
import { fetchCatalog, fetchOfferings, isUserApiConfigured, type LiveOffering } from '../lib/api';
import { LiveBookingSheet } from '../components/LiveBookingSheet';
import { useNav, type ScreenProps } from '../navigation/routes';
import { changeBooking, useDemo, type BillLine, type Demo, type HealthRecord } from '../store/demo';
import { useSession } from '../store/session';
import { ageOn, dayLabel, inr, isoDay, longDate } from '../utils/format';
import { PayOptions, type PayId } from './DoctorArea';

const toggleTest = (d: Demo, id: string): Demo => ({
  ...d,
  labCart: d.labCart.includes(id) ? d.labCart.filter(x => x !== id) : [...d.labCart, id],
});
const labTotal = (ids: string[], factor = 1) => ids.reduce((n, id) => n + Math.round(testOf(id).price * factor), 0);
const off = (t: LabTest) => Math.round((1 - t.price / t.mrp) * 100);

function AddTest({ id }: { id: string }) {
  const tx = useTx();
  const { demo, set } = useDemo();
  const on = demo.labCart.includes(id);
  return (
    <Button
      small
      kind={on ? 'soft' : 'outline'}
      icon={on ? Check : undefined}
      title={on ? tx('Added') : tx('Add')}
      onPress={() => set(d => toggleTest(d, id))}
      style={styles.add}
    />
  );
}

export function LabHomeScreen() {
  const nav = useNav();
  const tx = useTx();
  const { demo } = useDemo();
  const isServer = isUserApiConfigured();
  const [text, setText] = useState('');
  const [open, setOpen] = useState<string[]>(['pathology']);
  const [liveTests, setLiveTests] = useState<Array<{ id: string; name: string; description: string }>>([]);
  const [liveOfferings, setLiveOfferings] = useState<LiveOffering[]>([]);
  const [selectedOffering, setSelectedOffering] = useState<LiveOffering | null>(null);
  const [loading, setLoading] = useState(isServer);

  useEffect(() => {
    if (!isServer) return;
    Promise.all([fetchCatalog('laboratory'), fetchOfferings('laboratory')])
      .then(([cat, off]) => {
        setLiveTests(cat.items);
        setLiveOfferings(off.items);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [isServer]);

  if (isServer) {
    const q = text.trim().toLowerCase();
    const testsShown = q ? liveTests.filter(t => `${t.name} ${t.description}`.toLowerCase().includes(q)) : liveTests;
    return (
      <Screen
        title={tx('Lab tests')}
        top={<SearchBox value={text} onChange={setText} placeholder={tx('Search lab tests')} />}>
        <Section>
          <SectionTitle title={tx('Available lab offerings')} />
          {loading ? (
            <T color={colors.sub}>{tx('Loading lab tests...')}</T>
          ) : liveOfferings.length === 0 ? (
            <Empty
              image="lab"
              title={tx('No labs live yet')}
              text={tx('Once laboratories are approved on the server, prices and slots will appear here.')}
            />
          ) : (
            liveOfferings.map((o, i) => (
              <Item
                key={o.id}
                first={i === 0}
                title={o.title}
                text={`${o.orgDisplayName ?? tx('Approved lab')} · ₹${Math.round(o.priceMinor / 100)}${o.availableSlotsCount !== null ? ` · ${o.availableSlotsCount} slots` : ''}`}
                right={<T weight={700} color={colors.link}>{tx('Book')}</T>}
                onPress={() => setSelectedOffering(o)}
              />
            ))
          )}
        </Section>
        {testsShown.length > 0 ? (
          <Section>
            <SectionTitle title={tx('Test catalog')} />
            {testsShown.map((t, i) => (
              <Item key={t.id} first={i === 0} title={t.name} text={t.description} />
            ))}
          </Section>
        ) : null}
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

  const q = text.trim().toLowerCase();
  const found = q ? tests.filter(t => `${t.name} ${t.about} ${t.includes.join(' ')}`.toLowerCase().includes(q)) : [];
  const foundLabs = q ? labs.filter(l => l.name.toLowerCase().includes(q)) : [];
  const cart = demo.labCart;
  const row = (t: LabTest, i: number) => (
    <Item
      key={t.id}
      first={i === 0}
      title={`${tx(t.name)}  ${inr(t.price)}`}
      text={`${tx(t.before)}. ${tx('Report in {{n}} hours', { n: t.hours })}`}
      right={<AddTest id={t.id} />}
      onPress={() => nav.navigate('TestDetail', { id: t.id })}
    />
  );
  return (
    <Screen
      title={tx('Laboratory')}
      subtitle={tx('Sample from home or at the lab')}
      right={
        <IconButton
          icon={ShoppingCart}
          label={tx('Cart')}
          onPress={() => (cart.length ? nav.navigate('LabChoose') : notify(tx('Add a test first')))}
        />
      }
      top={
        <SearchStrip>
          <SearchBox value={text} onChange={setText} placeholder={tx('Search tests, packages or labs')} />
        </SearchStrip>
      }
      footer={
        cart.length ? (
          <PayBar
            amount={tx(cart.length === 1 ? '1 test, {{total}}' : '{{n}} tests, {{total}}', { n: cart.length, total: inr(labTotal(cart)) })}
            button={tx('Choose lab and slot')}
            onPress={() => nav.navigate('LabChoose')}
          />
        ) : undefined
      }>
      {q ? (
        <Section>
          <SectionTitle title={tx('Results')} />
          <View>
            {foundLabs.map((l, i) => (
              <Item
                key={l.id}
                first={i === 0}
                left={<ServiceImage name="lab" box={42} />}
                title={l.name}
                text={`${l.km} km. ${tx('NABL accredited')}`}
                right={<Rating value={l.rating} />}
              />
            ))}
            {found.map((t, i) => row(t, i + foundLabs.length))}
            {found.length || foundLabs.length ? null : <T color={colors.sub}>{tx('No test matches. Try another word.')}</T>}
          </View>
        </Section>
      ) : (
        <>
          <Section>
            <SectionTitle title={tx('Health packages')} />
            <Rail>
              {tests
                .filter(t => t.package)
                .map(t => (
                  <Card key={t.id} style={styles.package} onPress={() => nav.navigate('TestDetail', { id: t.id })}>
                    <Row>
                      <View style={styles.fill}>
                        <ServiceImage name={t.image} box={48} />
                      </View>
                      <Tag text={tx('{{n}}% off', { n: off(t) })} />
                    </Row>
                    <T weight={700} numberOfLines={2}>
                      {tx(t.name)}
                    </T>
                    <T size={12} color={colors.sub}>
                      {tx(t.before)}
                    </T>
                    <Row gap={6}>
                      <T size={15} weight={800}>
                        {inr(t.price)}
                      </T>
                      <Was text={inr(t.mrp)} />
                    </Row>
                    <AddTest id={t.id} />
                  </Card>
                ))}
            </Rail>
          </Section>
          {labSections.map(s => {
            const on = open.includes(s.id);
            return (
              <Section key={s.id}>
                <Pressable
                  onPress={() => setOpen(on ? open.filter(x => x !== s.id) : [...open, s.id])}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: on }}
                  accessibilityLabel={tx(s.title)}>
                  <Row>
                    <ServiceImage name={s.image} box={44} />
                    <View style={styles.fill}>
                      <T size={14.5} weight={700}>
                        {tx(s.title)}
                      </T>
                      <T size={12} color={colors.sub}>
                        {tx('{{n}} tests', { n: s.groups.reduce((n, g) => n + g.tests.length, 0) })}
                      </T>
                    </View>
                    <View style={on && styles.flipped}>
                      <ChevronDown size={20} color={colors.sub} />
                    </View>
                  </Row>
                </Pressable>
                {on
                  ? s.groups.map(g => (
                      <View key={g.title}>
                        <T size={12.5} weight={700} color={colors.link} style={styles.group}>
                          {tx(g.title)}
                        </T>
                        {g.tests.map((t, i) => row(testOf(t[0]), i))}
                      </View>
                    ))
                  : null}
              </Section>
            );
          })}
        </>
      )}
    </Screen>
  );
}

export function TestDetailScreen({ route }: ScreenProps<'TestDetail'>) {
  const nav = useNav();
  const tx = useTx();
  const { demo, set } = useDemo();
  const t = testOf(route.params.id);
  const choose = () => {
    if (!demo.labCart.includes(t.id)) {
      set(d => toggleTest(d, t.id));
    }
    nav.navigate('LabChoose');
  };
  return (
    <Screen
      title={tx(t.name)}
      right={
        <IconButton
          icon={ShareIcon}
          label={tx('Share')}
          onPress={() => Share.share({ message: `${t.name}, ${inr(t.price)}. Happy Health 24` }).catch(() => {})}
        />
      }
      footer={<PayBar amount={inr(t.price)} button={tx('Choose lab')} onPress={choose} />}>
      <Section>
        <Row gap={12}>
          <ServiceImage name={t.image} box={74} />
          <View style={styles.lines}>
            <T size={18} weight={800} accessibilityRole="header">
              {tx(t.name)}
            </T>
            <T size={12.5} color={colors.sub}>
              {tx(t.about)}
            </T>
            <Row gap={7}>
              <T size={18} weight={800}>
                {inr(t.price)}
              </T>
              <Was text={inr(t.mrp)} />
              <Tag text={tx('{{n}}% off', { n: off(t) })} />
            </Row>
          </View>
        </Row>
      </Section>
      <Section>
        <SectionTitle title={tx('Before the test')} />
        <View>
          <Item
            first
            left={<IconBox icon={Clock} tone={t.fast ? 'warn' : 'ok'} />}
            title={tx(t.before)}
            text={t.fast ? tx('Water is allowed') : tx('Eat and drink as usual')}
          />
          <Item
            left={<IconBox icon={FileText} />}
            title={tx('Sample: {{kind}}', { kind: tx(t.sample) })}
            text={tx('Collected at home or at the lab')}
          />
          <Item
            left={<IconBox icon={CalendarDays} />}
            title={tx('Report in {{n}} hours', { n: t.hours })}
            text={tx('Saved in your Health Locker')}
          />
        </View>
      </Section>
      <Section>
        <SectionTitle title={t.includes.length === 1 ? tx('Includes 1 check') : tx('Includes {{n}} checks', { n: t.includes.length })} />
        <Grid n={2} rowGap={9}>
          {t.includes.map(n => (
            <Row key={n} gap={6}>
              <Check size={14} color={colors.good} strokeWidth={3} />
              <T size={12.5} style={styles.fill}>
                {tx(n)}
              </T>
            </Row>
          ))}
        </Grid>
      </Section>
    </Screen>
  );
}

export function LabChooseScreen() {
  const nav = useNav();
  const tx = useTx();
  const { demo } = useDemo();
  const [atHome, setAtHome] = useState(true);
  const [labId, setLabId] = useState('citypath');
  const [day, setDay] = useState(isoDay(1));
  const [time, setTime] = useState(labTimes[1]!);
  const ids = demo.labCart;
  const lab = labOf(labId);
  const fast = ids.some(id => testOf(id).fast > 0);
  return (
    <Screen
      title={tx('Lab and time')}
      subtitle={ids.map(id => tx(testOf(id).name)).join(', ')}
      footer={
        <PayBar
          amount={inr(labTotal(ids, lab.factor))}
          text={`${tx(dayLabel(day))}, ${time}`}
          button={tx('Review')}
          disabled={!ids.length}
          onPress={() => nav.navigate('LabCheckout', { tests: ids, labId, atHome, day, time })}
        />
      }>
      <Section>
        <Row gap={8}>
          <Slot title={tx('Sample from home')} on={atHome} onPress={() => setAtHome(true)} style={styles.fill} />
          <Slot title={tx('Visit the lab')} on={!atHome} onPress={() => setAtHome(false)} style={styles.fill} />
        </Row>
      </Section>
      <View style={styles.list}>
        {labs.map(l => {
          const on = l.id === labId;
          return (
            <Card key={l.id} on={on}>
              <Row>
                <ServiceImage name="lab" box={48} />
                <View style={styles.lines}>
                  <Row gap={6}>
                    <T size={14} weight={700} style={styles.fill}>
                      {l.name}
                    </T>
                    <Rating value={l.rating} />
                  </Row>
                  <T size={12} color={colors.sub}>{`${l.km} km. ${tx(l.text)}`}</T>
                  <View style={styles.start}>
                    <Tag text={tx('NABL accredited')} />
                  </View>
                </View>
              </Row>
              <Divider />
              <Row>
                <T size={16} weight={800} style={styles.fill}>
                  {inr(labTotal(ids, l.factor))}
                </T>
                <Button
                  small
                  kind={on ? 'soft' : 'outline'}
                  icon={on ? Check : undefined}
                  title={on ? tx('Selected') : tx('Select')}
                  onPress={() => setLabId(l.id)}
                />
              </Row>
            </Card>
          );
        })}
      </View>
      <Section>
        <SectionTitle title={atHome ? tx('Collection time') : tx('Visit time')} />
        <DayPicker value={day} onChange={setDay} from={1} />
        <Grid n={2}>
          {labTimes.map(x => (
            <Slot key={x} title={x} on={x === time} onPress={() => setTime(x)} />
          ))}
        </Grid>
        {fast ? (
          <T size={12.5} weight={600} color={colors.amber}>
            {tx('Fasting needed. Stop eating by 9:00 pm the evening before.')}
          </T>
        ) : null}
      </Section>
    </Screen>
  );
}

export function LabCheckoutScreen({ route }: ScreenProps<'LabCheckout'>) {
  const nav = useNav();
  const tx = useTx();
  const { tests: ids, labId, atHome, day, time } = route.params;
  const { demo, set, book } = useDemo();
  const who = useBeneficiary();
  const [pay, setPay] = useState<PayId>('UPI');
  const lab = labOf(labId);
  const address = demo.addresses.find(a => a.id === demo.addressId);
  const bill: BillLine[] = ids.map(id => [testOf(id).name, Math.round(testOf(id).price * lab.factor)] as const);
  const total = labTotal(ids, lab.factor);
  const submit = () => {
    if (!who.check()) {
      notify(tx('Fill in who it is for'));
      return;
    }
    const b = book({
      kind: 'lab',
      title: lab.name,
      text: ids.length === 1 ? testOf(ids[0]!).name : `${ids.length} tests`,
      image: 'lab',
      day,
      time,
      ...who.booking,
      bill,
      pay,
      items: ids,
      mode: atHome ? undefined : 'clinic',
    });
    set(d => ({ ...d, labCart: [] }));
    nav.popTo('Main');
    nav.navigate('LabTracking', { id: b.id });
  };
  return (
    <Screen
      title={tx('Review and pay')}
      footer={
        <BottomBar>
          <Button
            style={styles.fill}
            disabled={atHome && !address}
            title={atHome && !address ? tx('Add an address') : tx('Pay {{amount}}', { amount: inr(total) })}
            onPress={submit}
          />
        </BottomBar>
      }>
      <Section>
        <Row>
          <ServiceImage name="lab" box={54} />
          <View style={styles.fill}>
            <T size={14} weight={700}>
              {ids.map(id => tx(testOf(id).name)).join(', ')}
            </T>
            <T size={12.5} color={colors.sub}>
              {lab.name}
            </T>
            <T size={12.5} weight={600}>{`${tx(dayLabel(day))}, ${time}`}</T>
          </View>
          <LinkText title={tx('Change')} onPress={nav.goBack} />
        </Row>
      </Section>
      {who.view}
      <Section>
        {atHome ? (
          <Item
            first
            left={<IconBox icon={House} />}
            title={address?.line ?? tx('No address')}
            text={address ? (address.lift ? tx('Lift available') : tx('No lift')) : undefined}
            right={<LinkText title={tx('Change')} onPress={() => nav.navigate('AddressPicker')} />}
          />
        ) : (
          <Item first left={<IconBox icon={House} />} title={lab.name} text={tx('{{km}} km away', { km: lab.km })} />
        )}
      </Section>
      <Section>
        <SectionTitle title={tx('Bill details')} />
        {bill.map(([k, v]) => (
          <KV key={k} k={tx(k)} v={inr(v)} />
        ))}
        <Divider />
        <Total k={tx('To pay')} v={inr(total)} />
      </Section>
      <PayOptions options={['UPI', 'Card', 'Net banking', 'Wallet']} value={pay} onChange={setPay} />
    </Screen>
  );
}

export function LabTrackingScreen({ route }: ScreenProps<'LabTracking'>) {
  const nav = useNav();
  const tx = useTx();
  const { demo, set } = useDemo();
  const b = demo.bookings.find(x => x.id === route.params.id);
  if (!b) {
    return <Missing />;
  }
  const atLab = b.mode === 'clinic';
  const done = b.status === 'completed';
  const heads = atLab
    ? ['Visit booked', 'You are at the lab', 'Sample collected', 'Testing at the lab', 'Report is ready']
    : ['Collection booked', 'Arriving in 9 minutes', 'Sample collected', 'Testing at the lab', 'Report is ready'];
  const names = [
    'Booking confirmed',
    atLab ? 'Checked in at the lab' : 'On the way',
    'Sample collected',
    'Received at lab',
    'Report ready',
  ];
  const nexts = [atLab ? 'Check in' : 'Set off', 'Sample taken', 'Reached lab', 'Report ready'];
  const advance = () =>
    set(d => {
      if (b.step < 4) {
        return changeBooking(d, b.id, { step: b.step + 1 });
      }
      const record: HealthRecord = {
        id: `rep-${b.id}`,
        type: 'report',
        title: b.text,
        from: b.title,
        day: isoDay(),
        patient: b.patient,
        image: 'lab',
        open: 'LabReport',
      };
      return { ...changeBooking(d, b.id, { step: 5, status: 'completed' }), records: [record, ...d.records] };
    });
  return (
    <MapScreen
      map={
        <SampleMap height={290} route={ROUTE}>
          {b.step === 2 && !atLab ? (
            <View style={styles.marker}>
              <Photo name="kavya" width={44} height={44} round />
            </View>
          ) : null}
        </SampleMap>
      }
      footer={
        done ? (
          <BottomBar>
            <Button kind="outline" style={styles.fill} title={tx('Rate lab')} onPress={() => nav.navigate('RateVisit', { id: b.id })} />
            <Button style={styles.fill} title={tx('View report')} onPress={() => nav.navigate('LabReport', { title: b.text })} />
          </BottomBar>
        ) : undefined
      }>
      <Panel>
        <Section>
          <Row>
            <View style={styles.fill}>
              <T size={19} weight={800} accessibilityRole="header">
                {tx(heads[b.step - 1]!)}
              </T>
              <T size={12.5} color={colors.sub}>{`${tx(b.text)}, ${b.title}`}</T>
              <T size={12.5} weight={600}>{`${tx(dayLabel(b.day))}, ${b.time}`}</T>
            </View>
            <Tag tone={b.status === 'cancelled' ? 'bad' : 'ok'} text={b.status === 'cancelled' ? tx('Cancelled') : tx('On time')} />
          </Row>
        </Section>
        {b.step <= 2 && b.status === 'confirmed' ? (
          <Section>
            {atLab ? null : (
              <Row gap={9}>
                <Photo name="kavya" width={46} height={46} round label="KAVITA RANA" />
                <View style={styles.fill}>
                  <T size={14} weight={700}>
                    KAVITA RANA
                  </T>
                  <T size={12} weight={600} color={colors.good}>
                    {tx('Phlebotomist, police verified')}
                  </T>
                </View>
                <IconButton
                  icon={MessageSquare}
                  label={tx('Chat')}
                  color={colors.link}
                  background={colors.tint}
                  onPress={() => demoOnly('chat with the phlebotomist')}
                />
                <IconButton
                  icon={Phone}
                  label={tx('Call')}
                  color={colors.white}
                  background={colors.primary}
                  onPress={() => demoOnly('calling the phlebotomist')}
                />
              </Row>
            )}
            {atLab ? null : <Divider />}
            <Row>
              <View style={styles.fill}>
                <T weight={700}>{atLab ? tx('Check-in code') : tx('Collection code')}</T>
                <T size={12} color={colors.sub}>
                  {atLab ? tx('Show at reception') : tx('Share at your door')}
                </T>
              </View>
              <Code value={b.code} box={34} />
            </Row>
          </Section>
        ) : null}
        <Section>
          <Steps done={b.step} items={names.map((n, i) => [tx(n), i === 0 ? b.bookedAt : ''] as const)} />
        </Section>
        {atLab && !done ? (
          <Section>
            <SectionTitle title={tx('Getting there')} />
            <Button kind="soft" icon={Navigation} title={tx('Directions')} onPress={openMap} />
            <CabLinks />
          </Section>
        ) : null}
      </Panel>
      {b.status === 'confirmed' ? <DemoNext title={tx(nexts[b.step - 1] ?? 'Next')} onPress={advance} /> : null}
      {b.status === 'confirmed' && b.step === 1 ? (
        <Row gap={8} style={styles.actions}>
          <Button
            small
            kind="outline"
            style={styles.fill}
            title={tx('Reschedule')}
            onPress={() => nav.navigate('Reschedule', { id: b.id })}
          />
          <Button
            small
            kind="softDanger"
            style={styles.fill}
            title={tx('Cancel booking')}
            onPress={() => nav.navigate('CancelBooking', { id: b.id })}
          />
        </Row>
      ) : null}
    </MapScreen>
  );
}

const results: { name: string; value: string; normal: string; word: string; at: number; tone: Tone }[] = [
  { name: 'LDL cholesterol', value: '142', normal: 'below 100 mg/dL', word: 'High', at: 82, tone: 'bad' },
  { name: 'Triglycerides', value: '168', normal: 'below 150 mg/dL', word: 'Slightly high', at: 62, tone: 'warn' },
  { name: 'HDL cholesterol', value: '48', normal: 'above 40 mg/dL', word: 'Normal', at: 34, tone: 'ok' },
  { name: 'Total cholesterol', value: '194', normal: 'below 200 mg/dL', word: 'Normal', at: 48, tone: 'ok' },
];
const inkOf = (tone: Tone) => (tone === 'bad' ? colors.bad : tone === 'warn' ? colors.amber : colors.good);

const trend: [string, number][] = [
  ['Dec', 104],
  ['Apr', 118],
  ['Aug', 129],
  ['Dec ', 142],
];

export function LabReportScreen({ route }: ScreenProps<'LabReport'>) {
  const [explain, setExplain] = useState(false);
  const nav = useNav();
  const tx = useTx();
  const { profile } = useSession().session;
  return (
    <Screen
      title={tx(route.params?.title ?? 'Lipid profile')}
      subtitle={`CITY PATH LAB, ${longDate(isoDay(route.params?.title ? 0 : -4))}`}
      right={<IconButton icon={ShareIcon} label={tx('Share')} onPress={() => nav.navigate('ShareRecord')} />}
      footer={
        <BottomBar>
          <Button kind="outline" title={tx('Save PDF')} onPress={() => demoOnly('the PDF')} />
          <Button style={styles.fill} title={tx('Ask a doctor')} onPress={() => nav.navigate('DoctorList', { speciality: 'heart' })} />
        </BottomBar>
      }>
      <Section>
        <Row>
          <ServiceImage name="clipboard" box={52} />
          <View style={styles.fill}>
            <T size={13.5} weight={700}>
              {profile ? `${profile.name}, ${ageOn(profile.dob)}, ${tx(profile.gender)}` : ''}
            </T>
            <T size={12} color={colors.sub}>
              {tx('Signed by {{name}}', { name: 'DR. HETAL JOSHI, MD Pathology' })}
            </T>
          </View>
          <Tag tone="warn" text={tx('2 to discuss')} />
        </Row>
      </Section>
      <Section>
        <SectionTitle title={tx('Results')} />
        <View>
          {results.map((r, i) => (
            <View key={r.name} style={[styles.result, i > 0 && styles.line]}>
              <Row gap={8}>
                <T size={13.5} weight={600} style={styles.fill}>
                  {tx(r.name)}
                </T>
                <T size={14} weight={800} color={inkOf(r.tone)}>
                  {r.value}
                </T>
                <Tag tone={r.tone} text={tx(r.word)} />
              </Row>
              <View style={styles.scale}>
                <View style={[styles.zone, styles.zoneOk]} />
                <View style={[styles.zone, styles.zoneWarn]} />
                <View style={[styles.zone, styles.zoneBad]} />
                <View style={[styles.pointer, { left: `${r.at}%`, backgroundColor: inkOf(r.tone) }]} />
              </View>
              <T size={11.5} color={colors.sub}>
                {tx('Normal: {{range}}', { range: r.normal })}
              </T>
            </View>
          ))}
        </View>
      </Section>
      <Section>
        <SectionTitle title={tx('Explain my report (AI)')} action={explain ? tx('Hide') : undefined} onAction={() => setExplain(false)} />
        {explain ? (
          <>
            <T>
              {tx(
                'Your LDL, the cholesterol that can block blood vessels, is above the normal range. Triglycerides are a little high. HDL and total cholesterol are in the normal range.',
              )}
            </T>
            <Button small kind="outline" title={tx('Read aloud')} onPress={() => demoOnly('reading aloud')} style={styles.start} />
          </>
        ) : (
          <Button kind="soft" title={tx('Explain in simple words')} onPress={() => setExplain(true)} />
        )}
        <Note tone="warn" text={tx('Sample text. Always ask a doctor what your results mean.')} />
      </Section>
      <Section>
        <SectionTitle title={tx('LDL over time')} />
        <View style={styles.trend} accessible accessibilityLabel={trend.map(([m, v]) => `${m} ${v}`).join(', ')}>
          {trend.map(([month, v]) => (
            <View key={month} style={styles.trendItem}>
              <T tight size={12} weight={700} color={v > 100 ? colors.bad : colors.good}>
                {v}
              </T>
              <View style={[styles.trendBar, { height: v * 0.6, backgroundColor: v > 100 ? colors.red : colors.green }]} />
              <T tight size={11} color={colors.sub}>
                {month}
              </T>
            </View>
          ))}
        </View>
        <T size={12} color={colors.sub}>
          {tx('Getting higher in the last 12 months. Normal: {{range}}', { range: 'below 100 mg/dL' })}
        </T>
        <Button
          small
          kind="outline"
          title={tx('Doctor summary, 1 page')}
          onPress={() => demoOnly('the one-page PDF')}
          style={styles.start}
        />
      </Section>
    </Screen>
  );
}

const styles = themed(() => ({
  fill: { flex: 1, minWidth: 0 },
  lines: { flex: 1, minWidth: 0, gap: 3 },
  start: { alignSelf: 'flex-start' },
  add: { minWidth: 92 },
  package: { width: 172, gap: 5 },
  flipped: { transform: [{ rotate: '180deg' }] },
  group: { paddingTop: 8, paddingBottom: 2 },
  trend: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-around', minHeight: 120 },
  trendItem: { alignItems: 'center', gap: 4 },
  trendBar: { width: 30, borderRadius: 5 },
  picked: { borderRadius: 12, backgroundColor: colors.tint, paddingBottom: 4 },
  list: { paddingHorizontal: space.gutter, paddingVertical: 2, gap: 10 },
  note: { marginHorizontal: space.gutter, marginBottom: 12 },
  actions: { paddingHorizontal: space.gutter, paddingBottom: 14 },
  marker: { position: 'absolute', left: '24%', top: 96, borderWidth: 3, borderColor: colors.white, borderRadius: 26, elevation: 4 },
  line: { borderTopWidth: 1, borderTopColor: colors.line },
  result: { paddingVertical: 12, gap: 8 },
  scale: { flexDirection: 'row', height: 6 },
  zone: { height: 6 },
  zoneOk: { flex: 55, backgroundColor: '#BFE5CF', borderTopLeftRadius: 3, borderBottomLeftRadius: 3 },
  zoneWarn: { flex: 23, backgroundColor: '#F7DDA6' },
  zoneBad: { flex: 22, backgroundColor: '#F3B9B9', borderTopRightRadius: 3, borderBottomRightRadius: 3 },
  pointer: { position: 'absolute', top: -4, width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: colors.white },
}));
