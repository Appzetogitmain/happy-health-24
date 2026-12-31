import React, { useEffect, useState } from 'react';
import { Image, Share, View } from 'react-native';
import { PageBar } from '@shared/components/PageBar';
import { useIsFocused } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { CalendarDays, Camera, FileText, MessageSquare, Phone, Search, ShieldCheck, Video, X } from '@shared/icons';
import { colors, radius, space, themed } from '@shared/theme';
import {
  BottomBar,
  Button,
  Divider,
  Field,
  IconButton,
  Note,
  Page,
  Photo,
  Row,
  Section,
  SectionTitle,
  ServiceImage,
  T,
  Tag,
} from '@shared/components/ui';
import { Card, Choices, Empty, Grid, IconBox, Item, KV, Radio, SearchBox, Segments, Slot, Steps, Total } from '@shared/components/blocks';
import { Logo } from '@shared/components/Logo';
import { notify } from '@shared/components/Toast';
import { useTx } from '@shared/i18n';
import { bookingPicture, DayPicker, demoOnly, Missing, Screen, StatusTag, TabHeader } from '../components/Screen';
import { freeTimes, labTimes, medicineOf } from '../data/catalog';
import { useNav, type RootStack, type ScreenProps } from '../navigation/routes';
import { cancelBooking as cancelBookingApi, fetchBookings, isUserApiConfigured, type LiveBookingSummary } from '../lib/api';
import { LiveBookingDetailModal } from '../components/LiveBookingDetailModal';
import { billTotal, cancelBooking, changeBooking, refundFor, totalText, useDemo, whenText, type Booking } from '../store/demo';
import { useSession } from '../store/session';
import { clock, dayLabel, inr, isoDay, longDate } from '../utils/format';
import { pickPhoto } from '../utils/photo';

type Nav = NativeStackNavigationProp<RootStack>;
/** Opens the live part of a doctor visit: the call, the map or the check-in code. */
export function openVisit(nav: Nav, b: Booking) {
  if (b.mode === 'clinic') {
    nav.navigate('ClinicCheckin', { id: b.id });
  } else if (b.mode === 'home') {
    nav.navigate('HomeVisitTracking', { id: b.id });
  } else if (b.mode === 'chat') {
    nav.navigate('ChatConsult', { id: b.id });
  } else {
    nav.navigate('WaitingRoom', { id: b.id });
  }
}
/** The main page of any booking. */
export function openBooking(nav: Nav, b: Booking) {
  if (b.kind === 'medicine') {
    nav.navigate('OrderTracking', { id: b.id });
  } else if (b.kind === 'lab') {
    nav.navigate('LabTracking', { id: b.id });
  } else if (b.kind === 'service') {
    nav.navigate('ServiceTrack', { id: b.id });
  } else if (b.kind === 'blood') {
    nav.navigate('BloodStatus', { id: b.id });
  } else if (b.kind === 'policy') {
    nav.navigate('PolicyStatus', { id: b.id });
  } else if (b.kind === 'resale') {
    nav.navigate('ResellTrack', { id: b.id });
  } else if (b.kind === 'camp') {
    nav.navigate('CampPass', { id: b.id });
  } else if (b.kind === 'ambulance') {
    nav.navigate(b.step >= 4 ? 'TripReceipt' : 'AmbulanceLive', { id: b.id });
  } else {
    nav.navigate('BookingDetail', { id: b.id });
  }
}
const visitAction = (b: Booking) =>
  b.mode === 'clinic' ? 'Check-in code' : b.mode === 'home' ? 'Track doctor' : b.mode === 'chat' ? 'Open chat' : 'Join call';

// ---------------------------------------------------------------- tab

export function BookingsTab() {
  const nav = useNav();
  const tx = useTx();
  const focused = useIsFocused();
  const { demo } = useDemo();
  const { session } = useSession();
  const isServer = isUserApiConfigured();
  const [liveBookings, setLiveBookings] = useState<LiveBookingSummary[]>([]);
  const [selectedLiveId, setSelectedLiveId] = useState<string | null>(null);
  const [loadingLive, setLoadingLive] = useState(isServer);
  const [tab, setTab] = useState(0);
  const [searching, setSearching] = useState(false);
  const [text, setText] = useState('');
  const q = text.trim().toLowerCase();
  const states = ['confirmed', 'completed', 'cancelled'] as const;

  const refreshLive = () => {
    if (!isServer || !session.authToken) return;
    setLoadingLive(true);
    fetchBookings(session.authToken)
      .then(res => setLiveBookings(res.items))
      .catch(() => setLiveBookings([]))
      .finally(() => setLoadingLive(false));
  };

  useEffect(() => {
    if (!isServer || !focused || !session.authToken) {
      setLoadingLive(false);
      return;
    }
    refreshLive();
  }, [isServer, focused, session.authToken]);

  if (isServer) {
    const shown = liveBookings.filter(b => {
      const matchTab = tab === 0 ? b.status === 'confirmed' || b.status === 'in_progress' : b.status === states[tab];
      return matchTab && (!q || `${b.displayRef} ${b.category} ${b.orgDisplayName ?? ''}`.toLowerCase().includes(q));
    });
    return (
      <Page header={<TabHeader title={tx('My bookings')} />}>
        <Section>
          <Segments items={[tx('Upcoming'), tx('Completed'), tx('Cancelled')]} value={tab} onChange={setTab} />
        </Section>
        <Section>
          {loadingLive ? (
            <T color={colors.sub}>{tx('Loading bookings...')}</T>
          ) : shown.length === 0 ? (
            <Empty image="clipboard" title={tx('No bookings yet')} text={tx('Your confirmed bookings from the server will appear here.')} />
          ) : (
            shown.map((b, i) => (
              <Item
                key={b.id}
                first={i === 0}
                left={<ServiceImage name="clipboard" box={44} />}
                title={`${b.displayRef} · ${b.category}`}
                text={`${b.orgDisplayName ?? ''}${b.serviceEntity ? ` · ${b.serviceEntity.status}` : ''} · ${b.paymentStatus}`}
                right={<T weight={700}>₹{Math.round(b.amounts.totalMinor / 100)}</T>}
                onPress={() => setSelectedLiveId(b.id)}
              />
            ))
          )}
        </Section>
        <LiveBookingDetailModal
          bookingId={selectedLiveId}
          onClose={() => setSelectedLiveId(null)}
          onChanged={refreshLive}
        />
      </Page>
    );
  }

  const upcoming = demo.bookings.filter(b => b.status === 'confirmed').length;
  const list = demo.bookings
    .filter(b => b.status === states[tab] && (!q || `${b.title} ${b.text} ${b.id} ${b.patient}`.toLowerCase().includes(q)))
    .sort((a, b) => (tab === 0 ? a.day.localeCompare(b.day) : b.day.localeCompare(a.day)));
  let lastDay = '';

  return (
    <Page
      header={
        <>
          <TabHeader title={tx('My bookings')}>
            <IconButton
              icon={searching ? X : Search}
              label={tx('Search bookings')}
              onPress={() => {
                setSearching(!searching);
                setText('');
              }}
            />
          </TabHeader>
          {searching ? (
            <View style={styles.strip}>
              <SearchBox autoFocus value={text} onChange={setText} placeholder={tx('Name, test or booking number')} />
            </View>
          ) : null}
          <Segments
            items={[upcoming ? tx('Upcoming {{n}}', { n: upcoming }) : tx('Upcoming'), tx('Completed'), tx('Cancelled')]}
            value={tab}
            onChange={setTab}
          />
        </>
      }>
      {focused ? <PageBar /> : null}
      <View style={styles.list}>
        {list.map(b => {
          const heading = b.day !== lastDay;
          lastDay = b.day;
          return (
            <React.Fragment key={b.id}>
              {heading ? (
                <T size={12.5} weight={700} color={colors.sub}>
                  {tx(dayLabel(b.day))}
                </T>
              ) : null}
              <Card onPress={() => openBooking(nav, b)}>
                <Row style={styles.top}>
                  {bookingPicture(b)}
                  <View style={styles.fill}>
                    <T size={13.5} weight={700}>
                      {tx(b.title)}
                    </T>
                    <T size={12} color={colors.sub}>{`${tx(b.text)}${
                      b.kind === 'doctor' || b.kind === 'lab' ? `. ${tx('For {{name}}', { name: tx(b.patient) })}` : ''
                    }`}</T>
                    <T size={12.5} weight={600}>
                      {whenText(b, d => tx(dayLabel(d)))}
                    </T>
                  </View>
                  <StatusTag booking={b} />
                </Row>
                <BookingActions b={b} />
              </Card>
            </React.Fragment>
          );
        })}
        {list.length ? null : (
          <Empty
            image="clipboard"
            title={q ? tx('No booking matches') : tx('Nothing here yet')}
            action={q ? undefined : tx('Book a doctor')}
            onAction={() => nav.navigate('Specialties')}
          />
        )}
        <Card onPress={() => nav.navigate('HelpSupport')}>
          <Row>
            <ServiceImage name="helpdesk" box={46} />
            <View style={styles.fill}>
              <T weight={700}>{tx('Need help with a booking?')}</T>
              <T size={12} color={colors.sub}>
                {tx('Report an issue or request a refund')}
              </T>
            </View>
          </Row>
        </Card>
      </View>
    </Page>
  );
}

function BookingActions({ b }: { b: Booking }) {
  const nav = useNav();
  const tx = useTx();
  const id = { id: b.id };
  const buttons: [string, 'outline' | 'solid' | 'soft', () => void][] = [];
  if (b.status === 'confirmed') {
    if (b.kind === 'doctor') {
      buttons.push(['Reschedule', 'outline', () => nav.navigate('Reschedule', id)]);
      buttons.push([visitAction(b), b.mode === 'video' || b.mode === 'audio' ? 'solid' : 'soft', () => openVisit(nav, b)]);
    } else {
      buttons.push([
        b.kind === 'camp'
          ? 'View pass'
          : ['lab', 'service', 'policy', 'blood'].includes(b.kind)
          ? 'View details'
          : b.kind === 'ambulance' && b.step >= 4
          ? 'Pay fare'
          : 'Track',
        'soft',
        () => openBooking(nav, b),
      ]);
    }
  } else if (b.status === 'completed') {
    if (b.rating === undefined) {
      buttons.push(['Rate', 'outline', () => nav.navigate('RateVisit', id)]);
    }
    if (b.kind === 'doctor') {
      buttons.push(['Prescription', 'soft', () => nav.navigate('Prescription', id)]);
    } else if (b.kind === 'lab') {
      buttons.push(['View report', 'soft', () => nav.navigate('LabReport', { title: b.text })]);
    } else {
      buttons.push(['Invoice', 'soft', () => nav.navigate('Invoice', id)]);
    }
  } else if (b.refund) {
    buttons.push(['Refund status', 'soft', () => nav.navigate('Refunds')]);
  }
  return buttons.length ? (
    <>
      <Divider />
      <Row gap={8}>
        {buttons.map(([title, kind, open]) => (
          <Button key={title} small kind={kind} title={tx(title)} onPress={open} style={styles.fill} />
        ))}
      </Row>
    </>
  ) : null;
}

// ---------------------------------------------------------------- detail

export function BookingDetailScreen({ route }: ScreenProps<'BookingDetail'>) {
  const nav = useNav();
  const tx = useTx();
  const { session } = useSession();
  const { demo } = useDemo();
  const b = demo.bookings.find(x => x.id === route.params.id);
  if (!b) {
    return <Missing />;
  }
  const live = b.status === 'confirmed';
  const id = { id: b.id };
  const names = demo.records.filter(r => b.shared?.includes(r.id)).map(r => tx(r.title));
  return (
    <Screen
      title={tx('Booking {{id}}', { id: b.id })}
      right={<IconButton icon={MessageSquare} label={tx('Help')} onPress={() => nav.navigate('RaiseIssue', id)} />}>
      <Section>
        <Row>
          {bookingPicture(b, 54)}
          <View style={styles.fill}>
            <T size={14} weight={700}>
              {b.title}
            </T>
            <T size={12.5} color={colors.sub}>
              {tx(b.text)}
            </T>
            <T weight={600}>{whenText(b, d => tx(dayLabel(d)))}</T>
          </View>
          <StatusTag booking={b} />
        </Row>
        {live ? (
          <Button icon={b.mode === 'video' ? Video : undefined} title={tx(visitAction(b))} onPress={() => openVisit(nav, b)} />
        ) : null}
        {b.status === 'completed' ? (
          <Button kind="soft" title={tx('View prescription')} onPress={() => nav.navigate('Prescription', id)} />
        ) : null}
        {b.status === 'cancelled' && b.refund ? (
          <Note tone="ok" text={tx('Refund of {{amount}} has started.', { amount: inr(b.refund) })} />
        ) : null}
      </Section>
      {b.status === 'cancelled' ? null : (
        <Section>
          <Steps
            done={b.step}
            items={[
              [tx('Booked and paid'), b.bookedAt],
              [tx('Doctor confirmed'), ''],
              [tx('Consultation'), b.time],
              [tx('Prescription'), ''],
            ]}
          />
        </Section>
      )}
      <Section>
        <SectionTitle title={tx('Patient')} />
        <KV k={tx('Name')} v={b.patientInfo?.name || (b.patient === 'Myself' ? session.profile?.name ?? '' : b.patient)} />
        <KV k={tx('Reason')} v={b.reason ?? tx('Not given')} />
        <KV
          k={tx('Shared')}
          v={names.length + (b.files?.length ?? 0) ? [...names, ...(b.files ?? []).map(f => f.name)].join(', ') : tx('Nothing')}
        />
      </Section>
      <Section>
        <View>
          <Item
            first
            left={<IconBox icon={FileText} />}
            title={tx('Invoice')}
            text={tx('{{amount}} paid by {{pay}}', { amount: totalText(b), pay: tx(b.pay) })}
            onPress={() => nav.navigate('Invoice', id)}
          />
          {live ? (
            <>
              <Item left={<IconBox icon={CalendarDays} />} title={tx('Reschedule')} onPress={() => nav.navigate('Reschedule', id)} />
              <Item left={<IconBox icon={X} tone="bad" />} title={tx('Cancel booking')} onPress={() => nav.navigate('CancelBooking', id)} />
            </>
          ) : null}
        </View>
      </Section>
    </Screen>
  );
}

// ---------------------------------------------------------------- invoice

export function InvoiceScreen({ route }: ScreenProps<'Invoice'>) {
  const tx = useTx();
  const { session } = useSession();
  const { demo } = useDemo();
  const b = demo.bookings.find(x => x.id === route.params.id);
  if (!b) {
    return <Missing />;
  }
  const number = b.id.replace('HH-', `INV-${b.day.slice(0, 4)}-`);
  const unpaid = b.status === 'confirmed' && b.pay.startsWith('Cash');
  const state = b.status === 'cancelled' ? (b.refund ? 'Refund started' : 'Cancelled') : unpaid ? 'To pay' : 'Paid';
  const share = () =>
    Share.share({
      message: [
        `Happy Health 24 demo invoice ${number}`,
        b.title,
        ...b.bill.map(([k, v]) => `${k}: ${inr(v)}`),
        `Total: ${totalText(b)}`,
      ].join('\n'),
    }).catch(() => {});
  return (
    <Screen
      title={tx('Invoice')}
      subtitle={number}
      footer={
        <BottomBar>
          <Button kind="outline" style={styles.fill} title={tx('Share')} onPress={share} />
          <Button style={styles.fill} title={tx('Download PDF')} onPress={() => demoOnly('the PDF')} />
        </BottomBar>
      }>
      <View style={styles.pad}>
        <Card style={styles.invoice}>
          <Row>
            <Logo size={38} />
            <View style={styles.fill}>
              <T size={15} weight={700}>
                {tx('Invoice, sample')}
              </T>
              <T size={12} color={colors.sub}>
                {longDate(b.day)}
              </T>
            </View>
            <Tag tone={b.status === 'cancelled' ? 'bad' : unpaid ? 'warn' : 'ok'} text={tx(state)} />
          </Row>
          <Divider />
          <KV k={tx('Billed to')} v={session.profile?.name ?? ''} />
          <KV k={tx('Provider')} v={b.title} />
          <KV k={tx('Service')} v={tx(b.text)} />
          <Divider />
          {b.bill.map(([k, v]) => (
            <KV key={k} k={tx(k)} v={inr(v)} />
          ))}
          <Divider />
          <Total k={tx('Total')} v={totalText(b)} />
          <KV k={unpaid ? tx('To pay by') : tx('Paid by')} v={tx(b.pay)} />
        </Card>
        {b.kind === 'doctor' ? (
          <T size={12} color={colors.sub}>
            {tx('The consultation is billed by the doctor.')}
          </T>
        ) : null}
      </View>
    </Screen>
  );
}

// ---------------------------------------------------------------- reschedule and cancel

export function RescheduleScreen({ route }: ScreenProps<'Reschedule'>) {
  const nav = useNav();
  const tx = useTx();
  const { demo, set } = useDemo();
  const b = demo.bookings.find(x => x.id === route.params.id);
  const [day, setDay] = useState(isoDay(1));
  const [time, setTime] = useState<string | null>(null);
  if (!b) {
    return <Missing />;
  }
  if (b.status !== 'confirmed') {
    return (
      <Screen title={tx('Reschedule')} background={colors.surface}>
        <Empty image="clipboard" title={tx('This booking can no longer be changed')} />
      </Screen>
    );
  }
  const times = b.kind === 'lab' ? labTimes : freeTimes(b.mode ?? 'clinic', 1);
  const wide = times[0]!.includes(' to ');
  return (
    <Screen
      title={tx('Reschedule')}
      subtitle={`${b.title}, ${tx(b.text)}`}
      footer={
        <BottomBar>
          <Button
            style={styles.fill}
            disabled={!time}
            title={time ? tx('Move to {{when}}', { when: `${tx(dayLabel(day))}, ${time}` }) : tx('Choose a time')}
            onPress={() => {
              set(d => changeBooking(d, b.id, { day, time: time! }));
              notify(tx('Booking moved'));
              nav.goBack();
            }}
          />
        </BottomBar>
      }>
      <Section>
        <KV k={tx('Current time')} v={whenText(b, d => tx(dayLabel(d)))} strong />
      </Section>
      <Section>
        <SectionTitle title={tx('New day')} />
        <DayPicker value={day} onChange={setDay} from={1} />
      </Section>
      <Section>
        <SectionTitle title={tx('New time')} />
        <Grid n={wide ? 2 : 4}>
          {times.map(t => (
            <Slot key={t} title={t} on={t === time} onPress={() => setTime(t)} />
          ))}
        </Grid>
      </Section>
    </Screen>
  );
}

const cancelReasons: [string, string][] = [
  ['Feeling better', ''],
  ['Time does not suit me', 'You can reschedule instead'],
  ['Booked by mistake', ''],
  ['Other reason', ''],
];
export function CancelBookingScreen({ route }: ScreenProps<'CancelBooking'>) {
  const nav = useNav();
  const tx = useTx();
  const { demo, set } = useDemo();
  const { session } = useSession();
  const [reason, setReason] = useState<string | null>(null);
  const b = demo.bookings.find(x => x.id === route.params.id);
  if (!b) {
    return <Missing />;
  }
  const back = refundFor(b);
  const live = b.status === 'confirmed';
  return (
    <Screen
      title={tx('Cancel booking')}
      subtitle={b.id}
      footer={
        <BottomBar>
          <Button kind="outline" style={styles.fill} title={tx('Keep booking')} onPress={nav.goBack} />
          <Button
            kind="danger"
            disabled={!reason || !live}
            style={styles.fill}
            title={live ? tx('Cancel booking') : tx('Already closed')}
            onPress={() => {
              if (isUserApiConfigured() && session.authToken && reason) {
                cancelBookingApi(session.authToken, b.id, reason)
                  .then(() => {
                    set(d => cancelBooking(d, b.id));
                    notify(tx('Booking cancelled'));
                    nav.popTo('Main', { screen: 'bookings' });
                  })
                  .catch(err => notify(err instanceof Error ? err.message : tx('Could not cancel booking')));
                return;
              }
              set(d => cancelBooking(d, b.id));
              notify(back ? tx('Cancelled. Refund of {{amount}} started', { amount: inr(back) }) : tx('Booking cancelled'));
              nav.popTo('Main', { screen: 'bookings' });
            }}
          />
        </BottomBar>
      }>
      <Section>
        <Row>
          {bookingPicture(b)}
          <View style={styles.fill}>
            <T weight={700}>{tx(b.title)}</T>
            <T size={12} color={colors.sub}>
              {whenText(b, d => tx(dayLabel(d)))}
            </T>
          </View>
        </Row>
      </Section>
      <Section>
        <SectionTitle title={tx('Why are you cancelling?')} />
        {cancelReasons.map(([title, text]) => (
          <Radio key={title} title={tx(title)} text={text ? tx(text) : undefined} on={reason === title} onPress={() => setReason(title)} />
        ))}
      </Section>
      <Section>
        <SectionTitle title={tx('Your refund')} />
        <KV k={back ? tx('Paid') : tx('Paid so far')} v={inr(back)} />
        <Divider />
        <Total k={tx('Refund')} v={inr(back)} />
        <T size={12.5} color={colors.sub}>
          {back ? tx('Goes back to the account you paid from.') : tx('You have not paid yet, so there is nothing to refund.')}
        </T>
      </Section>
    </Screen>
  );
}

// ---------------------------------------------------------------- issues

const reasonsFor = (b?: Booking): [string, string][] => [
  ...((b?.kind === 'medicine'
    ? [
        ['Wrong or missing item', ''],
        ['Damaged or expired', ''],
      ]
    : b?.kind === 'doctor'
    ? [
        ['Doctor did not join', ''],
        ['Visit was too short', ''],
      ]
    : b?.kind === 'lab'
    ? [
        ['Nobody came', ''],
        ['Report is late or wrong', ''],
      ]
    : b?.kind === 'ambulance'
    ? [
        ['Vehicle came late', ''],
        ['Wrong vehicle', ''],
      ]
    : b?.kind === 'service' || b?.kind === 'resale'
    ? [
        ['Nobody came', ''],
        ['Not as described', ''],
      ]
    : [
        ['Someone saw my records', ''],
        ['App problem', ''],
      ]) as [string, string][]),
  ['Charged too much', ''],
  ['Staff behaviour or safety', 'Goes straight to our safety team'],
];

export function RaiseIssueScreen({ route }: ScreenProps<'RaiseIssue'>) {
  const nav = useNav();
  const tx = useTx();
  const { demo, set } = useDemo();
  const b = demo.bookings.find(x => x.id === route.params?.id);
  const reasons = reasonsFor(b);
  const [reason, setReason] = useState(reasons[0]![0]);
  const [item, setItem] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [photo, setPhoto] = useState<string>();
  const [tried, setTried] = useState(false);
  const items = b?.kind === 'medicine' ? (b.items ?? []).map(medicineOf) : [];
  const submit = () => {
    setTried(true);
    if (text.trim().length < 5) {
      return;
    }
    const id = `DSP-${demo.seq}`;
    const amount = item ? medicineOf(item).price : b ? billTotal(b.bill) : 0;
    set(d => ({
      ...d,
      seq: d.seq + 1,
      issues: [
        {
          id,
          bookingId: b?.id ?? '',
          reason,
          item: item ? medicineOf(item).name : undefined,
          text: text.trim(),
          amount,
          photo,
          at: clock(),
          step: 3,
          notes: [],
        },
        ...d.issues,
      ],
    }));
    nav.replace('IssueStatus', { id });
  };
  return (
    <Screen
      title={tx('Report an issue')}
      subtitle={b ? `${b.title}, ${b.id}` : undefined}
      footer={
        <BottomBar>
          <Button style={styles.fill} title={tx('Submit')} onPress={submit} />
        </BottomBar>
      }>
      <Section>
        <SectionTitle title={tx('What went wrong?')} />
        {reasons.map(([title, note]) => (
          <Radio key={title} title={tx(title)} text={note ? tx(note) : undefined} on={reason === title} onPress={() => setReason(title)} />
        ))}
      </Section>
      <Section style={styles.form}>
        {items.length ? (
          <View style={styles.group}>
            <T size={12.5} weight={600}>
              {tx('Which item?')}
            </T>
            <Choices
              items={items.map(m => ({ id: m.id, title: m.name }))}
              value={item ? [item] : []}
              onChange={x => setItem(x === item ? null : x)}
            />
          </View>
        ) : null}
        <Field
          required
          multiline
          label={tx('Tell us more')}
          placeholder={tx('What happened?')}
          value={text}
          onChangeText={setText}
          maxLength={1000}
          error={tried && text.trim().length < 5 ? tx('Write a few words about the problem') : undefined}
        />
        {photo ? (
          <Row>
            <Image source={{ uri: photo }} style={styles.thumb} />
            <T weight={600} style={styles.fill}>
              {tx('Photo added')}
            </T>
            <IconButton icon={X} color={colors.sub} label={tx('Remove photo')} onPress={() => setPhoto(undefined)} />
          </Row>
        ) : (
          <Button
            kind="soft"
            icon={Camera}
            title={tx('Add a photo')}
            onPress={async () => {
              const uri = await pickPhoto('gallery');
              if (uri) {
                setPhoto(uri);
              }
            }}
          />
        )}
      </Section>
      {b ? <Note style={styles.note} text={tx('The payment for this booking is held until we settle this.')} /> : null}
    </Screen>
  );
}

export function IssueStatusScreen({ route }: ScreenProps<'IssueStatus'>) {
  const tx = useTx();
  const { demo, set } = useDemo();
  const [text, setText] = useState('');
  const issue = demo.issues.find(x => x.id === route.params.id);
  if (!issue) {
    return <Missing />;
  }
  const b = demo.bookings.find(x => x.id === issue.bookingId);
  return (
    <Screen
      title={tx('Issue {{id}}', { id: issue.id })}
      subtitle={b ? `${b.title}, ${b.id}` : undefined}
      footer={
        <BottomBar>
          <Button icon={Phone} style={styles.fill} title={tx('Call support')} onPress={() => demoOnly('calling support')} />
        </BottomBar>
      }>
      <Section>
        <Row>
          <ServiceImage name="helpdesk" box={58} />
          <View style={styles.fill}>
            <T size={17} weight={800} accessibilityRole="header">
              {b ? tx('We are checking with the provider') : tx('We are looking into this')}
            </T>
            <T size={12.5} color={colors.sub}>
              {tx('You get an alert when there is an answer')}
            </T>
          </View>
        </Row>
      </Section>
      <Section>
        <Steps
          done={issue.step}
          items={[
            [tx('Issue received'), issue.at],
            [tx('Payment held'), issue.at],
            [tx('Provider asked to reply'), ''],
            [tx('Decision'), ''],
            [tx('Refund or replacement'), ''],
          ]}
        />
      </Section>
      <Section>
        <KV k={tx('Problem')} v={tx(issue.reason)} />
        {issue.item ? <KV k={tx('Item')} v={issue.item} /> : null}
        {issue.amount ? <KV k={tx('Amount in question')} v={inr(issue.amount)} strong /> : null}
        <T>{issue.text}</T>
      </Section>
      <Section>
        <SectionTitle title={tx('Messages')} />
        <Row style={styles.top}>
          <Photo name="agent" width={34} height={34} round />
          <View style={styles.fill}>
            <T size={12.5} weight={700}>
              {tx('Anita, support')}
            </T>
            <T>{tx('Thank you. I have asked the provider to reply. This is a sample message.')}</T>
          </View>
        </Row>
        {issue.notes.map((n, i) => (
          <Row key={i} style={styles.top}>
            <IconBox icon={ShieldCheck} box={34} />
            <View style={styles.fill}>
              <T size={12.5} weight={700}>
                {tx('You')}
              </T>
              <T>{n}</T>
            </View>
          </Row>
        ))}
        <Field label={tx('Add details')} value={text} onChangeText={setText} maxLength={500} />
        <Button
          small
          kind="outline"
          disabled={!text.trim()}
          title={tx('Send')}
          style={styles.start}
          onPress={() => {
            set(d => ({ ...d, issues: d.issues.map(x => (x.id === issue.id ? { ...x, notes: [...x.notes, text.trim()] } : x)) }));
            setText('');
          }}
        />
      </Section>
    </Screen>
  );
}

const styles = themed(() => ({
  fill: { flex: 1, minWidth: 0 },
  top: { alignItems: 'flex-start' },
  start: { alignSelf: 'flex-start' },
  list: { paddingHorizontal: space.gutter, paddingTop: 12, paddingBottom: 16, gap: 10 },
  pad: { paddingHorizontal: space.gutter, paddingVertical: 14, gap: 12 },
  strip: { backgroundColor: colors.surface, paddingHorizontal: space.gutter, paddingVertical: 8 },
  invoice: { padding: 16, gap: 10 },
  form: { gap: 13 },
  group: { gap: 7 },
  thumb: { width: 52, height: 52, borderRadius: radius.md },
  note: { marginHorizontal: space.gutter, marginBottom: 12 },
}));
