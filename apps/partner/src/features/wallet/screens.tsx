import React, { memo, useCallback, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTx } from '@shared/i18n';
import { colors, space, themed } from '@shared/theme';
import { Button, Divider, Note, Row, Section, SectionTitle, T, Tag } from '@shared/components/ui';
import { Card, Empty, IconBox, Item, KV, Segments, Total } from '@shared/components/blocks';
import { notify } from '@shared/components/Toast';
import { inr } from '@core/rules';
import { Banknote, Download, Lock, Receipt, WalletIcon } from '../../components/icons';
import { DarkStatusBar, DashboardContent, DemoBanner, PartnerTabHeader, WorkImage } from '../../components/PartnerUI';
import { md3, md3Shape, md3Space } from '../../theme/md3';
import { PARTNER_PLANS, RATES, settle } from '../../engines/money';
import type { Work } from '../../engines/flow';
import { useStore } from '../../lib/store';

type SettlementCardProps = {
  id: string;
  work: Work;
  title: string;
  when: string;
  disputed?: boolean;
  gross: number;
  fee: number;
  gst: number;
  tcs: number;
  tds: number;
  net: number;
  onOpen: (id: string) => void;
};

const SettlementCard = memo(function SettlementCard({
  id,
  work,
  title,
  when,
  disputed,
  gross,
  fee,
  gst,
  tcs,
  tds,
  net,
  onOpen,
}: SettlementCardProps) {
  const tx = useTx();
  const handleOpen = useCallback(() => onOpen(id), [id, onOpen]);

  return (
    <Card onPress={handleOpen}>
      <Row gap={11} style={styles.topAlign}>
        <WorkImage work={work} box={42} />
        <View style={styles.fill}>
          <Row gap={6}>
            <T size={12} weight={700} color={colors.sub}>
              {id}
            </T>
            <Tag tone={disputed ? 'bad' : 'ok'} text={disputed ? tx('On hold') : tx('Ready')} />
          </Row>
          <T size={14} weight={700} numberOfLines={1}>
            {title}
          </T>
          <T size={11.5} color={colors.sub}>
            {when}
          </T>
        </View>
      </Row>
      <Divider />
      <KV k={tx('Order amount')} v={inr(gross)} />
      <KV k={tx('Platform fee')} v={inr(-fee)} />
      <KV k={tx('GST on fee')} v={inr(-gst)} />
      {tcs ? <KV k="TCS" v={inr(-tcs)} /> : null}
      <KV k="TDS" v={inr(-tds)} />
      <Divider />
      <Total k={tx('You receive')} v={inr(net)} />
    </Card>
  );
});

export function Wallet() {
  const { state, set } = useStore();
  const tx = useTx();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState(0);
  const isOwner = (state.role ?? 'owner') === 'owner';
  const handleOpenBooking = useCallback(
    (id: string) => router.push({ pathname: '/bookings/[id]', params: { id } }),
    [],
  );

  const allLines = state.bookings
    .filter(b => b.status === 'done')
    .map(b => ({ b, s: settle(b.amount, b.work === 'order') }));

  const readyLines = allLines.filter(l => !l.b.disputed);
  const holdLines = allLines.filter(l => !!l.b.disputed);
  const batches = state.payoutBatches ?? [];
  const codBalance = state.codFeeBalance ?? 0;
  const [confirmPay, setConfirmPay] = useState(false);
  const plan = PARTNER_PLANS.find(p => p.id === (state.plan ?? 'commission'));

  const sumNet = (items: typeof allLines) => items.reduce((t, l) => t + l.s.net, 0);
  const grossTotal = allLines.reduce((t, l) => t + l.s.gross, 0);

  if (!isOwner) {
    return (
      <View style={styles.page}>
        <DarkStatusBar />
        <View style={[styles.hero, { paddingTop: insets.top + 14 }]}>
          <DashboardContent style={styles.heroGap}>
            <T size={18} weight={800} color={colors.white} accessibilityRole="header">
              {tx('Wallet and payouts')}
            </T>
          </DashboardContent>
        </View>
        <DashboardContent style={styles.padAll}>
          <Section style={styles.cardGap}>
            <Row gap={12}>
              <IconBox icon={Lock} tone="warn" box={44} />
              <View style={styles.fill}>
                <T size={15} weight={700}>
                  {tx('Owner access only')}
                </T>
                <T size={12.5} color={colors.sub}>
                  {tx('Managers can handle orders and staff. Only the owner can view bank details, fee invoices and payouts.')}
                </T>
              </View>
            </Row>
            <Button small kind="outline" title={tx('Switch role in Branches')} onPress={() => router.push('/branches')} />
          </Section>
        </DashboardContent>
      </View>
    );
  }

  const segments = [tx('Ledger'), tx('Batches'), holdLines.length ? `${tx('On hold')} ${holdLines.length}` : tx('On hold'), tx('Downloads')];

  const downloads = [
    { id: 'stmt', title: 'Monthly payout statement', text: 'December 2026 · PDF & Excel' },
    { id: 'tds', title: 'TDS certificate (Sec. 194-O)', text: 'Q3 FY 2026-27 · PDF' },
    { id: 'tcs', title: 'TCS certificate (Sec. 52 CGST)', text: 'December 2026 · PDF' },
    { id: 'gst', title: 'Platform fee GST invoice', text: 'HSN/SAC summary · PDF' },
  ];

  return (
    <View style={styles.page}>
      <PartnerTabHeader title={tx('Wallet and payouts')} subtitle={plan ? tx(plan.title) : tx('Commission only')} />
      <ScrollView
        contentContainerStyle={styles.scroll}
        contentInsetAdjustmentBehavior="automatic"
        showsVerticalScrollIndicator={false}>
        <DashboardContent style={styles.contentStack}>
          <View style={styles.balancePad}>
            <View style={styles.heroCard}>
              <Row gap={10}>
                <View style={styles.heroIcon}>
                  <WalletIcon size={20} color={colors.white} strokeWidth={2} />
                </View>
                <T size={13} weight={600} color={colors.onDeep} style={styles.fill}>
                  {tx('Ready for payout')}
                </T>
                <Tag tone="ok" text={plan ? tx(plan.title) : tx('Commission only')} />
              </Row>

              <T size={30} weight={800} color={colors.white}>
                {inr(sumNet(readyLines))}
              </T>

              <Row gap={8}>
                <View style={styles.statBox}>
                  <T size={13.5} weight={700} color={colors.white} numberOfLines={1}>
                    {inr(sumNet(holdLines))}
                  </T>
                  <T size={10.5} color={colors.onDeep} numberOfLines={1}>
                    {tx('On hold')}
                  </T>
                </View>
                <View style={styles.statBox}>
                  <T size={13.5} weight={700} color={colors.white} numberOfLines={1}>
                    {inr(grossTotal)}
                  </T>
                  <T size={10.5} color={colors.onDeep} numberOfLines={1}>
                    {tx('Gross total')}
                  </T>
                </View>
                <View style={styles.statBox}>
                  <T size={13.5} weight={700} color={colors.white} numberOfLines={1}>
                    {inr(codBalance)}
                  </T>
                  <T size={10.5} color={colors.onDeep} numberOfLines={1}>
                    {tx('COD fee due')}
                  </T>
                </View>
              </Row>
            </View>
          </View>

          <Segments items={segments} value={tab} onChange={setTab} />
          {/* COD fee & Subscription due actions */}
          {codBalance > 0 && tab === 0 ? (
            <Section style={styles.cardGap}>
              <Row gap={10}>
                <IconBox icon={Banknote} tone="warn" box={38} />
                <View style={styles.fill}>
                  <T size={13.5} weight={700}>
                    {tx('Cash on delivery platform fee: {{amount}}', { amount: inr(codBalance) })}
                  </T>
                  <T size={11.5} color={colors.sub}>
                    {tx('Pay now or auto-deduct')}
                  </T>
                </View>
                <Button
                  small
                  kind="outline"
                  title={confirmPay ? tx('Cancel') : tx('Pay')}
                  onPress={() => setConfirmPay(!confirmPay)}
                />
              </Row>
              {confirmPay ? (
                <Button
                  small
                  title={tx('Confirm payment of {{amount}}', { amount: inr(codBalance) })}
                  onPress={() => {
                    setConfirmPay(false);
                    set(() => ({ codFeeBalance: 0 }));
                    notify(tx('Demo build: COD fee balance marked paid'));
                  }}
                />
              ) : null}
            </Section>
          ) : null}

          {plan && plan.monthlyFee > 0 && tab === 0 ? (
            <Section style={styles.cardGap}>
              <Row gap={10}>
                <IconBox icon={Receipt} tone="info" box={38} />
                <View style={styles.fill}>
                  <T size={13.5} weight={700}>
                    {tx('{{plan}} plan bill: {{amount}}', { plan: tx(plan.title), amount: inr(plan.monthlyFee) })}
                  </T>
                  <T size={11.5} color={colors.sub}>
                    {tx('Monthly subscription due on 1 Jan 2027')}
                  </T>
                </View>
                <Button small kind="soft" title={tx('Manage')} onPress={() => router.push('/plan')} />
              </Row>
            </Section>
          ) : null}

          {tab === 0 || tab === 2 ? (
            <>
              <Section style={styles.cardGap}>
                <Row gap={10}>
                  <IconBox icon={Receipt} tone="info" box={36} />
                  <View style={styles.fill}>
                    <T size={12.5} weight={700}>
                      {tx('Deduction rates')}
                    </T>
                    <T size={11.5} color={colors.sub}>
                      {tx('Fee {{fee}}% · GST on fee {{gst}}% · TDS {{tds}}% · TCS {{tcs}}% (goods)', {
                        fee: RATES.fee * 100,
                        gst: RATES.gstOnFee * 100,
                        tds: RATES.tds * 100,
                        tcs: RATES.tcs * 100,
                      })}
                    </T>
                  </View>
                </Row>
                <DemoBanner text={tx('Demo rates')} />
              </Section>

              {(tab === 0 ? allLines : holdLines).length ? (
                <View style={styles.cards}>
                  <SectionTitle title={tab === 0 ? tx('Settlements') : tx('Disputed holds')} />
                  {(tab === 0 ? allLines : holdLines).map(({ b, s }) => (
                    <SettlementCard
                      key={b.id}
                      id={b.id}
                      work={b.work}
                      title={b.title}
                      when={b.when}
                      disputed={b.disputed}
                      gross={s.gross}
                      fee={s.fee}
                      gst={s.gst}
                      tcs={s.tcs}
                      tds={s.tds}
                      net={s.net}
                      onOpen={handleOpenBooking}
                    />
                  ))}
                </View>
              ) : (
                <Empty
                  image="clipboard"
                  title={tab === 2 ? tx('No disputes on hold') : tx('No completed settlements yet')}
                  text={tab === 2 ? tx('All eligible payouts are clear.') : tx('Finish a booking to see its fee breakdown here.')}
                  action={tab === 0 ? tx('View bookings') : undefined}
                  onAction={tab === 0 ? () => router.push('/bookings') : undefined}
                />
              )}
            </>
          ) : null}

          {tab === 1 ? (
            <View style={styles.cards}>
              <SectionTitle title={tx('Payout batches (T+2 cycle)')} />
              {batches.map(batch => (
                <Card key={batch.id}>
                  <Row>
                    <View style={styles.fill}>
                      <T size={14} weight={700}>
                        {batch.id}
                      </T>
                      <T size={12} color={colors.sub}>
                        {`${batch.date} · ${batch.orders} orders`}
                      </T>
                    </View>
                    <Tag tone={batch.status === 'paid' ? 'ok' : batch.status === 'processing' ? 'warn' : 'bad'} text={tx(batch.status === 'paid' ? 'Paid' : batch.status === 'processing' ? 'Processing' : 'On hold')} />
                  </Row>
                  <Divider />
                  <KV k={tx('Bank UTR')} v={batch.utr} />
                  <Total k={tx('Batch amount')} v={inr(batch.amount)} />
                </Card>
              ))}
              <Note text={tx('Demo build: sample UTR references shown.')} />
            </View>
          ) : null}

          {tab === 3 ? (
            <Section style={styles.cardGap}>
              <SectionTitle title={tx('Tax certificates & statements')} />
              {downloads.map((d, i) => (
                <Item
                  key={d.id}
                  first={i === 0}
                  left={<IconBox icon={Download} box={38} />}
                  title={tx(d.title)}
                  text={tx(d.text)}
                  onPress={() => notify(tx('Demo build: {{title}} download starts with live backend', { title: tx(d.title) }))}
                />
              ))}
            </Section>
          ) : null}
        </DashboardContent>
      </ScrollView>
    </View>
  );
}

const styles = themed(() => ({
  fill: { flex: 1, minWidth: 0 },
  topAlign: { alignItems: 'flex-start' },
  page: { flex: 1, backgroundColor: md3.surface },
  padAll: { padding: md3Space.md },
  balancePad: { paddingHorizontal: md3Space.md, paddingTop: md3Space.sm },
  hero: { backgroundColor: colors.deep, paddingHorizontal: md3Space.md, paddingBottom: md3Space.md },
  heroCard: {
    backgroundColor: colors.deep,
    borderRadius: md3Shape.large,
    borderCurve: 'continuous',
    padding: md3Space.md,
    gap: md3Space.sm,
  },
  heroGap: { gap: md3Space.sm },
  heroIcon: {
    width: 36,
    height: 36,
    borderRadius: md3Shape.medium,
    borderCurve: 'continuous',
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statBox: {
    flex: 1,
    borderRadius: md3Shape.medium,
    borderCurve: 'continuous',
    backgroundColor: 'rgba(0,0,0,0.2)',
    paddingHorizontal: md3Space.sm,
    paddingVertical: md3Space.xs,
    gap: 2,
  },
  scroll: { paddingBottom: 104, flexGrow: 1 },
  contentStack: { gap: space.section, paddingTop: 4 },
  cardGap: { gap: 10 },
  cards: { paddingHorizontal: space.gutter, paddingTop: 6, gap: 10 },
}));
