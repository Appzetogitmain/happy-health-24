import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, Switch, TextInput, View, type TextInputProps } from 'react-native';
import Animated, { SlideInDown } from 'react-native-reanimated';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { LucideIcon } from 'lucide-react-native';
import { useTx } from '@shared/i18n';
import { font } from '@shared/theme';
import { T } from '@shared/components/ui';
import { ChevronRight, Languages } from '../../components/icons';
import { auth, softShadow } from './theme';
import { PressScale } from './motion';

/** White pill input. The label is read aloud and also shown as the placeholder. */
export function AuthField({
  label,
  icon: Icon,
  prefix,
  bad,
  placeholder = label,
  height = 54,
  trailing,
  ...input
}: TextInputProps & { label: string; icon?: LucideIcon; prefix?: string; bad?: boolean; height?: number; trailing?: React.ReactNode }) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={[styles.field, { minHeight: height }, focused && styles.fieldFocus, bad && styles.fieldBad]}>
      {Icon ? <Icon size={18} color={focused ? auth.teal : auth.muted} strokeWidth={2} /> : null}
      {prefix ? (
        <>
          <T size={16} weight={600} color={auth.text}>
            {prefix}
          </T>
          <View style={styles.divider} />
        </>
      ) : null}
      <TextInput
        {...input}
        placeholder={placeholder}
        placeholderTextColor={auth.textSecondary}
        accessibilityLabel={label}
        maxFontSizeMultiplier={1.4}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={styles.input}
      />
      {trailing}
    </View>
  );
}

export function PrimaryButton({
  title,
  icon: Icon,
  onPress,
  height = 54,
}: {
  title: string;
  icon: LucideIcon;
  onPress: () => void;
  height?: number;
}) {
  return (
    <PressScale style={[styles.cta, { minHeight: height }]} onPress={onPress} accessibilityLabel={title}>
      <Icon size={19} color={auth.surface} strokeWidth={2.2} />
      <T size={16} weight={700} color={auth.surface}>
        {title}
      </T>
    </PressScale>
  );
}

export function ErrorText({ text, center }: { text?: string; center?: boolean }) {
  return text ? (
    <T size={12.5} weight={500} color={auth.error} accessibilityLiveRegion="polite" style={[styles.error, center && styles.center]}>
      {text}
    </T>
  ) : null;
}

type Choice = { on: boolean; onChange: (on: boolean) => void };

export function SettingsSheet({
  visible,
  onClose,
  motion,
  demo,
  still,
}: {
  visible: boolean;
  onClose: () => void;
  motion: Choice;
  demo: Choice;
  still: boolean;
}) {
  const tx = useTx();
  const insets = useSafeAreaInsets();
  const row = (title: string, text: string, { on, onChange }: Choice) => (
    <View style={styles.sheetRow}>
      <View style={styles.fill}>
        <T size={15} weight={600} color={auth.text}>
          {title}
        </T>
        <T size={12.5} color={auth.textSecondary}>
          {text}
        </T>
      </View>
      <Switch
        value={on}
        onValueChange={onChange}
        accessibilityLabel={title}
        trackColor={{ true: auth.teal, false: auth.muted }}
        thumbColor={auth.surface}
      />
    </View>
  );
  return (
    <Modal visible={visible} transparent statusBarTranslucent animationType={still ? 'none' : 'fade'} onRequestClose={onClose}>
      <View style={styles.sheetWrap}>
        <Pressable style={styles.scrim} onPress={onClose} accessibilityRole="button" accessibilityLabel={tx('Close settings')} />
        <Animated.View
          entering={still ? undefined : SlideInDown.duration(260)}
          style={[styles.sheet, { paddingBottom: insets.bottom + 20 }]}>
          <View style={styles.handle} />
          <T size={19} weight={700} color={auth.text} accessibilityRole="header">
            {tx('Settings')}
          </T>
          {row(tx('Reduced motion'), tx('Stops the waves, icons and moving text'), motion)}
          {row(tx('Demo mode'), tx('Shows the demo code. SMS is not connected yet.'), demo)}
          <Pressable
            style={styles.sheetRow}
            accessibilityRole="button"
            onPress={() => {
              onClose();
              router.push('/language');
            }}>
            <Languages size={19} color={auth.teal} strokeWidth={2} />
            <T size={15} weight={600} color={auth.text} style={styles.fill}>
              {tx('More languages')}
            </T>
            <ChevronRight size={18} color={auth.muted} />
          </Pressable>
          <PrimaryButtonText title={tx('Done')} onPress={onClose} />
        </Animated.View>
      </View>
    </Modal>
  );
}

const PrimaryButtonText = ({ title, onPress }: { title: string; onPress: () => void }) => (
  <PressScale style={styles.cta} onPress={onPress} accessibilityLabel={title}>
    <T size={16} weight={700} color={auth.surface}>
      {title}
    </T>
  </PressScale>
);

const styles = StyleSheet.create({
  fill: { flex: 1, minWidth: 0 },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 18,
    borderRadius: 27,
    borderWidth: 1.5,
    borderColor: auth.border,
    backgroundColor: auth.surface,
    ...softShadow,
  },
  fieldFocus: { borderColor: auth.teal },
  fieldBad: { borderColor: auth.error },
  divider: { width: 1, height: 22, backgroundColor: auth.border },
  input: { flex: 1, minWidth: 0, alignSelf: 'stretch', padding: 0, fontFamily: font[600], fontSize: 16, color: auth.text, outlineWidth: 0 },
  error: { paddingHorizontal: 18 },
  center: { textAlign: 'center' },
  cta: {
    minHeight: 54,
    borderRadius: 27,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: auth.teal,
  },
  sheetWrap: { flex: 1, justifyContent: 'flex-end' },
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: auth.scrim },
  sheet: {
    width: '100%',
    maxWidth: 540,
    alignSelf: 'center',
    padding: 20,
    gap: 14,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    backgroundColor: auth.surface,
  },
  handle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: auth.muted },
  sheetRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52 },
});
