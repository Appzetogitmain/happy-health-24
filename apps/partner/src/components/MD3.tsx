import React, { memo, useCallback, useState } from 'react';
import { Pressable, TextInput, View, type KeyboardTypeOptions, type StyleProp, type ViewStyle } from 'react-native';
import { font, themed } from '@shared/theme';
import { T } from '@shared/components/ui';
import { md3, md3Elevation, md3Shape, md3Space } from '../theme/md3';
import { Check, ChevronRight, Search, X, type LucideIcon } from './icons';

// ---------------------------------------------------------------- M3 Button (full-pill, memoized, GPU press scale)

export type M3ButtonVariant = 'filled' | 'tonal' | 'outlined' | 'text';

export const M3Button = memo(function M3Button({
  title,
  onPress,
  variant = 'filled',
  icon: Icon,
  disabled,
  small,
  style,
}: {
  title: string;
  onPress?: () => void;
  variant?: M3ButtonVariant;
  icon?: LucideIcon;
  disabled?: boolean;
  small?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const palette = {
    filled: { bg: md3.primary, fg: md3.onPrimary, border: md3.primary },
    tonal: { bg: md3.secondaryContainer, fg: md3.onSecondaryContainer, border: md3.secondaryContainer },
    outlined: { bg: 'transparent', fg: md3.primary, border: md3.outline },
    text: { bg: 'transparent', fg: md3.primary, border: 'transparent' },
  }[variant];

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [
        styles.btn,
        small ? styles.btnSmall : styles.btnStd,
        {
          backgroundColor: palette.bg,
          borderColor: palette.border,
          borderWidth: variant === 'outlined' ? 1 : 0,
        },
        pressed && styles.pressedScale,
        disabled && styles.disabled,
        style,
      ]}>
      {Icon ? <Icon size={small ? 16 : 18} color={palette.fg} strokeWidth={2} /> : null}
      <T size={small ? 13 : 14} weight={600} color={palette.fg} numberOfLines={1}>
        {title}
      </T>
    </Pressable>
  );
});

// ---------------------------------------------------------------- M3 Card (filled / outlined / elevated, memoized)

export const M3Card = memo(function M3Card({
  variant = 'outlined',
  onPress,
  style,
  children,
}: {
  variant?: 'filled' | 'outlined' | 'elevated';
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}) {
  const base = [
    styles.card,
    variant === 'filled' && styles.cardFilled,
    variant === 'outlined' && styles.cardOutlined,
    variant === 'elevated' && styles.cardElevated,
    style,
  ];
  return onPress ? (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [base, pressed && styles.pressedCard]}>
      {children}
    </Pressable>
  ) : (
    <View style={base}>{children}</View>
  );
});

// ---------------------------------------------------------------- M3 Search Bar (52dp pill, memoized)

export const M3SearchBar = memo(function M3SearchBar({
  value,
  onChangeText,
  placeholder,
}: {
  value: string;
  onChangeText: (text: string) => void;
  placeholder: string;
}) {
  const clear = useCallback(() => onChangeText(''), [onChangeText]);
  return (
    <View style={styles.searchBar}>
      <Search size={20} color={md3.onSurfaceVariant} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        accessibilityLabel={placeholder}
        placeholderTextColor={md3.onSurfaceVariant}
        returnKeyType="search"
        maxFontSizeMultiplier={1.4}
        style={styles.searchInput}
      />
      {value ? (
        <Pressable onPress={clear} hitSlop={8} accessibilityRole="button" accessibilityLabel="Clear search">
          <X size={18} color={md3.onSurfaceVariant} />
        </Pressable>
      ) : null}
    </View>
  );
});

// ---------------------------------------------------------------- M3 Outlined Text Field (52dp, focus ring, helper/error)

export const M3TextField = memo(function M3TextField({
  label,
  value,
  onChangeText,
  placeholder,
  required,
  variant = 'outlined',
  supportingText,
  errorText,
  prefixText,
  keyboardType,
  autoCapitalize,
  maxLength,
  secureTextEntry,
  multiline,
  compact,
  dense,
  leading,
  trailing,
  style,
}: {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  required?: boolean;
  variant?: 'outlined' | 'filled';
  supportingText?: string;
  errorText?: string;
  prefixText?: string;
  keyboardType?: KeyboardTypeOptions;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  maxLength?: number;
  secureTextEntry?: boolean;
  multiline?: boolean;
  compact?: boolean;
  dense?: boolean;
  leading?: React.ReactNode;
  trailing?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const [focused, setFocused] = useState(false);
  const hasError = !!errorText;
  const isFilled = variant === 'filled';
  const borderColor = hasError
    ? md3.error
    : focused
    ? md3.primary
    : isFilled
    ? 'transparent'
    : md3.outline;
  const borderWidth = focused || hasError ? 1.5 : 1;

  return (
    <View style={[styles.fieldWrap, style]}>
      {compact || isFilled ? null : (
        <View style={styles.fieldLabelRow}>
          <T size={12.5} weight={focused ? 600 : 500} color={hasError ? md3.error : focused ? md3.primary : md3.onSurfaceVariant}>
            {label}
          </T>
          {required ? (
            <T size={12} weight={600} color={hasError ? md3.error : md3.primary}>
              {'Required'}
            </T>
          ) : null}
        </View>
      )}
      <View
        style={[
          styles.fieldBox,
          isFilled && styles.fieldBoxSoft,
          dense && styles.fieldBoxDense,
          multiline && styles.fieldBoxMulti,
          compact && styles.fieldBoxCompact,
          { borderColor, borderWidth },
        ]}>
        {leading}
        {prefixText ? (
          <T size={14.5} weight={600} color={md3.onSurfaceVariant}>
            {prefixText}
          </T>
        ) : null}
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={md3.outline}
          accessibilityLabel={label}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          maxLength={maxLength}
          secureTextEntry={secureTextEntry}
          multiline={multiline}
          textAlignVertical={multiline ? 'top' : 'center'}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          maxFontSizeMultiplier={1.4}
          style={[styles.fieldInput, dense && styles.fieldInputDense, multiline && styles.fieldInputMulti, compact && styles.fieldInputCompact]}
        />
        {trailing}
      </View>
      {hasError ? (
        <T size={12} color={md3.error} accessibilityLiveRegion="polite">
          {errorText}
        </T>
      ) : supportingText ? (
        <T size={12} color={md3.onSurfaceVariant}>
          {supportingText}
        </T>
      ) : null}
    </View>
  );
});

// ---------------------------------------------------------------- M3 Linear Progress Indicator

export const M3LinearProgress = memo(function M3LinearProgress({
  progress,
  label,
}: {
  /** Value between 0 and 1. */
  progress: number;
  label?: string;
}) {
  const clamped = Math.max(0, Math.min(1, progress));
  const pct = `${Math.round(clamped * 100)}%` as `${number}%`;
  return (
    <View
      style={styles.progressTrack}
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped * 100) }}>
      <View style={[styles.progressFill, { width: pct }]} />
    </View>
  );
});

// ---------------------------------------------------------------- M3 Segmented Button Group (single-select pill)

export function M3SegmentedButtons<V extends string>({
  items,
  value,
  onChange,
  accessibilityLabel,
}: {
  items: { id: V; label: string; icon?: LucideIcon }[];
  value: V;
  onChange: (next: V) => void;
  accessibilityLabel?: string;
}) {
  return (
    <View style={styles.segGroup} accessibilityRole="radiogroup" accessibilityLabel={accessibilityLabel}>
      {items.map((item, idx) => {
        const selected = item.id === value;
        const ItemIcon = item.icon;
        const fg = selected ? md3.onSecondaryContainer : md3.onSurface;
        return (
          <Pressable
            key={item.id}
            onPress={() => onChange(item.id)}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            accessibilityLabel={item.label}
            style={({ pressed }) => [
              styles.segBtn,
              idx > 0 && styles.segDivider,
              selected && styles.segBtnOn,
              pressed && styles.pressedCard,
            ]}>
            {selected ? (
              <Check size={14} color={fg} strokeWidth={2.5} />
            ) : ItemIcon ? (
              <ItemIcon size={14} color={md3.onSurfaceVariant} strokeWidth={1.9} />
            ) : null}
            <T
              size={13}
              weight={selected ? 600 : 500}
              color={fg}
              numberOfLines={1}
              maxFontSizeMultiplier={1.2}>
              {item.label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

// ---------------------------------------------------------------- M3 List Row (48-64dp, tonal leading icon)

export const M3ListRow = memo(function M3ListRow({
  icon: Icon,
  leading,
  iconBg,
  iconColor,
  title,
  subtitle,
  badge,
  badgeTone,
  right,
  onPress,
  divider = true,
}: {
  icon?: LucideIcon;
  leading?: React.ReactNode;
  iconBg?: string;
  iconColor?: string;
  title: string;
  subtitle?: string;
  badge?: string;
  badgeTone?: 'ok' | 'warn' | 'error' | 'info';
  right?: React.ReactNode;
  onPress?: () => void;
  divider?: boolean;
}) {
  const badgePalette =
    badgeTone === 'error'
      ? { bg: md3.errorContainer, fg: md3.onErrorContainer }
      : badgeTone === 'warn'
      ? { bg: md3.tertiaryContainer, fg: md3.onTertiaryContainer }
      : badgeTone === 'ok'
      ? { bg: md3.primaryContainer, fg: md3.onPrimaryContainer }
      : { bg: md3.secondaryContainer, fg: md3.onSecondaryContainer };

  const inner = (
    <View style={[styles.listRow, divider && styles.listRowDivider]}>
      {leading ? (
        <View style={styles.listLeading}>{leading}</View>
      ) : Icon ? (
        <View style={[styles.listIconWrap, { backgroundColor: iconBg ?? md3.secondaryContainer }]}>
          <Icon size={20} color={iconColor ?? md3.onSecondaryContainer} strokeWidth={1.9} />
        </View>
      ) : null}
      <View style={styles.listText}>
        <T size={14.5} weight={500} color={md3.onSurface} numberOfLines={1}>
          {title}
        </T>
        {subtitle ? (
          <T size={12.5} color={md3.onSurfaceVariant} numberOfLines={2}>
            {subtitle}
          </T>
        ) : null}
      </View>
      {badge ? (
        <View style={[styles.listBadge, { backgroundColor: badgePalette.bg }]}>
          <T size={11.5} weight={600} color={badgePalette.fg} numberOfLines={1}>
            {badge}
          </T>
        </View>
      ) : null}
      {right !== undefined ? right : onPress ? <ChevronRight size={18} color={md3.onSurfaceVariant} /> : null}
    </View>
  );

  return onPress ? (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={subtitle ? `${title}, ${subtitle}` : title}
      style={({ pressed }) => [pressed && styles.listRowPressed]}>
      {inner}
    </Pressable>
  ) : (
    inner
  );
});

const styles = themed(() => ({
  pressedScale: { opacity: 0.88, transform: [{ scale: 0.97 }] },
  pressedCard: { opacity: 0.92, transform: [{ scale: 0.99 }] },
  disabled: { opacity: 0.38 },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: md3Space.xs,
    borderRadius: md3Shape.full,
    borderCurve: 'continuous',
  },
  btnSmall: { minHeight: 40, paddingHorizontal: md3Space.md },
  btnStd: { minHeight: 48, paddingHorizontal: md3Space.lg },
  card: {
    borderRadius: md3Shape.medium,
    borderCurve: 'continuous',
    padding: md3Space.md,
    gap: md3Space.sm,
  },
  cardFilled: { backgroundColor: md3.surfaceContainerHighest },
  cardOutlined: {
    backgroundColor: md3.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: md3.outlineVariant,
  },
  cardElevated: {
    backgroundColor: md3.surfaceContainerLow,
    ...md3Elevation.level1,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: md3Space.sm,
    minHeight: 52,
    borderRadius: md3Shape.full,
    borderCurve: 'continuous',
    backgroundColor: md3.surfaceContainerHighest,
    paddingHorizontal: md3Space.md,
  },
  searchInput: {
    flex: 1,
    minHeight: 48,
    fontFamily: font[400],
    fontSize: 15,
    color: md3.onSurface,
    padding: 0,
  },
  fieldWrap: { gap: 5 },
  fieldLabelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 2 },
  fieldBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: md3Space.xs,
    minHeight: 52,
    borderRadius: md3Shape.small,
    borderCurve: 'continuous',
    backgroundColor: md3.surfaceContainerLowest,
    paddingHorizontal: md3Space.sm + 2,
  },
  fieldBoxSoft: {
    minHeight: 54,
    borderRadius: md3Shape.large,
    backgroundColor: md3.surfaceContainerLow,
    paddingHorizontal: md3Space.md,
  },
  fieldBoxDense: {
    minHeight: 46,
    borderRadius: md3Shape.medium,
    paddingHorizontal: md3Space.sm + 2,
  },
  fieldBoxMulti: { minHeight: 92, alignItems: 'flex-start', paddingVertical: md3Space.sm },
  fieldBoxCompact: { minHeight: 44, paddingHorizontal: md3Space.sm },
  fieldInput: {
    flex: 1,
    minHeight: 48,
    fontFamily: font[400],
    fontSize: 15,
    color: md3.onSurface,
    padding: 0,
  },
  fieldInputMulti: { minHeight: 68 },
  fieldInputDense: { minHeight: 42, fontSize: 14 },
  fieldInputCompact: { minHeight: 40, fontSize: 14.5, textAlign: 'right' },
  progressTrack: {
    height: 6,
    borderRadius: md3Shape.full,
    borderCurve: 'continuous',
    backgroundColor: md3.surfaceContainerHighest,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: md3Shape.full,
    borderCurve: 'continuous',
    backgroundColor: md3.primary,
  },
  segGroup: {
    flexDirection: 'row',
    minHeight: 42,
    borderRadius: md3Shape.full,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: md3.outline,
    overflow: 'hidden',
    backgroundColor: md3.surfaceContainerLowest,
  },
  segBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: md3Space.xs,
    minHeight: 40,
  },
  segDivider: { borderLeftWidth: 1, borderLeftColor: md3.outline },
  segBtnOn: { backgroundColor: md3.secondaryContainer },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: md3Space.sm + 2,
    minHeight: 60,
    paddingVertical: md3Space.sm,
    paddingHorizontal: md3Space.md,
  },
  listRowDivider: {
    borderBottomWidth: 1,
    borderBottomColor: md3.outlineVariant,
  },
  listRowPressed: { backgroundColor: md3.surfaceContainerHigh },
  listIconWrap: {
    width: 40,
    height: 40,
    borderRadius: md3Shape.medium,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  listLeading: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center' },
  listText: { flex: 1, minWidth: 0, gap: 2 },
  listBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: md3Shape.full,
    borderCurve: 'continuous',
  },
}));
