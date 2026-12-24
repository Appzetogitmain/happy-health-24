import React, { useState } from 'react';
import { View } from 'react-native';
import { PageBar } from '@shared/components/PageBar';
import { useTranslation } from 'react-i18next';
import { Fingerprint } from '@shared/icons';
import { colors, radius, themed } from '@shared/theme';
import { BottomBar, Button, Divider, Header, Note, Page, Row, Section, ServiceImage, T, Toggle } from '@shared/components/ui';
import { useSession } from '../store/session';
import type { ScreenProps } from '../navigation/routes';

export function QuickUnlockScreen({ navigation }: ScreenProps<'QuickUnlock'>) {
  const { t } = useTranslation();
  const { update } = useSession();
  const [biometric, setBiometric] = useState(true);

  const finish = (unlock: { biometric: boolean; pin: boolean }) => {
    update({ unlock });
    navigation.reset({ index: 0, routes: [{ name: 'Main' }] });
  };

  const rows = [{ icon: Fingerprint, title: t('unlock.biometric'), text: t('unlock.biometricText'), on: biometric, set: setBiometric }];

  return (
    <Page
      header={
        <Header title={t('unlock.header')} subtitle={t('common.step', { n: 4, total: 4 })} backLabel={t('common.back')} progress={1} />
      }
      footer={
        <BottomBar>
          <Button kind="outline" title={t('common.notNow')} style={styles.fill} onPress={() => finish({ biometric: false, pin: false })} />
          <Button title={t('unlock.turnOn')} style={styles.fill} onPress={() => finish({ biometric, pin: false })} />
        </BottomBar>
      }>
      <PageBar />
      <Section style={styles.hero}>
        <ServiceImage name="locker" box={116} />
        <T size={21} weight={800} accessibilityRole="header" style={styles.center}>
          {t('unlock.title')}
        </T>
        <T size={13.5} color={colors.sub} style={styles.center}>
          {t('unlock.text')}
        </T>
      </Section>
      <Section>
        {rows.map(({ icon: Icon, title, text, on, set }, i) => (
          <React.Fragment key={title}>
            {i > 0 ? <Divider /> : null}
            <Row gap={12}>
              <View style={styles.icon}>
                <Icon size={19} color={colors.link} />
              </View>
              <View style={styles.fill}>
                <T size={13.5} weight={600}>
                  {title}
                </T>
                <T size={12} color={colors.sub}>
                  {text}
                </T>
              </View>
              <Toggle on={on} onChange={set} label={title} />
            </Row>
          </React.Fragment>
        ))}
      </Section>
      <Note tone="warn" text={t('unlock.demo')} style={styles.note} />
    </Page>
  );
}

const styles = themed(() => ({
  fill: { flex: 1, minWidth: 0 },
  hero: { alignItems: 'center', paddingVertical: 24, gap: 6 },
  center: { textAlign: 'center' },
  icon: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    backgroundColor: colors.tint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  note: { marginHorizontal: 16, marginBottom: 12 },
}));
