import React, { useEffect } from 'react';
import { router } from 'expo-router';
import { Bell } from '@shared/icons';
import { useTx } from '@shared/i18n';
import { colors } from '@shared/theme';
import { Button, Section, T, Tag } from '@shared/components/ui';
import { Empty, IconBox, Item } from '@shared/components/blocks';
import { notify } from '@shared/components/Toast';
import { Screen } from '@core/kit';
import { fetchNotificationsApi, isMobileApiConfigured, markNotificationReadApi } from '../../lib/api';
import { useStore } from '../../lib/store';

export function Notifications() {
  const { state, set } = useStore();
  const tx = useTx();
  const unread = state.notifications.filter(n => !n.read).length;

  useEffect(() => {
    const token = state.session?.token;
    if (!isMobileApiConfigured() || !token) return;
    fetchNotificationsApi(token)
      .then(res => {
        set(() => ({
          notifications: res.items.map(n => ({
            id: n.id,
            title: n.title,
            body: n.body,
            time: n.createdAt.slice(0, 16).replace('T', ' '),
            tone: n.type.startsWith('sos') ? 'bad' : 'info',
            read: !!n.readAt,
          })),
        }));
      })
      .catch(() => {});
  }, [set, state.session?.token]);

  const markAll = () => {
    set(s => ({ notifications: s.notifications.map(n => ({ ...n, read: true })) }));
    notify(tx('All notifications marked as read'));
  };

  return (
    <Screen
      title={tx('Notifications')}
      subtitle={unread ? tx('{{n}} unread', { n: unread }) : tx('All caught up')}
      right={unread ? <Button kind="soft" small title={tx('Mark read')} onPress={markAll} /> : undefined}>
      {state.notifications.length ? (
        <Section>
          {state.notifications.map((n, i) => (
            <Item
              key={n.id}
              first={i === 0}
              left={<IconBox icon={Bell} tone={n.tone} />}
              title={tx(n.title)}
              text={`${tx(n.body)} · ${n.time}`}
              right={!n.read ? <Tag text={tx('New')} tone={n.tone} /> : undefined}
              onPress={() => {
                if (isMobileApiConfigured() && state.session?.token && !n.read) {
                  void markNotificationReadApi(state.session.token, n.id).catch(() => {});
                }
                set(s => ({ notifications: s.notifications.map(x => (x.id === n.id ? { ...x, read: true } : x)) }));
                if (n.route) router.push(n.route as never);
              }}
            />
          ))}
        </Section>
      ) : (
        <Section>
          <Empty image="helpdesk" title={tx('No notifications')} text={tx('Booking updates and payout alerts will appear here.')} />
        </Section>
      )}
      <Section>
        <T size={12} color={colors.sub}>
          {tx('High-priority SOS and dispatch alerts always override silent mode when online.')}
        </T>
      </Section>
    </Screen>
  );
}
