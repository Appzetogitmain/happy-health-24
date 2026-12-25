import React from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';
import { Redirect, router, Tabs } from 'expo-router';
import Svg, { Path } from 'react-native-svg';
import { useTx } from '@shared/i18n';
import { isDark, themed } from '@shared/theme';
import { T } from '@shared/components/ui';
import { CalendarDays, House, IndianRupee, Plus, User, type LucideIcon } from '../../src/components/icons';
import { PartnerNavRail, PartnerSidebar, useWindowClass } from '../../src/components/PartnerUI';
import { hh24Brand, md3, md3Shape, md3Space } from '../../src/theme/md3';
import { listingHidden, useStore } from '../../src/lib/store';

type NavTabItem = {
  key: string;
  label: string;
  icon: LucideIcon;
  routeKey?: string;
  href?: string;
  badge?: number;
  alert?: boolean;
  center?: boolean;
};

type CustomTabBarProps = Parameters<NonNullable<React.ComponentProps<typeof Tabs>['tabBar']>>[0];

const BAR_SVG_H = 88;
const BAR_PAD_X = 4;
const BAR_TOP_Y = 15;
const BAR_BOT_Y = 81;
const BAR_PEAK_Y = 2;
const BAR_RADIUS = (BAR_BOT_Y - BAR_TOP_Y) / 2; // 33dp stadium corners
const BUMP_HALF = 58;

function buildBarPath(width: number, dy = 0) {
  const cx = width / 2;
  const left = BAR_PAD_X + BAR_RADIUS;
  const right = width - BAR_PAD_X - BAR_RADIUS;
  const top = BAR_TOP_Y + dy;
  const bot = BAR_BOT_Y + dy;
  const peak = BAR_PEAK_Y + dy;
  return [
    `M ${left} ${top}`,
    `L ${cx - BUMP_HALF} ${top}`,
    `C ${cx - 38} ${top} ${cx - 28} ${peak} ${cx} ${peak}`,
    `C ${cx + 28} ${peak} ${cx + 38} ${top} ${cx + BUMP_HALF} ${top}`,
    `L ${right} ${top}`,
    `A ${BAR_RADIUS} ${BAR_RADIUS} 0 0 1 ${right} ${bot}`,
    `L ${left} ${bot}`,
    `A ${BAR_RADIUS} ${BAR_RADIUS} 0 0 1 ${left} ${top}`,
    'Z',
  ].join(' ');
}

/**
 * Floating curved bottom navigation bar with a smooth center dome bump and
 * raised Trust Blue action button (matching the uploaded reference layout).
 */
function PartnerTabBar({
  state,
  emitter,
  navigateToTab,
  insets,
  newCount,
  hasAlert,
}: CustomTabBarProps & { newCount: number; hasAlert: boolean }) {
  const tx = useTx();
  const { width: winWidth } = useWindowDimensions();
  const barWidth = Math.max(280, Math.min(winWidth - md3Space.md * 2, 420));
  const routeKeyOf = (name: string) => state.routes.find(r => r.name === name)?.key;
  const activeRouteName = state.routes[state.index]?.name;
  const dark = isDark();

  const items: NavTabItem[] = [
    { key: 'today', label: 'Today', icon: House, routeKey: routeKeyOf('today') },
    { key: 'bookings', label: 'Bookings', icon: CalendarDays, routeKey: routeKeyOf('bookings'), badge: newCount || undefined },
    { key: 'services', label: 'Services', icon: Plus, href: '/choose-services', center: true },
    { key: 'wallet', label: 'Wallet', icon: IndianRupee, routeKey: routeKeyOf('wallet') },
    { key: 'account', label: 'Account', icon: User, routeKey: routeKeyOf('account'), alert: hasAlert },
  ];

  const barPath = buildBarPath(barWidth);
  const shadowOuter = buildBarPath(barWidth, 4);
  const shadowInner = buildBarPath(barWidth, 2);

  return (
    <View
      pointerEvents="box-none"
      style={[styles.barWrap, { paddingBottom: Math.max(insets.bottom, md3Space.xs + 2) }]}>
      <View style={[styles.barStage, { width: barWidth }]} accessibilityRole="tablist">
        <Svg
          width={barWidth}
          height={BAR_SVG_H}
          viewBox={`0 0 ${barWidth} ${BAR_SVG_H}`}
          pointerEvents="none"
          style={styles.barSvg}>
          <Path d={shadowOuter} fill={dark ? 'rgba(0, 0, 0, 0.24)' : 'rgba(38, 55, 70, 0.06)'} />
          <Path d={shadowInner} fill={dark ? 'rgba(0, 0, 0, 0.32)' : 'rgba(38, 55, 70, 0.08)'} />
          <Path d={barPath} fill={md3.surfaceContainerLowest} stroke={md3.outlineVariant} strokeWidth={1} />
        </Svg>

        <View style={styles.tabRow}>
          {items.map(item => {
            const on = activeRouteName === item.key;
            const Icon = item.icon;
            const label = tx(item.label);
            const onPress = () => {
              if (item.href) {
                router.push(item.href as never);
                return;
              }
              if (!item.routeKey) {
                return;
              }
              const event = emitter.emit({ type: 'tabPress', target: item.routeKey, canPreventDefault: true });
              if (!on && !event.defaultPrevented) {
                navigateToTab(item.routeKey);
              }
            };

            if (item.center) {
              return (
                <Pressable
                  key={item.key}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: false }}
                  accessibilityLabel={label}
                  onPress={onPress}
                  style={({ pressed }) => [styles.tabItem, styles.centerTab, pressed && styles.pressed]}>
                  <View style={styles.centerFab}>
                    <Icon size={23} color={md3.onPrimary} strokeWidth={2.5} />
                  </View>
                  <T size={11} weight={600} color={md3.onSurface} numberOfLines={1} maxFontSizeMultiplier={1.15}>
                    {label}
                  </T>
                </Pressable>
              );
            }

            const iconColor = on ? md3.primary : md3.onSurfaceVariant;
            return (
              <Pressable
                key={item.key}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                accessibilityLabel={label}
                onPress={onPress}
                style={({ pressed }) => [styles.tabItem, pressed && styles.pressed]}>
                <View style={styles.iconWrap}>
                  <Icon size={21} color={iconColor} strokeWidth={on ? 2.4 : 1.9} />
                  {item.alert ? <View style={styles.dot} /> : null}
                  {item.badge ? (
                    <View style={styles.badge}>
                      <T size={9.5} weight={700} color={md3.onError} maxFontSizeMultiplier={1}>
                        {item.badge > 9 ? '9+' : item.badge}
                      </T>
                    </View>
                  ) : null}
                </View>
                <T size={11} weight={on ? 700 : 500} color={iconColor} numberOfLines={1} maxFontSizeMultiplier={1.15}>
                  {label}
                </T>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}

/** 3-tier Material 3 Adaptive Navigation: Bar (<600) -> Rail (600–839) -> Drawer (840+). */
export default function TabsLayout() {
  const { state } = useStore();
  const winClass = useWindowClass();
  if (!state.verified || !state.business) {
    return <Redirect href="/" />;
  }
  const newCount = state.bookings.filter(b => b.status === 'new').length;
  const hasAlert = listingHidden(state);

  const tabs = (
    <Tabs
      tabBar={props =>
        winClass === 'compact' ? <PartnerTabBar {...props} newCount={newCount} hasAlert={hasAlert} /> : null
      }
      screenOptions={{ headerShown: false }}>
      <Tabs.Screen name="today" />
      <Tabs.Screen name="bookings" />
      <Tabs.Screen name="wallet" />
      <Tabs.Screen name="account" />
    </Tabs>
  );

  if (winClass === 'compact') {
    return tabs;
  }
  return (
    <View style={styles.adaptiveShell}>
      {winClass === 'expanded' ? <PartnerSidebar /> : <PartnerNavRail />}
      <View style={styles.fill}>{tabs}</View>
    </View>
  );
}

const styles = themed(() => ({
  adaptiveShell: { flex: 1, flexDirection: 'row', backgroundColor: md3.surface },
  fill: { flex: 1, minWidth: 0 },
  barWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
  },
  barStage: {
    height: BAR_SVG_H,
    position: 'relative',
  },
  barSvg: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
  tabRow: {
    position: 'absolute',
    left: BAR_PAD_X + 10,
    right: BAR_PAD_X + 10,
    top: 0,
    bottom: BAR_SVG_H - BAR_BOT_Y + 9,
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 3,
    minHeight: 46,
  },
  centerTab: {
    gap: 3,
  },
  centerFab: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: md3.primary,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 4px 12px rgba(23, 107, 135, 0.34)',
  },
  iconWrap: {
    width: 28,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  pressed: { opacity: 0.78 },
  dot: {
    position: 'absolute',
    top: 0,
    right: 1,
    width: 7,
    height: 7,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: md3.surfaceContainerLowest,
    backgroundColor: hh24Brand.coral,
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -6,
    minWidth: 15,
    height: 15,
    borderRadius: md3Shape.full,
    paddingHorizontal: 3.5,
    backgroundColor: hh24Brand.coral,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
