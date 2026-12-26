const View = props => (props && props.children) || null;
const Animated = {
  View,
  Text: View,
  Image: View,
  ScrollView: View,
  createAnimatedComponent: C => C,
  call: () => {},
};

module.exports = {
  __esModule: true,
  default: Animated,
  View,
  Text: View,
  Image: View,
  ScrollView: View,
  createAnimatedComponent: C => C,
  useSharedValue: v => ({ value: v }),
  useAnimatedStyle: fn => fn(),
  useAnimatedProps: fn => fn(),
  withTiming: v => v,
  withSpring: v => v,
  withRepeat: v => v,
  withSequence: (...args) => args[args.length - 1],
  Easing: { linear: x => x, ease: x => x, sin: x => x, inOut: fn => fn },
  FadeInDown: { duration: () => undefined },
};
