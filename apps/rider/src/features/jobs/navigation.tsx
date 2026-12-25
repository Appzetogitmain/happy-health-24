import React from 'react';
import { Linking, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Clock, MapPin, Navigation, Phone } from '@shared/icons';
import { useTx } from '@shared/i18n';
import { colors, radius, themed } from '@shared/theme';
import { Button, Note, Row, Section, T, Tag } from '@shared/components/ui';
import { ROUTE, SHORT_ROUTE, SampleMap } from '@shared/components/SampleMap';
import { notify } from '@shared/components/Toast';
import { Screen } from '@core/kit';
import { jobTypes } from '../../job-types/registry';
import { useStore } from '../../lib/store';
import { stepOf } from './rules';

export function LiveNavigation() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state } = useStore();
  const tx = useTx();
  const job = state.jobs.find(j => j.id === id);

  if (!job) {
    return (
      <Screen title={tx('Live Navigation')}>
        <Note text={tx('Booking not found.')} />
      </Screen>
    );
  }

  const step = stepOf(job);
  const destination = step?.kind === 'go' ? step.address : job.to;
  const route = (job.distanceKm ?? 2.4) > 3 ? ROUTE : SHORT_ROUTE;

  return (
    <Screen
      title={tx('Live Navigation')}
      subtitle={`#${job.id} · ${tx(jobTypes[job.type].title)}`}
      footer={
        <Row gap={10} style={styles.fill}>
          <Button
            kind="outline"
            icon={Navigation}
            title={tx('Google Maps')}
            style={styles.fill}
            onPress={() =>
              Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`).catch(() =>
                notify(tx('Maps could not be opened')),
              )
            }
          />
          <Button
            kind="ok"
            title={tx('Back to Workflow')}
            style={styles.fill}
            onPress={() => router.back()}
          />
        </Row>
      }>
      <SampleMap height={290} route={route}>
        <View style={styles.etaBadge}>
          <Row gap={8}>
            <Clock size={16} color={colors.white} />
            <T size={14} weight={800} color={colors.white}>
              {job.etaMins ?? 10} mins · {job.distanceKm ?? 2.4} km
            </T>
          </Row>
        </View>
      </SampleMap>

      <Section>
        <Row gap={8}>
          <Tag text={tx('En Route')} tone="info" />
          <T size={12.5} color={colors.sub}>
            {step ? tx(step.title) : tx('Destination')}
          </T>
        </Row>

        <Row gap={10}>
          <View style={styles.pinBox}>
            <MapPin size={18} color={colors.bad} />
          </View>
          <View style={styles.fill}>
            <T size={15} weight={700}>
              {job.person}
            </T>
            <T size={13} color={colors.sub}>
              {destination}
            </T>
          </View>
        </Row>

        <Button
          kind="soft"
          icon={Phone}
          title={tx('Call {{name}}', { name: job.person })}
          onPress={() => Linking.openURL(`tel:${(job.phone ?? '9825011223').replace(/\s+/g, '')}`).catch(() => notify(tx('Dialer unavailable')))}
        />
      </Section>
    </Screen>
  );
}

const styles = themed(() => ({
  fill: { flex: 1, minWidth: 0 },
  etaBadge: {
    position: 'absolute',
    bottom: 14,
    left: 14,
    backgroundColor: colors.deep,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.lg,
  },
  pinBox: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    backgroundColor: colors.redTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
