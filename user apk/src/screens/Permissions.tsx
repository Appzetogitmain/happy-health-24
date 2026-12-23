import React, { useCallback, useEffect, useState } from 'react';
import { AppState, Linking, View } from 'react-native';
import { PageBar } from '@shared/components/PageBar';
import { useTranslation } from 'react-i18next';
import { colors, themed } from '@shared/theme';
import type { ServiceImageName } from '@shared/images';
import { BottomBar, Button, Divider, Header, Page, Row, Section, ServiceImage, T, Tag } from '@shared/components/ui';
import { useSession } from '../store/session';
import { askAccess, checkAccess, type Access, type AccessState } from '../utils/permissions';
import { nextRoute, type ScreenProps } from '../navigation/routes';

const items: { key: Access; image: ServiceImageName }[] = [
  { key: 'location', image: 'homevisit' },
  { key: 'notifications', image: 'ambulance' },
  { key: 'camera', image: 'clipboard' },
  { key: 'microphone', image: 'video' },
];

export function PermissionsScreen({ navigation }: ScreenProps<'Permissions'>) {
  const { t } = useTranslation();
  const { session, update } = useSession();
  const [state, setState] = useState<Partial<Record<Access, AccessState>>>({});

  const refresh = useCallback(async () => {
    for (const { key } of items) {
      if (await checkAccess(key)) {
        setState(s => ({ ...s, [key]: 'granted' }));
      }
    }
  }, []);

  // Also check again when the person comes back from the phone's settings.
  useEffect(() => {
    refresh();
    const sub = AppState.addEventListener('change', s => {
      if (s === 'active') {
        refresh();
      }
    });
    return () => sub.remove();
  }, [refresh]);

  const ask = async (key: Access) => {
    const result = await askAccess(key);
    setState(s => ({ ...s, [key]: result }));
  };

  return (
    <Page
      header={
        <Header
          title={t('permissions.header')}
          subtitle={t('common.step', { n: 3, total: 4 })}
          backLabel={t('common.back')}
          progress={0.75}
        />
      }
      footer={
        <BottomBar>
          <Button
            title={t('common.continue')}
            style={styles.fill}
            onPress={() => {
              update({ permissionsSeen: true });
              navigation.replace(nextRoute({ ...session, permissionsSeen: true }));
            }}
          />
        </BottomBar>
      }>
      <PageBar />
      <Section>
        <T color={colors.sub}>{t('permissions.intro')}</T>
        {items.map(({ key, image }, i) => (
          <React.Fragment key={key}>
            {i > 0 ? <Divider /> : null}
            <Row gap={12}>
              <ServiceImage name={image} box={50} />
              <View style={styles.fill}>
                <T size={13.5} weight={600}>
                  {t(`permissions.${key}`)}
                </T>
                <T size={12} color={state[key] === 'blocked' ? colors.amber : colors.sub}>
                  {state[key] === 'blocked' ? t('permissions.blocked') : t(`permissions.${key}Text`)}
                </T>
              </View>
              {state[key] === 'granted' ? (
                <Tag text={t('common.allowed')} />
              ) : state[key] === 'blocked' ? (
                <Button small kind="outline" title={t('permissions.settings')} onPress={() => Linking.openSettings()} />
              ) : (
                <Button small title={t('common.allow')} onPress={() => ask(key)} />
              )}
            </Row>
          </React.Fragment>
        ))}
      </Section>
    </Page>
  );
}

const styles = themed(() => ({ fill: { flex: 1, minWidth: 0 } }));
