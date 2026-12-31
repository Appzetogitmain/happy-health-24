import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Info } from '@shared/icons';
import { colors, radius, space, themed } from '@shared/theme';
import { BottomBar, Button, Divider, Field, Photo, Row, Section, SectionTitle, ServiceImage, T } from '@shared/components/ui';
import { Card, Choices, Grid, KV, LinkText, Panel, Radio, Slot, Total } from '@shared/components/blocks';
import { SampleMap, SHORT_ROUTE } from '@shared/components/SampleMap';
import { notify } from '@shared/components/Toast';
import { useTx } from '@shared/i18n';
import { useBeneficiary } from '../components/Beneficiary';
import { callEmergency, DayPicker, MapScreen, Screen } from '../components/Screen';
import { addOns, fare, hospitals, OPERATOR, vehicleOf, vehicles } from '../data/catalog';
import { fetchOfferings, isUserApiConfigured, type LiveOffering } from '../lib/api';
import { LiveBookingSheet } from '../components/LiveBookingSheet';
import { ServerEmptyState } from '../components/ServerUnavailable';
import { useNav, type ScreenProps } from '../navigation/routes';
import { useDemo, type BillLine } from '../store/demo';
import { dayLabel, inr, isoDay } from '../utils/format';

/** Stands in for the road distance until the real map works it out. */
const TYPED_KM = 6;
const times = ['7:00 am', '9:00 am', '11:00 am', '1:00 pm', '3:00 pm', '5:00 pm', '7:00 pm', '9:00 pm'];
const needs = ['Stretcher', 'Wheelchair', 'Oxygen', 'Ventilator', 'Can walk'];

export function AmbulanceBookScreen({ route }: ScreenProps<'AmbulanceBook'>) {
  const hearse = !!route.params?.hearse;
  const fleet = vehicles.filter(x => !!x.hearse === hearse);
  const nav = useNav();
  const tx = useTx();
  const { demo, book } = useDemo();
  const isServer = isUserApiConfigured();
  const [liveFleet, setLiveFleet] = useState<LiveOffering[]>([]);
  const [selectedOffering, setSelectedOffering] = useState<LiveOffering | null>(null);
  const [loadingFleet, setLoadingFleet] = useState(isServer);
  useEffect(() => {
    if (!isServer) return;
    fetchOfferings('ambulance')
      .then(r => setLiveFleet(r.items))
      .catch(() => setLiveFleet([]))
      .finally(() => setLoadingFleet(false));
  }, [isServer]);

  if (isServer) {
    return (
      <Screen title={hearse ? tx('Hearse van') : tx('Book ambulance')}>
        <Section>
          <Row gap={8}>
            <Button kind="outline" title={tx('Call 108')} onPress={() => callEmergency('108')} style={{ flex: 1 }} />
            <Button kind="outline" title={tx('Call 112')} onPress={() => callEmergency('112')} style={{ flex: 1 }} />
          </Row>
        </Section>
        {loadingFleet ? (
          <Section><T color={colors.sub}>{tx('Checking available ambulances...')}</T></Section>
        ) : liveFleet.length === 0 ? (
          <ServerEmptyState
            image="ambulance"
            title="No platform ambulances live yet"
            text="Use 108 or 112 for immediate government emergency dispatch."
          />
        ) : (
          <Section>
            {liveFleet.map(v => (
              <Row key={v.id} gap={10}>
                <ServiceImage name="ambulance" box={44} />
                <View style={{ flex: 1 }}>
                  <T weight={700}>{v.title}</T>
                  <T size={12} color={colors.sub}>
                    {v.orgDisplayName ?? tx('Approved fleet')} · From ₹{Math.round(v.priceMinor / 100)}
                  </T>
                </View>
                <Button title={tx('Book')} onPress={() => setSelectedOffering(v)} />
              </Row>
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
  const who = useBeneficiary(true, hearse ? tx('Who has passed away?') : undefined);
  const [vehicleId, setVehicleId] = useState(fleet[0]!.id);
  const [drop, setDrop] = useState(0);
  const [typed, setTyped] = useState<string | null>(null);
  const [choosing, setChoosing] = useState(false);
  const [later, setLater] = useState(false);
  const [day, setDay] = useState(isoDay(1));
  const [time, setTime] = useState(times[1]!);
  const [need, setNeed] = useState('Stretcher');
  const [extra, setExtra] = useState<string[]>([]);
  const address = demo.addresses.find(a => a.id === demo.addressId);
  const to = typed === null ? hospitals[drop]! : { name: typed.trim(), km: TYPED_KM };
  const v = vehicleOf(vehicleId);
  const bill: BillLine[] = [
    ['Base charge', v.base],
    [`${to.km} km at ₹${v.perKm}`, fare(v, to.km) - v.base],
    ...(hearse ? [] : addOns).filter(a => extra.includes(a.id)).map(a => [a.title, a.price] as const),
  ];
  const total = bill.reduce((n, [, x]) => n + x, 0);

  const go = () => {
    if (!who.check() || to.name.length < 3) {
      notify(tx('Fill in the patient details and the drop address'));
      return;
    }
    const trip = {
      title: hearse ? v.name : `${v.name} ambulance`,
      text: to.name,
      photo: v.photo,
      image: v.photo ? undefined : v.image,
      bill,
      pay: 'Cash to driver',
      items: [vehicleId],
      patient: who.booking.patient,
      patientInfo: { ...who.booking.patientInfo!, need: hearse ? undefined : need },
    };
    if (later) {
      const b = book({ ...trip, kind: 'ambulance', day, time, step: 1 });
      nav.popTo('Main');
      nav.navigate('AmbulanceLive', { id: b.id });
    } else {
      nav.navigate('FindingVehicle', { trip });
    }
  };

  return (
    <MapScreen
      map={<SampleMap height={230} route={SHORT_ROUTE} />}
      footer={
        <BottomBar>
          <Button
            style={styles.fill}
            disabled={!address}
            title={address ? tx('Book {{vehicle}}, {{fare}}', { vehicle: tx(v.name), fare: inr(total) }) : tx('Add a pickup address')}
            onPress={go}
          />
        </BottomBar>
      }>
      <Panel>
        <View style={styles.pad}>
          <View style={styles.warn}>
            <Row gap={7}>
              <Info size={17} color={colors.amber} />
              <T weight={700} color={colors.amber} style={styles.fill}>
                {tx('Not the government 108 service')}
              </T>
              <LinkText color={colors.bad} title={tx('Call 108')} onPress={() => callEmergency('108')} />
              <LinkText color={colors.bad} title={tx('Call 112')} onPress={() => callEmergency('112')} />
            </Row>
            <T size={12} color={colors.amber}>
              {tx(
                'These vehicles are run by independent private operators. They are not part of the Government 108 / 112 Emergency Service. Globalize Healthcare Private Limited is only a booking platform and does not own or run any ambulance or hearse van. The operator alone is responsible for availability, response time, equipment and care on the way. For a free government ambulance, dial 108 or 112.',
              )}
            </T>
          </View>
          <Card>
            <Row>
              <View style={styles.from} />
              <View style={styles.fill}>
                <T size={11} weight={500} color={colors.sub}>
                  {tx('From')}
                </T>
                <T weight={600}>{address?.line ?? tx('No address')}</T>
              </View>
              <LinkText title={tx('Edit')} onPress={() => nav.navigate('AddressPicker')} />
            </Row>
            <Divider />
            <Row>
              <View style={styles.to} />
              <View style={styles.fill}>
                <T size={11} weight={500} color={colors.sub}>
                  {tx('To, {{km}} km', { km: to.km })}
                </T>
                <T weight={600}>{to.name || tx('Type the address below')}</T>
              </View>
              <LinkText title={choosing ? tx('Done') : tx('Change')} onPress={() => setChoosing(!choosing)} />
            </Row>
            {choosing ? (
              <>
                {hospitals.map((h, i) => (
                  <Radio
                    key={h.name}
                    title={h.name}
                    text={`${h.km} km`}
                    on={typed === null && i === drop}
                    onPress={() => {
                      setTyped(null);
                      setDrop(i);
                      setChoosing(false);
                    }}
                  />
                ))}
                <Radio title={tx('Another address')} on={typed !== null} onPress={() => setTyped(typed ?? '')} />
              </>
            ) : null}
            {typed !== null ? (
              <Field
                required
                label={tx('Drop address')}
                value={typed}
                onChangeText={x => setTyped(x.toUpperCase())}
                autoCapitalize="characters"
              />
            ) : null}
          </Card>
          <Row gap={8}>
            <Slot title={tx('Now')} text={tx('Nearest vehicle')} on={!later} onPress={() => setLater(false)} style={styles.when} />
            <Slot
              title={tx('Schedule')}
              text={later ? `${tx(dayLabel(day))}, ${time}` : tx('Pick a date and time')}
              on={later}
              onPress={() => setLater(true)}
              style={styles.when}
            />
          </Row>
          {later ? <DayPicker value={day} onChange={setDay} /> : null}
          {later ? (
            <Grid n={4}>
              {times.map(x => (
                <Slot key={x} title={x} on={x === time} onPress={() => setTime(x)} />
              ))}
            </Grid>
          ) : null}
          <SectionTitle title={tx('Choose a vehicle')} />
          {fleet.map(x => (
            <Radio
              key={x.id}
              left={x.photo ? <Photo name={x.photo} width={62} height={46} /> : <ServiceImage name={x.image} box={54} />}
              title={tx(x.name)}
              text={`${later ? '' : `${tx('{{n}} min', { n: x.minutes })}. `}${tx(x.text)}\n${inr(x.base)} + ₹${x.perKm}/km`}
              right={
                <T size={14.5} weight={800}>
                  {inr(fare(x, to.km))}
                </T>
              }
              on={x.id === vehicleId}
              onPress={() => setVehicleId(x.id)}
            />
          ))}
          {hearse ? null : (
            <Row gap={18}>
              <LinkText title={tx('Air ambulance')} onPress={() => nav.navigate('AirAmbulance')} />
              <LinkText title={tx('Shavvahini (hearse van)')} onPress={() => nav.push('AmbulanceBook', { hearse: true })} />
            </Row>
          )}
        </View>
        {who.view}
        {hearse ? null : (
          <Section>
            <T size={12.5} weight={600}>
              {tx('What does the patient need?')}
            </T>
            <Choices items={needs.map(x => ({ id: x, title: tx(x) }))} value={[need]} onChange={setNeed} />
            <T size={12.5} weight={600}>
              {tx('Add to the vehicle')}
            </T>
            <Choices
              items={addOns.map(a => ({ id: a.id, title: `${tx(a.title)} ${inr(a.price)}` }))}
              value={extra}
              onChange={x => setExtra(extra.includes(x) ? extra.filter(e => e !== x) : [...extra, x])}
            />
          </Section>
        )}
        <Section>
          <SectionTitle title={tx('Fare estimate')} />
          {bill.map(([k, x]) => (
            <KV key={k} k={tx(k)} v={inr(x)} />
          ))}
          <Divider />
          <Total k={tx('Estimate')} v={inr(total)} />
          <T size={12} color={colors.sub}>
            {tx('Waiting, toll and border charges are added as they happen.')}
          </T>
        </Section>
        <Section>
          <SectionTitle title={tx('Operator')} />
          <KV k={tx('Agency')} v={OPERATOR.name} strong />
          <KV k={tx('Owner')} v={OPERATOR.owner} />
          <KV k={tx('Inside')} v={tx(v.inside)} />
          <LinkText title={tx('Vehicle papers and numbers')} onPress={() => nav.navigate('VehiclePapers')} />
        </Section>
      </Panel>
    </MapScreen>
  );
}

const styles = themed(() => ({
  fill: { flex: 1, minWidth: 0 },
  pad: { backgroundColor: colors.surface, padding: space.gutter, gap: 10 },
  warn: { backgroundColor: colors.amberTint, borderRadius: radius.md, paddingHorizontal: 11, paddingVertical: 10, gap: 5 },
  from: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.green, marginHorizontal: 4 },
  to: { width: 10, height: 10, backgroundColor: colors.red, marginHorizontal: 4 },
  when: { flex: 1, minHeight: 52 },
}));
