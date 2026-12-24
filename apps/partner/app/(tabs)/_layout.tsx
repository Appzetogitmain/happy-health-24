import React from 'react';
import { Redirect, Tabs } from 'expo-router';
import { useTx } from '@shared/i18n';
import { colors, font } from '@shared/theme';
import { CalendarDays, House, IndianRupee, User, type LucideIcon } from '@shared/icons';
import { useStore } from '../../src/lib/store';

export default function TabsLayout() {
  const { state } = useStore();
  const tx = useTx();
  if (!state.approved || !state.category) {
    return <Redirect href="/" />;
  }
  const tab = (title: string, Icon: LucideIcon) => ({
    title: tx(title),
    tabBarIcon: ({ color }: { color: unknown }) => <Icon size={22} color={color as string} />,
  });
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.link,
        tabBarInactiveTintColor: colors.sub,
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.line },
        tabBarLabelStyle: { fontFamily: font[600] },
      }}>
      <Tabs.Screen name="today" options={tab('Today', House)} />
      <Tabs.Screen name="bookings" options={tab('Bookings', CalendarDays)} />
      <Tabs.Screen name="wallet" options={tab('Wallet', IndianRupee)} />
      <Tabs.Screen name="account" options={tab('Account', User)} />
    </Tabs>
  );
}
