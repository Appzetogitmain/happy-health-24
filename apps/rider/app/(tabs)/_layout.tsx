import React from 'react';
import { Redirect, Tabs } from 'expo-router';
import { useTx } from '@shared/i18n';
import { colors, font } from '@shared/theme';
import { Bike, House, IndianRupee, User, type LucideIcon } from '@shared/icons';
import { useStore } from '../../src/lib/store';

export default function TabsLayout() {
  const { state } = useStore();
  const tx = useTx();
  if (!state.approved || !state.role) {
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
      <Tabs.Screen name="home" options={tab('Home', House)} />
      <Tabs.Screen name="jobs" options={tab('Jobs', Bike)} />
      <Tabs.Screen name="earnings" options={tab('Earnings', IndianRupee)} />
      <Tabs.Screen name="profile" options={tab('Profile', User)} />
    </Tabs>
  );
}
