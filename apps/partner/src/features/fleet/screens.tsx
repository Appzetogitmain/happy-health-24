import React, { useState } from 'react';
import { View } from 'react-native';
import { useTx } from '@shared/i18n';
import { colors, space, themed } from '@shared/theme';
import { Button, Divider, Field, Note, Row, Section, SectionTitle, ServiceImage, T, Tag, Toggle } from '@shared/components/ui';
import { isMobileApiConfigured, updateVehicleApi } from '@core/api';
import { LiveFleet } from '../onboarding/LivePartnerSetup';
import { Card, Choices, KV } from '@shared/components/blocks';
import { notify } from '@shared/components/Toast';
import { inr } from '@core/rules';
import { Plus } from '../../components/icons';
import { PartnerScreen } from '../../components/PartnerUI';
import type { Vehicle } from '../../categories/registry';
import { digitsOnly, vehicleRegError } from '../../engines/checks';
import { useStore } from '../../lib/store';

const TYPES: Vehicle['type'][] = ['Regular', 'AC', 'ICU'];
const statusMeta: Record<Vehicle['status'], { label: string; tone: 'ok' | 'warn' | 'plain' | 'bad' }> = {
  available: { label: 'Available', tone: 'ok' },
  on_trip: { label: 'On trip', tone: 'warn' },
  off_duty: { label: 'Off duty', tone: 'plain' },
  blocked: { label: 'Blocked (expired doc)', tone: 'bad' },
};

export function Fleet() {
  const { state } = useStore();
  return isMobileApiConfigured() && state.authToken ? <LiveFleet /> : <DemoFleet />;
}

function DemoFleet() {
  const { state, set } = useStore();
  const tx = useTx();
  const vehicles = state.vehicles ?? [];
  const [reg, setReg] = useState('');
  const [driver, setDriver] = useState('');
  const [type, setType] = useState<Vehicle['type']>('AC');
  const [base, setBase] = useState('800');
  const [perKm, setPerKm] = useState('25');

  const regError = vehicleRegError(reg, vehicles);
  const ok = !regError && /[A-Z]{2}/.test(driver) && Number(base) > 0 && Number(perKm) > 0;

  const addVehicle = () => {
    if (!ok) {
      return;
    }
    const v: Vehicle = {
      id: `v-${Date.now()}`,
      reg: reg.trim().toUpperCase(),
      type,
      status: 'available',
      driverName: driver.trim().toUpperCase(),
      base: Number(base),
      perKm: Number(perKm),
      waitingPerHour: 250,
      rcValid: true,
      insuranceValid: true,
      permitValid: true,
      fitnessValid: true,
      pucValid: true,
      photosInside: false,
      photosOutside: false,
      vahanVerified: false,
    };
    set(s => ({ vehicles: [...(s.vehicles ?? []), v] }));
    setReg('');
    setDriver('');
    notify(tx('Vehicle added to fleet'));
  };

  return (
    <PartnerScreen title={tx('Fleet and vehicle papers')}>
      <Section style={styles.gap}>
        <Row gap={12}>
          <ServiceImage name="ambulance" box={48} />
          <View style={styles.fill}>
            <T size={15} weight={700}>
              {tx('{{n}} vehicles registered', { n: vehicles.length })}
            </T>
            <T size={12} color={colors.sub}>
              {tx('Vehicles with expired RC, insurance, permit, fitness or PUC are paused automatically.')}
            </T>
          </View>
        </Row>
      </Section>

      <View style={styles.listPad}>
        {vehicles.map(v => {
          const expired = !v.rcValid || !v.insuranceValid || !v.permitValid || !v.fitnessValid || !v.pucValid;
          const st = statusMeta[expired ? 'blocked' : v.status];
          return (
            <Card key={v.id} style={styles.cardGap}>
              <Row>
                <View style={styles.fill}>
                  <Row gap={6}>
                    <T size={15} weight={800}>
                      {v.reg}
                    </T>
                    <Tag tone="info" text={v.type} />
                  </Row>
                  <T size={12} color={colors.sub}>
                    {`${v.driverName}${v.paramedic ? ` · ${tx('Paramedic')}: ${v.paramedic}` : ''}`}
                  </T>
                </View>
                <Tag tone={st.tone} text={tx(st.label)} />
              </Row>

              <Row gap={6} style={styles.wrapRow}>
                <Tag tone={v.rcValid ? 'ok' : 'bad'} text="RC" />
                <Tag tone={v.insuranceValid ? 'ok' : 'bad'} text={tx('Insurance')} />
                <Tag tone={v.permitValid ? 'ok' : 'bad'} text={tx('Permit')} />
                <Tag tone={v.fitnessValid ? 'ok' : 'bad'} text={tx('Fitness')} />
                <Tag tone={v.pucValid ? 'ok' : 'bad'} text="PUC" />
                <Tag tone={v.vahanVerified ? 'ok' : 'warn'} text={v.vahanVerified ? tx('Vahan OK') : tx('Vahan pending')} />
              </Row>

              {!v.pucValid ? (
                <Note tone="bad" text={tx('PUC certificate expired. Update it to receive trips.')} />
              ) : null}

              <Divider />
              <KV k={tx('Base charge')} v={inr(v.base)} />
              <KV k={tx('Per km')} v={inr(v.perKm)} />
              <KV k={tx('Waiting / hour')} v={inr(v.waitingPerHour)} />
              {isMobileApiConfigured() && state.authToken && state.organizationId ? (
                <Row gap={8}>
                  <Toggle
                    on={v.status !== 'off_duty'}
                    label={tx('Active status for {{reg}}', { reg: v.reg })}
                    onChange={next => {
                      updateVehicleApi(state.authToken!, state.organizationId!, v.id, { active: next })
                        .then(() => {
                          set(s => ({
                            vehicles: (s.vehicles ?? []).map(x =>
                              x.id === v.id ? { ...x, status: next ? 'available' : 'off_duty' } : x,
                            ),
                          }));
                        })
                        .catch(() => notify(tx('Could not update vehicle status')));
                    }}
                  />
                  <T size={12} color={colors.sub}>{v.status !== 'off_duty' ? tx('Active') : tx('Off duty')}</T>
                </Row>
              ) : null}
            </Card>
          );
        })}
      </View>

      <Section style={styles.gap}>
        <SectionTitle title={tx('Add vehicle')} />
        <Row gap={8} style={styles.topAlign}>
          <Field
            label={tx('Registration number')}
            autoCapitalize="characters"
            placeholder="GJ-06-EF-9012"
            value={reg}
            error={reg.length > 3 && regError ? tx(regError) : undefined}
            onChangeText={v => setReg(v.toUpperCase())}
            style={styles.fill}
          />
          <Field
            label={tx('Assigned driver')}
            autoCapitalize="characters"
            placeholder="RAMESH PARMAR"
            value={driver}
            onChangeText={v => setDriver(v.toUpperCase())}
            style={styles.fill}
          />
        </Row>
        <Choices items={TYPES.map(t => ({ id: t, title: t }))} value={[type]} onChange={setType} />
        <Row gap={8} style={styles.topAlign}>
          <Field label={tx('Base (₹)')} keyboardType="number-pad" value={base} maxLength={5} error={Number(base) > 0 ? undefined : tx('Enter an amount above ₹0')} onChangeText={v => setBase(digitsOnly(v))} style={styles.fill} />
          <Field label={tx('Per km (₹)')} keyboardType="number-pad" value={perKm} maxLength={4} error={Number(perKm) > 0 ? undefined : tx('Enter an amount above ₹0')} onChangeText={v => setPerKm(digitsOnly(v))} style={styles.fill} />
        </Row>
        <Button icon={Plus} title={tx('Add vehicle')} disabled={!ok} onPress={addVehicle} />
      </Section>
    </PartnerScreen>
  );
}

const styles = themed(() => ({
  fill: { flex: 1, minWidth: 0 },
  topAlign: { alignItems: 'flex-start' },
  gap: { gap: 11 },
  cardGap: { gap: 9 },
  listPad: { paddingHorizontal: space.gutter, paddingVertical: 6, gap: 10 },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
}));
