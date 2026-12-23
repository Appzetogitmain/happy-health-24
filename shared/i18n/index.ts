import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { en } from './en';
import { gu } from './gu';
import { hi } from './hi';
import type { LanguageCode } from './languages';

export * from './languages';
export { tx, useTx, type Tx } from './tx';

const resources = { en: { translation: en }, hi: { translation: hi }, gu: { translation: gu } };

/** Languages with text in the app today. The rest show English. */
export const translated: readonly LanguageCode[] = ['en', 'hi', 'gu'];
export const isTranslated = (code: LanguageCode) => translated.includes(code);

i18n.use(initReactI18next).init({
  resources,
  lng: 'en',
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
  returnNull: false,
  initAsync: false,
});

export const setLanguage = (code: LanguageCode) => i18n.changeLanguage(code);
export { i18n };
