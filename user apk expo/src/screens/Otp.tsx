import React, { useEffect, useState } from 'react';
import { Keyboard, Pressable } from 'react-native';
import { PageBar } from '@shared/components/PageBar';
import { useTranslation } from 'react-i18next';
import { colors, themed } from '@shared/theme';
import { Button, CodeInput, Header, Note, Page, Row, T } from '@shared/components/ui';
import { useSession } from '../store/session';
import { formatPhone } from '../utils/validate';
import { nextRoute, type ScreenProps } from '../navigation/routes';

const LENGTH = 6;
const WAIT = 30;

export function OtpScreen({ navigation, route }: ScreenProps<'Otp'>) {
  const { t } = useTranslation();
  const { session, update } = useSession();
  const [code, setCode] = useState('');
  const [left, setLeft] = useState(WAIT);
  const [resent, setResent] = useState(false);

  useEffect(() => {
    if (left === 0) {
      return;
    }
    const timer = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(timer);
  }, [left]);

  // Demo: any 6 digits pass. The server checks the real code once the backend is connected.
  const verify = () => {
    Keyboard.dismiss();
    update({ verified: true });
    navigation.reset({ index: 0, routes: [{ name: nextRoute({ ...session, verified: true }) }] });
  };

  // Checks by itself once the last digit is in, typed or filled from the SMS.
  const enter = (text: string) => {
    setCode(text);
    if (text.length === LENGTH && text !== code) {
      verify();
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
      {left > 0 ? (
        <T color={colors.sub}>
          {resent ? `${t('otp.resent')}. ` : ''}
          {t('otp.resendIn', { seconds: String(left).padStart(2, '0') })}
        </T>
      ) : (
        <Pressable
          accessibilityRole="button"
          hitSlop={12}
          onPress={() => {
            setResent(true);
            setLeft(WAIT);
            setCode('');
          }}>
          <T weight={600} color={colors.link}>
            {t('otp.resend')}
          </T>
        </Pressable>
      )}
      <Button title={t('otp.verify')} onPress={verify} disabled={code.length !== LENGTH} />
      <Note text={t('otp.safety')} />
      <Note tone="warn" text={t('otp.demo')} />
    </Page>
  );
}

const styles = themed(() => ({ body: { paddingHorizontal: 20, paddingTop: 22, gap: 14 } }));
