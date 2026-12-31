import React, { useState } from 'react';
import { Share, View } from 'react-native';
import { FileText, House, MessageSquare, Phone, Share as ShareIcon, ShieldCheck } from '@shared/icons';
import { colors, space, themed } from '@shared/theme';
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
  Bar,
  Card,
  Choices,
  Code,
  Empty,
  Grid,
  IconBox,
  Item,
  KV,
  LinkText,
  PayBar,
  Radio,
  SearchBox,
  Slot,
  Steps,
  Total,
} from '@shared/components/blocks';
import { notify } from '@shared/components/Toast';
import { useTx } from '@shared/i18n';
import { useBeneficiary } from '../components/Beneficiary';
import { CabLinks, Contact } from '../components/Places';
import { DayPicker, DemoNext, demoOnly, Missing, Screen, StatusTag } from '../components/Screen';
import { FileRow, UploadSources } from '../components/Upload';
import { callEmergency } from '../components/Screen';
import { freeTimes } from '../data/catalog';
import {
  DEPOSIT,
  missingGroups,
  needsRx,
  oxygenNeed,
  periods,
  pickOffer,
  providerOf,
  serviceBill,
  serviceOf,
  TOKEN_SHARE,
  type Category,
  type Choice,
  type Offer,
  type Provider,
  type Service,
  type Way,
} from '../data/services';
import { isUserApiConfigured } from '../lib/api';
import { ServerEmptyState } from '../components/ServerUnavailable';
import { useNav, type ScreenProps } from '../navigation/routes';
import { advanceService, billTotal, changeBooking, useDemo, type Booking, type FileItem } from '../store/demo';
import { clock, dayLabel, inr, isoDay, minutes } from '../utils/format';
import { PayOptions, type PayId } from './DoctorArea';

const categoryOf = (s: Service, id?: string) => s.categories.find(c => c.id === id) ?? s.categories[0]!;
const providersFor = (s: Service, c: Category) => s.providers.filter(p => !p.only || p.only.includes(c.id));
/** Buying ends at handover. Renting goes on until the item comes back. */
export const stepsFor = (s: Service, c: Category) => (c.rent ? [...s.steps, 'Returned'] : s.steps);
const waysFor = (s: Service, c: Category) => (c.ways ? s.ways.filter(w => c.ways!.includes(w.id)) : s.ways);
/** Some choices only make sense in one place: a 15-minute session is a call, a lab test is at the lab. */
export function fits(s: Service, o: Offer, way: Way): boolean {
  if (s.id === 'therapy') {
    return way.place === 'call' ? o.id === 't15' || o.id === 't60' : o.id !== 't15';
  }
  if (s.id === 'sleep') {
    return (o.id === 'hsat') === (way.place === 'home');
  }
  return !(s.id === 'rehab' && o.id === 'bed' && way.place === 'home');
}

function ProviderFace({ p, s, box }: { p: Provider; s: Service; box: number }) {
  return p.photo ? <Photo name={p.photo} width={box} height={box} label={p.person ?? p.name} /> : <ServiceImage name={s.image} box={box} />;
}

// ---------------------------------------------------------------- service page

export function ServiceHomeScreen({ route }: ScreenProps<'ServiceHome'>) {
  const nav = useNav();
  const tx = useTx();
  const s = serviceOf(route.params.id);
  const [categoryId, setCategoryId] = useState(categoryOf(s, route.params.category).id);
  const [text, setText] = useState('');
  if (isUserApiConfigured()) {
    return (
      <Screen title={tx(s.title)}>
        <ServerEmptyState
          image={s.image}
          title={`${s.title} is not live yet`}
          text="Additional healthcare categories launch after the initial four services (F1–F4)."
        />
      </Screen>
    );
  }
  const c = categoryOf(s, categoryId);
  const q = text.trim().toLowerCase();
  const list = providersFor(s, c).filter(p => !q || `${p.name} ${p.person ?? ''} ${p.address}`.toLowerCase().includes(q));
  const many = s.categories.length > 1;
  return (
    <Screen
      title={tx(s.title)}
      subtitle={tx(s.line)}
      top={
        <View style={styles.strip}>
          <SearchBox value={text} onChange={setText} placeholder={tx('Search by name or area')} />
        </View>
      }>
      {s.notice ? <Note tone="warn" style={styles.note} text={tx(s.notice)} /> : null}
      {s.id === 'homeicu' ? (
        <Row gap={8} style={styles.pad}>
          <Button small kind="softDanger" icon={Phone} title={tx('Call 108')} onPress={() => callEmergency('108')} style={styles.fill} />
          <Button small kind="softDanger" icon={Phone} title={tx('Call 112')} onPress={() => callEmergency('112')} style={styles.fill} />
        </Row>
      ) : null}
      {many ? (
        <Section>
          <SectionTitle title={tx('What do you need?')} />
          <Grid n={2}>
            {s.categories.map(x => (
              <Card key={x.id} on={x.id === c.id} onPress={() => setCategoryId(x.id)} style={styles.category}>
                <ServiceImage name={x.image} box={38} />
                <View style={styles.fill}>
                  <T tight size={12.5} weight={700}>
                    {tx(x.title)}
                  </T>
                  {x.text ? (
                    <T tight size={11} color={colors.sub}>
                      {tx(x.text)}
                    </T>
                  ) : null}
                </View>
              </Card>
            ))}
            {s.id === 'equipment' ? (
              <Card onPress={() => nav.navigate('Resell')} style={styles.category}>
                <ServiceImage name="package" box={38} />
                <View style={styles.fill}>
                  <T tight size={12.5} weight={700}>
                    {tx('Used equipment')}
                  </T>
                  <T tight size={11} color={colors.sub}>
                    {tx('Buy from or sell to other users')}
                  </T>
                </View>
              </Card>
            ) : null}
          </Grid>
        </Section>
      ) : null}
      <Section>
        <SectionTitle title={tx('Near you')} />
        <View>
          {list.map((p, i) => (
            <Item
              key={p.id}
              first={i === 0}
              left={<ProviderFace p={p} s={s} box={52} />}
              title={p.name}
              text={[p.person, `${p.km} km`, ...p.facts.slice(0, 1).map(([, v]) => tx(v))].filter(Boolean).join('. ')}
              right={<Rating value={p.rating} />}
              onPress={() => nav.navigate('ServiceProvider', { id: s.id, providerId: p.id, category: c.id })}
            />
          ))}
        </View>
        {list.length ? null : (
          <Empty
            image={s.image}
            title={tx('No provider matches')}
            action={tx('Help me book')}
            onAction={() => nav.navigate('HelpMeBook')}
          />
        )}
      </Section>
    </Screen>
  );
}

// ---------------------------------------------------------------- provider page

export function ServiceProviderScreen({ route }: ScreenProps<'ServiceProvider'>) {
  const nav = useNav();
  const tx = useTx();
  const s = serviceOf(route.params.id);
  const p = providerOf(s, route.params.providerId);
  const c = categoryOf(s, route.params.category);
  return (
    <Screen
      title={tx(s.title)}
      right={
        <IconButton
          icon={ShareIcon}
          label={tx('Share')}
          onPress={() => Share.share({ message: `${p.name}, ${p.address}. Happy Health 24` }).catch(() => {})}
        />
      }
      footer={
        <BottomBar>
          <Button
            style={styles.fill}
            title={tx('Book')}
            onPress={() => nav.navigate('ServiceBook', { id: s.id, providerId: p.id, category: c.id })}
          />
        </BottomBar>
      }>
      <Section>
        <Row gap={12}>
          <ProviderFace p={p} s={s} box={78} />
          <View style={styles.lines}>
            <T size={16} weight={800} accessibilityRole="header">
              {p.name}
            </T>
            {p.person ? <T weight={600}>{p.person}</T> : null}
            <Row gap={6}>
              <Rating value={p.rating} />
              <T size={12} color={colors.sub}>
                {tx('{{n}} ratings', { n: p.reviews })}
              </T>
            </Row>
          </View>
        </Row>
      </Section>
      {s.notice ? <Note tone="warn" style={styles.note} text={tx(s.notice)} /> : null}
      <Section>
        <SectionTitle title={tx('Registration and details')} />
        {p.regs.map(([k, v]) => (
          <KV key={k} k={tx(k)} v={v} strong />
        ))}
        {p.facts.map(([k, v]) => (
          <KV key={k} k={tx(k)} v={tx(v)} />
        ))}
      </Section>
      <Section>
        <SectionTitle title={tx('Charges')} />
        {c.groups
          .flatMap(g => g.offers)
          .filter(o => o.price > 0)
          .map(o => (
            <KV key={o.id} k={tx(o.title)} v={c.rent && o.rent ? `${inr(o.rent[2])} ${tx('a month')}` : inr(o.price)} />
          ))}
      </Section>
      <Contact address={p.address} km={p.km} phone={p.phone} cab={s.ways.some(w => w.place === 'center')} />
      <Section>
        <SectionTitle title={tx('Reviews')} />
        <Item
          first
          left={<Photo name="woman" width={34} height={34} round />}
          title="Sushila P."
          text={tx('On time and polite. Everything was explained.')}
          right={<Rating value="5.0" />}
        />
      </Section>
    </Screen>
  );
}

// ---------------------------------------------------------------- booking

const starts = ['8:00 am', '12:00 pm', '4:00 pm', '8:00 pm'];
function timesOn(s: Service, day: string): string[] {
  const offset = day === isoDay(0) ? 0 : 1;
  if (s.when !== 'start') {
    return freeTimes('clinic', offset);
  }
  const now = new Date();
  return starts.filter(t => offset > 0 || minutes(t) > now.getHours() * 60 + now.getMinutes() + 30);
}

export function ServiceBookScreen({ route }: ScreenProps<'ServiceBook'>) {
  const nav = useNav();
  const tx = useTx();
  const s = serviceOf(route.params.id);
  const p = providerOf(s, route.params.providerId);
  const { demo, book, unlocked } = useDemo();
  const cats = s.categories.filter(c => !p.only || p.only.includes(c.id));
  const [categoryId, setCategoryId] = useState((cats.find(c => c.id === route.params.category) ?? cats[0]!).id);
  const c = categoryOf(s, categoryId);
  const ways = waysFor(s, c);
  const [wayId, setWayId] = useState(ways[0]!.id);
  const way = ways.find(w => w.id === wayId) ?? ways[0]!;
  const [choice, setChoice] = useState<Choice>({ offers: [], period: 2 });
  const [tasks, setTasks] = useState<string[]>([]);
  const [custom, setCustom] = useState('');
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [repeat, setRepeat] = useState(s.repeat?.[0]);
  const [photo, setPhoto] = useState<FileItem>();
  const [rx, setRx] = useState<FileItem>();
  const firstDay = timesOn(s, isoDay(0)).length ? 0 : 1;
  const [day, setDay] = useState(isoDay(firstDay));
  const [time, setTime] = useState<string | undefined>(timesOn(s, isoDay(firstDay))[0]);
  const [agreed, setAgreed] = useState<string[]>([]);
  const [advance, setAdvance] = useState(false);
  const [pay, setPay] = useState<PayId>('UPI');
  const [tried, setTried] = useState(false);
  const who = useBeneficiary();
  const times = timesOn(s, day);
  const address = demo.addresses.find(a => a.id === demo.addressId);
  const bill = serviceBill(s, c, choice);
  const total = billTotal(bill);
  const now = advance ? Math.round(total * TOKEN_SHARE) : total;
  const mustRx = needsRx(s, c, choice, tasks);
  const flow = Number(answers.flow);
  const hours = Number(answers.hours);
  const allTasks = [...tasks, ...(custom.trim() ? [custom.trim()] : [])];
  const list = c.groups.flatMap(g => g.offers).filter(o => choice.offers.includes(o.id));

  const reset = () => {
    setChoice({ offers: [], period: 2 });
    setTasks([]);
  };
  const problem = (): string | null => {
    const missing = missingGroups(c, choice)[0];
    if (missing) {
      return tx(missing.title);
    }
    if (c.checklist && !allTasks.length) {
      return tx('Choose what help is needed');
    }
    const empty = s.ask?.find(a => !(answers[a.id] ?? '').trim());
    if (empty) {
      return tx('Fill in: {{field}}', { field: tx(empty.label) });
    }
    if (!who.check()) {
      return tx('Fill in who it is for');
    }
    if (s.patientPhoto && !photo) {
      return tx('Add a photo of the patient');
    }
    if (mustRx && !rx) {
      return tx('Add the doctor’s prescription');
    }
    if (way.place === 'home' && !address) {
      return tx('Add an address');
    }
    if (!time || !times.includes(time)) {
      return tx('Choose a time');
    }
    return agreed.length < s.consent.length ? tx('Tick every box to continue') : null;
  };
  const submit = () => {
    setTried(true);
    const wrong = problem();
    if (wrong) {
      notify(wrong);
      return;
    }
    const sessions = list.reduce((n, o) => Math.max(n, o.sessions ?? 1), 1);
    const b = book({
      kind: 'service',
      title: p.name,
      text: `${s.title}: ${list
        .map(o => o.title)
        .slice(0, 2)
        .join(', ')}${list.length > 2 ? ` +${list.length - 2}` : ''}`,
      photo: p.photo,
      image: p.photo ? undefined : s.image,
      day,
      time: time!,
      ...who.booking,
      bill,
      pay,
      paid: advance ? now : undefined,
      files: [photo, rx].filter((f): f is FileItem => !!f),
      service: {
        id: s.id,
        providerId: p.id,
        category: c.id,
        way: way.title,
        tasks: allTasks.length ? allTasks : undefined,
        answers: s.ask ? answers : undefined,
        repeat: repeat === s.repeat?.[0] ? undefined : repeat,
        address: way.place === 'home' ? address?.line : undefined,
        deposit: bill.find(([k]) => k === DEPOSIT)?.[1],
        sessions: sessions > 1 ? { total: sessions, done: 0 } : undefined,
      },
    });
    nav.popTo('Main');
    nav.navigate('ServiceTrack', { id: b.id });
  };
  const fromLocker = () => {
    const record = demo.records.find(r => r.type === 'prescription');
    if (!unlocked) {
      nav.navigate('LockerGate');
    } else if (record) {
      setRx({ uri: record.uri ?? `locker:${record.id}`, name: `${record.title}, ${record.from}`, pdf: true });
    } else {
      notify(tx('No prescription is saved in your Health Locker'));
    }
  };

  return (
    <Screen
      title={tx('Book: {{service}}', { service: tx(s.title) })}
      subtitle={p.name}
      footer={
        <PayBar
          amount={total ? inr(now) : tx('Choose first')}
          text={advance ? tx('Now. {{rest}} at handover', { rest: inr(total - now) }) : time ? `${tx(dayLabel(day))}, ${time}` : undefined}
          button={tx('Pay and book')}
          onPress={submit}
        />
      }>
      {cats.length > 1 ? (
        <Section>
          <SectionTitle title={tx('What do you need?')} />
          <Choices
            items={cats.map(x => ({ id: x.id, title: tx(x.title) }))}
            value={[c.id]}
            onChange={id => {
              setCategoryId(id);
              setWayId(waysFor(s, categoryOf(s, id))[0]!.id);
              reset();
            }}
          />
        </Section>
      ) : null}
      {ways.length > 1 ? (
        <Section>
          <SectionTitle title={tx('Where?')} />
          {ways.map(w => (
            <Radio
              key={w.id}
              title={tx(w.title)}
              text={w.text ? tx(w.text) : undefined}
              on={w.id === way.id}
              onPress={() => {
                setWayId(w.id);
                // Keep only the choices that are possible there.
                setChoice({
                  ...choice,
                  offers: c.groups
                    .flatMap(g => g.offers)
                    .filter(o => choice.offers.includes(o.id) && fits(s, o, w))
                    .map(o => o.id),
                });
              }}
            />
          ))}
        </Section>
      ) : null}
      {c.checklist ? (
        <Section>
          <SectionTitle title={tx('What help is needed?')} />
          <View>
            {c.checklist.map(x => (
              <CheckRow
                key={x}
                title={tx(x)}
                checked={tasks.includes(x)}
                onChange={on => setTasks(on ? [...tasks, x] : tasks.filter(t => t !== x))}
              />
            ))}
          </View>
          <Field
            label={tx('Anything else')}
            value={custom}
            onChangeText={v => setCustom(v.toUpperCase())}
            autoCapitalize="characters"
            maxLength={200}
          />
        </Section>
      ) : null}
      {c.rent ? (
        <Section>
          <SectionTitle title={tx('Rent for')} />
          <Row gap={8}>
            {periods.map((x, i) => (
              <Slot
                key={x}
                title={tx(x)}
                on={choice.period === i}
                onPress={() => setChoice({ ...choice, period: i })}
                style={styles.fill}
              />
            ))}
          </Row>
        </Section>
      ) : null}
      {c.groups.map(g => (
        <Section key={g.title}>
          <SectionTitle title={g.optional ? `${tx(g.title)}, ${tx('optional')}` : tx(g.title)} />
          {g.offers
            .filter(o => fits(s, o, way))
            .map(o => {
              const on = choice.offers.includes(o.id);
              const price = c.rent && o.rent ? o.rent[choice.period]! : o.price;
              const text = [
                o.text && tx(o.text),
                c.rent && o.deposit ? tx('Deposit {{amount}}, returned later', { amount: inr(o.deposit) }) : '',
              ]
                .filter(Boolean)
                .join('. ');
              const press = () => setChoice(pickOffer(c, choice, o.id));
              const amount = price ? <T weight={700}>{inr(price)}</T> : null;
              return g.many ? (
                <Card key={o.id} on={on}>
                  <Row>
                    <View style={styles.fill}>
                      <CheckRow title={tx(o.title)} subtitle={text || undefined} checked={on} onChange={press} />
                    </View>
                    {amount}
                  </Row>
                </Card>
              ) : (
                <Radio key={o.id} title={tx(o.title)} text={text || undefined} right={amount} on={on} onPress={press} />
              );
            })}
        </Section>
      ))}
      {s.ask ? (
        <Section style={styles.form}>
          <SectionTitle title={tx('About the patient')} />
          {s.ask.map(a =>
            a.options ? (
              <View key={a.id} style={styles.group}>
                <T size={12.5} weight={600}>
                  {tx(a.label)}
                </T>
                <Choices
                  items={a.options.map(x => ({ id: x, title: tx(x) }))}
                  value={answers[a.id] ? [answers[a.id]!] : []}
                  onChange={x => setAnswers({ ...answers, [a.id]: x })}
                />
              </View>
            ) : (
              <Field
                key={a.id}
                required
                label={tx(a.label)}
                value={answers[a.id] ?? ''}
                keyboardType={a.number ? 'numeric' : 'default'}
                onChangeText={v => setAnswers({ ...answers, [a.id]: a.number ? v.replace(/[^\d.]/g, '').slice(0, 5) : v })}
                error={tried && !(answers[a.id] ?? '').trim() ? tx('Fill this in') : undefined}
              />
            ),
          )}
        </Section>
      ) : null}
      {s.id === 'oxygen' ? <OxygenGuide flow={flow} hours={hours} /> : null}
      {who.view}
      {s.patientPhoto ? (
        <Section>
          <SectionTitle title={tx('Photo of the patient')} />
          <T size={12} color={colors.sub}>
            {tx('Helps the staff recognise the patient before they arrive.')}
          </T>
          {photo ? <FileRow first file={photo} onRemove={() => setPhoto(undefined)} /> : <UploadSources onFile={setPhoto} />}
        </Section>
      ) : null}
      {s.rx === 'no' ? null : (
        <Section>
          <SectionTitle title={mustRx ? tx('Doctor’s prescription, needed') : tx('Reports or prescription, optional')} />
          {rx ? <FileRow first file={rx} onRemove={() => setRx(undefined)} /> : <UploadSources onFile={setRx} onLocker={fromLocker} />}
        </Section>
      )}
      {way.place === 'home' ? (
        <Section>
          <Item
            first
            left={<IconBox icon={House} />}
            title={address?.line ?? tx('No address')}
            text={address ? [address.landmark, address.lift ? tx('Lift available') : tx('No lift')].filter(Boolean).join('. ') : undefined}
            right={<LinkText title={tx('Change')} onPress={() => nav.navigate('AddressPicker')} />}
          />
        </Section>
      ) : null}
      <Section>
        <SectionTitle title={s.when === 'start' ? tx('Start from') : tx('Choose a time')} />
        <DayPicker
          value={day}
          onChange={d => {
            setDay(d);
            const free = timesOn(s, d);
            setTime(time && free.includes(time) ? time : free[0]);
          }}
        />
        {times.length ? (
          <Grid n={4}>
            {times.map(x => (
              <Slot key={x} title={x} on={x === time} onPress={() => setTime(x)} />
            ))}
          </Grid>
        ) : (
          <Note tone="warn" text={tx('No time is left today. Choose another day.')} />
        )}
        {s.repeat ? (
          <>
            <T size={12.5} weight={600}>
              {tx('How often?')}
            </T>
            <Choices items={s.repeat.map(x => ({ id: x, title: tx(x) }))} value={repeat ? [repeat] : []} onChange={setRepeat} />
          </>
        ) : null}
      </Section>
      {bill.length ? (
        <Section>
          <SectionTitle title={tx('Bill details')} />
          {bill.map(([k, v]) => (
            <KV key={k} k={tx(k)} v={inr(v)} />
          ))}
          <Divider />
          <Total k={tx('Total')} v={inr(total)} />
          {bill.some(([k]) => k === DEPOSIT) ? (
            <T size={12} color={colors.sub}>
              {tx('The deposit goes back to the account you paid from, after the return code.')}
            </T>
          ) : null}
          {s.token ? (
            <>
              <Radio title={tx('Pay all now')} on={!advance} onPress={() => setAdvance(false)} right={<T weight={700}>{inr(total)}</T>} />
              <Radio
                title={tx('Pay 25% now')}
                text={tx('The rest at handover')}
                on={advance}
                onPress={() => setAdvance(true)}
                right={<T weight={700}>{inr(Math.round(total * TOKEN_SHARE))}</T>}
              />
            </>
          ) : null}
        </Section>
      ) : null}
      <PayOptions options={['UPI', 'Card', 'Net banking', 'Wallet', 'Cash']} value={pay} onChange={setPay} />
      <Section>
        {s.consent.map(x => (
          <CheckRow
            key={x}
            required
            title={tx(x)}
            checked={agreed.includes(x)}
            onChange={on => setAgreed(on ? [...agreed, x] : agreed.filter(a => a !== x))}
          />
        ))}
      </Section>
    </Screen>
  );
}

/** Works out litres a day and how long each cylinder lasts. */
function OxygenGuide({ flow, hours }: { flow: number; hours: number }) {
  const tx = useTx();
  if (!(flow > 0 && flow <= 60 && hours > 0 && hours <= 24)) {
    return <Note style={styles.note} text={tx('Type the flow and hours above to see which cylinder size fits.')} />;
  }
  const need = oxygenNeed(flow, hours);
  return (
    <Section>
      <SectionTitle title={tx('About {{n}} litres a day', { n: need.perDay.toLocaleString('en-IN') })} />
      {need.sizes.map(x => (
        <KV key={x.id} k={tx(x.title)} v={tx('lasts {{h}} hours, {{n}} a day', { h: x.hours, n: x.perDayCount })} />
      ))}
      <T size={12} color={colors.sub}>
        {tx('A guide only. The supplier checks your prescription and confirms the size.')}
      </T>
    </Section>
  );
}

// ---------------------------------------------------------------- tracking

export function ServiceTrackScreen({ route }: ScreenProps<'ServiceTrack'>) {
  const nav = useNav();
  const tx = useTx();
  const { demo, set } = useDemo();
  const b = demo.bookings.find(x => x.id === route.params.id);
  if (!b?.service) {
    return <Missing />;
  }
  const part = b.service;
  const s = serviceOf(part.id);
  const p = providerOf(s, part.providerId);
  const c = categoryOf(s, part.category);
  const steps = stepsFor(s, c);
  const live = b.status === 'confirmed';
  const total = billTotal(b.bill);
  const secondCode = c.buy ? undefined : s.codes[1];
  const code: [string, string] | null = !live
    ? null
    : b.step === s.codeAt
    ? [s.codes[0], b.code]
    : b.step > s.codeAt && secondCode && b.step === steps.length - 1
    ? [secondCode, b.endCode ?? [...b.code].reverse().join('')]
    : null;
  const staffKnown = s.staff && b.step >= 2 && live;
  const sessions = part.sessions;

  return (
    <Screen
      title={tx(s.title)}
      subtitle={b.id}
      right={<IconButton icon={MessageSquare} label={tx('Help')} onPress={() => nav.navigate('RaiseIssue', { id: b.id })} />}
      footer={
        b.status === 'completed' && b.rating === undefined ? (
          <BottomBar>
            <Button style={styles.fill} title={tx('Rate and review')} onPress={() => nav.navigate('RateVisit', { id: b.id })} />
          </BottomBar>
        ) : undefined
      }>
      <Section>
        <Row>
          <ProviderFace p={p} s={s} box={54} />
          <View style={styles.fill}>
            <T size={14} weight={700}>
              {p.name}
            </T>
            <T size={12.5} color={colors.sub}>
              {tx(b.text)}
            </T>
            <T weight={600}>{`${tx(dayLabel(b.day))}, ${b.time}`}</T>
          </View>
          <StatusTag booking={b} />
        </Row>
        {live && b.step >= 2 && part.address ? (
          <Button small kind="soft" title={tx('Track on the map')} onPress={() => demoOnly('live tracking')} />
        ) : null}
      </Section>
      {code ? (
        <Section>
          <Row>
            <View style={styles.fill}>
              <T weight={700}>{tx(code[0])}</T>
              <T size={12} color={colors.sub}>
                {tx('Share only when you are face to face')}
              </T>
            </View>
            <Code value={code[1]} box={34} />
          </Row>
        </Section>
      ) : null}
      {sessions ? (
        <Section>
          <SectionTitle title={tx('{{n}} of {{total}} sessions done', { n: sessions.done, total: sessions.total })} />
          <Bar percent={(sessions.done / sessions.total) * 100} color={colors.good} />
        </Section>
      ) : null}
      {b.status === 'cancelled' ? null : (
        <Section>
          <Steps done={b.step} items={steps.map((x, i) => [tx(x), i === 0 ? b.bookedAt : ''] as const)} />
        </Section>
      )}
      {staffKnown ? (
        <Section>
          <SectionTitle title={tx(s.staff!.title)} />
          <Item
            first
            left={<Photo name={p.photo ?? 'care'} width={48} height={48} round label={p.photo ? p.name : 'JYOTI PARMAR'} />}
            title={p.photo ? p.name : 'JYOTI PARMAR'}
            text={`+91 00000 05001, ${tx('sample number')}`}
            right={
              <IconButton
                icon={Phone}
                label={tx('Call')}
                color={colors.white}
                background={colors.primary}
                onPress={() => demoOnly('calling staff')}
              />
            }
          />
          {s.staff!.papers.map(([k, v]) => (
            <Row key={k} gap={6}>
              <ShieldCheck size={15} color={colors.good} />
              <T size={12.5} style={styles.fill}>{`${tx(k)}: ${tx(v)}`}</T>
            </Row>
          ))}
          <Button
            small
            kind="softDanger"
            title={tx('Emergency or misconduct: report now')}
            onPress={() => nav.navigate('RaiseIssue', { id: b.id })}
          />
        </Section>
      ) : null}
      <Section>
        <SectionTitle title={tx('Booking')} />
        <KV k={tx('Patient')} v={b.patientInfo?.name || tx(b.patient)} />
        <KV k={tx('Where')} v={part.address ?? tx(part.way)} />
        {part.repeat ? <KV k={tx('How often')} v={tx(part.repeat)} /> : null}
        {part.tasks ? <KV k={tx('Help needed')} v={part.tasks.map(x => tx(x)).join(', ')} /> : null}
        {(s.ask ?? []).map(a => (part.answers?.[a.id] ? <KV key={a.id} k={tx(a.label)} v={tx(part.answers[a.id]!)} /> : null))}
        {b.files?.length ? <KV k={tx('Files')} v={b.files.map(f => tx(f.name)).join(', ')} /> : null}
      </Section>
      <Section>
        <Item
          first
          left={<IconBox icon={FileText} />}
          title={tx('Invoice')}
          text={`${inr(total)}, ${tx(b.pay)}`}
          onPress={() => nav.navigate('Invoice', { id: b.id })}
        />
        {b.paid !== undefined ? <KV k={tx('Paid now')} v={inr(b.paid)} /> : null}
        {b.paid !== undefined ? <KV k={tx('At handover')} v={inr(total - b.paid)} strong /> : null}
        {part.deposit ? (
          <KV
            k={tx(DEPOSIT)}
            v={b.status === 'completed' ? tx('{{amount}}, refund started', { amount: inr(part.deposit) }) : inr(part.deposit)}
          />
        ) : null}
        {s.report && b.status === 'completed' ? (
          <Item
            left={<ServiceImage name="locker" box={40} />}
            title={tx(s.report)}
            text={tx('Saved in your Health Locker')}
            onPress={() => nav.navigate('RecordView', { id: `srv-${b.id}` })}
          />
        ) : null}
      </Section>
      {c.buy && b.status === 'completed' && s.id === 'oxygen' ? <SellBack b={b} /> : null}
      {p.address && live && !part.address && s.ways.find(w => w.title === part.way)?.place === 'center' ? (
        <Section>
          <SectionTitle title={tx('Getting there')} />
          <T color={colors.sub}>{p.address}</T>
          <CabLinks />
        </Section>
      ) : null}
      {live ? (
        <DemoNext title={tx(steps[b.step] ?? 'Next')} onPress={() => set(d => advanceService(d, b.id, steps.length, s.report))} />
      ) : null}
      {live && b.step <= 2 ? (
        <Row gap={8} style={styles.actions}>
          <Button
            small
            kind="softDanger"
            style={styles.fill}
            title={tx('Cancel booking')}
            onPress={() => nav.navigate('CancelBooking', { id: b.id })}
          />
        </Row>
      ) : null}
    </Screen>
  );
}

/** Sells a bought item back to the supplier who sold it (SOW 13.2, mode 3). */
function SellBack({ b }: { b: Booking }) {
  const tx = useTx();
  const { set } = useDemo();
  const [photo, setPhoto] = useState<FileItem>();
  const back = b.service!.buyback;
  const price = Math.round(billTotal(b.bill) * 0.4);
  const move = (step: 'asked' | 'quoted' | 'done') =>
    set(d => changeBooking(d, b.id, { service: { ...b.service!, buyback: { step, price } } }));
  return (
    <Section>
      <SectionTitle title={tx('Return it to the supplier')} />
      {!back ? (
        <>
          <T color={colors.sub}>{tx('No longer needed? Add a photo of its condition and the supplier makes an offer.')}</T>
          {photo ? <FileRow first file={photo} onRemove={() => setPhoto(undefined)} /> : <UploadSources onFile={setPhoto} />}
          <Button disabled={!photo} title={photo ? tx('Ask for an offer') : tx('Add a photo first')} onPress={() => move('asked')} />
        </>
      ) : back.step === 'asked' ? (
        <>
          <Tag tone="info" text={tx('Waiting for the supplier')} />
          <DemoNext title={tx('Offer arrives')} onPress={() => move('quoted')} />
        </>
      ) : back.step === 'quoted' ? (
        <>
          <Total k={tx('Offer')} v={inr(back.price)} />
          <Row>
            <T style={styles.fill}>{tx('Pickup code')}</T>
            <Code value={[...b.code].reverse().join('')} />
          </Row>
          <Button title={tx('Accept, item collected')} onPress={() => move('done')} />
        </>
      ) : (
        <Note tone="ok" text={tx('Collected at {{time}}. {{amount}} goes to your account.', { time: clock(), amount: inr(back.price) })} />
      )}
    </Section>
  );
}

const styles = themed(() => ({
  fill: { flex: 1, minWidth: 0 },
  lines: { flex: 1, minWidth: 0, gap: 4 },
  form: { gap: 13 },
  group: { gap: 7 },
  strip: { backgroundColor: colors.surface, paddingHorizontal: space.gutter, paddingVertical: 9 },
  pad: { paddingHorizontal: space.gutter },
  note: { marginHorizontal: space.gutter, marginTop: 10 },
  category: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 8, paddingVertical: 9, minHeight: 62 },
  actions: { paddingHorizontal: space.gutter, paddingBottom: 14 },
}));
