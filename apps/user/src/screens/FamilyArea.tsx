import React, { useEffect, useState } from 'react';
import { Pressable, StatusBar, Vibration, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bell, CalendarDays, Check, MapPin, Navigation, Phone, Plus, ShieldCheck, X } from '@shared/icons';
import { colors, radius, space, themed } from '@shared/theme';
import {
  BottomBar,
  Button,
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
import { Choices, Face, IconBox, Item, LinkText } from '@shared/components/blocks';
import { SampleMap } from '@shared/components/SampleMap';
import { notify } from '@shared/components/Toast';
import { useTx } from '@shared/i18n';
import { callEmergency, demoOnly, MyFace, Screen } from '../components/Screen';
import { useNav } from '../navigation/routes';
import { useSos } from '../components/useSos';
import { nick, useDemo } from '../store/demo';
import { fetchFamilyInvitations, fetchPatients, isUserApiConfigured, openSosIncident } from '../lib/api';
import { useSession } from '../store/session';
import { clock, dayLabel, isoDay, shortDate } from '../utils/format';
import { cleanPhone, formatPhone, isName, isPhone } from '../utils/validate';

const MAX_MEMBERS = 4; // Five people with the account holder (SOW limit).
const PALE_RED = '#FFE9E9';
const DARK_RED = '#A51D1D';

export function FamilyClusterScreen() {
  const sos = useSos();
  const nav = useNav();
  const tx = useTx();
  const { session } = useSession();
  const { demo, set } = useDemo();
  const isServer = isUserApiConfigured();
  const [liveMembers, setLiveMembers] = useState<Array<{ id: string; fullName: string; kind: string }>>([]);
  const [liveInvites, setLiveInvites] = useState<Array<{ id: string; relationship: string; status: string }>>([]);

  useEffect(() => {
    if (!isServer || !session.authToken) return;
    Promise.all([fetchPatients(session.authToken), fetchFamilyInvitations(session.authToken)])
      .then(([p, inv]) => {
        setLiveMembers(p.items);
        setLiveInvites(inv.items);
      })
      .catch(() => {});
  }, [isServer, session.authToken]);

  if (isServer) {
    return (
      <Screen title={tx('My family')} subtitle={tx('Synced with server')}>
        <Section>
          <SectionTitle title={tx('Patients on your account')} />
          {liveMembers.length === 0 ? (
            <T color={colors.sub}>{tx('No family members added yet.')}</T>
          ) : (
            liveMembers.map((m, i) => (
              <Item key={m.id} first={i === 0} title={m.fullName} text={m.kind} />
            ))
          )}
        </Section>
        <Section>
          <SectionTitle title={tx('Invitations')} />
          {liveInvites.length === 0 ? (
            <T color={colors.sub}>{tx('No pending invitations.')}</T>
          ) : (
            liveInvites.map((inv, i) => (
              <Item key={inv.id} first={i === 0} title={inv.relationship} text={inv.status} />
            ))
          )}
        </Section>
      </Screen>
    );
  }

  const active = demo.members.filter(m => m.status === 'active').length + 1;
  const invited = demo.members.length + 1 - active;
  const full = demo.members.length >= MAX_MEMBERS;
  const [editing, setEditing] = useState(false);
  return (
    <Screen
      title={tx('My family')}
      subtitle={tx('{{n}} joined, {{m}} invited', { n: active, m: invited })}
      footer={
        <BottomBar>
          <Button
            style={styles.fill}
            disabled={full}
            title={full ? tx('Family is full: 5 members') : tx('Add family member')}
            onPress={() => nav.navigate('AddMember')}
          />
        </BottomBar>
      }>
      <Section>
        <Pressable onPress={sos} accessibilityRole="button" accessibilityLabel={tx('Emergency alert')} style={styles.sosCard}>
          <View style={styles.sosRound}>
            <T size={17} weight={800} color={colors.bad}>
              SOS
            </T>
          </View>
          <View style={styles.fill}>
            <T size={16} weight={700} color={colors.white}>
              {tx('Emergency alert')}
            </T>
            <T size={12.5} color={PALE_RED}>
              {tx('Tap twice quickly. A siren rings on their phones with your location.')}
            </T>
          </View>
        </Pressable>
      </Section>
      <Section>
        <SectionTitle
          title={tx('Members')}
          action={demo.members.length ? (editing ? tx('Done') : tx('Edit')) : undefined}
          onAction={() => setEditing(!editing)}
        />
        <View>
          <Item
            first
            left={<MyFace box={46} uri={session.profile?.photoUri} />}
            title={session.profile?.name ?? tx('You')}
            text={tx('You, main account')}
            right={<Tag tone="info" text={tx('Owner')} />}
          />
          {demo.members.map(m => (
            <Item
              key={m.id}
              left={<Face photo={m.photo} name={m.name} round />}
              title={m.name}
              text={tx(m.relation)}
              right={
                editing ? (
                  <Button
                    small
                    kind="softDanger"
                    title={tx('Remove')}
                    onPress={() => set(d => ({ ...d, members: d.members.filter(x => x.id !== m.id) }))}
                  />
                ) : m.status === 'active' ? (
                  <Tag text={tx('Active')} />
                ) : (
                  <Row gap={8}>
                    <Tag tone="warn" text={tx('Invited')} />
                    <LinkText
                      title={tx('Remind')}
                      onPress={() => notify(tx('Demo build: no message was sent to {{name}}', { name: m.name }))}
                    />
                  </Row>
                )
              }
            />
          ))}
        </View>
      </Section>
      <Section>
        <SectionTitle title={tx('Members can')} />
        <View>
          <Item
            first
            left={<IconBox icon={CalendarDays} />}
            title={tx('Book for each other')}
            text={tx('Doctors, tests and medicines')}
            right={
              <Toggle
                label={tx('Book for each other')}
                on={demo.bookForEachOther}
                onChange={on => set(d => ({ ...d, bookForEachOther: on }))}
              />
            }
          />
          <Item
            left={<IconBox icon={Bell} />}
            title={tx('Receive my SOS')}
            text={tx('Cannot be turned off for active members')}
            right={<Check size={18} color={colors.good} strokeWidth={3} />}
          />
        </View>
      </Section>
    </Screen>
  );
}

const relations = ['Spouse', 'Son', 'Daughter', 'Parent', 'Other'];
export function AddMemberScreen() {
  const nav = useNav();
  const tx = useTx();
  const { demo, set } = useDemo();
  const { session } = useSession();
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [relation, setRelation] = useState<string | null>(null);
  const [tried, setTried] = useState(false);
  const full = demo.members.length >= MAX_MEMBERS;
  const own = phone === session.phone;
  const known = demo.members.some(m => m.phone === phone);
  const ok = isPhone(phone) && !own && !known && isName(name) && !!relation && !full;
  const send = () => {
    setTried(true);
    if (!ok) {
      return;
    }
    set(d => ({
      ...d,
      seq: d.seq + 1,
      members: [...d.members, { id: `m${d.seq}`, name: name.trim(), relation, status: 'invited', phone }],
    }));
    notify(tx('Added as invited. Demo build: no SMS was sent.'));
    nav.goBack();
  };
  return (
    <Screen
      title={tx('Add family member')}
      footer={
        <BottomBar>
          <Button style={styles.fill} disabled={full} title={full ? tx('Family is full: 5 members') : tx('Send invite')} onPress={send} />
        </BottomBar>
      }>
      {full ? <Note tone="warn" style={styles.note} text={tx('Remove a member from My family to add someone new.')} /> : null}
      <Section style={styles.form}>
        <Field
          required
          label={tx('Mobile number')}
          value={formatPhone(phone)}
          onChangeText={v => setPhone(cleanPhone(v))}
          keyboardType="phone-pad"
          placeholder="98250 55578"
          error={
            !tried
              ? undefined
              : own
              ? tx('This is your own number')
              : known
              ? tx('This number is already in your family')
              : isPhone(phone)
              ? undefined
              : tx('Enter a 10-digit mobile number')
          }
        />
        <Field
          required
          label={tx('Name')}
          value={name}
          onChangeText={v => setName(v.toUpperCase())}
          autoCapitalize="characters"
          error={tried && !isName(name) ? tx('Enter the name') : undefined}
        />
        <View style={styles.group}>
          <T size={12.5} weight={600}>
            {tx('Relation')}
            <T size={12.5} color={colors.bad}>
              {' *'}
            </T>
          </T>
          <Choices items={relations.map(r => ({ id: r, title: tx(r) }))} value={relation ? [relation] : []} onChange={setRelation} />
          {tried && !relation ? (
            <T size={11.5} color={colors.bad}>
              {tx('Choose one')}
            </T>
          ) : null}
        </View>
      </Section>
      <Section>
        <Item
          first
          left={<ServiceImage name="video" box={54} />}
          title={tx('If they are new to Happy Health 24')}
          text={tx('They get an SMS with your name and links for Android and iPhone. They join your family when they register.')}
        />
      </Section>
      <Section>
        <SectionTitle title={tx('What they will see')} />
        {[tx('Your name and SOS alerts'), tx('Bookings they make for you')].map(s => (
          <Row key={s} gap={8}>
            <Check size={15} color={colors.good} strokeWidth={3} />
            <T style={styles.fill}>{s}</T>
          </Row>
        ))}
        <Row gap={8}>
          <X size={15} color={colors.bad} strokeWidth={3} />
          <T style={styles.fill}>{tx('Not your Health Locker, unless you share it')}</T>
        </Row>
      </Section>
    </Screen>
  );
}

export function AcceptInviteScreen() {
  const nav = useNav();
  const tx = useTx();
  const { session } = useSession();
  const { demo, set } = useDemo();
  const answer = (invite: 'joined' | 'declined') => {
    set(d => ({ ...d, invite }));
    notify(invite === 'joined' ? tx('You joined the family') : tx('Invite declined'));
    nav.goBack();
  };
  return (
    <Screen
      title={tx('Family invite')}
      footer={
        <BottomBar>
          {demo.invite === 'open' ? (
            <>
              <Button kind="outline" style={styles.fill} title={tx('Decline')} onPress={() => answer('declined')} />
              <Button style={styles.fill} title={tx('Join family')} onPress={() => answer('joined')} />
            </>
          ) : (
            <Button style={styles.fill} title={demo.invite === 'joined' ? tx('Already joined') : tx('You declined this')} disabled />
          )}
        </BottomBar>
      }>
      <Section style={styles.hero}>
        <Row gap={0}>
          <Photo name="rohan" width={78} height={78} round label="SURESH PATEL" />
          <View style={styles.join}>
            <Plus size={18} color={colors.white} strokeWidth={3} />
          </View>
          <MyFace box={78} uri={session.profile?.photoUri} />
        </Row>
        <T size={19} weight={800} style={styles.center} accessibilityRole="header">
          {tx('{{name}} invited you to join his family', { name: 'SURESH PATEL' })}
        </T>
        <T size={13.5} color={colors.sub} style={styles.center}>
          {tx('You can book care for each other and get emergency alerts.')}
        </T>
      </Section>
      <Section>
        <SectionTitle title={tx('If you accept')} />
        {['SOS alerts will ring loudly, even on silent', 'Your name and photo are visible to the family', 'You can leave at any time'].map(
          s => (
            <Row key={s} gap={8}>
              <Check size={15} color={colors.good} strokeWidth={3} />
              <T style={styles.fill}>{tx(s)}</T>
            </Row>
          ),
        )}
      </Section>
    </Screen>
  );
}

// ---------------------------------------------------------------- SOS

/** The demo must never look as if help is coming. */
function DemoWarning() {
  const tx = useTx();
  return (
    <View style={styles.warning}>
      <T weight={700} color={colors.bad} style={styles.center}>
        {tx('Demo: nobody is alerted. In a real emergency call 108 or 112.')}
      </T>
    </View>
  );
}

export function SosCountdownScreen() {
  const nav = useNav();
  const tx = useTx();
  const insets = useSafeAreaInsets();
  const { demo } = useDemo();
  const [left, setLeft] = useState(3);
  const [paused, setPaused] = useState(false);
  const members = demo.members.slice(0, 4);
  const address = demo.addresses.find(a => a.id === demo.addressId);

  useEffect(() => {
    if (paused) {
      return;
    }
    if (left === 0) {
      nav.replace('SosActive');
      return;
    }
    Vibration.vibrate(120);
    const timer = setTimeout(() => setLeft(n => n - 1), 1000);
    return () => clearTimeout(timer);
  }, [left, paused, nav]);
  const call = (n: '108' | '112') => {
    setPaused(true);
    callEmergency(n);
  };

  return (
    <Page background={colors.red} contentStyle={[styles.sosPage, { paddingTop: insets.top + 10, paddingBottom: insets.bottom + 18 }]}>
      <StatusBar barStyle="light-content" />
      <Row>
        <ShieldCheck size={20} color={colors.white} />
        <T size={15} weight={700} color={colors.white} style={styles.fill}>
          {tx('Family emergency alert')}
        </T>
        <IconButton icon={X} label={tx('Close')} color={colors.white} onPress={nav.goBack} />
      </Row>
      <DemoWarning />
      <View style={styles.ring1}>
        <View style={styles.ring2}>
          <View style={styles.ring3} accessible accessibilityRole="timer" accessibilityLabel={tx('{{n}} seconds left', { n: left })}>
            <T size={70} weight={800} color={colors.bad} maxFontSizeMultiplier={1}>
              {left}
            </T>
          </View>
        </View>
      </View>
      <View>
        <T size={22} weight={800} color={colors.white} style={styles.center} accessibilityRole="header">
          {paused ? tx('SOS paused') : tx('Sending SOS in {{n}} seconds', { n: left })}
        </T>
        <T size={13.5} color={PALE_RED} style={styles.center}>
          {members.length
            ? tx('A siren will ring on {{n}} phones with your live location', { n: members.length })
            : tx('Add family members to alert them')}
        </T>
      </View>
      <Row gap={4} style={styles.top}>
        {members.map(m => (
          <View key={m.id} style={styles.member}>
            <View style={styles.memberFace}>
              <Face photo={m.photo} name={m.name} box={48} round />
            </View>
            <T size={12.5} weight={600} color={colors.white} numberOfLines={1}>
              {nick(m.name)}
            </T>
            <T size={11} color={PALE_RED} numberOfLines={1}>
              {tx(m.relation)}
            </T>
          </View>
        ))}
      </Row>
      <View style={styles.place}>
        <MapPin size={20} color={colors.white} />
        <View style={styles.fill}>
          <T weight={700} color={colors.white}>
            {address?.line ?? tx('Location not set')}
          </T>
          <T size={12} color={PALE_RED}>{`${tx(dayLabel(isoDay()))} ${shortDate(isoDay())}, ${clock()}`}</T>
        </View>
      </View>
      <View style={styles.sosButtons}>
        <Pressable onPress={nav.goBack} accessibilityRole="button" style={styles.safe}>
          <T size={16} weight={700} color={colors.bad}>
            {tx('Cancel, I am safe')}
          </T>
        </Pressable>
        <Row>
          <RedButton title={tx('Ambulance 108')} onPress={() => call('108')} />
          <RedButton title={tx('Emergency 112')} onPress={() => call('112')} />
        </Row>
      </View>
    </Page>
  );
}

function RedButton({ title, onPress }: { title: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={styles.redButton}>
      <Phone size={17} color={colors.white} />
      <T size={14} weight={600} color={colors.white}>
        {title}
      </T>
    </Pressable>
  );
}

export function SosActiveScreen() {
  const nav = useNav();
  const tx = useTx();
  const insets = useSafeAreaInsets();
  const { demo } = useDemo();
  const { session } = useSession();
  const [seconds, setSeconds] = useState(0);
  const [liveSos, setLiveSos] = useState<{ id: string; recipientCount: number; externalDeliveryStatus: string } | null>(null);
  const [sosError, setSosError] = useState('');
  useEffect(() => {
    const timer = setInterval(() => setSeconds(s => s + 1), 1000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (!isUserApiConfigured() || !session.authToken) return;
    fetchPatients(session.authToken)
      .then(res => {
        const self = res.items.find(p => p.kind === 'self') ?? res.items[0];
        if (!self) throw new Error('Complete patient profile before sending live SOS.');
        return openSosIncident(session.authToken!, self.id);
      })
      .then(setLiveSos)
      .catch(err => setSosError(err instanceof Error ? err.message : 'Could not open SOS incident'));
  }, [session.authToken]);
  const states: [string, 'ok' | 'warn' | 'plain'][] = [
    ['Seen. On the way, 12 minutes', 'ok'],
    ['Seen 20 seconds ago', 'ok'],
    ['Siren ringing', 'warn'],
  ];
  return (
    <Page
      header={
        <View style={[styles.activeTop, { paddingTop: insets.top + 12 }]}>
          <View style={styles.fill}>
            <T size={21} weight={800} color={colors.white} accessibilityRole="header">
              {liveSos
                ? tx('SOS logged · {{n}} family alerts', { n: liveSos.recipientCount })
                : tx('SOS sent to {{n}} people', { n: demo.members.length })}
            </T>
            <T color={PALE_RED}>
              {sosError
                ? sosError
                : liveSos
                  ? tx('In-app inbox alert created (external SMS pending SMSIndia setup). Call 108/112 in emergencies.')
                  : tx('Sample screen. Live location on')}
            </T>
          </View>
          <T size={20} weight={800} color={colors.white}>
            {`${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`}
          </T>
        </View>
      }
      footer={
        <BottomBar>
          <Button
            kind="ok"
            style={styles.fill}
            title={tx('I am safe now')}
            onPress={() => {
              notify(tx('Marked safe'));
              nav.popTo('Main', { screen: 'home' });
            }}
          />
        </BottomBar>
      }>
      <StatusBar barStyle="light-content" />
      <DemoWarning />
      <SampleMap height={200} pin={[195, 150]} />
      <Section>
        <SectionTitle title={tx('Family')} />
        <View>
          {demo.members.map((m, i) => {
            const [text, tone] = m.status === 'invited' ? (['Not joined yet. SMS only', 'plain'] as const) : states[i % states.length]!;
            return (
              <Item
                key={m.id}
                first={i === 0}
                left={<Face photo={m.photo} name={m.name} box={42} round />}
                title={m.name}
                text={tx(text)}
                right={
                  tone === 'ok' ? (
                    <IconButton
                      icon={Phone}
                      box={44}
                      label={tx('Call {{name}}', { name: m.name })}
                      color={colors.white}
                      background={colors.green}
                      onPress={() => demoOnly('calling family')}
                    />
                  ) : (
                    <Tag tone={tone} text={tone === 'warn' ? tx('Ringing') : 'SMS'} />
                  )
                }
              />
            );
          })}
          {demo.members.length ? null : <T color={colors.sub}>{tx('You have not added family members.')}</T>}
        </View>
      </Section>
      <Section>
        <Row>
          <Button kind="softDanger" icon={Phone} style={styles.fill} title={tx('Ambulance 108')} onPress={() => callEmergency('108')} />
          <Button kind="softDanger" icon={Phone} style={styles.fill} title={tx('Emergency 112')} onPress={() => callEmergency('112')} />
        </Row>
        <Button kind="soft" title={tx('Book private ambulance')} onPress={() => nav.navigate('AmbulanceBook')} />
      </Section>
    </Page>
  );
}

export function SosIncomingScreen() {
  const nav = useNav();
  const tx = useTx();
  const insets = useSafeAreaInsets();
  return (
    <Page background={colors.red} contentStyle={[styles.sosPage, { paddingTop: insets.top + 18, paddingBottom: insets.bottom + 18 }]}>
      <StatusBar barStyle="light-content" />
      <T size={15} weight={700} color={PALE_RED} style={styles.center}>
        {tx('Family emergency')}
      </T>
      <DemoWarning />
      <View style={styles.incomingFace}>
        <Photo name="woman" width={104} height={104} round label="Sushila Patel" />
      </View>
      <View>
        <T size={25} weight={800} color={colors.white} style={styles.center} accessibilityRole="header">
          {tx('{{name}} needs help', { name: 'SUSHILA PATEL' })}
        </T>
        <T size={13.5} color={PALE_RED} style={styles.center}>
          {`${tx(dayLabel(isoDay()))} ${shortDate(isoDay())}, ${clock()}. ${tx('Battery {{n}}%', { n: 64 })}`}
        </T>
      </View>
      <View style={styles.mapCard}>
        <SampleMap height={180} pin={[195, 160]} />
        <Row style={styles.mapText}>
          <View style={styles.fill}>
            <T size={13.5} weight={700}>
              12 SHANTI NAGAR, KARELIBAUG
            </T>
            <T size={12.5} color={colors.sub}>
              {tx('{{km}} km from you', { km: 4.2 })}
            </T>
          </View>
          <Button small icon={Navigation} title={tx('Directions')} onPress={() => demoOnly('directions')} />
        </Row>
      </View>
      <View style={styles.sosButtons}>
        <Pressable onPress={() => demoOnly('calling family')} accessibilityRole="button" style={styles.safe}>
          <T size={17} weight={700} color={colors.bad}>
            {tx('Call {{name}}', { name: 'Sushila' })}
          </T>
        </Pressable>
        <RedButton
          title={tx('I have seen this, stop siren')}
          onPress={() => {
            notify(tx('Siren stopped'));
            nav.goBack();
          }}
        />
      </View>
    </Page>
  );
}

const styles = themed(() => ({
  fill: { flex: 1, minWidth: 0 },
  center: { textAlign: 'center' },
  top: { alignItems: 'flex-start' },
  form: { gap: 14 },
  group: { gap: 7 },
  note: { marginHorizontal: space.gutter, marginTop: 12 },
  sosCard: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.red, borderRadius: 14, padding: 14 },
  sosRound: { width: 62, height: 62, borderRadius: 31, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  hero: { alignItems: 'center', gap: 8, paddingVertical: 30, paddingHorizontal: 26 },
  join: {
    width: 34,
    height: 34,
    borderRadius: radius.md,
    marginHorizontal: -14,
    zIndex: 1,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sosPage: { paddingHorizontal: 20, gap: 14 },
  warning: { backgroundColor: colors.white, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 9, marginHorizontal: 0 },
  ring1: {
    alignSelf: 'center',
    width: 210,
    height: 210,
    borderRadius: 105,
    backgroundColor: '#D64545',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ring2: { width: 166, height: 166, borderRadius: 83, backgroundColor: '#E77979', alignItems: 'center', justifyContent: 'center' },
  ring3: { width: 122, height: 122, borderRadius: 61, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  member: { flex: 1, alignItems: 'center', gap: 2 },
  memberFace: { borderWidth: 2, borderColor: colors.white, borderRadius: 26 },
  place: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: DARK_RED,
    borderRadius: radius.lg,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  sosButtons: { marginTop: 'auto', gap: 10 },
  safe: { minHeight: 54, borderRadius: radius.md, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  redButton: {
    flex: 1,
    minHeight: 50,
    flexDirection: 'row',
    gap: 7,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    backgroundColor: DARK_RED,
    paddingHorizontal: 10,
  },
  activeTop: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.red, paddingHorizontal: 18, paddingBottom: 16 },
  incomingFace: { alignSelf: 'center', borderWidth: 4, borderColor: colors.white, borderRadius: 56 },
  mapCard: { borderRadius: 16, overflow: 'hidden', backgroundColor: colors.surface },
  mapText: { padding: 12 },
}));
