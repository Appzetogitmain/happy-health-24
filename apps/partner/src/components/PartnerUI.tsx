import React, { memo, useCallback, useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, StatusBar, StyleSheet, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { router, useCanGoBack, useFocusEffect, usePathname } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, isDark, themed } from '@shared/theme';
import { useTx } from '@shared/i18n';
import type { ServiceImageName } from '@shared/images';
import { PartnerLogo } from './PartnerLogo';
import { PageBar } from '@shared/components/PageBar';
import {
  BottomBar,
  Button,
  CodeInput,
  Field,
  Header,
  Note,
  Page,
  Row,
  Section,
  ServiceImage,
  T,
  Tag,
  Toggle,
  type Tone,
} from '@shared/components/ui';
import { IconBox } from '@shared/components/blocks';
import { pickPhoto } from '@core/kit';
import { docState, isoDay, maskDate, parseDate, type Doc, type DocSpec, type DocState } from '@core/rules';
import { pickServerPhoto, type PickedAttachment } from '../lib/serviceDocs';
import type { Booking, Work } from '../engines/flow';
import { categories } from '../categories/registry';
import { listingHidden, openDisputesCount, useStore } from '../lib/store';
import { md3, md3Breakpoints, md3Elevation, md3Shape, md3Space, windowClassOf, type WindowClass } from '../theme/md3';
import {
  CalendarClock,
  CalendarDays,
  Camera,
  ChartColumn,
  ChevronRight,
  ClipboardList,
  FileCheck,
  GitBranch,
  Headphones,
  LayoutDashboard,
  Lock,
  Megaphone,
  Moon,
  Plus,
  ShieldCheck,
  Star,
  Store,
  Sun,
  Truck,
  Upload,
  Users,
  WalletIcon,
  type LucideIcon,
} from './icons';

// ---------------------------------------------------------------- MD3 responsive hooks & helpers

export const useWindowClass = (): WindowClass => windowClassOf(useWindowDimensions().width);
export const useIsDesktop = () => useWindowClass() === 'expanded';

/** Formats 10 Indian digits as `98250 55512` for readability. */
export const formatPhoneDisplay = (digits: string) => (digits.length > 5 ? `${digits.slice(0, 5)} ${digits.slice(5)}` : digits);

export const bookingStatusMeta: Record<Booking['status'], { label: string; tone: Tone }> = {
  new: { label: 'New', tone: 'info' },
  active: { label: 'In progress', tone: 'warn' },
  done: { label: 'Completed', tone: 'ok' },
  declined: { label: 'Declined', tone: 'bad' },
};

export const workMeta: Record<Work, { label: string; image: ServiceImageName }> = {
  video: { label: 'Video consult', image: 'video' },
  clinic: { label: 'Clinic visit', image: 'doctors' },
  home: { label: 'Home visit', image: 'homevisit' },
  order: { label: 'Medicine order', image: 'medicines' },
  lab: { label: 'Lab collection', image: 'lab' },
  trip: { label: 'Ambulance trip', image: 'ambulance' },
};

export function daysUntil(isoDate: string, today = isoDay()): number {
  return Math.round((Date.parse(isoDate) - Date.parse(today)) / 86400000);
}

export function complianceSummary(specs: DocSpec[], docs: Record<string, Doc>) {
  const states = specs.map(spec => ({ spec, state: docState(spec, docs[spec.id]) }));
  const ok = states.filter(x => x.state === 'ok').length;
  const expired = states.filter(x => x.state === 'expired').length;
  const soon = states.filter(x => x.state === 'soon').length;
  const missing = states.filter(x => x.state === 'missing').length;
  const valid = ok + soon;
  return { states, ok, valid, total: specs.length, expired, soon, missing };
}

/** Keeps clock/battery legible on deep Trust Blue hero headers and restores page bar on blur. */
export function DarkStatusBar() {
  useFocusEffect(
    useCallback(() => {
      StatusBar.setBarStyle('light-content');
      return () => {
        StatusBar.setBarStyle(isDark() ? 'light-content' : 'dark-content');
      };
    }, []),
  );
  return null;
}

// ---------------------------------------------------------------- MD3 Navigation Rail (Medium 600–839dp)

type NavEntry = { path: string; label: string; icon: LucideIcon; badge?: number; alert?: boolean };

/** Material 3 Navigation Rail for tablets & foldables (80dp wide, tonal surfaceContainer, pill indicators). */
export const PartnerNavRail = memo(function PartnerNavRail() {
  const { state } = useStore();
  const tx = useTx();
  const pathname = usePathname();
  const hidden = listingHidden(state);
  const newCount = hidden ? 0 : state.bookings.filter(b => b.status === 'new').length;

  const railItems: NavEntry[] = [
    { path: '/today', label: 'Today', icon: LayoutDashboard },
    { path: '/choose-services', label: 'Services', icon: Store },
    { path: '/bookings', label: 'Bookings', icon: ClipboardList, badge: newCount || undefined },
    { path: '/wallet', label: 'Wallet', icon: WalletIcon },
    { path: '/insights', label: 'Insights', icon: ChartColumn },
    { path: '/account', label: 'Account', icon: Users, alert: hidden },
  ];

  const isActive = (path: string) =>
    pathname === path ||
    (path === '/bookings' && pathname.startsWith('/bookings/')) ||
    (path === '/choose-services' && pathname.startsWith('/setup/'));

  return (
    <View style={styles.rail}>
      <PartnerLogo size={32} />
      <Pressable
        onPress={() => router.push('/choose-services')}
        accessibilityRole="button"
        accessibilityLabel={tx('Add or manage services')}
        style={({ pressed }) => [styles.railFab, pressed && styles.pressed]}>
        <Plus size={22} color={md3.onPrimaryContainer} strokeWidth={2.2} />
      </Pressable>
      <ScrollView contentContainerStyle={styles.railList} showsVerticalScrollIndicator={false}>
        {railItems.map(item => {
          const active = isActive(item.path);
          const Icon = item.icon;
          const color = active ? md3.onSecondaryContainer : md3.onSurfaceVariant;
          return (
            <Pressable
              key={item.path}
              onPress={() => router.push(item.path as never)}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              accessibilityLabel={tx(item.label)}
              style={({ pressed }) => [styles.railItem, pressed && styles.pressed]}>
              <View style={[styles.railIndicator, active && styles.railIndicatorOn]}>
                <Icon size={20} color={color} strokeWidth={active ? 2.2 : 1.8} />
                {item.alert ? <View style={styles.m3Dot} /> : null}
                {item.badge ? (
                  <View style={styles.m3Badge}>
                    <T size={10} weight={700} color={md3.onError} maxFontSizeMultiplier={1}>
                      {item.badge > 9 ? '9+' : item.badge}
                    </T>
                  </View>
                ) : null}
              </View>
              <T size={11} weight={active ? 700 : 500} color={active ? md3.onSurface : md3.onSurfaceVariant} numberOfLines={1}>
                {tx(item.label)}
              </T>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
});

// ---------------------------------------------------------------- MD3 Standard Navigation Drawer (Expanded >= 840dp)

/** Material 3 Standard Navigation Drawer: surfaceContainer, rounded-full secondaryContainer active pills. */
export const PartnerSidebar = memo(function PartnerSidebar() {
  const { state, set } = useStore();
  const tx = useTx();
  const pathname = usePathname();
  const cat = state.category ? categories[state.category] : undefined;
  const hidden = listingHidden(state);
  const online = state.online !== false;
  const newCount = hidden ? 0 : state.bookings.filter(b => b.status === 'new').length;
  const openDisputes = openDisputesCount(state);
  const branches = state.branches ?? [];
  const activeBranch = branches.find(b => b.id === state.activeBranchId) ?? branches[0];
  const isOwner = (state.role ?? 'owner') === 'owner';

  const opsItems: NavEntry[] = [
    { path: '/today', label: 'Today', icon: LayoutDashboard },
    { path: '/choose-services', label: 'My services', icon: Store },
    { path: '/bookings', label: 'Bookings', icon: ClipboardList, badge: newCount || undefined },
    ...(cat ? [{ path: '/services', label: cat.servicesTitle, icon: FileCheck }] : []),
    ...(state.category === 'doctor' ? [{ path: '/schedule', label: 'Schedule & leave', icon: CalendarClock }] : []),
    ...(state.category === 'ambulance' || state.category === 'hearse' ? [{ path: '/fleet', label: 'Fleet & docs', icon: Truck }] : []),
    { path: '/staff', label: cat ? cat.staffTitle : 'Staff & riders', icon: Users },
  ];

  const bizItems: NavEntry[] = [
    { path: '/wallet', label: 'Wallet & payouts', icon: WalletIcon },
    { path: '/insights', label: 'Insights', icon: ChartColumn },
    { path: '/promotions', label: 'Promotions', icon: Megaphone },
    { path: '/reviews', label: 'Reviews & disputes', icon: Star, badge: openDisputes || undefined },
  ];

  const setupItems: NavEntry[] = [
    { path: '/compliance', label: 'Licences & docs', icon: ShieldCheck, alert: hidden },
    { path: '/branches', label: 'Branches & roles', icon: GitBranch },
    { path: '/support', label: 'Help & support', icon: Headphones },
    { path: '/account', label: 'Account & settings', icon: CalendarDays },
  ];

  const activeMatch = (path: string) =>
    pathname === path ||
    (path === '/bookings' && pathname.startsWith('/bookings/')) ||
    (path === '/choose-services' && pathname.startsWith('/setup/'));

  const renderGroup = (title: string, items: NavEntry[], showDivider: boolean) => (
    <View style={styles.navGroup}>
      {showDivider ? <View style={styles.drawerDivider} /> : null}
      <T size={11.5} weight={700} color={md3.onSurfaceVariant} style={styles.navGroupLabel}>
        {tx(title)}
      </T>
      {items.map(item => {
        const active = activeMatch(item.path);
        const Icon = item.icon;
        const fg = active ? md3.onSecondaryContainer : md3.onSurfaceVariant;
        return (
          <Pressable
            key={item.path}
            onPress={() => router.push(item.path as never)}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            style={({ pressed }) => [styles.drawerItem, active && styles.drawerItemOn, pressed && styles.pressed]}>
            <Icon size={20} color={fg} strokeWidth={active ? 2.2 : 1.8} />
            <T size={13.5} weight={active ? 700 : 500} color={active ? md3.onSecondaryContainer : md3.onSurface} numberOfLines={1} style={styles.fill}>
              {tx(item.label)}
            </T>
            {item.alert ? <View style={styles.sideAlertDot} /> : null}
            {item.badge ? (
              <View style={styles.drawerBadge}>
                <T size={11} weight={700} color={md3.onError}>
                  {item.badge}
                </T>
              </View>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );

  return (
    <View style={styles.drawer}>
      <View style={styles.drawerHeader}>
        <PartnerLogo size={34} />
        <View style={styles.fill}>
          <T size={15} weight={700} color={md3.onSurface} numberOfLines={1}>
            Happy Health 24
          </T>
          <T size={11.5} weight={500} color={md3.onSurfaceVariant}>
            {tx('Partner Dashboard')}
          </T>
        </View>
      </View>

      <View style={styles.drawerBody}>
        <Pressable
          onPress={() => router.push('/branches')}
          accessibilityRole="button"
          style={({ pressed }) => [styles.branchBtn, pressed && styles.pressed]}>
          <GitBranch size={16} color={md3.onPrimaryContainer} />
          <View style={styles.fill}>
            <T size={12.5} weight={700} color={md3.onPrimaryContainer} numberOfLines={1}>
              {activeBranch?.name ?? tx('Main Branch')}
            </T>
            <T size={11} color={md3.onSurfaceVariant} numberOfLines={1}>
              {`${isOwner ? tx('Owner') : tx('Manager')} · ${activeBranch?.city ?? 'Vadodara'}`}
            </T>
          </View>
          <ChevronRight size={15} color={md3.onSurfaceVariant} />
        </Pressable>

        <ScrollView style={styles.fill} contentContainerStyle={styles.sideNavScroll} showsVerticalScrollIndicator={false}>
          {renderGroup('Workspace', opsItems, false)}
          {renderGroup('Business', bizItems, true)}
          {renderGroup('Settings', setupItems, true)}
        </ScrollView>

        <View style={styles.sideFooter}>
          <Row gap={8}>
            <View style={[styles.statusDot, { backgroundColor: online ? colors.green : md3.outline }]} />
            <T size={12.5} weight={600} color={md3.onSurface} style={styles.fill}>
              {online ? tx('Accepting orders') : tx('Offline')}
            </T>
            <Toggle label={tx('Online status')} on={online} onChange={next => set(() => ({ online: next }))} />
          </Row>
        </View>
      </View>
    </View>
  );
});

// ---------------------------------------------------------------- Subtle Decorative Navbar Background

/**
 * Crisp white dashboard navbar backdrop featuring bold, sculpted diagonal HH24
 * colour-block swooshes (Ice Aqua, Aqua, Trust Blue) anchored in the right corner.
 * Keeps the left title zone pure white for maximum legibility with zero overlap.
 */
export const NavbarBgPattern = memo(function NavbarBgPattern({
  rounded = false,
}: {
  rounded?: boolean;
}) {
  const dark = isDark();
  const softAqua = dark ? '#163D42' : '#CBECE9';
  const aqua = dark ? '#2E8B84' : '#55B8B0';
  const trustBlue = dark ? '#1C6E8A' : '#176B87';

  return (
    <View
      style={[
        StyleSheet.absoluteFill,
        styles.navPatternWrap,
        rounded && styles.navPatternRounded,
      ]}
      pointerEvents="none"
      aria-hidden>
      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 400 104"
        preserveAspectRatio="xMaxYMax slice">
        {/* Layer 1: Wide soft Ice-Aqua sweeping curve rising smoothly from center-bottom to top-right */}
        <Path
          d="M172,104 C228,88 266,28 346,0 L400,0 L400,104 Z"
          fill={softAqua}
          fillOpacity={dark ? 0.8 : 0.72}
        />

        {/* Layer 2: Crisp vibrant Aqua curved ribbon */}
        <Path
          d="M238,104 C288,88 318,36 392,0 L400,0 L400,104 Z"
          fill={aqua}
          fillOpacity={dark ? 0.55 : 0.62}
        />

        {/* Layer 3: Bold Trust Blue sculpted corner swoosh */}
        <Path
          d="M306,104 C344,88 370,52 400,22 L400,104 Z"
          fill={trustBlue}
          fillOpacity={dark ? 0.75 : 0.92}
        />

        {/* Clean thin accent line skimming the left outer curve */}
        <Path
          d="M158,104 C216,88 256,28 336,0"
          fill="none"
          stroke={aqua}
          strokeWidth={1.6}
          strokeOpacity={dark ? 0.45 : 0.42}
        />
      </Svg>
    </View>
  );
});

// ---------------------------------------------------------------- MD3 Small Top App Bar (64dp)

/** Material 3 Small Top App Bar (64dp height, surface background, full-pill controls, 48dp touch targets). */
export const PartnerTopBar = memo(function PartnerTopBar({
  title,
  subtitle,
  right,
}: {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
}) {
  const { state, set } = useStore();
  const tx = useTx();
  const online = state.online !== false;
  const hidden = listingHidden(state);
  const openDisputes = openDisputesCount(state);
  const hasAlert = hidden || openDisputes > 0;
  const owner = state.business?.owner || state.business?.name || tx('Partner');
  const initials = owner
    .replace(/^DR\.\s*/i, '')
    .split(/\s+/)
    .map(w => w[0] ?? '')
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <View style={styles.topBar}>
      <NavbarBgPattern />
      <View style={[styles.fill, styles.topBarLayer]}>
        <T size={18} weight={700} color={md3.onSurface} numberOfLines={1} accessibilityRole="header">
          {title}
        </T>
        {subtitle ? (
          <T size={12} color={md3.onSurfaceVariant} numberOfLines={1}>
            {subtitle}
          </T>
        ) : null}
      </View>
      <Row gap={md3Space.xs} style={styles.topBarLayer}>
        {right}
        <Pressable
          onPress={() => set(prev => ({ online: prev.online === false }))}
          accessibilityRole="switch"
          accessibilityState={{ checked: online }}
          accessibilityLabel={tx('Online status')}
          style={({ pressed }) => [styles.onlineChip, online ? styles.onlineChipOn : styles.onlineChipOff, pressed && styles.pressed]}>
          <View style={[styles.statusDot, { backgroundColor: online ? colors.green : md3.outline }]} />
          <T size={12.5} weight={700} color={online ? colors.good : md3.onSurfaceVariant}>
            {online ? tx('Online') : tx('Offline')}
          </T>
        </Pressable>
        <Pressable
          onPress={() => set(s => ({ theme: s.theme === 'dark' ? 'light' : 'dark' }))}
          accessibilityRole="button"
          accessibilityLabel={isDark() ? tx('Switch to light theme') : tx('Switch to dark theme')}
          style={({ pressed }) => [styles.navIconBtn, pressed && styles.pressed]}>
          {isDark() ? <Sun size={19} color={md3.onSurface} /> : <Moon size={19} color={md3.onSurface} />}
        </Pressable>
        <Pressable
          onPress={() => router.push('/compliance')}
          accessibilityRole="button"
          accessibilityLabel={hasAlert ? tx('Alerts') : tx('Licences and documents')}
          style={({ pressed }) => [styles.navIconBtn, pressed && styles.pressed]}>
          <ShieldCheck size={19} color={hasAlert ? md3.error : md3.onSurface} />
          {hasAlert ? <View style={styles.navIconDot} /> : null}
        </Pressable>
        <Pressable
          onPress={() => router.push('/account')}
          accessibilityRole="button"
          accessibilityLabel={tx('Account')}
          style={({ pressed }) => [styles.avatarChip, pressed && styles.pressed]}>
          <View style={styles.avatarCircle}>
            <T size={11.5} weight={700} color={md3.onSecondaryContainer}>
              {initials || 'P'}
            </T>
          </View>
          <T size={12.5} weight={600} color={md3.onSurface} numberOfLines={1} style={styles.avatarName}>
            {owner}
          </T>
        </Pressable>
      </Row>
    </View>
  );
});

/** Constrains wide screens cleanly to MD3's recommended max reading width (1040dp). */
export function DashboardContent({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const winClass = useWindowClass();
  return <View style={[winClass !== 'compact' ? styles.desktopInner : styles.fill, style]}>{children}</View>;
}

/** Adaptive MD3 scaffold wrapper for sub-screens (Drawer on Expanded, Rail on Medium, clean page on Compact). */
export function PartnerScreen({
  title,
  subtitle,
  right,
  top,
  footer,
  progress,
  root,
  background,
  contentStyle,
  showSidebar = true,
  children,
}: {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  top?: React.ReactNode;
  footer?: React.ReactNode;
  progress?: number;
  root?: boolean;
  background?: string;
  contentStyle?: StyleProp<ViewStyle>;
  showSidebar?: boolean;
  children: React.ReactNode;
}) {
  const tx = useTx();
  const insets = useSafeAreaInsets();
  const canGoBack = useCanGoBack();
  const winClass = useWindowClass();
  const { state } = useStore();
  const showNav = showSidebar && state.verified && !!state.business && winClass !== 'compact';

  const page = (
    <Page
      background={background ?? md3.surface}
      contentStyle={[showNav && styles.desktopPageContent, contentStyle]}
      footer={footer ? <BottomBar>{footer}</BottomBar> : null}
      header={
        <>
          <Header
            title={title}
            subtitle={subtitle}
            right={right}
            progress={progress}
            backLabel={tx('Back')}
            onBack={!root && canGoBack ? () => router.back() : undefined}
          />
          {top}
        </>
      }>
      <PageBar />
      <DashboardContent style={showNav ? styles.desktopStack : undefined}>{children}</DashboardContent>
      {footer || root ? null : <View style={{ height: Math.max(insets.bottom, md3Space.md) }} />}
    </Page>
  );

  if (!showNav) {
    return page;
  }
  return (
    <View style={styles.desktopShell}>
      {winClass === 'expanded' ? <PartnerSidebar /> : <PartnerNavRail />}
      <View style={styles.fill}>{page}</View>
    </View>
  );
}

/** Adaptive Tab Header: MD3 Small Top App Bar (64dp) on medium/expanded, clean header on compact. */
export function PartnerTabHeader({ title, subtitle, children }: { title: string; subtitle?: string; children?: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const winClass = useWindowClass();
  if (winClass !== 'compact') {
    return <PartnerTopBar title={title} subtitle={subtitle} right={children} />;
  }
  return (
    <View style={[styles.tabHeader, { paddingTop: insets.top }]}>
      <Row style={styles.tabRow} gap={md3Space.xs}>
        <View style={styles.fill}>
          <T size={18} weight={700} color={md3.onSurface} accessibilityRole="header" numberOfLines={1}>
            {title}
          </T>
          {subtitle ? (
            <T size={12} color={md3.onSurfaceVariant} numberOfLines={1}>
              {subtitle}
            </T>
          ) : null}
        </View>
        {children}
      </Row>
    </View>
  );
}

// ---------------------------------------------------------------- shared visual atoms

export function WorkImage({ work, box = 46 }: { work: Work; box?: number }) {
  return <ServiceImage name={workMeta[work].image} box={box} />;
}

/** Dashed amber demo bar clearly separated from production M3 UI. */
export function DemoBanner({
  text,
  action,
  onAction,
  style,
}: {
  text: string;
  action?: string;
  onAction?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.demo, style]}>
      <T size={12} weight={600} color={colors.amber} style={styles.fill}>
        {text}
      </T>
      {action && onAction ? <Button small kind="outline" icon={ChevronRight} title={action} onPress={onAction} /> : null}
    </View>
  );
}

export function LivePill({ live, label }: { live: boolean; label: string }) {
  return (
    <View style={[styles.livePill, live ? styles.livePillOn : styles.livePillOff]}>
      <View style={[styles.liveDot, { backgroundColor: live ? '#7CF0B0' : '#FFADAD' }]} />
      <T size={11.5} weight={700} color={colors.white} numberOfLines={1}>
        {label}
      </T>
    </View>
  );
}

/** Cross-platform bar chart rendered with RN Views using MD3 tonal tracks. */
export const MiniBarChart = memo(function MiniBarChart({
  data,
  unit = '',
  barColor = md3.primary,
}: {
  data: { label: string; value: number }[];
  unit?: string;
  barColor?: string;
}) {
  const max = Math.max(1, ...data.map(d => d.value));
  return (
    <View style={styles.chartWrap}>
      {data.map(d => {
        const heightPct = Math.max(8, Math.round((d.value / max) * 100));
        return (
          <View key={d.label} style={styles.chartCol}>
            <T size={10.5} weight={600} color={md3.onSurfaceVariant} numberOfLines={1}>
              {`${unit}${d.value >= 1000 ? `${(d.value / 1000).toFixed(1)}k` : d.value}`}
            </T>
            <View style={styles.chartTrack}>
              <View style={[styles.chartBar, { height: `${heightPct}%`, backgroundColor: barColor }]} />
            </View>
            <T size={11} weight={600} color={md3.onSurfaceVariant} numberOfLines={1}>
              {d.label}
            </T>
          </View>
        );
      })}
    </View>
  );
});

// ---------------------------------------------------------------- photo & document capture

export function PhotoDropzone({
  label,
  hint,
  uri,
  contextLabel,
  onChange,
  onPickFrom,
}: {
  label: string;
  hint?: string;
  uri?: string;
  contextLabel?: string;
  onChange: (uri: string) => void;
  onPickFrom?: (from: 'camera' | 'gallery') => void;
}) {
  const tx = useTx();
  const triggerPick = (from: 'camera' | 'gallery') => {
    if (onPickFrom) {
      onPickFrom(from);
    } else {
      pickPhoto(from, onChange);
    }
  };
  return (
    <View style={styles.photoWrap}>
      <Row>
        <T size={12.5} weight={600} color={md3.onSurface} style={styles.fill}>
          {label}
        </T>
        {uri ? <Tag text={tx('Added')} tone="ok" /> : null}
      </Row>
      {uri ? (
        <View style={styles.previewCard}>
          <Image source={{ uri }} style={styles.previewImg} accessibilityLabel={label} resizeMode="cover" />
          <View style={styles.fill}>
            <T size={13} weight={700} color={md3.onPrimaryContainer}>
              {tx('Photo attached')}
            </T>
            <T size={11.5} color={md3.onSurfaceVariant}>
              {tx('Tap Camera or Gallery to replace it.')}
            </T>
          </View>
        </View>
      ) : (
        <Pressable
          onPress={() => triggerPick('gallery')}
          accessibilityRole="button"
          accessibilityLabel={`${label}. ${tx('Choose photo')}`}
          style={({ pressed }) => [styles.dropzone, pressed && styles.pressed]}>
          <View style={styles.dropIcon}>
            <Upload size={18} color={md3.onSecondaryContainer} strokeWidth={2} />
          </View>
          <View style={styles.fill}>
            <T size={13} weight={600} color={md3.primary}>
              {tx('Attach a clear photo')}
            </T>
            <T size={11.5} color={md3.onSurfaceVariant}>
              {hint ?? tx('Well-lit, no glare, all corners visible')}
            </T>
          </View>
        </Pressable>
      )}
      <Row gap={md3Space.xs}>
        <Button
          small
          kind="outline"
          icon={Camera}
          title={tx('Camera')}
          onPress={() => triggerPick('camera')}
          style={styles.fill}
        />
        <Button
          small
          kind="outline"
          icon={Upload}
          title={tx('Gallery')}
          onPress={() => triggerPick('gallery')}
          style={styles.fill}
        />
      </Row>
    </View>
  );
}

export type RichDocSpec = DocSpec & {
  required?: boolean;
  requiresNumber?: boolean;
  description?: string;
  submitted?: boolean;
};

const docBadge: Record<DocState, [string, Tone]> = {
  missing: ['Needed', 'warn'],
  expired: ['Expired', 'bad'],
  soon: ['Expires soon', 'warn'],
  ok: ['Added', 'ok'],
};

function DocumentCard({
  spec,
  doc,
  review,
  onChange,
  onServerSubmit,
}: {
  spec: RichDocSpec;
  doc?: Doc;
  review?: { status: 'pending' | 'approved' | 'rejected'; reason?: string };
  onChange: (doc: Doc) => void;
  onServerSubmit?: (
    id: string,
    payload: { attachment?: PickedAttachment; docNumber?: string; expiryDate?: string },
  ) => Promise<void>;
}) {
  const tx = useTx();
  const saved = doc?.expires?.split('-').reverse().join('/') ?? '';
  const [date, setDate] = useState(saved);
  const [docNumber, setDocNumber] = useState('');
  const [pickedAttachment, setPickedAttachment] = useState<PickedAttachment | undefined>(undefined);
  const [submitting, setSubmitting] = useState(false);
  const [pickError, setPickError] = useState('');
  useEffect(() => {
    setDate(saved);
  }, [saved]);

  const state = docState(spec, doc);
  // Expiry and rejection always take precedence over an old approval.
  const [badgeText, tone]: [string, Tone] =
    state === 'expired'
      ? ['Expired', 'bad']
      : review?.status === 'rejected'
      ? ['Rejected', 'bad']
      : state === 'soon'
      ? ['Expires soon', 'warn']
      : review?.status === 'approved'
      ? ['Approved', 'ok']
      : review?.status === 'pending' && (doc?.uri || spec.submitted)
      ? ['Pending review', 'info']
      : state === 'missing' && spec.required === false
      ? ['Optional', 'plain']
      : docBadge[state];

  const parsed = parseDate(date);
  const left = parsed ? daysUntil(parsed) : null;
  const expiryHint =
    left === null
      ? tx('Enter expiry date as DD/MM/YYYY')
      : left < 0
      ? tx('Expired {{n}} days ago', { n: Math.abs(left) })
      : left === 0
      ? tx('Expires today')
      : left <= 30
      ? tx('Expires in {{n}} days', { n: left })
      : tx('Valid for {{n}} days', { n: left });

  const canSubmitServer =
    Boolean(onServerSubmit) &&
    !submitting &&
    Boolean(pickedAttachment || docNumber.trim() || (doc?.uri && parsed)) &&
    (date.trim() === '' || Boolean(parsed));

  const submitServer = async () => {
    if (!onServerSubmit || !canSubmitServer) return;
    setSubmitting(true);
    setPickError('');
    try {
      await onServerSubmit(spec.id, {
        attachment: pickedAttachment,
        docNumber: docNumber.trim() || undefined,
        expiryDate: spec.expires ? (parsed ?? undefined) : undefined,
      });
      setPickedAttachment(undefined);
      setDocNumber('');
    } catch (err) {
      setPickError(err instanceof Error ? err.message : tx('Document upload failed'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Section style={styles.docSection}>
      <Row>
        <IconBox icon={FileCheck} tone={tone === 'warn' ? 'warn' : tone === 'bad' ? 'bad' : tone === 'info' ? 'info' : 'ok'} box={40} />
        <View style={styles.fill}>
          <T size={14} weight={600} color={md3.onSurface}>
            {tx(spec.title)}
          </T>
          <T size={12} color={md3.onSurfaceVariant}>
            {spec.description
              ? tx(spec.description)
              : spec.expires
              ? tx('Photo and expiry date required')
              : tx('Clear photo required')}
          </T>
        </View>
        <Tag text={tx(badgeText)} tone={tone} />
      </Row>
      {review?.status === 'rejected' ? (
        <Note tone="bad" text={review.reason ?? tx('Please upload a clearer photo to resubmit.')} />
      ) : null}
      {pickError ? <Note tone="bad" text={pickError} /> : null}
      <PhotoDropzone
        label={tx('Photo of the document')}
        contextLabel={tx(spec.title)}
        uri={pickedAttachment?.uri ?? doc?.uri}
        onChange={uri => onChange({ ...doc, uri })}
        onPickFrom={
          onServerSubmit
            ? from => {
                void pickServerPhoto(
                  from,
                  spec.id,
                  att => {
                    setPickedAttachment(att);
                    onChange({ ...doc, uri: att.uri });
                  },
                  msg => setPickError(tx(msg)),
                );
              }
            : undefined
        }
      />
      {spec.requiresNumber ? (
        <Field
          label={tx('{{title}}: document number', { title: spec.title })}
          placeholder={tx('e.g. GJ-123456')}
          value={docNumber}
          onChangeText={setDocNumber}
        />
      ) : null}
      {spec.expires ? (
        <Field
          label={tx('{{title}}: valid until', { title: spec.title })}
          placeholder="DD/MM/YYYY"
          keyboardType="number-pad"
          value={date}
          note={date.length === 10 && parsed ? expiryHint : undefined}
          error={date.length === 10 && !parsed ? tx('Enter a real date') : undefined}
          onChangeText={v => {
            const masked = maskDate(v);
            setDate(masked);
            // Only commit complete valid dates (or explicit full clear) so editing never wipes saved expiry.
            if (masked === '') {
              onChange({ ...doc, expires: undefined });
            } else {
              const nextIso = parseDate(masked);
              if (nextIso) {
                onChange({ ...doc, expires: nextIso });
              }
            }
          }}
        />
      ) : null}
      {onServerSubmit ? (
        <Button
          small
          title={submitting ? tx('Uploading...') : tx('Submit document')}
          disabled={!canSubmitServer}
          onPress={() => void submitServer()}
        />
      ) : null}
    </Section>
  );
}

export function DocumentsList({
  specs,
  docs,
  reviews,
  onChange,
  onServerSubmit,
}: {
  specs: RichDocSpec[];
  docs: Record<string, Doc>;
  reviews?: Record<string, { status: 'pending' | 'approved' | 'rejected'; reason?: string }>;
  onChange: (id: string, doc: Doc) => void;
  onServerSubmit?: (
    id: string,
    payload: { attachment?: PickedAttachment; docNumber?: string; expiryDate?: string },
  ) => Promise<void>;
}) {
  return (
    <>
      {specs.map(s => (
        <DocumentCard
          key={s.id}
          spec={s}
          doc={docs[s.id]}
          review={reviews?.[s.id]}
          onChange={d => onChange(s.id, d)}
          onServerSubmit={onServerSubmit}
        />
      ))}
    </>
  );
}

// ---------------------------------------------------------------- handshake code

export function HandshakeCode({
  title,
  hint,
  expected,
  offlineCapable,
  onOk,
}: {
  title: string;
  hint?: string;
  expected: string;
  offlineCapable?: boolean;
  onOk: () => void;
}) {
  const tx = useTx();
  const [code, setCode] = useState('');
  const [wrong, setWrong] = useState(false);
  return (
    <Section style={styles.cardGap}>
      <Row>
        <IconBox icon={Lock} tone="info" box={40} />
        <View style={styles.fill}>
          <T size={14.5} weight={700} color={md3.onSurface}>
            {title}
          </T>
          <T size={12} color={md3.onSurfaceVariant}>
            {hint ?? tx('Ask the other person to read out the 4-digit code from their app.')}
          </T>
        </View>
        {offlineCapable ? <Tag tone="plain" text={tx('Offline OK')} /> : null}
      </Row>
      <CodeInput
        value={code}
        onChange={v => {
          setCode(v);
          setWrong(false);
        }}
        length={4}
        label={title}
      />
      {wrong ? <Note tone="bad" text={tx('That code does not match. Ask for it again.')} /> : null}
      <Button
        title={tx('Confirm code')}
        disabled={code.length !== 4}
        onPress={() => (code === expected ? onOk() : setWrong(true))}
      />
      <DemoBanner text={tx('Demo code: {{code}}', { code: expected })} />
    </Section>
  );
}

const styles = themed(() => ({
  fill: { flex: 1, minWidth: 0 },
  pressed: { opacity: 0.82, transform: [{ scale: 0.97 }] },
  desktopShell: { flex: 1, flexDirection: 'row', backgroundColor: md3.surface },
  desktopInner: { width: '100%', maxWidth: md3Breakpoints.maxContentWidth, alignSelf: 'center' },
  desktopPageContent: { paddingBottom: md3Space.lg },
  desktopStack: { gap: md3Space.xs, paddingTop: md3Space.xs },

  // MD3 Navigation Rail (Medium 600–839dp)
  rail: {
    width: 80,
    backgroundColor: md3.surfaceContainer,
    borderRightWidth: 1,
    borderRightColor: md3.outlineVariant,
    alignItems: 'center',
    paddingTop: md3Space.md,
    paddingBottom: md3Space.sm,
    gap: md3Space.sm,
  },
  railFab: {
    width: 56,
    height: 56,
    borderRadius: md3Shape.large,
    borderCurve: 'continuous',
    backgroundColor: md3.primaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  railList: { alignItems: 'center', gap: md3Space.sm, paddingTop: md3Space.xs },
  railItem: { width: 68, alignItems: 'center', gap: md3Space.xxs },
  railIndicator: {
    width: 56,
    height: 32,
    borderRadius: md3Shape.full,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  railIndicatorOn: { backgroundColor: md3.secondaryContainer },

  // MD3 Standard Navigation Drawer (Expanded >= 840dp)
  drawer: {
    width: 268,
    backgroundColor: md3.surfaceContainer,
    borderRightWidth: 1,
    borderRightColor: md3.outlineVariant,
  },
  drawerHeader: {
    height: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: md3Space.sm,
    paddingHorizontal: md3Space.md,
    borderBottomWidth: 1,
    borderBottomColor: md3.outlineVariant,
  },
  drawerBody: { flex: 1, paddingHorizontal: md3Space.sm, paddingTop: md3Space.sm, paddingBottom: md3Space.md, gap: md3Space.sm },
  drawerDivider: { height: 1, backgroundColor: md3.outlineVariant, marginVertical: md3Space.xs, marginHorizontal: md3Space.sm },
  branchBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: md3Space.xs + 2,
    paddingHorizontal: md3Space.sm,
    paddingVertical: md3Space.xs + 2,
    borderRadius: md3Shape.large,
    borderCurve: 'continuous',
    backgroundColor: md3.primaryContainer,
  },
  sideNavScroll: { gap: md3Space.xs, paddingBottom: md3Space.sm },
  navGroup: { gap: 2 },
  navGroupLabel: { paddingHorizontal: md3Space.md, paddingTop: md3Space.xs, paddingBottom: md3Space.xxs },
  drawerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: md3Space.sm,
    minHeight: 48,
    paddingHorizontal: md3Space.md,
    borderRadius: md3Shape.full,
  },
  drawerItemOn: { backgroundColor: md3.secondaryContainer },
  drawerBadge: {
    minWidth: 22,
    height: 22,
    borderRadius: md3Shape.full,
    borderCurve: 'continuous',
    paddingHorizontal: 6,
    backgroundColor: md3.error,
    alignItems: 'center',
    justifyContent: 'center',
  },
  m3Badge: {
    position: 'absolute',
    top: -2,
    right: 4,
    minWidth: 16,
    height: 16,
    borderRadius: md3Shape.full,
    paddingHorizontal: 4,
    backgroundColor: md3.error,
    alignItems: 'center',
    justifyContent: 'center',
  },
  m3Dot: {
    position: 'absolute',
    top: 4,
    right: 14,
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: md3.error,
  },
  sideAlertDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: md3.error },
  sideFooter: {
    borderTopWidth: 1,
    borderTopColor: md3.outlineVariant,
    paddingTop: md3Space.sm,
    paddingHorizontal: md3Space.xs,
  },

  // White Top App Bar with bold HH24 corner swooshes (desktop)
  navPatternWrap: { overflow: 'hidden' },
  navPatternRounded: {
    borderBottomLeftRadius: 26,
    borderBottomRightRadius: 26,
    borderCurve: 'continuous',
  },
  topBarLayer: { zIndex: 1 },
  topBar: {
    height: 68,
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: md3.surfaceContainerLowest,
    borderBottomWidth: 1,
    borderBottomColor: md3.outlineVariant,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: md3Space.lg,
    gap: md3Space.sm,
  },
  onlineChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 38,
    paddingHorizontal: md3Space.md,
    borderRadius: md3Shape.full,
    borderWidth: 1,
  },
  onlineChipOn: { backgroundColor: colors.greenTint, borderColor: colors.good },
  onlineChipOff: { backgroundColor: md3.surfaceContainerLowest, borderColor: md3.outlineVariant },
  navIconBtn: {
    width: 40,
    height: 40,
    borderRadius: md3Shape.full,
    backgroundColor: md3.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: md3.outlineVariant,
    alignItems: 'center',
    justifyContent: 'center',
    ...md3Elevation.level1,
  },
  navIconDot: {
    position: 'absolute',
    top: 7,
    right: 7,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: md3.error,
    borderWidth: 1.5,
    borderColor: md3.surfaceContainerLowest,
  },
  avatarChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: md3Space.xs,
    height: 40,
    paddingLeft: 4,
    paddingRight: md3Space.sm + 2,
    borderRadius: md3Shape.full,
    backgroundColor: md3.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: md3.outlineVariant,
    maxWidth: 180,
    ...md3Elevation.level1,
  },
  avatarCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: md3.secondaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarName: { flexShrink: 1 },
  statusDot: { width: 8, height: 8, borderRadius: 4 },

  // Compact header
  tabHeader: { backgroundColor: md3.surface, borderBottomWidth: 1, borderBottomColor: md3.outlineVariant },
  tabRow: { minHeight: 60, paddingLeft: md3Space.md, paddingRight: md3Space.sm, paddingVertical: 6 },

  cardGap: { gap: md3Space.sm },
  demo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: md3Space.sm,
    padding: md3Space.sm,
    borderRadius: md3Shape.medium,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.amber,
    backgroundColor: colors.amberTint,
  },
  livePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: md3Space.sm,
    paddingVertical: 5,
    borderRadius: md3Shape.full,
    borderWidth: 1,
  },
  livePillOn: { backgroundColor: 'rgba(10,122,67,0.42)', borderColor: 'rgba(124,240,176,0.55)' },
  livePillOff: { backgroundColor: 'rgba(186,26,26,0.48)', borderColor: 'rgba(255,180,171,0.6)' },
  liveDot: { width: 7, height: 7, borderRadius: 4 },
  chartWrap: { flexDirection: 'row', alignItems: 'flex-end', gap: md3Space.xs, height: 152, paddingTop: md3Space.xs },
  chartCol: { flex: 1, alignItems: 'center', gap: 6, height: '100%' },
  chartTrack: {
    flex: 1,
    width: '68%',
    maxWidth: 42,
    justifyContent: 'flex-end',
    backgroundColor: md3.surfaceContainerHighest,
    borderRadius: md3Shape.small,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  chartBar: { width: '100%', borderRadius: md3Shape.small, borderCurve: 'continuous' },
  photoWrap: { gap: md3Space.xs + 2 },
  previewCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: md3Space.sm,
    padding: md3Space.xs + 2,
    borderRadius: md3Shape.medium,
    borderCurve: 'continuous',
    backgroundColor: md3.primaryContainer,
  },
  previewImg: { width: 76, height: 58, borderRadius: md3Shape.small, borderCurve: 'continuous', backgroundColor: md3.surfaceContainerHighest },
  dropzone: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: md3Space.sm,
    padding: md3Space.sm,
    borderRadius: md3Shape.medium,
    borderCurve: 'continuous',
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: md3.outline,
    backgroundColor: md3.surfaceContainerLow,
  },
  dropIcon: {
    width: 40,
    height: 40,
    borderRadius: md3Shape.full,
    backgroundColor: md3.secondaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  docSection: { gap: md3Space.sm },
}));
