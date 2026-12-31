import React, { useEffect, useState } from 'react';
import { Image, useColorScheme, View } from 'react-native';
import { useFonts } from 'expo-font';
import * as ImagePicker from 'expo-image-picker';
import { router, useCanGoBack } from 'expo-router';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, setLook, themed } from '@shared/theme';
import { setLanguage, useTx, tx as say } from '@shared/i18n';
import { languages, type LanguageCode } from '@shared/i18n/languages';
import { Logo } from '@shared/components/Logo';
import { PageBar } from '@shared/components/PageBar';
import { notify, ToastHost } from '@shared/components/Toast';
import { BottomBar, Button, CodeInput, Field, Header, Note, Page, Row, Section, T, Tag, type Tone } from '@shared/components/ui';
import { Radio } from '@shared/components/blocks';
import { cleanPhone, docState, isPhone, maskDate, parseDate, type Doc, type DocSpec, type DocState } from './rules';
import interBold from './fonts/Inter-Bold.ttf';
import interExtraBold from './fonts/Inter-ExtraBold.ttf';
import interMedium from './fonts/Inter-Medium.ttf';
import interRegular from './fonts/Inter-Regular.ttf';
import interSemiBold from './fonts/Inter-SemiBold.ttf';

const fonts = {
  'Inter-Regular': interRegular,
  'Inter-Medium': interMedium,
  'Inter-SemiBold': interSemiBold,
  'Inter-Bold': interBold,
  'Inter-ExtraBold': interExtraBold,
};

/** Fonts, theme, language and toasts around the whole app. */
export function AppShell({
  language,
  contrast = false,
  night = false,
  children,
}: {
  language?: LanguageCode;
  contrast?: boolean;
  night?: boolean;
  children: React.ReactNode;
}) {
  const [loaded, failed] = useFonts(fonts);
  const phoneDark = useColorScheme() === 'dark';
  useEffect(() => {
    setLanguage(language ?? 'en');
  }, [language]);
  const look = setLook({ dark: night || phoneDark, contrast });
  if (!loaded && !failed) {
    return null;
  }
  return (
    <SafeAreaProvider>
      <React.Fragment key={look}>
        {children}
        <ToastHost />
      </React.Fragment>
    </SafeAreaProvider>
  );
}

/** A page with a header. Shows a back arrow when there is somewhere to go back to. */
export function Screen({
  title,
  subtitle,
  right,
  top,
  footer,
  root,
  children,
}: {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  top?: React.ReactNode;
  footer?: React.ReactNode;
  /** A tab or first step: no back arrow. */
  root?: boolean;
  children: React.ReactNode;
}) {
  const tx = useTx();
  const insets = useSafeAreaInsets();
  const canGoBack = useCanGoBack();
  return (
    <Page
      footer={footer ? <BottomBar>{footer}</BottomBar> : null}
      header={
        <>
          <Header title={title} subtitle={subtitle} right={right} backLabel={tx('Back')} onBack={!root && canGoBack ? router.back : undefined} />
          {top}
        </>
      }>
      <PageBar />
      {children}
      {footer || root ? null : <View style={{ height: insets.bottom }} />}
    </Page>
  );
}

export function LanguageScreen({ value, onPick }: { value?: LanguageCode; onPick: (code: LanguageCode) => void }) {
  const [code, setCode] = useState<LanguageCode>(value ?? 'en');
  return (
    <Screen title={say('Choose your language')} footer={<Button title={say('Continue')} onPress={() => onPick(code)} style={styles.fill} />}>
      <Section>
        <Note text={say('Some languages are still being translated and show English for now.')} />
        {languages.map(l => (
          <Radio key={l.code} title={l.name} text={l.english} on={l.code === code} onPress={() => setCode(l.code)} />
        ))}
      </Section>
    </Screen>
  );
}

export function LoginScreen({ app, onSubmit }: { app: string; onSubmit: (phone: string) => void }) {
  const tx = useTx();
  const [phone, setPhone] = useState('');
  const [tried, setTried] = useState(false);
  return (
    <Screen title={app} root>
      <Section>
        <Logo size={56} />
        <T size={20} weight={800}>
          {tx('Enter your mobile number')}
        </T>
        <T color={colors.sub}>{tx('Use your work number. It must differ from your personal Happy Health 24 number.')}</T>
        <Field
          label={tx('Mobile number')}
          value={phone}
          onChangeText={v => setPhone(cleanPhone(v))}
          keyboardType="phone-pad"
          error={tried && !isPhone(phone) ? tx('Enter a 10-digit mobile number starting with 6, 7, 8 or 9') : undefined}
        />
        <Button
          title={tx('Get code')}
          onPress={() => {
            setTried(true);
            if (isPhone(phone)) {
              onSubmit(phone);
            }
          }}
        />
        <Note tone="warn" text={tx('Demo build: no real messages, payments or bookings.')} />
      </Section>
    </Screen>
  );
}

export function OtpScreen({ phone, onVerified }: { phone: string; onVerified: () => void }) {
  const tx = useTx();
  const [code, setCode] = useState('');
  return (
    <Screen title={tx('Verify mobile number')}>
      <Section>
        <T color={colors.sub}>{tx('Code sent to +91 {{phone}}', { phone })}</T>
        <CodeInput value={code} onChange={setCode} length={6} label={tx('Verification code')} autoFocus />
        {/* Demo: any 6 digits pass. The server checks the real code once the backend is connected. */}
        <Button title={tx('Verify')} disabled={code.length !== 6} onPress={onVerified} />
        <Note tone="warn" text={tx('Demo build: any 6 digits work.')} />
      </Section>
    </Screen>
  );
}

/** The 4-digit handshake: the other person reads out the code from their app. */
export function CodeCheck({ title, expected, onOk }: { title: string; expected: string; onOk: () => void }) {
  const tx = useTx();
  const [code, setCode] = useState('');
  const [wrong, setWrong] = useState(false);
  return (
    <Section>
      <T size={15} weight={700}>
        {title}
      </T>
      <CodeInput
        value={code}
        onChange={v => {
          setCode(v);
          setWrong(false);
        }}
        length={4}
        label={title}
      />
      {wrong ? <T color={colors.bad}>{tx('That code does not match. Ask for it again.')}</T> : null}
      <Button
        title={tx('Confirm code')}
        disabled={code.length !== 4}
        onPress={() => (code === expected ? onOk() : setWrong(true))}
      />
      <Note tone="warn" text={tx('Demo code: {{code}}', { code: expected })} />
    </Section>
  );
}

/** Camera or gallery. Calls back only when a picture was chosen. */
export async function pickPhoto(from: 'camera' | 'gallery', onUri: (uri: string) => void) {
  try {
    if (from === 'camera' && !(await ImagePicker.requestCameraPermissionsAsync()).granted) {
      notify(say('Allow the camera in phone settings, or choose from the gallery'));
      return;
    }
    const launch = from === 'camera' ? ImagePicker.launchCameraAsync : ImagePicker.launchImageLibraryAsync;
    const uri = (await launch({ mediaTypes: ['images'], quality: 0.8 })).assets?.[0]?.uri;
    if (uri) {
      onUri(uri);
    }
  } catch {
    notify(say('This photo could not be opened. Try another one.'));
  }
}

export function PhotoInput({ label, uri, onChange }: { label: string; uri?: string; onChange: (uri: string) => void }) {
  const tx = useTx();
  return (
    <View style={styles.photo}>
      <T size={13} weight={600}>
        {label}
      </T>
      {uri ? <Image source={{ uri }} style={styles.preview} accessibilityLabel={label} /> : null}
      <Row gap={8}>
        <Button small kind="outline" title={tx('Camera')} onPress={() => pickPhoto('camera', onChange)} />
        <Button small kind="outline" title={tx('Gallery')} onPress={() => pickPhoto('gallery', onChange)} />
        {uri ? <Tag text={tx('Added')} /> : null}
      </Row>
    </View>
  );
}

const look: Record<DocState, [string, Tone]> = {
  missing: ['Needed', 'warn'],
  expired: ['Expired', 'bad'],
  soon: ['Expires soon', 'warn'],
  ok: ['Added', 'ok'],
};

function DocCard({ spec, doc, onChange }: { spec: DocSpec; doc?: Doc; onChange: (doc: Doc) => void }) {
  const tx = useTx();
  const saved = doc?.expires?.split('-').reverse().join('/') ?? '';
  const [date, setDate] = useState(saved);
  const [text, tone] = look[docState(spec, doc)];
  return (
    <Section>
      <Row>
        <T weight={700} style={styles.fill}>
          {tx(spec.title)}
        </T>
        <Tag text={tx(text)} tone={tone} />
      </Row>
      <PhotoInput label={tx('Photo of the document')} uri={doc?.uri} onChange={uri => onChange({ ...doc, uri })} />
      {spec.expires ? (
        <Field
          label={tx('{{title}}: valid until', { title: spec.title })}
          placeholder="DD/MM/YYYY"
          keyboardType="number-pad"
          value={date}
          error={date.length === 10 && !parseDate(date) ? tx('Enter a real date') : undefined}
          onChangeText={v => {
            const masked = maskDate(v);
            setDate(masked);
            onChange({ ...doc, expires: parseDate(masked) ?? undefined });
          }}
        />
      ) : null}
    </Section>
  );
}

export function Documents({ specs, docs, onChange }: { specs: DocSpec[]; docs: Record<string, Doc>; onChange: (id: string, doc: Doc) => void }) {
  return (
    <>
      {specs.map(s => (
        <DocCard key={s.id} spec={s} doc={docs[s.id]} onChange={d => onChange(s.id, d)} />
      ))}
    </>
  );
}

const styles = themed(() => ({
  fill: { flex: 1, minWidth: 0 },
  photo: { gap: 8 },
  preview: { width: 120, height: 90, borderRadius: radius.md, backgroundColor: colors.line },
}));
