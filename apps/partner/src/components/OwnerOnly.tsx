import React from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useTx } from '@shared/i18n';
import { colors } from '@shared/theme';
import { Button, Row, Section, T } from '@shared/components/ui';
import { IconBox } from '@shared/components/blocks';
import { Lock } from './icons';
import { PartnerScreen } from './PartnerUI';
import { useStore } from '../lib/store';

/** Wraps a page that a manager must not see, such as bank details. */
export function ownerOnly(Page: React.ComponentType) {
  return function OwnerOnly() {
    const { state } = useStore();
    const tx = useTx();
    if ((state.role ?? 'owner') === 'owner') {
      return <Page />;
    }
    return (
      <PartnerScreen title={tx('Owner access only')}>
        <Section style={styles.gap}>
          <Row gap={12}>
            <IconBox icon={Lock} tone="warn" box={44} />
            <T size={13} color={colors.sub} style={styles.fill}>
              {tx('Managers handle orders and staff. Only the owner can open this page.')}
            </T>
          </Row>
          <View style={styles.row}>
            <Button small kind="outline" title={tx('Go to dashboard')} onPress={() => router.replace('/today')} />
          </View>
        </Section>
      </PartnerScreen>
    );
  };
}

const styles = StyleSheet.create({
  gap: { gap: 11 },
  fill: { flex: 1, minWidth: 0 },
  row: { flexDirection: 'row' },
});
