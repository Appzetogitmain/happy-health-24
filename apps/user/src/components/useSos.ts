import { useEffect, useRef } from 'react';
import { AccessibilityInfo } from 'react-native';
import { notify } from '@shared/components/Toast';
import { useTx } from '@shared/i18n';
import { useNav } from '../navigation/routes';

/** Two taps this close together count as one double tap. */
export const DOUBLE_TAP = 700;
/** With a screen reader each tap is itself a double tap, so people get longer. */
const SLOW_TAP = 4000;

/** Opens the SOS countdown on the second quick tap, so a pocket or a slip cannot start it. */
export function useSos() {
  const nav = useNav();
  const tx = useTx();
  const last = useRef(0);
  const reader = useRef(false);
  const hint = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(hint.current), []);
  return () => {
    AccessibilityInfo.isScreenReaderEnabled()
      .then(on => {
        reader.current = on;
      })
      .catch(() => {});
    const now = Date.now();
    clearTimeout(hint.current);
    if (now - last.current <= (reader.current ? SLOW_TAP : DOUBLE_TAP)) {
      last.current = 0;
      notify('');
      nav.navigate('SosCountdown');
    } else {
      last.current = now;
      // Only said when no second tap came, so it never covers the countdown.
      hint.current = setTimeout(() => notify(tx('Tap SOS twice quickly to send an alert')), DOUBLE_TAP + 50);
    }
  };
}
