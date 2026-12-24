import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Image,
  Pressable,
  StatusBar,
  StyleSheet,
  useColorScheme,
  useWindowDimensions,
  View,
} from 'react-native';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useTranslation } from 'react-i18next';
import { font } from '@shared/theme';
import { splash } from '@shared/images';
import { T } from '@shared/components/ui';
import { useSession } from '../store/session';
import { nextRoute, type ScreenProps } from '../navigation/routes';

/** The video shows only the logo. The words are drawn here, so the tagline can be translated. */
const VIDEO = { width: 720, height: 1558, baseline: 0.645, nameSize: 66 };
/** Same as the launch colours in app.json. */
const BACK = { light: '#FFFFFF', dark: '#111D20' };
const WORDS_AT = 1850;
/** Never keep anyone waiting: go on even if the video fails to play. */
const LONGEST = 5000;
const NAME = [...'Happy Health 24'];

export function SplashScreen({ navigation }: ScreenProps<'Splash'>) {
  const { t } = useTranslation();
  const { session, ready } = useSession();
  const dark = useColorScheme() === 'dark';
  const art = dark ? splash.dark : splash.light;
  const { width, height } = useWindowDimensions();
  /** null while we ask the phone whether animations are turned off. */
  const [still, setStill] = useState<boolean | null>(null);
  const [done, setDone] = useState(false);
  const left = useRef(false);
  const wordsStarted = useRef(false);
  const [letters] = useState(() => NAME.map(() => new Animated.Value(0)));
  const [tagline] = useState(() => new Animated.Value(0));

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled()
      .then(setStill)
      .catch(() => setStill(false));
    const timer = setTimeout(() => setDone(true), LONGEST);
    return () => clearTimeout(timer);
  }, []);

  const showWords = useCallback(
    (delay: number) => {
      if (wordsStarted.current) {
        return;
      }
      wordsStarted.current = true;
      const rise = (value: Animated.Value, at: number) =>
        Animated.timing(value, {
          toValue: 1,
          delay: at,
          duration: 720,
          easing: Easing.out(Easing.poly(4)),
          useNativeDriver: true,
        });
      Animated.parallel([...letters.map((v, i) => rise(v, delay + i * 35)), rise(tagline, delay + 680)]).start();
    },
    [letters, tagline],
  );

  useEffect(() => {
    if (!still) {
      return;
    }
    letters.forEach(v => v.setValue(1));
    tagline.setValue(1);
    const timer = setTimeout(() => setDone(true), 1500);
    return () => clearTimeout(timer);
  }, [still, letters, tagline]);

  useEffect(() => {
    if (done && ready && !left.current) {
      left.current = true;
      navigation.replace(nextRoute(session));
    }
  }, [done, ready, session, navigation]);

  const player = useVideoPlayer(art.video, p => {
    p.muted = true;
    // Music the person is already playing carries on.
    p.audioMixingMode = 'mixWithOthers';
    p.play();
  });
  /** The video view is black until it has drawn, so a plain cover sits on it until then. */
  const [drawn, setDrawn] = useState(false);

  useEffect(() => {
    const status = player.addListener('statusChange', e => {
      if (e.status === 'readyToPlay') {
        showWords(WORDS_AT);
      } else if (e.status === 'error') {
        setStill(true);
      }
    });
    const end = player.addListener('playToEnd', () => setDone(true));
    return () => {
      status.remove();
      end.remove();
    };
  }, [player, showWords]);

  // Same maths as resizeMode="cover", so the words sit under the heart on every screen shape.
  const scale = Math.max(width / VIDEO.width, height / VIDEO.height);
  const nameSize = Math.min(VIDEO.nameSize * scale, width / 8.6);
  const baseline = height / 2 + (VIDEO.baseline - 0.5) * VIDEO.height * scale;
  const rising = (value: Animated.Value) => ({
    opacity: value,
    transform: [{ translateY: value.interpolate({ inputRange: [0, 1], outputRange: [nameSize * 0.4, 0] }) }],
  });
  const letter = { fontSize: nameSize, lineHeight: nameSize * 1.25, letterSpacing: -nameSize * 0.024 };
  const ink = dark ? '#FFFFFF' : '#263746';
  const accent = dark ? '#FF5257' : '#E20810';

  return (
    <Pressable
      style={[styles.fill, dark ? styles.dark : styles.light]}
      onPress={() => setDone(true)}
      accessibilityRole="button"
      accessibilityLabel={`Happy Health 24. ${t('brand.tagline')}. ${t('brand.skipSplash')}`}>
      <StatusBar barStyle={dark ? 'light-content' : 'dark-content'} />
      {still === false ? (
        <>
          <VideoView
            player={player}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            nativeControls={false}
            surfaceType="textureView"
            onFirstFrameRender={() => setDrawn(true)}
          />
          {drawn ? null : <View style={[StyleSheet.absoluteFill, dark ? styles.dark : styles.light]} />}
        </>
      ) : null}
      {still ? <Image source={art.end} style={styles.image} resizeMode="cover" /> : null}
      <View
        style={[styles.words, { top: baseline - nameSize * 0.98 }]}
        pointerEvents="none"
        importantForAccessibility="no-hide-descendants">
        <View style={styles.name}>
          {NAME.map((c, i) => (
            <Animated.Text
              key={i}
              allowFontScaling={false}
              style={[styles.letter, letter, { color: i > 12 ? accent : ink }, rising(letters[i]!)]}>
              {c === ' ' ? '\u00A0' : c}
            </Animated.Text>
          ))}
        </View>
        <Animated.View style={rising(tagline)}>
          <T size={15} weight={500} color={dark ? '#CFE5EE' : '#5A6A79'}>
            {t('brand.tagline')}
          </T>
        </Animated.View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  light: { backgroundColor: BACK.light },
  dark: { backgroundColor: BACK.dark },
  image: { ...StyleSheet.absoluteFill, width: '100%', height: '100%' },
  words: { position: 'absolute', left: 0, right: 0, alignItems: 'center', gap: 4 },
  name: { flexDirection: 'row' },
  letter: { fontFamily: font[600] },
});
