import React, { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from './reanimated';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import Settings from 'lucide-react-native/icons/settings';
import { Languages } from '@shared/icons';
import { riderAuthTheme, type AuthLocale } from './theme';

const AnimatedPath = typeof Animated.createAnimatedComponent === 'function' ? Animated.createAnimatedComponent(Path) : Path;

export function TopWaveHeader({
  locale,
  reducedMotion,
  onToggleLocale,
  onOpenSettings,
}: {
  locale: AuthLocale;
  reducedMotion: boolean;
  onToggleLocale: () => void;
  onOpenSettings: () => void;
}) {
  const waveShift = useSharedValue(0);
  const ecgOffset = useSharedValue(220);
  const beaconPulse = useSharedValue(1);

  useEffect(() => {
    if (reducedMotion) {
      waveShift.value = 0;
      ecgOffset.value = 0;
      beaconPulse.value = 1;
      return;
    }
    waveShift.value = withRepeat(
      withSequence(
        withTiming(-16, { duration: 3400, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 3400, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
      false,
    );
    ecgOffset.value = withRepeat(withTiming(0, { duration: 2400, easing: Easing.linear }), -1, false);
    beaconPulse.value = withRepeat(
      withSequence(
        withTiming(1.22, { duration: 750, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.88, { duration: 750, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      false,
    );
  }, [reducedMotion, waveShift, ecgOffset, beaconPulse]);

  const waveStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: waveShift.value }],
  }));

  const beaconStyle = useAnimatedStyle(() => ({
    transform: [{ scale: beaconPulse.value }],
  }));

  const ecgProps = useAnimatedProps(() => ({
    strokeDashoffset: ecgOffset.value,
  }));

  return (
    <View style={styles.container}>
      <Animated.View style={[styles.svgWrap, waveStyle]}>
        <Svg width="110%" height={124} viewBox="0 0 420 124" preserveAspectRatio="none">
          <Path
            d="M0,0 L420,0 L420,86 C355,108 275,66 195,90 C115,112 55,80 0,94 Z"
            fill={riderAuthTheme.primaryTeal}
          />
          <Path
            d="M0,0 L420,0 L420,72 C345,94 265,54 185,78 C110,100 45,68 0,80 Z"
            fill={riderAuthTheme.secondaryTeal}
            opacity={0.72}
          />
          <Path
            d="M0,74 C70,56 140,94 220,72 C300,50 365,88 420,66"
            fill="none"
            stroke={riderAuthTheme.lightCyanWave}
            strokeWidth={2}
            opacity={0.55}
          />
          <Path
            d="M0,88 C85,72 155,108 240,86 C315,66 375,98 420,82"
            fill="none"
            stroke={riderAuthTheme.cyanWave}
            strokeWidth={1.5}
            opacity={0.65}
          />

          {/* Minimal hospital skyline silhouette */}
          <G fill={riderAuthTheme.primaryTeal} opacity={0.42}>
            <Rect x={142} y={32} width={28} height={38} rx={3} />
            <Rect x={174} y={18} width={44} height={52} rx={4} />
            <Rect x={222} y={28} width={30} height={42} rx={3} />
            <Rect x={182} y={28} width={7} height={7} rx={1} fill={riderAuthTheme.lightCyanWave} />
            <Rect x={193} y={28} width={7} height={7} rx={1} fill={riderAuthTheme.lightCyanWave} />
            <Rect x={204} y={28} width={7} height={7} rx={1} fill={riderAuthTheme.lightCyanWave} />
          </G>

          {/* Continuous animated ECG heartbeat line */}
          <AnimatedPath
            d="M72,58 L138,58 L148,58 L155,44 L163,70 L172,34 L181,66 L189,58 L235,58 L345,58"
            fill="none"
            stroke={riderAuthTheme.lightCyanWave}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray="220"
            animatedProps={ecgProps}
          />
        </Svg>
      </Animated.View>

      {/* Softly pulsing red cross roof beacon */}
      <Animated.View style={[styles.beaconWrap, beaconStyle]} pointerEvents="none">
        <Svg width={18} height={18} viewBox="0 0 24 24">
          <Circle cx={12} cy={12} r={11} fill={riderAuthTheme.white} opacity={0.95} />
          <Path d="M10 6h4v4h4v4h-4v4h-4v-4H6v-4h4z" fill={riderAuthTheme.brandRed} />
        </Svg>
      </Animated.View>

      {/* Top Controls */}
      <View style={styles.controlsRow}>
        <Pressable
          onPress={onOpenSettings}
          accessibilityRole="button"
          accessibilityLabel="Rider preview settings"
          style={({ pressed }) => [styles.fab, pressed && styles.pressed]}>
          <Settings size={20} color={riderAuthTheme.white} strokeWidth={2.2} />
        </Pressable>

        <Pressable
          onPress={onToggleLocale}
          accessibilityRole="button"
          accessibilityLabel="Switch language"
          style={({ pressed }) => [styles.langPill, pressed && styles.pressed]}>
          <Languages size={15} color={riderAuthTheme.primaryTeal} strokeWidth={2.2} />
          <Text style={styles.langText}>{locale === 'en' ? 'EN / HI' : 'HI / EN'}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: 112,
    width: '100%',
    overflow: 'hidden',
    backgroundColor: riderAuthTheme.surfaceCenter,
  },
  svgWrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: -20,
    height: 124,
  },
  beaconWrap: {
    position: 'absolute',
    top: 10,
    left: '48.5%',
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  fab: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: riderAuthTheme.fabBlue,
    alignItems: 'center',
    justifyContent: 'center',
    ...riderAuthTheme.cardShadow,
  },
  langPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: riderAuthTheme.white,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: riderAuthTheme.cardBorder,
    ...riderAuthTheme.cardShadow,
  },
  langText: {
    fontSize: 12,
    fontWeight: '700',
    color: riderAuthTheme.primaryTeal,
  },
  pressed: { opacity: 0.8 },
});
