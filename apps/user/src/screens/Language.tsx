import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, TextInput, View } from 'react-native';
import { PageBar } from '@shared/components/PageBar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Check, Search } from '@shared/icons';
import { colors, font, radius, space, themed } from '@shared/theme';
import { BottomBar, Button, Note, Row, T } from '@shared/components/ui';
import { isTranslated, languages, setLanguage, type LanguageCode } from '@shared/i18n';
import { useSession } from '../store/session';
import { nextRoute, type ScreenProps } from '../navigation/routes';

export function LanguageScreen({ navigation, route }: ScreenProps<'Language'>) {
  const changing = !!route.params?.change;
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { session, update } = useSession();
  const [picked, setPicked] = useState<LanguageCode>(session.language ?? 'en');
  const [text, setText] = useState('');
  const shown = useMemo(() => {
    const q = text.trim().toLowerCase();
    return languages.filter(l => !q || l.english.toLowerCase().includes(q) || l.name.toLowerCase().includes(q));
  }, [text]);
  const current = languages.find(l => l.code === picked)!;

  return (
    <View style={styles.page}>
      <PageBar />
      <View style={[styles.top, { paddingTop: insets.top + 18 }]}>
        <T size={20} weight={800} accessibilityRole="header">
          {t('language.title')}
        </T>
        <T color={colors.sub}>{t('language.subtitle')}</T>
        <Row style={styles.search}>
          <Search size={17} color={colors.sub} />
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder={t('language.search')}
            accessibilityLabel={t('language.search')}
            placeholderTextColor={colors.sub}
            style={styles.searchInput}
          />
        </Row>
      </View>
      <FlatList
        style={styles.flex}
        data={shown}
        numColumns={2}
        keyExtractor={l => l.code}
        columnWrapperStyle={styles.columns}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={<T color={colors.sub}>{t('language.none', { text })}</T>}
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
              style={[styles.tile, on && styles.tileOn]}>
              <View style={styles.flex}>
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
        <Note style={styles.note} tone="warn" text={t('language.inProgress', { language: current.english })} />
      )}
      <BottomBar>
        <Button
          title={t('common.continue')}
          style={styles.flex}
          onPress={() => {
            update({ language: picked });
            if (changing) {
              navigation.goBack();
            } else {
              navigation.replace(nextRoute({ ...session, language: picked }));
            }
          }}
        />
      </BottomBar>
    </View>
  );
}

const styles = themed(() => ({
  page: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1, minWidth: 0 },
  top: {
    backgroundColor: colors.surface,
    paddingHorizontal: space.gutter,
    paddingBottom: 12,
    gap: 3,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  search: {
    marginTop: 9,
    borderWidth: 1,
    borderColor: colors.control,
    borderRadius: radius.md,
    paddingHorizontal: 12,
  },
  searchInput: { flex: 1, minHeight: 44, fontFamily: font[400], fontSize: 14, color: colors.ink, padding: 0 },
  list: { padding: space.gutter, gap: 9 },
  columns: { gap: 9 },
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
    backgroundColor: colors.surface,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  tileOn: { borderColor: colors.primary, backgroundColor: colors.tint },
  // Tall scripts such as Malayalam and Urdu need more line height than Latin.
  native: { lineHeight: 27 },
  note: { marginHorizontal: space.gutter, marginBottom: 10 },
}));
