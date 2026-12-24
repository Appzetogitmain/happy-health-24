import React from 'react';
import { router } from 'expo-router';
import { useTx } from '@shared/i18n';
import { Button, Field, Note, Section, Toggle } from '@shared/components/ui';
import { Item } from '@shared/components/blocks';
import { Screen } from '@core/kit';
import { categories } from '../../categories/registry';
import { initial, useStore } from '../../lib/store';

export function Account() {
  const { state, set } = useStore();
  const tx = useTx();
  const c = categories[state.category!];
  return (
    <Screen title={tx('Account')} root>
      <Section>
        <Item first title={state.business?.owner ?? ''} text={`+91 ${state.phone}`} />
        <Item title={tx(c.servicesTitle)} onPress={() => router.push('/services')} />
        <Item title={tx(c.staffTitle)} onPress={() => router.push('/staff')} />
        <Item title={tx('Licences and documents')} onPress={() => router.push('/compliance')} />
        <Item title={tx('Language')} onPress={() => router.push('/language')} />
      </Section>
      <Section>
        <Button
          kind="outline"
          title={tx('Demo: try another category')}
          onPress={() => {
            set(() => ({ category: undefined, business: undefined, bank: undefined, submitted: false, approved: false }));
            router.replace('/');
          }}
        />
        <Button
          kind="softDanger"
          title={tx('Log out')}
          onPress={() => {
            set(s => ({ ...initial, language: s.language }));
            router.replace('/');
          }}
        />
      </Section>
    </Screen>
  );
}

export function Services() {
  const { state, set } = useStore();
  const tx = useTx();
  const change = (id: string, more: { price?: number; on?: boolean }) =>
    set(s => ({ services: s.services.map(x => (x.id === id ? { ...x, ...more } : x)) }));
  return (
    <Screen title={tx(categories[state.category!].servicesTitle)}>
      {state.services.map(s => (
        <Section key={s.id}>
          <Item first title={tx(s.title)} right={<Toggle on={s.on} label={s.title} onChange={on => change(s.id, { on })} />} />
          <Field label={tx('{{name}}: price in ₹', { name: s.title })} keyboardType="number-pad" value={String(s.price)} onChangeText={v => change(s.id, { price: Number(v.replace(/\D/g, '')) })} />
        </Section>
      ))}
      <Note text={tx('Customers see these prices. Saved on this phone in the demo.')} />
    </Screen>
  );
}
