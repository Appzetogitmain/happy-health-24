import React from 'react';
import { useTx } from '@shared/i18n';
import { Note } from '@shared/components/ui';
import { Documents, Screen } from '@core/kit';
import { categories } from '../../categories/registry';
import { useStore } from '../../lib/store';

export function Compliance() {
  const { state, set } = useStore();
  const tx = useTx();
  return (
    <Screen title={tx('Licences and documents')}>
      <Note text={tx('We remind you 30, 15 and 7 days before a licence ends.')} />
      <Documents specs={categories[state.category!].docs} docs={state.docs} onChange={(id, doc) => set(s => ({ docs: { ...s.docs, [id]: doc } }))} />
    </Screen>
  );
}
