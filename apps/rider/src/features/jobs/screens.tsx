import React, { useState } from 'react';
import { Linking, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Copy, MapPin, MessageSquare, Navigation, Phone } from '@shared/icons';
import { useTx } from '@shared/i18n';
import { colors, radius, themed } from '@shared/theme';
import { Button, IconButton, Note, Row, Section, SectionTitle, ServiceImage, T, Tag } from '@shared/components/ui';
import { Empty, Face, KV, Segments, Steps } from '@shared/components/blocks';
import { notify } from '@shared/components/Toast';
import { Screen } from '@core/kit';
import { inr } from '@core/rules';
import { jobTypes } from '../../job-types/registry';
import type { Job } from '../../job-types/types';
import { isMobileApiConfigured } from '@core/api';
import { LiveRiderJobDetail, LiveRiderJobs, LiveRiderRequests } from './LiveRiderJobs';
import { useStore } from '../../lib/store';
import { StepPanel } from '../../steps';
import { BookingCard } from '../../components/rider/BookingCard';
import { TabBottomSpacer } from '../../components/rider/TabBottomSpacer';
import { advance, refusal, stepOf } from './rules';

const bookingTabs: Job['status'][] = ['active', 'done', 'rejected'];

export function Requests() {
  const { state } = useStore();
  return isMobileApiConfigured() && state.session?.token ? <LiveRiderRequests /> : <DemoRequests />;
}

function DemoRequests() {
  const { state, set } = useStore();
  const tx = useTx();
  const [filter, setFilter] = useState(0);
  const filters = [tx('All ({{n}})', { n: state.jobs.length }), tx('Pending'), tx('Active')];

  const list = state.jobs.filter(j => {
    if (filter === 1) return j.status === 'offered';
    if (filter === 2) return j.status === 'active';
    return true;
  });

  const accept = (job: Job) => {
    const why = refusal(state, job);
    if (why) return notify(tx(why));
    set(s => ({ jobs: s.jobs.map(j => (j.id === job.id ? { ...j, status: 'active' } : j)) }));
    router.push({ pathname: '/jobs/[id]', params: { id: job.id } });
  };

  const reject = (job: Job) => {
    set(s => ({ jobs: s.jobs.map(j => (j.id === job.id ? { ...j, status: 'rejected' } : j)) }));
    notify(tx('Request declined'));
  };

  return (
    <Screen title={tx('New Requests')} root top={<Segments items={filters} value={filter} onChange={setFilter} />}>
      {!state.online ? <Note tone="warn" text={tx('You are offline. Go online from Home to receive live dispatches.')} action={tx('Home')} onAction={() => router.push('/home')} /> : null}
      {list.length ? (
        <View style={styles.list}>
          {list.map(job => (
            <BookingCard
              key={job.id}
              job={job}
              onPress={() => router.push({ pathname: job.status === 'offered' ? '/incoming/[id]' : '/jobs/[id]', params: { id: job.id } })}
              onAccept={job.status === 'offered' ? () => accept(job) : undefined}
              onReject={job.status === 'offered' ? () => reject(job) : undefined}
              onNavigate={job.status === 'active' ? () => router.push({ pathname: '/navigation/[id]', params: { id: job.id } }) : undefined}
            />
          ))}
        </View>
      ) : (
        <Empty image="clipboard" title={tx('No requests right now')} text={tx('Incoming service requests will appear here.')} />
      )}
      <TabBottomSpacer />
    </Screen>
  );
}

export function Jobs() {
  const { state } = useStore();
  return isMobileApiConfigured() && state.session?.token ? <LiveRiderJobs /> : <DemoJobs />;
}

function DemoJobs() {
  const { state } = useStore();
  const tx = useTx();
  const [tab, setTab] = useState(0);
  const list = state.jobs.filter(j => j.status === bookingTabs[tab]);
  return (
    <Screen title={tx('My Bookings')} root top={<Segments items={[tx('Ongoing'), tx('Completed'), tx('Cancelled')]} value={tab} onChange={setTab} />}>
      {list.length ? (
        <View style={styles.list}>
          {list.map(job => (
            <BookingCard
              key={job.id}
              job={job}
              onPress={() => router.push({ pathname: '/jobs/[id]', params: { id: job.id } })}
              onNavigate={job.status === 'active' ? () => router.push({ pathname: '/navigation/[id]', params: { id: job.id } }) : undefined}
            />
          ))}
        </View>
      ) : (
        <Empty image="clipboard" title={tx('No bookings here')} />
      )}
      <TabBottomSpacer />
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
  const meta = jobTypes[job.type];
  const change = (status: Job['status']) => set(s => ({ jobs: s.jobs.map(j => (j.id === job.id ? { ...j, status } : j)) }));

  return (
    <Screen
      title={tx('New request')}
      subtitle={`#${job.id}`}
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
        <Row gap={12}>
          <ServiceImage name={meta.image} box={56} />
          <View style={styles.fill}>
            <T size={19} weight={800}>
              {tx(meta.title)}
            </T>
            <T size={13} color={colors.sub}>
              {job.person}
            </T>
          </View>
          <Tag text={tx(meta.badge)} tone="info" />
        </Row>
        <T color={colors.sub}>{job.note}</T>
      </Section>

      <Section>
        <SectionTitle title={tx('Trip & Payout')} />
        {job.from ? <KV k={tx('From')} v={job.from} /> : null}
        <KV k={tx('To')} v={job.to} />
        <KV k={tx('Distance')} v={`${job.distanceKm ?? 2.4} km`} />
        <KV k={tx('Estimated time')} v={`${job.etaMins ?? 10} mins`} />
        {job.cod ? <KV k={tx('Cash to collect')} v={inr(job.cod)} /> : null}
        <KV k={tx('You earn')} v={inr(job.fee)} strong color={colors.good} />
      </Section>
    </Screen>
  );
}

export function JobDetail() {
  const { state } = useStore();
  return isMobileApiConfigured() && state.session?.token ? <LiveRiderJobDetail /> : <DemoJobDetail />;
}

function DemoJobDetail() {
  const { set, job } = useJob();
  const tx = useTx();
  if (!job) return <Missing />;
  const meta = jobTypes[job.type];
  const steps = meta.steps(job);
  const step = stepOf(job);

  return (
    <Screen
      title={tx(meta.title)}
      subtitle={`#${job.id} · ${job.person}`}
      footer={
        job.status === 'active' ? (
          <Button
            kind="outline"
            icon={Navigation}
            title={tx('Live Navigation')}
            style={styles.fill}
            onPress={() => router.push({ pathname: '/navigation/[id]', params: { id: job.id } })}
          />
        ) : undefined
      }>
      {job.status === 'done' ? <Note tone="ok" text={tx('Job completed. You earned {{fee}}.', { fee: inr(job.fee) })} /> : null}
      {job.status === 'rejected' ? <Note tone="bad" text={tx('This booking was cancelled.')} /> : null}

      {/* Active Workflow Step Panel (OTP, Checklist, Barcode, Photo, Vitals, Cash, Go) */}
      {step ? <StepPanel key={job.step} step={step} onDone={proof => set(s => advance(s, job.id, proof))} /> : null}

      {/* Customer / Patient Details */}
      <Section>
        <Row gap={12}>
          <Face name={job.person} box={44} round />
          <View style={styles.fill}>
            <T size={15} weight={700}>
              {job.person}
            </T>
            <T size={12.5} color={colors.sub}>
              {job.phone ?? '+91 98250 11223'}
            </T>
          </View>
          <IconButton
            icon={Phone}
            label={tx('Call customer')}
            color={colors.good}
            background={colors.greenTint}
            round
            onPress={() => Linking.openURL(`tel:${(job.phone ?? '9825011223').replace(/\s+/g, '')}`).catch(() => notify(tx('Dialer unavailable')))}
          />
          <IconButton
            icon={MessageSquare}
            label={tx('Message customer')}
            color={colors.link}
            background={colors.tint}
            round
            onPress={() => notify(tx('In-app chat opens when connected to server'))}
          />
        </Row>

        <View style={styles.addrBox}>
          {job.from ? (
            <Row gap={8}>
              <View style={[styles.dot, { backgroundColor: colors.good }]} />
              <View style={styles.fill}>
                <T size={11} color={colors.sub}>
                  {tx('Pickup Address')}
                </T>
                <T size={13} weight={600}>
                  {job.from}
                </T>
              </View>
              <IconButton icon={Copy} label={tx('Copy pickup')} box={32} onPress={() => notify(tx('Pickup address copied'))} />
            </Row>
          ) : null}
          <Row gap={8}>
            <MapPin size={15} color={colors.bad} />
            <View style={styles.fill}>
              <T size={11} color={colors.sub}>
                {tx('Drop / Service Address')}
              </T>
              <T size={13} weight={600}>
                {job.to}
              </T>
            </View>
            <IconButton icon={Copy} label={tx('Copy address')} box={32} onPress={() => notify(tx('Address copied'))} />
          </Row>
        </View>

        <Row gap={10}>
          <View style={styles.statPill}>
            <T size={11} color={colors.sub}>
              {tx('Distance')}
            </T>
            <T size={14} weight={700}>
              {job.distanceKm ?? 2.4} km
            </T>
          </View>
          <View style={styles.statPill}>
            <T size={11} color={colors.sub}>
              {tx('ETA')}
            </T>
            <T size={14} weight={700}>
              {job.etaMins ?? 10} mins
            </T>
          </View>
          <View style={styles.statPill}>
            <T size={11} color={colors.sub}>
              {tx('Earnings')}
            </T>
            <T size={14} weight={800} color={colors.good}>
              {inr(job.fee)}
            </T>
          </View>
        </Row>
      </Section>

      {/* Service Progress Timeline */}
      <Section>
        <SectionTitle title={tx('Service Progress')} />
        <Steps items={steps.map(s => [tx(s.title), job.proofs[s.title] ? tx('Done') : ''] as const)} done={job.step} />
        <T size={12.5} color={colors.sub}>
          {job.note}
        </T>
      </Section>
    </Screen>
  );
}

const styles = themed(() => ({
  fill: { flex: 1, minWidth: 0 },
  list: { padding: 14, gap: 12 },
  addrBox: {
    backgroundColor: colors.bg,
    borderRadius: radius.md,
    padding: 12,
    gap: 10,
  },
  dot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    marginHorizontal: 3,
  },
  statPill: {
    flex: 1,
    backgroundColor: colors.bg,
    borderRadius: radius.md,
    padding: 10,
    alignItems: 'center',
  },
}));
