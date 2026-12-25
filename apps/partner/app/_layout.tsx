import React from 'react';
import { Stack } from 'expo-router';
import { PartnerShell } from '../src/components/PartnerShell';
import { Provider, useStore } from '../src/lib/store';

function Shell() {
  const { state, ready } = useStore();
  return ready ? (
    <PartnerShell
      language={state.language}
      theme={state.theme}
      contrast={state.contrast}
      textScale={state.textScale}>
      <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }} />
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
