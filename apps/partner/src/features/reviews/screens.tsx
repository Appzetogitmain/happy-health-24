import React, { useState } from 'react';
import { View } from 'react-native';
import { useTx } from '@shared/i18n';
import { colors, themed } from '@shared/theme';
import { Button, Divider, Field, Note, Rating, Row, T, Tag } from '@shared/components/ui';
import { Card, Empty, KV, Segments } from '@shared/components/blocks';
import { notify } from '@shared/components/Toast';
import { inr } from '@core/rules';
import { PartnerScreen, PhotoDropzone } from '../../components/PartnerUI';
import { defaultDisputes } from '../../categories/registry';
import { md3, md3Space } from '../../theme/md3';
import { useStore } from '../../lib/store';

export function Reviews() {
  const { state, set } = useStore();
  const tx = useTx();
  const [tab, setTab] = useState(0);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [disputeReplies, setDisputeReplies] = useState<Record<string, string>>({});

  const reviews = state.reviews ?? [];
  const disputes = state.disputes ?? [];
  const openCount = disputes.filter(d => d.status === 'open').length;

  return (
    <PartnerScreen
      title={tx('Ratings and disputes')}
      top={
        <Segments
          items={[
            reviews.length ? `${tx('Reviews')} ${reviews.length}` : tx('Reviews'),
            openCount ? `${tx('Disputes')} ${openCount}` : tx('Disputes'),
          ]}
          value={tab}
          onChange={setTab}
        />
      }>
      {tab === 0 ? (
        <View style={styles.listPad}>
          {reviews.length ? (
            reviews.map(rv => (
              <Card key={rv.id} style={styles.cardGap}>
                <Row>
                  <View style={styles.fill}>
                    <T size={15} weight={600} color={md3.onSurface}>
                      {rv.patient}
                    </T>
                    <T size={12.5} color={md3.onSurfaceVariant}>
                      {`${rv.bookingId}, ${rv.date}`}
                    </T>
                  </View>
                  <Rating value={`${rv.rating}.0`} />
                </Row>
                <T size={14} color={md3.onSurface}>
                  {rv.comment}
                </T>
                {rv.reply ? (
                  <Note tone="info" text={`${tx('Your public reply')}: ${rv.reply}`} />
                ) : (
                  <View style={styles.cardGap}>
                    <Field
                      label={tx('Public reply')}
                      multiline
                      placeholder={tx('Thank the patient or address their feedback clearly')}
                      value={drafts[rv.id] ?? ''}
                      onChangeText={t => setDrafts(d => ({ ...d, [rv.id]: t }))}
                    />
                    <Button
                      small
                      title={tx('Post reply')}
                      disabled={!(drafts[rv.id] ?? '').trim()}
                      onPress={() => {
                        set(s => ({
                          reviews: (s.reviews ?? []).map(x =>
                            x.id === rv.id ? { ...x, reply: (drafts[rv.id] ?? '').trim() } : x,
                          ),
                        }));
                        notify(tx('Public reply posted'));
                      }}
                    />
                  </View>
                )}
              </Card>
            ))
          ) : (
            <Empty
              image="helpdesk"
              title={tx('No reviews yet')}
              text={tx('Patient ratings appear here after completed visits.')}
            />
          )}
        </View>
      ) : null}

      {tab === 1 ? (
        <View style={styles.listPad}>
          {disputes.length ? (
            disputes.map(ds => (
              <Card key={ds.id} style={styles.cardGap}>
                <Row>
                  <View style={styles.fill}>
                    <T size={15} weight={600} color={md3.onSurface}>
                      {ds.title}
                    </T>
                    <T size={12.5} color={md3.onSurfaceVariant}>
                      {tx('Booking {{id}}', { id: ds.bookingId })}
                    </T>
                  </View>
                  <Tag
                    tone={ds.status === 'resolved' ? 'ok' : ds.status === 'under_review' ? 'info' : 'bad'}
                    text={tx(ds.status === 'resolved' ? 'Resolved' : ds.status === 'under_review' ? 'Under review' : 'Needs reply')}
                  />
                </Row>
                <T size={14} color={md3.onSurfaceVariant}>
                  {ds.reason}
                </T>
                <KV
                  k={ds.status === 'resolved' ? tx('Amount released') : tx('Payout on hold')}
                  v={inr(ds.amount)}
                  strong
                  color={ds.status === 'resolved' ? colors.good : colors.bad}
                />
                <Divider />
                {ds.status === 'resolved' ? (
                  <Note tone="ok" text={tx('Resolved. Any held payout moves to your next settlement batch.')} />
                ) : ds.partnerReply ? (
                  <View style={styles.cardGap}>
                    <Note tone="info" text={`${tx('Evidence submitted')}: ${ds.partnerReply}`} />
                    <Button
                      small
                      kind="outline"
                      title={tx('Mark resolved (demo)')}
                      onPress={() => {
                        set(s => ({
                          disputes: (s.disputes ?? []).map(x =>
                            x.id === ds.id ? { ...x, status: 'resolved' } : x,
                          ),
                        }));
                        notify(tx('Dispute marked resolved'));
                      }}
                    />
                  </View>
                ) : (
                  <>
                    <Field
                      label={tx('Your response')}
                      multiline
                      placeholder={tx('Share context or timeline for the support team')}
                      value={disputeReplies[ds.id] ?? ''}
                      onChangeText={t => setDisputeReplies(d => ({ ...d, [ds.id]: t }))}
                    />
                    <PhotoDropzone
                      label={tx('Attach supporting evidence')}
                      uri={ds.attachmentUri}
                      onChange={uri =>
                        set(s => ({
                          disputes: (s.disputes ?? []).map(x => (x.id === ds.id ? { ...x, attachmentUri: uri } : x)),
                        }))
                      }
                    />
                    <Button
                      small
                      title={tx('Send response')}
                      disabled={!(disputeReplies[ds.id] ?? '').trim()}
                      onPress={() => {
                        set(s => ({
                          disputes: (s.disputes ?? []).map(x =>
                            x.id === ds.id
                              ? { ...x, partnerReply: (disputeReplies[ds.id] ?? '').trim(), status: 'under_review' }
                              : x,
                          ),
                        }));
                        notify(tx('Response sent for review'));
                      }}
                    />
                  </>
                )}
              </Card>
            ))
          ) : (
            <Empty
              image="shield"
              title={tx('No open disputes')}
              text={tx('Payouts are clear.')}
              action={tx('Preview sample dispute')}
              onAction={() => set(() => ({ disputes: defaultDisputes }))}
            />
          )}
        </View>
      ) : null}
    </PartnerScreen>
  );
}

const styles = themed(() => ({
  fill: { flex: 1, minWidth: 0 },
  listPad: { paddingHorizontal: md3Space.md, paddingVertical: md3Space.md, gap: md3Space.sm },
  cardGap: { gap: md3Space.sm },
}));
