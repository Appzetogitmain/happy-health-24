import React, { useState } from 'react';
import { useTx } from '@shared/i18n';
import { Button, Field, Section } from '@shared/components/ui';
import { Item, LinkText } from '@shared/components/blocks';
import { Screen } from '@core/kit';
import { categories } from '../../categories/registry';
import { useStore } from '../../lib/store';

export function Staff() {
  const { state, set } = useStore();
  const tx = useTx();
  const [name, setName] = useState('');
  return (
    <Screen title={tx(categories[state.category!].staffTitle)}>
      <Section>
        {state.staff.map((p, i) => (
          <Item key={p.id} first={i === 0} title={p.name} right={<LinkText title={tx('Remove')} onPress={() => set(s => ({ staff: s.staff.filter(x => x.id !== p.id) }))} />} />
        ))}
      </Section>
      <Section>
        <Field label={tx('Full name')} autoCapitalize="characters" value={name} onChangeText={v => setName(v.toUpperCase())} />
        <Button
          title={tx('Add')}
          disabled={name.trim().length < 3}
          onPress={() => {
            set(s => ({ staff: [...s.staff, { id: String(Date.now()), name: name.trim() }] }));
            setName('');
          }}
        />
      </Section>
    </Screen>
  );
}
