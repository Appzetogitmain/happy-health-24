import React, { useEffect, useMemo, useState } from 'react';
import { Modal, ScrollView, View } from 'react-native';
import { colors, radius, space, themed } from '@shared/theme';
import { Button, Chip, Divider, Note, Row, Section, SectionTitle, T, Toggle } from '@shared/components/ui';
import { KV, Total } from '@shared/components/blocks';
import { notify } from '@shared/components/Toast';
import { useTx } from '@shared/i18n';
import {
  createBooking,
  createBookingQuote,
  createPaymentIntent,
  fetchCapacityWindows,
  fetchPatients,
  type BookingServiceMeta,
  type LiveOffering,
} from '../lib/api';
import { useSession } from '../store/session';

const DOCTOR_MODES = ['clinic', 'home', 'video', 'audio', 'chat'] as const;
const DEFAULT_PICKUP_COORDS: [number, number] = [73.1812, 22.3072]; // Vadodara fallback until Google Maps API (Phase 6)
const DEFAULT_DROP_COORDS: [number, number] = [73.1950, 22.3150];

function inrMinor(minor: number): string {
  return `₹${(minor / 100).toFixed(minor % 100 === 0 ? 0 : 2)}`;
}

function makeKey(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function LiveBookingSheet({
  offering,
  onClose,
  onBooked,
}: {
  offering: LiveOffering | null;
  onClose: () => void;
  onBooked: (bookingId: string, displayRef: string) => void;
}) {
  const tx = useTx();
  const { session } = useSession();
  const token = session.authToken;

  const [patients, setPatients] = useState<Array<{ id: string; kind: string; fullName: string }>>([]);
  const [patientId, setPatientId] = useState<string>('');
  const [slots, setSlots] = useState<Array<{ id: string; startAt: string; endAt: string; availableUnits: number }>>([]);
  const [slotId, setSlotId] = useState<string>('');
  const [mode, setMode] = useState<(typeof DOCTOR_MODES)[number]>('clinic');
  const [collectionMode, setCollectionMode] = useState<'home' | 'centre'>('home');
  const [requestKind, setRequestKind] = useState<'immediate' | 'scheduled'>('immediate');
  const [rxRequired, setRxRequired] = useState(false);
  const [qty, setQty] = useState(1);
  const [paymentMethod, setPaymentMethod] = useState<'cod' | 'online'>('cod');
  const [quote, setQuote] = useState<{
    id: string;
    subtotalMinor: number;
    platformFeeMinor: number;
    deliveryFeeMinor: number;
    taxMinor: number;
    totalMinor: number;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>('');
  const idemKey = useMemo(() => (offering ? makeKey('bk') : ''), [offering?.id]);

  useEffect(() => {
    if (!offering || !token) return;
    setQuote(null);
    setError('');
    setQty(1);
    setSlotId('');

    fetchPatients(token)
      .then(res => {
        setPatients(res.items);
        const self = res.items.find(p => p.kind === 'self') ?? res.items[0];
        if (self) setPatientId(self.id);
      })
      .catch(err => setError(err instanceof Error ? err.message : 'Could not load patient profiles'));

    if (offering.category === 'doctor' || offering.category === 'laboratory') {
      fetchCapacityWindows(offering.enrollmentId)
        .then(res => {
          setSlots(res.items);
          if (res.items[0]) setSlotId(res.items[0].id);
        })
        .catch(() => setSlots([]));
    } else {
      setSlots([]);
    }
  }, [offering?.id, token]);

  if (!offering) return null;

  const needsSlot = offering.category === 'doctor' || offering.category === 'laboratory';

  const serviceMeta: BookingServiceMeta =
    offering.category === 'doctor'
      ? { mode }
      : offering.category === 'pharmacy'
        ? { rxRequired }
        : offering.category === 'laboratory'
          ? { collectionMode }
          : { requestKind, pickupCoordinates: DEFAULT_PICKUP_COORDS, dropCoordinates: DEFAULT_DROP_COORDS };

  const getQuote = async () => {
    if (!token || !patientId) {
      setError(tx('Please log in and set up a patient profile first.'));
      return;
    }
    if (needsSlot && !slotId) {
      setError(tx('Please select an available slot.'));
      return;
    }
    setBusy(true);
    setError('');
    try {
      const q = await createBookingQuote(token, {
        patientId,
        enrollmentId: offering.enrollmentId,
        ...(slotId ? { capacityWindowId: slotId } : {}),
        serviceMeta,
        items: [{ offeringId: offering.id, qty }],
      });
      setQuote(q);
    } catch (err) {
      setError(err instanceof Error ? err.message : tx('Could not get quote'));
    } finally {
      setBusy(false);
    }
  };

  const confirmBooking = async () => {
    if (!token || !quote) return;
    setBusy(true);
    setError('');
    try {
      const created = await createBooking(token, quote.id, idemKey);
      try {
        await createPaymentIntent(token, created.id, paymentMethod, `pay-${idemKey}`);
      } catch (payErr) {
        // Emergency ambulance dispatch never blocks on payment failures.
        if (offering.category !== 'ambulance') {
          notify(payErr instanceof Error ? payErr.message : tx('Booking created; payment pending'));
        }
      }
      notify(tx('Booking confirmed: {{ref}}', { ref: created.displayRef }));
      onBooked(created.id, created.displayRef);
    } catch (err) {
      setError(err instanceof Error ? err.message : tx('Booking failed'));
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
                <T size={18} weight={700}>{offering.title}</T>
                <T size={12.5} color={colors.sub}>
                  {offering.orgDisplayName ?? tx('Approved provider')}
                  {offering.branchName ? ` · ${offering.branchName}` : ''}
                </T>
              </View>
              <Button kind="outline" title={tx('Close')} onPress={onClose} />
            </Row>
          </Section>

          {error ? (
            <Section>
              <Note tone="bad" text={error} />
            </Section>
          ) : null}

          <Section>
            <SectionTitle title={tx('Patient')} />
            {patients.length === 0 ? (
              <Note tone="warn" text={tx('No patient profile found. Complete profile setup first.')} />
            ) : (
              <Row gap={8} style={styles.wrap}>
                {patients.map(p => (
                  <Chip
                    key={p.id}
                    title={`${p.fullName} (${p.kind})`}
                    selected={patientId === p.id}
                    onPress={() => {
                      setPatientId(p.id);
                      setQuote(null);
                    }}
                  />
                ))}
              </Row>
            )}
          </Section>

          {offering.category === 'doctor' ? (
            <Section>
              <SectionTitle title={tx('Consultation mode')} />
              <Row gap={8} style={styles.wrap}>
                {DOCTOR_MODES.map(m => (
                  <Chip
                    key={m}
                    title={m.toUpperCase()}
                    selected={mode === m}
                    onPress={() => {
                      setMode(m);
                      setQuote(null);
                    }}
                  />
                ))}
              </Row>
              {mode === 'video' || mode === 'audio' || mode === 'chat' ? (
                <Note tone="info" text={tx('Live teleconsult media SDK will be connected later; booking still works end to end.')} />
              ) : null}
            </Section>
          ) : null}

          {offering.category === 'laboratory' ? (
            <Section>
              <SectionTitle title={tx('Sample collection')} />
              <Row gap={8}>
                <Chip title={tx('Home collection')} selected={collectionMode === 'home'} onPress={() => { setCollectionMode('home'); setQuote(null); }} />
                <Chip title={tx('Visit lab centre')} selected={collectionMode === 'centre'} onPress={() => { setCollectionMode('centre'); setQuote(null); }} />
              </Row>
            </Section>
          ) : null}

          {offering.category === 'pharmacy' ? (
            <Section>
              <SectionTitle title={tx('Order options')} />
              <Row>
                <T style={styles.fill}>{tx('Quantity')}</T>
                <Button kind="outline" title="-" onPress={() => { setQty(q => Math.max(1, q - 1)); setQuote(null); }} />
                <T weight={700}>{qty}</T>
                <Button kind="outline" title="+" onPress={() => { setQty(q => Math.min(20, q + 1)); setQuote(null); }} />
              </Row>
              <Row>
                <T style={styles.fill}>{tx('Prescription required')}</T>
                <Toggle on={rxRequired} onChange={v => { setRxRequired(v); setQuote(null); }} label={tx('Prescription required')} />
              </Row>
            </Section>
          ) : null}

          {offering.category === 'ambulance' ? (
            <Section>
              <SectionTitle title={tx('Dispatch type')} />
              <Row gap={8}>
                <Chip title={tx('Immediate')} selected={requestKind === 'immediate'} onPress={() => { setRequestKind('immediate'); setQuote(null); }} />
                <Chip title={tx('Scheduled')} selected={requestKind === 'scheduled'} onPress={() => { setRequestKind('scheduled'); setQuote(null); }} />
              </Row>
              <Note tone="info" text={tx('Immediate requests broadcast to all approved online ambulance orgs. Pickup/drop uses default coordinates until Google Maps API is connected.')} />
            </Section>
          ) : null}

          {needsSlot ? (
            <Section>
              <SectionTitle title={tx('Select slot')} />
              {slots.length === 0 ? (
                <Note tone="warn" text={tx('No upcoming slots published by this provider yet.')} />
              ) : (
                <Row gap={8} style={styles.wrap}>
                  {slots.map(s => (
                    <Chip
                      key={s.id}
                      title={`${new Date(s.startAt).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })} (${s.availableUnits})`}
                      selected={slotId === s.id}
                      onPress={() => {
                        setSlotId(s.id);
                        setQuote(null);
                      }}
                    />
                  ))}
                </Row>
              )}
            </Section>
          ) : null}

          <Section>
            <SectionTitle title={tx('Payment method')} />
            <Row gap={8}>
              <Chip title={tx('Cash on delivery')} selected={paymentMethod === 'cod'} onPress={() => setPaymentMethod('cod')} />
              <Chip title={tx('Online (Razorpay pending)')} selected={paymentMethod === 'online'} onPress={() => setPaymentMethod('online')} />
            </Row>
          </Section>

          {quote ? (
            <Section style={styles.quoteCard}>
              <SectionTitle title={tx('Server quote')} />
              <KV k={tx('Subtotal')} v={inrMinor(quote.subtotalMinor)} />
              <KV k={tx('Platform fee')} v={inrMinor(quote.platformFeeMinor)} />
              <KV k={tx('Delivery fee')} v={inrMinor(quote.deliveryFeeMinor)} />
              <KV k={tx('Tax')} v={inrMinor(quote.taxMinor)} />
              <Divider />
              <Total k={tx('Total')} v={inrMinor(quote.totalMinor)} />
            </Section>
          ) : null}
        </ScrollView>

        <View style={styles.footer}>
          {!quote ? (
            <Button
              title={busy ? tx('Getting quote...') : tx('Get price quote')}
              disabled={busy || !patientId || (needsSlot && !slotId)}
              onPress={() => void getQuote()}
            />
          ) : (
            <Button
              title={busy ? tx('Confirming...') : tx('Confirm booking · {{amt}}', { amt: inrMinor(quote.totalMinor) })}
              disabled={busy}
              onPress={() => void confirmBooking()}
            />
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = themed(() => ({
  root: { flex: 1, backgroundColor: colors.bg },
  scroll: { paddingBottom: 48 },
  fill: { flex: 1 },
  wrap: { flexWrap: 'wrap' },
  quoteCard: {
    marginHorizontal: space.gutter,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  footer: {
    padding: space.gutter,
    borderTopWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
}));
