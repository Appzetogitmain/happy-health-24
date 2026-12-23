import React, { createContext, useContext, useRef } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft, Check, Info, ShieldCheck, Star, type LucideIcon } from '../icons';
import { colors, font, radius, size, space, type Weight, themed } from '../theme';
import { photos, serviceImages, type PhotoName, type ServiceImageName } from '../images';

type Children = { children?: React.ReactNode };
type Styled = { style?: StyleProp<ViewStyle> };

// ---------------------------------------------------------------- text

type TProps = TextProps & { size?: number; weight?: Weight; color?: string; style?: StyleProp<TextStyle>; tight?: boolean };

/** Text size chosen in Preferences, on top of the phone's own setting. */
export const TextScale = createContext(1);

/** All text. On Android a weight is a separate font file, so weights map to families. */
export function T({ size: base = 13, weight = 400, color = colors.ink, style, tight, ...rest }: TProps) {
  const scale = useContext(TextScale);
  // Labels in narrow grid cells grow only a little, or long words would break in two.
  const s = base * (tight ? Math.min(scale, 1.08) : scale);
  return (
    <Text
      maxFontSizeMultiplier={tight ? 1.08 : 1.4}
      {...rest}
      style={[{ fontFamily: font[weight], fontSize: s, lineHeight: Math.round(s * 1.36), color }, style]}
    />
  );
}

// ---------------------------------------------------------------- layout

/** Page with a fixed header, scrolling middle and optional fixed bottom bar. */
export function Page({
  header,
  footer,
  children,
  background = colors.bg,
  contentStyle,
}: Children & {
  header?: React.ReactNode;
  footer?: React.ReactNode;
  background?: string;
  contentStyle?: StyleProp<ViewStyle>;
}) {
  return (
    // The app draws behind the system bars, so Android does not make room for the
    // keyboard by itself. Without this it would cover the lower fields.
    <KeyboardAvoidingView behavior="padding" style={[styles.fill, { backgroundColor: background }]}>
      {header}
      <ScrollView
        style={styles.fill}
        contentContainerStyle={[styles.pageContent, contentStyle]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        {children}
      </ScrollView>
      {footer}
    </KeyboardAvoidingView>
  );
}

export function Header({
  title,
  subtitle,
  onBack,
  backLabel,
  right,
  progress,
}: {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  backLabel: string;
  right?: React.ReactNode;
  /** 0 to 1. Shows a thin bar under the header for multi-step forms. */
  progress?: number;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ backgroundColor: colors.surface, paddingTop: insets.top }}>
      <View style={styles.header}>
        {onBack ? <IconButton icon={ArrowLeft} label={backLabel} onPress={onBack} /> : <View style={styles.headerPad} />}
        <View style={styles.fill}>
          <T size={16} weight={700} numberOfLines={1} accessibilityRole="header">
            {title}
          </T>
          {subtitle ? (
            <T size={11.5} color={colors.sub} numberOfLines={1}>
              {subtitle}
            </T>
          ) : null}
        </View>
        {right}
      </View>
      <View style={styles.progressTrack}>
        {progress === undefined ? null : <View style={[styles.progressBar, { width: `${Math.round(progress * 100)}%` }]} />}
      </View>
    </View>
  );
}

/** Buttons that stay at the bottom of the screen. */
export function BottomBar({ children }: Children) {
  const insets = useSafeAreaInsets();
  return <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 14) }]}>{children}</View>;
}

export function Section({ children, style }: Children & Styled) {
  return <View style={[styles.section, style]}>{children}</View>;
}

export function Row({ children, style, gap = 10 }: Children & Styled & { gap?: number }) {
  return <View style={[styles.row, { gap }, style]}>{children}</View>;
}

export function SectionTitle({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <Row>
      <T size={15} weight={700} style={styles.fill} accessibilityRole="header">
        {title}
      </T>
      {action ? (
        <Pressable onPress={onAction} hitSlop={10} accessibilityRole="button">
          <T size={12.5} weight={600} color={colors.link}>
            {action}
          </T>
        </Pressable>
      ) : null}
    </Row>
  );
}

export function Divider() {
  return <View style={styles.divider} />;
}

// ---------------------------------------------------------------- buttons

type ButtonKind = 'solid' | 'outline' | 'soft' | 'danger' | 'softDanger' | 'ok' | 'accent';
const buttonColors = (kind: ButtonKind): { bg: string; fg: string; border: string } =>
  ({
    solid: { bg: colors.primary, fg: colors.white, border: colors.primary },
    outline: { bg: colors.surface, fg: colors.link, border: colors.link },
    soft: { bg: colors.tint, fg: colors.link, border: colors.tint },
    danger: { bg: colors.red, fg: colors.white, border: colors.red },
    softDanger: { bg: colors.redTint, fg: colors.bad, border: colors.redTint },
    ok: { bg: colors.green, fg: colors.white, border: colors.green },
    accent: { bg: colors.accent, fg: colors.onAccent, border: colors.accent },
  }[kind]);

export function Button({
  title,
  onPress,
  kind = 'solid',
  small,
  icon: Icon,
  disabled,
  style,
}: Styled & {
  title: string;
  onPress?: () => void;
  kind?: ButtonKind;
  small?: boolean;
  icon?: LucideIcon;
  disabled?: boolean;
}) {
  const c = buttonColors(kind);
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      hitSlop={small ? 5 : 0}
      style={({ pressed }) => [
        styles.button,
        { minHeight: small ? 36 : size.button, backgroundColor: c.bg, borderColor: c.border },
        pressed && styles.pressed,
        disabled && styles.disabled,
        style,
      ]}>
      {Icon ? <Icon size={small ? 16 : 19} color={c.fg} strokeWidth={2} /> : null}
      <T size={small ? 13 : 15} weight={600} color={c.fg} numberOfLines={1}>
        {title}
      </T>
    </Pressable>
  );
}

export function IconButton({
  icon: Icon,
  label,
  onPress,
  color = colors.ink,
  background = 'transparent',
  round,
  box = size.touch,
}: {
  icon: LucideIcon;
  label: string;
  onPress?: () => void;
  color?: string;
  background?: string;
  round?: boolean;
  box?: number;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.iconButton,
        { backgroundColor: background, width: box, height: box },
        round && { borderRadius: box / 2 },
        pressed && styles.pressed,
      ]}>
      <Icon size={Math.round(box * 0.46)} color={color} strokeWidth={2} />
    </Pressable>
  );
}

export function Chip({ title, selected, onPress }: { title: string; selected?: boolean; onPress?: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={5}
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      style={[styles.chip, selected && styles.chipOn]}>
      <T size={12.5} weight={600} color={selected ? colors.link : colors.ink}>
        {title}
      </T>
    </Pressable>
  );
}

// ---------------------------------------------------------------- inputs

export function Field({
  label,
  required,
  note,
  error,
  style,
  ...input
}: Styled & Omit<TextInputProps, 'style'> & { label: string; required?: boolean; note?: string; error?: string }) {
  return (
    <View style={[styles.fieldWrap, style]}>
      <T size={12.5} weight={600}>
        {label}
        {required ? (
          <T size={12.5} color={colors.bad}>
            {' *'}
          </T>
        ) : null}
      </T>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.sub}
        maxFontSizeMultiplier={1.4}
        {...input}
        style={[styles.input, input.multiline && styles.area, !!error && styles.inputError]}
      />
      {error || note ? (
        <T size={11.5} color={error ? colors.bad : colors.sub} accessibilityLiveRegion={error ? 'polite' : 'none'}>
          {error ?? note}
        </T>
      ) : null}
    </View>
  );
}

/** One hidden input under separate boxes, so paste and SMS autofill work. */
export function CodeInput({
  value,
  onChange,
  length,
  label,
  autoFocus,
}: {
  value: string;
  onChange: (code: string) => void;
  length: number;
  label: string;
  autoFocus?: boolean;
}) {
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);
  return (
    <Pressable onPress={() => input.current?.focus()} accessible={false}>
      <View style={styles.codeRow} importantForAccessibility="no-hide-descendants">
        {Array.from({ length }, (_, i) => (
          <View key={i} style={[styles.codeBox, i <= value.length && styles.codeBoxActive, i < value.length && styles.codeBoxFull]}>
            <T size={22} weight={700}>
              {value[i] ?? ''}
            </T>
          </View>
        ))}
      </View>
      <TextInput
        ref={input}
        value={value}
        onChangeText={v => onChange(v.replace(/\D/g, '').slice(0, length))}
        keyboardType="number-pad"
        autoComplete="sms-otp"
        textContentType="oneTimeCode"
        autoFocus={autoFocus}
        maxLength={length}
        caretHidden
        accessibilityLabel={label}
        style={styles.codeInput}
      />
    </Pressable>
  );
}

export function CheckRow({
  title,
  subtitle,
  checked,
  required,
  onChange,
}: {
  title: string;
  subtitle?: string;
  checked: boolean;
  required?: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <Pressable onPress={() => onChange(!checked)} accessibilityRole="checkbox" accessibilityState={{ checked }} style={styles.checkRow}>
      <View style={[styles.checkBox, checked && styles.checkBoxOn]}>
        {checked ? <Check size={14} color={colors.white} strokeWidth={3.5} /> : null}
      </View>
      <View style={styles.fill}>
        <T size={13.5} weight={600}>
          {title}
          {required ? (
            <T size={13.5} color={colors.bad}>
              {' *'}
            </T>
          ) : null}
        </T>
        {subtitle ? (
          <T size={12} color={colors.sub}>
            {subtitle}
          </T>
        ) : null}
      </View>
    </Pressable>
  );
}

export function Toggle({ on, onChange, label }: { on: boolean; onChange: (on: boolean) => void; label: string }) {
  return (
    <Pressable
      onPress={() => onChange(!on)}
      hitSlop={10}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: on }}
      style={[styles.toggle, on && styles.toggleOn]}>
      <View style={styles.knob} />
    </Pressable>
  );
}

// ---------------------------------------------------------------- small pieces

export type Tone = 'info' | 'warn' | 'ok' | 'bad' | 'plain';
export const toneOf = (tone: Tone): { fg: string; bg: string; icon: LucideIcon } =>
  ({
    info: { fg: colors.link, bg: colors.tint, icon: Info },
    warn: { fg: colors.amber, bg: colors.amberTint, icon: Info },
    ok: { fg: colors.good, bg: colors.greenTint, icon: ShieldCheck },
    bad: { fg: colors.bad, bg: colors.redTint, icon: Info },
    plain: { fg: colors.sub, bg: colors.bg, icon: Info },
  }[tone]);

export function Note({
  text,
  tone = 'info',
  action,
  onAction,
  style,
}: Styled & { text: string; tone?: Tone; action?: string; onAction?: () => void }) {
  const { fg, bg, icon: Icon } = toneOf(tone);
  return (
    <Row style={[styles.note, { backgroundColor: bg }, style]} gap={8}>
      <Icon size={17} color={fg} strokeWidth={2} />
      <T size={12.5} weight={500} color={fg} style={styles.fill}>
        {text}
      </T>
      {action ? (
        <Pressable onPress={onAction} hitSlop={12} accessibilityRole="button">
          <T size={12.5} weight={700} color={fg}>
            {action}
          </T>
        </Pressable>
      ) : null}
    </Row>
  );
}

export function Tag({ text, tone = 'ok' }: { text: string; tone?: Tone }) {
  const { fg, bg } = toneOf(tone);
  return (
    <View style={[styles.tag, { backgroundColor: bg }]}>
      <T size={11} weight={600} color={fg}>
        {text}
      </T>
    </View>
  );
}

export function Rating({ value }: { value: string }) {
  return (
    <View style={styles.rating} accessible accessibilityLabel={value}>
      <T size={11.5} weight={700} color={colors.white}>
        {value}
      </T>
      <Star size={9} color={colors.white} fill={colors.white} />
    </View>
  );
}

/** 3D image in its pale box. `wide` fills the width of a grid cell. */
export function ServiceImage({ name, box = 48, wide }: { name: ServiceImageName; box?: number; wide?: boolean }) {
  const { source, tint } = serviceImages[name];
  const inner = Math.round(box * 0.82);
  return (
    <View
      style={[
        styles.imageBox,
        { backgroundColor: tint, height: box, borderRadius: wide ? radius.xl : Math.max(10, Math.round(box * 0.24)) },
        wide ? styles.stretch : { width: box },
      ]}>
      <Image source={source} style={{ width: inner, height: inner }} resizeMode="contain" accessibilityIgnoresInvertColors />
    </View>
  );
}

export function Photo({
  name,
  width,
  height,
  round,
  label,
}: {
  name: PhotoName;
  width: number;
  height: number;
  round?: boolean;
  label?: string;
}) {
  return (
    <Image
      source={photos[name]}
      accessibilityLabel={label}
      style={{ width, height, borderRadius: round ? width / 2 : radius.md }}
      resizeMode="cover"
    />
  );
}

const styles = themed(() => ({
  fill: { flex: 1, minWidth: 0 },
  stretch: { alignSelf: 'stretch' },
  row: { flexDirection: 'row', alignItems: 'center' },
  pageContent: { flexGrow: 1, gap: space.section },
  header: { height: size.header, flexDirection: 'row', alignItems: 'center', gap: 2, paddingHorizontal: 4 },
  headerPad: { width: 10 },
  progressTrack: { height: StyleSheet.hairlineWidth * 2, minHeight: 1, backgroundColor: colors.line },
  progressBar: { position: 'absolute', left: 0, bottom: 0, height: 3, backgroundColor: colors.primary },
  bottomBar: {
    flexDirection: 'row',
    gap: 12,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingHorizontal: space.gutter,
    paddingTop: 10,
  },
  section: { backgroundColor: colors.surface, paddingHorizontal: space.gutter, paddingVertical: 14, gap: 10 },
  divider: { height: 1, backgroundColor: colors.line },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: 14,
  },
  pressed: { opacity: 0.75 },
  disabled: { opacity: 0.45 },
  iconButton: { borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  chip: {
    minHeight: 34,
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: colors.control,
    backgroundColor: colors.surface,
  },
  chipOn: { borderColor: colors.primary, backgroundColor: colors.tint },
  fieldWrap: { gap: 5 },
  input: {
    minHeight: 46,
    borderWidth: 1,
    borderColor: colors.field,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontFamily: font[500],
    fontSize: 14,
    color: colors.ink,
    backgroundColor: colors.surface,
  },
  area: { minHeight: 80, textAlignVertical: 'top', paddingTop: 10 },
  inputError: { borderColor: colors.red },
  codeRow: { flexDirection: 'row', gap: 9 },
  codeBox: {
    flex: 1,
    height: 54,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.field,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  codeBoxActive: { borderColor: colors.primary },
  codeBoxFull: { backgroundColor: colors.tint },
  codeInput: { ...StyleSheet.absoluteFill, opacity: 0.02, color: 'transparent', fontSize: 1 },
  checkRow: { flexDirection: 'row', gap: 11, paddingVertical: 10, minHeight: size.touch },
  checkBox: {
    width: 20,
    height: 20,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: colors.field,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkBoxOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  toggle: { width: 42, height: 24, borderRadius: 12, padding: 2, backgroundColor: colors.field, alignItems: 'flex-start' },
  toggleOn: { backgroundColor: colors.primary, alignItems: 'flex-end' },
  knob: { width: 20, height: 20, borderRadius: 10, backgroundColor: colors.white },
  note: { borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 10 },
  tag: { borderRadius: 5, paddingHorizontal: 6, paddingVertical: 3, alignSelf: 'center' },
  rating: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: colors.green,
    borderRadius: 5,
    paddingHorizontal: 5,
    paddingVertical: 1,
    alignSelf: 'center',
  },
  imageBox: { alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(16,36,42,0.06)' },
}));
