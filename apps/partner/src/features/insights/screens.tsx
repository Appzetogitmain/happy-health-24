import React, { useState } from 'react';
import { View } from 'react-native';
import { useTx } from '@shared/i18n';
import { colors, radius, space, themed } from '@shared/theme';
import { Button, Row, Section, SectionTitle, T } from '@shared/components/ui';
import { Card, KV, Segments } from '@shared/components/blocks';
import { notify } from '@shared/components/Toast';
import { inr } from '@core/rules';
import { FileSpreadsheet } from '../../components/icons';
import { MiniBarChart, PartnerScreen, useIsDesktop } from '../../components/PartnerUI';

const WEEK_DATA = [
  { label: 'Mon', orders: 9, rev: 5400 },
  { label: 'Tue', orders: 12, rev: 7200 },
  { label: 'Wed', orders: 10, rev: 6100 },
  { label: 'Thu', orders: 14, rev: 8600 },
  { label: 'Fri', orders: 16, rev: 9400 },
  { label: 'Sat', orders: 19, rev: 11200 },
  { label: 'Sun', orders: 7, rev: 4100 },
];

const MONTH_DATA = [
  { label: 'W1', orders: 64, rev: 38200 },
  { label: 'W2', orders: 78, rev: 46800 },
  { label: 'W3', orders: 84, rev: 51400 },
  { label: 'W4', orders: 87, rev: 52000 },
];

export function Insights() {
  const tx = useTx();
  const desktop = useIsDesktop();
  const [period, setPeriod] = useState(0);
  const data = period === 0 ? WEEK_DATA : MONTH_DATA;
  const totalOrders = data.reduce((s, d) => s + d.orders, 0);
  const totalRev = data.reduce((s, d) => s + d.rev, 0);

  const metrics = [
    { label: tx('Orders'), value: String(totalOrders) },
    { label: tx('Revenue'), value: inr(totalRev) },
    { label: tx('Avg rating'), value: '4.8 ★' },
    { label: tx('Response time'), value: '42 sec' },
    { label: tx('Cancellations'), value: period === 0 ? '2.1%' : '1.8%' },
    { label: tx('Repeat patients'), value: period === 0 ? '38%' : '44%' },
  ];

  return (
    <PartnerScreen
      title={tx('Insights and reports')}
      top={<Segments items={[tx('This week'), tx('This month')]} value={period} onChange={setPeriod} />}>
      <Section style={styles.gap}>
        <Row>
          <SectionTitle title={tx('Performance overview')} />
          <Button
            small
            kind="outline"
            icon={FileSpreadsheet}
            title={tx('Export Excel')}
            onPress={() => notify(tx('Demo build: Excel export downloads with the live backend'))}
          />
        </Row>
        <View style={styles.grid}>
          {metrics.map(m => (
            <View key={m.label} style={desktop ? styles.kpiDesk : styles.kpiMob}>
              <T size={18} weight={800}>
                {m.value}
              </T>
              <T size={11.5} color={colors.sub}>
                {m.label}
              </T>
            </View>
          ))}
        </View>
      </Section>

      <View style={desktop ? styles.twoCol : styles.singleCol}>
        <Section style={[styles.gap, desktop && styles.fill]}>
          <SectionTitle title={tx('Revenue trend')} />
          <MiniBarChart data={data.map(d => ({ label: d.label, value: d.rev }))} unit="₹" barColor={colors.primary} />
        </Section>
        <Section style={[styles.gap, desktop && styles.fill]}>
          <SectionTitle title={tx('Order volume')} />
          <MiniBarChart data={data.map(d => ({ label: d.label, value: d.orders }))} barColor={colors.green} />
        </Section>
      </View>

      <Section style={styles.gap}>
        <SectionTitle title={tx('Quality score summary')} />
        <Card style={styles.cardGap}>
          <KV k={tx('Acceptance rate')} v="94%" color={colors.good} strong />
          <KV k={tx('On-time completion')} v="96%" color={colors.good} strong />
          <KV k={tx('Ranking impact')} v={tx('Top tier in Vadodara')} />
        </Card>
      </Section>
    </PartnerScreen>
  );
}

const styles = themed(() => ({
  fill: { flex: 1, minWidth: 0 },
  gap: { gap: 12 },
  cardGap: { gap: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  kpiMob: {
    width: '48%',
    backgroundColor: colors.bg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 12,
    gap: 2,
  },
  kpiDesk: {
    width: '15.5%',
    minWidth: 140,
    backgroundColor: colors.bg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 12,
    gap: 2,
  },
  twoCol: { flexDirection: 'row', gap: space.section, alignItems: 'flex-start' },
  singleCol: { gap: space.section },
}));
