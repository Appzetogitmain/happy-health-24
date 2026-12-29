import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Image,
  Platform,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import Svg, { Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { font } from '@shared/theme';
import { useTx } from '@shared/i18n';
import { PARTNER_LOGO_ASSETS, PARTNER_RED } from '../../components/PartnerLogo';

/** Always renders on a crisp white brand canvas harmonized with the red/black Partner logo. */
const BRAND = {
  bg: '#FFFFFF',
  word: '#121212',
  ink: '#263746',
  accent: '#E20810',
  blush: '#FFF1F2',
  blushDeep: '#FFE2E4',
};

const WORD = [...'PARTNER'];
const AUTO_ADVANCE_MS = 3850;
const REDUCED_MS = 1200;
const NATIVE = Platform.OS !== 'web';

/** Satin pill bar matching the exact arm thickness of the Partner cross emblem. */
function SatinBar({ width, height, id }: { width: number; height: number; id: string }) {
  const rx = Math.min(width, height) / 2;
  return (
    <Svg width={width} height={height}>
      <Defs>
        <LinearGradient id={id} x1="0%" y1="0%" x2="100%" y2="100%">
          <Stop offset="0%" stopColor="#FF2E34" />
          <Stop offset="45%" stopColor={PARTNER_RED} />
          <Stop offset="100%" stopColor="#C90008" />
        </LinearGradient>
      </Defs>
      <Rect width={width} height={height} rx={rx} ry={rx} fill={`url(#${id})`} />
    </Svg>
  );
}

/**
 * White Swiss-medical backdrop derived directly from the Partner logo:
 * - Soft blush-to-white spotlight centering the red cross
 * - Sweeping S-ribbon curve mirroring the logo's teardrop bottom arm
 * - Whisper concentric dial rings & tiny `+` registration marks echoing the medical plus
 * - Ultra-fine heartbeat ECG trace aligned across the emblem horizon
 * - Twin micro edge-bars mirroring the underlines beneath `PARTNER`
 */
function SplashBackdrop({
  width,
  height,
  bgIn,
  ecgIn,
}: {
  width: number;
  height: number;
  bgIn: Animated.Value;
  ecgIn: Animated.Value;
}) {
  const ribbonShift = {
    opacity: bgIn,
    transform: [{ translateY: bgIn.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) }],
  };
  const ringScale = {
    opacity: bgIn,
    transform: [{ scale: bgIn.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }) }],
  };
  const ecgStyle = {
    opacity: ecgIn.interpolate({ inputRange: [0, 0.25, 1], outputRange: [0, 0.9, 1] }),
    transform: [{ translateX: ecgIn.interpolate({ inputRange: [0, 1], outputRange: [-18, 0] }) }],
  };
  const cx = width / 2;
  const cy = height * 0.43;
  const rInner = Math.min(width, height) * 0.34;
  const rOuter = Math.min(width, height) * 0.47;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" aria-hidden>
      {/* Crisp white canvas with subtle crimson-blush focal halo */}
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: bgIn }]}>
        <Svg width={width} height={height}>
          <Defs>
            <RadialGradient id="logoHalo" cx="50%" cy="43%" rx="56%" ry="42%">
              <Stop offset="0%" stopColor={BRAND.blushDeep} stopOpacity="0.65" />
              <Stop offset="46%" stopColor={BRAND.blush} stopOpacity="0.52" />
              <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Rect width={width} height={height} fill="url(#logoHalo)" />
        </Svg>
      </Animated.View>

      {/* Sweeping diagonal ribbon echoing the teardrop curve of the Partner cross */}
      <Animated.View style={[StyleSheet.absoluteFill, ribbonShift]}>
        <Svg width={width} height={height} viewBox="0 0 400 840" preserveAspectRatio="xMidYMid slice">
          <Path
            d="M-60,640 C70,610 118,465 210,360 C300,256 368,218 470,152 L470,308 C362,366 300,420 218,520 C134,624 88,735 -60,775 Z"
            fill={PARTNER_RED}
            fillOpacity="0.032"
          />
          <Path
            d="M-60,640 C70,610 118,465 210,360 C300,256 368,218 470,152"
            fill="none"
            stroke={PARTNER_RED}
            strokeWidth="1.2"
            strokeOpacity="0.14"
          />
          <Path
            d="M-60,775 C88,735 134,624 218,520 C300,420 362,366 470,308"
            fill="none"
            stroke={PARTNER_RED}
            strokeWidth="1"
            strokeOpacity="0.09"
          />
          {/* Subtle corner `+` marks mirroring the medical cross */}
          <Path d="M44,96 h16 M52,88 v16" stroke="#121212" strokeWidth="1.4" strokeOpacity="0.10" strokeLinecap="round" />
          <Path d="M340,126 h14 M347,119 v14" stroke={PARTNER_RED} strokeWidth="1.4" strokeOpacity="0.18" strokeLinecap="round" />
          <Path d="M336,718 h16 M344,710 v16" stroke="#121212" strokeWidth="1.4" strokeOpacity="0.10" strokeLinecap="round" />
          <Path d="M48,742 h12 M54,736 v12" stroke={PARTNER_RED} strokeWidth="1.4" strokeOpacity="0.16" strokeLinecap="round" />
          {/* Twin subtle crimson bottom framing bars echoing the PARTNER underline */}
          <Rect x="28" y="804" width="66" height="2.5" rx="1.25" fill={PARTNER_RED} fillOpacity="0.22" />
          <Rect x="306" y="804" width="66" height="2.5" rx="1.25" fill={PARTNER_RED} fillOpacity="0.22" />
        </Svg>
      </Animated.View>

      {/* Concentric hairline rings + fine crosshairs centering the emblem */}
      <Animated.View style={[StyleSheet.absoluteFill, ringScale]}>
        <Svg width={width} height={height}>
          <Path
            d={`M ${cx - rInner} ${cy} A ${rInner} ${rInner} 0 1 0 ${cx + rInner} ${cy} A ${rInner} ${rInner} 0 1 0 ${cx - rInner} ${cy}`}
            fill="none"
            stroke={PARTNER_RED}
            strokeWidth={1}
            strokeOpacity={0.09}
          />
          <Path
            d={`M ${cx - rOuter} ${cy} A ${rOuter} ${rOuter} 0 1 0 ${cx + rOuter} ${cy} A ${rOuter} ${rOuter} 0 1 0 ${cx - rOuter} ${cy}`}
            fill="none"
            stroke="#121212"
            strokeWidth={1}
            strokeDasharray="3 10"
            strokeOpacity={0.09}
          />
        </Svg>
      </Animated.View>

      {/* Ultra-fine heartbeat ECG pulse line sweeping gently across the center horizon */}
      <Animated.View style={[styles.ecgBand, { top: cy - 28 }, ecgStyle]}>
        <Svg width="100%" height={56} viewBox="0 0 420 56" preserveAspectRatio="none">
          <Path
            d="M0,28 L138,28 L152,28 L160,16 L170,40 L182,6 L194,48 L204,22 L212,28 L278,28 L286,20 L294,35 L302,28 L420,28"
            fill="none"
            stroke={PARTNER_RED}
            strokeWidth={1.35}
            strokeOpacity={0.18}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        </Svg>
      </Animated.View>
    </View>
  );
}

/**
 * Partner splash modeled after the User app's opening choreography:
 * 1) Always crisp white background with sculpted HH24 aqua/trust-blue corner waves
 * 2) Two satin red ribbons sweep in from the sides and cross like an X
 * 3) They rotate upright into the plus and seamlessly settle into the Partner emblem
 * 4) The white heart flows upward and the red caring hand opens with a double heartbeat + ripple
 * 5) `PARTNER` rises letter-by-letter while the twin red underlines glide outward, then `Happy Health 24`
 */
export function Splash({ onDone }: { onDone: () => void }) {
  const tx = useTx();
  const { width, height } = useWindowDimensions();

  const markSize = Math.round(Math.min(Math.max(width * 0.56, 190), 256));
  const armThick = Math.round(markSize * 0.295);
  const armLen = Math.round(markSize * 0.92);
  const wordSize = Math.round(markSize * 0.195);
  const wordWidth = Math.round(markSize * 0.88);
  const barHeight = Math.max(3, Math.round(markSize * 0.02));
  const hCenterShift = -Math.round(markSize * 0.024);

  // Subtle background entrance, ECG trace & single heartbeat ripple
  const bgIn = useRef(new Animated.Value(0)).current;
  const ecgIn = useRef(new Animated.Value(0)).current;
  const ripple = useRef(new Animated.Value(0)).current;

  // Ribbon flight & upright lock
  const r1In = useRef(new Animated.Value(0)).current;
  const r2In = useRef(new Animated.Value(0)).current;
  const ribbonsFade = useRef(new Animated.Value(1)).current;
  const crossFade = useRef(new Animated.Value(0)).current;
  const markScale = useRef(new Animated.Value(1.05)).current;

  // Heart flow, caring hand bloom & double heartbeat
  const heartFlow = useRef(new Animated.Value(0)).current;
  const handOpen = useRef(new Animated.Value(0)).current;
  const beat = useRef(new Animated.Value(1)).current;

  // Wordmark letter-by-letter rise (matching User app timing & quartic ease)
  const [letters] = useState(() => WORD.map(() => new Animated.Value(0)));
  const barsDraw = useRef(new Animated.Value(0)).current;
  const metaFade = useRef(new Animated.Value(0)).current;

  const finished = useRef(false);
  const activeAnim = useRef<Animated.CompositeAnimation | null>(null);

  const complete = useCallback(() => {
    if (finished.current) {
      return;
    }
    finished.current = true;
    activeAnim.current?.stop();
    onDone();
  }, [onDone]);

  useEffect(() => {
    let alive = true;
    let timer = setTimeout(complete, AUTO_ADVANCE_MS);

    const setFinalPose = () => {
      bgIn.setValue(1);
      ecgIn.setValue(1);
      ripple.setValue(0);
      r1In.setValue(1);
      r2In.setValue(1);
      ribbonsFade.setValue(0);
      crossFade.setValue(1);
      markScale.setValue(1);
      heartFlow.setValue(1);
      handOpen.setValue(1);
      beat.setValue(1);
      letters.forEach(v => v.setValue(1));
      barsDraw.setValue(1);
      metaFade.setValue(1);
    };

    const timing = (value: Animated.Value, toValue: number, duration: number, delay = 0, easing = Easing.out(Easing.cubic)) =>
      Animated.timing(value, { toValue, duration, delay, easing, useNativeDriver: NATIVE });

    AccessibilityInfo.isReduceMotionEnabled()
      .then(reduced => {
        if (!alive || finished.current) {
          return;
        }
        if (reduced) {
          clearTimeout(timer);
          setFinalPose();
          timer = setTimeout(complete, REDUCED_MS);
          return;
        }

        const riseEase = Easing.out(Easing.poly(4));
        const anim = Animated.parallel([
          timing(bgIn, 1, 820, 0, Easing.out(Easing.cubic)),
          timing(ecgIn, 1, 760, 1780, Easing.out(Easing.cubic)),

          // Beat 1–2: ribbons fly in crossed, then rotate upright into the plus
          timing(r1In, 1, 980, 0, Easing.bezier(0.22, 1, 0.36, 1)),
          timing(r2In, 1, 980, 90, Easing.bezier(0.22, 1, 0.36, 1)),
          timing(ribbonsFade, 0, 260, 1020, Easing.inOut(Easing.ease)),
          timing(crossFade, 1, 260, 960, Easing.out(Easing.cubic)),
          timing(markScale, 1, 950, 420, Easing.out(Easing.cubic)),

          // Beat 3: white heart flows upward inside the red cross
          timing(heartFlow, 1, 660, 1240, Easing.bezier(0.22, 1, 0.36, 1)),

          // Beat 4: caring red hand opens softly inside the heart
          timing(handOpen, 1, 500, 1680, Easing.out(Easing.cubic)),

          // Beat 5: gentle double heartbeat pulse (lub-dub) + expanding soft ripple
          Animated.sequence([
            Animated.delay(2080),
            timing(beat, 1.06, 120, 0, Easing.out(Easing.quad)),
            timing(beat, 0.99, 120, 0, Easing.inOut(Easing.quad)),
            timing(beat, 1.035, 110, 0, Easing.out(Easing.quad)),
            timing(beat, 1, 180, 0, Easing.out(Easing.quad)),
          ]),
          timing(ripple, 1, 980, 2060, Easing.out(Easing.cubic)),

          // Beat 6: PARTNER rises letter-by-letter + red underlines glide outward
          ...letters.map((v, i) => timing(v, 1, 680, 1820 + i * 35, riseEase)),
          timing(barsDraw, 1, 540, 2240, Easing.bezier(0.22, 1, 0.36, 1)),
          timing(metaFade, 1, 640, 2480, riseEase),
        ]);
        activeAnim.current = anim;
        anim.start();
      })
      .catch(() => {
        if (alive && !finished.current) {
          setFinalPose();
        }
      });

    return () => {
      alive = false;
      clearTimeout(timer);
      activeAnim.current?.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const r1Style = {
    opacity: ribbonsFade,
    transform: [
      { translateX: r1In.interpolate({ inputRange: [0, 0.52, 1], outputRange: [-width * 0.72, -16, 0] }) },
      { translateY: r1In.interpolate({ inputRange: [0, 0.52, 1], outputRange: [height * 0.22, -8, hCenterShift] }) },
      { rotate: r1In.interpolate({ inputRange: [0, 0.45, 1], outputRange: ['-54deg', '-28deg', '0deg'] }) },
      { scale: r1In.interpolate({ inputRange: [0, 0.6, 1], outputRange: [1.08, 1.02, 1] }) },
    ],
  };

  const r2Style = {
    opacity: ribbonsFade,
    transform: [
      { translateX: r2In.interpolate({ inputRange: [0, 0.52, 1], outputRange: [width * 0.64, 14, 0] }) },
      { translateY: r2In.interpolate({ inputRange: [0, 0.52, 1], outputRange: [height * 0.32, 10, 0] }) },
      { rotate: r2In.interpolate({ inputRange: [0, 0.45, 1], outputRange: ['42deg', '-28deg', '0deg'] }) },
      { scale: r2In.interpolate({ inputRange: [0, 0.6, 1], outputRange: [1.08, 1.02, 1] }) },
    ],
  };

  const heartStyle = {
    opacity: heartFlow.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 1, 1] }),
    transform: [
      { translateY: heartFlow.interpolate({ inputRange: [0, 1], outputRange: [markSize * 0.2, 0] }) },
      { scale: heartFlow.interpolate({ inputRange: [0, 1], outputRange: [0.58, 1] }) },
    ],
  };

  const handStyle = {
    opacity: handOpen.interpolate({ inputRange: [0, 0.25, 1], outputRange: [0, 1, 1] }),
    transform: [
      { translateY: handOpen.interpolate({ inputRange: [0, 1], outputRange: [markSize * 0.08, 0] }) },
      { scale: handOpen.interpolate({ inputRange: [0, 1], outputRange: [0.68, 1] }) },
    ],
  };

  const rippleStyle = {
    width: markSize,
    height: markSize,
    borderRadius: markSize / 2,
    opacity: ripple.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 0.45, 0] }),
    transform: [{ scale: ripple.interpolate({ inputRange: [0, 1], outputRange: [0.72, 1.52] }) }],
  };

  const rising = (value: Animated.Value, distance: number) => ({
    opacity: value,
    transform: [{ translateY: value.interpolate({ inputRange: [0, 1], outputRange: [distance, 0] }) }],
  });

  return (
    <Pressable
      style={styles.root}
      onPress={complete}
      accessibilityRole="button"
      accessibilityLabel={`Happy Health 24 ${tx('Partner')}. ${tx('Skip opening animation')}`}>
      <StatusBar barStyle="dark-content" />

      <SplashBackdrop width={width} height={height} bgIn={bgIn} ecgIn={ecgIn} />

      <View style={styles.stage} pointerEvents="none" importantForAccessibility="no-hide-descendants">
        {/* Emblem stage */}
        <Animated.View style={[styles.markBox, { width: markSize, height: markSize, transform: [{ scale: markScale }] }]}>
          {/* One subtle heartbeat ripple ring expanding outward on the lub-dub */}
          <Animated.View style={[styles.rippleRing, rippleStyle]} />

          {/* Flying satin ribbons forming the X -> Plus */}
          <Animated.View style={[styles.centerLayer, r1Style]}>
            <SatinBar width={armLen} height={armThick} id="hh24RibbonH" />
          </Animated.View>
          <Animated.View style={[styles.centerLayer, r2Style]}>
            <SatinBar width={armThick} height={armLen} id="hh24RibbonV" />
          </Animated.View>

          {/* Exact uploaded Partner cross emblem */}
          <Animated.View style={[StyleSheet.absoluteFill, { opacity: crossFade }]}>
            <Image
              source={PARTNER_LOGO_ASSETS.cross}
              style={{ width: markSize, height: markSize }}
              resizeMode="contain"
              accessibilityIgnoresInvertColors
            />
          </Animated.View>

          {/* Heart & caring hand layered together for the double heartbeat pulse */}
          <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ scale: beat }] }]}>
            <Animated.View style={[StyleSheet.absoluteFill, heartStyle]}>
              <Image
                source={PARTNER_LOGO_ASSETS.heart}
                style={{ width: markSize, height: markSize }}
                resizeMode="contain"
                accessibilityIgnoresInvertColors
              />
            </Animated.View>
            <Animated.View style={[StyleSheet.absoluteFill, handStyle]}>
              <Image
                source={PARTNER_LOGO_ASSETS.hand}
                style={{ width: markSize, height: markSize }}
                resizeMode="contain"
                accessibilityIgnoresInvertColors
              />
            </Animated.View>
          </Animated.View>
        </Animated.View>

        {/* PARTNER wordmark + twin red underlines from uploaded logo */}
        <View style={[styles.wordBlock, { width: wordWidth }]}>
          <View style={styles.wordRow}>
            {WORD.map((ch, i) => (
              <Animated.Text
                key={i}
                allowFontScaling={false}
                style={[
                  styles.letter,
                  {
                    fontSize: wordSize,
                    lineHeight: Math.round(wordSize * 1.15),
                    color: BRAND.word,
                  },
                  rising(letters[i]!, wordSize * 0.42),
                ]}>
                {ch}
              </Animated.Text>
            ))}
          </View>
          <View style={styles.barsRow}>
            <Animated.View
              style={[
                styles.bar,
                styles.barLeft,
                { height: barHeight, transform: [{ scaleX: barsDraw }] },
              ]}
            />
            <Animated.View
              style={[
                styles.bar,
                styles.barRight,
                { height: barHeight, transform: [{ scaleX: barsDraw }] },
              ]}
            />
          </View>
        </View>

        {/* App name */}
        <Animated.View style={[styles.meta, rising(metaFade, 10)]}>
          <Text allowFontScaling={false} style={[styles.brandLine, { color: BRAND.ink }]}>
            Happy Health <Text style={{ color: BRAND.accent }}>24</Text>
          </Text>
        </Animated.View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: BRAND.bg,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  ecgBand: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 56,
  },
  stage: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
  },
  markBox: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rippleRing: {
    position: 'absolute',
    borderWidth: 1.5,
    borderColor: 'rgba(247, 7, 13, 0.28)',
    backgroundColor: 'rgba(247, 7, 13, 0.04)',
  },
  centerLayer: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wordBlock: {
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  wordRow: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  letter: {
    fontFamily: font[800],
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
  barLeft: {
    transformOrigin: 'left',
  },
  barRight: {
    transformOrigin: 'right',
  },
  meta: {
    alignItems: 'center',
    marginTop: 10,
  },
  brandLine: {
    fontFamily: font[600],
    fontSize: 16,
    letterSpacing: -0.2,
  },
});
