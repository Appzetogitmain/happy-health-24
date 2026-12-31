import React, { useState } from 'react';
import { Image, Pressable, ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { languages, useTx } from '@shared/i18n';
import { colors, isDark, radius, space, themed } from '@shared/theme';
import { serviceImages, type ServiceImageName } from '@shared/images';
import { Button, Divider, Field, Note, Row, Section, SectionTitle, ServiceImage, T, Tag, Toggle } from '@shared/components/ui';
import { Bar, Card, Choices, Face, IconBox, Item, KV } from '@shared/components/blocks';
import { PageBar } from '@shared/components/PageBar';
import { notify } from '@shared/components/Toast';
import { isMobileApiConfigured, logoutMobileSession } from '@core/api';
import { removeAndUnregisterFcmToken } from '@core/firebase';
import { inr } from '@core/rules';
import {
  AlertTriangle,
  ArrowLeft,
  BadgeCheck,
  Bell,
  Building2,
  CalendarClock,
  ChartColumn,
  ChevronRight,
  FileCheck,
  GitBranch,
  Headphones,
  KeyRound,
  Landmark,
  Languages,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Moon,
  Pencil,
  Phone,
  Plus,
  Power,
  RefreshCw,
  ShieldCheck,
  Sliders,
  Smartphone,
  Star,
  Store,
  Sun,
  Trash2,
  Truck,
  TypeIcon,
  Upload,
  Users,
  WalletIcon,
} from '../../components/icons';
import {
  complianceSummary,
  DashboardContent,
  formatPhoneDisplay,
  PartnerScreen,
  PartnerTabHeader,
  useIsDesktop,
} from '../../components/PartnerUI';
import { M3Button, M3Card, M3ListRow, M3SegmentedButtons } from '../../components/MD3';
import { hh24Brand, md3, md3Shape, md3Space } from '../../theme/md3';
import { categories } from '../../categories/registry';
import { PARTNER_PLANS } from '../../engines/money';
import { digitsOnly, MAX_SLOT_MINUTES, MIN_SLOT_MINUTES } from '../../engines/checks';
import { initial, listingHidden, openDisputesCount, useStore, type ThemeChoice } from '../../lib/store';

// ---------------------------------------------------------------- elder-friendly account row

type RowTone = 'blue' | 'aqua' | 'amber' | 'coral' | 'green' | 'slate';

const rowToneColors = (tone: RowTone, dark: boolean) => {
  if (dark) {
    return {
      blue: { bg: 'rgba(110, 195, 222, 0.16)', fg: '#7AC8DF' },
      aqua: { bg: 'rgba(94, 196, 188, 0.16)', fg: '#5EC4BC' },
      amber: { bg: 'rgba(242, 182, 93, 0.16)', fg: '#F4C36E' },
      coral: { bg: 'rgba(255, 128, 111, 0.16)', fg: '#FF9A8C' },
      green: { bg: 'rgba(99, 209, 147, 0.16)', fg: '#63D193' },
      slate: { bg: 'rgba(163, 178, 191, 0.14)', fg: '#A3B2BF' },
    }[tone];
  }
  return {
    blue: { bg: '#DCEEF4', fg: '#176B87' },
    aqua: { bg: '#E4F3F2', fg: '#0E6B64' },
    amber: { bg: '#FDF0DA', fg: '#8A5300' },
    coral: { bg: '#FFECE9', fg: '#C62828' },
    green: { bg: '#E3F4EA', fg: '#0A7A43' },
    slate: { bg: '#EDF2F6', fg: '#485A69' },
  }[tone];
};

function AccountRow({
  image,
  icon: Icon,
  tone = 'blue',
  title,
  subtitle,
  badge,
  badgeTone = 'info',
  right,
  onPress,
  divider = true,
}: {
  image?: ServiceImageName;
  icon?: React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
  tone?: RowTone;
  title: string;
  subtitle?: string;
  badge?: string;
  badgeTone?: 'ok' | 'warn' | 'bad' | 'info';
  right?: React.ReactNode;
  onPress?: () => void;
  divider?: boolean;
}) {
  const dark = isDark();
  const ic = rowToneColors(tone, dark);
  const badgeStyle =
    badgeTone === 'bad'
      ? { bg: dark ? '#5C221B' : hh24Brand.coralSoft, fg: dark ? '#FFDAD5' : '#9A2E20' }
      : badgeTone === 'warn'
      ? { bg: dark ? '#4B3412' : hh24Brand.amberSoft, fg: dark ? '#FFE2B0' : '#8A5300' }
      : badgeTone === 'ok'
      ? { bg: dark ? '#0D2928' : hh24Brand.aquaSoft, fg: dark ? '#C8ECE9' : '#0E5E58' }
      : { bg: md3.primaryContainer, fg: md3.onPrimaryContainer };

  const content = (
    <>
      <Row gap={12} style={styles.accRowInner}>
        {image ? (
          <Image
            source={serviceImages[image].source}
            style={styles.accRowIconImg}
            resizeMode="contain"
            accessibilityIgnoresInvertColors
          />
        ) : Icon ? (
          <View style={[styles.accRowIconTile, { backgroundColor: ic.bg }]}>
            <Icon size={19} color={ic.fg} strokeWidth={2.1} />
          </View>
        ) : null}
        <View style={styles.fill}>
          <T size={15} weight={600} color={md3.onSurface} numberOfLines={2}>
            {title}
          </T>
        </View>
        {badge ? (
          <View style={[styles.accRowBadge, { backgroundColor: badgeStyle.bg }]}>
            <T size={11.5} weight={700} color={badgeStyle.fg} maxFontSizeMultiplier={1.1}>
              {badge}
            </T>
          </View>
        ) : subtitle ? (
          <T size={13} weight={500} color={md3.onSurfaceVariant} numberOfLines={1} style={styles.accRowValue}>
            {subtitle}
          </T>
        ) : null}
        {right ?? (onPress ? <ChevronRight size={18} color={md3.outline} strokeWidth={2} /> : null)}
      </Row>
      {divider ? <View style={styles.accRowDivider} /> : null}
    </>
  );

  if (!onPress) {
    return <View style={styles.accRow}>{content}</View>;
  }
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={subtitle ? `${title}, ${subtitle}` : title}
      style={({ pressed }) => [styles.accRow, pressed && styles.accRowPressed]}>
      {content}
    </Pressable>
  );
}

// ---------------------------------------------------------------- Account tab

export function Account() {
  const { state, set } = useStore();
  const tx = useTx();
  const insets = useSafeAreaInsets();
  const desktop = useIsDesktop();
  const dark = isDark();
  const c = state.category ? categories[state.category] : undefined;
  const hidden = listingHidden(state);
  const online = state.online !== false;
  const comp = c ? complianceSummary(c.docs, state.docs) : { ok: 0, valid: 0, total: 0, expired: 0, soon: 0, missing: 0 };
  const activeServices = state.services.filter(s => s.on).length;
  const language = languages.find(l => l.code === (state.language ?? 'en'));
  const textScale = state.textScale ?? 1;
  const theme = state.theme ?? 'phone';
  const isOwner = (state.role ?? 'owner') === 'owner';
  const plan = PARTNER_PLANS.find(p => p.id === (state.plan ?? 'commission'));
  const notif = state.notifications ?? { whatsapp: true, orderAlerts: true, expiryReminders: true, payoutAlerts: true };
  const activeBranch = (state.branches ?? []).find(b => b.id === state.activeBranchId);
  const openDisputes = openDisputesCount(state);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const scaleKey: 'sm' | 'md' | 'lg' = textScale >= 1.2 ? 'lg' : textScale >= 1.1 ? 'md' : 'sm';
  const scaleMap = { sm: 1, md: 1.12, lg: 1.24 } as const;
  const wrapStyle = desktop ? styles.accDeskWrap : styles.accFullW;

  const complianceBadge: { text: string; tone: 'ok' | 'warn' | 'bad' | 'info' } = hidden
    ? { text: tx('Fix now'), tone: 'bad' }
    : comp.soon > 0
    ? { text: tx('{{n}} expiring', { n: comp.soon }), tone: 'warn' }
    : comp.valid === comp.total && comp.total > 0
    ? { text: tx('All valid'), tone: 'ok' }
    : { text: `${comp.valid}/${comp.total}`, tone: 'info' };

  const ownerLabel = state.business?.name ?? (c ? tx(c.title) : tx('Partner'));

  const renderToggleRight = (label: string, on: boolean, onChange: (val: boolean) => void) => (
    <Row gap={8}>
      <T size={12} weight={600} color={on ? colors.good : md3.onSurfaceVariant}>
        {on ? tx('On') : tx('Off')}
      </T>
      <Toggle label={label} on={on} onChange={onChange} />
    </Row>
  );

  const phoneText = state.phone ? `+91 ${formatPhoneDisplay(state.phone)}` : tx('Tap to edit profile');

  return (
    <View style={styles.mdPage}>
      <PageBar />

      <ScrollView
        contentContainerStyle={[
          styles.accScroll,
          { paddingTop: Math.max(insets.top, 12) + 4 },
        ]}
        contentInsetAdjustmentBehavior="automatic"
        showsVerticalScrollIndicator={false}>
        <View style={[wrapStyle, styles.accStack]}>
          {/* Minimal airy top bar (blends into background, matches reference) */}
          <Row style={styles.profTopBar}>
            <Pressable
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/today'))}
              accessibilityRole="button"
              accessibilityLabel={tx('Back')}
              style={({ pressed }) => [styles.profCircleBtn, pressed && styles.pressed]}>
              <ArrowLeft size={20} color={md3.onSurface} strokeWidth={2} />
            </Pressable>
            <T size={18} weight={600} color={md3.onSurface} accessibilityRole="header" style={styles.profTopTitle}>
              {tx('Profile')}
            </T>
            <Pressable
              onPress={() => router.push('/language')}
              accessibilityRole="button"
              accessibilityLabel={tx('Change language')}
              style={({ pressed }) => [styles.profCircleBtn, pressed && styles.pressed]}>
              <Languages size={19} color={md3.onSurface} strokeWidth={1.9} />
            </Pressable>
          </Row>

          {/* Elevated Trust Blue Profile Hero Card with integrated metrics */}
          <View style={styles.modHeroCard}>
            <View style={styles.modHeroArcLg} />
            <View style={styles.modHeroArcSm} />
            <Row gap={14} style={styles.modHeroTop}>
              <View style={styles.modAvatarRing}>
                {state.business?.photo ? (
                  <Image source={{ uri: state.business.photo }} style={styles.modAvatarImg} accessibilityLabel={ownerLabel} />
                ) : (
                  <Face name={state.business?.owner || state.business?.name || 'Partner'} box={58} round />
                )}
                <View style={[styles.modOnlineDot, { backgroundColor: online ? '#4ADE80' : '#94A3B8' }]} />
              </View>
              <View style={styles.fill}>
                <T size={19} weight={700} color={colors.white} numberOfLines={1}>
                  {state.business?.owner || ownerLabel}
                </T>
                {state.business?.owner ? (
                  <T size={12.5} weight={500} color={colors.onDeep} numberOfLines={1}>
                    {ownerLabel}
                  </T>
                ) : null}
                <T size={12} color={colors.onDeep} numberOfLines={1} style={[styles.tabular, styles.modHeroPhone]}>
                  {phoneText}
                </T>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={tx('Edit profile')}
                onPress={() => router.push('/business')}
                style={({ pressed }) => [styles.modEditPill, pressed && styles.pressed]}>
                <Pencil size={13} color={hh24Brand.trustBlue} strokeWidth={2.4} />
                <T size={12} weight={700} color={hh24Brand.trustBlue}>
                  {tx('Edit')}
                </T>
              </Pressable>
            </Row>

            <View style={styles.modHeroStats}>
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push('/choose-services')}
                style={({ pressed }) => [styles.modStatCell, pressed && styles.pressed]}>
                <T size={17} weight={700} color={colors.white} style={styles.tabular}>
                  {state.selectedCategories.length}
                </T>
                <T size={11} weight={500} color={colors.onDeep}>
                  {tx('Services')}
                </T>
              </Pressable>
              <View style={styles.modStatDivider} />
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push('/compliance')}
                style={({ pressed }) => [styles.modStatCell, pressed && styles.pressed]}>
                <T size={17} weight={700} color={hidden ? '#FFACA1' : colors.white} style={styles.tabular}>
                  {c ? `${comp.valid}/${comp.total}` : '—'}
                </T>
                <T size={11} weight={500} color={colors.onDeep}>
                  {tx('Licences')}
                </T>
              </Pressable>
              <View style={styles.modStatDivider} />
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push('/plan')}
                style={({ pressed }) => [styles.modStatCell, pressed && styles.pressed]}>
                <T size={14} weight={700} color={colors.white} numberOfLines={1}>
                  {plan ? tx(plan.title.split(' ')[0]!) : tx('Free')}
                </T>
                <T size={11} weight={500} color={colors.onDeep}>
                  {tx('Plan')}
                </T>
              </Pressable>
            </View>
          </View>

          {/* 2-up modern quick action tiles */}
          <Row gap={10}>
            <Pressable
              accessibilityRole="switch"
              accessibilityState={{ checked: online }}
              onPress={() => set(() => ({ online: !online }))}
              style={({ pressed }) => [
                styles.modQuickTile,
                online ? styles.modQuickOn : null,
                dark && styles.accCardDark,
                pressed && styles.statPressed,
              ]}>
              <View style={[styles.modQuickIcon, { backgroundColor: online ? '#0A7A43' : md3.outline }]}>
                <Power size={18} color={colors.white} strokeWidth={2.3} />
              </View>
              <View style={styles.fill}>
                <T size={13.5} weight={700} color={md3.onSurface} numberOfLines={1}>
                  {online ? tx('Online') : tx('Offline')}
                </T>
                <T size={11.5} color={md3.onSurfaceVariant} numberOfLines={2}>
                  {online ? tx('Accepting jobs') : tx('Tap to go live')}
                </T>
              </View>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              onPress={() => router.push('/support')}
              style={({ pressed }) => [styles.modQuickTile, dark && styles.accCardDark, pressed && styles.statPressed]}>
              <Image
                source={serviceImages.helpdesk.source}
                style={styles.modQuickImg}
                resizeMode="contain"
                accessibilityIgnoresInvertColors
              />
              <View style={styles.fill}>
                <T size={13.5} weight={700} color={md3.onSurface} numberOfLines={1}>
                  {tx('Help')}
                </T>
                <T size={11.5} color={md3.onSurfaceVariant} numberOfLines={2}>
                  {tx('24×7 Support')}
                </T>
              </View>
            </Pressable>
          </Row>

          {/* Signature Dark Partner Plan Feature Card */}
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/plan')}
            style={({ pressed }) => [styles.profBannerCard, pressed && styles.statPressed]}>
            <View style={styles.profBannerGlow} />
            <View style={styles.profBannerIcon}>
              <BadgeCheck size={26} color="#55B8B0" strokeWidth={2.2} />
            </View>
            <View style={styles.fill}>
              <T size={15.5} weight={700} color={colors.white} numberOfLines={1}>
                {plan ? tx(plan.title) : tx('HH24 Partner Plan')}
              </T>
              <T size={12} color="#CBD5E1" numberOfLines={2} style={styles.profBannerSub}>
                {tx('Lower fees, featured ads and faster payouts.')}
              </T>
            </View>
            <View style={styles.profBannerCta}>
              <T size={12} weight={700} color={colors.white}>
                {tx('View')}
              </T>
              <ChevronRight size={13} color={colors.white} strokeWidth={2.4} />
            </View>
          </Pressable>

          {/* Group 1: Work & Payouts */}
          <View style={styles.modGroupWrap}>
            <Row gap={6} style={styles.modGroupHead}>
              <View style={styles.modHeadDot} />
              <T size={13} weight={700} color={md3.primary}>
                {tx('Work and payouts')}
              </T>
            </Row>
            <View style={[styles.accGroupCard, dark && styles.accCardDark]}>
              <AccountRow
                image="package"
                title={tx('My services')}
                subtitle={tx('{{n}} selected', { n: state.selectedCategories.length })}
                onPress={() => router.push('/choose-services')}
              />
              {c ? (
                <AccountRow
                  image={c.image}
                  title={tx(c.servicesTitle)}
                  subtitle={`${activeServices}/${state.services.length}`}
                  onPress={() => router.push('/services')}
                />
              ) : null}
              {state.category === 'doctor' ? (
                <AccountRow
                  image="monitor"
                  title={tx('Schedule and leave')}
                  onPress={() => router.push('/schedule')}
                />
              ) : null}
              {state.category === 'ambulance' || state.category === 'hearse' ? (
                <AccountRow
                  image="ambulance"
                  title={tx('Fleet and papers')}
                  subtitle={`${(state.vehicles ?? []).length}`}
                  onPress={() => router.push('/fleet')}
                />
              ) : null}
              <AccountRow
                image="homevisit"
                title={tx(c?.staffTitle ?? 'Team and staff')}
                subtitle={`${state.staff.length}`}
                onPress={() => router.push('/staff')}
              />
              <AccountRow
                image="shield"
                title={tx('Licences and verification')}
                badge={complianceBadge.text}
                badgeTone={complianceBadge.tone}
                onPress={() => router.push('/compliance')}
              />
              <AccountRow
                image="locker"
                title={tx('Bank, PAN and GSTIN')}
                subtitle={
                  !isOwner
                    ? tx('Owner only')
                    : state.bank
                    ? `•••• ${state.bank.account.slice(-4)}`
                    : tx('Not added')
                }
                onPress={isOwner ? () => router.push('/bank-tax') : undefined}
                divider={false}
              />
            </View>
          </View>

          {/* Group 2: Growth & Safety */}
          <View style={styles.modGroupWrap}>
            <Row gap={6} style={styles.modGroupHead}>
              <View style={[styles.modHeadDot, { backgroundColor: hh24Brand.aqua }]} />
              <T size={13} weight={700} color={md3.primary}>
                {tx('Growth and safety')}
              </T>
            </Row>
            <View style={[styles.accGroupCard, dark && styles.accCardDark]}>
              <AccountRow
                image="doctors"
                title={tx('Branches and roles')}
                subtitle={activeBranch ? activeBranch.name : undefined}
                onPress={() => router.push('/branches')}
              />
              <AccountRow
                image="monitor"
                title={tx('Insights and earnings')}
                onPress={() => router.push('/insights')}
              />
              <AccountRow
                image="heart"
                title={tx('Promotions')}
                subtitle={`${(state.ads ?? []).length}`}
                onPress={() => router.push('/promotions')}
              />
              <AccountRow
                image="helpdesk"
                title={tx('Reviews and disputes')}
                badge={openDisputes > 0 ? tx('{{n}} open', { n: openDisputes }) : undefined}
                badgeTone="bad"
                onPress={() =>
                  openDisputes > 0
                    ? router.push({ pathname: '/reviews', params: { tab: 'disputes' } })
                    : router.push('/reviews')
                }
              />
              <AccountRow
                image="locker"
                title={tx('App PIN lock')}
                subtitle={state.appPin ? tx('On') : tx('Not set')}
                onPress={() => router.push('/pin')}
                divider={false}
              />
            </View>
          </View>

          {/* Group 3: Display, Alerts & Language */}
          <View style={styles.modGroupWrap}>
            <Row gap={6} style={styles.modGroupHead}>
              <View style={[styles.modHeadDot, { backgroundColor: hh24Brand.amber }]} />
              <T size={13} weight={700} color={md3.primary}>
                {tx('Display and alerts')}
              </T>
            </Row>
            <View style={[styles.accGroupCard, dark && styles.accCardDark]}>
              <AccountRow
                icon={Languages}
                tone="blue"
                title={tx('Language')}
                subtitle={language?.name ?? 'English'}
                onPress={() => router.push('/language')}
              />

              <View style={styles.accChoiceBlock}>
                <Row gap={12}>
                  <View style={[styles.accRowIconTile, { backgroundColor: rowToneColors('aqua', dark).bg }]}>
                    <TypeIcon size={19} color={rowToneColors('aqua', dark).fg} strokeWidth={2.1} />
                  </View>
                  <T size={15} weight={600} color={md3.onSurface}>
                    {tx('Text size')}
                  </T>
                </Row>
                <Row gap={8}>
                  {([
                    { id: 'sm', label: tx('Normal'), sample: 13 },
                    { id: 'md', label: tx('Large'), sample: 15.5 },
                    { id: 'lg', label: tx('Extra'), sample: 18 },
                  ] as const).map(opt => {
                    const active = scaleKey === opt.id;
                    return (
                      <Pressable
                        key={opt.id}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: active }}
                        onPress={() => set(() => ({ textScale: scaleMap[opt.id] }))}
                        style={({ pressed }) => [
                          styles.accBigChoice,
                          active && styles.accBigChoiceOn,
                          pressed && styles.pressed,
                        ]}>
                        <T size={opt.sample} weight={700} color={active ? md3.onPrimary : md3.onSurface}>
                          A
                        </T>
                        <T size={11.5} weight={600} color={active ? md3.onPrimary : md3.onSurfaceVariant} numberOfLines={1}>
                          {opt.label}
                        </T>
                      </Pressable>
                    );
                  })}
                </Row>
              </View>

              <View style={styles.accRowDivider} />

              <View style={styles.accChoiceBlock}>
                <Row gap={12}>
                  <View style={[styles.accRowIconTile, { backgroundColor: rowToneColors('amber', dark).bg }]}>
                    <Sun size={19} color={rowToneColors('amber', dark).fg} strokeWidth={2.1} />
                  </View>
                  <T size={15} weight={600} color={md3.onSurface}>
                    {tx('Screen look')}
                  </T>
                </Row>
                <Row gap={8}>
                  {([
                    { id: 'light', label: tx('Light'), Icon: Sun },
                    { id: 'dark', label: tx('Dark'), Icon: Moon },
                    { id: 'phone', label: tx('Auto'), Icon: Smartphone },
                  ] as const).map(opt => {
                    const active = theme === opt.id;
                    const OptIcon = opt.Icon;
                    return (
                      <Pressable
                        key={opt.id}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: active }}
                        onPress={() => set(() => ({ theme: opt.id }))}
                        style={({ pressed }) => [
                          styles.accBigChoice,
                          active && styles.accBigChoiceOn,
                          pressed && styles.pressed,
                        ]}>
                        <OptIcon size={16} color={active ? md3.onPrimary : md3.onSurface} strokeWidth={2.1} />
                        <T size={11.5} weight={600} color={active ? md3.onPrimary : md3.onSurfaceVariant} numberOfLines={1}>
                          {opt.label}
                        </T>
                      </Pressable>
                    );
                  })}
                </Row>
              </View>

              <View style={styles.accRowDivider} />

              <AccountRow
                icon={Sliders}
                tone="slate"
                title={tx('High contrast')}
                right={renderToggleRight(tx('High contrast'), !!state.contrast, contrast => set(() => ({ contrast })))}
              />
              <AccountRow
                image="clipboard"
                title={tx('New booking alerts')}
                right={renderToggleRight(
                  tx('Order alerts'),
                  notif.orderAlerts,
                  orderAlerts => set(() => ({ notifications: { ...notif, orderAlerts } })),
                )}
              />
              <AccountRow
                image="helpdesk"
                title={tx('WhatsApp updates')}
                right={renderToggleRight(
                  tx('WhatsApp updates'),
                  notif.whatsapp,
                  whatsapp => set(() => ({ notifications: { ...notif, whatsapp } })),
                )}
              />
              <AccountRow
                image="shield"
                title={tx('Licence reminders')}
                right={renderToggleRight(
                  tx('Licence expiry reminders'),
                  notif.expiryReminders,
                  expiryReminders => set(() => ({ notifications: { ...notif, expiryReminders } })),
                )}
                divider={false}
              />
            </View>
          </View>

          {/* Group 4: Account actions */}
          <View style={[styles.accGroupCard, dark && styles.accCardDark]}>
            <AccountRow
              icon={RefreshCw}
              tone="blue"
              title={tx('Switch service (demo)')}
              onPress={() => {
                set(() => ({ category: undefined, business: undefined, bank: undefined, submitted: false, approved: false, agreementAcceptedAt: undefined }));
                router.replace('/');
              }}
            />
            <AccountRow
              icon={LogOut}
              tone="coral"
              title={tx('Log out')}
              onPress={() => {
                // Remove FCM token and revoke session on the server before clearing local state.
                if (isMobileApiConfigured() && state.authToken) {
                  const authToken = state.authToken;
                  void removeAndUnregisterFcmToken('partner', authToken).finally(() => {
                    void logoutMobileSession(authToken).catch(() => {});
                  });
                } else {
                  void removeAndUnregisterFcmToken('partner');
                }
                set(() => ({
                  verified: false,
                  authToken: undefined,
                  accountId: undefined,
                  organizationId: undefined,
                  ...(isMobileApiConfigured()
                    ? {
                        activeBranchId: '',
                        phone: undefined,
                        business: undefined,
                        approved: false,
                        category: undefined,
                        selectedCategories: [],
                        bank: undefined,
                        submitted: false,
                        agreementAcceptedAt: undefined,
                      }
                    : {}),
                }));
                router.replace('/');
              }}
              divider={false}
            />
          </View>

          {confirmDelete ? (
            <View style={styles.accDeleteCard}>
              <Row gap={10}>
                <AlertTriangle size={20} color={md3.onErrorContainer} strokeWidth={2.2} />
                <T size={14.5} weight={700} color={md3.onErrorContainer} style={styles.fill}>
                  {tx('Delete account and demo data?')}
                </T>
              </Row>
              <T size={13} color={md3.onErrorContainer}>
                {tx('This clears your local demo data from this phone.')}
              </T>
              <Row gap={10}>
                <Button small kind="outline" title={tx('Cancel')} onPress={() => setConfirmDelete(false)} style={styles.fill} />
                <Button
                  small
                  kind="danger"
                  title={tx('Confirm delete')}
                  onPress={() => {
                    set(() => ({ ...initial }));
                    router.replace('/');
                  }}
                  style={styles.fill}
                />
              </Row>
            </View>
          ) : (
            <Pressable
              accessibilityRole="button"
              onPress={() => setConfirmDelete(true)}
              style={({ pressed }) => [styles.accDeleteLink, pressed && styles.pressed]}>
              <Trash2 size={15} color={md3.error} strokeWidth={2} />
              <T size={13.5} weight={600} color={md3.error}>
                {tx('Delete account')}
              </T>
            </Pressable>
          )}

          <Row gap={6} style={styles.versionRow}>
            <ShieldCheck size={14} color={md3.onSurfaceVariant} />
            <T size={12} color={md3.onSurfaceVariant}>
              {tx('HH24 Partner · Demo')}
            </T>
          </Row>
        </View>
      </ScrollView>
    </View>
  );
}

// ---------------------------------------------------------------- Category-aware Services / Catalogue

/** Saves only a number inside the limits. Anything else stays in the box with a message. */
function NumberField({
  label,
  value,
  min,
  max,
  onSave,
  style,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onSave: (n: number) => void;
  style?: React.ComponentProps<typeof Field>['style'];
}) {
  const tx = useTx();
  const [text, setText] = useState(String(value));
  const ok = text !== '' && Number(text) >= min && Number(text) <= max;
  return (
    <Field
      label={label}
      keyboardType="number-pad"
      value={text}
      error={ok ? undefined : tx('Not saved. Enter {{min}} to {{max}}', { min, max: max.toLocaleString('en-IN') })}
      onChangeText={v => {
        const next = digitsOnly(v);
        setText(next);
        if (next !== '' && Number(next) >= min && Number(next) <= max) {
          onSave(Number(next));
        }
      }}
      style={style}
    />
  );
}

export function Services() {
  const { state, set } = useStore();
  const tx = useTx();
  const cat = state.category ? categories[state.category] : undefined;
  const activeCount = state.services.filter(s => s.on).length;
  const pct = state.services.length ? (activeCount / state.services.length) * 100 : 0;
  const delivery = state.deliverySettings ?? { radiusKm: 6, fee: 30, freeAbove: 499, selfPickup: true, open24x7: false, hours: '8:00 am – 10:30 pm' };
  const [pkgName, setPkgName] = useState('');
  const [pkgPrice, setPkgPrice] = useState('');

  if (!cat) {
    return (
      <PartnerScreen title={tx('Services and pricing')}>
        <Section>
          <T color={colors.sub}>{tx('Select a service category first to manage its catalogue and pricing.')}</T>
          <Button title={tx('Choose services')} onPress={() => router.push('/choose-services')} />
        </Section>
      </PartnerScreen>
    );
  }

  const change = (id: string, more: Partial<(typeof state.services)[number]>) =>
    set(s => ({ services: s.services.map(x => (x.id === id ? { ...x, ...more } : x)) }));

  return (
    <PartnerScreen title={tx(cat.servicesTitle)}>
      <Section style={styles.groupGap}>
        <Row gap={12}>
          <ServiceImage name={cat.image} box={46} />
          <View style={styles.fill}>
            <T size={14.5} weight={700}>
              {tx('{{active}} of {{total}} active', { active: activeCount, total: state.services.length })}
            </T>
            <T size={12} color={colors.sub}>
              {tx('Price changes apply to new orders only.')}
            </T>
          </View>
        </Row>
        <Bar percent={pct} color={colors.green} />
      </Section>

      {/* Doctor specialty & follow-up */}
      {state.category === 'doctor' ? (
        <Section style={styles.groupGap}>
          <SectionTitle title={tx('Specialty and follow-up')} />
          <Row gap={8} style={styles.topAlign}>
            <Field
              label={tx('Specialty')}
              value={state.doctorSpecialty ?? ''}
              onChangeText={doctorSpecialty => set(() => ({ doctorSpecialty }))}
              style={styles.fill}
            />
            <Field
              label={tx('Sub-specialty')}
              value={state.doctorSubSpecialty ?? ''}
              onChangeText={doctorSubSpecialty => set(() => ({ doctorSubSpecialty }))}
              style={styles.fill}
            />
          </Row>
          <Row gap={8} style={styles.topAlign}>
            <NumberField
              label={tx('Free follow-up window (days)')}
              value={state.doctorFollowUpDays ?? 7}
              min={0}
              max={90}
              onSave={doctorFollowUpDays => set(() => ({ doctorFollowUpDays }))}
              style={styles.fill}
            />
            <NumberField
              label={tx('Tele / OPD slot length (min)')}
              value={state.doctorSlotLength ?? 15}
              min={MIN_SLOT_MINUTES}
              max={MAX_SLOT_MINUTES}
              onSave={doctorSlotLength => set(() => ({ doctorSlotLength }))}
              style={styles.fill}
            />
          </Row>
        </Section>
      ) : null}

      {/* Pharmacy delivery settings + bulk upload */}
      {state.category === 'pharmacy' ? (
        <Section style={styles.groupGap}>
          <SectionTitle title={tx('Delivery settings')} />
          <Row gap={8} style={styles.topAlign}>
            <Field
              label={tx('Radius (km)')}
              keyboardType="number-pad"
              value={String(delivery.radiusKm)}
              onChangeText={v => set(() => ({ deliverySettings: { ...delivery, radiusKm: Number(v.replace(/\D/g, '')) } }))}
              style={styles.fill}
            />
            <Field
              label={tx('Delivery fee (₹)')}
              keyboardType="number-pad"
              value={String(delivery.fee)}
              onChangeText={v => set(() => ({ deliverySettings: { ...delivery, fee: Number(v.replace(/\D/g, '')) } }))}
              style={styles.fill}
            />
            <Field
              label={tx('Free above (₹)')}
              keyboardType="number-pad"
              value={String(delivery.freeAbove)}
              onChangeText={v => set(() => ({ deliverySettings: { ...delivery, freeAbove: Number(v.replace(/\D/g, '')) } }))}
              style={styles.fill}
            />
          </Row>
          <Item
            first
            title={tx('Self pickup enabled')}
            right={
              <Toggle
                label={tx('Self pickup enabled')}
                on={delivery.selfPickup}
                onChange={selfPickup => set(() => ({ deliverySettings: { ...delivery, selfPickup } }))}
              />
            }
          />
          <Item
            title={tx('Open 24x7')}
            text={delivery.open24x7 ? tx('Always open') : delivery.hours}
            right={
              <Toggle
                label={tx('Open 24x7')}
                on={delivery.open24x7}
                onChange={open24x7 => set(() => ({ deliverySettings: { ...delivery, open24x7 } }))}
              />
            }
          />
          <Button
            small
            kind="outline"
            icon={Upload}
            title={tx('Bulk upload catalogue (Excel)')}
            onPress={() => notify(tx('Demo build: Excel import connects with the live backend'))}
          />
        </Section>
      ) : null}

      {/* Lab package builder + collection slots */}
      {state.category === 'laboratory' ? (
        <>
          <Section style={styles.groupGap}>
            <SectionTitle title={tx('Package builder')} />
            <Row gap={8} style={styles.topAlign}>
              <Field label={tx('Package name')} placeholder="Senior Wellness Pack" value={pkgName} onChangeText={setPkgName} style={styles.fill} />
              <Field label={tx('Price (₹)')} keyboardType="number-pad" placeholder="1299" value={pkgPrice} onChangeText={setPkgPrice} style={styles.fill} />
            </Row>
            <Button
              small
              icon={Plus}
              title={tx('Create package')}
              disabled={!pkgName.trim() || !(Number(pkgPrice) > 0)}
              onPress={() => {
                set(s => ({
                  services: [
                    ...s.services,
                    {
                      id: `pkg-${Date.now()}`,
                      title: pkgName.trim(),
                      price: Number(pkgPrice),
                      on: true,
                      isPackage: true,
                      sampleType: 'Blood + Serum',
                      fasting: true,
                      reportTime: '12 hours',
                      homeCollection: true,
                      homeCharge: 0,
                    },
                  ],
                }));
                setPkgName('');
                setPkgPrice('');
                notify(tx('Package added to catalogue'));
              }}
            />
          </Section>

          <Section style={styles.groupGap}>
            <SectionTitle title={tx('Home collection slots')} />
            {(state.labSlots ?? []).map((slot, i) => (
              <Item
                key={slot.id}
                first={i === 0}
                title={`${slot.area} · ${slot.window}`}
                text={tx('{{booked}} / {{max}} booked', { booked: slot.booked, max: slot.max })}
                right={
                  <Toggle
                    label={`${slot.area} ${slot.window}`}
                    on={slot.on}
                    onChange={on =>
                      set(s => ({
                        labSlots: (s.labSlots ?? []).map(x => (x.id === slot.id ? { ...x, on } : x)),
                      }))
                    }
                  />
                }
              />
            ))}
          </Section>
        </>
      ) : null}

      <View style={styles.cardsPad}>
        {state.services.map(s => (
          <Card key={s.id} style={styles.serviceCard}>
            <Row gap={10}>
              <View style={styles.fill}>
                <Row gap={6}>
                  <T size={14} weight={700}>
                    {tx(s.title)}
                  </T>
                  {s.rxRequired ? <Tag tone="warn" text="Rx" /> : null}
                  {s.isPackage ? <Tag tone="info" text={tx('Package')} /> : null}
                  {s.fasting ? <Tag tone="plain" text={tx('Fasting')} /> : null}
                </Row>
                <T size={11.5} color={s.on ? colors.good : colors.sub}>
                  {s.salt
                    ? `${s.salt} · ${s.pack ?? ''} · MRP ${inr(s.mrp ?? s.price)}`
                    : s.sampleType
                    ? `${s.sampleType} · Report: ${s.reportTime ?? '—'}`
                    : s.on
                    ? tx('Visible to customers')
                    : tx('Paused')}
                </T>
              </View>
              <Toggle on={s.on} label={s.title} onChange={on => change(s.id, { on })} />
            </Row>
            <NumberField
              label={tx('{{name}}: price in ₹', { name: s.title })}
              value={s.price}
              min={1}
              max={1000000}
              onSave={price => change(s.id, { price })}
            />
          </Card>
        ))}
        <Note text={tx('Customers see these prices. Saved on this phone in the demo.')} />
      </View>
    </PartnerScreen>
  );
}

const styles = themed(() => ({
  fill: { flex: 1, minWidth: 0 },
  shrink: { flexShrink: 1 },
  topAlign: { alignItems: 'flex-start' },
  page: { flex: 1, backgroundColor: colors.bg },
  scroll: { paddingBottom: 24 },
  stackGap: { gap: space.section },
  avatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: md3.surfaceContainerHigh },
  mdPage: { flex: 1, backgroundColor: md3.surface },
  pressed: { opacity: 0.78 },
  accFullW: { width: '100%' },
  accDeskWrap: { width: '100%', maxWidth: 1040, alignSelf: 'center' },
  accScroll: { paddingHorizontal: md3Space.md, paddingBottom: 112 },
  accStack: { gap: md3Space.md },
  accCardDark: { boxShadow: '0 4px 12px rgba(0, 0, 0, 0.30)' },
  profTopBar: { alignItems: 'center', justifyContent: 'space-between', paddingVertical: 4 },
  profTopTitle: { textAlign: 'center' },
  profCircleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: md3.surfaceContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profUserCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: md3Space.md,
    paddingVertical: md3Space.sm + 4,
    borderRadius: md3Shape.largeIncreased,
    borderCurve: 'continuous',
    backgroundColor: md3.surfaceContainerLowest,
    boxShadow: '0 2px 12px rgba(38, 55, 70, 0.05)',
  },
  profAvatarWrap: {
    width: 48,
    height: 48,
    borderRadius: 24,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: md3.primaryContainer,
  },
  profAvatar: { width: 48, height: 48, borderRadius: 24 },
  profBannerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: md3Space.md,
    paddingVertical: md3Space.md + 2,
    borderRadius: md3Shape.largeIncreased,
    borderCurve: 'continuous',
    backgroundColor: '#141418',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    overflow: 'hidden',
    position: 'relative',
    boxShadow: '0 6px 18px rgba(23, 35, 44, 0.18)',
  },
  profBannerGlow: {
    position: 'absolute',
    left: -20,
    top: -30,
    width: 110,
    height: 110,
    borderRadius: 55,
    backgroundColor: 'rgba(85, 184, 176, 0.18)',
  },
  profBannerIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(85, 184, 176, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  profBannerSub: { marginTop: 2, lineHeight: 16 },
  profBannerCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: md3Shape.full,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.28)',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  tabular: { fontVariant: ['tabular-nums'] },
  accGroupCard: {
    backgroundColor: md3.surfaceContainerLowest,
    borderRadius: md3Shape.largeIncreased,
    borderCurve: 'continuous',
    overflow: 'hidden',
    boxShadow: '0 4px 16px rgba(38, 55, 70, 0.06), 0 1px 2px rgba(38, 55, 70, 0.04)',
  },
  modHeroCard: {
    backgroundColor: hh24Brand.trustBlue,
    borderRadius: md3Shape.largeIncreased + 4,
    borderCurve: 'continuous',
    padding: md3Space.md + 2,
    gap: md3Space.md,
    overflow: 'hidden',
    position: 'relative',
    boxShadow: '0 10px 24px rgba(23, 107, 135, 0.28), 0 2px 6px rgba(23, 107, 135, 0.14)',
  },
  modHeroArcLg: {
    position: 'absolute',
    right: -46,
    top: -48,
    width: 170,
    height: 170,
    borderRadius: 85,
    backgroundColor: 'rgba(85, 184, 176, 0.28)',
  },
  modHeroArcSm: {
    position: 'absolute',
    left: -28,
    bottom: -44,
    width: 118,
    height: 118,
    borderRadius: 59,
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
  },
  modHeroTop: { alignItems: 'center', zIndex: 1 },
  modAvatarRing: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 2.5,
    borderColor: 'rgba(255, 255, 255, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
  },
  modAvatarImg: { width: 58, height: 58, borderRadius: 29 },
  modOnlineDot: {
    position: 'absolute',
    bottom: 1,
    right: 1,
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: hh24Brand.trustBlue,
  },
  modHeroPhone: { marginTop: 2 },
  modEditPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: md3Shape.full,
    backgroundColor: colors.white,
  },
  modHeroStats: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.2)',
    borderRadius: md3Shape.large,
    borderCurve: 'continuous',
    paddingVertical: 10,
    zIndex: 1,
  },
  modStatCell: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 1 },
  modStatDivider: { width: 1, height: 26, backgroundColor: 'rgba(255, 255, 255, 0.22)' },
  modQuickTile: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: md3Space.sm + 2,
    borderRadius: md3Shape.large + 2,
    borderCurve: 'continuous',
    backgroundColor: md3.surfaceContainerLowest,
    boxShadow: '0 4px 14px rgba(38, 55, 70, 0.06)',
  },
  modQuickOn: { backgroundColor: colors.greenTint },
  modQuickIcon: {
    width: 40,
    height: 40,
    borderRadius: 13,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modQuickImg: { width: 40, height: 40 },
  modGroupWrap: { gap: md3Space.xs },
  modGroupHead: { paddingHorizontal: 4, alignItems: 'center', marginTop: 4 },
  modHeadDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: md3.primary },
  accRow: { backgroundColor: 'transparent' },
  accRowPressed: { backgroundColor: md3.surface },
  accRowInner: {
    minHeight: 58,
    paddingHorizontal: md3Space.md,
    paddingVertical: 10,
    alignItems: 'center',
  },
  accRowIconImg: { width: 38, height: 38 },
  accRowIconTile: {
    width: 38,
    height: 38,
    borderRadius: 12,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  accRowValue: { maxWidth: 120, textAlign: 'right' },
  accRowBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: md3Shape.full,
  },
  accRowDivider: {
    height: 1,
    backgroundColor: md3.outlineVariant,
    marginLeft: 66,
    marginRight: md3Space.md,
    opacity: 0.7,
  },
  accInlineLink: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 6,
    paddingVertical: 6,
  },
  accChoiceBlock: {
    paddingHorizontal: md3Space.md,
    paddingVertical: md3Space.sm + 4,
    gap: md3Space.sm,
  },
  accBigChoice: {
    flex: 1,
    minHeight: 54,
    borderRadius: md3Shape.large,
    borderCurve: 'continuous',
    backgroundColor: md3.surface,
    borderWidth: 1,
    borderColor: md3.outlineVariant,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingHorizontal: 4,
  },
  accBigChoiceOn: {
    backgroundColor: md3.primary,
    borderColor: md3.primary,
    boxShadow: '0 3px 10px rgba(23, 107, 135, 0.25)',
  },
  accHelpCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: md3Space.sm + 2,
    padding: md3Space.md,
    borderRadius: md3Shape.largeIncreased,
    borderCurve: 'continuous',
    backgroundColor: md3.secondaryContainer,
    boxShadow: '0 4px 12px rgba(38, 55, 70, 0.06)',
  },
  accHelpIcon: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: md3.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  accActionsWrap: { gap: md3Space.sm },
  accBtnOutline: {
    minHeight: 50,
    borderRadius: md3Shape.full,
    borderCurve: 'continuous',
    backgroundColor: md3.surfaceContainerLowest,
    borderWidth: 1.5,
    borderColor: md3.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  accBtnLogout: {
    minHeight: 50,
    borderRadius: md3Shape.full,
    borderCurve: 'continuous',
    backgroundColor: md3.primaryContainer,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  accDeleteCard: {
    backgroundColor: md3.errorContainer,
    borderRadius: md3Shape.largeIncreased,
    padding: md3Space.md,
    gap: md3Space.sm,
  },
  accDeleteLink: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: md3Space.md,
  },
  mdScroll: { paddingHorizontal: md3Space.md, paddingTop: md3Space.md, paddingBottom: 104 },
  mdStack: { gap: md3Space.xl },
  profileCard: {
    backgroundColor: md3.surfaceContainerLow,
    borderRadius: md3Shape.largeIncreased,
    padding: md3Space.md,
    gap: md3Space.sm,
  },
  avatarRing: {
    padding: 3,
    borderRadius: md3Shape.full,
    borderWidth: 2,
    borderColor: md3.primaryContainer,
  },
  phoneLine: { marginTop: 2 },
  chipWrap: { flexWrap: 'wrap', marginTop: 8 },
  statTile: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: md3Space.sm + 2,
    paddingHorizontal: md3Space.xs,
    borderRadius: md3Shape.large,
    borderCurve: 'continuous',
    backgroundColor: md3.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: md3.outlineVariant,
    gap: 2,
  },
  statPressed: { opacity: 0.85, transform: [{ scale: 0.97 }] },
  statIconWrap: {
    width: 32,
    height: 32,
    borderRadius: md3Shape.full,
    backgroundColor: md3.primaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  statIconErr: { backgroundColor: md3.errorContainer },
  groupWrap: { gap: md3Space.xs },
  groupLabelRow: { paddingHorizontal: 4 },
  controlIconBox: {
    width: 40,
    height: 40,
    borderRadius: md3Shape.medium,
    borderCurve: 'continuous',
    backgroundColor: md3.secondaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  groupCard: {
    borderRadius: md3Shape.large,
    borderCurve: 'continuous',
    backgroundColor: md3.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: md3.outlineVariant,
    overflow: 'hidden',
  },
  controlBlock: {
    paddingHorizontal: md3Space.md,
    paddingVertical: md3Space.sm + 2,
    gap: md3Space.xs,
    borderBottomWidth: 1,
    borderBottomColor: md3.outlineVariant,
  },
  textAlignStart: { alignSelf: 'flex-start' },
  actionsWrap: { gap: md3Space.xs + 2 },
  mdDeleteCard: {
    backgroundColor: md3.errorContainer,
    borderRadius: md3Shape.large,
    gap: md3Space.xs + 2,
  },
  groupGap: { gap: 11 },
  prefBlock: { gap: 7, paddingTop: 4 },
  sizeBtn: {
    flex: 1,
    minHeight: 50,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.control,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  sizeBtnOn: { borderColor: colors.primary, backgroundColor: colors.tint },
  deleteCard: { gap: 10, borderColor: colors.red, backgroundColor: colors.redTint },
  versionRow: { justifyContent: 'center', paddingTop: 4 },
  cardsPad: { paddingHorizontal: space.gutter, paddingTop: 6, paddingBottom: 16, gap: 10 },
  serviceCard: { gap: 10 },
}));
