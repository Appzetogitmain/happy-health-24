import React, { useState } from 'react';
import { router } from 'expo-router';
import { useTx } from '@shared/i18n';
import { colors, themed } from '@shared/theme';
import { Button, Field, Note, Section, ServiceImage, T } from '@shared/components/ui';
import { Item, Steps } from '@shared/components/blocks';
import { Documents, PhotoInput, Screen } from '@core/kit';
import { docState } from '@core/rules';
import { categories, type CategoryId } from '../../categories/registry';
import { chooseCategory, useStore } from '../../lib/store';

const next = () => router.replace('/');

export function Category() {
  const { set } = useStore();
  const tx = useTx();
  return (
    <Screen title={tx('What do you offer?')} root>
      <Section>
        {(Object.keys(categories) as CategoryId[]).map((id, i) => (
          <Item
            key={id}
            first={i === 0}
            left={<ServiceImage name={categories[id].image} />}
            title={tx(categories[id].title)}
            onPress={() => {
              set(() => chooseCategory(id));
              next();
            }}
          />
        ))}
        <Note text={tx('Other categories open in later releases.')} />
      </Section>
    </Screen>
  );
}

export function Business() {
  const { state, set } = useStore();
  const tx = useTx();
  const [form, setForm] = useState(state.business ?? { name: '', owner: '', address: '', pincode: '', photo: '' });
  const field = (key: 'name' | 'owner' | 'address') => (v: string) => setForm(f => ({ ...f, [key]: v.toUpperCase() }));
  const ok = form.name.trim() && form.owner.trim() && form.address.trim() && /^\d{6}$/.test(form.pincode) && form.photo;
  return (
    <Screen
      title={tx('Business details')}
      footer={
        <Button
          title={tx('Continue')}
          disabled={!ok}
          style={styles.fill}
          onPress={() => {
            set(() => ({ business: form }));
            next();
          }}
        />
      }>
      <Section>
        <Field label={tx('Business or clinic name')} required value={form.name} onChangeText={field('name')} autoCapitalize="characters" />
        <Field label={tx('Owner or doctor name')} required value={form.owner} onChangeText={field('owner')} autoCapitalize="characters" />
        <Field label={tx('Full address')} required multiline value={form.address} onChangeText={field('address')} autoCapitalize="characters" />
        <Field label={tx('Pincode')} required keyboardType="number-pad" maxLength={6} value={form.pincode} onChangeText={pincode => setForm(f => ({ ...f, pincode }))} />
        <PhotoInput label={tx('Shop or nameboard photo')} uri={form.photo || undefined} onChange={photo => setForm(f => ({ ...f, photo }))} />
      </Section>
    </Screen>
  );
}

export function BankTax() {
  const { set } = useStore();
  const tx = useTx();
  const [bank, setBank] = useState({ account: '', ifsc: '', gstin: '' });
  const ok = /^\d{9,18}$/.test(bank.account) && /^[A-Z]{4}0[A-Z0-9]{6}$/.test(bank.ifsc) && (!bank.gstin || bank.gstin.length === 15);
  return (
    <Screen
      title={tx('Bank and tax')}
      footer={
        <Button
          title={tx('Continue')}
          disabled={!ok}
          style={styles.fill}
          onPress={() => {
            set(() => ({ bank }));
            next();
          }}
        />
      }>
      <Section>
        <Field label={tx('Bank account number')} required keyboardType="number-pad" value={bank.account} onChangeText={account => setBank(b => ({ ...b, account }))} />
        <Field label={tx('IFSC code')} required autoCapitalize="characters" maxLength={11} value={bank.ifsc} onChangeText={v => setBank(b => ({ ...b, ifsc: v.toUpperCase() }))} />
        <Field label={tx('GSTIN, if registered')} autoCapitalize="characters" maxLength={15} value={bank.gstin} onChangeText={v => setBank(b => ({ ...b, gstin: v.toUpperCase() }))} />
        <Note text={tx('Demo build: the account is not checked with the bank yet.')} />
      </Section>
    </Screen>
  );
}

export function Docs() {
  const { state, set } = useStore();
  const tx = useTx();
  const specs = categories[state.category!].docs;
  const complete = specs.every(s => ['ok', 'soon'].includes(docState(s, state.docs[s.id])));
  return (
    <Screen
      title={tx('Licences and documents')}
      footer={
        <Button
          title={tx('Send for verification')}
          disabled={!complete}
          style={styles.fill}
          onPress={() => {
            set(() => ({ submitted: true }));
            next();
          }}
        />
      }>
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
        <T color={colors.sub}>{tx('We will tell you when your listing goes live.')}</T>
        <Steps items={[[tx('Submitted'), ''], [tx('Under review'), ''], [tx('Listing live'), '']]} done={1} />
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
