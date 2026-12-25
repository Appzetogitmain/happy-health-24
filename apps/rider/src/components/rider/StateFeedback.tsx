import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { colors, radius, themed } from '@shared/theme';
import { Button, Note, T } from '@shared/components/ui';

export function LoadingCard({ label }: { label: string }) {
  return (
    <View style={styles.box}>
      <ActivityIndicator size="small" color={colors.primary} />
      <T size={13} color={colors.sub}>
        {label}
      </T>
    </View>
  );
}

export function ErrorBanner({ message, onRetry, retryLabel }: { message: string; onRetry?: () => void; retryLabel?: string }) {
  return <Note tone="bad" text={message} action={onRetry ? retryLabel : undefined} onAction={onRetry} />;
}

export function SuccessBanner({ message }: { message: string }) {
  return <Note tone="ok" text={message} />;
}

export function QuickActionPill({ title, onPress }: { title: string; onPress: () => void }) {
  return <Button kind="soft" small title={title} onPress={onPress} style={styles.pill} />;
}

const styles = themed(() => ({
  box: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 20,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  pill: { borderRadius: 20 },
}));
