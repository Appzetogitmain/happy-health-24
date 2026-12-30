import React, { useEffect, useState } from 'react';
import { Keyboard, Pressable } from 'react-native';
import { PageBar } from '@shared/components/PageBar';
import { useTranslation } from 'react-i18next';
import { colors, themed } from '@shared/theme';
import { Button, CodeInput, Header, Note, Page, Row, T } from '@shared/components/ui';
import { isUserApiConfigured, requestPatientOtp, UserApiError, verifyPatientOtp } from '../lib/api';
import { useSession } from '../store/session';
import { formatPhone } from '../utils/validate';
import { nextRoute, type ScreenProps } from '../navigation/routes';

const LENGTH = 6;
const WAIT = 30;

export function OtpScreen({ navigation, route }: ScreenProps<'Otp'>) {
  const { t } = useTranslation();
  const { session, update } = useSession();
  const [code, setCode] = useState('');
  const [challengeId, setChallengeId] = useState(route.params.challengeId);
  const [left, setLeft] = useState(WAIT);
  const [resent, setResent] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (left === 0) {
      return;
    }
    const timer = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(timer);
  }, [left]);

  const verify = async (submitted = code) => {
    Keyboard.dismiss();
    setError('');
    if (isUserApiConfigured()) {
      if (!challengeId) {
        setError('Verification session expired. Request a new code.');
        return;
      }
      setBusy(true);
      try {
        const res = await verifyPatientOtp(challengeId, submitted);
        update({ verified: true, authToken: res.session.token, accountId: res.account.id });
        navigation.reset({
          index: 0,
          routes: [{ name: nextRoute({ ...session, verified: true, authToken: res.session.token, accountId: res.account.id }) }],
        });
      } catch (err) {
        setError(err instanceof UserApiError ? err.message : 'Unable to verify code. Try again.');
      } finally {
        setBusy(false);
      }
      return;
    }
    // Demo fallback ONLY when EXPO_PUBLIC_API_URL is unset.
    update({ verified: true });
    navigation.reset({ index: 0, routes: [{ name: nextRoute({ ...session, verified: true }) }] });
  };

  // Checks by itself once the last digit is in, typed or filled from the SMS.
  const enter = (text: string) => {
    setCode(text);
    setError('');
    if (text.length === LENGTH && text !== code) {
      void verify(text);
    }
  };

  return (
    <Page
      background={colors.surface}
      contentStyle={styles.body}
      header={<Header title={t('otp.header')} onBack={() => navigation.goBack()} backLabel={t('common.back')} />}>
      <PageBar />
      <T size={20} weight={800} accessibilityRole="header">
        {t('otp.title')}
      </T>
      <Row gap={8}>
        <T size={13.5} color={colors.sub}>
          {t('otp.sentTo', { phone: `+91 ${formatPhone(route.params.phone)}` })}
        </T>
        <Pressable onPress={() => navigation.goBack()} hitSlop={12} accessibilityRole="button">
          <T weight={600} color={colors.link}>
            {t('otp.change')}
          </T>
        </Pressable>
      </Row>
      <CodeInput value={code} onChange={enter} length={LENGTH} label={t('otp.label')} autoFocus />
      {error ? (
        <T size={12.5} color={colors.bad} accessibilityLiveRegion="polite">
          {error}
        </T>
      ) : null}
      {left > 0 ? (
        <T color={colors.sub}>
          {resent ? `${t('otp.resent')}. ` : ''}
          {t('otp.resendIn', { seconds: String(left).padStart(2, '0') })}
        </T>
      ) : (
        <Pressable
          accessibilityRole="button"
          hitSlop={12}
          onPress={async () => {
            setError('');
            if (isUserApiConfigured()) {
              try {
                const res = await requestPatientOtp(route.params.phone);
                setChallengeId(res.challengeId);
              } catch (err) {
                setError(err instanceof UserApiError ? err.message : 'Could not resend code.');
                return;
              }
            }
            setResent(true);
            setLeft(WAIT);
            setCode('');
          }}>
          <T weight={600} color={colors.link}>
            {t('otp.resend')}
          </T>
        </Pressable>
      )}
      <Button title={t('otp.verify')} onPress={() => void verify()} disabled={code.length !== LENGTH || busy} />
      <Note text={t('otp.safety')} />
      {!isUserApiConfigured() ? <Note tone="warn" text={t('otp.demo')} /> : null}
    </Page>
  );
}

const styles = themed(() => ({ body: { paddingHorizontal: 20, paddingTop: 22, gap: 14 } }));
