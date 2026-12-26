import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, TextInput, View } from 'react-native';
import { router, useCanGoBack } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { isTranslated, languages, setLanguage, useTx, type LanguageCode } from '@shared/i18n';
import { colors, font, radius, space, themed } from '@shared/theme';

import { PageBar } from '@shared/components/PageBar';
import { BottomBar, Button, CodeInput, Note, Row, Section, T, Tag, Toggle } from '@shared/components/ui';
import { IconBox } from '@shared/components/blocks';
import { notify } from '@shared/components/Toast';

import { Check, Fingerprint, KeyRound, Search } from '../../components/icons';
import { PartnerScreen } from '../../components/PartnerUI';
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
  formGap: { gap: 12 },
}));
