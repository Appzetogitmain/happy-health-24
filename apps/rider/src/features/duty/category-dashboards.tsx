import React from 'react';
import { Linking, View } from 'react-native';
import { router } from 'expo-router';
import { AlertTriangle, Navigation, ShieldCheck, Wallet } from '@shared/icons';
import { colors, radius, themed } from '@shared/theme';
import { useTx } from '@shared/i18n';
import { Button, Row, Section, SectionTitle, ServiceImage, T, Tag } from '@shared/components/ui';
import { notify } from '@shared/components/Toast';
import { inr } from '@core/rules';
import { jobTypes } from '../../job-types/registry';
import type { Job, JobType } from '../../job-types/types';
import { CASH_LIMIT } from '../jobs/rules';

export type CategoryDashboardConfig = {
  title: string;
  subtitle: string;
  features: string[];
  supportsCod?: boolean;
  supportsLiveNav?: boolean;
  emergencySos?: boolean;
};

export const categoryDashboards: Record<JobType, CategoryDashboardConfig> = {
  'pharmacy-delivery': {
    title: 'Pharmacy Dashboard',
    subtitle: 'Medicine pickup, OTP verification & COD',
    features: ['Available Orders', 'Pharmacy Pickup', 'Pickup OTP', 'Customer Address', 'Delivery OTP', 'COD Details'],
    supportsCod: true,
    supportsLiveNav: true,
  },
  'lab-collection': {
    title: 'Phlebotomist Dashboard',
    subtitle: 'Home sample collection & cold-chain drop',
    features: ['Assigned Visits', 'Patient Details', 'Booked Tests', 'Arrival OTP', 'Sample Checklist', 'Barcode Scan', 'Lab Drop-off OTP'],
    supportsCod: true,
  },
  'oxygen-delivery': {
    title: 'Oxygen Dashboard',
    subtitle: 'Cylinder safety check, dispatch & setup',
    features: ['Depot Pickup', 'Pressure & Seal Check', 'Dispatch OTP', 'Patient Setup', 'Handover OTP', 'COD Details'],
    supportsCod: true,
    supportsLiveNav: true,
  },
  'doctor-visit': {
    title: 'Doctor Home Visit Dashboard',
    subtitle: 'Patient home consultations & vitals',
    features: ['Scheduled Visits', 'Patient Reports', 'Visit Start OTP', 'Vitals Check', 'Signed Prescription', 'Visit End OTP'],
  },
  'nursing-care': {
    title: 'Nursing Dashboard',
    subtitle: 'Home nursing shifts, vitals & care logs',
    features: ['Assigned Shifts', 'Shift Start OTP', 'Baseline Vitals', 'Care Checklist', 'Care Log Photo', 'Shift End OTP'],
  },
  'rehab-therapy': {
    title: 'Rehabilitation Dashboard',
    subtitle: 'Physiotherapy & mobility home sessions',
    features: ['Therapy Sessions', 'Session Start OTP', 'Mobility Assessment', 'Exercise Checklist', 'Session End OTP'],
  },
  'equipment-delivery': {
    title: 'Medical Equipment Dashboard',
    subtitle: 'Hub pickup, sanitization & installation',
    features: ['Hub Pickup', 'Pickup OTP', 'Installation Demo', 'Equipment Photo', 'Delivery OTP', 'COD Details'],
    supportsCod: true,
    supportsLiveNav: true,
  },
  'ambulance-trip': {
    title: 'Ambulance Dashboard',
    subtitle: 'Emergency dispatch, live GPS & hospital drop',
    features: ['Ambulance Requests', 'Patient Pickup', 'Destination', 'Live Navigation', 'Pickup OTP', 'Drop OTP', 'Trip History'],
    supportsCod: true,
    supportsLiveNav: true,
    emergencySos: true,
  },
  'hearse-van': {
    title: 'Subvahini Dashboard',
    subtitle: 'Respectful transit & freezer readiness',
    features: ['Vehicle Readiness', 'Pickup Point', 'Handover OTP', 'Destination', 'Live Navigation', 'Completion OTP'],
    supportsLiveNav: true,
  },
  'holistic-therapy': {
    title: 'Therapy Dashboard',
    subtitle: 'Alternative & holistic wellness visits',
    features: ['Client Visits', 'Session Start OTP', 'Health Review', 'Wellness Checklist', 'Session End OTP'],
  },
  'other-doorstep': {
    title: 'Other Services Dashboard',
    subtitle: 'Doorstep healthcare support & delivery',
    features: ['Doorstep Requests', 'Arrival OTP', 'Service Checklist', 'COD Details', 'Completion OTP'],
    supportsCod: true,
  },
};

export function CategoryDashboardModule({
  category,
  partnerId,
  cash,
  activeJob,
}: {
  category: JobType;
  partnerId?: string;
  cash: number;
  activeJob?: Job;
}) {
  const tx = useTx();
  const cfg = categoryDashboards[category];
  const meta = jobTypes[category];

  return (
    <Section>
      <Row gap={12}>
        <ServiceImage name={meta.image} box={44} />
        <View style={styles.fill}>
          <T size={15} weight={800}>
            {tx(cfg.title)}
          </T>
          <T size={12} color={colors.sub}>
            {tx(cfg.subtitle)}
          </T>
        </View>
        {partnerId ? <Tag text={partnerId} tone="info" /> : null}
      </Row>

      <View style={styles.featureWrap}>
        {cfg.features.map(f => (
          <View key={f} style={styles.featureChip}>
            <ShieldCheck size={12} color={colors.link} />
            <T size={11.5} weight={600} color={colors.link}>
              {tx(f)}
            </T>
          </View>
        ))}
      </View>

      {cfg.supportsCod || cfg.supportsLiveNav || cfg.emergencySos ? (
        <Row gap={8} style={styles.actionRow}>
          {cfg.supportsCod ? (
            <Button kind="soft" small icon={Wallet} title={tx('COD: {{amt}} / {{limit}}', { amt: inr(cash), limit: inr(CASH_LIMIT) })} onPress={() => router.push('/wallet')} style={styles.fill} />
          ) : null}
          {cfg.supportsLiveNav && activeJob ? (
            <Button
              kind="outline"
              small
              icon={Navigation}
              title={tx('Live Navigation')}
              onPress={() => router.push({ pathname: '/navigation/[id]', params: { id: activeJob.id } })}
              style={styles.fill}
            />
          ) : null}
          {cfg.emergencySos ? (
            <Button
              kind="danger"
              small
              icon={AlertTriangle}
              title={tx('SOS 112')}
              onPress={() => Linking.openURL('tel:112').catch(() => notify(tx('Dialer unavailable')))}
            />
          ) : null}
        </Row>
      ) : null}
    </Section>
  );
}

const styles = themed(() => ({
  fill: { flex: 1, minWidth: 0 },
  featureWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  featureChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.tint,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: radius.sm,
  },
  actionRow: {
    flexWrap: 'wrap',
    paddingTop: 2,
  },
}));
