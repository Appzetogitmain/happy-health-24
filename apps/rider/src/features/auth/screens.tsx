import React, { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import Eye from 'lucide-react-native/icons/eye';
import EyeOff from 'lucide-react-native/icons/eye-off';
import { HelpCircle, Lock, ShieldCheck } from '@shared/icons';
import { colors, radius, themed } from '@shared/theme';
import { useTx } from '@shared/i18n';
import { Button, CheckRow, Field, Note, Row, Section, T, Tag } from '@shared/components/ui';
import { Logo } from '@shared/components/Logo';
import { notify } from '@shared/components/Toast';
import { LanguageScreen, Screen } from '@core/kit';
import { roles } from '../../job-types/registry';
import {
  authenticateRider,
  getRememberedLoginId,
  requestPasswordReset,
  saveAuthToken,
  setRememberedLoginId,
  type RiderSession,
} from '../../lib/auth';
import { applyAuthenticatedSession, useStore } from '../../lib/store';

export function Language() {
  const { state, set } = useStore();
  return (
    <LanguageScreen
      value={state.language}
      onPick={language => {
        set(() => ({ language }));
        router.replace('/');
      }}
    />
  );
}

export function Login() {
  const { set } = useStore();
  const tx = useTx();

  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ tone: 'bad' | 'warn' | 'ok'; text: string } | null>(null);
  const [forgotMode, setForgotMode] = useState(false);
  const [resetSession, setResetSession] = useState<RiderSession | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  useEffect(() => {
    getRememberedLoginId().then(saved => {
      if (saved) setLoginId(saved);
    });
  }, []);

  const handleLogin = async () => {
    if (!loginId.trim() || !password) {
      setError({ tone: 'bad', text: tx('Enter your Partner-issued Login ID / Email and password.') });
      return;
    }
    setBusy(true);
    setError(null);
    const res = await authenticateRider(loginId, password);
    setBusy(false);

    if (!res.ok) {
      if (res.code === 'password_reset_required' && res.session) {
        setResetSession(res.session);
        setError({ tone: 'warn', text: tx(res.message) });
        return;
      }
      setError({
        tone: res.code === 'inactive' || res.code === 'suspended' ? 'warn' : 'bad',
        text: tx(res.message),
      });
      return;
    }

    await setRememberedLoginId(loginId, rememberMe);
    set(() => applyAuthenticatedSession(res.session, res.jobs));
    router.replace('/');
  };

  const handleForgotPassword = async () => {
    setBusy(true);
    const res = await requestPasswordReset(loginId);
    setBusy(false);
    setError({ tone: res.ok ? 'ok' : 'bad', text: tx(res.message) });
  };

  const handleCompleteReset = async () => {
    if (!resetSession) return;
    if (newPassword.length < 6) {
      setError({ tone: 'bad', text: tx('New password must be at least 6 characters.') });
      return;
    }
    if (newPassword !== confirmPassword) {
      setError({ tone: 'bad', text: tx('Passwords do not match.') });
      return;
    }
    const activeSession: RiderSession = { ...resetSession, accountStatus: 'active' };
    await saveAuthToken(activeSession.token);
    await setRememberedLoginId(activeSession.loginId, rememberMe);
    const jobs = roles[activeSession.assignedRole].jobs.filter(j => j.type === activeSession.assignedCategory);
    set(() => applyAuthenticatedSession(activeSession, jobs.length ? jobs : roles[activeSession.assignedRole].jobs));
    notify(tx('Password updated. Welcome!'));
    router.replace('/');
  };

  if (resetSession) {
    return (
      <Screen title={tx('Set New Password')} subtitle={resetSession.partnerName} root>
        <Section>
          <Row gap={10}>
            <Lock size={20} color={colors.primary} />
            <T size={18} weight={800}>
              {tx('Password Reset Required')}
            </T>
          </Row>
          <T size={13} color={colors.sub}>
            {tx('Your Partner created account {{id}} requires a new password before your first shift.', { id: resetSession.loginId })}
          </T>
          {error ? <Note tone={error.tone} text={error.text} /> : null}
          <Field label={tx('New Password')} required secureTextEntry value={newPassword} onChangeText={setNewPassword} />
          <Field label={tx('Confirm Password')} required secureTextEntry value={confirmPassword} onChangeText={setConfirmPassword} />
          <Button title={tx('Update & Continue')} onPress={handleCompleteReset} />
          <Button kind="outline" title={tx('Back to Login')} onPress={() => setResetSession(null)} />
        </Section>
      </Screen>
    );
  }

  return (
    <Screen title={tx('Happy Health 24 Rider')} root>
      <Section>
        <Row gap={12}>
          <Logo size={54} />
          <View style={styles.fill}>
            <T size={20} weight={800}>
              {tx('Rider Sign In')}
            </T>
            <Row gap={6}>
              <Tag text={tx('Partner-Provisioned Only')} tone="info" />
            </Row>
          </View>
        </Row>

        <Note
          tone="info"
          text={tx('Log in using the Login ID / Email and password issued by your Happy Health 24 Partner. Self-signup is disabled.')}
        />

        {error ? <Note tone={error.tone} text={error.text} /> : null}

        <Field
          label={tx('Email or Login ID')}
          required
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          placeholder={tx('e.g. RDR-PHARM-01 or rider@hh24.in')}
          value={loginId}
          onChangeText={setLoginId}
        />

        {!forgotMode ? (
          <>
            <View>
              <Field
                label={tx('Password')}
                required
                secureTextEntry={!showPassword}
                placeholder={tx('Enter Partner-issued password')}
                value={password}
                onChangeText={setPassword}
              />
              <Pressable
                onPress={() => setShowPassword(s => !s)}
                accessibilityRole="button"
                accessibilityLabel={showPassword ? tx('Hide password') : tx('Show password')}
                hitSlop={10}
                style={styles.eyeBtn}>
                {showPassword ? <EyeOff size={18} color={colors.sub} /> : <Eye size={18} color={colors.sub} />}
                <T size={12} weight={600} color={colors.link}>
                  {showPassword ? tx('Hide password') : tx('Show password')}
                </T>
              </Pressable>
            </View>

            <CheckRow
              title={tx('Remember Me')}
              subtitle={tx('Keep your Login ID saved securely on this device')}
              checked={rememberMe}
              onChange={setRememberMe}
            />

            <Button title={busy ? tx('Signing in...') : tx('Login')} disabled={busy} onPress={handleLogin} />
          </>
        ) : (
          <Row gap={10}>
            <Button kind="outline" title={tx('Back')} style={styles.fill} onPress={() => setForgotMode(false)} />
            <Button title={busy ? tx('Sending...') : tx('Request Reset')} style={styles.fill} disabled={busy} onPress={handleForgotPassword} />
          </Row>
        )}

        <Row gap={12} style={styles.linksRow}>
          <Pressable
            onPress={() => {
              setForgotMode(m => !m);
              setError(null);
            }}
            accessibilityRole="button"
            hitSlop={8}>
            <T size={13} weight={600} color={colors.link}>
              {forgotMode ? tx('Back to Login') : tx('Forgot Password?')}
            </T>
          </Pressable>
          <Pressable onPress={() => router.push('/support')} accessibilityRole="button" hitSlop={8}>
            <Row gap={5}>
              <HelpCircle size={15} color={colors.link} />
              <T size={13} weight={600} color={colors.link}>
                {tx('Contact Support')}
              </T>
            </Row>
          </Pressable>
        </Row>
      </Section>

      <Section>
        <Row gap={8}>
          <ShieldCheck size={17} color={colors.good} />
          <T size={12} color={colors.sub} style={styles.fill}>
            {tx('Your assigned service category, vehicle, and permissions are managed by your Partner.')}
          </T>
        </Row>
      </Section>
    </Screen>
  );
}

export function Otp() {
  return <Login />;
}

const styles = themed(() => ({
  fill: { flex: 1, minWidth: 0 },
  eyeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-end',
    gap: 5,
    marginTop: 6,
    paddingVertical: 2,
  },
  linksRow: {
    justifyContent: 'space-between',
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    borderRadius: radius.sm,
  },
}));
