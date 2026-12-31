import React, { memo, useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { isMobileApiConfigured } from '@core/api';
import { LiveWalletStatements } from '../onboarding/LivePartnerSetup';
import { useTx } from '@shared/i18n';
import { colors, isDark, themed } from '@shared/theme';
import { PageBar } from '@shared/components/PageBar';
import { Row, T } from '@shared/components/ui';
import { notify } from '@shared/components/Toast';
import { inr } from '@core/rules';
import {
  Banknote,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Download,
  FileText,
  Landmark,
  Lock,
  Receipt,
  ShieldCheck,
  WalletIcon,
} from '../../components/icons';
import {
  NavbarBgPattern,
  PartnerTabHeader,
  PartnerTopBar,
  useWindowClass,
  WorkImage,
} from '../../components/PartnerUI';
import { hh24Brand, md3, md3Breakpoints, md3Elevation, md3Shape, md3Space } from '../../theme/md3';
import { PARTNER_PLANS, RATES, settle } from '../../engines/money';
import type { Work } from '../../engines/flow';
import type { PayoutBatch } from '../../categories/registry';
import { useStore } from '../../lib/store';

type WalletTab = 'ledger' | 'batches' | 'hold' | 'downloads';

type SettlementLine = {
  id: string;
  work: Work;
  title: string;
  when: string;
  disputed?: boolean;
  paymentMode?: string;
  gross: number;
  fee: number;
  gst: number;
  tcs: number;
  tds: number;
  net: number;
};

// ---------------------------------------------------------------- Status Pill (quiet semantic badge)

const StatusPill = memo(function StatusPill({
  label,
  tone,
}: {
  label: string;
  tone: 'ok' | 'warn' | 'bad' | 'info';
}) {
  const dark = isDark();
  const palette =
    tone === 'ok'
      ? { bg: colors.greenTint, fg: colors.good }
      : tone === 'warn'
      ? { bg: colors.amberTint, fg: colors.amber }
      : tone === 'bad'
      ? { bg: colors.redTint, fg: dark ? '#FCA5A5' : colors.bad }
      : { bg: md3.primaryContainer, fg: md3.onPrimaryContainer };

  return (
    <View style={[styles.statusPill, { backgroundColor: palette.bg }]}>
      <T size={11} weight={600} color={palette.fg} numberOfLines={1} maxFontSizeMultiplier={1.2}>
        {label}
      </T>
    </View>
  );
});

// ---------------------------------------------------------------- Expandable Settlement Ledger Row

const SettlementRow = memo(function SettlementRow({
  item,
  first,
  expanded,
  onToggle,
  onOpenBooking,
  onOpenDisputes,
}: {
  item: SettlementLine;
  first: boolean;
  expanded: boolean;
  onToggle: (id: string) => void;
  onOpenBooking: (id: string) => void;
  onOpenDisputes: () => void;
}) {
  const tx = useTx();
  const dark = isDark();
  const handleToggle = useCallback(() => onToggle(item.id), [item.id, onToggle]);
  const handleOpen = useCallback(() => onOpenBooking(item.id), [item.id, onOpenBooking]);

  const deductions = Math.round((item.gross - item.net) * 100) / 100;
  const netColor = item.disputed ? (dark ? '#FCA5A5' : colors.bad) : md3.onSurface;

  return (
    <View style={!first ? styles.rowDivider : undefined}>
      <Pressable
        onPress={handleToggle}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityLabel={`${item.title}, ${inr(item.net)}, ${item.disputed ? tx('On hold') : tx('Ready')}. ${tx('Tap for fee breakdown')}`}
        style={({ pressed }) => [styles.ledgerRow, pressed && styles.rowPressed]}>
        <WorkImage work={item.work} box={36} />
        <View style={styles.fill}>
          <T size={14} weight={500} color={md3.onSurface} numberOfLines={1}>
            {item.title}
          </T>
          <Row gap={6} style={styles.metaRow}>
            <T size={12} color={md3.onSurfaceVariant} style={styles.tabular} numberOfLines={1}>
              {`${item.id} · ${item.when}`}
            </T>
            {item.paymentMode === 'Cash on delivery' ? (
              <T size={11.5} weight={500} color={colors.amber}>
                {tx('COD')}
              </T>
            ) : null}
          </Row>
        </View>
        <View style={styles.ledgerRight}>
          <Row gap={4} style={styles.ledgerAmtRow}>
            <T size={14.5} weight={600} color={netColor} style={styles.tabular} numberOfLines={1}>
              {inr(item.net)}
            </T>
            <ChevronDown
              size={15}
              color={md3.onSurfaceVariant}
              strokeWidth={1.8}
              style={expanded ? styles.chevronUp : undefined}
            />
          </Row>
          <StatusPill label={item.disputed ? tx('On hold') : tx('Ready')} tone={item.disputed ? 'bad' : 'ok'} />
        </View>
      </Pressable>

      {/* Sibling breakdown panel (zero nested Pressables) */}
      {expanded ? (
        <View style={styles.breakdownPanel}>
          <View style={styles.breakdownList}>
            <Row gap={8}>
              <T size={12.5} color={md3.onSurfaceVariant} style={styles.fill}>
                {tx('Order amount')}
              </T>
              <T size={12.5} weight={500} color={md3.onSurface} style={styles.tabular}>
                {inr(item.gross)}
              </T>
            </Row>
            <Row gap={8}>
              <T size={12.5} color={md3.onSurfaceVariant} style={styles.fill}>
                {tx('Platform fee ({{pct}}%)', { pct: RATES.fee * 100 })}
              </T>
              <T size={12.5} color={md3.onSurfaceVariant} style={styles.tabular}>
                {inr(-item.fee)}
              </T>
            </Row>
            <Row gap={8}>
              <T size={12.5} color={md3.onSurfaceVariant} style={styles.fill}>
                {tx('GST on fee ({{pct}}%)', { pct: RATES.gstOnFee * 100 })}
              </T>
              <T size={12.5} color={md3.onSurfaceVariant} style={styles.tabular}>
                {inr(-item.gst)}
              </T>
            </Row>
            {item.tcs ? (
              <Row gap={8}>
                <T size={12.5} color={md3.onSurfaceVariant} style={styles.fill}>
                  {tx('TCS ({{pct}}%)', { pct: RATES.tcs * 100 })}
                </T>
                <T size={12.5} color={md3.onSurfaceVariant} style={styles.tabular}>
                  {inr(-item.tcs)}
                </T>
              </Row>
            ) : null}
            <Row gap={8}>
              <T size={12.5} color={md3.onSurfaceVariant} style={styles.fill}>
                {tx('TDS ({{pct}}%)', { pct: RATES.tds * 100 })}
              </T>
              <T size={12.5} color={md3.onSurfaceVariant} style={styles.tabular}>
                {inr(-item.tds)}
              </T>
            </Row>
            <View style={styles.breakdownDivider} />
            <Row gap={8}>
              <T size={13} weight={600} color={md3.onSurface} style={styles.fill}>
                {tx('You receive')}
              </T>
              <T size={13.5} weight={600} color={item.disputed ? netColor : colors.good} style={styles.tabular}>
                {inr(item.net)}
              </T>
            </Row>
            <T size={11.5} color={md3.onSurfaceVariant} style={styles.tabular}>
              {tx('Total deductions: {{amt}}', { amt: inr(deductions) })}
            </T>
          </View>

          <Row gap={8} style={styles.breakdownActions}>
            <Pressable
              onPress={handleOpen}
              accessibilityRole="button"
              style={({ pressed }) => [styles.actionGhost, pressed && styles.pressed]}>
              <T size={12.5} weight={600} color={md3.primary}>
                {tx('View booking')}
              </T>
              <ChevronRight size={14} color={md3.primary} strokeWidth={2} />
            </Pressable>
            {item.disputed ? (
              <Pressable
                onPress={onOpenDisputes}
                accessibilityRole="button"
                style={({ pressed }) => [styles.actionDanger, pressed && styles.pressed]}>
                <T size={12.5} weight={600} color={dark ? '#FCA5A5' : colors.bad}>
                  {tx('Respond to dispute')}
                </T>
              </Pressable>
            ) : null}
          </Row>
        </View>
      ) : null}
    </View>
  );
});

// ---------------------------------------------------------------- Payout Batch Row

const BatchRow = memo(function BatchRow({
  batch,
  first,
}: {
  batch: PayoutBatch;
  first: boolean;
}) {
  const tx = useTx();
  const tone = batch.status === 'paid' ? 'ok' : batch.status === 'processing' ? 'warn' : 'bad';
  const label = batch.status === 'paid' ? tx('Paid') : batch.status === 'processing' ? tx('Processing') : tx('On hold');

  return (
    <View style={[styles.batchRow, !first && styles.rowDivider]}>
      <Row gap={12} style={styles.batchTop}>
        <View style={styles.softIconBox}>
          <Landmark size={16} color={md3.onSurfaceVariant} strokeWidth={1.8} />
        </View>
        <View style={styles.fill}>
          <T size={14} weight={500} color={md3.onSurface} style={styles.tabular}>
            {batch.id}
          </T>
          <T size={12} color={md3.onSurfaceVariant} style={styles.tabular}>
            {`${batch.date} · ${batch.orders} ${tx(batch.orders === 1 ? 'order' : 'orders')}`}
          </T>
        </View>
        <View style={styles.batchRight}>
          <T size={15} weight={600} color={md3.onSurface} style={styles.tabular}>
            {inr(batch.amount)}
          </T>
          <StatusPill label={label} tone={tone} />
        </View>
      </Row>
      <View style={styles.utrStrip}>
        <T size={11.5} color={md3.onSurfaceVariant}>
          {tx('Bank UTR')}
        </T>
        <T size={12} weight={500} color={md3.onSurface} selectable style={[styles.fill, styles.tabular]} numberOfLines={1}>
          {batch.utr}
        </T>
      </View>
    </View>
  );
});

// ---------------------------------------------------------------- Main Screen

export function Wallet() {
  const { state } = useStore();
  return isMobileApiConfigured() && state.authToken ? <LiveWalletStatements /> : <DemoWallet />;
}

function DemoWallet() {
  const { state, set } = useStore();
  const tx = useTx();
  const insets = useSafeAreaInsets();
  const winClass = useWindowClass();
  const isCompact = winClass === 'compact';
  const isExpanded = winClass === 'expanded';
  const wrapStyle = isCompact ? styles.fullW : styles.deskWrap;

  const [tab, setTab] = useState<WalletTab>('ledger');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [confirmPay, setConfirmPay] = useState(false);

  const isOwner = (state.role ?? 'owner') === 'owner';
  const plan = PARTNER_PLANS.find(p => p.id === (state.plan ?? 'commission'));
  const codBalance = state.codFeeBalance ?? 0;
  const batches = state.payoutBatches ?? [];

  const bankDigits = (state.bank?.account ?? '').replace(/\D/g, '');
  const maskedBank = bankDigits.length >= 4 ? `•••• ${bankDigits.slice(-4)}` : undefined;

  const allLines = useMemo<SettlementLine[]>(
    () =>
      state.bookings
        .filter(b => b.status === 'done')
        .map(b => {
          const s = settle(b.amount, b.work === 'order');
          return {
            id: b.id,
            work: b.work,
            title: b.title,
            when: b.when,
            disputed: b.disputed,
            paymentMode: b.paymentMode,
            ...s,
          };
        }),
    [state.bookings],
  );

  const readyLines = useMemo(() => allLines.filter(l => !l.disputed), [allLines]);
  const holdLines = useMemo(() => allLines.filter(l => !!l.disputed), [allLines]);

  const readyNet = useMemo(() => readyLines.reduce((t, l) => t + l.net, 0), [readyLines]);
  const holdNet = useMemo(() => holdLines.reduce((t, l) => t + l.net, 0), [holdLines]);
  const grossTotal = useMemo(() => allLines.reduce((t, l) => t + l.gross, 0), [allLines]);
  const totalDeductions = useMemo(() => allLines.reduce((t, l) => t + (l.gross - l.net), 0), [allLines]);
  const paidBatchTotal = useMemo(
    () => batches.filter(b => b.status === 'paid').reduce((t, b) => t + b.amount, 0),
    [batches],
  );

  const handleToggle = useCallback((id: string) => {
    setExpandedId(prev => (prev === id ? null : id));
  }, []);

  const handleOpenBooking = useCallback(
    (id: string) => router.push({ pathname: '/bookings/[id]', params: { id } }),
    [],
  );

  const handleOpenDisputes = useCallback(
    () => router.push({ pathname: '/reviews', params: { tab: 'disputes' } }),
    [],
  );

  // Manager role view (quiet, matching HH24 header language)
  if (!isOwner) {
    return (
      <View style={styles.page}>
        {isCompact ? (
          <>
            <PageBar />
            <View style={[styles.topBar, { paddingTop: Math.max(insets.top, 8) + 4 }]}>
              <NavbarBgPattern />
              <Row gap={12} style={[styles.topRow, styles.topBarLayer]}>
                <View style={styles.fill}>
                  <T size={20} weight={600} color={md3.onSurface} accessibilityRole="header">
                    {tx('Wallet and payouts')}
                  </T>
                  <T size={12.5} color={md3.onSurfaceVariant}>
                    {tx('Restricted to account owner')}
                  </T>
                </View>
              </Row>
            </View>
          </>
        ) : (
          <PartnerTopBar title={tx('Wallet and payouts')} subtitle={tx('Restricted to account owner')} />
        )}
        <View style={[wrapStyle, styles.lockedWrap]}>
          <View style={styles.card}>
            <Row gap={12} style={styles.topAlign}>
              <View style={styles.warnIconBox}>
                <Lock size={18} color={colors.amber} strokeWidth={1.8} />
              </View>
              <View style={styles.fill}>
                <T size={15.5} weight={600} color={md3.onSurface}>
                  {tx('Owner access only')}
                </T>
                <T size={13} color={md3.onSurfaceVariant} style={styles.lockedCopy}>
                  {tx('Managers can handle orders and staff. Only the owner can view bank details, fee invoices and payouts.')}
                </T>
              </View>
            </Row>
            <Pressable
              onPress={() => router.push('/branches')}
              accessibilityRole="button"
              style={({ pressed }) => [styles.outlineBtn, pressed && styles.pressed]}>
              <T size={13.5} weight={600} color={md3.primary}>
                {tx('Switch role in Branches')}
              </T>
            </Pressable>
          </View>
        </View>
      </View>
    );
  }

  const tabs: { id: WalletTab; label: string; count?: number }[] = [
    { id: 'ledger', label: tx('Ledger') },
    { id: 'batches', label: tx('Batches') },
    { id: 'hold', label: tx('On hold'), count: holdLines.length || undefined },
    { id: 'downloads', label: tx('Downloads') },
  ];

  const downloads = [
    { id: 'stmt', title: 'Monthly payout statement', text: 'December 2026', format: 'PDF · XLSX' },
    { id: 'tds', title: 'TDS certificate (Sec. 194-O)', text: 'Q3 FY 2026-27', format: 'PDF' },
    { id: 'tcs', title: 'TCS certificate (Sec. 52 CGST)', text: 'December 2026', format: 'PDF' },
    { id: 'gst', title: 'Platform fee GST invoice', text: 'HSN/SAC summary', format: 'PDF' },
  ];

  // Shared hero balance card (white elevated sheet — single calm focal moment)
  const balanceCard = (
    <View style={styles.heroCard}>
      <Row gap={12} style={styles.heroTopRow}>
        <Row gap={8} style={styles.fill}>
          <View style={styles.heroIconBox}>
            <WalletIcon size={16} color={md3.primary} strokeWidth={1.9} />
          </View>
          <T size={13} weight={500} color={md3.onSurfaceVariant} numberOfLines={1}>
            {tx('Ready for payout')}
          </T>
        </Row>
        <Pressable
          onPress={() => router.push('/bank-tax')}
          accessibilityRole="button"
          accessibilityLabel={maskedBank ? tx('Bank account ending {{last}}', { last: bankDigits.slice(-4) }) : tx('Add bank account')}
          style={({ pressed }) => [styles.bankChip, pressed && styles.pressed]}>
          <Landmark size={13} color={maskedBank ? md3.onSurfaceVariant : md3.primary} strokeWidth={1.8} />
          <T
            size={12}
            weight={500}
            color={maskedBank ? md3.onSurface : md3.primary}
            style={styles.tabular}
            numberOfLines={1}>
            {maskedBank ?? tx('Add bank')}
          </T>
          <ChevronRight size={13} color={md3.onSurfaceVariant} strokeWidth={1.8} />
        </Pressable>
      </Row>

      <View style={styles.heroFigureBlock}>
        <Row gap={12} style={styles.heroAmtRow}>
          <T size={32} weight={600} color={md3.onSurface} style={styles.tabular} numberOfLines={1}>
            {inr(readyNet)}
          </T>
          <View style={styles.cycleTag}>
            <T size={11.5} weight={500} color={md3.onSurfaceVariant}>
              {tx('T+2 cycle')}
            </T>
          </View>
        </Row>
        <T size={12.5} color={md3.onSurfaceVariant} style={styles.tabular}>
          {allLines.length === 0
            ? tx('Complete a booking to start building your payout balance.')
            : tx('{{n}} settled · {{plan}}', {
                n: readyLines.length,
                plan: plan ? tx(plan.title) : tx('Commission only'),
              })}
        </T>
      </View>

      {/* Proportional allocation bar (only when gross volume exists) */}
      {grossTotal > 0 ? (
        <View style={styles.allocWrap}>
          <View style={styles.allocTrack} accessibilityRole="summary">
            <View style={[styles.allocSeg, { flex: Math.max(0.01, readyNet), backgroundColor: md3.primary }]} />
            <View style={[styles.allocSeg, { flex: Math.max(0.01, totalDeductions), backgroundColor: hh24Brand.amber }]} />
            {holdNet > 0 ? (
              <View style={[styles.allocSeg, { flex: Math.max(0.01, holdNet), backgroundColor: colors.bad }]} />
            ) : null}
          </View>
          <Row gap={16} style={styles.wrapRow}>
            <Row gap={6}>
              <View style={[styles.dot, { backgroundColor: md3.primary }]} />
              <T size={11.5} color={md3.onSurfaceVariant}>
                {tx('Net ready')}
              </T>
            </Row>
            <Row gap={6}>
              <View style={[styles.dot, { backgroundColor: hh24Brand.amber }]} />
              <T size={11.5} color={md3.onSurfaceVariant} style={styles.tabular}>
                {`${tx('Fees & tax')} ${inr(totalDeductions)}`}
              </T>
            </Row>
            {holdNet > 0 ? (
              <Row gap={6}>
                <View style={[styles.dot, { backgroundColor: colors.bad }]} />
                <T size={11.5} color={md3.onSurfaceVariant}>
                  {tx('On hold')}
                </T>
              </Row>
            ) : null}
          </Row>
        </View>
      ) : null}

      {/* Hairline-divided 3-column summary */}
      <View style={styles.heroStats}>
        <View style={styles.heroStatCell}>
          <T size={12} color={md3.onSurfaceVariant} numberOfLines={1}>
            {tx('Gross total')}
          </T>
          <T size={16} weight={600} color={md3.onSurface} style={styles.tabular} numberOfLines={1}>
            {inr(grossTotal)}
          </T>
        </View>
        <View style={[styles.heroStatCell, styles.colDivider]}>
          <T size={12} color={md3.onSurfaceVariant} numberOfLines={1}>
            {tx('On hold')}
          </T>
          <T
            size={16}
            weight={600}
            color={holdNet > 0 ? colors.bad : md3.onSurface}
            style={styles.tabular}
            numberOfLines={1}>
            {inr(holdNet)}
          </T>
        </View>
        <View style={[styles.heroStatCell, styles.colDivider]}>
          <T size={12} color={md3.onSurfaceVariant} numberOfLines={1}>
            {tx('COD fee due')}
          </T>
          <T
            size={16}
            weight={600}
            color={codBalance > 0 ? colors.amber : md3.onSurface}
            style={styles.tabular}
            numberOfLines={1}>
            {inr(codBalance)}
          </T>
        </View>
      </View>
    </View>
  );

  // Actionable dues (only shown when applicable)
  const dueCards = (
    <>
      {codBalance > 0 ? (
        <View style={styles.card}>
          <Row gap={12} style={styles.topAlign}>
            <View style={styles.warnIconBox}>
              <Banknote size={17} color={colors.amber} strokeWidth={1.8} />
            </View>
            <View style={styles.fill}>
              <T size={14} weight={600} color={md3.onSurface} style={styles.tabular}>
                {tx('COD platform fee due: {{amount}}', { amount: inr(codBalance) })}
              </T>
              <T size={12.5} color={md3.onSurfaceVariant}>
                {tx('Pay now or auto-deduct from next online payout.')}
              </T>
            </View>
            <Pressable
              onPress={() => setConfirmPay(prev => !prev)}
              accessibilityRole="button"
              style={({ pressed }) => [styles.smallOutlineBtn, pressed && styles.pressed]}>
              <T size={12.5} weight={600} color={md3.primary}>
                {confirmPay ? tx('Cancel') : tx('Pay')}
              </T>
            </Pressable>
          </Row>
          {confirmPay ? (
            <Pressable
              onPress={() => {
                setConfirmPay(false);
                set(() => ({ codFeeBalance: 0 }));
                notify(tx('Demo build: COD fee balance marked paid'));
              }}
              accessibilityRole="button"
              style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}>
              <T size={13.5} weight={600} color={md3.onPrimary} style={styles.tabular}>
                {tx('Confirm payment of {{amount}}', { amount: inr(codBalance) })}
              </T>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {plan && plan.monthlyFee > 0 ? (
        <View style={styles.card}>
          <Row gap={12}>
            <View style={styles.softIconBox}>
              <Receipt size={17} color={md3.onSurfaceVariant} strokeWidth={1.8} />
            </View>
            <View style={styles.fill}>
              <T size={14} weight={600} color={md3.onSurface} style={styles.tabular}>
                {tx('{{plan}} plan bill: {{amount}}', { plan: tx(plan.title), amount: inr(plan.monthlyFee) })}
              </T>
              <T size={12.5} color={md3.onSurfaceVariant}>
                {tx('Monthly subscription due on 1 Jan 2027')}
              </T>
            </View>
            <Pressable
              onPress={() => router.push('/plan')}
              accessibilityRole="button"
              style={({ pressed }) => [styles.smallTonalBtn, pressed && styles.pressed]}>
              <T size={12.5} weight={600} color={md3.primary}>
                {tx('Manage')}
              </T>
            </Pressable>
          </Row>
        </View>
      ) : null}
    </>
  );

  // Calm deduction rates side/footer card (matches sample dot style from Practice Insights)
  const ratesCard = (
    <View style={styles.card}>
      <Row gap={8}>
        <Receipt size={16} color={md3.onSurfaceVariant} strokeWidth={1.8} />
        <T size={14} weight={600} color={md3.onSurface} style={styles.fill}>
          {tx('Deduction rates')}
        </T>
        <Row gap={6}>
          <View style={styles.sampleDot} />
          <T size={11.5} color={md3.onSurfaceVariant}>
            {tx('Sample rates')}
          </T>
        </Row>
      </Row>
      <View style={styles.ratesGrid}>
        {[
          { k: tx('Platform fee'), v: `${RATES.fee * 100}%` },
          { k: tx('GST on fee'), v: `${RATES.gstOnFee * 100}%` },
          { k: tx('TDS (194-O)'), v: `${RATES.tds * 100}%` },
          { k: tx('TCS (goods)'), v: `${RATES.tcs * 100}%` },
        ].map((r, idx) => (
          <View key={r.k} style={[styles.rateRow, idx > 0 && styles.rowDivider]}>
            <T size={12.5} color={md3.onSurfaceVariant} style={styles.fill}>
              {r.k}
            </T>
            <T size={13} weight={600} color={md3.onSurface} style={styles.tabular}>
              {r.v}
            </T>
          </View>
        ))}
      </View>
    </View>
  );

  const visibleLines = tab === 'hold' ? holdLines : allLines;
  const ledgerContent = (
    <View style={styles.stack}>
      {tab === 'hold' && holdLines.length > 0 ? (
        <View style={styles.holdBanner}>
          <ShieldCheck size={16} color={colors.bad} strokeWidth={1.8} />
          <T size={12.5} color={md3.onSurface} style={styles.fill}>
            {tx('Disputed payouts release after review. Share proof in Reviews.')}
          </T>
          <Pressable onPress={handleOpenDisputes} accessibilityRole="button" hitSlop={8}>
            <T size={12.5} weight={600} color={md3.primary}>
              {tx('Disputes')}
            </T>
          </Pressable>
        </View>
      ) : null}

      {visibleLines.length > 0 ? (
        <View style={styles.listCard}>
          <Row gap={8} style={styles.listHeader}>
            <T size={15} weight={600} color={md3.onSurface} style={styles.fill} accessibilityRole="header">
              {tab === 'hold' ? tx('Disputed holds') : tx('Settlements')}
            </T>
            <T size={12} color={md3.onSurfaceVariant} style={styles.tabular}>
              {`${visibleLines.length} ${tx(visibleLines.length === 1 ? 'item' : 'items')}`}
            </T>
          </Row>
          {visibleLines.map((item, idx) => (
            <SettlementRow
              key={item.id}
              item={item}
              first={idx === 0}
              expanded={expandedId === item.id}
              onToggle={handleToggle}
              onOpenBooking={handleOpenBooking}
              onOpenDisputes={handleOpenDisputes}
            />
          ))}
        </View>
      ) : (
        <View style={styles.emptyCard}>
          <View style={styles.emptyIconBox}>
            {tab === 'hold' ? (
              <CheckCircle2 size={22} color={colors.good} strokeWidth={1.8} />
            ) : (
              <WalletIcon size={22} color={md3.primary} strokeWidth={1.8} />
            )}
          </View>
          <T size={15} weight={600} color={md3.onSurface} style={styles.centerText}>
            {tab === 'hold' ? tx('No disputes on hold') : tx('No completed settlements yet')}
          </T>
          <T size={13} color={md3.onSurfaceVariant} style={styles.centerText}>
            {tab === 'hold'
              ? tx('All eligible payouts are clear.')
              : tx('Finish a booking to see its fee breakdown here.')}
          </T>
          {tab === 'ledger' ? (
            <Pressable
              onPress={() => router.push('/bookings')}
              accessibilityRole="button"
              style={({ pressed }) => [styles.smallTonalBtn, pressed && styles.pressed]}>
              <T size={13} weight={600} color={md3.primary}>
                {tx('View bookings')}
              </T>
            </Pressable>
          ) : null}
        </View>
      )}
    </View>
  );

  const batchesContent = (
    <View style={styles.stack}>
      {batches.length > 0 ? (
        <View style={styles.listCard}>
          <Row gap={8} style={styles.listHeader}>
            <View style={styles.fill}>
              <T size={15} weight={600} color={md3.onSurface} accessibilityRole="header">
                {tx('Payout batches')}
              </T>
              <T size={12} color={md3.onSurfaceVariant}>
                {tx('T+2 bank settlement cycle')}
              </T>
            </View>
            <View style={styles.batchTotalBox}>
              <T size={11.5} color={md3.onSurfaceVariant}>
                {tx('Total paid')}
              </T>
              <T size={14} weight={600} color={colors.good} style={styles.tabular}>
                {inr(paidBatchTotal)}
              </T>
            </View>
          </Row>
          {batches.map((batch, idx) => (
            <BatchRow key={batch.id} batch={batch} first={idx === 0} />
          ))}
        </View>
      ) : (
        <View style={styles.emptyCard}>
          <View style={styles.emptyIconBox}>
            <Landmark size={22} color={md3.primary} strokeWidth={1.8} />
          </View>
          <T size={15} weight={600} color={md3.onSurface}>
            {tx('No payout batches yet')}
          </T>
          <T size={13} color={md3.onSurfaceVariant} style={styles.centerText}>
            {tx('Cleared orders are settled to your bank every T+2 business days.')}
          </T>
        </View>
      )}
      <Row gap={8} style={styles.demoNoteRow}>
        <View style={styles.sampleDot} />
        <T size={12} color={md3.onSurfaceVariant}>
          {tx('Demo build: sample UTR references shown.')}
        </T>
      </Row>
    </View>
  );

  const downloadsContent = (
    <View style={styles.stack}>
      <View style={styles.listCard}>
        <Row gap={8} style={styles.listHeader}>
          <T size={15} weight={600} color={md3.onSurface} style={styles.fill} accessibilityRole="header">
            {tx('Tax certificates & statements')}
          </T>
        </Row>
        {downloads.map((d, idx) => (
          <Pressable
            key={d.id}
            onPress={() =>
              notify(tx('Demo build: {{title}} download starts with live backend', { title: tx(d.title) }))
            }
            accessibilityRole="button"
            style={({ pressed }) => [styles.downloadRow, idx > 0 && styles.rowDivider, pressed && styles.rowPressed]}>
            <View style={styles.softIconBox}>
              <FileText size={16} color={md3.onSurfaceVariant} strokeWidth={1.8} />
            </View>
            <View style={styles.fill}>
              <T size={14} weight={500} color={md3.onSurface}>
                {tx(d.title)}
              </T>
              <T size={12} color={md3.onSurfaceVariant}>
                {`${tx(d.text)} · ${d.format}`}
              </T>
            </View>
            <Download size={17} color={md3.primary} strokeWidth={1.9} />
          </Pressable>
        ))}
      </View>

      <Pressable
        onPress={() => router.push('/bank-tax')}
        accessibilityRole="button"
        style={({ pressed }) => [styles.card, styles.bankLinkCard, pressed && styles.pressed]}>
        <View style={styles.softIconBox}>
          <Landmark size={16} color={md3.onSurfaceVariant} strokeWidth={1.8} />
        </View>
        <View style={styles.fill}>
          <T size={14} weight={600} color={md3.onSurface}>
            {tx('Bank & tax details')}
          </T>
          <T size={12} color={md3.onSurfaceVariant} style={styles.tabular}>
            {maskedBank
              ? tx('Payout account {{acct}} · PAN & GSTIN', { acct: maskedBank })
              : tx('Add bank account, PAN and GSTIN for payouts')}
          </T>
        </View>
        <ChevronRight size={17} color={md3.onSurfaceVariant} strokeWidth={1.8} />
      </Pressable>
    </View>
  );

  // Underline tabs bar (shared visual language with Practice Insights)
  const tabsBar = (
    <View style={styles.underlineBar} accessibilityRole="tablist">
      {tabs.map(item => {
        const active = tab === item.id;
        return (
          <Pressable
            key={item.id}
            onPress={() => setTab(item.id)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            style={styles.underlineTab}>
            <Row gap={4} style={styles.tabLabelRow}>
              <T size={14} weight={active ? 600 : 400} color={active ? md3.primary : md3.onSurfaceVariant}>
                {item.label}
              </T>
              {item.count ? (
                <T size={12} weight={600} color={colors.bad} style={styles.tabular}>
                  {String(item.count)}
                </T>
              ) : null}
            </Row>
            {active ? <View style={styles.underlineIndicator} /> : null}
          </Pressable>
        );
      })}
    </View>
  );

  return (
    <View style={styles.page}>
      {isCompact ? (
        <>
          <PageBar />
          <View style={[styles.topBar, { paddingTop: Math.max(insets.top, 8) + 4 }]}>
            <NavbarBgPattern />
            <View style={[wrapStyle, styles.topBarLayer]}>
              <Row gap={12} style={styles.topRow}>
                <View style={styles.fill}>
                  <T size={20} weight={600} color={md3.onSurface} accessibilityRole="header" numberOfLines={1}>
                    {tx('Wallet and payouts')}
                  </T>
                  <T size={12.5} color={md3.onSurfaceVariant} numberOfLines={1}>
                    {plan ? `${tx(plan.title)} · ${tx('T+2 payouts')}` : tx('Commission only · T+2 payouts')}
                  </T>
                </View>
                <Pressable
                  onPress={() => router.push('/plan')}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.planBtn, pressed && styles.pressed]}>
                  <T size={12.5} weight={600} color={md3.onSurface}>
                    {tx('Plan')}
                  </T>
                </Pressable>
              </Row>
              {tabsBar}
            </View>
          </View>
        </>
      ) : (
        <>
          <PartnerTabHeader
            title={tx('Wallet and payouts')}
            subtitle={plan ? `${tx(plan.title)} · ${tx('T+2 payouts')}` : tx('Commission only · T+2 payouts')}>
            <Pressable
              onPress={() => router.push('/plan')}
              accessibilityRole="button"
              style={({ pressed }) => [styles.planBtn, pressed && styles.pressed]}>
              <T size={12.5} weight={600} color={md3.onSurface}>
                {tx('Plan')}
              </T>
            </Pressable>
          </PartnerTabHeader>
          <View style={styles.deskTabStrip}>
            <View style={wrapStyle}>{tabsBar}</View>
          </View>
        </>
      )}

      <ScrollView
        style={styles.fill}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: isCompact ? Math.max(insets.bottom, 16) + 92 : 48 },
        ]}
        contentInsetAdjustmentBehavior="automatic"
        showsVerticalScrollIndicator={false}>
        <View style={[wrapStyle, styles.stack]}>
          {isExpanded ? (
            <View style={styles.deskGrid}>
              <View style={styles.deskMain}>
                {tab === 'ledger' || tab === 'hold' ? ledgerContent : null}
                {tab === 'batches' ? batchesContent : null}
                {tab === 'downloads' ? downloadsContent : null}
              </View>
              <View style={styles.deskSide}>
                {balanceCard}
                {dueCards}
                {ratesCard}
              </View>
            </View>
          ) : (
            <>
              {balanceCard}
              {tab === 'ledger' ? dueCards : null}
              {tab === 'ledger' || tab === 'hold' ? ledgerContent : null}
              {tab === 'batches' ? batchesContent : null}
              {tab === 'downloads' ? downloadsContent : null}
              {tab === 'ledger' || tab === 'hold' ? ratesCard : null}
            </>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = themed(() => ({
  fill: { flex: 1, minWidth: 0 },
  fullW: { width: '100%' },
  deskWrap: { width: '100%', maxWidth: md3Breakpoints.maxContentWidth, alignSelf: 'center' },
  topAlign: { alignItems: 'flex-start' },
  wrapRow: { flexWrap: 'wrap', alignItems: 'center' },
  tabular: { fontVariant: ['tabular-nums'] },
  centerText: { textAlign: 'center' },
  pressed: { opacity: 0.8 },
  rowPressed: { backgroundColor: md3.surfaceContainerLow },
  page: { flex: 1, backgroundColor: md3.surface },

  // Header & underline tabs
  topBar: {
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: md3.surfaceContainerLowest,
    borderBottomWidth: 1,
    borderBottomColor: md3.outlineVariant,
    paddingHorizontal: md3Space.md,
  },
  topBarLayer: { zIndex: 1 },
  topRow: { alignItems: 'center', minHeight: 52 },
  deskTabStrip: {
    backgroundColor: md3.surfaceContainerLowest,
    borderBottomWidth: 1,
    borderBottomColor: md3.outlineVariant,
    paddingHorizontal: md3Space.md,
  },
  planBtn: {
    minHeight: 36,
    paddingHorizontal: md3Space.md,
    borderRadius: md3Shape.full,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: md3.outlineVariant,
    backgroundColor: md3.surfaceContainerLowest,
    alignItems: 'center',
    justifyContent: 'center',
  },
  underlineBar: {
    flexDirection: 'row',
    gap: md3Space.xl,
    marginTop: 4,
  },
  underlineTab: {
    paddingVertical: md3Space.sm,
    position: 'relative',
  },
  tabLabelRow: { alignItems: 'center' },
  underlineIndicator: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 2,
    borderTopLeftRadius: 2,
    borderTopRightRadius: 2,
    backgroundColor: md3.primary,
  },

  // Main layout
  scrollContent: {
    paddingHorizontal: md3Space.md,
    paddingTop: md3Space.md,
    flexGrow: 1,
  },
  stack: { gap: md3Space.md },
  deskGrid: { flexDirection: 'row', gap: md3Space.md, alignItems: 'flex-start' },
  deskMain: { flex: 1.4, minWidth: 0, gap: md3Space.md },
  deskSide: { flex: 1, minWidth: 0, gap: md3Space.md },

  // Locked manager state
  lockedWrap: { padding: md3Space.md },
  lockedCopy: { marginTop: 4 },
  outlineBtn: {
    minHeight: 44,
    paddingHorizontal: md3Space.md,
    borderRadius: md3Shape.full,
    borderWidth: 1,
    borderColor: md3.outlineVariant,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Hero Payout Balance Card
  heroCard: {
    backgroundColor: md3.surfaceContainerLowest,
    borderRadius: md3Shape.largeIncreased,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: md3.outlineVariant,
    padding: md3Space.lg,
    gap: md3Space.md,
    ...md3Elevation.level1,
  },
  heroTopRow: { alignItems: 'center' },
  heroIconBox: {
    width: 32,
    height: 32,
    borderRadius: md3Shape.small,
    borderCurve: 'continuous',
    backgroundColor: md3.primaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bankChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 32,
    paddingHorizontal: md3Space.sm,
    borderRadius: md3Shape.full,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: md3.outlineVariant,
    backgroundColor: md3.surfaceContainerLow,
  },
  heroFigureBlock: { gap: 4 },
  heroAmtRow: { alignItems: 'center', flexWrap: 'wrap' },
  cycleTag: {
    backgroundColor: md3.surfaceContainerLow,
    paddingHorizontal: md3Space.xs,
    paddingVertical: 2,
    borderRadius: md3Shape.full,
  },
  allocWrap: { gap: md3Space.xs },
  allocTrack: {
    flexDirection: 'row',
    height: 8,
    gap: 2,
    borderRadius: md3Shape.full,
    overflow: 'hidden',
    backgroundColor: md3.surfaceContainerHigh,
  },
  allocSeg: { height: '100%', borderRadius: 4 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  heroStats: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: md3.outlineVariant,
    paddingTop: md3Space.sm,
  },
  heroStatCell: {
    flex: 1,
    minWidth: 0,
    gap: 2,
    paddingHorizontal: md3Space.xs,
  },
  colDivider: {
    borderLeftWidth: 1,
    borderLeftColor: md3.outlineVariant,
  },

  // Generic hairline cards & buttons
  card: {
    backgroundColor: md3.surfaceContainerLowest,
    borderRadius: md3Shape.large,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: md3.outlineVariant,
    padding: md3Space.md,
    gap: md3Space.sm,
  },
  bankLinkCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: md3Space.sm,
  },
  warnIconBox: {
    width: 36,
    height: 36,
    borderRadius: md3Shape.small,
    borderCurve: 'continuous',
    backgroundColor: colors.amberTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  softIconBox: {
    width: 36,
    height: 36,
    borderRadius: md3Shape.small,
    borderCurve: 'continuous',
    backgroundColor: md3.surfaceContainerLow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  smallOutlineBtn: {
    minHeight: 36,
    paddingHorizontal: md3Space.md,
    borderRadius: md3Shape.full,
    borderWidth: 1,
    borderColor: md3.outlineVariant,
    alignItems: 'center',
    justifyContent: 'center',
  },
  smallTonalBtn: {
    minHeight: 36,
    paddingHorizontal: md3Space.md,
    borderRadius: md3Shape.full,
    backgroundColor: md3.primaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtn: {
    minHeight: 44,
    paddingHorizontal: md3Space.md,
    borderRadius: md3Shape.full,
    backgroundColor: md3.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusPill: {
    paddingHorizontal: md3Space.xs,
    paddingVertical: 2,
    borderRadius: md3Shape.full,
    borderCurve: 'continuous',
  },

  // Deduction rates
  sampleDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: hh24Brand.amber,
  },
  ratesGrid: {
    borderTopWidth: 1,
    borderTopColor: md3.outlineVariant,
    marginHorizontal: -md3Space.md,
    marginBottom: -md3Space.xs,
  },
  rateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: md3Space.md,
    paddingVertical: 10,
  },

  // Ledger, Batches, Downloads Lists
  listCard: {
    backgroundColor: md3.surfaceContainerLowest,
    borderRadius: md3Shape.large,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: md3.outlineVariant,
    overflow: 'hidden',
  },
  listHeader: {
    alignItems: 'center',
    paddingHorizontal: md3Space.md,
    paddingVertical: md3Space.sm,
    borderBottomWidth: 1,
    borderBottomColor: md3.outlineVariant,
  },
  rowDivider: { borderTopWidth: 1, borderTopColor: md3.outlineVariant },
  ledgerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: md3Space.sm,
    paddingHorizontal: md3Space.md,
    paddingVertical: md3Space.sm,
    minHeight: 68,
  },
  metaRow: { alignItems: 'center', flexWrap: 'wrap' },
  ledgerRight: { alignItems: 'flex-end', gap: 4 },
  ledgerAmtRow: { alignItems: 'center' },
  chevronUp: { transform: [{ rotate: '180deg' }] },

  // Expanded Fee Waterfall Panel
  breakdownPanel: {
    backgroundColor: md3.surfaceContainerLow,
    borderTopWidth: 1,
    borderTopColor: md3.outlineVariant,
    paddingHorizontal: md3Space.md,
    paddingVertical: md3Space.sm,
    gap: md3Space.sm,
  },
  breakdownList: { gap: 6 },
  breakdownDivider: {
    borderTopWidth: 1,
    borderTopColor: md3.outlineVariant,
    marginVertical: 2,
  },
  breakdownActions: { alignItems: 'center', flexWrap: 'wrap' },
  actionGhost: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 36,
    paddingHorizontal: md3Space.sm,
    borderRadius: md3Shape.full,
    backgroundColor: md3.primaryContainer,
  },
  actionDanger: {
    minHeight: 36,
    paddingHorizontal: md3Space.sm,
    borderRadius: md3Shape.full,
    backgroundColor: colors.redTint,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Batches
  batchRow: {
    paddingHorizontal: md3Space.md,
    paddingVertical: md3Space.sm,
    gap: md3Space.xs,
  },
  batchTop: { alignItems: 'center' },
  batchRight: { alignItems: 'flex-end', gap: 4 },
  batchTotalBox: { alignItems: 'flex-end' },
  utrStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: md3Space.xs,
    backgroundColor: md3.surfaceContainerLow,
    borderRadius: md3Shape.small,
    paddingHorizontal: md3Space.sm,
    minHeight: 36,
  },
  demoNoteRow: { alignItems: 'center', paddingHorizontal: 4 },

  // Downloads
  downloadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: md3Space.sm,
    paddingHorizontal: md3Space.md,
    paddingVertical: md3Space.sm,
    minHeight: 64,
  },

  // Holds banner & Empty states
  holdBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: md3Space.xs,
    backgroundColor: colors.redTint,
    borderRadius: md3Shape.medium,
    borderCurve: 'continuous',
    paddingHorizontal: md3Space.sm,
    paddingVertical: md3Space.sm,
  },
  emptyCard: {
    backgroundColor: md3.surfaceContainerLowest,
    borderRadius: md3Shape.large,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: md3.outlineVariant,
    paddingVertical: md3Space.xl,
    paddingHorizontal: md3Space.lg,
    alignItems: 'center',
    gap: md3Space.xs,
  },
  emptyIconBox: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: md3.surfaceContainerLow,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
}));
