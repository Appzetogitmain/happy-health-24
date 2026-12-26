import React, { useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { useTx } from '@shared/i18n';
import { T } from '@shared/components/ui';
import { auth } from './theme';
import { useLoop } from './motion';

const SERVICES = ['Doctors', 'Medicines', 'Lab Tests', 'Ambulance', 'Wellness'];
const PIXELS_PER_SECOND = 32;

/** The 24/7 services, sliding left without a visible restart. */
export function ServicesTicker({ paused }: { paused: boolean }) {
  const tx = useTx();
  const screen = useWindowDimensions().width;
  const [width, setWidth] = useState(0);
  const loop = useLoop((width / PIXELS_PER_SECOND) * 1000, paused);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: -loop.value * width }] }));
  const names = SERVICES.map(s => tx(s));
  // One extra copy fills the space that opens on the right.
  const copies = width ? Math.ceil(screen / width) + 1 : 1;

  return (
    <View style={styles.strip} accessible accessibilityLabel={`24/7: ${names.join(', ')}`}>
      <Animated.View style={[styles.row, style]} importantForAccessibility="no-hide-descendants">
        {Array.from({ length: copies }, (_, copy) => (
          <View key={copy} style={styles.row} onLayout={copy === 0 ? e => setWidth(e.nativeEvent.layout.width) : undefined}>
            {names.map(name => (
              <View key={name} style={styles.row}>
                <T size={12.5} weight={600} color={auth.teal} numberOfLines={1}>
                  {name}
                </T>
                <View style={styles.dot} />
              </View>
            ))}
          </View>
        ))}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  strip: { height: 32, flexDirection: 'row', alignItems: 'center', overflow: 'hidden', backgroundColor: auth.canvas },
  row: { flexDirection: 'row', alignItems: 'center', flexShrink: 0 },
  dot: { width: 4, height: 4, borderRadius: 2, marginHorizontal: 14, backgroundColor: auth.waves[2] },
});
