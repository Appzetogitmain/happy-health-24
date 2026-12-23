import React, { useEffect, useRef, useState } from 'react';
import { Image, Share, View } from 'react-native';
import { Camera, Info, Phone, Share as ShareIcon, ShieldCheck } from '@shared/icons';
import { colors, radius, space, themed } from '@shared/theme';
import { photos } from '@shared/images';
import {
  BottomBar,
  Button,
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
import { Bar, Choices, Code, IconBox, Item, KV, LinkText, Panel, Steps, Total } from '@shared/components/blocks';
import { ROUTE, SampleMap } from '@shared/components/SampleMap';
import { notify } from '@shared/components/Toast';
import { useTx } from '@shared/i18n';
import { callEmergency, DemoNext, demoOnly, MapScreen, Missing, Screen } from '../components/Screen';
import { OPERATOR, vehicleOf } from '../data/catalog';
import { useNav, type ScreenProps } from '../navigation/routes';
import { billTotal, changeBooking, patientLine, useDemo, type BillLine } from '../store/demo';
import { useSession } from '../store/session';
import { clock, dayLabel, inr, isoDay, longDate } from '../utils/format';
import { pickPhoto } from '../utils/photo';
import { isName } from '../utils/validate';
import { PayOptions, type PayId } from './DoctorArea';

export function FindingVehicleScreen({ route }: ScreenProps<'FindingVehicle'>) {
  const nav = useNav();
  const tx = useTx();
  const { book } = useDemo();
  const { trip } = route.params;
  const [percent, setPercent] = useState(10);
  const booked = useRef(false);
  useEffect(() => {
    const timer = setInterval(() => setPercent(p => p + 18), 700);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    // The timer may tick again while this page slides away: book only once.
    if (percent < 100 || booked.current) {
      return;
    }
    booked.current = true;
    const b = book({ ...trip, kind: 'ambulance', day: isoDay(), time: clock(), step: 2 });
    nav.popTo('Main');
    nav.navigate('AmbulanceLive', { id: b.id });
  }, [percent, book, nav, trip]);

  return (
    <MapScreen
      map={
        <SampleMap height={400}>
          <View style={styles.pulseOuter}>
            <View style={styles.pulseInner}>
              <ServiceImage name={trip.image === 'homevisit' ? 'homevisit' : 'ambulance'} box={84} />
            </View>
          </View>
        </SampleMap>
      }
      footer={
        <BottomBar>
          <Button kind="outline" style={styles.fill} title={tx('Cancel')} onPress={nav.goBack} />
          <Button kind="danger" icon={Phone} style={styles.fill} title={tx('Call 108')} onPress={() => callEmergency('108')} />
        </BottomBar>
      }>
      <Panel>
        <Section>
          <T size={19} weight={800} accessibilityRole="header">
            {tx('Contacting the 4 nearest ambulances')}
          </T>
          <T color={colors.sub}>{tx('{{vehicle}}. The first driver to accept is sent to you.', { vehicle: tx(trip.title) })}</T>
          <Bar percent={percent} />
          <T size={12} weight={600} color={colors.amber}>
            {tx('Demo build: no real ambulance is called. In an emergency call 108.')}
          </T>
        </Section>
      </Panel>
    </MapScreen>
  );
}

const PLATE = OPERATOR.plate;
export function Plate() {
  return (
    <View style={styles.plate}>
      <T size={12} weight={700}>
        {PLATE}
      </T>
    </View>
  );
}

export function AmbulanceLiveScreen({ route }: ScreenProps<'AmbulanceLive'>) {
  const nav = useNav();
  const tx = useTx();
  const { demo, set } = useDemo();
  const b = demo.bookings.find(x => x.id === route.params.id);
  if (!b) {
    return <Missing />;
  }
  const boarded = b.step >= 3;
  const booked = b.step === 1;
  const advance = () => {
    if (b.step < 3) {
      set(d => changeBooking(d, b.id, { step: b.step + 1 }));
      return;
    }
    const waiting: BillLine = ['Waiting, 10 min', 50];
    set(d => changeBooking(d, b.id, { step: 4, bill: [...b.bill, waiting] }));
    nav.replace('TripReceipt', { id: b.id });
  };
  return (
    <MapScreen
      map={
        <SampleMap height={350} route={ROUTE}>
          {booked ? null : (
            <View style={[styles.van, boarded && styles.vanLater]}>
              <ServiceImage name="ambulance" box={50} />
            </View>
          )}
          {booked ? null : (
            <View style={styles.distance}>
              <T weight={700} color={colors.white}>
                {boarded ? tx('{{km}} km to go', { km: 3.1 }) : tx('{{km}} km away', { km: 2.3 })}
              </T>
            </View>
          )}
        </SampleMap>
      }>
      <Panel>
        <Section>
          <Row>
            <View style={styles.fill}>
              <T size={20} weight={800} accessibilityRole="header">
                {boarded
                  ? tx('On the way to hospital')
                  : booked
                  ? tx('Booked for {{when}}', { when: `${tx(dayLabel(b.day))}, ${b.time}` })
                  : tx('Arriving in 6 minutes')}
              </T>
              <T size={12.5} color={colors.sub}>{`${tx(b.title)}. ${tx('Demo trip')}`}</T>
            </View>
            <Button
              small
              kind="soft"
              icon={ShareIcon}
              title={tx('Share')}
              onPress={() => Share.share({ message: `Happy Health 24 demo: ambulance ${PLATE} going to ${b.text}` }).catch(() => {})}
            />
          </Row>
        </Section>
        <Section>
          <Row>
            <Photo name="ramesh" width={48} height={48} round label="RAMESH PARMAR" />
            <View style={styles.lines}>
              <T size={14} weight={700}>
                RAMESH PARMAR
              </T>
              <Row gap={7} style={styles.wrap}>
                <Plate />
                <Rating value="4.8" />
                <T size={12} color={colors.sub}>
                  {tx('{{n}} trips', { n: 620 })}
                </T>
              </Row>
            </View>
            <IconButton
              icon={Phone}
              label={tx('Call driver')}
              color={colors.white}
              background={colors.green}
              onPress={() => demoOnly('calling the driver')}
            />
          </Row>
          <KV k={tx('Driver')} v={OPERATOR.driverPhone} />
          <KV k={tx('Agency')} v={OPERATOR.phone} />
          <Row gap={5}>
            <ShieldCheck size={15} color={colors.good} />
            <T size={12} weight={600} color={colors.good} style={styles.fill}>
              {tx('Licence, RC and insurance verified')}
            </T>
            <LinkText title={tx('View papers')} onPress={() => nav.navigate('VehiclePapers')} />
          </Row>
        </Section>
        <Section>
          <Row>
            <View style={styles.fill}>
              <T weight={700}>{boarded ? tx('Drop code') : tx('Boarding code')}</T>
              <T size={12} color={colors.sub}>
                {boarded ? tx('Share after reaching the hospital') : tx('Share once the patient is inside')}
              </T>
            </View>
            <Code value={boarded ? [...b.code].reverse().join('') : b.code} box={36} />
          </Row>
        </Section>
        <Section>
          <Steps
            done={b.step}
            items={[
              [tx('Request accepted'), b.bookedAt],
              [tx('On the way to you'), ''],
              [tx('Patient boarded'), ''],
              [tx('Reached {{place}}', { place: b.text.split(',')[0]! }), ''],
            ]}
          />
          <Divider />
          <KV k={tx('Patient')} v={patientLine(b)} />
          <KV k={tx('Estimated fare')} v={inr(billTotal(b.bill))} strong />
        </Section>
      </Panel>
      {b.status === 'confirmed' && b.step < 4 ? (
        <DemoNext title={boarded ? tx('Reached hospital') : booked ? tx('Vehicle sets off') : tx('Patient boarded')} onPress={advance} />
      ) : null}
      {b.status === 'confirmed' && !boarded ? (
        <Button
          small
          kind="softDanger"
          title={tx('Cancel ambulance')}
          style={styles.cancel}
          onPress={() => nav.navigate('CancelBooking', { id: b.id })}
        />
      ) : null}
    </MapScreen>
  );
}

export function VehiclePapersScreen() {
  const tx = useTx();
  const papers: [string, string][] = [
    ['Registration certificate', '6 Aug 2031'],
    ['Commercial insurance', '2 May 2027'],
    ['Fitness and permit', '18 Sep 2027'],
    ['Pollution certificate', '30 Jun 2027'],
  ];
  return (
    <Screen title={tx('Vehicle and driver')} subtitle={PLATE}>
      <Image source={photos.amb} style={styles.hero} resizeMode="cover" accessibilityLabel={tx('Ambulance')} />
      <Section>
        <KV k={tx('Agency')} v={OPERATOR.name} strong />
        <KV k={tx('Vehicle owner')} v={OPERATOR.owner} />
        <KV k={tx('Agency number')} v={OPERATOR.phone} />
        <KV k={tx('Type')} v={tx('AC with oxygen')} />
      </Section>
      <Section>
        <SectionTitle title={tx('Inside the vehicle')} />
        <Row>
          <ServiceImage name="monitor" box={64} />
          <T color={colors.sub} style={styles.fill}>
            {tx(vehicleOf('ac').inside)}. {tx('The operator’s own cabin photo appears here.')}
          </T>
        </Row>
      </Section>
      <Section>
        <SectionTitle title={tx('Documents')} />
        <View>
          {papers.map(([n, d], i) => (
            <Item
              key={n}
              first={i === 0}
              left={<IconBox icon={ShieldCheck} tone="ok" />}
              title={tx(n)}
              text={tx('Valid until {{date}}', { date: d })}
              right={<LinkText title={tx('View')} onPress={() => demoOnly('viewing the document')} />}
            />
          ))}
        </View>
      </Section>
      <Section>
        <SectionTitle title={tx('Driver')} />
        <Item
          first
          left={<Photo name="ramesh" width={46} height={46} round />}
          title="RAMESH PARMAR"
          text={tx('Commercial licence valid until {{date}}', { date: 'Nov 2029' })}
          right={<Tag text={tx('Verified')} />}
        />
        <KV k={tx('Driver’s number')} v={OPERATOR.driverPhone} />
      </Section>
    </Screen>
  );
}

export function TripReceiptScreen({ route }: ScreenProps<'TripReceipt'>) {
  const nav = useNav();
  const tx = useTx();
  const { demo, set } = useDemo();
  const [pay, setPay] = useState<PayId>('UPI');
  const b = demo.bookings.find(x => x.id === route.params.id);
  if (!b) {
    return <Missing />;
  }
  const total = billTotal(b.bill);
  const paid = b.status === 'completed';
  const address = demo.addresses.find(a => a.id === demo.addressId);
  return (
    <Screen
      title={tx('Trip complete')}
      right={
        <IconButton
          icon={ShareIcon}
          label={tx('Share')}
          onPress={() => Share.share({ message: `Happy Health 24 demo trip ${b.id}: ${inr(total)}` }).catch(() => {})}
        />
      }
      footer={
        <BottomBar>
          <Button kind="outline" title={tx('Invoice')} onPress={() => nav.navigate('Invoice', { id: b.id })} />
          {paid ? (
            <Button style={styles.fill} title={tx('Rate trip')} onPress={() => nav.navigate('RateVisit', { id: b.id })} />
          ) : (
            <Button
              style={styles.fill}
              title={tx('Pay {{amount}}', { amount: inr(total) })}
              onPress={() => {
                set(d => changeBooking(d, b.id, { status: 'completed', pay }));
                notify(tx('Paid. Demo build: no money is taken.'));
                nav.replace('RateVisit', { id: b.id });
              }}
            />
          )}
        </BottomBar>
      }>
      <Section style={styles.middle}>
        <ServiceImage name="ambulance" box={96} />
        <T size={19} weight={800} style={styles.center} accessibilityRole="header">
          {tx('Reached {{place}}', { place: b.text.split(',')[0]! })}
        </T>
        <T color={colors.sub}>{`${tx(dayLabel(b.day))}, ${b.time}`}</T>
      </Section>
      <Section>
        <KV k={tx('From')} v={address?.line ?? ''} />
        <KV k={tx('To')} v={b.text} />
        <KV k={tx('Driver')} v="RAMESH PARMAR" />
        <KV k={tx('Vehicle')} v={PLATE} />
      </Section>
      <Section>
        <SectionTitle title={tx('Fare')} />
        {b.bill.map(([k, v]) => (
          <KV key={k} k={tx(k)} v={inr(v)} />
        ))}
        <Divider />
        <Total k={tx('Total')} v={inr(total)} />
        <T size={12} color={colors.sub}>
          {tx('Estimate was {{amount}}. Waiting time was added.', { amount: inr(total - 50) })}
        </T>
      </Section>
      {paid ? null : <PayOptions options={['UPI', 'Card', 'Net banking', 'Wallet', 'Cash to driver']} value={pay} onChange={setPay} />}
      <Section>
        <Item
          first
          left={<IconBox icon={Info} tone="bad" />}
          title={tx('Something wrong with the fare?')}
          onPress={() => nav.navigate('RaiseIssue', { id: b.id })}
        />
      </Section>
    </Screen>
  );
}

const airNeeds = ['Ventilator', 'Oxygen', 'Stretcher', 'Doctor on board'];
export function AirAmbulanceScreen() {
  const nav = useNav();
  const tx = useTx();
  const { session } = useSession();
  const [from, setFrom] = useState('VADODARA');
  const [to, setTo] = useState('');
  const [name, setName] = useState(session.profile?.name ?? '');
  const [when, setWhen] = useState('Morning');
  const [day, setDay] = useState(isoDay(1));
  const [needs, setNeeds] = useState(['Stretcher']);
  const [photo, setPhoto] = useState<string>();
  const [tried, setTried] = useState(false);
  const ok = isName(from) && isName(to) && isName(name);
  const send = () => {
    setTried(true);
    if (ok) {
      notify(tx('Request saved. Demo build: nobody calls back yet.'));
      nav.popTo('Main');
    }
  };
  return (
    <Screen
      title={tx('Air ambulance')}
      subtitle={tx('Our team calls you with a quote')}
      footer={
        <BottomBar>
          <Button style={styles.fill} title={tx('Request a call')} onPress={send} />
        </BottomBar>
      }>
      <Note
        tone="warn"
        style={styles.note}
        text={tx('This needs planning and takes several hours. For immediate help call 108.')}
        action={tx('Call 108')}
        onAction={() => callEmergency('108')}
      />
      <Section style={styles.form}>
        <SectionTitle title={tx('Route')} />
        <Field
          required
          label={tx('From city')}
          value={from}
          onChangeText={v => setFrom(v.toUpperCase())}
          error={tried && !isName(from) ? tx('Enter a city') : undefined}
        />
        <Field
          required
          label={tx('To city')}
          value={to}
          placeholder="MUMBAI"
          onChangeText={v => setTo(v.toUpperCase())}
          error={tried && !isName(to) ? tx('Enter a city') : undefined}
        />
        <T size={12.5} weight={600}>
          {tx('Date')}
        </T>
        <Choices
          items={[1, 2, 3].map(n => ({ id: isoDay(n), title: n === 1 ? tx('Tomorrow') : longDate(isoDay(n)) }))}
          value={[day]}
          onChange={setDay}
        />
        <T size={12.5} weight={600}>
          {tx('Time')}
        </T>
        <Choices items={['Morning', 'Afternoon', 'Night'].map(x => ({ id: x, title: tx(x) }))} value={[when]} onChange={setWhen} />
      </Section>
      <Section style={styles.form}>
        <SectionTitle title={tx('Patient')} />
        <Field
          required
          label={tx('Patient name')}
          value={name}
          onChangeText={v => setName(v.toUpperCase())}
          error={tried && !isName(name) ? tx('Enter the name') : undefined}
        />
        <Choices
          items={airNeeds.map(x => ({ id: x, title: tx(x) }))}
          value={needs}
          onChange={x => setNeeds(needs.includes(x) ? needs.filter(n => n !== x) : [...needs, x])}
        />
        <Button
          kind="soft"
          icon={Camera}
          title={photo ? tx('Hospital summary added') : tx('Add hospital summary')}
          onPress={async () => {
            const uri = await pickPhoto('gallery');
            if (uri) {
              setPhoto(uri);
            }
          }}
        />
      </Section>
    </Screen>
  );
}

const styles = themed(() => ({
  fill: { flex: 1, minWidth: 0 },
  lines: { flex: 1, minWidth: 0, gap: 4 },
  wrap: { flexWrap: 'wrap' },
  center: { textAlign: 'center' },
  middle: { alignItems: 'center', gap: 5 },
  pad: { backgroundColor: colors.surface, padding: space.gutter, gap: 10 },
  warn: { backgroundColor: colors.amberTint, borderRadius: radius.md, paddingHorizontal: 11, paddingVertical: 10 },
  places: { gap: 9 },
  from: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.green, marginHorizontal: 4 },
  to: { width: 10, height: 10, backgroundColor: colors.red, marginHorizontal: 4 },
  pulseOuter: {
    position: 'absolute',
    alignSelf: 'center',
    top: 100,
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: 'rgba(11,107,120,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pulseInner: {
    width: 136,
    height: 136,
    borderRadius: 68,
    backgroundColor: 'rgba(11,107,120,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  plate: { borderWidth: 1.5, borderColor: colors.ink, borderRadius: 5, paddingHorizontal: 6, paddingVertical: 1 },
  van: { position: 'absolute', left: '23%', top: 130, borderWidth: 3, borderColor: colors.white, borderRadius: 16, elevation: 4 },
  vanLater: { left: '50%', top: 212 },
  distance: {
    position: 'absolute',
    right: 12,
    top: 92,
    backgroundColor: colors.ink,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  cancel: { marginHorizontal: space.gutter, marginBottom: 14 },
  hero: { width: '100%', height: 190 },
  note: { marginHorizontal: space.gutter, marginTop: 12 },
  form: { gap: 12 },
}));
