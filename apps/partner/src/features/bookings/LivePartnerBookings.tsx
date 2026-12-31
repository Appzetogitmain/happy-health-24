import React, { useCallback, useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useTx } from '@shared/i18n';
import { colors, radius, space, themed } from '@shared/theme';
import { Button, Divider, Field, Note, Row, Section, SectionTitle, ServiceImage, T, Tag } from '@shared/components/ui';
import { Empty, Item, KV, Segments, Total } from '@shared/components/blocks';
import { notify } from '@shared/components/Toast';
import {
  confirmCodReceiptApi,
  createHealthRecordApi,
  createJobApi,
  createLabRecollectionApi,
  fetchBookingDetailApi,
  fetchBookingHandshakesApi,
  fetchOrgBookingsApi,
  fetchOrgRidersApi,
  fetchPharmacyQuoteRequestsApi,
  issueHandshakeApi,
  publishHealthRecordApi,
  reviewPharmacyRxApi,
  transitionAppointmentApi,
  transitionLabOrderApi,
  transitionPharmacyOrderApi,
  type MobileBookingSummary,
} from '@core/api';
import { PartnerScreen } from '../../components/PartnerUI';
import { useStore } from '../../lib/store';

function inrMinor(minor: number): string {
  return `₹${(minor / 100).toFixed(minor % 100 === 0 ? 0 : 2)}`;
}

export function LivePartnerBookings() {
  const { state } = useStore();
  const tx = useTx();
  const token = state.authToken;
  const [tab, setTab] = useState(0);
  const [items, setItems] = useState<MobileBookingSummary[]>([]);
  const [quoteReqs, setQuoteReqs] = useState<Array<{ id: string; requestGroupId: string | null; title: string; body: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!token) {
      setLoading(false);
      return;
    }
    setError('');
    try {
      const [bk, qr] = await Promise.all([
        fetchOrgBookingsApi(token),
        fetchPharmacyQuoteRequestsApi(token).catch(() => ({ items: [] })),
      ]);
      setItems(bk.items);
      setQuoteReqs(qr.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : tx('Could not load bookings'));
    } finally {
      setLoading(false);
    }
  }, [token, tx]);

  useEffect(() => {
    void load();
    const timer = setInterval(() => void load(), 15_000);
    return () => clearInterval(timer);
  }, [load]);

  const statusGroups = [
    items.filter(b => b.status === 'confirmed'),
    items.filter(b => b.status === 'in_progress'),
    items.filter(b => b.status === 'completed'),
    items.filter(b => b.status === 'cancelled'),
  ];
  const shown = statusGroups[tab] ?? [];

  return (
    <PartnerScreen title={tx('Bookings')} root>
      <Section>
        <Row>
          <View style={styles.fill}>
            <Segments
              items={[
                tx('New ({{n}})', { n: statusGroups[0]!.length }),
                tx('Active ({{n}})', { n: statusGroups[1]!.length }),
                tx('Done'),
                tx('Cancelled'),
              ]}
              value={tab}
              onChange={setTab}
            />
          </View>
          <Button kind="outline" title={tx('Refresh')} onPress={() => void load()} />
        </Row>
      </Section>

      {error ? (
        <Section><Note tone="bad" text={error} /></Section>
      ) : null}

      {quoteReqs.length > 0 && tab === 0 ? (
        <Section>
          <SectionTitle title={tx('Incoming pharmacy quote requests ({{n}})', { n: quoteReqs.length })} />
          {quoteReqs.slice(0, 5).map(qr => (
            <Note key={qr.id} tone="info" text={`${qr.title}: ${qr.body}`} />
          ))}
        </Section>
      ) : null}

      <Section>
        {loading ? (
          <T color={colors.sub}>{tx('Loading bookings...')}</T>
        ) : shown.length === 0 ? (
          <Empty image="clipboard" title={tx('No bookings here')} text={tx('Live customer bookings from the server will appear here.')} />
        ) : (
          shown.map((b, i) => (
            <Item
              key={b.id}
              first={i === 0}
              left={<ServiceImage name="clipboard" box={44} />}
              title={`${b.displayRef} · ${b.category.toUpperCase()}`}
              text={`${b.patientName ?? tx('Patient')}${b.serviceEntity ? ` · ${b.serviceEntity.status}` : ''} · ${b.paymentStatus}`}
              right={<T weight={700}>{inrMinor(b.amounts.totalMinor)}</T>}
              onPress={() => router.push({ pathname: '/bookings/[id]', params: { id: b.id } })}
            />
          ))
        )}
      </Section>
    </PartnerScreen>
  );
}

export function LivePartnerBookingDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state } = useStore();
  const tx = useTx();
  const token = state.authToken;

  const [detail, setDetail] = useState<Awaited<ReturnType<typeof fetchBookingDetailApi>> | null>(null);
  const [riders, setRiders] = useState<Array<{ id: string; displayName: string; username: string | null }>>([]);
  const [handshakes, setHandshakes] = useState<
    Array<{ challengeId: string; jobId: string; stageId: string; verifierContext: string; status: string }>
  >([]);
  const [issuedCode, setIssuedCode] = useState<{ stageId: string; code: string } | null>(null);
  const [noteText, setNoteText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!token || !id) return;
    setError('');
    try {
      const d = await fetchBookingDetailApi(token, id);
      setDetail(d);
      const [hs, rd] = await Promise.all([
        fetchBookingHandshakesApi(token, id).catch(() => ({ items: [] })),
        fetchOrgRidersApi(token, d.organizationId).catch(() => ({ items: [] })),
      ]);
      setHandshakes(hs.items);
      setRiders(rd.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : tx('Could not load booking'));
    }
  }, [token, id, tx]);

  useEffect(() => {
    void load();
    const timer = setInterval(() => void load(), 15_000);
    return () => clearInterval(timer);
  }, [load]);

  const runAction = async (fn: () => Promise<unknown>, okMsg: string) => {
    setBusy(true);
    setError('');
    try {
      await fn();
      notify(okMsg);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : tx('Action failed'));
    } finally {
      setBusy(false);
    }
  };

  if (!id || (!detail && !error)) {
    return (
      <PartnerScreen title={tx('Booking')}>
        <Section><T color={colors.sub}>{tx('Loading booking...')}</T></Section>
      </PartnerScreen>
    );
  }

  if (!detail) {
    return (
      <PartnerScreen title={tx('Booking')}>
        <Section><Note tone="bad" text={error || tx('Booking not found')} /></Section>
      </PartnerScreen>
    );
  }

  const se = detail.serviceEntity;
  const job = detail.activeJob;

  const assignRider = (jobType: 'pharmacy_delivery' | 'lab_collection' | 'doctor_visit', workerId?: string) =>
    runAction(
      async () => {
        await createJobApi(token!, detail.organizationId, {
          bookingId: detail.id,
          branchId: detail.branchId,
          jobType,
          ...(workerId ? { assignedWorkerId: workerId } : {}),
          codAmountMinor: detail.paymentStatus === 'unpaid' && detail.latestPayment?.method === 'cod' ? detail.amounts.totalMinor : 0,
        });
        if (detail.category === 'pharmacy' && se && se.status === 'ready') {
          await transitionPharmacyOrderApi(token!, se.id, 'assigned');
        }
        if (detail.category === 'laboratory' && se && se.status === 'booked') {
          await transitionLabOrderApi(token!, se.id, 'assigned');
        }
      },
      tx('Rider job created'),
    );

  const issuePickupHandshake = () =>
    job &&
    runAction(
      async () => {
        const res = await issueHandshakeApi(token!, job.id, {
          stageId: detail.category === 'pharmacy' ? 'pickup' : 'handover',
          holderAccountId: state.accountId ?? detail.organizationId,
          verifierContext: 'rider',
        });
        if (res.code) setIssuedCode({ stageId: res.stageId, code: res.code });
      },
      tx('4-digit handshake issued'),
    );

  return (
    <PartnerScreen title={detail.displayRef} subtitle={`${detail.category.toUpperCase()} · ${detail.status}`}>
      <ScrollView contentContainerStyle={styles.scroll}>
        {error ? (
          <Section><Note tone="bad" text={error} /></Section>
        ) : null}

        <Section style={styles.card}>
          <Row gap={8}>
            <Tag text={detail.category.toUpperCase()} tone="info" />
            <Tag text={detail.status} tone={detail.status === 'completed' ? 'ok' : detail.status === 'cancelled' ? 'bad' : 'warn'} />
            <Tag text={`Payment: ${detail.paymentStatus}`} tone={detail.paymentStatus === 'captured' || detail.paymentStatus === 'cash_collected' ? 'ok' : 'plain'} />
            <Button kind="outline" title={tx('Refresh')} onPress={() => void load()} />
          </Row>
          <KV k={tx('Patient')} v={detail.patientName ?? tx('Patient')} />
          {detail.branchAddress ? <KV k={tx('Branch')} v={detail.branchAddress} /> : null}
          {detail.scheduledStartAt ? <KV k={tx('Scheduled')} v={new Date(detail.scheduledStartAt).toLocaleString()} /> : null}
          {se ? <KV k={tx('Fulfillment')} v={se.status} strong /> : null}
          {se?.rxStatus && se.rxStatus !== 'not_required' ? <KV k={tx('Rx status')} v={se.rxStatus} /> : null}
          {job ? <KV k={tx('Active job')} v={`${job.status} · stage: ${job.currentStageId}`} /> : null}
        </Section>

        {issuedCode ? (
          <Section style={styles.card}>
            <Note tone="ok" text={tx('Share {{stage}} code with rider: {{code}}', { stage: issuedCode.stageId, code: issuedCode.code })} />
          </Section>
        ) : null}

        {se && detail.category === 'doctor' ? (
          <Section style={styles.card}>
            <SectionTitle title={tx('Doctor consultation actions')} />
            {se.mediaStatus === 'unconfigured' ? (
              <Note tone="info" text={tx('Teleconsult media SDK is deferred; status updates still sync live.')} />
            ) : null}
            {se.status === 'scheduled' ? (
              <Row gap={8}>
                <Button title={tx('Check in')} disabled={busy} onPress={() => void runAction(() => transitionAppointmentApi(token!, se.id, 'checked_in'), tx('Checked in'))} />
                <Button kind="outline" title={tx('Start consult')} disabled={busy} onPress={() => void runAction(() => transitionAppointmentApi(token!, se.id, 'in_consultation'), tx('In consultation'))} />
              </Row>
            ) : null}
            {se.status === 'checked_in' ? (
              <Button title={tx('Start consultation')} disabled={busy} onPress={() => void runAction(() => transitionAppointmentApi(token!, se.id, 'in_consultation'), tx('In consultation'))} />
            ) : null}
            {se.status === 'in_consultation' ? (
              <>
                <Field label={tx('Prescription / clinical note')} value={noteText} onChangeText={setNoteText} placeholder={tx('Enter advice & medicines')} />
                <Button
                  title={tx('Save prescription & complete')}
                  disabled={busy}
                  onPress={() =>
                    void runAction(async () => {
                      let recId: string | undefined;
                      if (noteText.trim().length > 0) {
                        const rec = await createHealthRecordApi(token!, {
                          patientId: detail.patientId,
                          recordType: 'prescription',
                          title: `Prescription · ${detail.displayRef}`,
                          clinicalNote: noteText.trim(),
                        });
                        await publishHealthRecordApi(token!, rec.id);
                        recId = rec.id;
                      }
                      await transitionAppointmentApi(token!, se.id, 'completed', recId);
                    }, tx('Appointment completed'))
                  }
                />
              </>
            ) : null}
          </Section>
        ) : null}

        {se && detail.category === 'pharmacy' ? (
          <Section style={styles.card}>
            <SectionTitle title={tx('Pharmacy actions')} />
            {se.rxStatus === 'pending_review' ? (
              <Row gap={8}>
                <Button title={tx('Approve Rx')} disabled={busy} onPress={() => void runAction(() => reviewPharmacyRxApi(token!, se.id, 'approved'), tx('Rx approved'))} />
                <Button kind="outline" title={tx('Clarify')} disabled={busy} onPress={() => void runAction(() => reviewPharmacyRxApi(token!, se.id, 'clarification_requested'), tx('Clarification requested'))} />
                <Button kind="danger" title={tx('Reject Rx')} disabled={busy} onPress={() => void runAction(() => reviewPharmacyRxApi(token!, se.id, 'rejected'), tx('Rx rejected'))} />
              </Row>
            ) : null}
            {se.status === 'accepted' ? (
              <Button title={tx('Mark packed')} disabled={busy} onPress={() => void runAction(() => transitionPharmacyOrderApi(token!, se.id, 'packed'), tx('Order packed'))} />
            ) : null}
            {se.status === 'packed' ? (
              <Button title={tx('Mark ready')} disabled={busy} onPress={() => void runAction(() => transitionPharmacyOrderApi(token!, se.id, 'ready'), tx('Order ready'))} />
            ) : null}
            {se.status === 'ready' ? (
              <>
                <Button kind="outline" title={tx('Self-pickup complete')} disabled={busy} onPress={() => void runAction(() => transitionPharmacyOrderApi(token!, se.id, 'self_picked_up'), tx('Completed by self-pickup'))} />
                <Divider />
                <T weight={600}>{tx('Assign delivery rider')}</T>
                {riders.length === 0 ? (
                  <Button title={tx('Post open delivery offer')} disabled={busy} onPress={() => void assignRider('pharmacy_delivery')} />
                ) : (
                  riders.map(r => (
                    <Button
                      key={r.id}
                      title={tx('Assign {{name}}', { name: r.displayName })}
                      disabled={busy}
                      onPress={() => void assignRider('pharmacy_delivery', r.id)}
                    />
                  ))
                )}
              </>
            ) : null}
            {job && (job.status === 'accepted' || job.status === 'in_progress') ? (
              <Button kind="outline" title={tx('Issue rider pickup 4-digit code')} disabled={busy} onPress={() => void issuePickupHandshake()} />
            ) : null}
            {job && job.codCollectedMinor > 0 ? (
              <Button
                title={tx('Confirm COD cash receipt ({{amt}})', { amt: inrMinor(job.codCollectedMinor) })}
                disabled={busy}
                onPress={() => void runAction(() => confirmCodReceiptApi(token!, detail.organizationId, job.id), tx('COD receipt confirmed'))}
              />
            ) : null}
          </Section>
        ) : null}

        {se && detail.category === 'laboratory' ? (
          <Section style={styles.card}>
            <SectionTitle title={tx('Laboratory actions')} />
            {se.status === 'booked' ? (
              <>
                {riders.length === 0 ? (
                  <Button title={tx('Post open collection offer')} disabled={busy} onPress={() => void assignRider('lab_collection')} />
                ) : (
                  riders.map(r => (
                    <Button
                      key={r.id}
                      title={tx('Assign phlebotomist {{name}}', { name: r.displayName })}
                      disabled={busy}
                      onPress={() => void assignRider('lab_collection', r.id)}
                    />
                  ))
                )}
                <Button kind="outline" title={tx('Collect at lab centre')} disabled={busy} onPress={() => void runAction(() => transitionLabOrderApi(token!, se.id, 'collected'), tx('Sample collected'))} />
              </>
            ) : null}
            {se.status === 'assigned' ? (
              <Button title={tx('Mark sample collected')} disabled={busy} onPress={() => void runAction(() => transitionLabOrderApi(token!, se.id, 'collected'), tx('Sample collected'))} />
            ) : null}
            {se.status === 'collected' ? (
              <Row gap={8}>
                <Button title={tx('Receive at lab')} disabled={busy} onPress={() => void runAction(() => transitionLabOrderApi(token!, se.id, 'received_at_lab'), tx('Sample received'))} />
                <Button kind="danger" title={tx('Reject sample')} disabled={busy} onPress={() => void runAction(() => transitionLabOrderApi(token!, se.id, 'sample_rejected'), tx('Sample rejected'))} />
              </Row>
            ) : null}
            {se.status === 'received_at_lab' ? (
              <Row gap={8}>
                <Button title={tx('Start processing')} disabled={busy} onPress={() => void runAction(() => transitionLabOrderApi(token!, se.id, 'processing'), tx('Processing started'))} />
                <Button kind="danger" title={tx('Reject sample')} disabled={busy} onPress={() => void runAction(() => transitionLabOrderApi(token!, se.id, 'sample_rejected'), tx('Sample rejected'))} />
              </Row>
            ) : null}
            {se.status === 'sample_rejected' ? (
              <Button title={tx('Create recollection order')} disabled={busy} onPress={() => void runAction(() => createLabRecollectionApi(token!, se.id), tx('Recollection created'))} />
            ) : null}
            {se.status === 'processing' ? (
              <>
                <Field label={tx('Report summary')} value={noteText} onChangeText={setNoteText} placeholder={tx('Signed lab report findings')} />
                <Button
                  title={tx('Publish signed report & complete')}
                  disabled={busy}
                  onPress={() =>
                    void runAction(async () => {
                      const rec = await createHealthRecordApi(token!, {
                        patientId: detail.patientId,
                        recordType: 'lab_report',
                        title: `Lab Report · ${detail.displayRef}`,
                        clinicalNote: noteText.trim() || 'Report published by laboratory.',
                      });
                      await publishHealthRecordApi(token!, rec.id);
                      await transitionLabOrderApi(token!, se.id, 'report_published', rec.id);
                    }, tx('Report published — payout eligible'))
                  }
                />
              </>
            ) : null}
          </Section>
        ) : null}

        {se && detail.category === 'ambulance' ? (
          <Section style={styles.card}>
            <SectionTitle title={tx('Ambulance trip')} />
            <KV k={tx('Trip status')} v={se.status} strong />
            <KV k={tx('Request kind')} v={se.requestKind ?? 'immediate'} />
            <KV k={tx('Estimated fare')} v={inrMinor(se.fareEstimateMinor ?? detail.amounts.totalMinor)} />
            {se.finalFareMinor !== null && se.finalFareMinor !== undefined ? (
              <KV k={tx('Final fare')} v={`${inrMinor(se.finalFareMinor)} (${se.fareStatus ?? 'pending_review'})`} />
            ) : null}
            <Note tone="info" text={tx('Driver transitions trip stages from the Rider app. Unassigned immediate trips broadcast to all approved online ambulance orgs.')} />
          </Section>
        ) : null}

        {handshakes.length > 0 ? (
          <Section style={styles.card}>
            <SectionTitle title={tx('Handshakes')} />
            {handshakes.map(h => (
              <KV key={h.challengeId} k={h.stageId} v={`${h.status} · verifier: ${h.verifierContext}`} />
            ))}
          </Section>
        ) : null}

        <Section style={styles.card}>
          <SectionTitle title={tx('Amount breakdown')} />
          <KV k={tx('Subtotal')} v={inrMinor(detail.amounts.subtotalMinor)} />
          <KV k={tx('Platform fee')} v={inrMinor(detail.amounts.platformFeeMinor)} />
          <KV k={tx('Delivery fee')} v={inrMinor(detail.amounts.deliveryFeeMinor)} />
          <KV k={tx('Tax')} v={inrMinor(detail.amounts.taxMinor)} />
          <Divider />
          <Total k={tx('Total')} v={inrMinor(detail.amounts.totalMinor)} />
        </Section>
      </ScrollView>
    </PartnerScreen>
  );
}

const styles = themed(() => ({
  fill: { flex: 1 },
  scroll: { paddingBottom: 48 },
  card: {
    marginHorizontal: space.gutter,
    marginBottom: space.section,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
}));
