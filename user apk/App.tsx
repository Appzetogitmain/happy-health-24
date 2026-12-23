import React, { useRef } from 'react';
import { useColorScheme } from 'react-native';
import type { NavigationState } from '@react-navigation/native';
import { setLook } from '@shared/theme';
import { initialWindowMetrics, SafeAreaProvider } from 'react-native-safe-area-context';
import '@shared/i18n';
import { RootNavigator } from './src/navigation/RootNavigator';
import { SessionProvider } from './src/store/session';
import { DemoProvider, useDemo } from './src/store/demo';
import { ToastHost } from '@shared/components/Toast';
import { TextScale } from '@shared/components/ui';

/** Theme, contrast and text size. A change redraws the whole app, and the open pages stay open. */
function Themed() {
  const { theme, contrast, textScale } = useDemo().demo;
  const phoneDark = useColorScheme() === 'dark';
  const kept = useRef<NavigationState | undefined>(undefined);
  const key = setLook({ dark: theme === 'dark' || (theme === 'phone' && phoneDark), contrast });
  return (
    <TextScale.Provider value={textScale}>
      <React.Fragment key={key}>
        <RootNavigator kept={kept} />
        <ToastHost />
      </React.Fragment>
    </TextScale.Provider>
  );
}

export default function App() {
  return (
    // Known at launch, so the first frame is drawn without waiting for a measurement.
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <SessionProvider>
        <DemoProvider>
          <Themed />
        </DemoProvider>
      </SessionProvider>
    </SafeAreaProvider>
  );
}
