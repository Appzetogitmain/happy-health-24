import React from 'react';
import { Platform } from 'react-native';
import { Redirect, Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTx } from '@shared/i18n';
import { colors, font } from '@shared/theme';
import { CalendarDays, ClipboardList, House, IndianRupee, User, type LucideIcon } from '@shared/icons';
import { isSessionExpired } from '../../src/lib/auth';
import { isMobileApiConfigured } from '../../src/lib/api';
import { useStore } from '../../src/lib/store';

export default function TabsLayout() {
  const { state } = useStore();
  const tx = useTx();
  const insets = useSafeAreaInsets();
  if (!state.verified || !state.session || isSessionExpired(state.session) || (!isMobileApiConfigured() && !state.approved) || !state.role) {
    return <Redirect href="/" />;
  }
  const tab = (title: string, Icon: LucideIcon, badge?: number) => ({
    title: tx(title),
    tabBarIcon: ({ color }: { color: unknown }) => <Icon size={21} color={color as string} />,
    tabBarBadge: badge && badge > 0 ? badge : undefined,
  });
  const pendingCount = state.online ? state.jobs.filter(j => j.status === 'offered').length : 0;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.link,
        tabBarInactiveTintColor: colors.sub,
        tabBarStyle: {
          position: 'absolute',
          left: 12,
          right: 12,
          bottom: Math.max(insets.bottom, 12),
          height: 62,
          paddingTop: 6,
          paddingBottom: 8,
          borderRadius: 24,
          backgroundColor: colors.surface,
          borderWidth: 1,
          borderTopWidth: 1,
          borderColor: colors.line,
          ...Platform.select({
            ios: {
              shadowColor: '#000',
              shadowOpacity: 0.16,
              shadowRadius: 12,
              shadowOffset: { width: 0, height: 4 },
            },
            android: {
              elevation: 8,
            },
          }),
        },
        tabBarLabelStyle: { fontFamily: font[600], fontSize: 10.5 },
      }}>
      <Tabs.Screen name="home" options={tab('Home', House)} />
      <Tabs.Screen name="requests" options={tab('Requests', ClipboardList, pendingCount)} />
      <Tabs.Screen name="jobs" options={tab('Bookings', CalendarDays)} />
      <Tabs.Screen name="earnings" options={tab('Earnings', IndianRupee)} />
      <Tabs.Screen name="profile" options={tab('Profile', User)} />
    </Tabs>
  );
}
