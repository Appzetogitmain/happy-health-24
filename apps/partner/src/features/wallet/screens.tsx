import React from 'react';
import { useTx } from '@shared/i18n';
import { Note, Row, Section, SectionTitle, T, Tag } from '@shared/components/ui';
import { KV } from '@shared/components/blocks';
import { Screen } from '@core/kit';
import { inr } from '@core/rules';
import { settle } from '../../engines/money';
import { useStore } from '../../lib/store';

export function Wallet() {
  const { state } = useStore();
  const tx = useTx();
  const lines = state.bookings.filter(b => b.status === 'done').map(b => ({ b, s: settle(b.amount, b.work === 'order') }));
  const total = (disputed: boolean) => lines.filter(l => !!l.b.disputed === disputed).reduce((t, l) => t + l.s.net, 0);
  return (
    <Screen title={tx('Wallet')} root>
      <Section>
        <KV k={tx('Ready for payout')} v={inr(total(false))} strong />
        <KV k={tx('On hold (disputes)')} v={inr(total(true))} />
        <Note text={tx('Sample rates for the demo. No money moves.')} />
      </Section>
      {lines.map(({ b, s }) => (
        <Section key={b.id}>
          <Row>
            <T weight={700}>{b.id}</T>
            {b.disputed ? <Tag tone="bad" text={tx('On hold')} /> : null}
          </Row>
          <SectionTitle title={b.title} />
          <KV k={tx('Order amount')} v={inr(s.gross)} />
          <KV k={tx('Platform fee')} v={inr(-s.fee)} />
          <KV k={tx('GST on fee')} v={inr(-s.gst)} />
          {s.tcs ? <KV k="TCS" v={inr(-s.tcs)} /> : null}
          <KV k="TDS" v={inr(-s.tds)} />
          <KV k={tx('You receive')} v={inr(s.net)} strong />
        </Section>
      ))}
    </Screen>
  );
}
