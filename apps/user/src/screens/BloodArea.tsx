import React, { useEffect, useRef, useState } from 'react';
import { Alert, KeyboardAvoidingView, ScrollView, type ScrollViewInstance, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft, MapPin, MessageSquare, Navigation, Phone } from '@shared/icons';
import { colors, font, space, themed } from '@shared/theme';
import { PageBar } from '@shared/components/PageBar';
import {
  BottomBar,
  Button,
  Divider,
  Field,
  IconButton,
  Note,
  Rating,
  Row,
  Section,
  SectionTitle,
  ServiceImage,
  T,
  Tag,
  Toggle,
} from '@shared/components/ui';
import { Choices, Face, Grid, Item, KV, SearchBox, Slot, Steps } from '@shared/components/blocks';
import { notify } from '@shared/components/Toast';
import { useTx } from '@shared/i18n';
import { useBeneficiary } from '../components/Beneficiary';
import { Contact, openMap } from '../components/Places';
import { DemoNext, demoOnly, Missing, Screen } from '../components/Screen';
import { FileRow, UploadSources } from '../components/Upload';
import { bloodBanks, bloodGroups, components, donorsFor, NBTC_WARNING, sampleDonors, unitsOf, type BloodGroup } from '../data/directory';
import { isUserApiConfigured } from '../lib/api';
import { ServerEmptyState } from '../components/ServerUnavailable';
import { useNav, type ScreenProps } from '../navigation/routes';
import { canDonate, changeBooking, donorRestsUntil, useDemo, type FileItem } from '../store/demo';
import { useSession } from '../store/session';
import { ageOn, clock, inr, isoDay, longDate } from '../utils/format';

const groupItems = bloodGroups.map(g => ({ id: g, title: g }));

// ---------------------------------------------------------------- blood banks

export function BloodHomeScreen() {
  const nav = useNav();
  const tx = useTx();
  const { demo } = useDemo();
  const [text, setText] = useState('');
  if (isUserApiConfigured()) {
    return (
      <Screen title={tx('Blood bank')}>
        <ServerEmptyState
          image="drop"
          title="Blood bank directory is not live yet"
          text="Verified licensed blood banks and donor requests arrive in a later release phase (F4)."
        />
      </Screen>
    );
  }
  const q = text.trim().toLowerCase();
  const list = bloodBanks.filter(b => !q || `${b.name} ${b.address}`.toLowerCase().includes(q));
  const rest = donorRestsUntil(demo.donor);
  return (
    <Screen
      title={tx('Blood bank')}
      subtitle={tx('Licensed blood banks and voluntary donors')}
      top={
        <View style={styles.strip}>
          <SearchBox value={text} onChange={setText} placeholder={tx('Search blood banks')} />
        </View>
      }
      footer={
        <BottomBar>
          <Button kind="danger" style={styles.fill} title={tx('I need blood')} onPress={() => nav.navigate('BloodRequest')} />
        </BottomBar>
      }>
      <Note tone="bad" style={styles.note} text={tx(NBTC_WARNING)} />
      <Section>
        <Item
          first
          left={<ServiceImage name="heart" box={48} />}
          title={tx('Donate blood')}
          text={
            demo.donor
              ? rest
                ? tx('Resting until {{date}}', { date: longDate(rest) })
                : demo.donor.available
                ? tx('You are available, {{group}}', { group: demo.donor.group })
                : tx('Turned off')
              : tx('Join the voluntary donors')
          }
          onPress={() => nav.navigate('BloodDonor')}
        />
      </Section>
      <Section>
        <SectionTitle title={tx('Blood banks near you')} />
        <View>
          {list.map((b, i) => (
            <Item
              key={b.id}
              first={i === 0}
              left={<ServiceImage name="drop" box={48} />}
              title={b.name}
              text={`${b.km} km. ${tx('Open 24 hours')}\n${tx('Licence')} ${b.licence}`}
              right={<Rating value={b.rating} />}
              onPress={() => nav.navigate('BloodBank', { id: b.id })}
            />
          ))}
          {list.length ? null : <T color={colors.sub}>{tx('No blood bank matches.')}</T>}
        </View>
      </Section>
    </Screen>
  );
}

export function BloodBankScreen({ route }: ScreenProps<'BloodBank'>) {
  const nav = useNav();
  const tx = useTx();
  const { session } = useSession();
  const bank = bloodBanks.find(b => b.id === route.params.id);
  const own = bloodGroups.find(g => g === session.profile?.bloodGroup);
  const [group, setGroup] = useState<BloodGroup>(own ?? 'O+');
  if (!bank) {
    return <Missing />;
  }
  return (
    <Screen
      title={tx('Blood bank')}
      footer={
        <BottomBar>
          <Button kind="danger" style={styles.fill} title={tx('I need blood')} onPress={() => nav.navigate('BloodRequest')} />
        </BottomBar>
      }>
      <Section>
        <Row>
          <ServiceImage name="drop" box={70} />
          <View style={styles.lines}>
            <T size={16} weight={800} accessibilityRole="header">
              {bank.name}
            </T>
            <Row>
              <Rating value={bank.rating} />
            </Row>
            <T size={12} color={colors.sub}>{`${tx('Drug control licence')}: ${bank.licence}`}</T>
          </View>
        </Row>
      </Section>
      <Section>
        <SectionTitle title={tx('Stock and processing charges')} />
        <Choices items={groupItems} value={[group]} onChange={setGroup} />
        <View>
          {components.map((c, i) => {
            const units = unitsOf(bank, c.id, group);
            return (
              <Item
                key={c.id}
                first={i === 0}
                title={tx(c.title)}
                text={`${c.volume}. ${inr(c.price)} ${tx('a unit')}`}
                right={<Tag tone={units ? 'ok' : 'bad'} text={units ? tx('{{n}} units', { n: units }) : tx('None now')} />}
              />
            );
          })}
        </View>
        <Note
          tone="ok"
          text={tx('Free of processing charges for patients with thalassemia, hemophilia or sickle cell disease, as NBTC guides.')}
        />
        <T size={12} color={colors.sub}>
          {tx('Charges are for testing and processing. Blood itself is never sold. Sample stock and prices.')}
        </T>
      </Section>
      <Contact address={bank.address} km={bank.km} phone={bank.phone} cab />
    </Screen>
  );
}

// ---------------------------------------------------------------- request

export function BloodRequestScreen() {
  const nav = useNav();
  const tx = useTx();
  const { demo, book } = useDemo();
  const who = useBeneficiary();
  const [group, setGroup] = useState<BloodGroup | null>(null);
  const [component, setComponent] = useState('prbc');
  const [units, setUnits] = useState(1);
  const [hospital, setHospital] = useState('');
  const [pincode, setPincode] = useState(demo.addresses[0]?.pincode ?? '');
  const [slip, setSlip] = useState<FileItem>();
  const [tried, setTried] = useState(false);
  const send = () => {
    setTried(true);
    const pinOk = /^[1-9]\d{5}$/.test(pincode);
    if (!who.check() || !group || hospital.trim().length < 3 || !pinOk || !slip) {
      notify(!slip ? tx('Add the doctor’s blood slip') : tx('Fill in the missing details'));
      return;
    }
    const c = components.find(x => x.id === component)!;
    const b = book({
      kind: 'blood',
      title: `Blood needed, ${group}`,
      text: `${c.title}, ${units} ${units === 1 ? 'unit' : 'units'}`,
      image: 'drop',
      day: isoDay(),
      time: clock(),
      ...who.booking,
      bill: [],
      pay: 'At the blood bank',
      items: [group, component, pincode],
      reason: hospital.trim(),
      files: [slip],
      step: 2,
    });
    nav.popTo('Main');
    nav.navigate('BloodStatus', { id: b.id });
  };
  return (
    <Screen
      title={tx('I need blood')}
      footer={
        <BottomBar>
          <Button kind="danger" style={styles.fill} title={tx('Ask blood banks and donors')} onPress={send} />
        </BottomBar>
      }>
      <Note tone="bad" style={styles.note} text={tx(NBTC_WARNING)} />
      {who.view}
      <Section style={styles.form}>
        <SectionTitle title={tx('Blood group needed')} />
        <Choices items={groupItems} value={group ? [group] : []} onChange={setGroup} />
        {tried && !group ? (
          <T size={12} color={colors.bad}>
            {tx('Choose one')}
          </T>
        ) : null}
        <SectionTitle title={tx('What does the slip ask for?')} />
        <Choices items={components.map(c => ({ id: c.id, title: tx(c.title) }))} value={[component]} onChange={setComponent} />
        <T size={12.5} weight={600}>
          {tx('Units')}
        </T>
        <Grid n={5}>
          {[1, 2, 3, 4, 5].map(n => (
            <Slot key={n} title={String(n)} on={n === units} onPress={() => setUnits(n)} />
          ))}
        </Grid>
        <Field
          required
          label={tx('Hospital')}
          value={hospital}
          onChangeText={v => setHospital(v.toUpperCase())}
          autoCapitalize="characters"
          error={tried && hospital.trim().length < 3 ? tx('Enter the hospital') : undefined}
        />
        <Field
          required
          label={tx('Alert donors near this pincode')}
          value={pincode}
          onChangeText={v => setPincode(v.replace(/\D/g, '').slice(0, 6))}
          keyboardType="number-pad"
          error={tried && !/^[1-9]\d{5}$/.test(pincode) ? tx('Enter 6 digits') : undefined}
        />
      </Section>
      <Section>
        <SectionTitle title={tx('Doctor’s signed blood slip, needed')} />
        {slip ? <FileRow first file={slip} onRemove={() => setSlip(undefined)} /> : <UploadSources onFile={setSlip} />}
      </Section>
    </Screen>
  );
}

export function BloodStatusScreen({ route }: ScreenProps<'BloodStatus'>) {
  const nav = useNav();
  const tx = useTx();
  const { demo, set } = useDemo();
  const b = demo.bookings.find(x => x.id === route.params.id);
  if (!b) {
    return <Missing />;
  }
  const [group, component, pincode] = b.items as [BloodGroup, string, string];
  const banks = bloodBanks.filter(x => unitsOf(x, component, group) > 0);
  const donors = sampleDonors.filter(d => donorsFor(group).includes(d.group));
  const live = b.status === 'confirmed';
  return (
    <Screen title={b.title} subtitle={b.id}>
      <Note
        tone="warn"
        style={styles.note}
        text={tx('Demo: no donor or blood bank was alerted. In an emergency go to the nearest hospital or call 108.')}
      />
      <Section>
        <KV k={tx('Needed')} v={tx(b.text)} strong />
        <KV k={tx('Patient')} v={b.patientInfo?.name || tx(b.patient)} />
        <KV k={tx('Hospital')} v={b.reason ?? ''} />
        <KV k={tx('Donor alert area')} v={pincode} />
      </Section>
      <Section>
        <Steps
          done={b.step}
          items={[
            [tx('Request sent'), b.bookedAt],
            [tx('Blood banks and donors alerted'), ''],
            [tx('Blood arranged'), ''],
          ]}
        />
      </Section>
      <Section>
        <SectionTitle title={tx('Blood banks with stock')} />
        <View>
          {banks.map((x, i) => (
            <Item
              key={x.id}
              first={i === 0}
              left={<ServiceImage name="drop" box={44} />}
              title={x.name}
              text={`${x.km} km. ${tx('{{n}} units', { n: unitsOf(x, component, group) })}`}
              right={
                <IconButton
                  icon={Phone}
                  label={tx('Call')}
                  color={colors.white}
                  background={colors.primary}
                  onPress={() => demoOnly('calling the blood bank')}
                />
              }
              onPress={() => nav.navigate('BloodBank', { id: x.id })}
            />
          ))}
          {banks.length ? null : <T color={colors.sub}>{tx('None has this in stock now.')}</T>}
        </View>
      </Section>
      {component === 'whole' || component === 'prbc' ? (
        <Section>
          <SectionTitle title={tx('Donors who can give')} />
          <View>
            {donors.map((d, i) => (
              <Item
                key={d.id}
                first={i === 0}
                left={<Face name={d.group} box={44} round />}
                title={`${tx('Donor')} ${d.id.slice(1)}, ${d.group}`}
                text={tx('{{km}} km away. Name and number hidden', { km: d.km })}
                right={
                  <Button
                    small
                    kind="outline"
                    icon={MessageSquare}
                    title={tx('Chat')}
                    onPress={() => nav.navigate('PersonChat', { name: `${tx('Donor')} ${d.id.slice(1)}`, about: d.group, blood: true })}
                  />
                }
              />
            ))}
          </View>
        </Section>
      ) : null}
      {live ? (
        <DemoNext title={tx('Blood arranged')} onPress={() => set(d => changeBooking(d, b.id, { step: 3, status: 'completed' }))} />
      ) : null}
      {live ? (
        <Button
          small
          kind="softDanger"
          style={styles.button}
          title={tx('Close this request')}
          onPress={() => set(d => changeBooking(d, b.id, { status: 'cancelled' }))}
        />
      ) : null}
    </Screen>
  );
}

// ---------------------------------------------------------------- donor

export function BloodDonorScreen() {
  const tx = useTx();
  const { demo, set } = useDemo();
  const { session } = useSession();
  const p = session.profile;
  const own = bloodGroups.find(g => g === p?.bloodGroup);
  const [group, setGroup] = useState<BloodGroup | null>(own ?? null);
  const [gender, setGender] = useState<'Male' | 'Female' | null>(p?.gender === 'male' ? 'Male' : p?.gender === 'female' ? 'Female' : null);
  const [kg, setKg] = useState('');
  const [hb, setHb] = useState('');
  const [tried, setTried] = useState(false);
  const age = p ? ageOn(p.dob) : 0;
  const donor = demo.donor;
  const rest = donorRestsUntil(donor);
  const filled = !!group && !!gender && Number(kg) > 0 && Number(hb) > 0;
  const fit = canDonate(age, Number(kg), Number(hb));

  if (donor) {
    return (
      <Screen title={tx('Donate blood')}>
        <Section>
          <Row>
            <ServiceImage name="heart" box={58} />
            <View style={styles.fill}>
              <T size={17} weight={800}>
                {tx('Blood group {{group}}', { group: donor.group })}
              </T>
              <T size={12.5} color={colors.sub}>
                {rest
                  ? tx('Hidden from requests until {{date}}', { date: longDate(rest) })
                  : donor.available
                  ? tx('You can get requests near you')
                  : tx('You do not get requests')}
              </T>
            </View>
          </Row>
          <Divider />
          <Row>
            <T weight={600} style={styles.fill}>
              {tx('Available to donate blood')}
            </T>
            <Toggle
              label={tx('Available to donate blood')}
              on={donor.available && !rest}
              onChange={on =>
                rest ? notify(tx('You are resting after your last donation')) : set(d => ({ ...d, donor: { ...donor, available: on } }))
              }
            />
          </Row>
          {rest ? (
            <Note
              tone="ok"
              text={tx('Thank you. You rest for {{n}} days after giving blood, then you are shown again by yourself.', {
                n: donor.gender === 'Female' ? 120 : 90,
              })}
            />
          ) : (
            <Button title={tx('I gave blood today')} onPress={() => set(d => ({ ...d, donor: { ...donor, last: isoDay() } }))} />
          )}
          <Button kind="softDanger" title={tx('Leave the donor list')} onPress={() => set(d => ({ ...d, donor: null }))} />
        </Section>
        <Note tone="bad" style={styles.note} text={tx(NBTC_WARNING)} />
      </Screen>
    );
  }
  const join = () => {
    setTried(true);
    if (filled && fit) {
      set(d => ({ ...d, donor: { group: group!, gender: gender!, available: true, last: null } }));
      notify(tx('You are on the donor list'));
    }
  };
  return (
    <Screen
      title={tx('Donate blood')}
      footer={
        <BottomBar>
          <Button style={styles.fill} title={tx('Join the donors')} onPress={join} />
        </BottomBar>
      }>
      <Note tone="bad" style={styles.note} text={tx(NBTC_WARNING)} />
      <Section style={styles.form}>
        <SectionTitle title={tx('Can you donate?')} />
        <KV k={tx('Your age')} v={String(age)} />
        <T size={12.5} weight={600}>
          {tx('Blood group')}
        </T>
        <Choices items={groupItems} value={group ? [group] : []} onChange={setGroup} />
        <T size={12.5} weight={600}>
          {tx('Gender')}
        </T>
        <Choices
          items={(['Male', 'Female'] as const).map(g => ({ id: g, title: tx(g) }))}
          value={gender ? [gender] : []}
          onChange={setGender}
        />
        <Field
          required
          label={tx('Weight in kg')}
          value={kg}
          onChangeText={v => setKg(v.replace(/[^\d.]/g, '').slice(0, 5))}
          keyboardType="numeric"
        />
        <Field
          required
          label={tx('Haemoglobin, g/dL')}
          value={hb}
          onChangeText={v => setHb(v.replace(/[^\d.]/g, '').slice(0, 4))}
          keyboardType="numeric"
          note={tx('From your last blood test')}
        />
        {tried && !filled ? <Note tone="warn" text={tx('Fill in every field')} /> : null}
        {tried && filled && !fit ? (
          <Note
            tone="warn"
            text={tx('You cannot donate now. Donors are 18 to 65 years old, weigh 45 kg or more, and have haemoglobin of 12.5 or more.')}
          />
        ) : null}
      </Section>
    </Screen>
  );
}

// ---------------------------------------------------------------- private chat, for donors and resale

export function PersonChatScreen({ route }: ScreenProps<'PersonChat'>) {
  const nav = useNav();
  const tx = useTx();
  const insets = useSafeAreaInsets();
  const { name, about, blood } = route.params;
  const [text, setText] = useState('');
  const [blocked, setBlocked] = useState(false);
  const [messages, setMessages] = useState<{ text: string; mine: boolean; pin?: boolean }[]>([
    { text: blood ? tx('Hello. I can come tomorrow morning. Which blood bank?') : tx('Hello. Yes, it is still available.'), mine: false },
  ]);
  const reply = useRef<ReturnType<typeof setTimeout>>(undefined);
  const scroll = useRef<ScrollViewInstance>(null);
  useEffect(() => () => clearTimeout(reply.current), []);
  const say = (body: string, pin?: boolean) => {
    setMessages(m => [...m, { text: body, mine: true, pin }]);
    clearTimeout(reply.current);
    reply.current = setTimeout(() => setMessages(m => [...m, { text: tx('Thank you. This is a sample reply.'), mine: false }]), 1500);
  };
  const block = () =>
    Alert.alert(tx('Block and report?'), tx('They can no longer write to you, and our team checks this chat.'), [
      { text: tx('Keep'), style: 'cancel' },
      { text: tx('Block'), style: 'destructive', onPress: () => setBlocked(true) },
    ]);
  return (
    <KeyboardAvoidingView behavior="padding" style={styles.page}>
      <PageBar />
      <View style={[styles.chatTop, { paddingTop: insets.top }]}>
        <IconButton icon={ArrowLeft} label={tx('Back')} onPress={nav.goBack} />
        <View style={styles.fill}>
          <T size={14} weight={700} accessibilityRole="header">{`${name}, ${about}`}</T>
          <T size={11.5} color={colors.sub}>
            {tx('Private chat. Names and numbers stay hidden')}
          </T>
        </View>
        <Button small kind="softDanger" title={tx('Report')} onPress={block} />
      </View>
      {blood ? <Note tone="bad" style={styles.note} text={tx(NBTC_WARNING)} /> : null}
      <ScrollView
        ref={scroll}
        contentContainerStyle={styles.chat}
        onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })}>
        {messages.map((m, i) => (
          <View key={i} style={[styles.bubble, m.mine && styles.mine]}>
            <T size={13.5}>{m.text}</T>
            {m.pin ? <Button small kind="soft" icon={MapPin} title={tx('Open map')} onPress={openMap} /> : null}
          </View>
        ))}
        {blocked ? <Note tone="warn" text={tx('Blocked and reported. You can close this chat.')} /> : null}
      </ScrollView>
      {blocked ? null : (
        <View style={[styles.chatBar, { paddingBottom: Math.max(insets.bottom, 10) }]}>
          {blood ? (
            <IconButton
              icon={MapPin}
              label={tx('Send blood bank location')}
              background={colors.bg}
              color={colors.link}
              onPress={() => say(`${bloodBanks[0]!.name}, ${bloodBanks[0]!.address}`, true)}
            />
          ) : null}
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder={tx('Write a message')}
            accessibilityLabel={tx('Message')}
            placeholderTextColor={colors.sub}
            style={styles.input}
          />
          <IconButton
            round
            icon={Navigation}
            label={tx('Send')}
            color={colors.white}
            background={colors.primary}
            onPress={() => {
              if (text.trim()) {
                say(text.trim());
                setText('');
              }
            }}
          />
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = themed(() => ({
  page: { flex: 1, backgroundColor: colors.bg },
  fill: { flex: 1, minWidth: 0 },
  lines: { flex: 1, minWidth: 0, gap: 4, alignItems: 'flex-start' },
  form: { gap: 12 },
  strip: { backgroundColor: colors.surface, paddingHorizontal: space.gutter, paddingVertical: 9 },
  note: { marginHorizontal: space.gutter, marginTop: 10 },
  button: { marginHorizontal: space.gutter, marginBottom: 14 },
  chatTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
    paddingLeft: 4,
    paddingRight: 12,
    paddingBottom: 6,
  },
  chat: { padding: space.gutter, gap: 9 },
  bubble: {
    alignSelf: 'flex-start',
    maxWidth: '80%',
    gap: 6,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 14,
    borderBottomLeftRadius: 4,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  mine: {
    alignSelf: 'flex-end',
    backgroundColor: colors.tint,
    borderColor: colors.tintLine,
    borderBottomLeftRadius: 14,
    borderBottomRightRadius: 4,
  },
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
  input: {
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
}));
