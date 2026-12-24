import React, { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { useTx } from '@shared/i18n';
import { colors, themed } from '@shared/theme';
import { Button, Field, Note, Row, Section, SectionTitle, T, Tag, type Tone } from '@shared/components/ui';
import { Empty, Item, KV, Radio, Segments } from '@shared/components/blocks';
import { notify } from '@shared/components/Toast';
import { CodeCheck, PhotoInput, Screen } from '@core/kit';
import { inr } from '@core/rules';
import { advance, stepOf, type Booking } from '../../engines/flow';
import { categories } from '../../categories/registry';
import { listingHidden, useStore } from '../../lib/store';

const statusLook: Record<Booking['status'], [string, Tone]> = {
  new: ['New', 'info'],
  active: ['In progress', 'warn'],
  done: ['Completed', 'ok'],
  declined: ['Declined', 'bad'],
};

function List({ items, empty }: { items: Booking[]; empty: string }) {
  const tx = useTx();
  const { state } = useStore();
  if (!items.length) {
    return <Empty image={categories[state.category!].image} title={empty} />;
  }
  return (
    <Section>
      {items.map((b, i) => (
        <Item
          key={b.id}
          first={i === 0}
          title={b.title}
          text={`${b.when} · ${b.detail}`}
          right={<Tag text={tx(statusLook[b.status][0])} tone={statusLook[b.status][1]} />}
          onPress={() => router.push({ pathname: '/bookings/[id]', params: { id: b.id } })}
        />
      ))}
    </Section>
  );
}

export function Today() {
  const { state } = useStore();
  const tx = useTx();
  const hidden = listingHidden(state);
  return (
    <Screen title={state.business?.name ?? ''} subtitle={tx(categories[state.category!].title)} root>
      {hidden ? (
        <Note tone="bad" text={tx('Your listing is hidden: a licence is missing or expired.')} action={tx('Fix')} onAction={() => router.push('/compliance')} />
      ) : null}
      <Section>
        <SectionTitle title={tx('New requests')} />
      </Section>
      <List items={hidden ? [] : state.bookings.filter(b => b.status === 'new')} empty={tx('No new requests')} />
      <Section>
        <SectionTitle title={tx('In progress')} />
      </Section>
      <List items={state.bookings.filter(b => b.status === 'active')} empty={tx('Nothing in progress')} />
    </Screen>
  );
}

const tabs: Booking['status'][] = ['new', 'active', 'done', 'declined'];

export function Bookings() {
  const { state } = useStore();
  const tx = useTx();
  const [tab, setTab] = useState(0);
  return (
    <Screen title={tx('Bookings')} root top={<Segments items={tabs.map(t => tx(statusLook[t][0]))} value={tab} onChange={setTab} />}>
      <List items={state.bookings.filter(b => b.status === tabs[tab])} empty={tx('No bookings here')} />
    </Screen>
  );
}

/** Price for each medicine, a discount and a delivery time. */
function Quote({ booking, onSend }: { booking: Booking; onSend: (amount: number, summary: string) => void }) {
  const tx = useTx();
  const items = booking.items ?? [];
  const [prices, setPrices] = useState<string[]>(items.map(() => ''));
  const [discount, setDiscount] = useState('0');
  const [eta, setEta] = useState('45');
  const off = Number(discount);
  const sum = prices.reduce((t, p) => t + Number(p), 0);
  const total = Math.round(sum * (100 - off)) / 100;
  const ok = prices.every(p => Number(p) > 0) && off >= 0 && off < 100 && Number(eta) > 0;
  return (
    <Section>
      <T size={15} weight={700}>
        {tx('Send your quote')}
      </T>
      <Note text={tx('Check the prescription first. Schedule X medicines cannot be sold online.')} />
      {items.map((item, i) => (
        <Field key={item} label={item} placeholder="₹" keyboardType="decimal-pad" value={prices[i]} onChangeText={v => setPrices(p => p.map((x, j) => (j === i ? v : x)))} />
      ))}
      <Field label={tx('Discount %')} keyboardType="number-pad" value={discount} onChangeText={setDiscount} />
      <Field label={tx('Delivery in minutes')} keyboardType="number-pad" value={eta} onChangeText={setEta} />
      <KV k={tx('Quote total')} v={inr(ok ? total : 0)} strong />
      <Button title={tx('Submit quote')} disabled={!ok} onPress={() => onSend(total, `${inr(total)}, ${eta} min`)} />
    </Section>
  );
}

function StepPanel({ booking, onDone }: { booking: Booking; onDone: (entry?: string, more?: Partial<Booking>) => void }) {
  const tx = useTx();
  const { state } = useStore();
  const [text, setText] = useState('');
  const [picked, setPicked] = useState('');
  const step = stepOf(booking)!;
  const title = tx(step.title);
  switch (step.kind) {
    case 'code':
      return <CodeCheck title={title} expected={booking.code} onOk={() => onDone('Verified')} />;
    case 'quote':
      return <Quote booking={booking} onSend={(amount, summary) => onDone(summary, { amount })} />;
    case 'assign':
      return (
        <Section>
          <T size={15} weight={700}>
            {title}
          </T>
          {state.staff.map(p => (
            <Radio key={p.id} title={p.name} on={picked === p.name} onPress={() => setPicked(p.name)} />
          ))}
          <Button title={tx('Assign')} disabled={!picked} onPress={() => onDone(picked)} />
        </Section>
      );
    case 'write':
      return (
        <Section>
          <Field label={title} multiline value={text} onChangeText={setText} />
          <Note text={tx('Do not prescribe Schedule X or narcotic medicines on a teleconsultation.')} />
          <Button title={tx('Send to patient')} disabled={!text.trim()} onPress={() => onDone(text.trim())} />
        </Section>
      );
    case 'photo':
      return (
        <Section>
          <PhotoInput label={title} uri={text || undefined} onChange={setText} />
          <Button title={tx('Upload report')} disabled={!text} onPress={() => onDone(text)} />
        </Section>
      );
    case 'action':
      return (
        <Section>
          <Button
            title={title}
            onPress={() => {
              if (booking.work === 'video') {
                notify(tx('Demo build: calls come with the backend'));
              }
              onDone();
            }}
          />
        </Section>
      );
    case 'wait':
      return (
        <Section>
          <Note text={title} />
          <Button kind="outline" title={tx('Demo: next update')} onPress={() => onDone()} />
        </Section>
      );
  }
}

export function BookingDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state, set } = useStore();
  const tx = useTx();
  const booking = state.bookings.find(b => b.id === id);
  if (!booking) {
    return (
      <Screen title={tx('Not found')}>
        <Note text={tx('This booking is no longer here.')} />
      </Screen>
    );
  }
  const change = (to: (b: Booking) => Booking) => set(s => ({ bookings: s.bookings.map(b => (b.id === id ? to(b) : b)) }));
  return (
    <Screen
      title={booking.title}
      subtitle={booking.id}
      footer={
        booking.status === 'new' ? (
          <Row gap={12} style={styles.fill}>
            <Button kind="softDanger" title={tx('Decline')} style={styles.fill} onPress={() => change(b => ({ ...b, status: 'declined' }))} />
            <Button title={tx('Accept')} style={styles.fill} disabled={listingHidden(state)} onPress={() => change(b => ({ ...b, status: 'active' }))} />
          </Row>
        ) : undefined
      }>
      <Section>
        <Row>
          <T weight={700} style={styles.fill}>
            {booking.when}
          </T>
          <Tag text={tx(statusLook[booking.status][0])} tone={statusLook[booking.status][1]} />
        </Row>
        <T color={colors.sub}>{booking.detail}</T>
        {booking.items?.map(item => <T key={item}>• {item}</T>)}
        {booking.amount ? <KV k={tx('Amount')} v={inr(booking.amount)} strong /> : null}
      </Section>
      {Object.keys(booking.entries).length ? (
        <Section>
          {Object.entries(booking.entries).map(([step, entry]) => (
            <KV key={step} k={tx(step)} v={entry.startsWith('file:') ? tx('Added') : entry} />
          ))}
        </Section>
      ) : null}
      {booking.disputed ? <Note tone="bad" text={tx('The customer raised a dispute. Payment is on hold.')} /> : null}
      {stepOf(booking) ? (
        // The key clears what was typed when the step changes.
        <StepPanel key={booking.step} booking={booking} onDone={(entry, more) => change(b => advance({ ...b, ...more }, entry))} />
      ) : null}
    </Screen>
  );
}

const styles = themed(() => ({ fill: { flex: 1, minWidth: 0 } }));
