import React, { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { useTx } from '@shared/i18n';
import { colors, themed } from '@shared/theme';
import { Button, Note, Row, Section, T } from '@shared/components/ui';
import { Empty, KV, Segments, Steps } from '@shared/components/blocks';
import { Screen } from '@core/kit';
import { inr } from '@core/rules';
import { jobTypes } from '../../job-types/registry';
import type { Job } from '../../job-types/types';
import { useStore } from '../../lib/store';
import { StepPanel } from '../../steps';
import { JobRows } from '../duty/screens';
import { advance, refusal, stepOf } from './rules';

const tabs: Job['status'][] = ['active', 'done', 'rejected'];

export function Jobs() {
  const { state } = useStore();
  const tx = useTx();
  const [tab, setTab] = useState(0);
  const list = state.jobs.filter(j => j.status === tabs[tab]);
  return (
    <Screen title={tx('My jobs')} root top={<Segments items={[tx('Current'), tx('Completed'), tx('Rejected')]} value={tab} onChange={setTab} />}>
      {list.length ? <JobRows jobs={list} to="/jobs/[id]" /> : <Empty image="clipboard" title={tx('No jobs here')} />}
    </Screen>
  );
}

function useJob() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const store = useStore();
  return { ...store, job: store.state.jobs.find(j => j.id === id) };
}

function Missing() {
  const tx = useTx();
  return (
    <Screen title={tx('Not found')}>
      <Note text={tx('This job is no longer here.')} />
    </Screen>
  );
}

/** The full-screen request. */
export function Incoming() {
  const { state, set, job } = useJob();
  const tx = useTx();
  if (!job || job.status !== 'offered') return <Missing />;
  const why = refusal(state, job);
  const change = (status: Job['status']) => set(s => ({ jobs: s.jobs.map(j => (j.id === job.id ? { ...j, status } : j)) }));
  return (
    <Screen
      title={tx('New request')}
      footer={
        <Row gap={12} style={styles.fill}>
          <Button
            kind="softDanger"
            title={tx('Reject')}
            style={styles.fill}
            onPress={() => {
              change('rejected');
              router.back();
            }}
          />
          <Button
            kind="ok"
            title={tx('Accept')}
            disabled={!!why}
            style={styles.fill}
            onPress={() => {
              change('active');
              router.replace({ pathname: '/jobs/[id]', params: { id: job.id } });
            }}
          />
        </Row>
      }>
      {why ? <Note tone="bad" text={tx(why)} /> : null}
      <Section>
        <T size={22} weight={800}>
          {tx(jobTypes[job.type].title)}
        </T>
        <T size={16} weight={700}>
          {job.person}
        </T>
        <T color={colors.sub}>{job.note}</T>
        {job.from ? <KV k={tx('From')} v={job.from} /> : null}
        <KV k={tx('To')} v={job.to} />
        {job.cod ? <KV k={tx('Cash to collect')} v={inr(job.cod)} /> : null}
        <KV k={tx('You earn')} v={inr(job.fee)} strong />
      </Section>
    </Screen>
  );
}

export function JobDetail() {
  const { set, job } = useJob();
  const tx = useTx();
  if (!job) return <Missing />;
  const steps = jobTypes[job.type].steps(job);
  const step = stepOf(job);
  return (
    <Screen title={tx(jobTypes[job.type].title)} subtitle={`${job.id} · ${job.person}`}>
      {/* The key clears what was typed when the step changes. */}
      {step ? <StepPanel key={job.step} step={step} onDone={proof => set(s => advance(s, job.id, proof))} /> : null}
      {job.status === 'done' ? <Note tone="ok" text={tx('Job completed. You earned {{fee}}.', { fee: inr(job.fee) })} /> : null}
      <Section>
        <Steps items={steps.map(s => [tx(s.title), ''] as const)} done={job.step} />
        <T color={colors.sub}>{job.note}</T>
      </Section>
    </Screen>
  );
}

const styles = themed(() => ({ fill: { flex: 1, minWidth: 0 } }));
