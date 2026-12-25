import React from 'react';
import { Image, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bell, Bike, ChevronRight } from '@shared/icons';
import { colors, radius, space, themed } from '@shared/theme';
import { useTx } from '@shared/i18n';
import { Row, T, Tag, Toggle } from '@shared/components/ui';
import { Face } from '@shared/components/blocks';

function greetingKey() {
  const hr = new Date().getHours();
  if (hr < 12) return 'Good Morning';
  if (hr < 17) return 'Good Afternoon';
  return 'Good Evening';
}

export function DashboardHeader({
  name,
  roleTitle,
  selfie,
  unreadCount,
  online,
  vehicle,
  hasVehicles,
  onToggleOnline,
  onPressNotifications,
  onPressVehicle,
  onPressProfile,
}: {
  name: string;
  roleTitle: string;
  selfie?: string;
  unreadCount: number;
  online: boolean;
  vehicle?: string;
  hasVehicles: boolean;
  onToggleOnline: (next: boolean) => void;
  onPressNotifications: () => void;
  onPressVehicle: () => void;
  onPressProfile: () => void;
}) {
  const insets = useSafeAreaInsets();
  const tx = useTx();
  const displayName = name || tx('Happy Health Rider');

  return (
    <View style={[styles.hero, { paddingTop: insets.top + 12 }]}>
      <Row gap={12}>
        <Pressable onPress={onPressProfile} accessibilityRole="button" accessibilityLabel={tx('Profile')}>
          {selfie && (selfie.startsWith('http') || selfie.startsWith('file') || selfie.startsWith('data')) ? (
            <Image source={{ uri: selfie }} style={styles.avatar} />
          ) : (
            <Face photo="rohan" name={displayName} box={48} round />
          )}
        </Pressable>

        <View style={styles.fill}>
          <T size={12} color={colors.onDeep} numberOfLines={1}>
            {tx(greetingKey())}
          </T>
          <T size={17} weight={800} color={colors.white} numberOfLines={1}>
            {displayName}
          </T>
          <T size={11.5} color={colors.onDeep} numberOfLines={1}>
            {tx(roleTitle)}
          </T>
        </View>

        <Pressable
          onPress={onPressNotifications}
          accessibilityRole="button"
          accessibilityLabel={unreadCount ? tx('Notifications, {{n}} new', { n: unreadCount }) : tx('Notifications')}
          hitSlop={8}
          style={styles.bellBtn}>
          <Bell size={20} color={colors.white} />
          {unreadCount > 0 ? <View style={styles.bellDot} /> : null}
        </Pressable>
      </Row>

      <View style={styles.dutyCard}>
        <Row gap={10}>
          <View style={[styles.statusDot, { backgroundColor: online ? colors.good : colors.sub }]} />
          <View style={styles.fill}>
            <T size={15} weight={700}>
              {online ? tx('You are Online') : tx('You are Offline')}
            </T>
            <T size={11.5} color={colors.sub}>
              {online ? tx('Receiving nearby healthcare requests') : tx('Go online to start receiving requests')}
            </T>
          </View>
          <Toggle label={tx('Online')} on={online} onChange={onToggleOnline} />
        </Row>

        {hasVehicles ? (
          <Pressable onPress={onPressVehicle} accessibilityRole="button" style={styles.vehicleRow}>
            <Bike size={15} color={colors.link} />
            <T size={12.5} weight={600} color={colors.link} style={styles.fill}>
              {vehicle ? tx('Vehicle: {{v}}', { v: vehicle }) : tx('Select shift vehicle')}
            </T>
            <Tag text={vehicle ? tx('Active') : tx('Required')} tone={vehicle ? 'ok' : 'warn'} />
            <ChevronRight size={15} color={colors.sub} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = themed(() => ({
  fill: { flex: 1, minWidth: 0 },
  hero: {
    backgroundColor: colors.deep,
    paddingHorizontal: space.gutter,
    paddingBottom: 16,
    gap: 14,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: colors.white,
  },
  bellBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellDot: {
    position: 'absolute',
    top: 9,
    right: 10,
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: colors.accent,
    borderWidth: 1.5,
    borderColor: colors.deep,
  },
  dutyCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: 14,
    gap: 10,
  },
  statusDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  vehicleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
}));
