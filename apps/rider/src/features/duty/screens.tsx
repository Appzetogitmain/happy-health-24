import React, { useState } from 'react';
import { ScrollView, StatusBar, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { HelpCircle, Navigation, RefreshCw, Wallet } from '@shared/icons';
import { useTx } from '@shared/i18n';
import { colors, space, themed } from '@shared/theme';
import { Button, Chip, Note, Row, Section, SectionTitle, ServiceImage, T } from '@shared/components/ui';
import { Empty, Item } from '@shared/components/blocks';
import { notify } from '@shared/components/Toast';
import { inr } from '@core/rules';
import { jobTypes, roles } from '../../job-types/registry';
import type { Job } from '../../job-types/types';
import { useStore } from '../../lib/store';
import { isBlocked, refusal } from '../jobs/rules';
import { DashboardHeader } from '../../components/rider/DashboardHeader';
import { StatGrid } from '../../components/rider/StatGrid';
import { BookingCard } from '../../components/rider/BookingCard';
import { LoadingCard } from '../../components/rider/StateFeedback';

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
  const insets = useSafeAreaInsets();
  const [refreshing, setRefreshing] = useState(false);

  const role = roles[state.role!];
  const { vehicles } = role;
  const stopped = isBlocked(state);
  const online = state.online && !stopped;
  const active = state.jobs.filter(j => j.status === 'active');
  const offers = state.jobs.filter(j => j.status === 'offered');
  const done = state.jobs.filter(j => j.status === 'done');

  const todayEarnings = done.reduce((sum, j) => sum + j.fee, 0);
  const totalDistance = done.reduce((sum, j) => sum + (j.distanceKm ?? 2.4), 0) + active.reduce((sum, j) => sum + (j.distanceKm ?? 2.4), 0);
  const unreadAlerts = state.notifications.filter(n => !n.read).length;

  const acceptJob = (job: Job) => {
    const why = refusal(state, job);
    if (why) return notify(tx(why));
    set(s => ({ jobs: s.jobs.map(j => (j.id === job.id ? { ...j, status: 'active' } : j)) }));
    router.push({ pathname: '/jobs/[id]', params: { id: job.id } });
  };

  const rejectJob = (job: Job) => {
    set(s => ({ jobs: s.jobs.map(j => (j.id === job.id ? { ...j, status: 'rejected' } : j)) }));
    notify(tx('Request declined'));
  };

  return (
    <View style={styles.page}>
      <StatusBar barStyle="light-content" />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 12) + 88, gap: space.section }}>
        <DashboardHeader
          name={state.profile?.name ?? ''}
          roleTitle={role.title}
          selfie={state.profile?.selfie}
          unreadCount={unreadAlerts}
          online={online}
          vehicle={state.vehicle}
          hasVehicles={vehicles.length > 0}
          onToggleOnline={on => {
            if (on && stopped) return notify(tx('Renew your documents first'));
            if (on && vehicles.length && !state.vehicle) return notify(tx('Choose your vehicle first'));
            set(() => ({ online: on }));
          }}
          onPressNotifications={() => router.push('/notifications')}
          onPressVehicle={() => router.push('/vehicle')}
          onPressProfile={() => router.push('/profile')}
        />

        {stopped ? (
          <View style={styles.padX}>
            <Note tone="bad" text={tx('You cannot take jobs: a document is missing or expired.')} action={tx('Fix')} onAction={() => router.push('/documents')} />
          </View>
        ) : null}

        {vehicles.length > 0 ? (
          <Section>
            <SectionTitle title={tx('Shift Vehicle')} action={tx('Details')} onAction={() => router.push('/vehicle')} />
            <Row gap={8} style={styles.wrap}>
              {vehicles.map(v => (
                <Chip key={v} title={v} selected={state.vehicle === v} onPress={() => set(() => ({ vehicle: v }))} />
              ))}
            </Row>
          </Section>
        ) : null}

        <StatGrid
          earnings={inr(todayEarnings)}
          completed={done.length}
          pending={offers.length}
          distanceKm={`${totalDistance.toFixed(1)} km`}
          onPressEarnings={() => router.push('/earnings')}
          onPressCompleted={() => router.push('/jobs')}
          onPressPending={() => router.push('/requests')}
        />

        {refreshing ? (
          <View style={styles.padX}>
            <LoadingCard label={tx('Checking for nearby requests...')} />
          </View>
        ) : null}

        {active.length > 0 ? (
          <Section>
            <SectionTitle title={tx('Active Booking')} />
            {active.map(job => (
              <BookingCard
                key={job.id}
                job={job}
                onPress={() => router.push({ pathname: '/jobs/[id]', params: { id: job.id } })}
                onNavigate={() => router.push({ pathname: '/navigation/[id]', params: { id: job.id } })}
              />
            ))}
          </Section>
        ) : null}

        <Section>
          <SectionTitle
            title={tx('Available Requests')}
            action={tx('View all')}
            onAction={() => router.push('/requests')}
          />
          {online && offers.length > 0 ? (
            offers.map(job => (
              <BookingCard
                key={job.id}
                job={job}
                onPress={() => router.push({ pathname: '/incoming/[id]', params: { id: job.id } })}
                onAccept={() => acceptJob(job)}
                onReject={() => rejectJob(job)}
              />
            ))
          ) : (
            <Empty
              image="helpdesk"
              title={online ? tx('Waiting for requests') : tx('Go online to get requests')}
              text={online ? tx('New healthcare dispatches in your zone will appear here.') : tx('Switch Online above to start receiving bookings.')}
            />
          )}
        </Section>

        <Section>
          <SectionTitle title={tx('Quick Actions')} />
          <Row gap={8} style={styles.wrap}>
            <Button kind="soft" small icon={Wallet} title={tx('Wallet ({{cash}})', { cash: inr(state.cash) })} onPress={() => router.push('/wallet')} />
            <Button kind="soft" small icon={HelpCircle} title={tx('Help & Support')} onPress={() => router.push('/support')} />
            <Button
              kind="outline"
              small
              icon={RefreshCw}
              title={tx('Refresh')}
              onPress={() => {
                setRefreshing(true);
                setTimeout(() => setRefreshing(false), 600);
              }}
            />
          </Row>
        </Section>

        <Section>
          <SectionTitle title={tx('Recent Activity')} action={tx('Bookings')} onAction={() => router.push('/jobs')} />
          {done.length > 0 ? (
            done.map((j, i) => (
              <Item
                key={j.id}
                first={i === 0}
                left={<ServiceImage name={jobTypes[j.type].image} box={40} />}
                title={`${tx(jobTypes[j.type].title)} · #${j.id}`}
                text={`${j.person} · ${j.distanceKm ?? 2.4} km`}
                right={
                  <T weight={800} color={colors.good}>
                    +{inr(j.fee)}
                  </T>
                }
                onPress={() => router.push({ pathname: '/jobs/[id]', params: { id: j.id } })}
              />
            ))
          ) : (
            <Row gap={10}>
              <Navigation size={16} color={colors.sub} />
              <T size={12.5} color={colors.sub} style={styles.fill}>
                {tx('Completed deliveries and visits today will show up here.')}
              </T>
            </Row>
          )}
        </Section>
      </ScrollView>
    </View>
  );
}

const styles = themed(() => ({
  fill: { flex: 1, minWidth: 0 },
  page: { flex: 1, backgroundColor: colors.bg },
  padX: { paddingHorizontal: space.gutter },
  wrap: { flexWrap: 'wrap' },
}));
