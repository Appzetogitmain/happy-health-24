import React, { useState } from 'react';
import { colors, themed } from '@shared/theme';
import { BottomBar, Button, Field, Note, Section, T } from '@shared/components/ui';
import { LinkText } from '@shared/components/blocks';
import { useTx } from '@shared/i18n';
import { demoOnly, Screen } from '../components/Screen';
import { nextRoute, type ScreenProps } from '../navigation/routes';
import { useSession } from '../store/session';
import { isEmail } from '../utils/validate';

export function EmailLoginScreen({ navigation }: ScreenProps<'EmailLogin'>) {
  const tx = useTx();
  const { session, update } = useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [tried, setTried] = useState(false);
  const emailOk = isEmail(email.trim());
  const passwordOk = password.length >= 8;
  // Demo: any password passes and none is kept. The server checks it once the backend is connected.
  const submit = () => {
    setTried(true);
    if (emailOk && passwordOk) {
      update({ verified: true, phone: undefined });
      navigation.reset({ index: 0, routes: [{ name: nextRoute({ ...session, verified: true }) }] });
    }
  };
  return (
    <Screen
      title={tx('Log in with email')}
      background={colors.surface}
      footer={
        <BottomBar>
          <Button style={styles.fill} title={tx('Log in')} onPress={submit} />
        </BottomBar>
      }>
      <Section style={styles.form}>
        <Field
          required
          label={tx('Email')}
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          placeholder="name@example.com"
          error={tried && !emailOk ? tx('Check the email address') : undefined}
        />
        <Field
          required
          label={tx('Password')}
          value={password}
          onChangeText={setPassword}
          secureTextEntry={!show}
          autoCapitalize="none"
          autoComplete="password"
          error={tried && !passwordOk ? tx('At least 8 characters') : undefined}
        />
        <LinkText title={show ? tx('Hide password') : tx('Show password')} onPress={() => setShow(!show)} />
        <LinkText title={tx('Forgot password?')} onPress={() => demoOnly('password reset')} />
        <Note tone="warn" text={tx('Demo build: do not type a real password. Any 8 characters work.')} />
        <T size={12.5} color={colors.sub}>
          {tx('Living abroad? Use email to manage care for your family in India.')}
        </T>
      </Section>
    </Screen>
  );
}

const styles = themed(() => ({ fill: { flex: 1 }, form: { gap: 14 } }));
