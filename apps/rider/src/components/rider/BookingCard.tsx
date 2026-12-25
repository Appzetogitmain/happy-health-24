import React from 'react';
import { Pressable, View } from 'react-native';
import { ChevronRight, Clock, MapPin, Navigation } from '@shared/icons';
import { colors, radius, themed } from '@shared/theme';
import { useTx } from '@shared/i18n';
import { Button, Row, ServiceImage, T, Tag, type Tone } from '@shared/components/ui';
import { inr } from '@core/rules';
import { jobTypes } from '../../job-types/registry';
import type { Job } from '../../job-types/types';

const statusTone: Record<Job['status'], { label: string; tone: Tone }> = {
  offered: { label: 'New Request', tone: 'warn' },
  active: { label: 'In Progress', tone: 'info' },
  done: { label: 'Completed', tone: 'ok' },
  rejected: { label: 'Cancelled', tone: 'bad' },
};

export function BookingCard({
  job,
  onPress,
  onAccept,
  onReject,
  onNavigate,
  compact,
}: {
  job: Job;
  onPress: () => void;
  onAccept?: () => void;
  onReject?: () => void;
  onNavigate?: () => void;
  compact?: boolean;
}) {
  const tx = useTx();
  const meta = jobTypes[job.type];
  const st = statusTone[job.status];
  const totalSteps = meta.steps(job).length;

  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      <Row gap={12}>
        <ServiceImage name={meta.image} box={48} />
        <View style={styles.fill}>
          <Row gap={6}>
            <T size={14.5} weight={700} style={styles.fill} numberOfLines={1}>
              {tx(meta.title)}
            </T>
            <T size={15} weight={800} color={colors.good}>
              {inr(job.fee)}
            </T>
          </Row>
          <Row gap={6} style={styles.metaRow}>
            <T size={11.5} color={colors.sub}>
              #{job.id} · {job.person}
            </T>
          </Row>
          <Row gap={8} style={styles.metaRow}>
            <Tag text={tx(st.label)} tone={st.tone} />
            {job.cod > 0 ? <Tag text={tx('COD {{amt}}', { amt: inr(job.cod) })} tone="warn" /> : null}
            {job.distanceKm ? (
              <Row gap={3}>
                <Navigation size={11} color={colors.sub} />
                <T size={11} color={colors.sub}>
                  {job.distanceKm} km
                </T>
              </Row>
            ) : null}
            {job.etaMins ? (
              <Row gap={3}>
                <Clock size={11} color={colors.sub} />
                <T size={11} color={colors.sub}>
                  {job.etaMins} min
                </T>
              </Row>
            ) : null}
          </Row>
        </View>
        {!onAccept && !onNavigate ? <ChevronRight size={18} color={colors.sub} /> : null}
      </Row>

      {!compact ? (
        <View style={styles.addrBox}>
          {job.from ? (
            <Row gap={8}>
              <View style={[styles.dot, { backgroundColor: colors.good }]} />
              <T size={12} color={colors.sub} style={styles.fill} numberOfLines={1}>
                {tx('Pickup:')} <T size={12} weight={600}>{job.from}</T>
              </T>
            </Row>
          ) : null}
          <Row gap={8}>
            <MapPin size={13} color={colors.bad} />
            <T size={12} color={colors.sub} style={styles.fill} numberOfLines={1}>
              {tx('Drop:')} <T size={12} weight={600}>{job.to}</T>
            </T>
          </Row>
        </View>
      ) : null}

      {job.status === 'active' ? (
        <View style={styles.progressWrap}>
          <Row>
            <T size={11.5} color={colors.sub} style={styles.fill}>
              {tx('Step {{cur}} of {{total}}', { cur: Math.min(job.step + 1, totalSteps), total: totalSteps })}
            </T>
            <T size={11.5} weight={700} color={colors.link}>
              {Math.round((job.step / Math.max(totalSteps, 1)) * 100)}%
            </T>
          </Row>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${Math.round((job.step / Math.max(totalSteps, 1)) * 100)}%` }]} />
          </View>
        </View>
      ) : null}

      {onAccept && onReject ? (
        <Row gap={10} style={styles.actions}>
          <Button kind="softDanger" small title={tx('Reject')} onPress={onReject} style={styles.fill} />
          <Button kind="ok" small title={tx('Accept')} onPress={onAccept} style={styles.fill} />
        </Row>
      ) : null}

      {onNavigate ? (
        <Row gap={10} style={styles.actions}>
          <Button kind="outline" small icon={Navigation} title={tx('Navigate')} onPress={onNavigate} style={styles.fill} />
          <Button small title={tx('Open Job')} onPress={onPress} style={styles.fill} />
        </Row>
      ) : null}
    </Pressable>
  );
}

const styles = themed(() => ({
  fill: { flex: 1, minWidth: 0 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 14,
    gap: 10,
  },
  pressed: { opacity: 0.85 },
  metaRow: { marginTop: 3, flexWrap: 'wrap' },
  addrBox: {
    backgroundColor: colors.bg,
    borderRadius: radius.md,
    padding: 10,
    gap: 6,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginHorizontal: 2.5,
  },
  progressWrap: { gap: 4 },
  progressTrack: {
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.line,
    overflow: 'hidden',
  },
  progressFill: {
    height: 5,
    backgroundColor: colors.primary,
    borderRadius: 3,
  },
  actions: { marginTop: 2 },
}));
