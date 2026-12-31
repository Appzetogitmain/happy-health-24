import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useTx } from '@shared/i18n';
import { font } from '@shared/theme';
import { T } from '@shared/components/ui';
import { formatPhoneDisplay } from '../../components/PartnerUI';
import { Check } from '../../components/icons';
import { LOGIN_CHECKS } from '../../config/loginChecks';
import { ErrorText, PrimaryButton } from './AuthParts';
import { useShake } from './motion';
import { auth, DEMO_OTP, softShadow } from './theme';

const RESEND_SECONDS = 30;
const EMPTY = Array.from(DEMO_OTP, () => '');

export function OtpStep({
  phone,
  demo,
  still,
  challengeId,
  onBack,
  onResend,
  onVerified,
}: {
  phone: string;
  demo: boolean;
  still: boolean;
  challengeId?: string;
  onBack: () => void;
  onResend?: () => Promise<string | void>;
  onVerified: (code: string) => void | Promise<void>;
}) {
  const tx = useTx();
  const [digits, setDigits] = useState(EMPTY);
  const [error, setError] = useState('');
  const [focused, setFocused] = useState(0);
  const [left, setLeft] = useState(RESEND_SECONDS);
  const boxes = useRef<(React.ComponentRef<typeof TextInput> | null)[]>([]);
  const { style: shakeStyle, shake } = useShake(still);

  useEffect(() => {
    if (left === 0) {
      return;
    }
    const timer = setTimeout(() => setLeft(s => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [left]);

  const verify = async (code: string) => {
    if (challengeId) {
      if (code.length < EMPTY.length) {
        shake();
        setError(tx('Enter the 6-digit code'));
        return;
      }
      try {
        await onVerified(code);
      } catch (err) {
        shake();
        setError(err instanceof Error ? err.message : tx('That code is not correct. Try again.'));
        setDigits(EMPTY);
        boxes.current[0]?.focus();
      }
      return;
    }
    if (!LOGIN_CHECKS || code === DEMO_OTP) {
      await onVerified(code);
      return;
    }
    shake();
    if (code.length < EMPTY.length) {
      setError(tx('Enter the 6-digit code'));
      return;
    }
    setError(tx('That code is not correct. Try again.'));
    setDigits(EMPTY);
    boxes.current[0]?.focus();
  };

  /** Puts digits in from box `at`, moves on, and checks the code once every box is full. */
  const fill = (at: number, typed: string) => {
    const next = digits.map((d, i) => typed[i - at] ?? d);
    setDigits(next);
    setError('');
    if (next.every(Boolean)) {
      verify(next.join(''));
    } else {
      boxes.current[Math.min(at + typed.length, EMPTY.length - 1)]?.focus();
    }
  };

  const change = (i: number, text: string) => {
    const typed = text.replace(/\D/g, '');
    const old = digits[i]!;
    if (!typed) {
      setDigits(digits.map((d, n) => (n === i ? '' : d)));
    } else if (old && typed.length === 2) {
      // Typing in a full box replaces its digit.
      fill(i, typed.replace(old, ''));
    } else {
      // A pasted or SMS-filled code always starts at the first box.
      fill(typed.length >= EMPTY.length ? 0 : i, typed);
    }
  };

  return (
    <View style={styles.stack}>
      <View style={styles.head}>
        <T size={26} weight={700} color={auth.text} accessibilityRole="header">
          {tx('Verify your number')}
        </T>
        <View style={styles.line}>
          <T size={14} color={auth.textSecondary}>
            {`+91 ${formatPhoneDisplay(phone)}`}
          </T>
          <Pressable onPress={onBack} hitSlop={14} accessibilityRole="button" accessibilityLabel={tx('Change number')}>
            <T size={14} weight={700} color={auth.teal}>
              {tx('Change')}
            </T>
          </Pressable>
        </View>
      </View>

      <Animated.View style={[styles.boxes, shakeStyle]}>
        {digits.map((digit, i) => (
          <TextInput
            key={i}
            ref={box => {
              boxes.current[i] = box;
            }}
            value={digit}
            onChangeText={text => change(i, text)}
            onKeyPress={e => {
              if (e.nativeEvent.key === 'Backspace' && !digit && i > 0) {
                setDigits(digits.map((d, n) => (n === i - 1 ? '' : d)));
                boxes.current[i - 1]?.focus();
              }
            }}
            onFocus={() => setFocused(i)}
            autoFocus={i === 0}
            selectTextOnFocus
            keyboardType="number-pad"
            autoComplete={i === 0 ? 'sms-otp' : 'off'}
            textContentType={i === 0 ? 'oneTimeCode' : 'none'}
            maxFontSizeMultiplier={1.2}
            accessibilityLabel={tx('Code digit {{n}} of 6', { n: i + 1 })}
            style={[styles.box, !!digit && styles.boxFull, !!error && styles.boxBad, focused === i && styles.boxFull]}
          />
        ))}
      </Animated.View>
      <ErrorText text={error} center />

      <PrimaryButton title={tx('Verify')} icon={Check} onPress={() => verify(digits.join(''))} />

      <View style={styles.line}>
        {left > 0 ? (
          <T size={13.5} color={auth.textSecondary}>
            {tx('Resend in 00:{{seconds}}', { seconds: String(left).padStart(2, '0') })}
          </T>
        ) : (
          <Pressable
            hitSlop={14}
            accessibilityRole="button"
            onPress={async () => {
              if (onResend) {
                try {
                  await onResend();
                } catch (err) {
                  setError(err instanceof Error ? err.message : tx('Could not resend code.'));
                  return;
                }
              }
              setDigits(EMPTY);
              setError('');
              setLeft(RESEND_SECONDS);
              boxes.current[0]?.focus();
            }}>
            <T size={14} weight={700} color={auth.teal}>
              {tx('Resend code')}
            </T>
          </Pressable>
        )}
      </View>

      {demo ? (
        <Pressable onPress={() => fill(0, DEMO_OTP)} accessibilityRole="button" style={styles.chip}>
          <T size={13} weight={600} color={auth.teal}>
            {tx('Demo OTP: {{code}}', { code: DEMO_OTP })}
          </T>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 18 },
  head: { alignItems: 'center', gap: 6 },
  line: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8 },
  boxes: { flexDirection: 'row', justifyContent: 'center', gap: 8 },
  box: {
    width: 44,
    height: 56,
    padding: 0,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: auth.border,
    backgroundColor: auth.surface,
    textAlign: 'center',
    fontFamily: font[700],
    fontSize: 24,
    color: auth.text,
    outlineWidth: 0,
    ...softShadow,
  },
  boxFull: { borderColor: auth.teal },
  boxBad: { borderColor: auth.error },
  chip: {
    alignSelf: 'center',
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 18,
    borderRadius: 22,
    backgroundColor: auth.track,
  },
});
