import React, { useEffect, useState } from 'react';
import { BackHandler, Keyboard, KeyboardAvoidingView, Pressable, StatusBar, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  FadeInDown,
  FadeOut,
  LinearTransition,
  SlideInLeft,
  SlideInRight,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { router } from 'expo-router';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Settings from 'lucide-react-native/icons/settings';
import { useTx } from '@shared/i18n';
import { T } from '@shared/components/ui';
import { PartnerLogo } from '../../components/PartnerLogo';
import {
  createEnrollmentApi,
  createOrgBranchApi,
  createProviderOrgApi,
  fetchOrgBranchesApi,
  fetchOrgEnrollmentsApi,
  fetchPartnerOrgsApi,
  isMobileApiConfigured,
  logoutMobileSession,
  MobileApiError,
  requestOtpChallenge,
  verifyOtpSession,
} from '@core/api';
import { cleanPhone, isPhone } from '@core/rules';
import { formatPhoneDisplay } from '../../components/PartnerUI';
import { ArrowRight, Building2, CircleAlert, CircleX, Clock4, Eye, EyeOff, Lock, MapPin, Phone, ShieldCheck, User } from '../../components/icons';
import { LOGIN_CHECKS, SAMPLE_PARTNER } from '../../config/loginChecks';
import { initial, useStore } from '../../lib/store';
import { enrolledCategoryIds } from '../../lib/serviceDocs';
import { AnimatedWaves } from './AnimatedWaves';
import { AuthField, ErrorText, PrimaryButton, SettingsSheet } from './AuthParts';
import { useLoop, useShake } from './motion';
import { OtpStep } from './OtpStep';
import { ServicesTicker } from './ServicesTicker';
import { auth, softShadow } from './theme';
import './hindi';

type Mode = 'signin' | 'register';
type Step = 'form' | 'otp';
type AuthNotice = { tone: 'info' | 'pending' | 'error'; title?: string; message: string };

const PENDING_NOTICE: AuthNotice = {
  tone: 'pending',
  title: 'Request under review',
  message: 'Your partner request is under review by our admin team. You can sign in once approved.',
};

const SUSPENDED_NOTICE: AuthNotice = {
  tone: 'error',
  title: 'Account rejected or suspended',
  message: 'Your partner account has been rejected or suspended. Please contact support.',
};

function noticeForAuthError(err: MobileApiError): AuthNotice {
  const reason =
    err.details && typeof err.details === 'object' && 'reason' in err.details
      ? String((err.details as { reason?: unknown }).reason ?? '')
      : '';
  const msg = err.message.toLowerCase();
  if (reason === 'PARTNER_PENDING_APPROVAL' || (err.status === 403 && /pending|under review|approval/.test(msg))) {
    return PENDING_NOTICE;
  }
  if (reason === 'PARTNER_SUSPENDED' || (err.status === 403 && /suspend|reject/.test(msg))) {
    return SUSPENDED_NOTICE;
  }
  return { tone: err.status === 403 ? 'error' : 'info', message: err.message };
}
/** The details the Partner app has always asked for when registering. */
const BLANK = { name: '', owner: '', city: 'VADODARA', address: '', pincode: '' };

function PulsingLogo({ still, size }: { still: boolean; size: number }) {
  const loop = useLoop(900, still, { yoyo: true });
  const style = useAnimatedStyle(() => ({ transform: [{ scale: 1 + 0.07 * loop.value }] }));
  return (
    <Animated.View style={style}>
      <PartnerLogo size={size} />
    </Animated.View>
  );
}

function Segments({ mode, onChange, still }: { mode: Mode; onChange: (mode: Mode) => void; still: boolean }) {
  const tx = useTx();
  const [track, setTrack] = useState(0);
  const at = useSharedValue(mode === 'signin' ? 0 : 1);
  const half = Math.max(0, (track - 8) / 2);
  useEffect(() => {
    at.value = withTiming(mode === 'signin' ? 0 : 1, { duration: still ? 0 : 240 });
  }, [at, mode, still]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: at.value * half }] }));
  const tab = (value: Mode, title: string) => (
    <Pressable
      onPress={() => onChange(value)}
      accessibilityRole="radio"
      accessibilityState={{ checked: mode === value }}
      accessibilityLabel={title}
      style={styles.tab}>
      <T size={14.5} weight={600} color={mode === value ? auth.teal : auth.textSecondary}>
        {title}
      </T>
    </Pressable>
  );
  return (
    <View
      style={styles.track}
      onLayout={e => setTrack(e.nativeEvent.layout.width)}
      accessibilityRole="radiogroup"
      accessibilityLabel={tx('Account mode')}>
      <Animated.View style={[styles.slider, { width: half }, style]} />
      {tab('signin', tx('Sign in'))}
      {tab('register', tx('Register'))}
    </View>
  );
}

/**
 * The page never scrolls. If the content is still taller than the room left (keyboard open,
 * very small phone, large text) it is drawn slightly smaller so nothing is cut off.
 */
function FitToRoom({ children }: { children: React.ReactNode }) {
  const [room, setRoom] = useState(0);
  const [content, setContent] = useState(0);
  const scale = room && content > room ? room / content : 1;
  return (
    <Pressable
      accessible={false}
      onPress={Keyboard.dismiss}
      onLayout={e => setRoom(e.nativeEvent.layout.height)}
      style={styles.room}>
      <View onLayout={e => setContent(e.nativeEvent.layout.height)} style={[styles.content, { transform: [{ scale }] }]}>
        {children}
      </View>
    </Pressable>
  );
}

function useKeyboardOpen() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const subs = [
      Keyboard.addListener('keyboardDidShow', () => setOpen(true)),
      Keyboard.addListener('keyboardDidHide', () => setOpen(false)),
    ];
    return () => subs.forEach(s => s.remove());
  }, []);
  return open;
}

/**
 * Sign in: number, code, dashboard. A number that is not registered goes to Register first.
 * Until there is a server, "registered" means the one account saved on this phone.
 */
export function UserAuthScreen() {
  const tx = useTx();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const typing = useKeyboardOpen();
  const { state, set } = useStore();
  const phoneStill = useReducedMotion();

  const [reduced, setReduced] = useState(phoneStill);
  const [demo, setDemo] = useState(true);
  const [sheet, setSheet] = useState(false);
  const [step, setStep] = useState<Step>('form');
  const [challengeId, setChallengeId] = useState<string | undefined>(undefined);
  const [returned, setReturned] = useState(false);

  const [mode, setMode] = useState<Mode>('signin');
  const [notice, setNotice] = useState<AuthNotice | null>(null);
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [form, setForm] = useState(BLANK);
  const [selectedServices, setSelectedServices] = useState<Array<'doctor' | 'pharmacy' | 'laboratory' | 'ambulance'>>(['doctor']);
  const [tried, setTried] = useState(false);
  const { style: shakeStyle, shake } = useShake(reduced);

  const registering = mode === 'register';
  const hindi = state.language === 'hi';
  const bad = {
    phone: !isPhone(phone),
    password: registering && password.length < 6,
    name: registering && !form.name.trim(),
    owner: registering && !form.owner.trim(),
    pincode: registering && !/^\d{6}$/.test(form.pincode),
    address: registering && !form.address.trim(),
  };

  const field = (key: 'name' | 'owner' | 'city' | 'address') => (text: string) =>
    setForm(now => ({ ...now, [key]: text.toUpperCase() }));

  // One message at a time keeps the form short. Every wrong field still gets a red edge.
  const messages: [boolean, string][] = [
    [bad.phone, tx('Enter a valid 10-digit mobile number')],
    [bad.password, tx('Password needs at least 6 characters')],
    [bad.name, tx('Enter your business or clinic name')],
    [bad.owner, tx('Enter the owner or doctor name')],
    [bad.pincode, tx('Enter a 6-digit pincode')],
    [bad.address, tx('Enter your full address')],
  ];
  const error = tried ? messages.find(([wrong]) => wrong)?.[1] : undefined;

  const backToForm = () => {
    setReturned(true);
    setStep('form');
  };

  useEffect(() => {
    if (step !== 'otp') {
      return;
    }
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      backToForm();
      return true;
    });
    return () => sub.remove();
  }, [step]);

  const switchTo = (next: Mode, why: AuthNotice | string | null = null) => {
    setMode(next);
    setNotice(typeof why === 'string' ? (why ? { tone: 'info', message: why } : null) : why);
    setTried(false);
  };

  const submit = async () => {
    if (isMobileApiConfigured()) {
      setTried(true);
      if (bad.phone || (registering && Object.values(bad).some(Boolean))) {
        shake();
        return;
      }
      try {
        const res = await requestOtpChallenge('partner', phone, mode);
        setChallengeId(res.challengeId);
        setNotice(null);
        Keyboard.dismiss();
        setStep('otp');
      } catch (err) {
        if (err instanceof MobileApiError) {
          if (err.status === 404 && !registering) {
            switchTo('register', err.message);
            return;
          }
          if (err.status === 409 && registering) {
            switchTo('signin', err.message);
            return;
          }
          const nextNotice = noticeForAuthError(err);
          if (err.status === 403 && registering) {
            switchTo('signin', nextNotice);
            return;
          }
          setNotice(nextNotice);
        } else {
          setNotice({ tone: 'error', message: 'Unable to send code. Check your connection.' });
        }
      }
      return;
    }
    if (!LOGIN_CHECKS) {
      Keyboard.dismiss();
      setStep('otp');
      return;
    }
    setTried(true);
    if (bad.phone) {
      shake();
      return;
    }
    const registered = !!state.business && state.phone === phone;
    if (!registering && !registered) {
      switchTo('register', 'This number is not registered. Please register first.');
      return;
    }
    if (registering && registered) {
      switchTo('signin', 'This number is already registered. Please sign in.');
      return;
    }
    if (Object.values(bad).some(Boolean)) {
      shake();
      return;
    }
    Keyboard.dismiss();
    setStep('otp');
  };

  const openDashboard = async (code: string) => {
    let authToken: string | undefined;
    let accountId: string | undefined;
    let accountDisplayName = '';
    let accountPhone: string | null = null;
    if (isMobileApiConfigured()) {
      if (!challengeId) {
        throw new Error('Verification session expired. Request a new code.');
      }
      try {
        const res = await verifyOtpSession(challengeId, code);
        authToken = res.session.token;
        accountId = res.account.id;
        accountDisplayName = res.account.displayName ?? '';
        accountPhone = res.account.phone ?? null;
      } catch (err) {
        if (err instanceof MobileApiError && err.status === 403) {
          setStep('form');
          switchTo('signin', noticeForAuthError(err));
          return;
        }
        throw err;
      }
    }
    Keyboard.dismiss();
    const sample = SAMPLE_PARTNER.business;
    const business = {
      name: form.name || sample.name,
      owner: form.owner || sample.owner,
      city: form.city || sample.city,
      address: form.address || sample.address,
      pincode: form.pincode || sample.pincode,
    };
    const isServer = isMobileApiConfigured();
    let organizationId: string | undefined;
    let activeBranchId: string | undefined;
    let hydratedCategories: ReturnType<typeof enrolledCategoryIds> | undefined;
    let hydratedOrg:
      | { name: string; owner: string; city: string; address: string; pincode: string; phone: string | null; approved: boolean }
      | undefined;
    if (isServer && authToken) {
      if (registering) {
        const org = await createProviderOrgApi(authToken, business.name, business.name, business.owner);
        organizationId = org.id;
        try {
          const branch = await createOrgBranchApi(authToken, org.id, {
            name: `${business.name} - Main`,
            city: business.city || 'Vadodara',
            state: 'Gujarat',
            postalCode: business.pincode || '390007',
            addressLine: business.address || business.city || 'Vadodara',
            serviceAreas: [business.pincode || '390007'],
          });
          activeBranchId = branch.id;
          const cats = selectedServices.length > 0 ? selectedServices : (['doctor'] as const);
          for (const cat of cats) {
            await createEnrollmentApi(authToken, org.id, { branchId: branch.id, category: cat }).catch(() => {});
          }
        } catch {
          // Partner can finish creating branches/enrollments once approved.
        }
        // Revoke the temporary onboarding session; partner cannot sign in until approved.
        await logoutMobileSession(authToken).catch(() => {});
        setStep('form');
        switchTo('signin', {
          tone: 'pending',
          title: 'Registration submitted',
          message: 'Your partner request is under review by our admin team. You can sign in once approved.',
        });
        return;
      } else {
        // Hydrate existing org on sign-in, or bootstrap one if local business details exist.
        const orgs = await fetchPartnerOrgsApi(authToken);
        const first = orgs.items[0];
        if (first) {
          if (first.status !== 'active') {
            await logoutMobileSession(authToken).catch(() => {});
            setStep('form');
            switchTo('signin', first.status === 'draft' ? PENDING_NOTICE : SUSPENDED_NOTICE);
            return;
          }
          organizationId = first.id;
          const [branches, enrollmentsRes] = await Promise.all([
            fetchOrgBranchesApi(authToken, first.id).catch(() => ({ items: [] })),
            fetchOrgEnrollmentsApi(authToken, first.id).catch(() => ({ items: [] })),
          ]);
          const mainBranch = branches.items[0];
          if (mainBranch) {
            activeBranchId = mainBranch.id;
          }
          const enrolled = enrolledCategoryIds(enrollmentsRes.items);
          if (enrolled.length > 0) {
            hydratedCategories = enrolled;
          }
          hydratedOrg = {
            name: first.displayName || first.legalName,
            owner: (first.ownerName ?? '').trim() || accountDisplayName.trim(),
            city: mainBranch?.city ?? '',
            address: mainBranch?.addressLine ?? '',
            pincode: mainBranch?.postalCode ?? '',
            phone: first.ownerPhone ?? accountPhone,
            approved: true,
          };
        } else {
          // Never auto-create an org or sign in using stale local business details.
          await logoutMobileSession(authToken).catch(() => {});
          setStep('form');
          switchTo('register', 'No partner account is registered with this number. Please register first.');
          return;
        }
      }
    }
    set(now =>
      registering
        ? {
            // A new account starts clean and keeps only how the app looks.
            ...initial,
            language: now.language,
            theme: now.theme,
            contrast: now.contrast,
            textScale: now.textScale,
            phone: isServer ? phone || now.phone : phone || SAMPLE_PARTNER.phone,
            verified: true,
            authToken,
            accountId,
            organizationId,
            ...(activeBranchId ? { activeBranchId } : {}),
            selectedCategories: selectedServices.length > 0 ? selectedServices : ['doctor'],
            category: selectedServices[0] ?? 'doctor',
            // Server mode NEVER auto-approves on registration (fixes A10).
            approved: !isServer,
            business: { ...business, photo: '', photos: [], mapPin: [195, 150] },
          }
        : {
            verified: true,
            authToken,
            accountId,
            organizationId: isServer ? organizationId : (organizationId ?? now.organizationId),
            ...(activeBranchId ? { activeBranchId } : {}),
            ...(isServer && hydratedCategories
              ? {
                  selectedCategories: hydratedCategories,
                  category: hydratedCategories.includes(now.category as (typeof hydratedCategories)[number])
                    ? now.category
                    : hydratedCategories[0],
                }
              : {}),
            role: 'owner',
            phone: isServer ? phone || hydratedOrg?.phone || accountPhone || '' : now.phone ?? (phone || SAMPLE_PARTNER.phone),
            business: isServer
              ? hydratedOrg
                ? {
                    name: hydratedOrg.name,
                    owner: hydratedOrg.owner,
                    city: hydratedOrg.city,
                    address: hydratedOrg.address,
                    pincode: hydratedOrg.pincode,
                    photo: now.accountId === accountId ? now.business?.photo ?? '' : '',
                    photos: now.accountId === accountId ? now.business?.photos ?? [] : [],
                    mapPin: now.accountId === accountId ? now.business?.mapPin ?? [195, 150] : [195, 150],
                  }
                : undefined
              : now.business ?? sample,
            approved: isServer ? (hydratedOrg ? hydratedOrg.approved : now.approved) : true,
          },
    );
    router.replace('/');
  };

  // Sizes that let the whole page fit without scrolling. Register has more fields, so it gets tighter sooner.
  const usable = height - insets.top - insets.bottom;
  const tall = usable >= 860;
  const middle = usable >= 700;
  const roomy = usable >= (registering ? 950 : 680);
  const inline = registering && !tall; // logo beside the title
  const fieldHeight = roomy ? 54 : !registering || tall ? 50 : middle ? 46 : 44;
  const gap = roomy ? 18 : middle ? 14 : 10;
  // While typing the decoration shrinks, so the form keeps the room.
  const topHeight = insets.top + (typing ? 56 : tall ? 130 : middle ? 92 : 78);
  const bottomHeight = insets.bottom + (tall ? 96 : middle ? 60 : 44);
  const expand = reduced ? undefined : LinearTransition.duration(240);

  return (
    <KeyboardAvoidingView style={styles.canvas} behavior="padding">
      <StatusBar barStyle="light-content" />
      <View>
        <AnimatedWaves edge="top" height={topHeight} paused={reduced} />
        <View style={[styles.topBar, { top: insets.top + 8 }]}>
          <Pressable
            onPress={() => setSheet(true)}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={tx('Settings')}
            style={({ pressed }) => [styles.fab, pressed && styles.pressed]}>
            <Settings size={21} color={auth.surface} strokeWidth={2} />
          </Pressable>
          <Pressable
            onPress={() => set(() => ({ language: hindi ? 'en' : 'hi' }))}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={hindi ? 'Switch to English' : 'हिन्दी में बदलें'}
            style={({ pressed }) => [styles.langPill, pressed && styles.pressed]}>
            {['EN', 'HI'].map(code => {
              const on = (code === 'HI') === hindi;
              return (
                <View key={code} style={[styles.lang, on && styles.langOn]}>
                  <T size={12} weight={700} color={on ? auth.surface : auth.teal}>
                    {code}
                  </T>
                </View>
              );
            })}
          </Pressable>
        </View>
      </View>

      <SafeAreaView edges={['left', 'right']} style={styles.fill}>
        <FitToRoom>
          <Animated.View
            key={step}
            entering={reduced || (step === 'form' && !returned) ? undefined : (step === 'form' ? SlideInLeft : SlideInRight).duration(280)}
            style={[styles.limit, { gap }]}>
            {step === 'otp' ? (
              <OtpStep
                phone={phone}
                demo={!isMobileApiConfigured() && demo}
                still={reduced}
                challengeId={isMobileApiConfigured() ? challengeId : undefined}
                onBack={backToForm}
                onResend={
                  isMobileApiConfigured()
                    ? async () => {
                        const res = await requestOtpChallenge('partner', phone, mode);
                        setChallengeId(res.challengeId);
                        return res.challengeId;
                      }
                    : undefined
                }
                onVerified={openDashboard}
              />
            ) : (
              <>
                {typing ? null : (
                  <View style={[styles.brand, inline && styles.brandInline]}>
                    <PulsingLogo still={reduced} size={roomy ? 54 : inline ? 32 : 44} />
                    {inline ? null : (
                      <T size={13.5} weight={600} color={auth.teal}>
                        {tx('Happy Health 24 Partner')}
                      </T>
                    )}
                    <T size={roomy ? 27 : inline ? 21 : 24} weight={700} color={auth.text} style={styles.center} accessibilityRole="header">
                      {registering ? tx('Create your account') : tx('Welcome back')}
                    </T>
                    {inline ? null : (
                      <T size={14} color={auth.textSecondary} style={styles.center}>
                        {registering ? tx('Register with your mobile number') : tx('Sign in with your mobile number')}
                      </T>
                    )}
                  </View>
                )}

                {typing && registering ? null : (
                  <Segments
                    mode={mode}
                    still={reduced}
                    onChange={next => switchTo(next)}
                  />
                )}

                {notice ? (
                  <View
                    style={[
                      styles.notice,
                      notice.tone === 'pending' && styles.noticePending,
                      notice.tone === 'error' && styles.noticeError,
                    ]}
                    accessibilityRole="alert"
                    accessibilityLiveRegion="assertive">
                    <View style={styles.noticeRow}>
                      {notice.tone === 'pending' ? (
                        <Clock4 size={18} color="#B45309" strokeWidth={2.2} />
                      ) : notice.tone === 'error' ? (
                        <CircleX size={18} color="#B91C1C" strokeWidth={2.2} />
                      ) : (
                        <CircleAlert size={18} color={auth.teal} strokeWidth={2.2} />
                      )}
                      <View style={styles.noticeBody}>
                        {notice.title ? (
                          <T
                            size={13.5}
                            weight={700}
                            color={
                              notice.tone === 'pending'
                                ? '#92400E'
                                : notice.tone === 'error'
                                  ? '#991B1B'
                                  : auth.text
                            }>
                            {tx(notice.title)}
                          </T>
                        ) : null}
                        <T
                          size={12.5}
                          weight={500}
                          color={
                            notice.tone === 'pending'
                              ? '#92400E'
                              : notice.tone === 'error'
                                ? '#991B1B'
                                : auth.text
                          }>
                          {tx(notice.message)}
                        </T>
                      </View>
                    </View>
                  </View>
                ) : null}

                <Animated.View style={[styles.form, shakeStyle]}>
                  <AuthField
                    label={tx('Mobile number')}
                    height={fieldHeight}
                    icon={Phone}
                    prefix="+91"
                    placeholder="98250 55512"
                    bad={tried && bad.phone}
                    value={formatPhoneDisplay(phone)}
                    onChangeText={text => setPhone(cleanPhone(text))}
                    keyboardType="phone-pad"
                    autoComplete="tel"
                    textContentType="telephoneNumber"
                    returnKeyType="done"
                    onSubmitEditing={registering ? undefined : submit}
                  />
                  {registering ? (
                    <Animated.View
                      entering={reduced ? undefined : FadeInDown.duration(260)}
                      exiting={reduced ? undefined : FadeOut.duration(120)}
                      style={styles.form}>
                      <AuthField
                        label={tx('Password')}
                        placeholder={tx('Password (min 6 chars)')}
                        height={fieldHeight}
                        icon={Lock}
                        bad={tried && bad.password}
                        value={password}
                        onChangeText={setPassword}
                        autoCapitalize="none"
                        autoCorrect={false}
                        secureTextEntry={!showPassword}
                        trailing={
                          <Pressable
                            onPress={() => setShowPassword(shown => !shown)}
                            hitSlop={12}
                            accessibilityRole="button"
                            accessibilityLabel={showPassword ? tx('Hide password') : tx('Show password')}>
                            {showPassword ? <EyeOff size={18} color={auth.textSecondary} /> : <Eye size={18} color={auth.textSecondary} />}
                          </Pressable>
                        }
                      />
                      <AuthField
                        label={tx('Business or clinic name')}
                        height={fieldHeight}
                        icon={Building2}
                        bad={tried && bad.name}
                        value={form.name}
                        onChangeText={field('name')}
                        autoCapitalize="characters"
                      />
                      <AuthField
                        label={tx('Owner or doctor name')}
                        height={fieldHeight}
                        icon={User}
                        bad={tried && bad.owner}
                        value={form.owner}
                        onChangeText={field('owner')}
                        autoCapitalize="characters"
                      />
                      <View style={styles.pair}>
                        <View style={styles.fill}>
                          <AuthField
                            label={tx('City')}
                            height={fieldHeight}
                            value={form.city}
                            onChangeText={field('city')}
                            autoCapitalize="characters"
                          />
                        </View>
                        <View style={styles.fill}>
                          <AuthField
                            label={tx('Pincode')}
                            height={fieldHeight}
                            bad={tried && bad.pincode}
                            value={form.pincode}
                            onChangeText={text => setForm(now => ({ ...now, pincode: text.replace(/\D/g, '') }))}
                            keyboardType="number-pad"
                            maxLength={6}
                          />
                        </View>
                      </View>
                      <AuthField
                        label={tx('Full address')}
                        height={fieldHeight}
                        icon={MapPin}
                        bad={tried && bad.address}
                        value={form.address}
                        onChangeText={field('address')}
                        autoCapitalize="characters"
                      />
                      <View style={styles.servicesRow}>
                        {(['doctor', 'pharmacy', 'laboratory', 'ambulance'] as const).map(cat => {
                          const on = selectedServices.includes(cat);
                          return (
                            <Pressable
                              key={cat}
                              onPress={() =>
                                setSelectedServices(prev =>
                                  prev.includes(cat)
                                    ? prev.length > 1
                                      ? prev.filter(x => x !== cat)
                                      : prev
                                    : [...prev, cat],
                                )
                              }
                              accessibilityRole="checkbox"
                              accessibilityState={{ checked: on }}
                              style={[styles.servicePill, on && styles.servicePillOn]}>
                              <T size={11.5} weight={700} color={on ? auth.surface : auth.teal}>
                                {cat.toUpperCase()}
                              </T>
                            </Pressable>
                          );
                        })}
                      </View>
                    </Animated.View>
                  ) : null}
                  <ErrorText text={error} />
                </Animated.View>

                <Animated.View layout={expand} style={styles.form}>
                  <PrimaryButton
                    title={registering ? tx('Create account') : tx('Get code')}
                    icon={ArrowRight}
                    height={fieldHeight}
                    onPress={submit}
                  />
                  {typing ? null : (
                    <>
                      <View style={styles.trust}>
                        <ShieldCheck size={16} color={auth.shield} strokeWidth={2} />
                        <T size={12.5} weight={500} color={auth.textSecondary}>
                          {demo ? tx('Secure OTP login · Demo mode') : tx('Secure OTP login')}
                        </T>
                      </View>
                      <T size={12} color={auth.textSecondary} style={styles.center}>
                        {tx('By continuing, you agree to Terms & Privacy Policy.')}
                      </T>
                    </>
                  )}
                </Animated.View>
              </>
            )}
          </Animated.View>
        </FitToRoom>
      </SafeAreaView>

      {typing ? null : (
        <>
          <ServicesTicker paused={reduced} />
          <AnimatedWaves edge="bottom" height={bottomHeight} paused={reduced} />
        </>
      )}

      <SettingsSheet
        visible={sheet}
        onClose={() => setSheet(false)}
        still={reduced}
        motion={{ on: reduced, onChange: setReduced }}
        demo={{ on: demo, onChange: setDemo }}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  pressed: { opacity: 0.8 },
  center: { textAlign: 'center' },
  canvas: { flex: 1, overflow: 'hidden', backgroundColor: auth.canvas },
  topBar: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  fab: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: auth.fab,
    ...softShadow,
  },
  langPill: { flexDirection: 'row', padding: 3, borderRadius: 19, backgroundColor: auth.surface, ...softShadow },
  lang: { minWidth: 36, height: 32, paddingHorizontal: 8, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  langOn: { backgroundColor: auth.teal },
  room: { flex: 1, justifyContent: 'center', paddingHorizontal: 20 },
  content: { width: '100%', flexShrink: 0, paddingVertical: 4 },
  limit: { width: '100%', maxWidth: 480, alignSelf: 'center' },
  brand: { alignItems: 'center', gap: 4 },
  brandInline: { flexDirection: 'row', justifyContent: 'center', gap: 10 },
  track: { flexDirection: 'row', padding: 4, borderRadius: 26, backgroundColor: auth.track },
  slider: { position: 'absolute', left: 4, top: 4, bottom: 4, borderRadius: 22, backgroundColor: auth.surface, ...softShadow },
  tab: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  form: { gap: 8 },
  pair: { flexDirection: 'row', gap: 8 },
  servicesRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingTop: 2 },
  servicePill: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 14, backgroundColor: auth.track, borderWidth: 1, borderColor: 'transparent' },
  servicePillOn: { backgroundColor: auth.teal, borderColor: auth.teal },
  notice: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: auth.track,
    borderWidth: 1,
    borderColor: auth.border,
  },
  noticePending: {
    backgroundColor: '#FEF3C7',
    borderColor: '#F59E0B',
  },
  noticeError: {
    backgroundColor: '#FEE2E2',
    borderColor: '#EF4444',
  },
  noticeRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  noticeBody: { flex: 1, gap: 2 },
  trust: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingTop: 2 },
});
