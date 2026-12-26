import React from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';
import { CheckCircle2, Clock, IndianRupee, Navigation, type LucideIcon } from '@shared/icons';
import { colors, radius, space, themed } from '@shared/theme';
import { useTx } from '@shared/i18n';
import { T } from '@shared/components/ui';

type StatItem = {
  label: string;
  value: string;
  icon: LucideIcon;
  fg: string;
  bg: string;
  onPress?: () => void;
};

export function StatGrid({
  earnings,
  completed,
  pending,
  distanceKm,
  onPressEarnings,
  onPressCompleted,
  onPressPending,
}: {
  earnings: string;
  completed: number;
  pending: number;
  distanceKm: string;
  onPressEarnings?: () => void;
  onPressCompleted?: () => void;
  onPressPending?: () => void;
}) {
  const tx = useTx();
  const { width } = useWindowDimensions();
  const cardWidth = Math.floor((width - space.gutter * 2 - 10) / 2);
  const items: StatItem[] = [
    { label: tx("Today's Earnings"), value: earnings, icon: IndianRupee, fg: colors.good, bg: colors.greenTint, onPress: onPressEarnings },
    { label: tx('Completed Orders'), value: String(completed), icon: CheckCircle2, fg: colors.link, bg: colors.tint, onPress: onPressCompleted },
    { label: tx('Pending Requests'), value: String(pending), icon: Clock, fg: colors.amber, bg: colors.amberTint, onPress: onPressPending },
    { label: tx('Total Distance'), value: distanceKm, icon: Navigation, fg: colors.primary, bg: colors.tint },
  ];

  return (
    <View style={styles.grid}>
      {items.map(item => {
        const Icon = item.icon;
        const inner = (
          <>
            <View style={[styles.iconBox, { backgroundColor: item.bg }]}>
              <Icon size={18} color={item.fg} strokeWidth={2.2} />
            </View>
            <View style={styles.fill}>
              <T size={18} weight={800} numberOfLines={1}>
                {item.value}
              </T>
              <T size={11.5} color={colors.sub} numberOfLines={1}>
                {item.label}
              </T>
            </View>
          </>
        );
        return item.onPress ? (
          <Pressable key={item.label} onPress={item.onPress} accessibilityRole="button" style={({ pressed }) => [styles.card, { width: cardWidth }, pressed && styles.pressed]}>
            {inner}
          </Pressable>
        ) : (
          <View key={item.label} style={[styles.card, { width: cardWidth }]}>
            {inner}
          </View>
        );
      })}
    </View>
  );
}

const styles = themed(() => ({
  fill: { flex: 1, minWidth: 0 },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    paddingHorizontal: space.gutter,
    paddingTop: 4,
  },
  card: {
    width: '48.4%',
    flexGrow: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.78 },
}));
