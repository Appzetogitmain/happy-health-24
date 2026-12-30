import React, { useState } from 'react';
import { KeyboardAvoidingView, ScrollView, StatusBar, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { colors, font, radius, themed } from '@shared/theme';
import { useTx } from '@shared/i18n';
import { Logo } from '@shared/components/Logo';
import { Button, Note, Row, T } from '@shared/components/ui';
import { isUserApiConfigured, requestPatientOtp, UserApiError } from '../lib/api';
import { useSession } from '../store/session';
import { cleanPhone, formatPhone, isPhone } from '../utils/validate';
import type { ScreenProps } from '../navigation/routes';

export function LoginScreen({ navigation }: ScreenProps<'Login'>) {
  const { t } = useTranslation();
  const tx = useTx();
  const insets = useSafeAreaInsets();
  const { session, update } = useSession();
  const [phone, setPhone] = useState(session.phone ?? '');
  const [tried, setTried] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [apiError, setApiError] = useState('');
  const bad = tried && !isPhone(phone);

  const submit = async () => {
    setTried(true);
    setApiError('');
    if (!isPhone(phone)) {
      return;
    }
    if (isUserApiConfigured()) {
      setSubmitting(true);
      try {
        const { challengeId } = await requestPatientOtp(phone);
        update({ phone });
        navigation.navigate('Otp', { phone, challengeId });
      } catch (err) {
        setApiError(err instanceof UserApiError ? err.message : tx('Unable to send code. Check your connection.'));
      } finally {
        setSubmitting(false);
      }
      return;
    }
    update({ phone });
    navigation.navigate('Otp', { phone });
  };

  return (
    <KeyboardAvoidingView style={styles.page} behavior="padding">
      <StatusBar barStyle="light-content" />
      <View style={[styles.top, { paddingTop: insets.top + 22 }]}>
        <Row>
          <Logo size={46} />
          <View style={styles.flex}>
            <T size={19} weight={800} color={colors.white}>
              Happy Health 24
            </T>
            <T color={colors.onDeep}>{t('login.subtitle')}</T>
          </View>
        </Row>
      </View>
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <T size={20} weight={800} accessibilityRole="header">
          {t('login.title')}
        </T>
        <T color={colors.sub}>{t('login.text')}</T>
        <Row gap={8} style={styles.numberRow}>
          <View style={styles.country}>
            <T size={15} weight={600}>
              +91
            </T>
          </View>
          <TextInput
            value={formatPhone(phone)}
            onChangeText={v => setPhone(cleanPhone(v))}
            onSubmitEditing={submit}
            keyboardType="phone-pad"
            autoComplete="tel"
            textContentType="telephoneNumber"
            returnKeyType="done"
            placeholder="98250 55512"
            placeholderTextColor={colors.field}
            accessibilityLabel={t('login.number')}
            maxFontSizeMultiplier={1.4}
            style={[styles.number, bad && styles.numberBad]}
          />
        </Row>
        {bad ? (
          <T size={12} color={colors.bad} accessibilityLiveRegion="polite">
            {t('login.invalid')}
          </T>
        ) : null}
        {apiError ? (
          <T size={12} color={colors.bad} accessibilityLiveRegion="polite">
            {apiError}
          </T>
        ) : null}
        <Button title={t('login.getCode')} onPress={submit} disabled={submitting} style={styles.button} />
        <Row style={styles.or}>
          <View style={styles.rule} />
          <T size={12.5} color={colors.sub}>
            {tx('or')}
          </T>
          <View style={styles.rule} />
        </Row>
        <Button kind="outline" title={tx('Use email and password')} onPress={() => navigation.navigate('EmailLogin')} />
        <View style={styles.flex} />
        <Note tone="warn" text={t('common.demo')} />
        <T size={12} color={colors.sub} style={[styles.terms, { marginBottom: insets.bottom + 14 }]}>
          {t('login.terms')}
        </T>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = themed(() => ({
  page: { flex: 1, backgroundColor: colors.surface },
  flex: { flex: 1, minWidth: 0 },
  top: { backgroundColor: colors.deep, paddingHorizontal: 20, paddingBottom: 24 },
  body: { flexGrow: 1, paddingHorizontal: 20, paddingTop: 24, gap: 6 },
  numberRow: { marginTop: 12 },
  country: {
    minHeight: 50,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: colors.field,
    borderRadius: radius.md,
  },
  number: {
    flex: 1,
    minHeight: 50,
    borderWidth: 1.5,
    borderColor: colors.primary,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 8,
    fontFamily: font[600],
    fontSize: 18,
    color: colors.ink,
  },
  numberBad: { borderColor: colors.red },
  button: { marginTop: 8 },
  or: { marginVertical: 6 },
  rule: { flex: 1, height: 1, backgroundColor: colors.line },
  terms: { textAlign: 'center', marginTop: 12 },
}));
