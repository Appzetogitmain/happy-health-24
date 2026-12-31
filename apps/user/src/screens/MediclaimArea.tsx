import React, { useState } from 'react';
import { Linking, View } from 'react-native';
import { colors, space, themed } from '@shared/theme';
import { BottomBar, Button, CheckRow, Divider, Field, Note, Row, Section, SectionTitle, ServiceImage, T, Tag } from '@shared/components/ui';
import { Card, Choices, Code, Item, KV, SearchBox, Steps, Total } from '@shared/components/blocks';
import { notify } from '@shared/components/Toast';
import { useTx } from '@shared/i18n';
import { useBeneficiary } from '../components/Beneficiary';
import { DemoNext, Missing, Screen } from '../components/Screen';
import { FileRow, UploadSources } from '../components/Upload';
import { insurers, MEDICLAIM_NOTICE, plans, premium } from '../data/directory';
import { isUserApiConfigured } from '../lib/api';
import { ServerEmptyState } from '../components/ServerUnavailable';
import { useNav, type ScreenProps } from '../navigation/routes';
import { changeBooking, useDemo, type FileItem, type HealthRecord } from '../store/demo';
import { useSession } from '../store/session';
import { clock, inr, isoDay, longDate } from '../utils/format';
import { isName, maskDate } from '../utils/validate';
import { PayOptions, type PayId } from './DoctorArea';

type Kind = 'new' | 'renew' | 'move';
const names: Record<Kind, string> = { new: 'New health policy', renew: 'Renew a policy', move: 'Move to another insurer' };

export function MediclaimScreen() {
  const nav = useNav();
  const tx = useTx();
  const { demo } = useDemo();
  if (isUserApiConfigured()) {
    return (
      <Screen title={tx('Health insurance')}>
        <ServerEmptyState
          image="shield"
          title="Health insurance is not live yet"
          text="Verified insurer plans and quote workflows arrive in a later release phase (F4)."
        />
      </Screen>
    );
  }
  const mine = demo.bookings.filter(b => b.kind === 'policy');
  return (
    <Screen title={tx('Health insurance')}>
      <Note tone="warn" style={styles.note} text={tx(MEDICLAIM_NOTICE)} />
      <Section>
        <Item
          first
          left={<ServiceImage name="shield" box={48} />}
          title={tx('Buy a new policy')}
          text={tx('Compare plans for one person or the family')}
          onPress={() => nav.navigate('PolicyForm', { kind: 'new' })}
        />
        <Item
          left={<ServiceImage name="clipboard" box={48} />}
          title={tx('Renew a policy')}
          text={tx('Keep your no-claim bonus')}
          onPress={() => nav.navigate('PolicyForm', { kind: 'renew' })}
        />
        <Item
          left={<ServiceImage name="package" box={48} />}
          title={tx('Move to another insurer')}
          text={tx('Keep your waiting-period credit')}
          onPress={() => nav.navigate('PolicyForm', { kind: 'move' })}
        />
        <Item
          left={<ServiceImage name="monitor" box={48} />}
          title={tx('Cashless hospitals')}
          text={tx('Open your insurer’s hospital list')}
          onPress={() => nav.navigate('InsurerList')}
        />
      </Section>
      {mine.length ? (
        <Section>
          <SectionTitle title={tx('My policies')} />
          {mine.map((b, i) => (
            <Item
              key={b.id}
              first={i === 0}
              left={<ServiceImage name="shield" box={42} />}
              title={b.title}
              text={tx(b.text)}
              onPress={() => nav.navigate('PolicyStatus', { id: b.id })}
            />
          ))}
        </Section>
      ) : null}
    </Screen>
  );
}

export function InsurerListScreen() {
  const tx = useTx();
  const [text, setText] = useState('');
  const list = insurers.filter(x => x.name.toLowerCase().includes(text.trim().toLowerCase()));
  return (
    <Screen
      title={tx('Cashless hospitals')}
      subtitle={tx('Choose your insurer')}
      top={
        <View style={styles.strip}>
          <SearchBox value={text} onChange={setText} placeholder={tx('Search insurer')} />
        </View>
      }>
      <Section>
        {list.map((x, i) => (
          <Item
            key={x.id}
            first={i === 0}
            left={<ServiceImage name="shield" box={46} />}
            title={x.name}
            text={`${tx('{{n}} hospitals', { n: x.hospitals })}. ${tx('Claims')} ${x.phone}`}
            onPress={() => {
              notify(tx('Sample insurer: opening the IRDAI site instead'));
              Linking.openURL('https://irdai.gov.in').catch(() => {});
            }}
          />
        ))}
        {list.length ? null : <T color={colors.sub}>{tx('No insurer matches.')}</T>}
      </Section>
      <Note style={styles.note} text={tx('The insurer’s own page shows which hospitals are cashless and which pay you back later.')} />
    </Screen>
  );
}

const sums = ['₹3 lakh', '₹5 lakh', '₹10 lakh', '₹25 lakh'];
const illnesses = ['None', 'Diabetes', 'High BP', 'Heart disease', 'Asthma', 'Other'];
/** Whole days from today to a date written as DD / MM / YYYY, or null when it is not a date. */
export function daysUntil(text: string, today = isoDay()): number | null {
  const m = /^(\d{2}) \/ (\d{2}) \/ (\d{4})$/.exec(text);
  if (!m) {
    return null;
  }
  const at = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
  if (at.getMonth() !== Number(m[2]) - 1) {
    return null;
  }
  const [y, mo, d] = today.split('-').map(Number);
  return Math.round((at.getTime() - new Date(y!, mo! - 1, d).getTime()) / 86_400_000);
}

export function PolicyFormScreen({ route }: ScreenProps<'PolicyForm'>) {
  const nav = useNav();
  const tx = useTx();
  const { kind } = route.params;
  const { session } = useSession();
  const { demo } = useDemo();
  const who = useBeneficiary();
  const [family, setFamily] = useState(false);
  const [people, setPeople] = useState<string[]>([]);
  const [sum, setSum] = useState('₹5 lakh');
  const [ill, setIll] = useState<string[]>([]);
  const [pincode, setPincode] = useState(demo.addresses[0]?.pincode ?? '');
  const [number, setNumber] = useState('');
  const [insurer, setInsurer] = useState('');
  const [insured, setInsured] = useState(session.profile?.name ?? '');
  const [expiry, setExpiry] = useState('');
  const [claims, setClaims] = useState<string | null>(null);
  const [file, setFile] = useState<FileItem>();
  const [true_, setTrue] = useState(false);
  const [tried, setTried] = useState(false);
  const old = kind !== 'new';
  const left = daysUntil(expiry);
  const members = demo.members.filter(m => m.status === 'active');
  const ok = old
    ? number.trim().length >= 4 &&
      insurer.trim().length >= 3 &&
      isName(insured) &&
      left !== null &&
      !!file &&
      (kind === 'renew' || !!claims)
    : ill.length > 0 && /^[1-9]\d{5}$/.test(pincode) && (!family || people.length > 0);
  const next = () => {
    setTried(true);
    if ((!old && !who.check()) || !ok || !true_) {
      notify(
        !true_ && ok
          ? tx('Confirm that the details are true')
          : old && !file
          ? tx('Add the old policy paper')
          : tx('Fill in the missing details'),
      );
      return;
    }
    const self = session.profile?.name ?? '';
    const all = old
      ? insured.trim()
      : family
      ? [self, ...members.filter(m => people.includes(m.id)).map(m => m.name)].join(', ')
      : who.booking.patientInfo?.name || (who.booking.patient === 'Myself' ? self : who.booking.patient);
    nav.navigate('PolicyQuotes', { kind, insured: all, patient: old || family ? 'Myself' : who.booking.patient });
  };
  return (
    <Screen
      title={tx(names[kind])}
      footer={
        <BottomBar>
          <Button style={styles.fill} title={tx('See offers')} onPress={next} />
        </BottomBar>
      }>
      {old ? (
        <Section style={styles.form}>
          <Field
            required
            label={tx('Policy number')}
            value={number}
            onChangeText={v => setNumber(v.toUpperCase())}
            autoCapitalize="characters"
            error={tried && number.trim().length < 4 ? tx('Enter the policy number') : undefined}
          />
          <Field
            required
            label={tx('Insurer now')}
            value={insurer}
            onChangeText={v => setInsurer(v.toUpperCase())}
            autoCapitalize="characters"
            error={tried && insurer.trim().length < 3 ? tx('Enter the insurer') : undefined}
          />
          <Field
            required
            label={kind === 'move' ? tx('Insured people and ages') : tx('Insured people')}
            value={insured}
            onChangeText={v => setInsured(v.toUpperCase())}
            autoCapitalize="characters"
            error={tried && !isName(insured) ? tx('Enter the names') : undefined}
          />
          <Field
            required
            label={tx('Policy ends on')}
            value={expiry}
            onChangeText={v => setExpiry(maskDate(v))}
            keyboardType="number-pad"
            placeholder="DD / MM / YYYY"
            error={tried && left === null ? tx('Enter a real date') : undefined}
          />
          {kind === 'move' && left !== null && left < 45 ? (
            <Note
              tone="bad"
              text={tx('Ask at least 45 days before the policy ends. Only {{n}} days are left, so the new insurer may refuse.', {
                n: Math.max(left, 0),
              })}
            />
          ) : null}
          {kind === 'renew' && left !== null && left < 0 ? (
            <Note tone="warn" text={tx('This policy has ended. You may lose your waiting-period credit.')} />
          ) : null}
          {kind === 'move' ? (
            <View style={styles.group}>
              <T size={12.5} weight={600}>
                {tx('Claims in the last 3 years')}
              </T>
              <Choices
                items={['None', 'One', 'Two or more'].map(x => ({ id: x, title: tx(x) }))}
                value={claims ? [claims] : []}
                onChange={setClaims}
              />
            </View>
          ) : null}
          <SectionTitle title={tx('Old policy paper')} />
          {file ? <FileRow first file={file} onRemove={() => setFile(undefined)} /> : <UploadSources onFile={setFile} />}
        </Section>
      ) : (
        <>
          <Section>
            <SectionTitle title={tx('Who should it cover?')} />
            <Choices
              items={[
                { id: 'one', title: tx('One person') },
                { id: 'family', title: tx('Family floater') },
              ]}
              value={[family ? 'family' : 'one']}
              onChange={x => setFamily(x === 'family')}
            />
            {family
              ? members.map(m => (
                  <CheckRow
                    key={m.id}
                    title={m.name}
                    subtitle={tx(m.relation)}
                    checked={people.includes(m.id)}
                    onChange={on => setPeople(on ? [...people, m.id] : people.filter(x => x !== m.id))}
                  />
                ))
              : null}
          </Section>
          {family ? null : who.view}
          <Section style={styles.form}>
            <T size={12.5} weight={600}>
              {tx('Cover amount')}
            </T>
            <Choices items={sums.map(x => ({ id: x, title: x }))} value={[sum]} onChange={setSum} />
            <T size={12.5} weight={600}>
              {tx('Illnesses anyone already has')}
            </T>
            <Choices
              items={illnesses.map(x => ({ id: x, title: tx(x) }))}
              value={ill}
              onChange={x =>
                setIll(x === 'None' ? ['None'] : ill.includes(x) ? ill.filter(y => y !== x) : [...ill.filter(y => y !== 'None'), x])
              }
            />
            {tried && !ill.length ? (
              <T size={12} color={colors.bad}>
                {tx('Choose one or more, or None')}
              </T>
            ) : null}
            <Field
              required
              label={tx('Pincode')}
              value={pincode}
              onChangeText={v => setPincode(v.replace(/\D/g, '').slice(0, 6))}
              keyboardType="number-pad"
            />
          </Section>
        </>
      )}
      <Section>
        <CheckRow required title={tx('These details are true. Hiding an illness can cancel a claim.')} checked={true_} onChange={setTrue} />
      </Section>
    </Screen>
  );
}

export function PolicyQuotesScreen({ route }: ScreenProps<'PolicyQuotes'>) {
  const nav = useNav();
  const tx = useTx();
  const { kind, insured, patient } = route.params;
  const { book } = useDemo();
  const [picked, setPicked] = useState(0);
  const [pay, setPay] = useState<PayId>('UPI');
  const list = kind === 'renew' ? plans.slice(0, 1) : plans;
  const plan = list[picked]!;
  const company = insurers.find(x => x.id === plan.insurer)!;
  const cost = premium(plan.base);
  const buy = () => {
    const b = book({
      kind: 'policy',
      title: company.name,
      text: `${names[kind]}: ${plan.name}`,
      image: 'shield',
      day: isoDay(),
      time: clock(),
      patient,
      patientInfo: { name: insured },
      bill: [
        [kind === 'renew' ? 'Renewal premium' : kind === 'move' ? 'Portability premium' : 'Base premium', cost.base],
        ['GST, 18%', cost.gst],
      ],
      pay,
      items: [plan.name, plan.cover, kind],
      step: 2,
    });
    nav.popTo('Main');
    nav.navigate('PolicyStatus', { id: b.id });
  };
  return (
    <Screen
      title={tx('Offers')}
      subtitle={insured}
      footer={
        <BottomBar>
          <Button style={styles.fill} title={tx('Pay {{amount}}', { amount: inr(cost.total) })} onPress={buy} />
        </BottomBar>
      }>
      <Note tone="warn" style={styles.note} text={tx(MEDICLAIM_NOTICE)} />
      <View style={styles.list}>
        {list.map((x, i) => {
          const c = insurers.find(y => y.id === x.insurer)!;
          const p = premium(x.base);
          return (
            <Card key={x.name} on={i === picked} onPress={() => setPicked(i)}>
              <Row>
                <ServiceImage name="shield" box={44} />
                <View style={styles.fill}>
                  <T size={14} weight={700}>
                    {tx(x.name)}
                  </T>
                  <T size={12} color={colors.sub}>
                    {c.name}
                  </T>
                </View>
                <T size={16} weight={800}>
                  {inr(p.total)}
                </T>
              </Row>
              <Divider />
              <KV k={tx('Cover')} v={x.cover} />
              <KV k={tx('Waiting period')} v={kind === 'move' ? tx('Time already served counts') : tx(x.wait)} />
              <KV k={tx('Benefits')} v={tx(x.perks)} />
              <KV k={tx('Network hospitals')} v={c.hospitals} />
              {kind === 'renew' ? <KV k={tx('No-claim bonus')} v={tx('Kept')} /> : null}
              <KV k={tx('Premium')} v={inr(p.base)} />
              <KV k={tx('GST, 18%')} v={inr(p.gst)} />
              {i === picked ? <Tag text={tx('Chosen')} /> : null}
            </Card>
          );
        })}
      </View>
      <PayOptions options={['UPI', 'Card', 'Net banking']} value={pay} onChange={setPay} />
    </Screen>
  );
}

export function PolicyStatusScreen({ route }: ScreenProps<'PolicyStatus'>) {
  const nav = useNav();
  const tx = useTx();
  const { demo, set } = useDemo();
  const b = demo.bookings.find(x => x.id === route.params.id);
  if (!b) {
    return <Missing />;
  }
  const done = b.status === 'completed';
  const issue = () =>
    set(d => {
      const record: HealthRecord = {
        id: `pol-${b.id}`,
        type: 'insurance',
        title: 'Health policy certificate',
        from: b.title,
        day: isoDay(),
        patient: b.patient,
        image: 'shield',
      };
      return {
        ...changeBooking(d, b.id, { step: 4, status: 'completed' }),
        records: [record, ...d.records.filter(r => r.id !== record.id)],
      };
    });
  return (
    <Screen title={tx('Policy')} subtitle={b.id}>
      <Section>
        <Row>
          <ServiceImage name="shield" box={56} />
          <View style={styles.fill}>
            <T size={15} weight={800}>
              {b.title}
            </T>
            <T size={12.5} color={colors.sub}>
              {tx(b.text)}
            </T>
          </View>
          <Tag tone={done ? 'ok' : 'warn'} text={done ? tx('Issued') : tx('In progress')} />
        </Row>
        <Divider />
        <KV k={tx('Insured')} v={b.patientInfo?.name ?? ''} />
        <KV k={tx('Cover')} v={b.items?.[1] ?? ''} />
        {done ? <KV k={tx('Starts on')} v={longDate(b.day)} /> : null}
      </Section>
      <Section>
        <Steps
          done={b.step}
          items={[
            [tx('Details sent'), b.bookedAt],
            [tx('Premium paid'), b.bookedAt],
            [tx('Insurer checks'), ''],
            [tx('Policy issued'), ''],
          ]}
        />
        {done ? null : (
          <Row>
            <T style={styles.fill}>{tx('Code for the insurer’s call')}</T>
            <Code value={b.code} />
          </Row>
        )}
      </Section>
      <Section>
        {b.bill.map(([k, v]) => (
          <KV key={k} k={tx(k)} v={inr(v)} />
        ))}
        <Divider />
        <Total k={tx('Paid')} v={inr(b.bill.reduce((n, [, v]) => n + v, 0))} />
        <Button small kind="outline" title={tx('Invoice')} onPress={() => nav.navigate('Invoice', { id: b.id })} />
        {done ? (
          <Button small kind="soft" title={tx('Open in Health Locker')} onPress={() => nav.navigate('RecordView', { id: `pol-${b.id}` })} />
        ) : null}
      </Section>
      {done ? null : (
        <DemoNext
          title={b.step < 3 ? tx('Insurer checks') : tx('Policy issued')}
          onPress={() => (b.step < 3 ? set(d => changeBooking(d, b.id, { step: 3 })) : issue())}
        />
      )}
      <Note tone="warn" style={styles.note} text={tx('Demo: no real policy is issued and no money is taken.')} />
    </Screen>
  );
}

const styles = themed(() => ({
  fill: { flex: 1, minWidth: 0 },
  form: { gap: 12 },
  group: { gap: 7 },
  list: { paddingHorizontal: space.gutter, paddingTop: 4, gap: 10 },
  strip: { backgroundColor: colors.surface, paddingHorizontal: space.gutter, paddingVertical: 9 },
  note: { marginHorizontal: space.gutter, marginTop: 10, marginBottom: 4 },
}));
