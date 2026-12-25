import React, { useEffect } from 'react';
import { StatusBar, View } from 'react-native';
import { router } from 'expo-router';
import { colors, themed } from '@shared/theme';
import { useTx } from '@shared/i18n';
import { Logo } from '@shared/components/Logo';
import { Button, ServiceImage, T } from '@shared/components/ui';
import { nextPath, useStore } from '../src/lib/store';

export default function Splash() {
  const { state, ready } = useStore();
  const tx = useTx();

  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(() => {
      router.replace(nextPath(state));
    }, 1800);
    return () => clearTimeout(t);
  }, [ready, state]);

  return (
    <View style={styles.page}>
      <StatusBar barStyle="dark-content" />
      <View style={styles.center}>
        <Logo size={92} />
        <T size={26} weight={800} color={colors.primary} style={styles.title}>
          Happy Health 24
        </T>
        <View style={styles.badge}>
          <T size={13} weight={700} color={colors.link}>
            {tx('RIDER & FIELD CARE')}
          </T>
        </View>
        <T size={13} color={colors.sub} style={styles.sub}>
          {tx('Delivering care across India, on time.')}
        </T>
      </View>

      <View style={styles.footer}>
        <ServiceImage name="medicines" box={52} />
        <ServiceImage name="lab" box={52} />
        <ServiceImage name="ambulance" box={52} />
      </View>

      <Button kind="soft" small title={tx('Continue')} onPress={() => router.replace(nextPath(state))} style={styles.skip} />
    </View>
  );
}

const styles = themed(() => ({
  page: {
    flex: 1,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  center: {
    alignItems: 'center',
    gap: 10,
  },
  title: {
    marginTop: 8,
  },
  badge: {
    backgroundColor: colors.tint,
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 20,
  },
  sub: {
    textAlign: 'center',
    marginTop: 4,
  },
  footer: {
    flexDirection: 'row',
    gap: 14,
    marginTop: 36,
  },
  skip: {
    marginTop: 24,
    minWidth: 140,
  },
}));
