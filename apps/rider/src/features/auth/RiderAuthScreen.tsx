import React, { useEffect, useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, {
  Easing,
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from './reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import Eye from 'lucide-react-native/icons/eye';
import EyeOff from 'lucide-react-native/icons/eye-off';
import Mail from 'lucide-react-native/icons/mail';
import { Check, CheckCircle2, Lock, ShieldCheck } from '@shared/icons';
import type { Job } from '../../job-types/types';
import {
  authenticateRider,
  getRememberedLoginId,
  requestPasswordReset,
  setRememberedLoginId,
  type RiderSession,
} from '../../lib/auth';
import { BottomRoadScene } from './BottomRoadScene';
import { TopWaveHeader } from './TopWaveHeader';
import { authCopy, riderAuthTheme, type AuthLocale, type FleetMode } from './theme';

export type RiderAuthPayload = {
  session: RiderSession;
  jobs: Job[];
  locale: AuthLocale;
};

export function RiderAuthScreen({
  initialLocale = 'en',
  onAuthenticated,
}: {
  initialLocale?: AuthLocale;
  onAuthenticated?: (payload: RiderAuthPayload) => void;
}) {
  const [locale, setLocale] = useState<AuthLocale>(initialLocale);
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [authData, setAuthData] = useState<{ session: RiderSession; jobs: Job[] } | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [demoMode, setDemoMode] = useState(true);
  const [fleetMode, setFleetMode] = useState<FleetMode>('both');
  const [reducedMotion, setReducedMotion] = useState(false);
  const [keyboardOpen, setKeyboardOpen] = useState(false);

  const copy = authCopy[locale];

  // Gentle pulse for Brand Cross + Heart
  const logoScale = useSharedValue(1);
  // Shake animation for invalid submit
  const formShake = useSharedValue(0);

  useEffect(() => {
    getRememberedLoginId().then(saved => {
      if (saved) setLoginId(saved);
    });
  }, []);

  useEffect(() => {
    const showSub = Keyboard.addListener('keyboardDidShow', () => setKeyboardOpen(true));
    const hideSub = Keyboard.addListener('keyboardDidHide', () => setKeyboardOpen(false));
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  useEffect(() => {
    if (reducedMotion) {
      logoScale.value = 1;
      return;
    }
    logoScale.value = withRepeat(
      withSequence(
        withTiming(1.06, { duration: 1100, easing: Easing.inOut(Easing.ease) }),
        withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      false,
    );
  }, [reducedMotion, logoScale]);

  const logoStyle = useAnimatedStyle(() => ({
    transform: [{ scale: logoScale.value }],
  }));

  const shakeStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: formShake.value }],
  }));

  const triggerShake = () => {
    formShake.value = withSequence(
      withTiming(-8, { duration: 50 }),
      withTiming(8, { duration: 50 }),
      withTiming(-6, { duration: 50 }),
      withTiming(6, { duration: 50 }),
      withTiming(0, { duration: 50 }),
    );
  };

  const handleSubmit = async () => {
    if (!loginId.trim() || !password) {
      setError(copy.invalidEmailOrPassword);
      setInfoMsg('');
      triggerShake();
      return;
    }
    setBusy(true);
    setError('');
    setInfoMsg('');
    const res = await authenticateRider(loginId, password);
    setBusy(false);

    if (!res.ok) {
      setError(res.message);
      triggerShake();
      return;
    }

    await setRememberedLoginId(loginId, rememberMe);
    setAuthData({ session: res.session, jobs: res.jobs });
  };

  const handleForgotPassword = async () => {
    setError('');
    const res = await requestPasswordReset(loginId);
    if (!res.ok) {
      setError(res.message);
      setInfoMsg('');
      triggerShake();
      return;
    }
    setInfoMsg(copy.resetSentTitle);
  };

  const handleReset = () => {
    setAuthData(null);
    setPassword('');
    setError('');
    setInfoMsg('');
  };

  if (authData) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <TopWaveHeader
          locale={locale}
          reducedMotion={reducedMotion}
          onToggleLocale={() => setLocale(l => (l === 'en' ? 'hi' : 'en'))}
          onOpenSettings={() => setSettingsOpen(true)}
        />
        <View style={styles.onlineCenter}>
          <Animated.View entering={FadeInDown.duration(350)} style={styles.onlineCard}>
            <View style={styles.onlineIconCircle}>
              <CheckCircle2 size={44} color={riderAuthTheme.goodGreen} />
            </View>
            <Text style={styles.onlineTitle}>{copy.onlineTitle}</Text>
            <Text style={styles.onlineSub}>{copy.onlineSubtitle}</Text>

            <View style={styles.onlineMetaBox}>
              <Text style={styles.onlineMetaLabel}>{authData.session.partnerName}</Text>
              <Text style={styles.onlineMetaValue}>
                {authData.session.name} · {authData.session.assignedCategory}
              </Text>
            </View>

            <Pressable
              onPress={() => onAuthenticated?.({ session: authData.session, jobs: authData.jobs, locale })}
              accessibilityRole="button"
              style={({ pressed }) => [styles.primaryCta, pressed && styles.pressed]}>
              <Text style={styles.primaryCtaText}>{copy.openDashboard}</Text>
            </Pressable>

            <Pressable onPress={handleReset} accessibilityRole="button" style={({ pressed }) => [styles.resetBtn, pressed && styles.pressed]}>
              <Text style={styles.resetBtnText}>{copy.logoutReset}</Text>
            </Pressable>
          </Animated.View>
        </View>
        <BottomRoadScene fleetMode={fleetMode} reducedMotion={reducedMotion} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {/* A. Top Zone */}
        <TopWaveHeader
          locale={locale}
          reducedMotion={reducedMotion}
          onToggleLocale={() => setLocale(l => (l === 'en' ? 'hi' : 'en'))}
          onOpenSettings={() => setSettingsOpen(true)}
        />

        {/* B. Middle Safe Zone */}
        <ScrollView
          style={styles.middleZone}
          contentContainerStyle={styles.middleContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          {/* Brand Header */}
          <View style={styles.brandBlock}>
            <Animated.View style={[styles.crossBadge, logoStyle]}>
              <Svg width={44} height={44} viewBox="0 0 48 48">
                <Path
                  d="M18 6a6 6 0 0 1 12 0v12h12a6 6 0 0 1 0 12H30v12a6 6 0 0 1-12 0V30H6a6 6 0 0 1 0-12h12z"
                  fill={riderAuthTheme.brandRed}
                />
                <Path
                  d="M24 31.5l-1.1-1C18.8 26.8 16 24.3 16 21.2a4.3 4.3 0 0 1 4.4-4.4c1.5 0 2.9.7 3.6 1.8.7-1.1 2.1-1.8 3.6-1.8a4.3 4.3 0 0 1 4.4 4.4c0 3.1-2.8 5.6-6.9 9.3l-1.1 1z"
                  fill={riderAuthTheme.white}
                />
              </Svg>
            </Animated.View>
            <Text style={styles.brandSubtitle}>{copy.brandSubtitle}</Text>
            <Text style={styles.heading}>{copy.welcomeBack}</Text>
            <Text style={styles.caption}>{copy.signInCaption}</Text>
          </View>

          {/* Email & Password Login Form */}
          <Animated.View style={[styles.formGroup, shakeStyle]}>
            <Text style={styles.fieldLabel}>{copy.emailLabel}</Text>
            <View style={[styles.inputCard, error && !loginId.trim() ? styles.inputError : null]}>
              <Mail size={18} color={riderAuthTheme.primaryTeal} />
              <TextInput
                value={loginId}
                onChangeText={v => {
                  setLoginId(v);
                  if (error) setError('');
                  if (infoMsg) setInfoMsg('');
                }}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                placeholder={copy.emailPlaceholder}
                placeholderTextColor={riderAuthTheme.placeholder}
                accessibilityLabel={copy.emailLabel}
                style={styles.textInput}
              />
            </View>

            <Text style={styles.fieldLabel}>{copy.passwordLabel}</Text>
            <View style={[styles.inputCard, error && !password ? styles.inputError : null]}>
              <Lock size={18} color={riderAuthTheme.primaryTeal} />
              <TextInput
                value={password}
                onChangeText={v => {
                  setPassword(v);
                  if (error) setError('');
                }}
                secureTextEntry={!showPassword}
                placeholder={copy.passwordPlaceholder}
                placeholderTextColor={riderAuthTheme.placeholder}
                accessibilityLabel={copy.passwordLabel}
                style={styles.textInput}
              />
              <Pressable
                onPress={() => setShowPassword(s => !s)}
                accessibilityRole="button"
                accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                hitSlop={10}>
                {showPassword ? <EyeOff size={18} color={riderAuthTheme.textSecondary} /> : <Eye size={18} color={riderAuthTheme.textSecondary} />}
              </Pressable>
            </View>

            <View style={styles.optionsRow}>
              <Pressable
                onPress={() => setRememberMe(r => !r)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: rememberMe }}
                style={styles.rememberRow}>
                <View style={[styles.checkBox, rememberMe && styles.checkBoxOn]}>
                  {rememberMe ? <Check size={12} color={riderAuthTheme.white} strokeWidth={3} /> : null}
                </View>
                <Text style={styles.rememberText}>{copy.rememberMe}</Text>
              </Pressable>

              <Pressable onPress={handleForgotPassword} accessibilityRole="button" hitSlop={8}>
                <Text style={styles.forgotText}>{copy.forgotPassword}</Text>
              </Pressable>
            </View>

            {error ? <Text style={styles.errorText}>{error}</Text> : null}
            {infoMsg ? <Text style={styles.infoText}>{infoMsg}</Text> : null}

            <Pressable
              onPress={handleSubmit}
              disabled={busy}
              accessibilityRole="button"
              style={({ pressed }) => [styles.primaryCta, pressed && styles.pressed]}>
              <Text style={styles.primaryCtaText}>{copy.loginBtn}</Text>
            </Pressable>
          </Animated.View>

          {/* Footer Trust Copy */}
          <View style={styles.trustBlock}>
            <View style={styles.trustRow}>
              <ShieldCheck size={15} color={riderAuthTheme.goodGreen} />
              <Text style={styles.trustBadgeText}>{copy.trustBadge}</Text>
            </View>
            <Text style={styles.termsText}>{copy.termsText}</Text>
          </View>
        </ScrollView>

        {/* C. Bottom Road Zone (hidden while typing so it stays out of the way) */}
        {!keyboardOpen ? <BottomRoadScene fleetMode={fleetMode} reducedMotion={reducedMotion} /> : null}
      </KeyboardAvoidingView>

      {/* Settings Bottom Sheet */}
      <Modal visible={settingsOpen} transparent animationType="slide" onRequestClose={() => setSettingsOpen(false)}>
        <View style={styles.sheetBackdrop}>
          <Pressable style={styles.flex} onPress={() => setSettingsOpen(false)} />
          <View style={styles.sheetCard}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>{copy.settingsTitle}</Text>

            <View style={styles.sheetRow}>
              <View style={styles.flex}>
                <Text style={styles.sheetLabel}>{copy.demoMode}</Text>
                <Text style={styles.sheetDesc}>{copy.demoModeDesc}</Text>
              </View>
              <Switch
                value={demoMode}
                onValueChange={setDemoMode}
                trackColor={{ true: riderAuthTheme.primaryTeal, false: '#CBD7DC' }}
              />
            </View>

            <View style={styles.sheetSection}>
              <Text style={styles.sheetLabel}>{copy.fleetMode}</Text>
              <View style={styles.fleetRow}>
                {(['scooter', 'ambulance', 'both'] as const).map(fm => {
                  const active = fleetMode === fm;
                  return (
                    <Pressable
                      key={fm}
                      onPress={() => setFleetMode(fm)}
                      accessibilityRole="button"
                      style={[styles.fleetPill, active && styles.fleetPillActive]}>
                      <Text style={[styles.fleetPillText, active && styles.fleetPillTextActive]}>{copy.fleetModes[fm]}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.sheetRow}>
              <View style={styles.flex}>
                <Text style={styles.sheetLabel}>{copy.reducedMotion}</Text>
                <Text style={styles.sheetDesc}>{copy.reducedMotionDesc}</Text>
              </View>
              <Switch
                value={reducedMotion}
                onValueChange={setReducedMotion}
                trackColor={{ true: riderAuthTheme.primaryTeal, false: '#CBD7DC' }}
              />
            </View>

            <Pressable onPress={() => setSettingsOpen(false)} accessibilityRole="button" style={styles.primaryCta}>
              <Text style={styles.primaryCtaText}>{copy.done}</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  safeArea: {
    flex: 1,
    backgroundColor: riderAuthTheme.surfaceCenter,
  },
  middleZone: {
    flex: 1,
    backgroundColor: riderAuthTheme.surfaceCenter,
  },
  middleContent: {
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 16,
    gap: 14,
  },
  brandBlock: {
    alignItems: 'center',
    gap: 4,
  },
  crossBadge: {
    width: 58,
    height: 58,
    borderRadius: 18,
    backgroundColor: riderAuthTheme.white,
    borderWidth: 1,
    borderColor: riderAuthTheme.cardBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
    ...riderAuthTheme.cardShadow,
  },
  brandSubtitle: {
    fontSize: 13,
    fontWeight: '700',
    color: riderAuthTheme.primaryTeal,
    letterSpacing: 0.3,
  },
  heading: {
    fontSize: 24,
    fontWeight: '800',
    color: riderAuthTheme.textPrimary,
  },
  caption: {
    fontSize: 13,
    color: riderAuthTheme.textSecondary,
    textAlign: 'center',
  },
  formGroup: {
    gap: 9,
  },
  fieldLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: riderAuthTheme.textPrimary,
  },
  inputCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: riderAuthTheme.cardBg,
    borderWidth: 1,
    borderColor: riderAuthTheme.cardBorder,
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 50,
    gap: 10,
    ...riderAuthTheme.cardShadow,
  },
  inputError: {
    borderColor: riderAuthTheme.errorRed,
  },
  textInput: {
    flex: 1,
    fontSize: 14.5,
    fontWeight: '600',
    color: riderAuthTheme.textPrimary,
  },
  optionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  rememberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  checkBox: {
    width: 18,
    height: 18,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: riderAuthTheme.primaryTeal,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: riderAuthTheme.white,
  },
  checkBoxOn: {
    backgroundColor: riderAuthTheme.primaryTeal,
  },
  rememberText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: riderAuthTheme.textSecondary,
  },
  forgotText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: riderAuthTheme.primaryTeal,
  },
  errorText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: riderAuthTheme.errorRed,
  },
  infoText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: riderAuthTheme.goodGreen,
  },
  primaryCta: {
    height: 50,
    borderRadius: 25,
    backgroundColor: riderAuthTheme.primaryTeal,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
    ...riderAuthTheme.cardShadow,
  },
  primaryCtaText: {
    fontSize: 15.5,
    fontWeight: '700',
    color: riderAuthTheme.white,
  },
  trustBlock: {
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  trustRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  trustBadgeText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: riderAuthTheme.goodGreen,
  },
  termsText: {
    fontSize: 11.5,
    color: riderAuthTheme.textSecondary,
    textAlign: 'center',
  },
  onlineCenter: {
    flex: 1,
    justifyContent: 'center',
    padding: 20,
    backgroundColor: riderAuthTheme.surfaceCenter,
  },
  onlineCard: {
    backgroundColor: riderAuthTheme.white,
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: riderAuthTheme.cardBorder,
    ...riderAuthTheme.cardShadow,
  },
  onlineIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: riderAuthTheme.goodTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  onlineTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: riderAuthTheme.textPrimary,
  },
  onlineSub: {
    fontSize: 13.5,
    color: riderAuthTheme.textSecondary,
    textAlign: 'center',
  },
  onlineMetaBox: {
    width: '100%',
    backgroundColor: riderAuthTheme.surfaceCenter,
    borderRadius: 14,
    padding: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: riderAuthTheme.cardBorder,
  },
  onlineMetaLabel: {
    fontSize: 11.5,
    color: riderAuthTheme.textSecondary,
  },
  onlineMetaValue: {
    fontSize: 15,
    fontWeight: '700',
    color: riderAuthTheme.primaryTeal,
    marginTop: 2,
  },
  resetBtn: {
    paddingVertical: 8,
  },
  resetBtnText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: riderAuthTheme.errorRed,
  },
  sheetBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 42, 51, 0.45)',
    justifyContent: 'flex-end',
  },
  sheetCard: {
    backgroundColor: riderAuthTheme.white,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    gap: 16,
  },
  sheetHandle: {
    alignSelf: 'center',
    width: 42,
    height: 4,
    borderRadius: 2,
    backgroundColor: riderAuthTheme.cardBorder,
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: riderAuthTheme.textPrimary,
  },
  sheetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  sheetSection: {
    gap: 8,
  },
  sheetLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: riderAuthTheme.textPrimary,
  },
  sheetDesc: {
    fontSize: 12,
    color: riderAuthTheme.textSecondary,
    marginTop: 2,
  },
  fleetRow: {
    flexDirection: 'row',
    gap: 8,
  },
  fleetPill: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: riderAuthTheme.segmentTrack,
    alignItems: 'center',
  },
  fleetPillActive: {
    backgroundColor: riderAuthTheme.primaryTeal,
  },
  fleetPillText: {
    fontSize: 13,
    fontWeight: '600',
    color: riderAuthTheme.textSecondary,
  },
  fleetPillTextActive: {
    color: riderAuthTheme.white,
  },
  pressed: { opacity: 0.84 },
});
