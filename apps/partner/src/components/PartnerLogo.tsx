import React from 'react';
import { Image, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import { font } from '@shared/theme';

/** Static image assets extracted from the client's Partner logo. */
export const PARTNER_LOGO_ASSETS: {
  mark: ImageSourcePropType;
  cross: ImageSourcePropType;
  heart: ImageSourcePropType;
  hand: ImageSourcePropType;
} = {
  mark: require('../../assets/images/partner-mark.png'),
  cross: require('../../assets/images/splash-cross.png'),
  heart: require('../../assets/images/splash-heart.png'),
  hand: require('../../assets/images/splash-hand.png'),
};

export const PARTNER_RED = '#F7070D';

/**
 * Happy Health 24 Partner emblem (and optional `PARTNER` lockup with twin red bars).
 * Keeps trademark red and crisp white heart identical in both light and dark modes.
 */
export function PartnerLogo({
  size = 40,
  wordmark = false,
  dark = false,
}: {
  size?: number;
  wordmark?: boolean;
  dark?: boolean;
}) {
  const barHeight = Math.max(2, Math.round(size * 0.025));
  const wordWidth = Math.round(size * 0.88);
  const wordSize = Math.max(11, Math.round(size * 0.19));

  return (
    <View style={styles.wrap} accessible accessibilityLabel="Happy Health 24 Partner">
      <Image
        source={PARTNER_LOGO_ASSETS.mark}
        style={{ width: size, height: size }}
        resizeMode="contain"
        accessibilityIgnoresInvertColors
      />
      {wordmark ? (
        <View style={{ width: wordWidth, alignItems: 'center', gap: Math.max(3, Math.round(size * 0.04)) }}>
          <Text
            allowFontScaling={false}
            style={[
              styles.word,
              {
                fontSize: wordSize,
                lineHeight: Math.round(wordSize * 1.08),
                letterSpacing: Math.max(1, wordSize * 0.12),
                color: dark ? '#FFFFFF' : '#121212',
              },
            ]}>
            PARTNER
          </Text>
          <View style={styles.barsRow}>
            <View style={[styles.bar, { height: barHeight }]} />
            <View style={[styles.bar, { height: barHeight }]} />
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  word: {
    fontFamily: font[800],
    textAlign: 'center',
  },
  barsRow: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  bar: {
    width: '32.6%',
    backgroundColor: PARTNER_RED,
    borderRadius: 1,
  },
});
