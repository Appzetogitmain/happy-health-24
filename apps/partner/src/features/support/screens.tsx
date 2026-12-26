import React, { useState } from 'react';
import { View } from 'react-native';
import { useTx } from '@shared/i18n';
import { colors, space, themed } from '@shared/theme';
import { Button, Field, Row, Section, SectionTitle, T, Tag } from '@shared/components/ui';
import { Card, IconBox, Item } from '@shared/components/blocks';
import { notify } from '@shared/components/Toast';
import { Headphones, MessageCircle, Phone } from '../../components/icons';
import { PartnerScreen } from '../../components/PartnerUI';
import { useStore } from '../../lib/store';

const ARTICLES = [
  ['When are T+2 settlements released?', 'Online orders settle T+2 days after OTP handover or report upload.'],
  ['How do COD rider limits work?', 'Riders pause from new cash orders once they hit their set cash limit.'],
  ['Why was my listing hidden automatically?', 'Any expired mandatory licence hides your listing until renewed and approved.'],
];

export function Support() {
  const { state, set } = useStore();
  const tx = useTx();
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const tickets = state.tickets ?? [];

  return (
    <PartnerScreen title={tx('Help and support')}>
      <Section style={styles.gap}>
        <Row gap={12}>
          <IconBox icon={Headphones} tone="ok" box={44} />
          <View style={styles.fill}>
            <T size={15} weight={700}>
              {tx('Partner support desk')}
            </T>
            <T size={12} color={colors.sub}>
              {tx('Priority assistance in English, Hindi and Gujarati.')}
            </T>
          </View>
        </Row>
        <Row gap={8}>
          <Button small icon={Phone} title={tx('Call support')} onPress={() => notify(tx('Demo build: calling connects with live backend'))} style={styles.fill} />
          <Button small kind="outline" icon={MessageCircle} title={tx('Chat')} onPress={() => notify(tx('Demo build: chat connects with live backend'))} style={styles.fill} />
        </Row>
      </Section>

      <Section style={styles.gap}>
        <SectionTitle title={tx('Quick help articles')} />
        {ARTICLES.map(([q, a], i) => (
          <Item key={q} first={i === 0} title={tx(q!)} text={tx(a!)} />
        ))}
      </Section>

      <Section style={styles.gap}>
        <SectionTitle title={tx('Raise a support ticket')} />
        <Field label={tx('Subject')} value={subject} onChangeText={setSubject} placeholder={tx('e.g. Settlement UTR query')} />
        <Field label={tx('Details')} multiline value={message} onChangeText={setMessage} placeholder={tx('Describe the issue or booking ID')} />
        <Button
          title={tx('Submit ticket')}
          disabled={!subject.trim() || !message.trim()}
          onPress={() => {
            set(s => ({
              tickets: [
                {
                  id: `TK-${Math.floor(820 + Math.random() * 150)}`,
                  subject: subject.trim(),
                  message: message.trim(),
                  date: '24 Dec 2026',
                  status: 'open',
                },
                ...(s.tickets ?? []),
              ],
            }));
            setSubject('');
            setMessage('');
            notify(tx('Support ticket raised'));
          }}
        />
      </Section>

      {tickets.length ? (
        <View style={styles.listPad}>
          <SectionTitle title={tx('Your tickets')} />
          {tickets.map(tk => (
            <Card key={tk.id} style={styles.cardGap}>
              <Row>
                <T size={13.5} weight={700} style={styles.fill}>
                  {tk.subject}
                </T>
                <Tag tone={tk.status === 'resolved' ? 'ok' : 'warn'} text={tx(tk.status === 'resolved' ? 'Resolved' : 'Open')} />
              </Row>
              <T size={12} color={colors.sub}>
                {`${tk.id} · ${tk.date}`}
              </T>
              <T size={12.5}>{tk.message}</T>
            </Card>
          ))}
        </View>
      ) : null}
    </PartnerScreen>
  );
}

const styles = themed(() => ({
  fill: { flex: 1, minWidth: 0 },
  gap: { gap: 11 },
  cardGap: { gap: 6 },
  listPad: { paddingHorizontal: space.gutter, paddingVertical: 6, gap: 10 },
}));
