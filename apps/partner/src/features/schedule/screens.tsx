import React from 'react';
import { View } from 'react-native';
import { useTx } from '@shared/i18n';
import { colors, space, themed } from '@shared/theme';
import { Button, Divider, Note, Row, Section, SectionTitle, T, Tag, Toggle } from '@shared/components/ui';
import { Card, Choices, IconBox, Slot } from '@shared/components/blocks';
import { notify } from '@shared/components/Toast';
import { CalendarClock, CalendarOff } from '../../components/icons';
import { isMobileApiConfigured } from '@core/api';
import { LiveSchedule } from '../onboarding/LivePartnerSetup';
import { PartnerScreen } from '../../components/PartnerUI';
import { useStore } from '../../lib/store';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
const SLOT_LENGTHS = ['10', '15', '20', '30'] as const;

export function Schedule() {
  const { state } = useStore();
  return isMobileApiConfigured() && state.authToken ? <LiveSchedule /> : <DemoSchedule />;
}

function DemoSchedule() {
  const { state, set } = useStore();
  const tx = useTx();
  const days = state.schedule ?? [];
  const offDays = state.weeklyOff ?? ['Sun'];
  const length = String(state.doctorSlotLength ?? 15);

  const toggleOff = (d: string) =>
    set(() => ({
      weeklyOff: offDays.includes(d) ? offDays.filter(x => x !== d) : [...offDays, d],
    }));

  const toggleDayOpen = (dayName: string, open: boolean) =>
    set(s => ({
      schedule: (s.schedule ?? []).map(x => (x.day === dayName ? { ...x, open } : x)),
    }));

  const toggleSlot = (dayName: string, time: string) =>
    set(s => ({
      schedule: (s.schedule ?? []).map(x =>
        x.day === dayName
          ? { ...x, slots: x.slots.map(sl => (sl.time === time ? { ...sl, blocked: !sl.blocked } : sl)) }
          : x,
      ),
    }));

  return (
    <PartnerScreen title={tx('Schedule and leave')}>
      <Section style={styles.gap}>
        <Row gap={12}>
          <IconBox icon={CalendarClock} box={42} />
          <View style={styles.fill}>
            <T size={15} weight={700}>
              {tx('30-day rolling availability')}
            </T>
            <T size={12} color={colors.sub}>
              {tx('Home visits default to 2-hour windows. Tele & OPD use the slot length below.')}
            </T>
          </View>
        </Row>
        <T size={12.5} weight={600}>
          {tx('Slot length (minutes)')}
        </T>
        <Choices
          items={SLOT_LENGTHS.map(v => ({ id: v, title: `${v} min` }))}
          value={[length as (typeof SLOT_LENGTHS)[number]]}
          onChange={v => set(() => ({ doctorSlotLength: Number(v) }))}
        />
        <T size={12.5} weight={600}>
          {tx('Weekly days off')}
        </T>
        <Choices
          items={DAYS.map(d => ({ id: d, title: tx(d) }))}
          value={offDays as (typeof DAYS)[number][]}
          onChange={toggleOff}
        />
      </Section>

      <View style={styles.listPad}>
        {days.map(d => (
          <Card key={d.day} style={styles.cardGap}>
            <Row>
              <View style={styles.fill}>
                <T size={14.5} weight={700}>
                  {tx(d.day)}
                </T>
                <T size={11.5} color={d.open ? colors.good : colors.bad}>
                  {d.open ? tx('Open for bookings') : tx('Closed all day')}
                </T>
              </View>
              <Tag tone={d.open ? 'ok' : 'bad'} text={d.open ? tx('Open') : tx('Leave')} />
              <Toggle label={`${d.day} open`} on={d.open} onChange={open => toggleDayOpen(d.day, open)} />
            </Row>
            <Divider />
            {d.open ? (
              <>
                <T size={11.5} color={colors.sub}>
                  {tx('Tap a slot to block or reopen it')}
                </T>
                <View style={styles.wrapRow}>
                  {d.slots.map(sl => (
                    <Slot
                      key={sl.time}
                      title={sl.time}
                      text={sl.blocked ? tx('Blocked') : tx('Open')}
                      on={!sl.blocked}
                      onPress={() => toggleSlot(d.day, sl.time)}
                      style={styles.slotBox}
                    />
                  ))}
                </View>
              </>
            ) : (
              <Note
                tone="warn"
                text={tx('Booked patients for {{day}} are notified and refunded or rescheduled.', { day: d.day })}
              />
            )}
          </Card>
        ))}

        <Button
          kind="outline"
          icon={CalendarOff}
          title={tx('Block emergency leave for today')}
          onPress={() => {
            toggleDayOpen('Today', false);
            notify(tx('Today marked closed. Patients will be notified.'));
          }}
        />
      </View>
    </PartnerScreen>
  );
}

const styles = themed(() => ({
  fill: { flex: 1, minWidth: 0 },
  gap: { gap: 11 },
  cardGap: { gap: 10 },
  listPad: { paddingHorizontal: space.gutter, paddingVertical: 6, gap: 10 },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  slotBox: { minWidth: 96 },
}));
