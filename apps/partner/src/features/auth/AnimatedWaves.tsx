import React, { useMemo } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedProps, useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Circle, Defs, G, LinearGradient, Path, Stop } from 'react-native-svg';
import { auth } from './theme';
import { useLoop } from './motion';

const AnimatedPath = Animated.createAnimatedComponent(Path);

/** Smooth wave line, one full wave per `width`, long enough to slide by one width without a gap. */
function waveLine(width: number, y: number, amp: number, phase: number) {
  const half = width / 2;
  const bend = half * 0.3642;
  let x = -phase * width;
  let d = `M${x} ${y - amp}`;
  for (let i = 0; i < 6; i++) {
    const from = i % 2 ? y + amp : y - amp;
    const to = i % 2 ? y - amp : y + amp;
    d += ` C${x + bend} ${from} ${x + half - bend} ${to} ${x + half} ${to}`;
    x += half;
  }
  return { d, end: x, start: -phase * width };
}

/** Back to front. Each layer ends higher, so the colours show as ribbons. */
const LAYERS = [
  { y: 0.74, amp: 0.09, phase: 0.1, seconds: 24, contours: 3 },
  { y: 0.53, amp: 0.1, phase: 0.55, seconds: 19, contours: 0 },
  { y: 0.36, amp: 0.08, phase: 0.3, seconds: 15, contours: 2 },
  { y: 0.2, amp: 0.07, phase: 0.8, seconds: 21, contours: 0 },
];

function WaveLayer({ id, index, width, height, paused }: { id: string; index: number; width: number; height: number; paused: boolean }) {
  const layer = LAYERS[index]!;
  const { lines, fill } = useMemo(() => {
    const at = (drop: number) => waveLine(width, layer.y * height + drop, layer.amp * height, layer.phase);
    const w = at(0);
    return {
      fill: `${w.d} L${w.end} 0 L${w.start} 0 Z`,
      lines: Array.from({ length: layer.contours }, (_, i) => at((i + 1) * 5).d),
    };
  }, [layer, width, height]);
  const loop = useLoop(layer.seconds * 1000, paused);
  const forward = index % 2 === 0;
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: (forward ? -loop.value : loop.value - 1) * width }] }));
  const color = auth.waves[index]!;
  return (
    <Animated.View style={[styles.layer, { width: width * 2, height }, style]}>
      <Svg width={width * 2} height={height}>
        <Defs>
          <LinearGradient id={`${id}-${index}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={auth.waves[Math.min(index + 1, 3)]} />
            <Stop offset="1" stopColor={color} />
          </LinearGradient>
        </Defs>
        <Path d={fill} fill={`url(#${id}-${index})`} />
        {lines.map((d, i) => (
          <Path key={i} d={d} stroke={auth.waves[2]} strokeWidth={1} strokeOpacity={0.45 - i * 0.1} fill="none" />
        ))}
      </Svg>
    </Animated.View>
  );
}

// ---------------------------------------------------------------- line icons, drawn in a 48 x 48 box

const Plus = () => <Path d="M19 8h10v11h11v10H29v11H19V29H8V19h11z" />;

const Dna = () => (
  <G>
    <Path d="M15 4c0 13 18 14 18 27 0 6-3 9-6 13" />
    <Path d="M33 4c0 13-18 14-18 27 0 6 3 9 6 13" />
    <Path d="M17 9h14M19 14h10M18 26h12M16 32h16M18 38h12" />
  </G>
);

const Molecule = () => (
  <G>
    <Path d="M24 13l9.5 5.5v11L24 35l-9.5-5.5v-11zM33.5 18.5l5-3M14.5 29.5l-5 3M24 35v5" />
    <Circle cx={40.5} cy={14} r={3} />
    <Circle cx={7.5} cy={34} r={3} />
    <Circle cx={24} cy={43} r={3} />
  </G>
);

const Nodes = () => (
  <G>
    <Circle cx={24} cy={24} r={7} />
    <Path d="M24 21v6M21 24h6M19 19l-7-7M29 19l7-7M24 31v7" />
    <Circle cx={10} cy={10} r={3} />
    <Circle cx={38} cy={10} r={3} />
    <Circle cx={24} cy={41} r={3} />
  </G>
);

const PULSE = 60; // a little longer than the pulse line below

function HeartEcg({ paused }: { paused: boolean }) {
  const loop = useLoop(2400, paused, { rest: 0.5 });
  // At 0 the line is hidden, at 0.5 it is complete, at 1 it has run off the right side.
  const animatedProps = useAnimatedProps(() => ({ strokeDashoffset: PULSE * (1 - 2 * loop.value) }));
  return (
    <G>
      <Path d="M24 42S6 31 6 18.5C6 12 11 8 16 8c4 0 6.5 2.5 8 5 1.5-2.5 4-5 8-5 5 0 10 4 10 10.500C42 31 24 42 24 42z" />
      <AnimatedPath d="M10 24h8l3-7 5 14 3-7h9" strokeDasharray={[PULSE, PULSE]} animatedProps={animatedProps} />
    </G>
  );
}

const ICONS = { plus: Plus, dna: Dna, molecule: Molecule, nodes: Nodes, heart: HeartEcg };
type Floating = { icon: keyof typeof ICONS; left: number; top: number; size: number; seconds: number };

const FLOATING: Record<'top' | 'bottom', Floating[]> = {
  top: [
    { icon: 'dna', left: 0.07, top: 0.6, size: 34, seconds: 3.4 },
    { icon: 'plus', left: 0.3, top: 0.66, size: 24, seconds: 2.7 },
    { icon: 'heart', left: 0.55, top: 0.58, size: 42, seconds: 3.1 },
    { icon: 'molecule', left: 0.82, top: 0.62, size: 34, seconds: 3.8 },
  ],
  bottom: [
    { icon: 'nodes', left: 0.1, top: 0.08, size: 34, seconds: 3.6 },
    { icon: 'plus', left: 0.46, top: 0.1, size: 22, seconds: 2.8 },
    { icon: 'dna', left: 0.8, top: 0.06, size: 32, seconds: 3.2 },
  ],
};

function FloatingIcon({ item, width, height, paused }: { item: Floating; width: number; height: number; paused: boolean }) {
  const loop = useLoop(item.seconds * 1000, paused, { yoyo: true, rest: 0.5 });
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: 4 - 8 * loop.value }] }));
  const Icon = ICONS[item.icon];
  return (
    <Animated.View style={[styles.icon, { left: item.left * width, top: Math.min(item.top * height, height - item.size - 4) }, style]}>
      <Svg
        width={item.size}
        height={item.size}
        viewBox="0 0 48 48"
        fill="none"
        stroke={auth.teal}
        strokeWidth={(1.6 * 48) / item.size}
        strokeLinecap="round"
        strokeLinejoin="round">
        <Icon paused={paused} />
      </Svg>
    </Animated.View>
  );
}

/** Decoration only: it takes no touches and screen readers skip it. */
export function AnimatedWaves({ edge, height, paused }: { edge: 'top' | 'bottom'; height: number; paused: boolean }) {
  const { width } = useWindowDimensions();
  return (
    <View
      style={[styles.zone, { height }]}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      <View style={[StyleSheet.absoluteFill, edge === 'bottom' && styles.flip]}>
        {LAYERS.map((_, i) => (
          <WaveLayer key={i} id={`wave-${edge}`} index={i} width={width} height={height} paused={paused} />
        ))}
      </View>
      {FLOATING[edge].map(item => (
        <FloatingIcon key={item.icon} item={item} width={width} height={height} paused={paused} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  zone: { width: '100%', overflow: 'hidden' },
  layer: { position: 'absolute', left: 0, top: 0 },
  flip: { transform: [{ scaleY: -1 }] },
  icon: { position: 'absolute', opacity: 0.45 },
});
