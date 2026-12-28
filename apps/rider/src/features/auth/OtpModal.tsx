import React, { useEffect, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming } from './reanimated';
import { ShieldCheck, X } from '@shared/icons';
import { authCopy, riderAuthTheme, type AuthLocale } from './theme';

export function OtpModal({
  visible,
  phoneFormatted,
  locale,
  demoMode,
  onClose,
  onVerified,
}: {
  visible: boolean;
  phoneFormatted: string;
  locale: AuthLocale;
  demoMode: boolean;
  onClose: () => void;
  onVerified: () => void;
}) {
  const copy = authCopy[locale];
  const [digits, setDigits] = useState(['', '', '', '']);
  const [timer, setTimer] = useState(30);
  const [error, setError] = useState('');
  const refs = useRef<(React.ComponentRef<typeof TextInput> | null)[]>([null, null, null, null]);
  const shakeX = useSharedValue(0);

  useEffect(() => {
    if (!visible) return;
    setDigits(['', '', '', '']);
    setTimer(30);
    setError('');
    const focusTimer = setTimeout(() => refs.current[0]?.focus(), 180);
    return () => clearTimeout(focusTimer);
  }, [visible]);

  useEffect(() => {
    if (!visible || timer <= 0) return;
    const id = setInterval(() => setTimer(t => (t > 0 ? t - 1 : 0)), 1000);
    return () => clearInterval(id);
  }, [visible, timer]);

  const shakeStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: shakeX.value }],
  }));

  const triggerShake = () => {
    shakeX.value = withSequence(
      withTiming(-8, { duration: 55 }),
      withTiming(8, { duration: 55 }),
      withTiming(-6, { duration: 55 }),
      withTiming(6, { duration: 55 }),
      withTiming(0, { duration: 55 }),
    );
  };

  const handleDigitChange = (index: number, raw: string) => {
    const clean = raw.replace(/\D/g, '');
    setError('');

    // Paste support for 4-digit OTP
    if (clean.length > 1) {
      const pasted = clean.slice(0, 4).split('');
      const next = [pasted[0] ?? '', pasted[1] ?? '', pasted[2] ?? '', pasted[3] ?? ''];
      setDigits(next);
      const focusIdx = Math.min(clean.length, 4) - 1;
      refs.current[focusIdx]?.focus();
      return;
    }

    const next = [...digits];
    next[index] = clean;
    setDigits(next);
    if (clean && index < 3) {
      refs.current[index + 1]?.focus();
    }
  };

  const handleKeyPress = (index: number, key: string) => {
    if (key === 'Backspace' && !digits[index] && index > 0) {
      const next = [...digits];
      next[index - 1] = '';
      setDigits(next);
      refs.current[index - 1]?.focus();
    }
  };

  const handleVerify = (overrideCode?: string) => {
    const code = overrideCode ?? digits.join('');
    if (code.length < 4 || (demoMode && code !== '1234')) {
      setError(copy.invalidOtp);
      triggerShake();
      return;
    }
    onVerified();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.headerRow}>
            <View style={styles.shieldBadge}>
              <ShieldCheck size={20} color={riderAuthTheme.primaryTeal} />
            </View>
            <View style={styles.fill}>
              <Text style={styles.title}>{copy.otpTitle}</Text>
              <Text style={styles.subtitle}>
                {copy.otpSubtitle} {phoneFormatted}
              </Text>
            </View>
            <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel={copy.cancel} hitSlop={10}>
              <X size={20} color={riderAuthTheme.textSecondary} />
            </Pressable>
          </View>

          <Animated.View style={[styles.otpRow, shakeStyle]}>
            {digits.map((digit, i) => (
              <TextInput
                key={i}
                ref={el => {
                  refs.current[i] = el;
                }}
                value={digit}
                onChangeText={v => handleDigitChange(i, v)}
                onKeyPress={e => handleKeyPress(i, e.nativeEvent.key)}
                keyboardType="number-pad"
                maxLength={4}
                textContentType="oneTimeCode"
                accessibilityLabel={`OTP digit ${i + 1}`}
                style={[styles.otpBox, digit ? styles.otpBoxFilled : null, error ? styles.otpBoxError : null]}
              />
            ))}
          </Animated.View>

          {error ? <Text style={styles.errorText}>{error}</Text> : null}

          {demoMode ? (
            <Pressable
              onPress={() => {
                setDigits(['1', '2', '3', '4']);
                setError('');
              }}
              accessibilityRole="button"
              style={({ pressed }) => [styles.demoPill, pressed && styles.pressed]}>
              <Text style={styles.demoPillText}>{copy.useDemoOtp}</Text>
            </Pressable>
          ) : null}

          <Pressable
            onPress={() => handleVerify()}
            accessibilityRole="button"
            style={({ pressed }) => [styles.verifyBtn, pressed && styles.pressed]}>
            <Text style={styles.verifyBtnText}>{copy.verifyOtp}</Text>
          </Pressable>

          <View style={styles.resendRow}>
            {timer > 0 ? (
              <Text style={styles.timerText}>
                {copy.resendIn} {timer}s
              </Text>
            ) : (
              <Pressable onPress={() => setTimer(30)} accessibilityRole="button">
                <Text style={styles.resendLink}>{copy.resendNow}</Text>
              </Pressable>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 42, 51, 0.55)',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    backgroundColor: riderAuthTheme.cardBg,
    borderRadius: 24,
    padding: 20,
    gap: 16,
    borderWidth: 1,
    borderColor: riderAuthTheme.cardBorder,
    ...riderAuthTheme.cardShadow,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  shieldBadge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: riderAuthTheme.segmentTrack,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: riderAuthTheme.textPrimary,
  },
  subtitle: {
    fontSize: 12.5,
    color: riderAuthTheme.textSecondary,
    marginTop: 2,
  },
  otpRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 4,
  },
  otpBox: {
    flex: 1,
    height: 54,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: riderAuthTheme.cardBorder,
    backgroundColor: riderAuthTheme.surfaceCenter,
    textAlign: 'center',
    fontSize: 22,
    fontWeight: '800',
    color: riderAuthTheme.textPrimary,
  },
  otpBoxFilled: {
    borderColor: riderAuthTheme.primaryTeal,
    backgroundColor: riderAuthTheme.white,
  },
  otpBoxError: {
    borderColor: riderAuthTheme.errorRed,
  },
  errorText: {
    fontSize: 12.5,
    color: riderAuthTheme.errorRed,
    fontWeight: '600',
    textAlign: 'center',
  },
  demoPill: {
    alignSelf: 'center',
    backgroundColor: riderAuthTheme.segmentTrack,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: riderAuthTheme.cardBorder,
  },
  demoPillText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: riderAuthTheme.primaryTeal,
  },
  verifyBtn: {
    height: 50,
    borderRadius: 25,
    backgroundColor: riderAuthTheme.primaryTeal,
    alignItems: 'center',
    justifyContent: 'center',
  },
  verifyBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: riderAuthTheme.white,
  },
  resendRow: {
    alignItems: 'center',
  },
  timerText: {
    fontSize: 12.5,
    color: riderAuthTheme.textSecondary,
  },
  resendLink: {
    fontSize: 13,
    fontWeight: '700',
    color: riderAuthTheme.primaryTeal,
  },
  pressed: { opacity: 0.85 },
});
