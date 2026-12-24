import React from 'react';
import { Stack } from 'expo-router';
import { AppShell } from '@core/kit';
import { Provider, useStore } from '../src/lib/store';

function Shell() {
  const { state, ready } = useStore();
  return ready ? (
    <AppShell language={state.language} night={state.night} contrast={state.contrast}>
      <Stack screenOptions={{ headerShown: false }} />
    </AppShell>
  ) : null;
}

export default function Layout() {
  return (
    <Provider>
      <Shell />
    </Provider>
  );
}
