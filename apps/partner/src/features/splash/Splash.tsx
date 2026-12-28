import React, { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, Pressable, StatusBar, StyleSheet, Text, useColorScheme, View } from 'react-native';
import { font } from '@shared/theme';
import { Logo } from '@shared/components/Logo';
import { useTx } from '@shared/i18n';

/** Brand launch surfaces aligned with app.json. */
const PALETTE = {
  light: {
    bg: '#FFFFFF',
    ink: '#263746',
    sub: '#5A6A79',
    accent: '#E20810',
    primary: '#176B87',
    track: '#E1E8EE',
    pillBg: '#E4F3F2',
    pillBorder: '#A9DAD5',
  },
  dark: {
    bg: '#000000',
    ink: '#FFFFFF',
    sub: '#A1A1AA',
    accent: '#FF5257',
    primary: '#7FCBE3',
    track: '#24242A',
    pillBg: '#0D2928',
    pillBorder: '#1E4D4B',
  },
};

/** Fast launch timing so partners land directly on Login. Tap anywhere to skip immediately. */
const AUTO_ADVANCE_MS = 750;

/**
 * Lightweight vector splash screen: zero raster decode delay, GPU-only opacity/transform
 * animation, reduced-motion aware, and instant tap-to-skip.
 */
export function Splash({ onDone }: { onDone: () => void }) {
  const tx = useTx();
  const dark = useColorScheme() === 'dark';
  const c = dark ? PALETTE.dark : PALETTE.light;

  const scale = useRef(new Animated.Value(0.92)).current;
  const opacity = useRef(new Animated.Value(1)).current;
  const bar = useRef(new Animated.Value(0)).current;
  const finished = useRef(false);

  const complete = () => {
    if (finished.current) {
      return;
    }
    finished.current = true;
    onDone();
  };

  useEffect(() => {
    const timer = setTimeout(complete, AUTO_ADVANCE_MS);

    AccessibilityInfo.isReduceMotionEnabled()
      .then(reduced => {
        if (reduced) {
          scale.setValue(1);
          bar.setValue(1);
          return;
        }
        Animated.parallel([
          Animated.timing(scale, {
            toValue: 1,
            duration: 400, // MD3 medium4 emphasized-decelerate enter
            easing: Easing.bezier(0.05, 0.7, 0.1, 1),
            useNativeDriver: Platform.OS !== 'web',
          }),
          Animated.timing(bar, {
            toValue: 1,
            duration: AUTO_ADVANCE_MS - 120,
            easing: Easing.bezier(0.2, 0, 0, 1), // MD3 emphasized
            useNativeDriver: Platform.OS !== 'web',
          }),
        ]).start();
      })
      .catch(() => {
        scale.setValue(1);
        bar.setValue(1);
      });

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Pressable
      style={[styles.root, { backgroundColor: c.bg }]}
      onPress={complete}
      accessibilityRole="button"
      accessibilityLabel={`Happy Health 24 ${tx('Partner')}. ${tx('Skip opening animation')}`}>
      <StatusBar barStyle={dark ? 'light-content' : 'dark-content'} />
      <Animated.View style={[styles.center, { opacity, transform: [{ scale }] }]}>
        <View style={styles.markWrap}>
          <Logo size={88} />
        </View>
        <Text allowFontScaling={false} style={[styles.brand, { color: c.ink }]}>
          Happy Health <Text style={{ color: c.accent }}>24</Text>
        </Text>
        <View style={[styles.pill, { backgroundColor: c.pillBg, borderColor: c.pillBorder }]}>
          <Text allowFontScaling={false} style={[styles.pillText, { color: c.primary }]}>
            {tx('Partner Dashboard')}
          </Text>
        </View>
        <Text allowFontScaling={false} style={[styles.sub, { color: c.sub }]}>
          {tx('One workspace for care, orders and payouts')}
        </Text>
        <View style={[styles.track, { backgroundColor: c.track }]}>
          <Animated.View
            style={[
              styles.fillBar,
              {
                backgroundColor: c.primary,
                transform: [{ scaleX: bar }],
              },
            ]}
          />
        </View>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  center: {
    alignItems: 'center',
    gap: 12,
    width: '100%',
    maxWidth: 320,
  },
  markWrap: {
    padding: 8,
    borderRadius: 24,
    borderCurve: 'continuous',
  },
  brand: {
    fontFamily: font[700],
    fontSize: 30,
    letterSpacing: -0.6,
    textAlign: 'center',
  },
  pill: {
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 16,
    borderCurve: 'continuous',
    borderWidth: 1,
  },
  pillText: {
    fontFamily: font[700],
    fontSize: 12.5,
    letterSpacing: 0.2,
  },
  sub: {
    fontFamily: font[500],
    fontSize: 13.5,
    textAlign: 'center',
    marginTop: 2,
  },
  track: {
    width: 140,
    height: 3,
    borderRadius: 2,
    overflow: 'hidden',
    marginTop: 14,
  },
  fillBar: {
    width: '100%',
    height: '100%',
    borderRadius: 2,
    transformOrigin: 'left',
  },
});
