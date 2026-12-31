import React, { useCallback, useEffect, useState } from 'react';
import { Modal, ScrollView, View } from 'react-native';
import { colors, radius, space, themed } from '@shared/theme';
import { Button, Chip, Divider, Field, Note, Row, Section, SectionTitle, T, Tag } from '@shared/components/ui';
import { KV, Total } from '@shared/components/blocks';
import { notify } from '@shared/components/Toast';
import { useTx } from '@shared/i18n';
import {
  cancelBooking,
  fetchBookingDetail,
  fetchBookingHandshakes,
  fetchCancelQuote,
  fetchCapacityWindows,
  rescheduleBooking,
  respondToSubstitution,
  submitDoctorReview,
  type LiveBookingSummary,
} from '../lib/api';
import { subscribeUserLiveTracking, type LiveTrackingPoint } from '../lib/firebase';
import { useSession } from '../store/session';

function inrMinor(minor: number): string {
  return `₹${(minor / 100).toFixed(minor % 100 === 0 ? 0 : 2)}`;
}

export function LiveBookingDetailModal({
  bookingId,
  onClose,
  onChanged,
}: {
  bookingId: string | null;
  onClose: () => void;
  onChanged: () => void;
}) {
  const tx = useTx();
  const { session } = useSession();
  const token = session.authToken;

  const [detail, setDetail] = useState<
    | (LiveBookingSummary & {
        branchAddress: string | null;
        enrollmentId?: string;
        items: Array<{ offeringId: string; titleSnapshot: string; unitPriceMinor: number; qty: number; lineTotalMinor: number }>;
        amounts: { subtotalMinor: number; platformFeeMinor: number; deliveryFeeMinor: number; taxMinor: number; totalMinor: number; currency: string };
        latestPayment: { id: string; method: string; status: string; provider: string } | null;
      })
    | null
  >(null);
  const [handshakes, setHandshakes] = useState<
    Array<{ challengeId: string; stageId: string; verifierContext: string; status: string; expiresAt: string }>
  >([]);
  const [cancelQuote, setCancelQuote] = useState<{ refundPercent: number; refundMinor: number; penaltyMinor: number } | null>(null);
  const [rescheduleSlots, setRescheduleSlots] = useState<Array<{ id: string; startAt: string; availableUnits: number }>>([]);
  const [showReschedule, setShowReschedule] = useState(false);
  const [liveLoc, setLiveLoc] = useState<LiveTrackingPoint | null>(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!bookingId || !token) return;
    setLoading(true);
    setError('');
    try {
      const [d, hs] = await Promise.all([
        fetchBookingDetail(token, bookingId),
        fetchBookingHandshakes(token, bookingId).catch(() => ({ items: [] })),
      ]);
      setDetail(d);
      setHandshakes(hs.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : tx('Could not load booking'));
    } finally {
      setLoading(false);
    }
  }, [bookingId, token, tx]);

  useEffect(() => {
    if (!bookingId) return;
    setCancelQuote(null);
    setLiveLoc(null);
    void load();
    const timer = setInterval(() => void load(), 15_000);
    const unsubRtdb = subscribeUserLiveTracking(bookingId, setLiveLoc);
    return () => {
      clearInterval(timer);
      unsubRtdb();
    };
  }, [bookingId, load]);

  if (!bookingId) return null;

  const se = detail?.serviceEntity;
  const pendingSubs = se?.items?.filter(i => i.substitutedFromOfferingId && !i.approvedByPatient) ?? [];

  const handleReschedule = async (newWindowId: string) => {
    if (!token) return;
    setBusy(true);
    try {
      await rescheduleBooking(token, bookingId, newWindowId);
      notify(tx('Booking rescheduled'));
      setShowReschedule(false);
      onChanged();
      void load();
    } catch (err) {
      notify(err instanceof Error ? err.message : tx('Could not reschedule booking'));
    } finally {
      setBusy(false);
    }
  };

  const handleCancelQuote = async () => {
    if (!token) return;
    setBusy(true);
    try {
      setCancelQuote(await fetchCancelQuote(token, bookingId));
    } catch (err) {
      notify(err instanceof Error ? err.message : tx('Could not compute refund'));
    } finally {
      setBusy(false);
    }
  };

  const handleCancel = async () => {
    if (!token) return;
    setBusy(true);
    try {
      await cancelBooking(token, bookingId, 'user_cancelled');
      notify(tx('Booking cancelled'));
      onChanged();
      void load();
    } catch (err) {
      notify(err instanceof Error ? err.message : tx('Could not cancel booking'));
    } finally {
      setBusy(false);
    }
  };

  const handleSubResponse = async (replacementOfferingId: string, approved: boolean) => {
    if (!token || !se) return;
    setBusy(true);
    try {
      await respondToSubstitution(token, se.id, replacementOfferingId, approved);
      notify(approved ? tx('Substitution approved') : tx('Substitution rejected'));
      void load();
    } catch (err) {
      notify(err instanceof Error ? err.message : tx('Could not respond to substitution'));
    } finally {
      setBusy(false);
    }
  };

  const handleReview = async () => {
    if (!token || !se) return;
    setBusy(true);
    try {
      await submitDoctorReview(token, se.id, rating, comment.trim());
      notify(tx('Thank you for your review'));
      setComment('');
    } catch (err) {
      notify(err instanceof Error ? err.message : tx('Could not submit review'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <View style={styles.root}>
        <ScrollView contentContainerStyle={styles.scroll}>
          <Section>
            <Row>
              <View style={styles.fill}>
                <T size={18} weight={700}>{detail?.displayRef ?? tx('Booking details')}</T>
                <T size={12.5} color={colors.sub}>
                  {detail?.orgDisplayName ?? ''}
                  {detail?.branchName ? ` · ${detail.branchName}` : ''}
                </T>
              </View>
              <Button kind="outline" title={tx('Refresh')} onPress={() => void load()} />
              <Button kind="outline" title={tx('Close')} onPress={onClose} />
            </Row>
          </Section>

          {error ? (
            <Section><Note tone="bad" text={error} /></Section>
          ) : null}

          {loading && !detail ? (
            <Section><T color={colors.sub}>{tx('Loading details...')}</T></Section>
          ) : detail ? (
            <>
              <Section style={styles.card}>
                <Row gap={8}>
                  <Tag text={detail.category.toUpperCase()} tone="info" />
                  <Tag text={detail.status} tone={detail.status === 'completed' ? 'ok' : detail.status === 'cancelled' ? 'bad' : 'warn'} />
                  <Tag text={`Payment: ${detail.paymentStatus}`} tone={detail.paymentStatus === 'captured' || detail.paymentStatus === 'cash_collected' ? 'ok' : 'plain'} />
                </Row>
                {detail.patientName ? <KV k={tx('Patient')} v={detail.patientName} /> : null}
                {detail.branchAddress ? <KV k={tx('Location')} v={detail.branchAddress} /> : null}
                {detail.scheduledStartAt ? <KV k={tx('Scheduled')} v={new Date(detail.scheduledStartAt).toLocaleString()} /> : null}
                {se ? <KV k={tx('Fulfillment')} v={se.status} strong /> : null}
                {se?.rxStatus && se.rxStatus !== 'not_required' ? <KV k={tx('Prescription')} v={se.rxStatus} /> : null}
                {se?.collectionMode ? <KV k={tx('Collection')} v={se.collectionMode} /> : null}
                {se?.mediaStatus === 'unconfigured' ? (
                  <Note tone="info" text={tx('Teleconsult media SDK is deferred; appointment status still updates live.')} />
                ) : null}
                {detail.activeJob ? (
                  <KV k={tx('Assigned job')} v={`${detail.activeJob.status} (${detail.activeJob.currentStageId})`} />
                ) : null}
              </Section>

              {liveLoc ? (
                <Section style={styles.card}>
                  <SectionTitle title={tx('Live tracking')} />
                  <KV k={tx('Coordinates')} v={`${liveLoc.lat.toFixed(5)}, ${liveLoc.lng.toFixed(5)}`} />
                  {liveLoc.etaSeconds !== null ? (
                    <KV k={tx('Estimated ETA')} v={`${Math.max(1, Math.round(liveLoc.etaSeconds / 60))} min`} strong />
                  ) : null}
                  {liveLoc.distanceMeters !== null ? (
                    <KV k={tx('Distance')} v={`${(liveLoc.distanceMeters / 1000).toFixed(1)} km`} />
                  ) : null}
                </Section>
              ) : null}

              {pendingSubs.length > 0 ? (
                <Section style={styles.card}>
                  <SectionTitle title={tx('Substitution approval required')} />
                  {pendingSubs.map(sub => (
                    <Row key={sub.offeringId} gap={8}>
                      <T style={styles.fill}>{tx('Replacement qty: {{q}}', { q: sub.qty })}</T>
                      <Button title={tx('Approve')} disabled={busy} onPress={() => void handleSubResponse(sub.offeringId, true)} />
                      <Button kind="outline" title={tx('Reject')} disabled={busy} onPress={() => void handleSubResponse(sub.offeringId, false)} />
                    </Row>
                  ))}
                </Section>
              ) : null}

              {handshakes.length > 0 ? (
                <Section style={styles.card}>
                  <SectionTitle title={tx('Verification handshakes')} />
                  {handshakes.map(h => (
                    <KV key={h.challengeId} k={h.stageId} v={`${h.status} · verifier: ${h.verifierContext}`} />
                  ))}
                </Section>
              ) : null}

              <Section style={styles.card}>
                <SectionTitle title={tx('Invoice breakdown')} />
                {detail.items.map((item, idx) => (
                  <KV key={`${item.offeringId}-${idx}`} k={`${item.titleSnapshot} × ${item.qty}`} v={inrMinor(item.lineTotalMinor)} />
                ))}
                <Divider />
                <KV k={tx('Subtotal')} v={inrMinor(detail.amounts.subtotalMinor)} />
                <KV k={tx('Platform fee')} v={inrMinor(detail.amounts.platformFeeMinor)} />
                <KV k={tx('Delivery fee')} v={inrMinor(detail.amounts.deliveryFeeMinor)} />
                <KV k={tx('Tax')} v={inrMinor(detail.amounts.taxMinor)} />
                <Divider />
                <Total k={tx('Total')} v={inrMinor(detail.amounts.totalMinor)} />
              </Section>

              {detail.status === 'confirmed' && (detail.category === 'doctor' || detail.category === 'laboratory') ? (
                <Section style={styles.card}>
                  <SectionTitle title={tx('Reschedule')} />
                  {!showReschedule ? (
                    <Button
                      kind="outline"
                      title={tx('Load available slots')}
                      disabled={busy}
                      onPress={() => {
                        setShowReschedule(true);
                        if (!detail.enrollmentId) return;
                        void fetchCapacityWindows(detail.enrollmentId)
                          .then(r => setRescheduleSlots(r.items))
                          .catch(() => setRescheduleSlots([]));
                      }}
                    />
                  ) : rescheduleSlots.length === 0 ? (
                    <Note tone="info" text={tx('No replacement slots published for this enrollment yet.')} />
                  ) : (
                    <Row gap={6} style={{ flexWrap: 'wrap' }}>
                      {rescheduleSlots.map(s => (
                        <Button
                          key={s.id}
                          kind="outline"
                          disabled={busy}
                          title={new Date(s.startAt).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                          onPress={() => void handleReschedule(s.id)}
                        />
                      ))}
                    </Row>
                  )}
                </Section>
              ) : null}

              {detail.status === 'confirmed' ? (
                <Section style={styles.card}>
                  <SectionTitle title={tx('Cancel booking')} />
                  {!cancelQuote ? (
                    <Button kind="outline" title={tx('Check refund estimate')} disabled={busy} onPress={() => void handleCancelQuote()} />
                  ) : (
                    <>
                      <KV k={tx('Refund')} v={`${inrMinor(cancelQuote.refundMinor)} (${cancelQuote.refundPercent}%)`} />
                      <KV k={tx('Cancellation fee')} v={inrMinor(cancelQuote.penaltyMinor)} />
                      <Button kind="danger" title={tx('Confirm cancellation')} disabled={busy} onPress={() => void handleCancel()} />
                    </>
                  )}
                </Section>
              ) : null}

              {detail.category === 'doctor' && se?.status === 'completed' ? (
                <Section style={styles.card}>
                  <SectionTitle title={tx('Rate your doctor')} />
                  <Row gap={6}>
                    {[1, 2, 3, 4, 5].map(n => (
                      <Chip key={n} title={`${n}★`} selected={rating === n} onPress={() => setRating(n)} />
                    ))}
                  </Row>
                  <Field label={tx('Comment')} value={comment} onChangeText={setComment} placeholder={tx('Share your experience')} />
                  <Button title={tx('Submit review')} disabled={busy} onPress={() => void handleReview()} />
                </Section>
              ) : null}
            </>
          ) : null}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = themed(() => ({
  root: { flex: 1, backgroundColor: colors.bg },
  scroll: { paddingBottom: 48 },
  fill: { flex: 1 },
  card: {
    marginHorizontal: space.gutter,
    marginBottom: space.section,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
}));
