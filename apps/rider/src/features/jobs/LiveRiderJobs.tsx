import React, { useCallback, useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useTx } from '@shared/i18n';
import { colors, radius, space, themed } from '@shared/theme';
import { Button, Field, Note, Row, Section, SectionTitle, ServiceImage, T, Tag } from '@shared/components/ui';
import { Empty, Item, KV, Segments } from '@shared/components/blocks';
import { notify } from '@shared/components/Toast';
import { Screen } from '@core/kit';
import {
  acceptJobApi,
  acceptTripApi,
  addLabSpecimenApi,
  collectCodApi,
  declineJobApi,
  fetchBookingDetailApi,
  fetchBookingHandshakesApi,
  fetchJobDetailApi,
  fetchRiderJobsApi,
  fetchRiderTripsApi,
  fetchRiderTripsAvailableApi,
  recordJobEvidenceApi,
  transitionLabOrderApi,
  transitionPharmacyOrderApi,
  transitionTripApi,
  verifyHandshakeApi,
} from '../../lib/api';
import { useStore } from '../../lib/store';
import { TabBottomSpacer } from '../../components/rider/TabBottomSpacer';

function inrMinor(minor: number): string {
  return `₹${(minor / 100).toFixed(minor % 100 === 0 ? 0 : 2)}`;
}

type JobRow = Awaited<ReturnType<typeof fetchRiderJobsApi>>['items'][number] & {
  bookingDisplayRef?: string | null;
  category?: string | null;
};

type TripRow = {
  id: string;
  bookingId: string;
  requestKind: string;
  status: string;
  fareEstimateMinor: number;
  finalFareMinor?: number | null;
};

export function LiveRiderRequests() {
  const { state } = useStore();
  const tx = useTx();
  const token = state.session?.token;
  const orgId = state.session?.partnerId ?? '';

  const [jobs, setJobs] = useState<JobRow[]>([]);
  const [availableTrips, setAvailableTrips] = useState<TripRow[]>([]);
  const [vehicleId, setVehicleId] = useState(state.vehicle ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!token) return;
    setError('');
    try {
      const [j, t] = await Promise.all([
        fetchRiderJobsApi(token),
        fetchRiderTripsAvailableApi(token).catch(() => ({ items: [] })),
      ]);
      setJobs(j.items.filter(x => x.status === 'offered'));
      setAvailableTrips(t.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : tx('Could not load requests'));
    }
  }, [token, tx]);

  useEffect(() => {
    void load();
    const timer = setInterval(() => void load(), 10_000);
    return () => clearInterval(timer);
  }, [load]);

  const acceptJob = async (jobId: string) => {
    if (!token) return;
    setBusy(true);
    try {
      await acceptJobApi(token, jobId);
      notify(tx('Job accepted'));
      router.push({ pathname: '/jobs/[id]', params: { id: `job:${jobId}` } });
    } catch (err) {
      setError(err instanceof Error ? err.message : tx('Could not accept job'));
    } finally {
      setBusy(false);
    }
  };

  const declineJob = async (jobId: string) => {
    if (!token) return;
    setBusy(true);
    try {
      await declineJobApi(token, jobId);
      notify(tx('Job declined'));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : tx('Could not decline job'));
    } finally {
      setBusy(false);
    }
  };

  const acceptTrip = async (tripId: string) => {
    if (!token || !orgId || !vehicleId.trim()) {
      setError(tx('Enter your approved vehicle ID before claiming an ambulance trip.'));
      return;
    }
    setBusy(true);
    try {
      await acceptTripApi(token, tripId, orgId, vehicleId.trim());
      notify(tx('Ambulance trip claimed'));
      router.push({ pathname: '/jobs/[id]', params: { id: `trip:${tripId}` } });
    } catch (err) {
      setError(err instanceof Error ? err.message : tx('Could not claim trip'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen title={tx('New Requests')} root>
      <Section>
        <Row>
          <View style={styles.fill}>
            <T size={12.5} color={colors.sub}>{tx('Live server dispatches')}</T>
          </View>
          <Button kind="outline" title={tx('Refresh')} onPress={() => void load()} />
        </Row>
      </Section>

      {error ? (
        <Section><Note tone="bad" text={error} /></Section>
      ) : null}

      {availableTrips.length > 0 ? (
        <Section style={styles.card}>
          <SectionTitle title={tx('Broadcast ambulance requests ({{n}})', { n: availableTrips.length })} />
          <Field label={tx('Eligible vehicle ID')} value={vehicleId} onChangeText={setVehicleId} placeholder={tx('Mongo Vehicle ID')} />
          {availableTrips.map(t => (
            <Row key={t.id} gap={8}>
              <View style={styles.fill}>
                <T weight={700}>{tx('Ambulance · {{kind}}', { kind: t.requestKind })}</T>
                <T size={12} color={colors.sub}>{tx('Est. {{amt}}', { amt: inrMinor(t.fareEstimateMinor) })}</T>
              </View>
              <Button title={tx('Accept')} disabled={busy} onPress={() => void acceptTrip(t.id)} />
            </Row>
          ))}
        </Section>
      ) : null}

      <Section>
        <SectionTitle title={tx('Partner job offers ({{n}})', { n: jobs.length })} />
        {jobs.length === 0 ? (
          <Empty image="clipboard" title={tx('No job offers right now')} text={tx('Offers from your partner org will appear here.')} />
        ) : (
          jobs.map((j, i) => (
            <View key={j.id} style={styles.card}>
              <Item
                first={i === 0}
                left={<ServiceImage name="clipboard" box={42} />}
                title={`${j.bookingDisplayRef ?? j.jobType} · ${j.jobType}`}
                text={j.codAmountMinor > 0 ? tx('COD: {{amt}}', { amt: inrMinor(j.codAmountMinor) }) : tx('Prepaid / online')}
              />
              <Row gap={8}>
                <Button style={styles.fill} title={tx('Accept')} disabled={busy} onPress={() => void acceptJob(j.id)} />
                <Button style={styles.fill} kind="outline" title={tx('Decline')} disabled={busy} onPress={() => void declineJob(j.id)} />
              </Row>
            </View>
          ))
        )}
      </Section>
      <TabBottomSpacer />
    </Screen>
  );
}

export function LiveRiderJobs() {
  const { state } = useStore();
  const tx = useTx();
  const token = state.session?.token;
  const [tab, setTab] = useState(0);
  const [jobs, setJobs] = useState<JobRow[]>([]);
  const [trips, setTrips] = useState<TripRow[]>([]);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!token) return;
    setError('');
    try {
      const [j, t] = await Promise.all([
        fetchRiderJobsApi(token),
        fetchRiderTripsApi(token).catch(() => ({ items: [] })),
      ]);
      setJobs(j.items.filter(x => x.status !== 'offered'));
      setTrips(t.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : tx('Could not load jobs'));
    }
  }, [token, tx]);

  useEffect(() => {
    void load();
    const timer = setInterval(() => void load(), 15_000);
    return () => clearInterval(timer);
  }, [load]);

  const activeJobs = jobs.filter(j => j.status === 'accepted' || j.status === 'in_progress');
  const doneJobs = jobs.filter(j => j.status === 'completed');
  const otherJobs = jobs.filter(j => j.status === 'declined' || j.status === 'cancelled' || j.status === 'expired');

  const activeTrips = trips.filter(t => !['completed', 'cancelled', 'no_supply'].includes(t.status));
  const doneTrips = trips.filter(t => t.status === 'completed');

  const shownJobs = tab === 0 ? activeJobs : tab === 1 ? doneJobs : otherJobs;
  const shownTrips = tab === 0 ? activeTrips : tab === 1 ? doneTrips : [];

  return (
    <Screen title={tx('My Bookings')} root top={<Segments items={[tx('Ongoing'), tx('Completed'), tx('Closed')]} value={tab} onChange={setTab} />}>
      {error ? <Section><Note tone="bad" text={error} /></Section> : null}
      <Section>
        {shownTrips.map(t => (
          <Item
            key={`trip:${t.id}`}
            left={<ServiceImage name="ambulance" box={42} />}
            title={tx('Ambulance · {{status}}', { status: t.status })}
            text={`${t.requestKind} · ${inrMinor(t.fareEstimateMinor)}`}
            onPress={() => router.push({ pathname: '/jobs/[id]', params: { id: `trip:${t.id}` } })}
          />
        ))}
        {shownJobs.map((j, i) => (
          <Item
            key={`job:${j.id}`}
            first={i === 0 && shownTrips.length === 0}
            left={<ServiceImage name="clipboard" box={42} />}
            title={`${j.bookingDisplayRef ?? j.jobType} · ${j.status}`}
            text={`${j.jobType} · stage: ${j.currentStageId}`}
            onPress={() => router.push({ pathname: '/jobs/[id]', params: { id: `job:${j.id}` } })}
          />
        ))}
        {shownJobs.length === 0 && shownTrips.length === 0 ? (
          <Empty image="clipboard" title={tx('No live jobs here')} />
        ) : null}
      </Section>
      <TabBottomSpacer />
    </Screen>
  );
}

export function LiveRiderJobDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state } = useStore();
  const tx = useTx();
  const token = state.session?.token;

  const isTrip = id?.startsWith('trip:') ?? false;
  const rawId = (id ?? '').replace(/^(job:|trip:)/, '');

  const [job, setJob] = useState<Awaited<ReturnType<typeof fetchJobDetailApi>> | null>(null);
  const [booking, setBooking] = useState<Awaited<ReturnType<typeof fetchBookingDetailApi>> | null>(null);
  const [handshakes, setHandshakes] = useState<
    Array<{ challengeId: string; stageId: string; verifierContext: string; status: string }>
  >([]);
  const [codeInput, setCodeInput] = useState('');
  const [barcode, setBarcode] = useState('');
  const [finalFareRupees, setFinalFareRupees] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!token || !rawId) return;
    setError('');
    try {
      if (isTrip) {
        const trips = await fetchRiderTripsApi(token);
        const match = trips.items.find(t => t.id === rawId);
        if (match) {
          setBooking(await fetchBookingDetailApi(token, match.bookingId));
        }
      } else {
        const j = await fetchJobDetailApi(token, rawId);
        setJob(j);
        const [b, hs] = await Promise.all([
          fetchBookingDetailApi(token, j.bookingId),
          fetchBookingHandshakesApi(token, j.bookingId).catch(() => ({ items: [] })),
        ]);
        setBooking(b);
        setHandshakes(hs.items.filter(h => h.status === 'pending' && h.verifierContext === 'rider'));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : tx('Could not load details'));
    }
  }, [token, rawId, isTrip, tx]);

  useEffect(() => {
    void load();
  }, [load]);

  const act = async (fn: () => Promise<unknown>, okMsg: string) => {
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

  const se = booking?.serviceEntity;

  return (
    <Screen title={booking?.displayRef ?? tx('Live Job')} subtitle={isTrip ? tx('Ambulance trip') : job?.jobType ?? ''}>
      <ScrollView contentContainerStyle={styles.scroll}>
        {error ? <Section><Note tone="bad" text={error} /></Section> : null}

        {booking ? (
          <Section style={styles.card}>
            <Row gap={8}>
              <Tag text={booking.category.toUpperCase()} tone="info" />
              <Tag text={se?.status ?? booking.status} tone="warn" />
              <Button kind="outline" title={tx('Refresh')} onPress={() => void load()} />
            </Row>
            <KV k={tx('Patient')} v={booking.patientName ?? tx('Patient')} />
            {booking.branchAddress ? <KV k={tx('Branch')} v={booking.branchAddress} /> : null}
            {job && job.codAmountMinor > 0 ? (
              <KV k={tx('COD')} v={`${inrMinor(job.codCollectedMinor)} / ${inrMinor(job.codAmountMinor)}`} />
            ) : null}
          </Section>
        ) : null}

        {handshakes.length > 0 ? (
          <Section style={styles.card}>
            <SectionTitle title={tx('Verify 4-digit handshake')} />
            <Field label={tx('4-digit code')} value={codeInput} onChangeText={setCodeInput} keyboardType="number-pad" maxLength={4} />
            {handshakes.map(h => (
              <Button
                key={h.challengeId}
                title={tx('Verify {{stage}} code', { stage: h.stageId })}
                disabled={busy || codeInput.length !== 4}
                onPress={() =>
                  void act(async () => {
                    await verifyHandshakeApi(token!, h.challengeId, codeInput);
                    setCodeInput('');
                  }, tx('Handshake verified'))
                }
              />
            ))}
          </Section>
        ) : null}

        {!isTrip && job && se && booking?.category === 'pharmacy' ? (
          <Section style={styles.card}>
            <SectionTitle title={tx('Pharmacy delivery steps')} />
            {se.status === 'assigned' ? (
              <Button title={tx('Mark picked up')} disabled={busy} onPress={() => void act(() => transitionPharmacyOrderApi(token!, se.id, 'picked_up'), tx('Order picked up'))} />
            ) : null}
            {job.codAmountMinor > 0 && job.codCollectedMinor === 0 ? (
              <Button title={tx('Collect COD ({{amt}})', { amt: inrMinor(job.codAmountMinor) })} disabled={busy} onPress={() => void act(() => collectCodApi(token!, job.id), tx('COD collected'))} />
            ) : null}
            {se.status === 'picked_up' ? (
              <Button title={tx('Mark delivered')} disabled={busy} onPress={() => void act(() => transitionPharmacyOrderApi(token!, se.id, 'delivered'), tx('Delivered — payout eligible'))} />
            ) : null}
          </Section>
        ) : null}

        {!isTrip && job && se && booking?.category === 'laboratory' ? (
          <Section style={styles.card}>
            <SectionTitle title={tx('Lab sample collection')} />
            <Field label={tx('Specimen barcode')} value={barcode} onChangeText={setBarcode} placeholder={tx('Scan or enter barcode')} />
            <Button
              kind="outline"
              title={tx('Record barcode')}
              disabled={busy || barcode.trim().length < 3}
              onPress={() =>
                void act(async () => {
                  await addLabSpecimenApi(token!, se.id, barcode.trim());
                  await recordJobEvidenceApi(token!, job.id, { stageId: 'collection', kind: 'barcode', value: { barcode: barcode.trim() } });
                  setBarcode('');
                }, tx('Barcode saved'))
              }
            />
            {se.status === 'booked' || se.status === 'assigned' ? (
              <Button title={tx('Mark sample collected')} disabled={busy} onPress={() => void act(() => transitionLabOrderApi(token!, se.id, 'collected'), tx('Sample collected'))} />
            ) : null}
          </Section>
        ) : null}

        {isTrip && se ? (
          <Section style={styles.card}>
            <SectionTitle title={tx('Ambulance trip transitions')} />
            {se.status === 'dispatched' ? (
              <Button title={tx('Start en route')} disabled={busy} onPress={() => void act(() => transitionTripApi(token!, se.id, 'en_route'), tx('En route'))} />
            ) : null}
            {se.status === 'en_route' ? (
              <Button title={tx('Mark arrived')} disabled={busy} onPress={() => void act(() => transitionTripApi(token!, se.id, 'arrived'), tx('Arrived'))} />
            ) : null}
            {se.status === 'arrived' ? (
              <Button title={tx('Patient boarded')} disabled={busy} onPress={() => void act(() => transitionTripApi(token!, se.id, 'boarded'), tx('Patient boarded'))} />
            ) : null}
            {se.status === 'boarded' ? (
              <Button title={tx('Start in transit')} disabled={busy} onPress={() => void act(() => transitionTripApi(token!, se.id, 'in_transit'), tx('In transit'))} />
            ) : null}
            {se.status === 'in_transit' ? (
              <Button title={tx('Mark dropped')} disabled={busy} onPress={() => void act(() => transitionTripApi(token!, se.id, 'dropped'), tx('Patient dropped'))} />
            ) : null}
            {se.status === 'dropped' ? (
              <>
                <Field label={tx('Optional final fare (₹)')} value={finalFareRupees} onChangeText={setFinalFareRupees} keyboardType="numeric" />
                <Button
                  title={tx('Complete trip')}
                  disabled={busy}
                  onPress={() =>
                    void act(() => {
                      const minor = finalFareRupees.trim() ? Math.round(Number(finalFareRupees) * 100) : undefined;
                      return transitionTripApi(token!, se.id, 'completed', Number.isFinite(minor) ? minor : undefined);
                    }, tx('Trip completed — payout eligible'))
                  }
                />
              </>
            ) : null}
          </Section>
        ) : null}
      </ScrollView>
    </Screen>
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
