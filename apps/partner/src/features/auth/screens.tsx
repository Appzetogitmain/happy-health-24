import React, { useEffect, useMemo, useState } from 'react';
import { FlatList, Keyboard, KeyboardAvoidingView, Pressable, ScrollView, TextInput, View } from 'react-native';
import { router, useCanGoBack, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { isTranslated, languages, setLanguage, useTx, type LanguageCode } from '@shared/i18n';
import { colors, font, radius, space, themed } from '@shared/theme';
import { Logo } from '@shared/components/Logo';
import { PageBar } from '@shared/components/PageBar';
import { BottomBar, Button, CodeInput, Header, Note, Page, Row, Section, T, Tag, Toggle } from '@shared/components/ui';
import { IconBox } from '@shared/components/blocks';
import { notify } from '@shared/components/Toast';
import { cleanPhone, isPhone } from '@core/rules';
import { ArrowRight, Check, Fingerprint, KeyRound, Languages, Phone, Search, ShieldCheck } from '../../components/icons';
import { DemoBanner, formatPhoneDisplay, PartnerScreen } from '../../components/PartnerUI';
import { M3Button } from '../../components/MD3';
import { md3, md3Elevation, md3Shape, md3Space } from '../../theme/md3';
import { useStore } from '../../lib/store';

// ---------------------------------------------------------------- language

export function Language() {
  const tx = useTx();
  const insets = useSafeAreaInsets();
  const canGoBack = useCanGoBack();
  const { state, set } = useStore();
  const [picked, setPicked] = useState<LanguageCode>(state.language ?? 'en');
  const [text, setText] = useState('');

  const shown = useMemo(() => {
    const q = text.trim().toLowerCase();
    return languages.filter(l => !q || l.english.toLowerCase().includes(q) || l.name.toLowerCase().includes(q));
  }, [text]);

  const current = languages.find(l => l.code === picked) ?? languages[0];

  return (
    <View style={styles.bgPage}>
      <PageBar />
      <View style={[styles.langTop, { paddingTop: insets.top + 18 }]}>
        <T size={20} weight={800} accessibilityRole="header">
          {tx('Choose your language')}
        </T>
        <T color={colors.sub}>{tx('22 Indian languages and English')}</T>
        <Row style={styles.searchBox}>
          <Search size={17} color={colors.sub} />
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder={tx('Search language')}
            accessibilityLabel={tx('Search language')}
            placeholderTextColor={colors.sub}
            style={styles.searchInput}
          />
        </Row>
      </View>

      <FlatList
        style={styles.fill}
        data={shown}
        numColumns={2}
        keyExtractor={l => l.code}
        columnWrapperStyle={styles.columns}
        contentContainerStyle={styles.langList}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          <T color={colors.sub} style={styles.emptySearch}>
            {tx('No language matches "{{text}}"', { text })}
          </T>
        }
        renderItem={({ item }) => {
          const on = item.code === picked;
          return (
            <Pressable
              onPress={() => {
                setPicked(item.code);
                setLanguage(item.code);
              }}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              accessibilityLabel={`${item.name}, ${item.english}`}
              style={({ pressed }) => [styles.tile, on && styles.tileOn, pressed && styles.pressed]}>
              <View style={styles.fill}>
                <T size={16} weight={600} style={styles.native}>
                  {item.name}
                </T>
                <T size={12} color={colors.sub}>
                  {item.english}
                </T>
              </View>
              {on ? <Check size={18} color={colors.link} strokeWidth={3} /> : null}
            </Pressable>
          );
        }}
      />

      {isTranslated(picked) ? null : (
        <Note
          style={styles.langNote}
          tone="warn"
          text={tx('{{language}} is still being translated and shows English for now.', { language: current.english })}
        />
      )}

      <BottomBar>
        {canGoBack && state.language ? (
          <Button kind="outline" title={tx('Back')} onPress={() => router.back()} />
        ) : null}
        <Button
          title={tx('Continue')}
          style={styles.fill}
          onPress={() => {
            set(() => ({ language: picked }));
            if (canGoBack && state.language) {
              router.back();
            } else {
              router.replace('/');
            }
          }}
        />
      </BottomBar>
    </View>
  );
}

// ---------------------------------------------------------------- login

export function Login() {
  const tx = useTx();
  const insets = useSafeAreaInsets();
  const { state } = useStore();
  const [phone, setPhone] = useState('');
  const [focused, setFocused] = useState(false);
  const [tried, setTried] = useState(false);
  const valid = isPhone(phone);
  const bad = tried && !valid;
  const langCode = (state.language ?? 'en').toUpperCase();

  const submit = () => {
    setTried(true);
    if (valid) {
      Keyboard.dismiss();
      router.push({ pathname: '/otp', params: { phone } });
    }
  };

  return (
    <KeyboardAvoidingView style={styles.authCanvas} behavior="padding">
      <PageBar />
      <View style={[styles.topLangRow, { paddingTop: Math.max(insets.top, 12) + 6 }]}>
        <Pressable
          onPress={() => router.push('/language')}
          accessibilityRole="button"
          accessibilityLabel={tx('Choose language')}
          style={({ pressed }) => [styles.langPill, pressed && styles.pressed]}>
          <Languages size={14} color={md3.onSurfaceVariant} strokeWidth={2} />
          <T size={12} weight={600} color={md3.onSurface}>
            {langCode}
          </T>
        </Pressable>
      </View>

      <View
        style={[
          styles.authFixed,
          { paddingBottom: Math.max(insets.bottom, 16) },
        ]}>
        <View style={[styles.authLimit, styles.authCentered]}>
          {/* Centered brand header */}
          <View style={styles.brandCenter}>
            <Logo size={54} />
            <T size={13} weight={600} color={md3.primary}>
              {tx('Happy Health 24 Partner')}
            </T>
            <T size={28} weight={700} color={md3.onSurface} style={styles.heroHeading} accessibilityRole="header">
              {tx('Welcome back')}
            </T>
            <T size={14} color={md3.onSurfaceVariant} style={styles.centerText}>
              {tx('Sign in with your mobile number')}
            </T>
          </View>

          {/* Soft pill switcher */}
          <View style={styles.authToggle} accessibilityRole="radiogroup" accessibilityLabel={tx('Account mode')}>
            <Pressable
              accessibilityRole="radio"
              accessibilityState={{ checked: true }}
              accessibilityLabel={tx('Sign in')}
              style={[styles.authTab, styles.authTabActive]}>
              <T size={14} weight={600} color={md3.onSurface}>
                {tx('Sign in')}
              </T>
            </Pressable>
            <Pressable
              onPress={() => router.replace('/business')}
              accessibilityRole="radio"
              accessibilityState={{ checked: false }}
              accessibilityLabel={tx('Register')}
              style={styles.authTab}>
              <T size={14} weight={500} color={md3.onSurfaceVariant}>
                {tx('Register')}
              </T>
            </Pressable>
          </View>

          {/* Clean soft-filled mobile input */}
          <View style={styles.inputGroup}>
            <View
              style={[
                styles.phoneBox,
                focused && styles.phoneBoxFocus,
                bad && styles.phoneBoxError,
              ]}>
              <Row gap={6} style={styles.countryPrefix}>
                <Phone size={16} color={focused ? md3.primary : md3.onSurfaceVariant} strokeWidth={2} />
                <T size={15.5} weight={600} color={md3.onSurface}>
                  +91
                </T>
              </Row>
              <View style={styles.prefixDivider} />
              <TextInput
                value={formatPhoneDisplay(phone)}
                onChangeText={v => setPhone(cleanPhone(v))}
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)}
                onSubmitEditing={submit}
                keyboardType="phone-pad"
                autoComplete="tel"
                textContentType="telephoneNumber"
                returnKeyType="done"
                placeholder="98250 55512"
                placeholderTextColor={md3.outline}
                accessibilityLabel={tx('Mobile number')}
                maxFontSizeMultiplier={1.4}
                style={styles.numberInput}
              />
              {valid ? <Check size={18} color={colors.good} strokeWidth={2.5} /> : null}
            </View>
            {bad ? (
              <T size={12.5} color={md3.error} accessibilityLiveRegion="polite">
                {tx('Enter a valid 10-digit mobile number')}
              </T>
            ) : null}

            <M3Button
              icon={ArrowRight}
              title={tx('Get code')}
              onPress={submit}
              style={styles.primaryCta}
            />
          </View>

          <View style={styles.authFooter}>
            <Row gap={6} style={styles.centerRow}>
              <ShieldCheck size={15} color={colors.good} strokeWidth={2} />
              <T size={12.5} color={md3.onSurfaceVariant}>
                {tx('Secure OTP login · Demo mode')}
              </T>
            </Row>
            <T size={12} color={md3.onSurfaceVariant} style={styles.terms}>
              {tx('By continuing, you agree to Partner Terms & Privacy Policy.')}
            </T>
          </View>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

// ---------------------------------------------------------------- otp

const OTP_LENGTH = 6;
const RESEND_SECONDS = 30;

export function Otp() {
  const { phone = '' } = useLocalSearchParams<{ phone: string }>();
  const { set } = useStore();
  const tx = useTx();
  const [code, setCode] = useState('');
  const [left, setLeft] = useState(RESEND_SECONDS);
  const [resent, setResent] = useState(false);

  useEffect(() => {
    if (left === 0) {
      return;
    }
    const timer = setTimeout(() => setLeft(s => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [left]);

  const verify = () => {
    Keyboard.dismiss();
    set(() => ({ phone, verified: true }));
    router.replace('/');
  };

  return (
    <Page
      background={md3.surfaceContainerLowest}
      contentStyle={styles.otpScroll}
      header={<Header title="" onBack={() => router.back()} backLabel={tx('Back')} />}>
      <PageBar />
      <View style={[styles.authLimit, styles.otpStack]}>
        <View style={styles.otpIconBadge}>
          <KeyRound size={24} color={md3.onPrimaryContainer} strokeWidth={2} />
        </View>

        <View style={styles.authTitleBlock}>
          <T size={26} weight={700} color={md3.onSurface} style={styles.heroHeading} accessibilityRole="header">
            {tx('Verify your number')}
          </T>
          <Row gap={6}>
            <T size={14} color={md3.onSurfaceVariant}>
              {`+91 ${formatPhoneDisplay(phone)}`}
            </T>
            <Pressable onPress={() => router.back()} hitSlop={10} accessibilityRole="button">
              <T size={14} weight={600} color={md3.primary}>
                {tx('Change')}
              </T>
            </Pressable>
          </Row>
        </View>

        <CodeInput value={code} onChange={setCode} length={OTP_LENGTH} label={tx('Verification code')} autoFocus />

        <M3Button
          icon={Check}
          title={tx('Verify')}
          disabled={code.length !== OTP_LENGTH}
          onPress={verify}
        />

        <Row style={styles.centerRow}>
          {left > 0 ? (
            <T size={13} color={md3.onSurfaceVariant}>
              {resent ? `${tx('Code sent')} · ` : ''}
              {tx('Resend in 00:{{seconds}}', { seconds: String(left).padStart(2, '0') })}
            </T>
          ) : (
            <Pressable
              accessibilityRole="button"
              hitSlop={10}
              onPress={() => {
                setResent(true);
                setLeft(RESEND_SECONDS);
                setCode('');
              }}>
              <T size={13.5} weight={600} color={md3.primary}>
                {tx('Resend code')}
              </T>
            </Pressable>
          )}
        </Row>

        <View style={styles.demoChip}>
          <T size={12} weight={500} color={md3.onSurfaceVariant}>
            {tx('Demo · any 6 digits work')}
          </T>
        </View>
      </View>
    </Page>
  );
}

// ---------------------------------------------------------------- quick unlock PIN & biometric

export function PinSetup() {
  const { state, set } = useStore();
  const tx = useTx();
  const [pin, setPin] = useState(state.appPin ?? '');

  return (
    <PartnerScreen title={tx('App PIN and biometrics')}>
      <Section style={styles.formGap}>
        <Row gap={12}>
          <IconBox icon={KeyRound} tone={state.appPin ? 'ok' : 'info'} box={44} />
          <View style={styles.fill}>
            <T size={15} weight={700}>
              {tx('4-digit quick unlock')}
            </T>
            <T size={12} color={colors.sub}>
              {tx('Use a PIN to reopen the Partner dashboard without requesting an OTP every time.')}
            </T>
          </View>
          <Tag tone={state.appPin ? 'ok' : 'plain'} text={state.appPin ? tx('Enabled') : tx('Not set')} />
        </Row>
        <CodeInput value={pin} onChange={setPin} length={4} label={tx('4-digit app PIN')} />
        <Row gap={8}>
          <Button
            title={tx('Save PIN')}
            disabled={pin.length !== 4}
            style={styles.fill}
            onPress={() => {
              set(() => ({ appPin: pin }));
              notify(tx('4-digit app PIN saved'));
            }}
          />
          {state.appPin ? (
            <Button
              kind="softDanger"
              title={tx('Clear')}
              onPress={() => {
                set(() => ({ appPin: undefined }));
                setPin('');
                notify(tx('App PIN removed'));
              }}
            />
          ) : null}
        </Row>
      </Section>

      <Section style={styles.formGap}>
        <Row gap={12}>
          <IconBox icon={Fingerprint} box={42} />
          <View style={styles.fill}>
            <T size={14} weight={700}>
              {tx('Fingerprint or Face unlock')}
            </T>
            <T size={12} color={colors.sub}>
              {tx('Recommended on personal phones used by the partner owner.')}
            </T>
          </View>
          <Toggle
            label={tx('Fingerprint or Face unlock')}
            on={!!state.biometricOn}
            onChange={biometricOn => set(() => ({ biometricOn }))}
          />
        </Row>
        <Note text={tx('Demo build: biometric prompt connects with the live native build.')} />
      </Section>
    </PartnerScreen>
  );
}

const styles = themed(() => ({
  fill: { flex: 1, minWidth: 0 },
  pressed: { opacity: 0.78 },
  bgPage: { flex: 1, backgroundColor: colors.bg },
  surfacePage: { flex: 1, backgroundColor: colors.surface },
  authLimit: { width: '100%', maxWidth: 540, alignSelf: 'center' },
  langTop: {
    backgroundColor: colors.surface,
    paddingHorizontal: space.gutter,
    paddingBottom: 12,
    gap: 3,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  searchBox: {
    marginTop: 10,
    borderWidth: 1,
    borderColor: colors.control,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    paddingHorizontal: 12,
    backgroundColor: colors.bg,
  },
  searchInput: { flex: 1, minHeight: 44, fontFamily: font[400], fontSize: 14, color: colors.ink, padding: 0 },
  langList: { padding: space.gutter, gap: 9 },
  columns: { gap: 9 },
  emptySearch: { textAlign: 'center', paddingVertical: 24 },
  tile: {
    flex: 1,
    maxWidth: '50%',
    minHeight: 62,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1.5,
    borderColor: colors.line,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    backgroundColor: colors.surface,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  tileOn: { borderColor: colors.primary, backgroundColor: colors.tint },
  native: { lineHeight: 27 },
  langNote: { marginHorizontal: space.gutter, marginBottom: 10 },
  hero: { backgroundColor: colors.deep, paddingHorizontal: 20, paddingBottom: 24 },
  authCanvas: { flex: 1, backgroundColor: md3.surfaceContainerLowest },
  topLangRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingHorizontal: md3Space.lg,
    paddingBottom: 4,
  },
  authFixed: { flex: 1, justifyContent: 'center', paddingHorizontal: md3Space.lg },
  authCentered: { gap: md3Space.lg },
  brandCenter: { alignItems: 'center', gap: 6 },
  centerText: { textAlign: 'center' },
  langPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: md3Shape.full,
    borderCurve: 'continuous',
    backgroundColor: md3.surfaceContainerLow,
  },
  authHeroText: { gap: 4, marginTop: md3Space.xs },
  heroHeading: { letterSpacing: -0.4 },
  authToggle: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: md3Shape.full,
    borderCurve: 'continuous',
    backgroundColor: md3.surfaceContainer,
  },
  authTab: {
    flex: 1,
    minHeight: 42,
    borderRadius: md3Shape.full,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  authTabActive: {
    backgroundColor: md3.surfaceContainerLowest,
    ...md3Elevation.level1,
  },
  inputGroup: { gap: md3Space.sm + 2 },
  phoneBox: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 56,
    borderRadius: md3Shape.large,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: 'transparent',
    backgroundColor: md3.surfaceContainerLow,
    paddingHorizontal: md3Space.md,
    gap: md3Space.xs + 2,
  },
  phoneBoxFocus: { borderWidth: 1.5, borderColor: md3.primary, backgroundColor: md3.surfaceContainerLowest },
  phoneBoxError: { borderWidth: 1.5, borderColor: md3.error, backgroundColor: md3.surfaceContainerLowest },
  countryPrefix: { alignItems: 'center' },
  prefixDivider: { width: 1, height: 22, backgroundColor: md3.outlineVariant },
  numberInput: {
    flex: 1,
    minHeight: 48,
    fontFamily: font[600],
    fontSize: 18,
    color: md3.onSurface,
    padding: 0,
  },
  primaryCta: { marginTop: 4 },
  switchPrompt: { justifyContent: 'center', paddingTop: 4 },
  authFooter: { gap: 8, paddingTop: md3Space.lg },
  centerRow: { justifyContent: 'center' },
  terms: { textAlign: 'center' },
  otpScroll: { paddingHorizontal: md3Space.lg, paddingTop: md3Space.md, flexGrow: 1 },
  otpStack: { gap: md3Space.lg },
  otpIconBadge: {
    width: 52,
    height: 52,
    borderRadius: md3Shape.large,
    borderCurve: 'continuous',
    backgroundColor: md3.primaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  authTitleBlock: { gap: 6 },
  demoChip: {
    alignSelf: 'center',
    paddingHorizontal: md3Space.sm + 2,
    paddingVertical: 6,
    borderRadius: md3Shape.full,
    borderCurve: 'continuous',
    backgroundColor: md3.surfaceContainerLow,
  },
  formGap: { gap: 12 },
}));
