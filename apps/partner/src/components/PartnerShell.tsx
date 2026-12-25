import React, { useEffect } from 'react';
import { useColorScheme } from 'react-native';
import { useFonts } from 'expo-font';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { setLook } from '@shared/theme';
import { setLanguage, type LanguageCode } from '@shared/i18n';
import { ToastHost } from '@shared/components/Toast';
import { TextScale } from '@shared/components/ui';
import { Roboto_400Regular } from '@expo-google-fonts/roboto/400Regular';
import { Roboto_500Medium } from '@expo-google-fonts/roboto/500Medium';
import { Roboto_600SemiBold } from '@expo-google-fonts/roboto/600SemiBold';
import { Roboto_700Bold } from '@expo-google-fonts/roboto/700Bold';
import { Roboto_800ExtraBold } from '@expo-google-fonts/roboto/800ExtraBold';
import type { ThemeChoice } from '../lib/store';

/**
 * Loads Roboto (400–800) under the family keys referenced by `shared/theme.ts`
 * so the Partner app renders entirely in Roboto without touching shared packages
 * used by User and Rider.
 */
const fonts = {
  'Inter-Regular': Roboto_400Regular,
  'Inter-Medium': Roboto_500Medium,
  'Inter-SemiBold': Roboto_600SemiBold,
  'Inter-Bold': Roboto_700Bold,
  'Inter-ExtraBold': Roboto_800ExtraBold,
};

/**
 * Fonts, light/dark/system theme, high contrast, text scale, language and toasts.
 * Mirrors the User app's `Themed` wrapper without changing shared mobile-core (used by Rider).
 */
export function PartnerShell({
  language,
  theme = 'phone',
  contrast = false,
  textScale = 1,
  children,
}: {
  language?: LanguageCode;
  theme?: ThemeChoice;
  contrast?: boolean;
  textScale?: number;
  children: React.ReactNode;
}) {
  const [loaded, failed] = useFonts(fonts);
  const phoneDark = useColorScheme() === 'dark';
  useEffect(() => {
    setLanguage(language ?? 'en');
  }, [language]);

  const dark = theme === 'dark' || (theme === 'phone' && phoneDark);
  const look = setLook({ dark, contrast });
  if (!loaded && !failed) {
    return null;
  }
  return (
    <SafeAreaProvider>
      <TextScale.Provider value={textScale}>
        <React.Fragment key={look}>
          {children}
          <ToastHost />
        </React.Fragment>
      </TextScale.Provider>
    </SafeAreaProvider>
  );
}
