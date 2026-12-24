import React, { useState } from 'react';
import { View } from 'react-native';
import { Plus } from '@shared/icons';
import { colors, space, themed } from '@shared/theme';
import {
  BottomBar,
  Button,
  CheckRow,
  Divider,
  Field,
  IconButton,
  Note,
  Row,
  Section,
  SectionTitle,
  ServiceImage,
  T,
  Tag,
} from '@shared/components/ui';
import { Bar, Choices, KV } from '@shared/components/blocks';
import { notify } from '@shared/components/Toast';
import { useTx } from '@shared/i18n';
import { Screen } from '../components/Screen';
import { allDoses, chart, doseKey, dueOn, nextVisit } from '../data/vaccines';
import { useNav } from '../navigation/routes';
import { nick, useDemo } from '../store/demo';
import { isoDay, longDate } from '../utils/format';
import { isName, maskDate, parseBirthDate } from '../utils/validate';

// ---------------------------------------------------------------- child vaccination

export function VaccinationScreen() {
  const nav = useNav();
  const tx = useTx();
  const { demo, set } = useDemo();
  const [childId, setChildId] = useState(demo.children[0]?.id ?? '');
  const [adding, setAdding] = useState(!demo.children.length);
  const [name, setName] = useState('');
  const [dob, setDob] = useState('');
  const [tried, setTried] = useState(false);
  const child = demo.children.find(c => c.id === childId) ?? demo.children[0];
  const birth = parseBirthDate(dob);
  const today = isoDay();

  const add = () => {
    setTried(true);
    if (!isName(name) || !birth) {
      return;
    }
    const id = `c${demo.seq}`;
    set(d => ({ ...d, seq: d.seq + 1, children: [...d.children, { id, name: name.trim(), dob: birth, done: [] }] }));
    setChildId(id);
    setAdding(false);
    setName('');
    setDob('');
    setTried(false);
  };
  const mark = (key: string, on: boolean) =>
    set(d => ({
      ...d,
      children: d.children.map(c => (c.id === child?.id ? { ...c, done: on ? [...c.done, key] : c.done.filter(x => x !== key) } : c)),
    }));
  const next = child ? nextVisit(child) : undefined;

  return (
    <Screen title={tx('Child vaccination')} right={<IconButton icon={Plus} label={tx('Add child')} onPress={() => setAdding(true)} />}>
      {adding ? (
        <Section style={styles.form}>
          <SectionTitle
            title={tx('Add a child')}
            action={demo.children.length ? tx('Close') : undefined}
            onAction={() => setAdding(false)}
          />
          <Field
            required
            label={tx('Child’s name')}
            value={name}
            onChangeText={v => setName(v.toUpperCase())}
            autoCapitalize="characters"
            error={tried && !isName(name) ? tx('Enter the name') : undefined}
          />
          <Field
            required
            label={tx('Date of birth')}
            value={dob}
            onChangeText={v => setDob(maskDate(v))}
            keyboardType="number-pad"
            placeholder="DD / MM / YYYY"
            error={tried && !birth ? tx('Enter a real date, such as 14 / 08 / 2025') : undefined}
          />
          <Button title={tx('Make the schedule')} onPress={add} />
        </Section>
      ) : null}
      {demo.children.length > 1 ? (
        <Section>
          <Choices
            items={demo.children.map(c => ({ id: c.id, title: nick(c.name) }))}
            value={child ? [child.id] : []}
            onChange={setChildId}
          />
        </Section>
      ) : null}
      {child ? (
        <Section>
          <Row>
            <ServiceImage name="syringe" box={58} />
            <View style={styles.lines}>
              <T size={15} weight={800}>
                {child.name}
              </T>
              <T size={12.5} color={colors.sub}>
                {tx('Born {{date}}', { date: longDate(child.dob) })}
              </T>
              <Bar percent={(child.done.length / allDoses) * 100} color={colors.good} />
              <T size={12.5} weight={600}>
                {next
                  ? tx('Next: {{date}}, at {{age}}', { date: longDate(dueOn(child.dob, next.at)), age: tx(next.age) })
                  : tx('All doses done')}
              </T>
            </View>
          </Row>
          <Button title={tx('Book a pediatrician')} onPress={() => nav.navigate('DoctorList', { speciality: 'child' })} />
        </Section>
      ) : null}
      {child
        ? chart.map(v => {
            const due = dueOn(child.dob, v.at);
            const done = v.doses.filter(d => child.done.includes(doseKey(v.age, d))).length;
            const state = done === v.doses.length ? 'Done' : due < today ? 'Overdue' : v === next ? 'Next' : 'Later';
            return (
              <Section key={v.age}>
                <Row>
                  <View style={styles.fill}>
                    <T size={13.5} weight={700}>
                      {tx(v.age)}
                    </T>
                    <T size={12} color={colors.sub}>
                      {longDate(due)}
                    </T>
                  </View>
                  <Tag
                    tone={state === 'Done' ? 'ok' : state === 'Overdue' ? 'bad' : state === 'Next' ? 'warn' : 'plain'}
                    text={tx(state)}
                  />
                </Row>
                <Divider />
                <View>
                  {v.doses.map(d => {
                    const key = doseKey(v.age, d);
                    return <CheckRow key={key} title={tx(d)} checked={child.done.includes(key)} onChange={on => mark(key, on)} />;
                  })}
                </View>
              </Section>
            );
          })
        : null}
      <Note
        tone="warn"
        style={styles.note}
        text={tx(
          'Sample schedule based on IAP and national ages. A doctor must check it before real use. Reminders come with the live app.',
        )}
      />
    </Screen>
  );
}

// ---------------------------------------------------------------- ABHA

const group = (digits: string) =>
  [digits.slice(0, 2), digits.slice(2, 6), digits.slice(6, 10), digits.slice(10, 14)].filter(Boolean).join('-');

export function AbhaScreen() {
  const tx = useTx();
  const { demo, set } = useDemo();
  const [digits, setDigits] = useState('');
  const [agree, setAgree] = useState(false);
  const [tried, setTried] = useState(false);
  const ok = digits.length === 14;
  const save = () => {
    setTried(true);
    if (ok && agree) {
      set(d => ({ ...d, abha: digits }));
      notify(tx('Saved on this phone. Not checked with ABDM yet'));
    }
  };
  if (demo.abha) {
    return (
      <Screen title={tx('ABHA health ID')}>
        <Section>
          <Row>
            <ServiceImage name="shield" box={58} />
            <View style={styles.lines}>
              <T size={16} weight={800}>
                {group(demo.abha)}
              </T>
              <View style={styles.start}>
                <Tag tone="warn" text={tx('Not verified yet')} />
              </View>
            </View>
          </Row>
          <KV k={tx('Hospital records')} v={tx('Start after ABDM approval')} />
          <Button kind="softDanger" title={tx('Remove this ID')} onPress={() => set(d => ({ ...d, abha: null }))} />
        </Section>
      </Screen>
    );
  }
  return (
    <Screen
      title={tx('ABHA health ID')}
      footer={
        <BottomBar>
          <Button style={styles.fill} title={tx('Link my ABHA')} onPress={save} />
        </BottomBar>
      }>
      <Section style={styles.form}>
        <T color={colors.sub}>
          {tx(
            'ABHA is your 14-digit Ayushman Bharat health number. Link it to bring hospital reports and prescriptions into your Health Locker.',
          )}
        </T>
        <Field
          required
          label={tx('ABHA number')}
          value={group(digits)}
          onChangeText={v => setDigits(v.replace(/\D/g, '').slice(0, 14))}
          keyboardType="number-pad"
          placeholder="00-0000-0000-0000"
          error={tried && !ok ? tx('Enter all 14 digits') : undefined}
        />
        <CheckRow required title={tx('I agree to bring my ABDM records into my Health Locker')} checked={agree} onChange={setAgree} />
        {tried && !agree ? (
          <T size={12} color={colors.bad}>
            {tx('Tick this to continue')}
          </T>
        ) : null}
        <Button kind="outline" title={tx('Create a new ABHA')} onPress={() => notify(tx('Creating an ABHA starts after ABDM approval'))} />
      </Section>
      <Note
        tone="warn"
        style={styles.note}
        text={tx('Demo build: nothing is sent to ABDM. OTP checks start after the National Health Authority approves the app.')}
      />
    </Screen>
  );
}

const styles = themed(() => ({
  fill: { flex: 1, minWidth: 0 },
  lines: { flex: 1, minWidth: 0, gap: 4 },
  start: { alignSelf: 'flex-start' },
  form: { gap: 13 },
  note: { marginHorizontal: space.gutter, marginBottom: 12 },
}));
