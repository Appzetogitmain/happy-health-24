import React, { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { PageBar } from '@shared/components/PageBar';
import { useIsFocused } from '@react-navigation/native';
import {
  ALargeSmall,
  Bell,
  FileText,
  IndianRupee,
  Languages,
  LogOut,
  MapPin,
  MessageSquare,
  Navigation,
  Phone,
  ShieldCheck,
  Sliders,
  User,
  X,
} from '@shared/icons';
import { colors, radius, space, themed } from '@shared/theme';
import type { PhotoName, ServiceImageName } from '@shared/images';
import {
  BottomBar,
  Button,
  CheckRow,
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
  Toggle,
} from '@shared/components/ui';
import { Choices, Empty, IconBox, Item, LinkText, Radio, Segments } from '@shared/components/blocks';
import { SampleMap } from '@shared/components/SampleMap';
import { notify } from '@shared/components/Toast';
import { languages, useTx } from '@shared/i18n';
import { bookingPicture, demoOnly, MyFace, Screen, TabHeader } from '../components/Screen';
import { deleteAddress, fetchAddresses, fetchPatients, isUserApiConfigured } from '../lib/api';
import { useNav } from '../navigation/routes';
import { billTotal, seniorMode, useDemo, usePeople, type Demo } from '../store/demo';
import { useSession, type Consent } from '../store/session';
import { dayLabel, inr, longDate, shortDate } from '../utils/format';
import { formatPhone } from '../utils/validate';
import { openBooking } from './BookingArea';

// ---------------------------------------------------------------- alerts

type AlertItem = {
  id: string;
  group: 'Today' | 'Family' | 'Earlier';
  title: string;
  text: string;
  image?: ServiceImageName;
  photo?: PhotoName;
  open: () => void;
};
export function useAlerts(): AlertItem[] {
  const nav = useNav();
  const { demo } = useDemo();
  const tx = useTx();
  const live: AlertItem[] = demo.bookings
    .filter(b => b.status === 'confirmed')
    .slice(0, 4)
    .map(b => ({
      id: `${b.id}-${b.step}`,
      group: 'Today',
      title:
        b.kind === 'medicine'
          ? tx(b.time)
          : b.kind === 'doctor'
          ? tx('{{name}} confirmed your visit', { name: b.title })
          : tx('{{name}} booking is confirmed', { name: tx(b.title) }),
      text: b.kind === 'medicine' ? tx('Code {{code}} is ready', { code: b.code }) : `${tx(dayLabel(b.day))}, ${b.time}`,
      image: b.image,
      photo: b.photo,
      open: () => openBooking(nav, b),
    }));
  const issues: AlertItem[] = demo.issues.map(i => ({
    id: i.id,
    group: 'Today',
    title: tx('We received your issue {{id}}', { id: i.id }),
    text: tx('You get an alert when there is an answer'),
    image: 'helpdesk',
    open: () => nav.navigate('IssueStatus', { id: i.id }),
  }));
  if (isUserApiConfigured()) {
    return [...issues, ...live];
  }
  return [
    ...issues,
    ...live,
    {
      id: 'sos',
      group: 'Family',
      title: tx('See how a family SOS looks'),
      text: tx('Sample emergency alert'),
      photo: 'woman',
      open: () => nav.navigate('SosIncoming'),
    },
    ...(demo.invite === 'open'
      ? [
          {
            id: 'invite',
            group: 'Family' as const,
            title: tx('{{name}} invited you', { name: 'SURESH PATEL' }),
            text: tx('Join his family group'),
            photo: 'rohan' as const,
            open: () => nav.navigate('AcceptInvite'),
          },
        ]
      : []),
    {
      id: 'report',
      group: 'Earlier',
      title: tx('Lipid profile report is ready'),
      text: tx('Saved in your Health Locker'),
      image: 'lab',
      open: () => nav.navigate('LabReport'),
    },
    {
      id: 'refill',
      group: 'Earlier',
      title: tx('Telma 40 ends in 3 days'),
      text: tx('Reorder in one tap'),
      image: 'medicines',
      open: () => nav.navigate('Refills'),
    },
    {
      id: 'vaccine',
      group: 'Earlier',
      title: tx('Vaccination due for Aarav'),
      text: tx('4 January'),
      image: 'syringe',
      open: () => nav.navigate('Vaccination'),
    },
  ];
}

export function AlertsTab() {
  const tx = useTx();
  const focused = useIsFocused();
  const { demo, set } = useDemo();
  const alerts = useAlerts();
  const read = (ids: string[]) => set((d: Demo) => ({ ...d, readAlerts: [...new Set([...d.readAlerts, ...ids])] }));
  const unread = alerts.some(a => !demo.readAlerts.includes(a.id));
  return (
    <Page
      header={
        <TabHeader title={tx('Alerts')}>
          {unread ? (
            <View style={styles.mark}>
              <LinkText title={tx('Mark all read')} onPress={() => read(alerts.map(a => a.id))} />
            </View>
          ) : null}
        </TabHeader>
      }>
      {focused ? <PageBar /> : null}
      {(['Today', 'Family', 'Earlier'] as const).map(g => {
        const list = alerts.filter(a => a.group === g);
        return list.length ? (
          <Section key={g}>
            <T size={12.5} weight={700} color={colors.sub}>
              {tx(g)}
            </T>
            <View>
              {list.map((a, i) => (
                <Item
                  key={a.id}
                  first={i === 0}
                  left={a.photo ? <Photo name={a.photo} width={44} height={44} /> : <ServiceImage name={a.image ?? 'clipboard'} box={44} />}
                  title={a.title}
                  text={a.text}
                  right={demo.readAlerts.includes(a.id) ? null : <View style={styles.unread} accessible accessibilityLabel={tx('New')} />}
                  onPress={() => {
                    read([a.id]);
                    a.open();
                  }}
                />
              ))}
            </View>
          </Section>
        ) : null;
      })}
    </Page>
  );
}

// ---------------------------------------------------------------- account

export function AccountTab() {
  const nav = useNav();
  const tx = useTx();
  const focused = useIsFocused();
  const { session, logout } = useSession();
  const { demo, set } = useDemo();
  const people = usePeople();
  const [choosing, setChoosing] = useState(false);
  const person = people.some(p => p.id === demo.activePerson) ? demo.activePerson : 'Myself';
  const p = session.profile;
  const refunds = demo.bookings.filter(b => b.refund).length;
  const language = languages.find(l => l.code === (session.language ?? 'en'));
  return (
    <Page
      header={
        <TabHeader title={tx('Account')}>
          <IconButton icon={MessageSquare} label={tx('Help')} onPress={() => nav.navigate('HelpSupport')} />
        </TabHeader>
      }>
      {focused ? <PageBar /> : null}
      <Section>
        <Row>
          <MyFace box={60} uri={p?.photoUri} />
          <View style={styles.fill}>
            <T size={16} weight={800}>
              {p?.name ?? ''}
            </T>
            <T size={12.5} color={colors.sub}>
              {session.phone ? `+91 ${formatPhone(session.phone)}` : p?.email ?? ''}
            </T>
            {p?.bloodGroup ? (
              <T size={12.5} color={colors.sub}>
                {tx('Blood group {{group}}', { group: p.bloodGroup })}
              </T>
            ) : null}
          </View>
          <Button small kind="outline" title={tx('Edit')} onPress={() => nav.navigate('ProfileSetup', { edit: true })} />
        </Row>
      </Section>
      <Section>
        <View>
          <Item
            first
            left={<IconBox icon={User} />}
            title={tx('For {{name}}', { name: tx(person) })}
            text={tx('Choose family member')}
            onPress={() => setChoosing(!choosing)}
          />
          {choosing ? (
            <View>
              {people.map(p => (
                <Radio
                  key={p.id}
                  title={tx(p.id)}
                  text={p.name}
                  on={p.id === person}
                  onPress={() => {
                    set(d => ({ ...d, activePerson: p.id }));
                    setChoosing(false);
                  }}
                />
              ))}
            </View>
          ) : null}
          <Item
            left={<IconBox icon={Languages} />}
            title={tx('Language')}
            text={language?.name ?? 'English'}
            onPress={() => nav.navigate('Language', { change: true })}
          />
          <Item
            left={<IconBox icon={ALargeSmall} />}
            title={tx('Text size')}
            text={tx('Large text and high contrast')}
            right={<Toggle label={tx('Large text and high contrast')} on={demo.contrast} onChange={() => set(seniorMode)} />}
          />
        </View>
      </Section>
      <Section>
        <View>
          <Item
            first
            left={<ServiceImage name="heart" box={42} />}
            title={tx('My family')}
            text={tx('{{n}} members', { n: demo.members.length + 1 })}
            onPress={() => nav.navigate('FamilyCluster')}
          />
          <Item
            left={<ServiceImage name="locker" box={42} />}
            title={tx('Health Locker')}
            text={tx('{{n}} records', { n: demo.records.length })}
            onPress={() => nav.navigate('Main', { screen: 'locker' })}
          />
          <Item
            left={<ServiceImage name="medicines" box={42} />}
            title={tx('Refill reminders')}
            text={tx('{{n}} medicines', { n: isUserApiConfigured() ? Object.keys(demo.refills).length : 3 })}
            onPress={() => nav.navigate('Refills')}
          />
        </View>
      </Section>
      <Section>
        <View>
          <Item
            first
            left={<IconBox icon={MapPin} />}
            title={tx('Addresses')}
            text={tx('{{n}} saved', { n: demo.addresses.length })}
            onPress={() => nav.navigate('AddressPicker')}
          />
          <Item
            left={<IconBox icon={IndianRupee} />}
            title={tx('Payments and refunds')}
            text={refunds ? (refunds === 1 ? tx('1 refund in progress') : tx('{{n}} refunds in progress', { n: refunds })) : undefined}
            onPress={() => nav.navigate('Refunds')}
          />
          <Item
            left={<IconBox icon={Sliders} />}
            title={tx('Preferences')}
            text={tx('Text size and theme')}
            onPress={() => nav.navigate('Preferences')}
          />
        </View>
      </Section>
      <Section>
        <View>
          <Item first left={<IconBox icon={MessageSquare} />} title={tx('Help and support')} onPress={() => nav.navigate('HelpSupport')} />
          <Item left={<IconBox icon={FileText} />} title={tx('Terms, privacy and consent')} onPress={() => nav.navigate('Legal')} />
          <Item
            left={<IconBox icon={LogOut} />}
            title={tx('Log out')}
            text={tx('Demo build: this clears the sample data')}
            onPress={logout}
          />
          <Item
            left={<IconBox icon={X} tone="bad" />}
            title={tx('Delete my account and data')}
            onPress={() => nav.navigate('DeleteAccount')}
          />
        </View>
      </Section>
    </Page>
  );
}

// ---------------------------------------------------------------- address form

export function AddressesScreen() {
  const nav = useNav();
  const tx = useTx();
  const { set } = useDemo();
  const { session } = useSession();
  const isServer = isUserApiConfigured();
  const [livePatientId, setLivePatientId] = useState<string | null>(null);
  const [liveAddresses, setLiveAddresses] = useState<Array<{ id: string; label: string; line1: string; city: string; postalCode: string }>>([]);
  useEffect(() => {
    if (!isServer || !session.authToken) return;
    fetchPatients(session.authToken)
      .then(res => {
        const self = res.items.find(p => p.kind === 'self') ?? res.items[0];
        if (!self) return;
        setLivePatientId(self.id);
        return fetchAddresses(session.authToken!, self.id).then(a => setLiveAddresses(a.items));
      })
      .catch(() => {});
  }, [isServer, session.authToken]);
  const [house, setHouse] = useState('');
  const [street, setStreet] = useState('');
  const [landmark, setLandmark] = useState('');
  const [district, setDistrict] = useState('VADODARA');
  const [pincode, setPincode] = useState('');
  const [lift, setLift] = useState(false);
  const [label, setLabel] = useState('Home');
  const [tried, setTried] = useState(false);
  const pinOk = /^[1-9]\d{5}$/.test(pincode);
  const save = () => {
    setTried(true);
    if (!house.trim() || street.trim().length < 3 || district.trim().length < 3 || !pinOk) {
      return;
    }
    set(d => {
      const id = `a${d.seq}`;
      const line = [house, street, district].map(x => x.trim()).join(', ');
      return {
        ...d,
        seq: d.seq + 1,
        addressId: id,
        addresses: [...d.addresses, { id, label, line, pincode, landmark: landmark.trim() || undefined, lift }],
      };
    });
    notify(tx('Address saved and selected'));
    nav.goBack();
  };
  const upper = (set_: (v: string) => void) => (v: string) => set_(v.toUpperCase());
  const missing = (bad: boolean, text: string) => (tried && bad ? text : undefined);
  return (
    <Screen
      title={tx('Add address')}
      footer={
        <BottomBar>
          <Button style={styles.fill} title={tx('Save address')} onPress={save} />
        </BottomBar>
      }>
      <SampleMap height={170} pin={[195, 150]} />
      {isServer && liveAddresses.length > 0 && livePatientId ? (
        <Section style={styles.form}>
          <SectionTitle title={tx('Saved addresses')} />
          {liveAddresses.map((addr, idx) => (
            <Item
              key={addr.id}
              first={idx === 0}
              left={<IconBox icon={MapPin} />}
              title={addr.label}
              text={`${addr.line1}, ${addr.city} ${addr.postalCode}`}
              right={
                <LinkText
                  title={tx('Delete')}
                  onPress={() => {
                    if (!session.authToken) return;
                    deleteAddress(session.authToken, livePatientId, addr.id)
                      .then(() => {
                        setLiveAddresses(prev => prev.filter(x => x.id !== addr.id));
                        notify(tx('Address deleted'));
                      })
                      .catch(() => notify(tx('Could not delete address')));
                  }}
                />
              }
            />
          ))}
        </Section>
      ) : null}
      <Section style={styles.form}>
        <Row>
          <MapPin size={17} color={colors.link} />
          <T weight={600} style={styles.fill}>
            {tx('Sample map. Type the address below')}
          </T>
          <LinkText title={tx('Move pin')} onPress={() => demoOnly('moving the pin')} />
        </Row>
        <Field
          required
          label={tx('House, floor')}
          value={house}
          onChangeText={upper(setHouse)}
          placeholder="12, 2ND FLOOR"
          error={missing(!house.trim(), tx('Enter the house number'))}
        />
        <Field
          required
          label={tx('Street and area')}
          value={street}
          onChangeText={upper(setStreet)}
          placeholder="SHANTI NAGAR, KARELIBAUG"
          error={missing(street.trim().length < 3, tx('Enter the street and area'))}
        />
        <Field label={tx('Landmark')} value={landmark} onChangeText={upper(setLandmark)} placeholder="NEAR WATER TANK" />
        <Row style={styles.top}>
          <Field
            required
            style={styles.fill}
            label={tx('District')}
            value={district}
            onChangeText={upper(setDistrict)}
            error={missing(district.trim().length < 3, tx('Enter the district'))}
          />
          <Field
            required
            style={styles.fill}
            label={tx('Pincode')}
            value={pincode}
            onChangeText={v => setPincode(v.replace(/\D/g, '').slice(0, 6))}
            keyboardType="number-pad"
            placeholder="390018"
            error={missing(!pinOk, tx('Enter 6 digits'))}
          />
        </Row>
        <CheckRow title={tx('There is a lift')} checked={lift} onChange={setLift} />
        <Choices items={['Home', 'Work', 'Family'].map(x => ({ id: x, title: tx(x) }))} value={[label]} onChange={setLabel} />
      </Section>
    </Screen>
  );
}

// ---------------------------------------------------------------- preferences

function ConsentToggle({ name, label }: { name: 'whatsapp' | 'offers'; label: string }) {
  const { session, update } = useSession();
  const consent = session.consent;
  return (
    <Toggle
      label={label}
      on={!!consent?.[name]}
      // Every change is dated, because consent law asks when it was given.
      onChange={on => consent && update({ consent: { ...consent, [name]: on, agreedAt: new Date().toISOString() } as Consent })}
    />
  );
}

export function PreferencesScreen() {
  const nav = useNav();
  const tx = useTx();
  const { session } = useSession();
  const { demo, set } = useDemo();
  const language = languages.find(l => l.code === (session.language ?? 'en'));
  const sizes: [string, number, number][] = [
    ['Standard', 1, 13],
    ['Large', 1.12, 16],
    ['Largest', 1.24, 19],
  ];
  return (
    <Screen title={tx('Preferences')}>
      <Section>
        <SectionTitle title={tx('Language')} />
        <Item
          first
          left={<IconBox icon={MessageSquare} />}
          title={language?.name ?? 'English'}
          text={tx('22 Indian languages and English')}
          onPress={() => nav.navigate('Language', { change: true })}
        />
      </Section>
      <Section>
        <SectionTitle title={tx('Text size')} />
        <Row gap={8}>
          {sizes.map(([name, scale, sample]) => {
            const on = demo.textScale === scale;
            return (
              <Pressable
                key={name}
                onPress={() => set(d => ({ ...d, textScale: scale }))}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                accessibilityLabel={tx(name)}
                style={[styles.size, on && styles.sizeOn]}>
                <T size={sample / demo.textScale} weight={600} color={on ? colors.link : colors.ink} maxFontSizeMultiplier={1}>
                  {tx(name)}
                </T>
              </Pressable>
            );
          })}
        </Row>
        <Item
          left={<IconBox icon={User} />}
          title={tx('Senior mode')}
          text={tx('Largest text and high contrast in one tap')}
          right={<Toggle label={tx('Senior mode')} on={demo.contrast} onChange={() => set(seniorMode)} />}
        />
      </Section>
      <Section>
        <SectionTitle title={tx('Theme')} />
        <Choices
          items={[
            { id: 'light', title: tx('Light') },
            { id: 'dark', title: tx('Dark') },
            { id: 'phone', title: tx('Same as phone') },
          ]}
          value={[demo.theme]}
          onChange={theme => set(d => ({ ...d, theme }))}
        />
      </Section>
      <Section>
        <SectionTitle title={tx('Data and messages')} />
        <View>
          <Item
            first
            left={<IconBox icon={Navigation} />}
            title={tx('Low-data mode')}
            text={tx('Smaller images. Starts with the live app')}
            right={<Toggle label={tx('Low-data mode')} on={demo.lowData} onChange={lowData => set(d => ({ ...d, lowData }))} />}
          />
          <Item
            left={<IconBox icon={MessageSquare} />}
            title={tx('WhatsApp updates')}
            text={tx('Bookings, reports and refills')}
            right={<ConsentToggle name="whatsapp" label={tx('WhatsApp updates')} />}
          />
          <Item
            left={<IconBox icon={Bell} />}
            title={tx('Offers and health tips')}
            right={<ConsentToggle name="offers" label={tx('Offers and health tips')} />}
          />
        </View>
      </Section>
    </Screen>
  );
}

// ---------------------------------------------------------------- payments

export function RefundsScreen() {
  const nav = useNav();
  const tx = useTx();
  const { demo } = useDemo();
  const [tab, setTab] = useState(0);
  const refunds = demo.bookings
    .filter(b => b.refund)
    .map(b => ({
      key: `r${b.id}`,
      b,
      refund: true,
      title: tx('Refund, {{name}}', { name: b.title }),
      text: tx('To {{pay}}', { pay: tx(b.pay) }),
      amount: `+ ${inr(b.refund!)}`,
      state: 'In progress',
    }));
  const payments = demo.bookings
    .filter(b => b.bill.length && b.status !== 'cancelled')
    .map(b => {
      const due = b.status === 'confirmed' && b.pay.startsWith('Cash');
      return {
        key: b.id,
        b,
        refund: false,
        title: tx(b.title),
        text: `${shortDate(b.day)}, ${tx(b.pay)}`,
        amount: inr(billTotal(b.bill)),
        state: due ? 'To pay' : 'Paid',
      };
    });
  const list = tab === 0 ? [...refunds, ...payments] : tab === 1 ? payments : refunds;
  return (
    <Screen
      title={tx('Payments and refunds')}
      top={
        <Segments
          items={[tx('All'), tx('Payments'), refunds.length ? tx('Refunds {{n}}', { n: refunds.length }) : tx('Refunds')]}
          value={tab}
          onChange={setTab}
        />
      }>
      <Section>
        <View>
          {list.map((x, i) => (
            <Item
              key={x.key}
              first={i === 0}
              left={x.refund ? <IconBox icon={IndianRupee} tone="ok" box={44} /> : bookingPicture(x.b, 44)}
              title={x.title}
              text={x.text}
              right={
                <View style={styles.end}>
                  <T weight={700} color={x.refund ? colors.good : colors.ink}>
                    {x.amount}
                  </T>
                  <T size={11.5} weight={500} color={x.state === 'Paid' ? colors.good : colors.amber}>
                    {tx(x.state)}
                  </T>
                </View>
              }
              onPress={() => nav.navigate('Invoice', { id: x.b.id })}
            />
          ))}
        </View>
        {list.length ? null : <Empty image="clipboard" title={tx('Nothing here yet')} />}
      </Section>
      <Note style={styles.note} text={tx('Refunds always go back to the account or card you paid from.')} />
    </Screen>
  );
}

// ---------------------------------------------------------------- help

export function HelpSupportScreen() {
  const nav = useNav();
  const tx = useTx();
  const { demo } = useDemo();
  return (
    <Screen title={tx('Help')}>
      <Section>
        <Row>
          <Photo name="agent" width={54} height={54} round label={tx('Care team member')} />
          <View style={styles.fill}>
            <T size={15} weight={700}>
              {tx('Talk to our care team')}
            </T>
            <T size={12.5} color={colors.sub}>
              {tx('In your language')}
            </T>
          </View>
        </Row>
        <Row gap={8}>
          <Button icon={Phone} style={styles.fill} title={tx('Call')} onPress={() => demoOnly('calling support')} />
          <Button kind="outline" icon={MessageSquare} style={styles.fill} title={tx('Chat')} onPress={() => demoOnly('support chat')} />
        </Row>
      </Section>
      {demo.issues.length ? (
        <Section>
          <SectionTitle title={tx('Your open issues')} />
          <View>
            {demo.issues.map((x, i) => (
              <Item
                key={x.id}
                first={i === 0}
                left={<ServiceImage name="helpdesk" box={42} />}
                title={tx(x.reason)}
                text={x.id}
                onPress={() => nav.navigate('IssueStatus', { id: x.id })}
              />
            ))}
          </View>
        </Section>
      ) : null}
      <Section>
        <SectionTitle title={tx('Help with a recent booking')} />
        <View>
          {demo.bookings.slice(0, 4).map((b, i) => (
            <Item
              key={b.id}
              first={i === 0}
              left={bookingPicture(b, 42)}
              title={tx(b.title)}
              text={`${tx(b.text)}, ${tx(dayLabel(b.day))}`}
              onPress={() => nav.navigate('RaiseIssue', { id: b.id })}
            />
          ))}
        </View>
      </Section>
    </Screen>
  );
}

// ---------------------------------------------------------------- legal

const documents: [string, string][] = [
  ['Terms of use', 'Final text comes from the client’s lawyer'],
  ['Privacy Policy', 'Final text comes from the client’s lawyer'],
  ['Refund and cancellation', 'Final text comes from the client’s lawyer'],
  ['Ambulance disclaimer', 'Private service, not 108'],
];
export function LegalScreen() {
  const nav = useNav();
  const tx = useTx();
  const { session } = useSession();
  const given = session.consent ? tx('Given {{date}}', { date: longDate(session.consent.agreedAt.slice(0, 10)) }) : '';
  return (
    <Screen title={tx('Terms and privacy')}>
      <Section>
        <View>
          {documents.map(([title, text], i) => (
            <Item
              key={title}
              first={i === 0}
              left={<IconBox icon={FileText} />}
              title={tx(title)}
              text={tx(text)}
              onPress={() => nav.navigate('LegalText', { doc: title })}
            />
          ))}
        </View>
      </Section>
      <Section>
        <SectionTitle title={tx('My consent')} />
        <View>
          <Item
            first
            left={<IconBox icon={ShieldCheck} />}
            title={tx('Share details with providers I book')}
            text={given}
            right={<Tag tone="plain" text={tx('Needed')} />}
          />
          <Item
            left={<IconBox icon={MessageSquare} />}
            title={tx('WhatsApp updates')}
            text={session.consent?.whatsapp ? given : tx('Not given')}
            right={<ConsentToggle name="whatsapp" label={tx('WhatsApp updates')} />}
          />
          <Item
            left={<IconBox icon={Bell} />}
            title={tx('Health tips and offers')}
            text={session.consent?.offers ? given : tx('Not given')}
            right={<ConsentToggle name="offers" label={tx('Health tips and offers')} />}
          />
        </View>
      </Section>
    </Screen>
  );
}

export function LegalTextScreen({ route }: { route: { params: { doc: string } } }) {
  const tx = useTx();
  const ambulance = route.params.doc === 'Ambulance disclaimer';
  return (
    <Screen title={tx(route.params.doc)}>
      <Section>
        <T size={14}>
          {ambulance
            ? tx('Ambulances in this app are private. They are not the government 108 service. In an emergency, call 108 or 112 first.')
            : tx('The final text is not written yet. The client’s lawyer provides it before the app is released, and it will open here.')}
        </T>
      </Section>
      <Note tone="warn" style={styles.note} text={tx('Demo build: this is not a legal document.')} />
    </Screen>
  );
}

export function DeleteAccountScreen() {
  const nav = useNav();
  const tx = useTx();
  const { logout } = useSession();
  const { demo } = useDemo();
  const [sure, setSure] = useState(false);
  const active = demo.bookings.filter(b => b.status === 'confirmed').length;
  const lost: [ServiceImageName, string, string][] = [
    ['locker', tx('{{n}} health records', { n: demo.records.length }), tx('They are removed for good')],
    ['heart', tx('Family group and SOS'), tx('Members will be told you left')],
    ['clipboard', tx('Bookings and prescriptions'), ''],
  ];
  return (
    <Screen
      title={tx('Delete account and data')}
      footer={
        <BottomBar>
          <Button kind="outline" style={styles.fill} title={tx('Keep account')} onPress={nav.goBack} />
          <Button kind="danger" style={styles.fill} disabled={!sure || active > 0} title={tx('Delete')} onPress={logout} />
        </BottomBar>
      }>
      <Section>
        <T size={19} weight={800} accessibilityRole="header">
          {tx('This cannot be undone')}
        </T>
        <T color={colors.sub}>{tx('You lose access to these on all your devices:')}</T>
        <View>
          {lost.map(([image, title, text], i) => (
            <Item key={title} first={i === 0} left={<ServiceImage name={image} box={44} />} title={title} text={text} />
          ))}
        </View>
      </Section>
      <Section>
        <Note text={tx('Invoices are kept for the period the law requires, then deleted.')} />
        {active ? (
          <Note
            tone="warn"
            text={
              active === 1
                ? tx('You have 1 active booking. Complete or cancel it first.')
                : tx('You have {{n}} active bookings. Complete or cancel them first.', { n: active })
            }
            action={tx('View')}
            onAction={() => nav.popTo('Main', { screen: 'bookings' })}
          />
        ) : null}
      </Section>
      <Section>
        <CheckRow title={tx('I understand my data will be deleted')} checked={sure} onChange={setSure} />
      </Section>
    </Screen>
  );
}

const styles = themed(() => ({
  fill: { flex: 1, minWidth: 0 },
  top: { alignItems: 'flex-start' },
  end: { alignItems: 'flex-end' },
  form: { gap: 13 },
  mark: { paddingHorizontal: 10 },
  unread: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.primary },
  note: { marginHorizontal: space.gutter, marginBottom: 12 },
  size: {
    flex: 1,
    minHeight: 58,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.control,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  sizeOn: { borderColor: colors.primary, backgroundColor: colors.tint },
}));
