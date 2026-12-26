import React from 'react';
import { Stack } from 'expo-router';
import { PartnerShell } from '../src/components/PartnerShell';
import { Provider, useStore } from '../src/lib/store';

const MEMBER_PAGES = [
  '(tabs)',
  '(onboarding)/bank-tax',
  '(onboarding)/category',
  '(onboarding)/documents',
  '(onboarding)/plan',
  '(onboarding)/status',
  'bookings/[id]',
  'branches',
  'choose-services',
  'compliance',
  'fleet',
  'insights',
  'pin',
  'promotions',
  'reviews',
  'schedule',
  'services',
  'setup/[id]',
  'staff',
  'support',
];

function Shell() {
  const { state, ready } = useStore();
  return ready ? (
    <PartnerShell
      language={state.language}
      theme={state.theme}
      contrast={state.contrast}
      textScale={state.textScale}>
      <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
        {/* A direct link to any of these pages goes to the login screen first. */}
        <Stack.Protected guard={state.verified && !!state.business}>
          {MEMBER_PAGES.map(name => (
            <Stack.Screen key={name} name={name} />
          ))}
        </Stack.Protected>
      </Stack>
    </PartnerShell>
  ) : null;
}

export default function Layout() {
  return (
    <Provider>
      <Shell />
    </Provider>
  );
}
