import React, { useState } from 'react';
import { router } from 'expo-router';
import { useTx } from '@shared/i18n';
import { colors, themed } from '@shared/theme';
import { Button, Field, Note, Row, Section, T } from '@shared/components/ui';
import { Radio, Steps } from '@shared/components/blocks';
import { Documents, PhotoInput, Screen } from '@core/kit';
import { cleanPhone, docState, isPhone } from '@core/rules';
import { roles } from '../../job-types/registry';
import type { RiderRole } from '../../job-types/types';
import { chooseRole, useStore } from '../../lib/store';

const next = () => router.replace('/');

export function LinkPartner() {
  const { set } = useStore();
  const tx = useTx();
  const [code, setCode] = useState('');
  const [role, setRole] = useState<RiderRole>();
  return (
    <Screen
      title={tx('Join your employer')}
      root
      footer={
        <Button
          title={tx('Continue')}
          disabled={code.length < 6 || !role}
          style={styles.fill}
          onPress={() => {
            set(() => ({ ...chooseRole(role!), partnerCode: code }));
            next();
          }}
        />
      }>
      <Section>
        <Field label={tx('Partner code')} required autoCapitalize="characters" maxLength={8} value={code} onChangeText={v => setCode(v.toUpperCase())} note={tx('Your pharmacy, laboratory or fleet owner gives you this.')} />
        <T weight={700}>{tx('Your work')}</T>
        {(Object.keys(roles) as RiderRole[]).map(id => (
          <Radio key={id} title={tx(roles[id].title)} on={role === id} onPress={() => setRole(id)} />
        ))}
      </Section>
    </Screen>
  );
}

export function Personal() {
  const { set } = useStore();
  const tx = useTx();
  const [form, setForm] = useState({ name: '', emergency: '', address: '', selfie: '' });
  const ok = form.name.trim().length >= 3 && isPhone(form.emergency) && form.address.trim() && form.selfie;
  return (
    <Screen
      title={tx('About you')}
      footer={
        <Button
          title={tx('Continue')}
          disabled={!ok}
          style={styles.fill}
          onPress={() => {
            set(() => ({ profile: form }));
            next();
          }}
        />
      }>
      <Section>
        <Field label={tx('Full name')} required autoCapitalize="characters" value={form.name} onChangeText={v => setForm(f => ({ ...f, name: v.toUpperCase() }))} />
        <Field label={tx('Emergency contact number')} required keyboardType="phone-pad" value={form.emergency} onChangeText={v => setForm(f => ({ ...f, emergency: cleanPhone(v) }))} />
        <Field label={tx('Home address')} required multiline autoCapitalize="characters" value={form.address} onChangeText={v => setForm(f => ({ ...f, address: v.toUpperCase() }))} />
        <PhotoInput label={tx('Your selfie')} uri={form.selfie || undefined} onChange={selfie => setForm(f => ({ ...f, selfie }))} />
      </Section>
    </Screen>
  );
}

export function Docs() {
  const { state, set } = useStore();
  const tx = useTx();
  const specs = roles[state.role!].docs;
  const complete = specs.every(s => ['ok', 'soon'].includes(docState(s, state.docs[s.id])));
  return (
    <Screen
      title={tx('Documents')}
      footer={
        state.approved ? undefined : (
          <Row gap={10} style={styles.fill}>
            <Button
              kind="outline"
              title={tx('Skip for now')}
              style={styles.fill}
              onPress={() => {
                set(() => ({ submitted: true, approved: true }));
                router.replace('/home');
              }}
            />
            <Button
              title={tx('Send for verification')}
              disabled={!complete}
              style={styles.fill}
              onPress={() => {
                set(() => ({ submitted: true }));
                next();
              }}
            />
          </Row>
        )
      }>
      <Note text={tx('An expired document stops new jobs until the renewed one is added.')} />
      <Documents specs={specs} docs={state.docs} onChange={(id, doc) => set(s => ({ docs: { ...s.docs, [id]: doc } }))} />
    </Screen>
  );
}

export function Status() {
  const { set } = useStore();
  const tx = useTx();
  return (
    <Screen title={tx('Verification')} root>
      <Section>
        <T size={18} weight={800}>
          {tx('Your documents are being checked')}
        </T>
        <T color={colors.sub}>{tx('We will tell you when you can go online.')}</T>
        <Steps items={[[tx('Submitted'), ''], [tx('Under review'), ''], [tx('Ready to work'), '']]} done={1} />
        <Button
          kind="outline"
          title={tx('Demo: approve now')}
          onPress={() => {
            set(() => ({ approved: true }));
            next();
          }}
        />
      </Section>
    </Screen>
  );
}

const styles = themed(() => ({ fill: { flex: 1 } }));
