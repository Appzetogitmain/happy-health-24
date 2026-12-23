import i18n from 'i18next';
import { useTranslation } from 'react-i18next';

type Values = Record<string, string | number>;

/**
 * Text whose key is the English sentence itself. Used by the service screens.
 * A language adds its own words in the `app` namespace; a missing one shows English.
 */
export const tx = (text: string, values?: Values): string =>
  (i18n.t as unknown as (key: string, options: object) => string)(text, {
    ns: 'app',
    nsSeparator: false,
    keySeparator: false,
    defaultValue: text,
    ...values,
  });
export type Tx = typeof tx;

/** The same, and redraws the screen when the language changes. */
export function useTx(): Tx {
  useTranslation();
  return tx;
}
