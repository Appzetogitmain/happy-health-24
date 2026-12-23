import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, themed } from '../theme';
import { T } from './ui';

let show: (text: string) => void = () => {};

/** A short message at the bottom that goes away by itself. Empty text takes it away at once. */
export const notify = (text: string) => show(text);

/** Put once at the top of the app. */
export function ToastHost() {
  const insets = useSafeAreaInsets();
  const [message, setMessage] = useState<{ text: string } | null>(null);

  useEffect(() => {
    show = text => setMessage(text ? { text } : null);
    return () => {
      show = () => {};
    };
  }, []);
  useEffect(() => {
    if (!message) {
      return;
    }
    const timer = setTimeout(() => setMessage(null), 3200);
    return () => clearTimeout(timer);
  }, [message]);

  if (!message) {
    return null;
  }
  return (
    <View style={[styles.box, { bottom: insets.bottom + 144 }]} pointerEvents="none" accessibilityLiveRegion="polite">
      <T weight={600} color={colors.white}>
        {message.text}
      </T>
    </View>
  );
}

const styles = themed(() => ({
  box: {
    position: 'absolute',
    left: 16,
    right: 16,
    backgroundColor: colors.ink,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    elevation: 6,
  },
}));
