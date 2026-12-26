import React, { useEffect } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from './reanimated';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Polygon, Rect, Stop } from 'react-native-svg';
import { riderAuthTheme, type FleetMode } from './theme';

export function BottomRoadScene({ fleetMode, reducedMotion }: { fleetMode: FleetMode; reducedMotion: boolean }) {
  const { width } = useWindowDimensions();
  const trackSpan = Math.max(width, 360) + 180;

  const skylineX = useSharedValue(0);
  const laneX = useSharedValue(0);
  const wheelAngle = useSharedValue(0);
  const scooterX = useSharedValue(fleetMode === 'both' ? 40 : width * 0.25);
  const ambulanceX = useSharedValue(fleetMode === 'both' ? width * 0.55 : width * 0.25);
  const scooterBounce = useSharedValue(0);
  const ambulanceBounce = useSharedValue(0);
  const beaconPhase = useSharedValue(0);

  useEffect(() => {
    if (reducedMotion) {
      skylineX.value = 0;
      laneX.value = 0;
      wheelAngle.value = 0;
      scooterX.value = fleetMode === 'both' ? 48 : width * 0.32;
      ambulanceX.value = fleetMode === 'both' ? width * 0.52 : width * 0.3;
      scooterBounce.value = 0;
      ambulanceBounce.value = 0;
      beaconPhase.value = 0;
      return;
    }

    // Slow parallax skyline
    skylineX.value = withRepeat(withTiming(-200, { duration: 12000, easing: Easing.linear }), -1, false);
    // Fast road lane markings moving right-to-left (giving forward motion left-to-right)
    laneX.value = withRepeat(withTiming(-56, { duration: 420, easing: Easing.linear }), -1, false);
    // Fast realistic wheel rotation
    wheelAngle.value = withRepeat(withTiming(360, { duration: 360, easing: Easing.linear }), -1, false);

    // Continuous left-to-right driving across the road
    scooterX.value = -130;
    scooterX.value = withRepeat(withTiming(trackSpan, { duration: 5200, easing: Easing.linear }), -1, false);

    ambulanceX.value = -160;
    ambulanceX.value = withRepeat(withTiming(trackSpan, { duration: 6800, easing: Easing.linear }), -1, false);

    // Subtle road suspension micro-bounce
    scooterBounce.value = withRepeat(
      withSequence(
        withTiming(-1.4, { duration: 160, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.4, { duration: 160, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      false,
    );

    ambulanceBounce.value = withRepeat(
      withSequence(
        withTiming(-1.1, { duration: 210, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.3, { duration: 210, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      false,
    );

    beaconPhase.value = withRepeat(withSequence(withTiming(1, { duration: 220 }), withTiming(0, { duration: 220 })), -1, false);
  }, [
    reducedMotion,
    fleetMode,
    width,
    trackSpan,
    skylineX,
    laneX,
    wheelAngle,
    scooterX,
    ambulanceX,
    scooterBounce,
    ambulanceBounce,
    beaconPhase,
  ]);

  const skylineStyle = useAnimatedStyle(() => ({ transform: [{ translateX: skylineX.value }] }));
  const laneStyle = useAnimatedStyle(() => ({ transform: [{ translateX: laneX.value }] }));
  const wheelStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${wheelAngle.value}deg` }] }));
  const scooterStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: scooterX.value }, { translateY: scooterBounce.value }],
  }));
  const ambulanceStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: ambulanceX.value }, { translateY: ambulanceBounce.value }],
  }));
  const redBeaconStyle = useAnimatedStyle(() => ({ opacity: beaconPhase.value > 0.5 ? 1 : 0.2 }));
  const blueBeaconStyle = useAnimatedStyle(() => ({ opacity: beaconPhase.value > 0.5 ? 0.2 : 1 }));

  const showScooter = fleetMode === 'scooter' || fleetMode === 'both';
  const showAmbulance = fleetMode === 'ambulance' || fleetMode === 'both';

  return (
    <View style={styles.scene} pointerEvents="none">
      {/* Distant Hospital, Pharmacy & Trees Parallax */}
      <Animated.View style={[styles.skylineRow, skylineStyle]}>
        {[0, 1, 2, 3].map(idx => (
          <Svg key={idx} width={200} height={58} viewBox="0 0 200 58">
            {/* Soft trees */}
            <Circle cx={14} cy={42} r={10} fill="#BFE2E6" />
            <Rect x={12} y={46} width={4} height={12} fill="#93B7BE" />
            {/* Hospital */}
            <Rect x={28} y={10} width={52} height={48} rx={4} fill="#D5EAEF" />
            <Rect x={46} y={2} width={16} height={10} rx={2} fill="#C2DFE6" />
            <Path d="M52 4h4v2h2v4h-2v2h-4v-2h-2V6h2z" fill={riderAuthTheme.brandRed} opacity={0.65} />
            <Rect x={36} y={20} width={9} height={8} rx={1.5} fill="#F8FCFD" />
            <Rect x={50} y={20} width={9} height={8} rx={1.5} fill="#F8FCFD" />
            <Rect x={64} y={20} width={9} height={8} rx={1.5} fill="#F8FCFD" />
            <Rect x={48} y={38} width={12} height={20} rx={2} fill="#B7D7DF" />
            {/* Pharmacy */}
            <Rect x={92} y={22} width={48} height={36} rx={3} fill="#DFEFF3" />
            <Rect x={92} y={22} width={48} height={7} rx={2} fill="#9AD4DF" />
            <Path d="M114 34h4v3h3v4h-3v3h-4v-3h-3v-4h3z" fill={riderAuthTheme.secondaryTeal} opacity={0.7} />
            {/* Trees & Clinic */}
            <Circle cx={152} cy={44} r={8} fill="#C8E6EA" />
            <Rect x={164} y={16} width={30} height={42} rx={3} fill="#CFE5EA" />
            <Rect x={171} y={26} width={7} height={7} rx={1} fill="#F8FCFD" />
            <Rect x={181} y={26} width={7} height={7} rx={1} fill="#F8FCFD" />
          </Svg>
        ))}
      </Animated.View>

      {/* Realistic 2-Lane Asphalt Road */}
      <View style={styles.road}>
        <View style={styles.curb} />
        <Animated.View style={[styles.laneTrack, laneStyle]}>
          {Array.from({ length: 16 }, (_, i) => (
            <View key={i} style={styles.laneDash} />
          ))}
        </Animated.View>

        {/* Far Lane: Happy Health 24 Ambulance */}
        {showAmbulance ? (
          <Animated.View style={[styles.ambulanceLane, ambulanceStyle]}>
            <Svg width={144} height={60} viewBox="0 0 144 60">
              <Defs>
                <LinearGradient id="ambBody" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor="#FFFFFF" />
                  <Stop offset="1" stopColor="#E9F2F5" />
                </LinearGradient>
                <LinearGradient id="headBeam" x1="0" y1="0" x2="1" y2="0">
                  <Stop offset="0" stopColor="#FFE082" stopOpacity="0.65" />
                  <Stop offset="1" stopColor="#FFE082" stopOpacity="0" />
                </LinearGradient>
              </Defs>

              {/* Ground Shadow */}
              <Ellipse cx={64} cy={52} rx={52} ry={5} fill="#0F1B24" opacity={0.45} />
              {/* Headlight Cone */}
              <Polygon points="116,38 142,30 142,48 116,42" fill="url(#headBeam)" />

              {/* Van Chassis & Cabin */}
              <Path
                d="M12 16 Q12 11 18 11 L82 11 Q88 11 91 16 L104 22 Q114 24 117 31 L117 44 Q117 47 113 47 L16 47 Q12 47 12 43 Z"
                fill="url(#ambBody)"
                stroke="#C5D9DF"
                strokeWidth={1.2}
              />
              {/* Windshield & Side Window */}
              <Path d="M88 17 L102 23 L109 29 L88 29 Z" fill="#1B8DA3" opacity={0.85} />
              <Rect x={19} y={17} width={22} height={11} rx={2.5} fill="#263746" opacity={0.75} />
              {/* Teal & Coral Stripes */}
              <Rect x={13} y={33} width={103} height={4.5} fill={riderAuthTheme.primaryTeal} />
              <Rect x={13} y={37.5} width={103} height={2} fill={riderAuthTheme.brandRed} />
              {/* Medical Cross */}
              <Path d="M56 16h5v4h4v5h-4v4h-5v-4h-4v-5h4z" fill={riderAuthTheme.brandRed} />
              {/* Wheel Arches */}
              <Circle cx={34} cy={46} r={10} fill="#1E2D38" />
              <Circle cx={96} cy={46} r={10} fill="#1E2D38" />
              {/* Headlight & Taillight */}
              <Rect x={113} y={36} width={4} height={5} rx={1.5} fill="#FFD54F" />
              <Rect x={12} y={36} width={3} height={6} rx={1} fill={riderAuthTheme.brandRed} />
            </Svg>

            {/* Alternating Roof Emergency Beacons with Glow */}
            <Animated.View style={[styles.ambGlowRed, redBeaconStyle]} />
            <Animated.View style={[styles.ambGlowBlue, blueBeaconStyle]} />

            {/* Spinning Alloy Wheels */}
            <Animated.View style={[styles.ambWheelBack, wheelStyle]}>
              <AlloyWheel size={17} />
            </Animated.View>
            <Animated.View style={[styles.ambWheelFront, wheelStyle]}>
              <AlloyWheel size={17} />
            </Animated.View>
          </Animated.View>
        ) : null}

        {/* Foreground Lane: Medical Delivery Scooter Rider */}
        {showScooter ? (
          <Animated.View style={[styles.scooterLane, scooterStyle]}>
            <Svg width={114} height={58} viewBox="0 0 114 58">
              <Defs>
                <LinearGradient id="scooterBeam" x1="0" y1="0" x2="1" y2="0">
                  <Stop offset="0" stopColor="#FFE082" stopOpacity="0.6" />
                  <Stop offset="1" stopColor="#FFE082" stopOpacity="0" />
                </LinearGradient>
              </Defs>

              {/* Ground Shadow */}
              <Ellipse cx={54} cy={51} rx={36} ry={4.5} fill="#0F1B24" opacity={0.48} />
              {/* Headlight Cone */}
              <Polygon points="84,29 112,22 112,40 84,33" fill="url(#scooterBeam)" />

              {/* Speed / Wind Streaks */}
              <Path d="M2 20h14 M6 26h12 M4 32h10" stroke={riderAuthTheme.lightCyanWave} strokeWidth={1.6} strokeLinecap="round" opacity={0.75} />

              {/* Medical Delivery Box on Rear Rack */}
              <Rect x={18} y={16} width={22} height={17} rx={3.5} fill={riderAuthTheme.white} stroke={riderAuthTheme.primaryTeal} strokeWidth={1.4} />
              <Path d="M27.5 19.5h3v3.5H34v3h-3.5v3.5h-3V26H24v-3h3.5z" fill={riderAuthTheme.brandRed} />

              {/* Scooter Rear & Floorboard */}
              <Path d="M24 38 Q30 33 42 35 L58 38 L66 25 L75 25 L78 40 L26 42 Z" fill={riderAuthTheme.secondaryTeal} />
              <Path d="M68 25 L78 42" stroke={riderAuthTheme.primaryTeal} strokeWidth={4} strokeLinecap="round" />
              {/* Front Mudguard */}
              <Path d="M72 39 Q80 35 86 42" fill="none" stroke={riderAuthTheme.white} strokeWidth={2.5} strokeLinecap="round" />

              {/* Rider Torso (leaning forward), Arm & Helmet */}
              <Path d="M44 33 L50 20 L60 22 L54 35 Z" fill={riderAuthTheme.primaryTeal} />
              <Path d="M55 23 L68 23" stroke={riderAuthTheme.cyanWave} strokeWidth={3.2} strokeLinecap="round" />
              <Path d="M49 33 L56 41" stroke="#1E2D38" strokeWidth={4} strokeLinecap="round" />
              {/* Helmet + Visor */}
              <Circle cx={56} cy={13} r={6.2} fill={riderAuthTheme.white} stroke={riderAuthTheme.primaryTeal} strokeWidth={1.3} />
              <Path d="M57 11 L62 12 L61 15 L56 14 Z" fill="#1B8DA3" />
              {/* Headlight */}
              <Circle cx={80} cy={30} r={2.8} fill="#FFD54F" />
            </Svg>

            <Animated.View style={[styles.scooterWheelBack, wheelStyle]}>
              <AlloyWheel size={15} />
            </Animated.View>
            <Animated.View style={[styles.scooterWheelFront, wheelStyle]}>
              <AlloyWheel size={15} />
            </Animated.View>
          </Animated.View>
        ) : null}
      </View>
    </View>
  );
}

function AlloyWheel({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20">
      <Circle cx={10} cy={10} r={8.5} fill="#141E26" stroke="#D7E6EB" strokeWidth={1.8} />
      <G stroke={riderAuthTheme.lightCyanWave} strokeWidth={1.5} strokeLinecap="round">
        <Path d="M10 3v14 M3 10h14 M5 5l10 10 M15 5L5 15" />
      </G>
      <Circle cx={10} cy={10} r={2.5} fill={riderAuthTheme.white} />
    </Svg>
  );
}

const styles = StyleSheet.create({
  scene: {
    height: 118,
    width: '100%',
    justifyContent: 'flex-end',
    overflow: 'hidden',
    backgroundColor: riderAuthTheme.surfaceCenter,
  },
  skylineRow: {
    flexDirection: 'row',
    position: 'absolute',
    bottom: 62,
    left: 0,
  },
  road: {
    height: 64,
    backgroundColor: '#1E2D38',
    justifyContent: 'center',
  },
  curb: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 5,
    backgroundColor: '#4A6273',
  },
  laneTrack: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 28,
    marginTop: 4,
  },
  laneDash: {
    width: 28,
    height: 3,
    borderRadius: 2,
    backgroundColor: '#8FA6B5',
    opacity: 0.75,
  },
  ambulanceLane: {
    position: 'absolute',
    bottom: 18,
    left: 0,
  },
  scooterLane: {
    position: 'absolute',
    bottom: 2,
    left: 0,
  },
  ambGlowRed: {
    position: 'absolute',
    top: 6,
    left: 56,
    width: 11,
    height: 6,
    borderRadius: 3,
    backgroundColor: riderAuthTheme.brandRed,
  },
  ambGlowBlue: {
    position: 'absolute',
    top: 6,
    left: 69,
    width: 11,
    height: 6,
    borderRadius: 3,
    backgroundColor: riderAuthTheme.fabBlue,
  },
  ambWheelBack: {
    position: 'absolute',
    bottom: 5.5,
    left: 25.5,
  },
  ambWheelFront: {
    position: 'absolute',
    bottom: 5.5,
    left: 87.5,
  },
  scooterWheelBack: {
    position: 'absolute',
    bottom: 5.5,
    left: 23.5,
  },
  scooterWheelFront: {
    position: 'absolute',
    bottom: 5.5,
    left: 71.5,
  },
});
