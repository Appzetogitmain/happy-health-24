import React, { useEffect, useState } from 'react';
import { Alert, Image, Pressable, View } from 'react-native';
import { PageBar } from '@shared/components/PageBar';
import { useIsFocused } from '@react-navigation/native';
import { Delete, FileText, Lock, Plus, Search, Share as ShareIcon, X, type LucideIcon } from '@shared/icons';
import { colors, radius, space, themed } from '@shared/theme';
import type { ServiceImageName } from '@shared/images';
import { BottomBar, Button, Field, IconButton, Note, Page, Row, Section, SectionTitle, ServiceImage, T } from '@shared/components/ui';
import { Card, Choices, Empty, Face, Grid, IconBox, Item, KV, LinkText, Radio, SearchBox } from '@shared/components/blocks';
import { notify } from '@shared/components/Toast';
import { useTx } from '@shared/i18n';
import { demoOnly, MyFace, Screen, TabHeader } from '../components/Screen';
import { FileRow, UploadSources } from '../components/Upload';
import { dueOn, nextVisit } from '../data/vaccines';
import { useNav, type ScreenProps } from '../navigation/routes';
import {
  shareRecords,
  stopShare,
  useDemo,
  usePeople,
  nick,
  type Activity,
  type FileItem,
  type HealthRecord,
  type RecordType,
} from '../store/demo';
import { fetchPatients, fetchRecords, isUserApiConfigured } from '../lib/api';
import { useSession } from '../store/session';
import { ageOn, isoDay, longDate, shortDate } from '../utils/format';

// ---------------------------------------------------------------- PIN

/** Sets the PIN the first time (twice, to catch a slip), then asks for it. */
function PinPad({ onDone }: { onDone: () => void }) {
  const tx = useTx();
  const { demo, set, setUnlocked } = useDemo();
  const [entered, setEntered] = useState('');
  const [first, setFirst] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [wrong, setWrong] = useState(0);
  const creating = demo.pin === null;

  const open = () => {
    setUnlocked(true);
    onDone();
  };
  const full = (pin: string) => {
    setEntered('');
    if (!creating) {
      if (pin === demo.pin) {
        open();
      } else {
        setWrong(n => n + 1);
        setError(tx('Wrong PIN. Try again.'));
      }
    } else if (first === null) {
      setFirst(pin);
    } else if (first === pin) {
      set(d => ({ ...d, pin }));
      open();
    } else {
      setFirst(null);
      setError(tx('The two PINs did not match. Start again.'));
    }
  };
  const press = (key: string) => {
    setError('');
    const next = key === 'x' ? entered.slice(0, -1) : entered + key;
    setEntered(next);
    if (next.length === 4) {
      full(next);
    }
  };
  const forgot = () =>
    Alert.alert(tx('Reset the PIN?'), tx('The real app will first check your mobile number. In this demo the PIN is simply removed.'), [
      { text: tx('Keep PIN'), style: 'cancel' },
      {
        text: tx('Reset'),
        style: 'destructive',
        onPress: () => {
          set(d => ({ ...d, pin: null }));
          setFirst(null);
        },
      },
    ]);

  return (
    <>
      <View style={styles.pinTop}>
        <ServiceImage name="locker" box={100} />
        <T size={20} weight={800} style={styles.center} accessibilityRole="header">
          {creating ? (first === null ? tx('Create a 4-digit PIN') : tx('Enter the PIN again')) : tx('Enter your locker PIN')}
        </T>
        <T color={colors.sub} style={styles.center}>
          {tx('Your records stay locked even if someone has your phone')}
        </T>
        <View style={styles.dots} accessible accessibilityLabel={tx('{{n}} of 4 digits entered', { n: entered.length })}>
          {[0, 1, 2, 3].map(i => (
            <View key={i} style={[styles.dot, i < entered.length && styles.dotOn]} />
          ))}
        </View>
        <T weight={600} color={colors.bad} style={styles.center} accessibilityLiveRegion="polite">
          {error || ' '}
        </T>
      </View>
      <View style={styles.pad}>
        {['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'x'].map((k, i) => (
          <Pressable
            key={i}
            disabled={!k}
            onPress={() => press(k)}
            accessibilityRole={k ? 'button' : undefined}
            accessibilityLabel={k === 'x' ? tx('Delete') : k || undefined}
            style={({ pressed }) => [styles.key, !!k && styles.keyOn, pressed && styles.pressed]}>
            {k === 'x' ? (
              <Delete size={23} color={colors.ink} />
            ) : (
              <T size={24} weight={600}>
                {k}
              </T>
            )}
          </Pressable>
        ))}
      </View>
      <Row style={styles.pinLinks}>
        <LinkText title={tx('Use fingerprint')} onPress={() => demoOnly('fingerprint unlock')} />
        {creating ? null : <LinkText title={wrong >= 3 ? tx('Forgot PIN? Reset it') : tx('Forgot PIN?')} onPress={forgot} />}
      </Row>
    </>
  );
}

/** Asked for when another screen wants a record. Returns there once unlocked. */
export function LockerGateScreen() {
  const nav = useNav();
  const tx = useTx();
  return (
    <Screen title={tx('Health Locker')}>
      <PinPad onDone={nav.goBack} />
    </Screen>
  );
}

export function LockerTab() {
  const tx = useTx();
  const focused = useIsFocused();
  const { unlocked } = useDemo();
  const { session } = useSession();
  const isServer = isUserApiConfigured();
  const [liveRecords, setLiveRecords] = useState<Array<{ id: string; title: string; recordType: string; reviewStatus: string; version: number }>>([]);
  const [loading, setLoading] = useState(isServer);

  useEffect(() => {
    if (!isServer || !focused || !session.authToken) {
      setLoading(false);
      return;
    }
    setLoading(true);
    fetchPatients(session.authToken)
      .then(async p => {
        const self = p.items.find(x => x.kind === 'self');
        if (!self) {
          setLiveRecords([]);
          return;
        }
        const recs = await fetchRecords(session.authToken!, self.id);
        setLiveRecords(recs.items);
      })
      .catch(() => setLiveRecords([]))
      .finally(() => setLoading(false));
  }, [isServer, focused, session.authToken]);

  if (isServer) {
    return (
      <Page header={<TabHeader title={tx('Health Locker')} />}>
        {focused ? <PageBar /> : null}
        <Section>
          {loading ? (
            <T color={colors.sub}>{tx('Loading records...')}</T>
          ) : liveRecords.length === 0 ? (
            <Empty image="locker" title={tx('No health records yet')} text={tx('Prescriptions, lab reports, and uploaded documents will appear here.')} />
          ) : (
            liveRecords.map((r, i) => (
              <Item
                key={r.id}
                first={i === 0}
                left={<ServiceImage name="clipboard" box={44} />}
                title={r.title}
                text={`${r.recordType} · v${r.version} · ${r.reviewStatus}`}
              />
            ))
          )}
        </Section>
      </Page>
    );
  }

  return (
    <>
      {focused ? <PageBar /> : null}
      {unlocked ? (
        <HealthLocker />
      ) : (
        <Page header={<TabHeader title={tx('Health Locker')} />}>
          <PinPad onDone={() => {}} />
        </Page>
      )}
    </>
  );
}

// ---------------------------------------------------------------- records

const folders: { type: RecordType; title: string; image: ServiceImageName }[] = [
  { type: 'report', title: 'Lab reports', image: 'clipboard' },
  { type: 'prescription', title: 'Prescriptions', image: 'medicines' },
  { type: 'scan', title: 'Scans', image: 'xray' },
  { type: 'insurance', title: 'Insurance', image: 'shield' },
];
const imageFor: Record<RecordType, ServiceImageName> = {
  report: 'lab',
  prescription: 'medicines',
  scan: 'xray',
  insurance: 'shield',
  other: 'clipboard',
};

function useOpenRecord() {
  const nav = useNav();
  return (r: HealthRecord) => {
    if (r.open === 'LabReport') {
      nav.navigate('LabReport', r.id === 'lipid' ? undefined : { title: r.title });
    } else if (r.open === 'Prescription') {
      nav.navigate('Prescription', { id: r.id.replace('rx-', '') });
    } else {
      nav.navigate('RecordView', { id: r.id });
    }
  };
}

function HealthLocker() {
  const nav = useNav();
  const tx = useTx();
  const open = useOpenRecord();
  const { demo, set, setUnlocked } = useDemo();
  const { profile } = useSession().session;
  const people = usePeople();
  const [who, setWho] = useState('Myself');
  const [type, setType] = useState<RecordType | null>(null);
  const [searching, setSearching] = useState(false);
  const [text, setText] = useState('');
  const q = text.trim().toLowerCase();
  const person = people.find(p => p.id === who) ?? people[0]!;
  const own = demo.records.filter(r => r.patient === person.id);
  const shown = own.filter(r => (!type || r.type === type) && (!q || `${r.title} ${r.from}`.toLowerCase().includes(q)));
  const child = demo.children[0];
  const due = child ? nextVisit(child) : undefined;
  const swap = () => setWho(people[(people.findIndex(p => p.id === person.id) + 1) % people.length]!.id);

  return (
    <Page
      header={
        <>
          <TabHeader title={tx('Health Locker')}>
            <IconButton
              icon={searching ? X : Search}
              label={tx('Search records')}
              onPress={() => {
                setSearching(!searching);
                setText('');
              }}
            />
            <IconButton icon={Lock} label={tx('Lock')} onPress={() => setUnlocked(false)} />
            <IconButton icon={Plus} label={tx('Add record')} onPress={() => nav.navigate('AddRecord')} />
          </TabHeader>
          {searching ? (
            <View style={styles.strip}>
              <SearchBox autoFocus value={text} onChange={setText} placeholder={tx('Search records')} />
            </View>
          ) : null}
        </>
      }>
      <Section>
        <Row>
          {person.id === 'Myself' ? <MyFace box={42} uri={person.uri} /> : <Face photo={person.photo} name={person.name} box={42} round />}
          <View style={styles.fill}>
            <T size={14} weight={700}>
              {person.name}
            </T>
            <T size={12} color={colors.sub}>
              {person.id === 'Myself' && profile
                ? [tx('{{n}} years', { n: ageOn(profile.dob) }), profile.bloodGroup].filter(Boolean).join(', ')
                : tx(person.relation)}
            </T>
          </View>
          {people.length > 1 ? <Button small kind="soft" title={tx('Switch')} onPress={swap} /> : null}
        </Row>
      </Section>
      <View style={styles.folders}>
        <Grid n={2}>
          {folders.map(f => {
            const n = own.filter(r => r.type === f.type).length;
            return (
              <Card key={f.type} on={type === f.type} style={styles.folder} onPress={() => setType(type === f.type ? null : f.type)}>
                <ServiceImage name={f.image} box={40} />
                <View style={styles.fill}>
                  <T tight size={12.5} weight={700}>
                    {tx(f.title)}
                  </T>
                  <T size={11.5} color={colors.sub}>
                    {n === 1 ? tx('1 file') : tx('{{n}} files', { n })}
                  </T>
                </View>
              </Card>
            );
          })}
        </Grid>
      </View>
      <Section>
        <SectionTitle
          title={type ? tx(folders.find(f => f.type === type)?.title ?? 'Records') : tx('All records')}
          action={type ? tx('Show all') : undefined}
          onAction={() => setType(null)}
        />
        <View>
          {shown.map((r, i) => (
            <Item
              key={r.id}
              first={i === 0}
              left={<ServiceImage name={r.image} box={44} />}
              title={tx(r.title)}
              text={`${r.from}, ${shortDate(r.day)}`}
              onPress={() => open(r)}
            />
          ))}
        </View>
        {shown.length ? null : (
          <Empty image="locker" title={tx('No records here')} action={tx('Add a record')} onAction={() => nav.navigate('AddRecord')} />
        )}
      </Section>
      <Section>
        <SectionTitle title={tx('Who can see your records')} action={tx('History')} onAction={() => nav.navigate('ShareHistory')} />
        <View>
          {demo.shares.map((s, i) => (
            <Item
              key={s.id}
              first={i === 0}
              left={<Face photo={s.photo} name={s.to} box={42} round />}
              title={s.to}
              text={`${s.records.length === 1 ? tx('1 record') : tx('{{n}} records', { n: s.records.length })}, ${tx(s.until)}`}
              right={<Button small kind="softDanger" title={tx('Stop access')} onPress={() => set(d => stopShare(d, s.id))} />}
            />
          ))}
          {demo.shares.length ? null : <T color={colors.sub}>{tx('Nobody. Only you can see them.')}</T>}
        </View>
        <Button
          small
          kind="outline"
          icon={ShareIcon}
          title={tx('Share records')}
          onPress={() => nav.navigate('ShareRecord')}
          style={styles.start}
        />
      </Section>
      <Section>
        <View>
          <Item
            first
            left={<ServiceImage name="syringe" box={46} />}
            title={tx('Child vaccination')}
            text={
              due
                ? tx('{{name}}: next on {{date}}', { name: nick(child!.name), date: shortDate(dueOn(child!.dob, due.at)) })
                : tx('Add a child to see the schedule')
            }
            onPress={() => nav.navigate('Vaccination')}
          />
          <Item
            left={<ServiceImage name="shield" box={46} />}
            title={tx('ABHA health ID')}
            text={demo.abha ? tx('Added, not verified yet') : tx('Link your 14-digit number')}
            onPress={() => nav.navigate('Abha')}
          />
        </View>
      </Section>
    </Page>
  );
}

export function AddRecordScreen() {
  const nav = useNav();
  const tx = useTx();
  const people = usePeople();
  const { set } = useDemo();
  const [file, setFile] = useState<FileItem>();
  const [type, setType] = useState<RecordType>('report');
  const [title, setTitle] = useState('');
  const [from, setFrom] = useState('');
  const [who, setWho] = useState('Myself');
  const [tried, setTried] = useState(false);
  const save = () => {
    setTried(true);
    if (!file || !title.trim()) {
      return;
    }
    set(d => ({
      ...d,
      seq: d.seq + 1,
      records: [
        {
          id: `r${d.seq}`,
          type,
          title: title.trim(),
          from: from.trim() || 'Uploaded by you',
          day: isoDay(),
          patient: who,
          image: imageFor[type],
          uri: file.uri,
          pdf: file.pdf,
        },
        ...d.records,
      ],
    }));
    notify(tx('Saved to your Health Locker'));
    nav.goBack();
  };
  return (
    <Screen
      title={tx('Add a record')}
      footer={
        <BottomBar>
          <Button style={styles.fill} title={tx('Save to locker')} onPress={save} />
        </BottomBar>
      }>
      <Section>
        {file ? (
          <FileRow first file={file} text={tx('Added just now')} onRemove={() => setFile(undefined)} />
        ) : (
          <>
            <UploadSources onFile={setFile} />
            {tried ? (
              <T size={12} color={colors.bad}>
                {tx('Add a photo or PDF of the record')}
              </T>
            ) : null}
          </>
        )}
      </Section>
      <Section style={styles.form}>
        <SectionTitle title={tx('What is it?')} />
        <Choices
          items={[
            { id: 'report', title: tx('Lab report') },
            { id: 'prescription', title: tx('Prescription') },
            { id: 'scan', title: tx('Scan') },
            { id: 'insurance', title: tx('Insurance') },
            { id: 'other', title: tx('Other') },
          ]}
          value={[type]}
          onChange={setType}
        />
        <Field
          required
          label={tx('Title')}
          placeholder={tx('Blood sugar report')}
          value={title}
          onChangeText={setTitle}
          maxLength={60}
          error={tried && !title.trim() ? tx('Enter a title') : undefined}
        />
        <Field label={tx('Doctor or lab')} value={from} onChangeText={v => setFrom(v.toUpperCase())} maxLength={60} />
        <View style={styles.group}>
          <T size={12.5} weight={600}>
            {tx('For')}
          </T>
          <Choices items={people.map(p => ({ id: p.id, title: tx(p.id) }))} value={[who]} onChange={setWho} />
        </View>
      </Section>
    </Screen>
  );
}

export function RecordViewScreen({ route }: ScreenProps<'RecordView'>) {
  const nav = useNav();
  const tx = useTx();
  const { demo, set } = useDemo();
  const r = demo.records.find(x => x.id === route.params.id);
  if (!r) {
    return (
      <Screen title={tx('Record')} background={colors.surface}>
        <Empty image="locker" title={tx('This record was deleted')} />
      </Screen>
    );
  }
  const remove = () =>
    Alert.alert(tx('Delete this record?'), tx('It is removed from your Health Locker and from everyone you shared it with.'), [
      { text: tx('Keep'), style: 'cancel' },
      {
        text: tx('Delete'),
        style: 'destructive',
        onPress: () => {
          nav.goBack();
          set(d => ({
            ...d,
            records: d.records.filter(x => x.id !== r.id),
            shares: d.shares.map(s => ({ ...s, records: s.records.filter(x => x !== r.id) })).filter(s => s.records.length),
          }));
        },
      },
    ]);
  return (
    <Screen
      title={tx(r.title)}
      subtitle={longDate(r.day)}
      footer={
        <BottomBar>
          <Button kind="softDanger" title={tx('Delete')} onPress={remove} />
          <Button icon={ShareIcon} style={styles.fill} title={tx('Share')} onPress={() => nav.navigate('ShareRecord', { ids: [r.id] })} />
        </BottomBar>
      }>
      <Section style={styles.viewer}>
        {r.uri && !r.pdf ? (
          <Image source={{ uri: r.uri }} style={styles.full} resizeMode="contain" accessibilityLabel={r.title} />
        ) : (
          <>
            <ServiceImage name={r.image} box={130} />
            <T color={colors.sub} style={styles.center}>
              {r.pdf
                ? tx('PDF saved in your locker. Viewing inside the app comes with the live app.')
                : tx('Sample record. Photos you add open here at full size.')}
            </T>
          </>
        )}
      </Section>
      <Section>
        <KV k={tx('From')} v={r.from} />
        <KV k={tx('Date')} v={longDate(r.day)} />
        <KV k={tx('For')} v={tx(r.patient)} />
      </Section>
    </Screen>
  );
}

// ---------------------------------------------------------------- sharing

type Until = 'until the visit ends' | 'for 24 hours' | 'for 7 days';
export function ShareRecordScreen({ route }: ScreenProps<'ShareRecord'>) {
  const nav = useNav();
  const tx = useTx();
  const { demo, set, unlocked } = useDemo();
  const [ids, setIds] = useState<string[]>(route.params?.ids ?? []);
  const visit = demo.bookings.find(b => b.kind === 'doctor' && b.status === 'confirmed');
  const [other, setOther] = useState(!visit);
  const [name, setName] = useState('');
  const [until, setUntil] = useState<Until>('until the visit ends');
  const to = other ? name.trim().toUpperCase() : visit?.title ?? '';
  const ok = ids.length > 0 && to.length >= 3;

  if (!unlocked) {
    return (
      <Screen title={tx('Share records')}>
        <PinPad onDone={() => {}} />
      </Screen>
    );
  }
  return (
    <Screen
      title={tx('Share records')}
      footer={
        <BottomBar>
          <Button
            style={styles.fill}
            disabled={!ok}
            title={
              ids.length ? (ids.length === 1 ? tx('Share 1 record') : tx('Share {{n}} records', { n: ids.length })) : tx('Choose a record')
            }
            onPress={() => {
              set(d => shareRecords(d, to, other ? undefined : visit?.photo, ids, until));
              nav.replace('ShareHistory');
            }}
          />
        </BottomBar>
      }>
      <Section>
        <SectionTitle title={tx('Records')} />
        <View>
          {demo.records
            .filter(r => ids.includes(r.id))
            .map((r, i) => (
              <Item
                key={r.id}
                first={i === 0}
                left={<ServiceImage name={r.image} box={44} />}
                title={tx(r.title)}
                text={shortDate(r.day)}
                right={
                  <IconButton
                    icon={X}
                    box={40}
                    color={colors.sub}
                    label={tx('Remove {{name}}', { name: tx(r.title) })}
                    onPress={() => setIds(ids.filter(x => x !== r.id))}
                  />
                }
              />
            ))}
        </View>
        <Choices
          items={demo.records.filter(r => !ids.includes(r.id)).map(r => ({ id: r.id, title: `+ ${tx(r.title)}` }))}
          value={[]}
          onChange={id => setIds([...ids, id])}
        />
      </Section>
      <Section>
        <SectionTitle title={tx('Share with')} />
        {visit ? (
          <Radio
            left={<Face photo={visit.photo} name={visit.title} box={42} round />}
            title={visit.title}
            text={tx('Your next visit')}
            on={!other}
            onPress={() => setOther(false)}
          />
        ) : null}
        <Radio
          left={<IconBox icon={Search} box={42} />}
          title={tx('Another doctor or clinic')}
          text={tx('Type the name')}
          on={other}
          onPress={() => setOther(true)}
        />
        {other ? <Field required label={tx('Doctor or clinic')} value={name} onChangeText={setName} autoCapitalize="characters" /> : null}
      </Section>
      <Section>
        <SectionTitle title={tx('For how long?')} />
        <Choices<Until>
          items={[
            { id: 'until the visit ends', title: tx('Until visit ends') },
            { id: 'for 24 hours', title: tx('24 hours') },
            { id: 'for 7 days', title: tx('7 days') },
          ]}
          value={[until]}
          onChange={setUntil}
        />
        <T size={12.5} color={colors.sub}>
          {tx('Access stops by itself. They can view but not download.')}
        </T>
      </Section>
    </Screen>
  );
}

const activityIcon: Record<Activity['icon'], LucideIcon> = { share: ShareIcon, view: FileText, stop: X, add: Plus };
export function ShareHistoryScreen() {
  const nav = useNav();
  const tx = useTx();
  const { demo, set, unlocked } = useDemo();
  if (!unlocked) {
    return (
      <Screen title={tx('Who has seen my records')}>
        <PinPad onDone={() => {}} />
      </Screen>
    );
  }
  return (
    <Screen title={tx('Who has seen my records')}>
      <Section>
        <SectionTitle title={tx('Open now')} />
        <View>
          {demo.shares.map((s, i) => (
            <Item
              key={s.id}
              first={i === 0}
              left={<Face photo={s.photo} name={s.to} box={44} round />}
              title={s.to}
              text={`${s.records.length === 1 ? tx('1 record') : tx('{{n}} records', { n: s.records.length })}, ${tx(s.until)}`}
              right={<Button small kind="softDanger" title={tx('Stop')} onPress={() => set(d => stopShare(d, s.id))} />}
            />
          ))}
          {demo.shares.length ? null : <T color={colors.sub}>{tx('Nobody has access now.')}</T>}
        </View>
      </Section>
      <Section>
        <SectionTitle title={tx('Activity')} />
        <View>
          {demo.activity.map((a, i) => (
            <Item
              key={`${a.title}${i}`}
              first={i === 0}
              left={<IconBox icon={activityIcon[a.icon]} />}
              title={tx(a.title)}
              text={tx(a.text)}
              right={
                <T size={11.5} color={colors.sub}>
                  {a.when}
                </T>
              }
            />
          ))}
        </View>
      </Section>
      <Note
        tone="bad"
        style={styles.note}
        text={tx('See something you did not allow? Stop access and tell us.')}
        action={tx('Report')}
        onAction={() => nav.navigate('RaiseIssue')}
      />
    </Screen>
  );
}

const styles = themed(() => ({
  fill: { flex: 1, minWidth: 0 },
  lines: { flex: 1, minWidth: 0, gap: 5 },
  top: { alignItems: 'flex-start' },
  start: { alignSelf: 'flex-start' },
  center: { textAlign: 'center' },
  form: { gap: 13 },
  group: { gap: 7 },
  note: { marginHorizontal: space.gutter, marginBottom: 12 },
  small: { paddingHorizontal: space.gutter, paddingBottom: 16 },
  strip: { backgroundColor: colors.surface, paddingHorizontal: space.gutter, paddingVertical: 8 },
  pinTop: { alignItems: 'center', gap: 6, paddingHorizontal: 24, paddingTop: 26 },
  dots: { flexDirection: 'row', gap: 16, marginTop: 16 },
  dot: { width: 16, height: 16, borderRadius: 8, borderWidth: 1.5, borderColor: colors.primary, backgroundColor: colors.surface },
  dotOn: { backgroundColor: colors.primary },
  pad: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 8, paddingHorizontal: 34 },
  key: { width: '30%', height: 58, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  keyOn: { backgroundColor: colors.surface },
  pressed: { backgroundColor: colors.tint },
  pinLinks: { justifyContent: 'space-between', paddingHorizontal: 34, paddingVertical: 16 },
  folders: { paddingHorizontal: space.gutter, paddingVertical: 4 },
  folder: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 9, paddingVertical: 10 },
  page: { width: 72, height: 92, borderRadius: radius.md },
  viewer: { alignItems: 'center', paddingVertical: 26, gap: 12 },
  full: { width: '100%', height: 420 },
}));
