import React, { useRef } from 'react';
import { useColorScheme } from 'react-native';
import { useFonts } from 'expo-font';
import type { NavigationState } from '@react-navigation/native';
import { setLook } from '@shared/theme';
import { initialWindowMetrics, SafeAreaProvider } from 'react-native-safe-area-context';
import '@shared/i18n';
import { RootNavigator } from './src/navigation/RootNavigator';
import { SessionProvider } from './src/store/session';
import { DemoProvider, useDemo } from './src/store/demo';
import { ToastHost } from '@shared/components/Toast';
import { TextScale } from '@shared/components/ui';
import interBold from './assets/fonts/Inter-Bold.ttf';
import interExtraBold from './assets/fonts/Inter-ExtraBold.ttf';
import interMedium from './assets/fonts/Inter-Medium.ttf';
import interRegular from './assets/fonts/Inter-Regular.ttf';
import interSemiBold from './assets/fonts/Inter-SemiBold.ttf';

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

/** The names match `font` in shared/theme. */
const fonts = {
  'Inter-Regular': interRegular,
  'Inter-Medium': interMedium,
  'Inter-SemiBold': interSemiBold,
  'Inter-Bold': interBold,
  'Inter-ExtraBold': interExtraBold,
};

export default function App() {
  const [loaded, failed] = useFonts(fonts);
  // If a font cannot load, the phone's own is used rather than a blank screen.
  if (!loaded && !failed) {
    return null;
  }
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
