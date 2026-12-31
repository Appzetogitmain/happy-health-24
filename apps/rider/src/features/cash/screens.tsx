import React, { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { IndianRupee, TrendingUp, Wallet as WalletIcon } from '@shared/icons';
import { useTx } from '@shared/i18n';
import { colors, radius, themed } from '@shared/theme';
import { Button, Note, Row, Section, SectionTitle, ServiceImage, T, Tag } from '@shared/components/ui';
import { Empty, Item, KV, Segments } from '@shared/components/blocks';
import { notify } from '@shared/components/Toast';
import { Screen } from '@core/kit';
import { isMobileApiConfigured } from '@core/api';
import { inr } from '@core/rules';
import { jobTypes } from '../../job-types/registry';
import { useStore } from '../../lib/store';
import { CASH_LIMIT } from '../jobs/rules';
import { TabBottomSpacer } from '../../components/rider/TabBottomSpacer';

const periodMeta = [
  { label: 'Today', multiplier: 1, baseOrders: 0, baseIncentive: 0 },
  { label: 'Week', multiplier: 5.4, baseOrders: 28, baseIncentive: 650 },
  { label: 'Month', multiplier: 21.5, baseOrders: 118, baseIncentive: 2800 },
] as const;

export function Earnings() {
  const { state } = useStore();
  const tx = useTx();
  const [period, setPeriod] = useState(0);
  const done = state.jobs.filter(j => j.status === 'done');

  const todayOrderEarnings = done.reduce((t, j) => t + j.fee, 0);
  const todayIncentives = done.reduce((t, j) => t + (j.incentive ?? 0), 0);
  const meta = periodMeta[period]!;
  const isServer = isMobileApiConfigured();

  // Never multiply earnings or add fake sample orders/incentives in server mode.
  const orderEarnings =
    isServer || period === 0
      ? todayOrderEarnings
      : Math.round(todayOrderEarnings * meta.multiplier + meta.baseOrders * 95);
  const incentives = isServer || period === 0 ? todayIncentives : todayIncentives + meta.baseIncentive;
  const totalEarnings = orderEarnings + incentives;
  const completedCount = isServer ? done.length : done.length + meta.baseOrders;

  return (
    <Screen
      title={tx('My Earnings')}
      root
      top={<Segments items={[tx('Today'), tx('Week'), tx('Month')]} value={period} onChange={setPeriod} />}>
      <Section>
        <View style={styles.heroCard}>
          <Row>
            <View style={styles.fill}>
              <T size={12.5} color={colors.good} weight={600}>
                {period === 0 ? tx("Today's Earnings") : period === 1 ? tx("This Week's Earnings") : tx("This Month's Earnings")}
              </T>
              <T size={30} weight={800} color={colors.ink}>
                {inr(totalEarnings)}
              </T>
            </View>
            <View style={styles.trendBox}>
              <TrendingUp size={24} color={colors.good} />
            </View>
          </Row>

          <Row gap={10} style={styles.splitRow}>
            <View style={styles.splitCol}>
              <T size={11.5} color={colors.sub}>
                {tx('Completed')}
              </T>
              <T size={16} weight={800}>
                {completedCount}
              </T>
            </View>
            <View style={styles.splitCol}>
              <T size={11.5} color={colors.sub}>
                {tx('Order Earnings')}
              </T>
              <T size={16} weight={800}>
                {inr(orderEarnings)}
              </T>
            </View>
            <View style={styles.splitCol}>
              <T size={11.5} color={colors.sub}>
                {tx('Incentives')}
              </T>
              <T size={16} weight={800} color={colors.good}>
                {inr(incentives)}
              </T>
            </View>
          </Row>
        </View>
      </Section>

      <Section>
        <Row gap={12}>
          <View style={styles.walletIcon}>
            <WalletIcon size={20} color={colors.link} />
          </View>
          <View style={styles.fill}>
            <T size={14} weight={700}>
              {tx('Cash in Hand: {{amt}}', { amt: inr(state.cash) })}
            </T>
            <T size={12} color={colors.sub}>
              {tx('Settlement limit: {{limit}}', { limit: inr(CASH_LIMIT) })}
            </T>
          </View>
          <Button kind="outline" small title={tx('Wallet')} onPress={() => router.push('/wallet')} />
        </Row>
      </Section>

      <Section>
        <SectionTitle title={tx('Recent Transactions')} action={tx('Bookings')} onAction={() => router.push('/jobs')} />
        {done.length ? (
          done.map((j, i) => (
            <Item
              key={j.id}
              first={i === 0}
              left={<ServiceImage name={jobTypes[j.type].image} box={40} />}
              title={`${tx(jobTypes[j.type].title)} · #${j.id}`}
              text={j.person}
              right={
                <T weight={800} color={colors.good}>
                  +{inr(j.fee)}
                </T>
              }
            />
          ))
        ) : (
          <Empty image="clipboard" title={tx('No completed orders yet')} text={tx('Completed orders and incentives will appear here.')} />
        )}
      </Section>
      <TabBottomSpacer />
    </Screen>
  );
}

export function Wallet() {
  const { state, set } = useStore();
  const tx = useTx();
  const pct = Math.min(100, Math.round((state.cash / CASH_LIMIT) * 100));
  const nearLimit = state.cash >= CASH_LIMIT * 0.8;

  const settleCash = () => {
    if (!state.cash) return;
    if (isMobileApiConfigured()) {
      notify(tx('Cash settlement must be confirmed by your Partner hub on the server.'));
      return;
    }
    const settledAmount = state.cash;
    const entry = {
      id: `STL-${Math.floor(1000 + Math.random() * 9000)}`,
      amount: settledAmount,
      date: 'Just now',
      mode: 'UPI · Partner Hub',
      reference: `UTR${Date.now().toString().slice(-8)}`,
    };
    set(s => ({
      cash: 0,
      settlements: [entry, ...s.settlements],
    }));
    notify(tx('Settled {{amt}} successfully', { amt: inr(settledAmount) }));
  };

  return (
    <Screen title={tx('Cash Wallet')} subtitle={tx('COD collection & settlement')}>
      <Section>
        <Row>
          <View style={styles.fill}>
            <T size={12.5} color={colors.sub}>
              {tx('Cash you are holding')}
            </T>
            <T size={28} weight={800} color={nearLimit ? colors.bad : colors.ink}>
              {inr(state.cash)}
            </T>
          </View>
          <Tag text={nearLimit ? tx('Near Limit') : tx('Within Limit')} tone={nearLimit ? 'warn' : 'ok'} />
        </Row>

        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${pct}%`, backgroundColor: nearLimit ? colors.bad : colors.primary }]} />
        </View>
        <KV k={tx('Cash limit')} v={inr(CASH_LIMIT)} />
        <Button kind="solid" icon={IndianRupee} title={tx('Settle Collected Cash')} disabled={!state.cash} onPress={settleCash} />
        <Note text={tx('Above the limit, new cash-on-delivery jobs are paused until you settle the collected cash.')} />
      </Section>

      <Section>
        <SectionTitle title={tx('Settlement History')} />
        {state.settlements.length ? (
          state.settlements.map((s, i) => (
            <Item
              key={s.id}
              first={i === 0}
              title={`${s.id} · ${s.mode}`}
              text={`${s.date} · Ref: ${s.reference}`}
              right={
                <T weight={700} color={colors.good}>
                  {inr(s.amount)}
                </T>
              }
            />
          ))
        ) : (
          <Empty image="locker" title={tx('No settlements yet')} />
        )}
      </Section>
    </Screen>
  );
}

const styles = themed(() => ({
  fill: { flex: 1, minWidth: 0 },
  heroCard: {
    backgroundColor: colors.greenTint,
    borderRadius: radius.xl,
    padding: 16,
    gap: 14,
  },
  trendBox: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  splitRow: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(10,122,67,0.16)',
    paddingTop: 12,
  },
  splitCol: { flex: 1, gap: 2 },
  walletIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: colors.tint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.line,
    overflow: 'hidden',
  },
  progressFill: {
    height: 8,
    borderRadius: 4,
  },
}));
