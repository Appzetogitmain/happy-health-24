import React from 'react';
import { router } from 'expo-router';
import { useTx } from '@shared/i18n';
import { Chip, Note, Row, Section, ServiceImage, T, Toggle } from '@shared/components/ui';
import { Empty, Item } from '@shared/components/blocks';
import { notify } from '@shared/components/Toast';
import { Screen } from '@core/kit';
import { inr } from '@core/rules';
import { jobTypes, roles } from '../../job-types/registry';
import type { Job } from '../../job-types/types';
import { useStore } from '../../lib/store';
import { isBlocked } from '../jobs/rules';

export function JobRows({ jobs, to }: { jobs: Job[]; to: '/jobs/[id]' | '/incoming/[id]' }) {
  const tx = useTx();
  return (
    <Section>
      {jobs.map((j, i) => (
        <Item
          key={j.id}
          first={i === 0}
          left={<ServiceImage name={jobTypes[j.type].image} box={42} />}
          title={`${tx(jobTypes[j.type].title)} · ${inr(j.fee)}`}
          text={`${j.person} · ${j.note}`}
          onPress={() => router.push({ pathname: to, params: { id: j.id } })}
        />
      ))}
    </Section>
  );
}

export function Home() {
  const { state, set } = useStore();
  const tx = useTx();
  const { vehicles } = roles[state.role!];
  const stopped = isBlocked(state);
  const online = state.online && !stopped;
  const active = state.jobs.filter(j => j.status === 'active');
  const offers = state.jobs.filter(j => j.status === 'offered');
  return (
    <Screen title={state.profile?.name ?? ''} subtitle={tx(roles[state.role!].title)} root>
      {stopped ? (
        <Note tone="bad" text={tx('You cannot take jobs: a document is missing or expired.')} action={tx('Fix')} onAction={() => router.push('/documents')} />
      ) : null}
      {vehicles.length ? (
        <Section>
          <T weight={700}>{tx('Vehicle for this shift')}</T>
          <Row gap={8}>
            {vehicles.map(v => (
              <Chip key={v} title={v} selected={state.vehicle === v} onPress={() => set(() => ({ vehicle: v }))} />
            ))}
          </Row>
        </Section>
      ) : null}
      <Section>
        <Row>
          <T size={17} weight={800} style={{ flex: 1 }}>
            {online ? tx('You are online') : tx('You are offline')}
          </T>
          <Toggle
            label={tx('Online')}
            on={online}
            onChange={on => {
              if (on && stopped) return notify(tx('Renew your documents first'));
              if (on && vehicles.length && !state.vehicle) return notify(tx('Choose your vehicle first'));
              set(() => ({ online: on }));
            }}
          />
        </Row>
      </Section>
      {active.length ? <JobRows jobs={active} to="/jobs/[id]" /> : null}
      {online && offers.length ? (
        <>
          <Note tone="warn" text={tx('New requests')} />
          <JobRows jobs={offers} to="/incoming/[id]" />
        </>
      ) : null}
      {!active.length && !(online && offers.length) ? (
        <Empty image="helpdesk" title={online ? tx('Waiting for requests') : tx('Go online to get requests')} />
      ) : null}
    </Screen>
  );
}
