import React from 'react';
import { router } from 'expo-router';
import { LanguageScreen } from '@core/kit';
import { applyAuthenticatedSession, useStore } from '../../lib/store';
import { RiderAuthScreen, type RiderAuthPayload } from './RiderAuthScreen';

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

export function Login() {
  const { state, set } = useStore();

  const handleAuthenticated = (payload: RiderAuthPayload) => {
    set(() => ({
      language: payload.locale,
      ...applyAuthenticatedSession(payload.session, payload.jobs),
    }));
    router.replace('/home');
  };

  return (
    <RiderAuthScreen
      initialLocale={state.language === 'hi' ? 'hi' : 'en'}
      onAuthenticated={handleAuthenticated}
    />
  );
}

export function Otp() {
  return <Login />;
}
