import React, { useEffect } from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

/** Runs 0 to 1 forever on the UI thread. While paused it stays at `rest`. */
export function useLoop(duration: number, paused: boolean, { yoyo = false, delay = 0, rest = 0 } = {}) {
  const progress = useSharedValue(rest);
  useEffect(() => {
    cancelAnimation(progress);
    progress.value = paused ? rest : 0;
    if (!paused && duration > 0) {
      const easing = yoyo ? Easing.inOut(Easing.sin) : Easing.linear;
      progress.value = withDelay(delay, withRepeat(withTiming(1, { duration, easing }), -1, yoyo));
    }
    return () => cancelAnimation(progress);
  }, [progress, duration, paused, yoyo, delay, rest]);
  return progress;
}

/** Side-to-side shake for a wrong entry. With reduced motion only the error text shows. */
export function useShake(paused: boolean) {
  const x = useSharedValue(0);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  const shake = () => {
    if (!paused) {
      const to = (v: number) => withTiming(v, { duration: 55 });
      x.value = withSequence(to(-9), to(9), to(-6), to(6), to(0));
    }
  };
  return { style, shake };
}

/** A button that shrinks a little while pressed. */
export function PressScale({
  style,
  children,
  ...rest
}: Omit<PressableProps, 'style' | 'children'> & { style?: StyleProp<ViewStyle>; children: React.ReactNode }) {
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <Pressable
      accessibilityRole="button"
      {...rest}
      onPressIn={() => {
        scale.value = withTiming(0.96, { duration: 90 });
      }}
      onPressOut={() => {
        scale.value = withTiming(1, { duration: 140 });
      }}>
      <Animated.View style={[style, animated]}>{children}</Animated.View>
    </Pressable>
  );
}
