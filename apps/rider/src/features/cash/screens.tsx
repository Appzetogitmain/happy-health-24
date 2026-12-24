import React from 'react';
import { useTx } from '@shared/i18n';
import { Button, Note, Section, T } from '@shared/components/ui';
import { Item, KV } from '@shared/components/blocks';
import { Screen } from '@core/kit';
import { inr } from '@core/rules';
import { jobTypes } from '../../job-types/registry';
import { useStore } from '../../lib/store';
import { CASH_LIMIT } from '../jobs/rules';

export function Earnings() {
  const { state, set } = useStore();
  const tx = useTx();
  const done = state.jobs.filter(j => j.status === 'done');
  return (
    <Screen title={tx('Earnings')} root>
      <Section>
        <KV k={tx('Earned')} v={inr(done.reduce((t, j) => t + j.fee, 0))} strong />
        <KV k={tx('Jobs completed')} v={String(done.length)} />
      </Section>
      <Section>
        <KV k={tx('Cash you are holding')} v={inr(state.cash)} strong />
        <KV k={tx('Cash limit')} v={inr(CASH_LIMIT)} />
        <Button kind="outline" title={tx('Demo: hand over the cash')} disabled={!state.cash} onPress={() => set(() => ({ cash: 0 }))} />
        <Note text={tx('Above the limit, new cash jobs are blocked until you hand the money over.')} />
      </Section>
      {done.length ? (
        <Section>
          {done.map((j, i) => (
            <Item key={j.id} first={i === 0} title={`${tx(jobTypes[j.type].title)} · ${j.id}`} text={j.person} right={<T weight={700}>{inr(j.fee)}</T>} />
          ))}
        </Section>
      ) : null}
    </Screen>
  );
}
