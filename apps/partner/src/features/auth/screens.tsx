import React from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { LanguageScreen, LoginScreen, OtpScreen } from '@core/kit';
import { useStore } from '../../lib/store';

export function Language() {
  const { state, set } = useStore();
  return (
    <LanguageScreen
      value={state.language}
      onPick={language => {
        set(() => ({ language }));
        router.replace('/');
      }}
    />
  );
}
export const Login = () => <LoginScreen app="Happy Health 24 Partner" onSubmit={phone => router.push({ pathname: '/otp', params: { phone } })} />;
export function Otp() {
  const { phone } = useLocalSearchParams<{ phone: string }>();
  const { set } = useStore();
  return (
    <OtpScreen
      phone={phone}
      onVerified={() => {
        set(() => ({ phone, verified: true }));
        router.replace('/');
      }}
    />
  );
}
