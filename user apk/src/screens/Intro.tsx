import React, { useRef, useState } from 'react';
import { Image, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { PageBar } from '@shared/components/PageBar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { colors, themed } from '@shared/theme';
import { photos } from '@shared/images';
import { Button, Row, ServiceImage, T } from '@shared/components/ui';
import { useSession } from '../store/session';
import { nextRoute, type ScreenProps } from '../navigation/routes';

export function IntroScreen({ navigation }: ScreenProps<'Intro'>) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { session, update } = useSession();
  const pager = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [page, setPage] = useState(0);
  const pages = [
    {
      photo: photos.care,
      title: t('intro.doctorsTitle'),
      text: t('intro.doctorsText'),
      points: [
        ['shield', t('intro.verified')],
        ['locker', t('intro.private')],
      ],
    },
    {
      photo: photos.lab,
      title: t('intro.medicinesTitle'),
      text: t('intro.medicinesText'),
      points: [
        ['medicines', t('intro.prices')],
        ['lab', t('intro.home')],
      ],
    },
    {
      photo: photos.couple,
      title: t('intro.familyTitle'),
      text: t('intro.familyText'),
      points: [
        ['heart', t('intro.family')],
        ['ambulance', t('intro.sos')],
      ],
    },
  ] as const;
  const last = page === pages.length - 1;

  const finish = () => {
    update({ introSeen: true });
    navigation.replace(nextRoute({ ...session, introSeen: true }));
  };
  const next = () => {
    if (last) {
      finish();
    } else {
      pager.current?.scrollTo({ x: width * (page + 1), animated: true });
    }
  };

  return (
    <View style={styles.page}>
      <PageBar />
      <ScrollView
        ref={pager}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={e => setPage(Math.round(e.nativeEvent.contentOffset.x / width))}>
        {pages.map(p => (
          <ScrollView key={p.title} style={{ width }} showsVerticalScrollIndicator={false}>
            <Image source={p.photo} style={{ width, height: Math.round(height * 0.48) }} resizeMode="cover" />
            <View style={styles.body}>
              <T size={25} weight={800} accessibilityRole="header" style={styles.title}>
                {p.title}
              </T>
              <T size={14.5} color={colors.sub}>
                {p.text}
              </T>
              <Row style={styles.points} gap={14}>
                {p.points.map(([image, label]) => (
                  <Row key={label} style={styles.flex} gap={8}>
                    <ServiceImage name={image} box={44} />
                    <T size={12.5} weight={600} style={styles.flex}>
                      {label}
                    </T>
                  </Row>
                ))}
              </Row>
            </View>
          </ScrollView>
        ))}
      </ScrollView>
      <Pressable onPress={finish} hitSlop={10} accessibilityRole="button" style={[styles.skip, { top: insets.top + 12 }]}>
        <T weight={600}>{t('common.skip')}</T>
      </Pressable>
      <Row style={[styles.bottom, { paddingBottom: Math.max(insets.bottom, 18) }]}>
        <Row gap={6} style={styles.flex}>
          {pages.map((p, i) => (
            <View key={p.title} style={[styles.dot, i === page && styles.dotOn]} />
          ))}
        </Row>
        <Button title={last ? t('common.continue') : t('common.next')} onPress={next} style={styles.next} />
      </Row>
    </View>
  );
}

const styles = themed(() => ({
  page: { flex: 1, backgroundColor: colors.surface },
  flex: { flex: 1, minWidth: 0 },
  body: { paddingHorizontal: 20, paddingTop: 24, paddingBottom: 12, gap: 8 },
  title: { letterSpacing: -0.4 },
  points: { marginTop: 12 },
  skip: {
    position: 'absolute',
    right: 14,
    backgroundColor: colors.surface,
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  bottom: { paddingHorizontal: 20, paddingTop: 12 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.control },
  dotOn: { width: 22, backgroundColor: colors.primary },
  next: { minWidth: 130 },
}));
