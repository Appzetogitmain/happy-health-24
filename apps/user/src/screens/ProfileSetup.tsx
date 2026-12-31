import React, { useState } from 'react';
import { Image, View } from 'react-native';
import { PageBar } from '@shared/components/PageBar';
import { launchImageLibraryAsync } from 'expo-image-picker';
import { useTranslation } from 'react-i18next';
import { User } from '@shared/icons';
import { colors, themed } from '@shared/theme';
import { useTx } from '@shared/i18n';
import { BottomBar, Button, Chip, Field, Header, Page, Row, Section, SectionTitle, T } from '@shared/components/ui';
import { createPatient, isUserApiConfigured } from '../lib/api';
import { useSession, type Gender, type Profile } from '../store/session';
import { isEmail, isName, maskDate, parseBirthDate } from '../utils/validate';
import { nextRoute, type ScreenProps } from '../navigation/routes';

const genders: Gender[] = ['male', 'female', 'other'];
const conditions = ['diabetes', 'bp', 'asthma', 'thyroid'] as const;
const bloodGroups = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

export function ProfileSetupScreen({ navigation, route }: ScreenProps<'ProfileSetup'>) {
  const { t } = useTranslation();
  const tx = useTx();
  const { session, update } = useSession();
  // Opened from Account to change saved details, instead of as a setup step.
  const editing = !!route.params?.edit;
  const old = editing ? session.profile : undefined;
  const [name, setName] = useState(old?.name ?? '');
  const [dob, setDob] = useState(old ? old.dob.split('-').reverse().join(' / ') : '');
  const [gender, setGender] = useState<Gender | null>(old?.gender ?? null);
  const [email, setEmail] = useState(old?.email ?? '');
  const [blood, setBlood] = useState<string | null>(old?.bloodGroup ?? null);
  const [picked, setPicked] = useState<string[]>(old?.conditions ?? []);
  const [allergies, setAllergies] = useState(old?.allergies ?? '');
  const [photoUri, setPhotoUri] = useState<string | undefined>(old?.photoUri);
  const [photoError, setPhotoError] = useState(false);
  const [tried, setTried] = useState(false);

  const birth = parseBirthDate(dob);
  const emailOk = !email || isEmail(email.trim());
  const ok = isName(name) && !!birth && !!gender && emailOk;

  const choosePhoto = async () => {
    try {
      const result = await launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
      const uri = result.assets?.[0]?.uri;
      setPhotoError(false);
      if (uri) {
        setPhotoUri(uri);
      }
    } catch {
      setPhotoError(true);
    }
  };

  const save = async () => {
    setTried(true);
    if (!ok || !birth || !gender) {
      return;
    }
    const profile: Profile = {
      name: name.trim(),
      dob: birth,
      gender,
      email: email.trim().toLowerCase() || undefined,
      photoUri,
      bloodGroup: blood ?? undefined,
      conditions: picked,
      allergies: allergies.trim() || undefined,
    };
    if (isUserApiConfigured() && session.authToken && !editing) {
      await createPatient(session.authToken, {
        kind: 'self',
        fullName: profile.name,
        dob: profile.dob,
        gender: profile.gender,
      }).catch(() => {
        // Keep local onboarding usable if duplicate self profile already exists
      });
    }
    update({ profile });
    if (editing) {
      navigation.goBack();
    } else {
      navigation.replace(nextRoute({ ...session, profile }));
    }
  };

  return (
    <Page
      header={
        <Header
          title={t('profile.header')}
          subtitle={editing ? undefined : t('common.step', { n: 2, total: 4 })}
          backLabel={t('common.back')}
          onBack={editing ? navigation.goBack : undefined}
          progress={editing ? undefined : 0.5}
        />
      }
      footer={
        <BottomBar>
          <Button title={editing ? tx('Save') : t('common.continue')} onPress={save} style={styles.fill} />
        </BottomBar>
      }>
      <PageBar />
      <Section style={styles.form}>
        <Row gap={12}>
          <View style={styles.avatar}>
            {photoUri ? <Image source={{ uri: photoUri }} style={styles.avatarImage} /> : <User size={30} color={colors.link} />}
          </View>
          <View style={styles.fill}>
            <T size={13.5} weight={600}>
              {t('profile.photo')}
            </T>
            <T size={12} color={photoError ? colors.bad : colors.sub}>
              {photoError ? t('profile.photoError') : t('profile.photoText')}
            </T>
          </View>
          <Button small kind="outline" title={photoUri ? t('profile.changePhoto') : t('profile.addPhoto')} onPress={choosePhoto} />
        </Row>
        <Field
          required
          label={t('profile.name')}
          value={name}
          // Legal names are kept in capitals everywhere (SOW rule).
          onChangeText={v => setName(v.toUpperCase())}
          autoCapitalize="characters"
          autoComplete="name"
          note={t('profile.nameNote')}
          error={tried && !isName(name) ? t('profile.nameError') : undefined}
        />
        <Field
          required
          label={t('profile.dob')}
          value={dob}
          onChangeText={v => setDob(maskDate(v))}
          keyboardType="number-pad"
          placeholder={t('profile.dobHint')}
          error={(tried || dob.length === 14) && !birth ? t('profile.dobError') : undefined}
        />
        <View style={styles.group}>
          <T size={12.5} weight={600}>
            {t('profile.gender')}
            <T size={12.5} color={colors.bad}>
              {' *'}
            </T>
          </T>
          <Row gap={8}>
            {genders.map(g => (
              <Chip key={g} title={t(`profile.${g}`)} selected={gender === g} onPress={() => setGender(g)} />
            ))}
          </Row>
          {tried && !gender ? (
            <T size={11.5} color={colors.bad}>
              {t('profile.genderError')}
            </T>
          ) : null}
        </View>
        <Field
          label={t('profile.email')}
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          placeholder={t('profile.emailHint')}
          error={tried && !emailOk ? t('profile.emailError') : undefined}
        />
      </Section>
      <Section style={styles.form}>
        <SectionTitle title={t('profile.health')} />
        <View style={styles.group}>
          <T size={12.5} weight={600}>
            {t('profile.blood')}
          </T>
          <View style={styles.wrap}>
            {bloodGroups.map(b => (
              <Chip key={b} title={b} selected={blood === b} onPress={() => setBlood(blood === b ? null : b)} />
            ))}
          </View>
        </View>
        <View style={styles.group}>
          <T size={12.5} weight={600}>
            {t('profile.conditions')}
          </T>
          <View style={styles.wrap}>
            {conditions.map(c => {
              const on = picked.includes(c);
              return (
                <Chip
                  key={c}
                  title={t(`profile.${c}`)}
                  selected={on}
                  onPress={() => setPicked(on ? picked.filter(x => x !== c) : [...picked, c])}
                />
              );
            })}
          </View>
        </View>
        <Field label={t('profile.allergies')} value={allergies} onChangeText={setAllergies} />
      </Section>
    </Page>
  );
}

const styles = themed(() => ({
  fill: { flex: 1, minWidth: 0 },
  form: { gap: 14 },
  group: { gap: 7 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.tint,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: { width: 64, height: 64 },
}));
