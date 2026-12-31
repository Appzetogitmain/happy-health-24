import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { setLanguage, type LanguageCode } from '@shared/i18n';
import { isUserApiConfigured, logoutPatientSession } from '../lib/api';
import { unregisterUserFcmToken } from '../lib/firebase';

export type Gender = 'male' | 'female' | 'other';
export type Profile = {
  name: string;
  /** YYYY-MM-DD */
  dob: string;
  gender: Gender;
  email?: string;
  photoUri?: string;
  bloodGroup?: string;
  conditions: string[];
  allergies?: string;
};
export type Consent = {
  terms: boolean;
  shareWithProviders: boolean;
  adult: boolean;
  whatsapp: boolean;
  offers: boolean;
  /** When the person agreed, and to which version of the text. */
  agreedAt: string;
  version: number;
};
export type Session = {
  language?: LanguageCode;
  introSeen: boolean;
  phone?: string;
  verified: boolean;
  authToken?: string;
  accountId?: string;
  consent?: Consent;
  profile?: Profile;
  permissionsSeen: boolean;
  unlock?: { biometric: boolean; pin: boolean };
};

export const emptySession: Session = { introSeen: false, verified: false, permissionsSeen: false };
const KEY = 'session.v1';

type Store = {
  session: Session;
  /** False until the saved session has been read from the phone. */
  ready: boolean;
  update: (change: Partial<Session>) => void;
  logout: () => void;
};
const Context = createContext<Store | null>(null);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session>(emptySession);
  const [ready, setReady] = useState(false);
  const loaded = useRef(false);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then(text => {
        if (text) {
          setSession({ ...emptySession, ...JSON.parse(text) });
        }
      })
      // A damaged save must never stop the app from opening: start fresh.
      .catch(() => {})
      .finally(() => {
        loaded.current = true;
        setReady(true);
      });
  }, []);

  useEffect(() => {
    if (loaded.current) {
      AsyncStorage.setItem(KEY, JSON.stringify(session)).catch(() => {});
    }
  }, [session]);

  useEffect(() => {
    setLanguage(session.language ?? 'en');
  }, [session.language]);

  const update = useCallback((change: Partial<Session>) => setSession(s => ({ ...s, ...change })), []);
  const logout = useCallback(() => {
    setSession(s => {
      if (isUserApiConfigured() && s.authToken) {
        void unregisterUserFcmToken(s.authToken).finally(() => {
          void logoutPatientSession(s.authToken!).catch(() => {});
        });
      }
      return { ...emptySession, language: s.language, introSeen: true };
    });
  }, []);
  const value = useMemo(() => ({ session, ready, update, logout }), [session, ready, update, logout]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useSession() {
  const store = useContext(Context);
  if (!store) {
    throw new Error('useSession must be used inside SessionProvider');
  }
  return store;
}
