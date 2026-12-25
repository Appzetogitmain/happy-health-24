import React, { useState } from 'react';
import { Linking } from 'react-native';
import { AlertTriangle, HelpCircle, MessageSquare, Phone } from '@shared/icons';
import { useTx } from '@shared/i18n';
import { Button, Field, Note, Row, Section, SectionTitle, T } from '@shared/components/ui';
import { IconBox, Item } from '@shared/components/blocks';
import { notify } from '@shared/components/Toast';
import { Screen } from '@core/kit';

const faqs = [
  { q: 'What if the customer does not share the 4-digit OTP?', a: 'Verify identity and call Rider Support before marking handover.' },
  { q: 'Why are new COD orders blocked?', a: 'Settle collected cash in your Wallet once it reaches the ₹5,000 limit.' },
  { q: 'How do I renew an expired document?', a: 'Open Profile > Documents & KYC and upload the renewed certificate.' },
];

export function Support() {
  const tx = useTx();
  const [issue, setIssue] = useState('');

  return (
    <Screen title={tx('Help & Support')} subtitle={tx('24x7 Rider Assistance')}>
      <Section>
        <Note tone="bad" text={tx('In a medical or road emergency during an active trip, tap Emergency SOS below.')} />
        <Row gap={10}>
          <Button
            kind="danger"
            icon={AlertTriangle}
            title={tx('Emergency SOS')}
            style={{ flex: 1 }}
            onPress={() => Linking.openURL('tel:112').catch(() => notify(tx('Dialer unavailable')))}
          />
          <Button
            kind="solid"
            icon={Phone}
            title={tx('Call Support')}
            style={{ flex: 1 }}
            onPress={() => Linking.openURL('tel:18001232424').catch(() => notify(tx('Dialer unavailable')))}
          />
        </Row>
      </Section>

      <Section>
        <SectionTitle title={tx('Frequently Asked Questions')} />
        {faqs.map((f, i) => (
          <Item key={f.q} first={i === 0} left={<IconBox icon={HelpCircle} tone="info" />} title={tx(f.q)} text={tx(f.a)} />
        ))}
      </Section>

      <Section>
        <SectionTitle title={tx('Report an Issue')} />
        <Field
          label={tx('Describe your issue')}
          multiline
          placeholder={tx('Order ID, payout question, or app issue...')}
          value={issue}
          onChangeText={setIssue}
        />
        <Button
          kind="outline"
          icon={MessageSquare}
          title={tx('Submit Ticket')}
          disabled={issue.trim().length < 5}
          onPress={() => {
            setIssue('');
            notify(tx('Support ticket submitted. Team will call you shortly.'));
          }}
        />
      </Section>
    </Screen>
  );
}
