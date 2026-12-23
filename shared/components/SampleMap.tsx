import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { colors } from '../theme';
import { tx } from '../i18n/tx';

const blocks = [
  [14, 18, 48, 30],
  [14, 56, 30, 24],
  [52, 60, 34, 20],
  [130, 20, 44, 40],
  [182, 24, 60, 26],
  [184, 58, 36, 22],
  [312, 112, 56, 30],
  [312, 150, 30, 34],
  [350, 152, 28, 30],
  [20, 150, 40, 34],
  [68, 148, 28, 40],
  [150, 166, 52, 28],
  [152, 202, 34, 22],
  [212, 170, 44, 50],
  [18, 262, 60, 26],
  [24, 296, 36, 30],
  [166, 276, 60, 30],
  [166, 314, 40, 26],
  [312, 262, 50, 40],
  [316, 310, 36, 28],
] as const;
const minor =
  'M0 92H110M120 86H400M0 138H110M118 150H400M0 246H110M124 242H400M72 0V92M250 0V150M206 150V242M340 100V370M60 246V370M236 242V370M0 346H400';
const major = [
  'M-10 200C90 196 150 214 260 232S380 236 400 232',
  'M112 -10C108 90 118 180 120 250S134 330 130 380',
  'M288 -10C292 80 290 170 290 380',
];

type Point = readonly [number, number];
type Route = { path: string; from: Point; to: Point };
/** Trips on the sample map, as fixed drawings. */
export const ROUTE: Route = { path: 'M112 60C110 120 118 180 120 212C170 216 220 226 288 234V290', from: [112, 60], to: [288, 296] };
export const SHORT_ROUTE: Route = {
  path: 'M120 212C170 216 220 226 288 234V190C288 150 289 130 289 112',
  from: [120, 212],
  to: [289, 112],
};

/** A drawn map for the demo. A real map replaces it when live tracking is built. */
export function SampleMap({ height, route, pin, children }: { height: number; route?: Route; pin?: Point; children?: React.ReactNode }) {
  const end = route?.to ?? pin;
  // Shows the part of the drawing around the route, whatever the height.
  const view = route ? 320 : 300;
  return (
    <View style={[styles.box, { height }]}>
      <View accessible accessibilityRole="image" accessibilityLabel={tx('Sample map')} style={StyleSheet.absoluteFill}>
        <Svg width="100%" height="100%" viewBox={`0 0 390 ${view}`} preserveAspectRatio={route ? 'xMidYMid meet' : 'xMidYMid slice'}>
          <Rect x={-400} y={-400} width={1200} height={1200} fill="#EEF1EF" />
          <Path d="M0 356h110v90H0zM300 18c30-12 70-8 100 0v70H300z" fill="#CFE8D2" />
          <Path d="M0 100C30 96 60 108 106 104v26C70 128 30 134 0 130z" fill="#BFDDEE" />
          <G fill="#DFE4E2">
            {blocks.map(([x, y, w, h]) => (
              <Rect key={`${x}-${y}`} x={x} y={y} width={w} height={h} rx={3} />
            ))}
          </G>
          <G fill="none" strokeLinecap="round">
            <Path d={minor} stroke="#D3DAD9" strokeWidth={10} />
            {major.map(d => (
              <Path key={d} d={d} stroke="#D3DAD9" strokeWidth={18} />
            ))}
            <Path d={minor} stroke="#FFFFFF" strokeWidth={8} />
            {major.map(d => (
              <Path key={d} d={d} stroke="#FFF6D6" strokeWidth={15} />
            ))}
            {route ? <Path d={route.path} stroke="#FFFFFF" strokeWidth={9} strokeLinejoin="round" /> : null}
            {route ? <Path d={route.path} stroke={colors.primary} strokeWidth={5} strokeLinejoin="round" /> : null}
          </G>
          {route ? <Circle cx={route.from[0]} cy={route.from[1]} r={9} fill={colors.green} stroke="#FFFFFF" strokeWidth={3.5} /> : null}
          {end ? (
            <G>
              <Path
                d={`M${end[0]} ${end[1]}c-9-11-13-16-13-22a13 13 0 0 1 26 0c0 6-4 11-13 22z`}
                fill={colors.red}
                stroke="#FFFFFF"
                strokeWidth={2.5}
              />
              <Circle cx={end[0]} cy={end[1] - 22} r={4.5} fill="#FFFFFF" />
            </G>
          ) : null}
        </Svg>
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({ box: { overflow: 'hidden', backgroundColor: '#EEF1EF' } });
