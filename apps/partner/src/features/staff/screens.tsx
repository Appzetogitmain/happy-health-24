import React, { useState } from 'react';
import { View } from 'react-native';
import { useTx } from '@shared/i18n';
import { colors, radius, space, themed } from '@shared/theme';
import { Button, CheckRow, Divider, Field, Note, Row, Section, SectionTitle, ServiceImage, T, Tag, Toggle } from '@shared/components/ui';
import { Bar, Card, Choices, Empty, Face, IconBox, KV, LinkText, Segments } from '@shared/components/blocks';
import { ROUTE, SampleMap } from '@shared/components/SampleMap';
import { notify } from '@shared/components/Toast';
import { inr } from '@core/rules';
import { Banknote, MapPin, Plus, Star } from '../../components/icons';
import { PartnerScreen } from '../../components/PartnerUI';
import { categories, type CategoryId, type StaffRole } from '../../categories/registry';
import { useStore } from '../../lib/store';

const ROLES: StaffRole[] = ['Delivery rider', 'Phlebotomist', 'Driver', 'Paramedic', 'Desk staff'];

const defaultRole: Partial<Record<CategoryId, StaffRole>> = {
  doctor: 'Desk staff',
  pharmacy: 'Delivery rider',
  laboratory: 'Phlebotomist',
  ambulance: 'Driver',
  hearse: 'Driver',
};

export function Staff() {
  const { state, set } = useStore();
  const tx = useTx();
  const cat = state.category ? categories[state.category] : undefined;
  const fallbackRole: StaffRole = (state.category && defaultRole[state.category]) || 'Delivery rider';
  const [tab, setTab] = useState(0);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [vehicleReg, setVehicleReg] = useState('');
  const [role, setRole] = useState<StaffRole>(fallbackRole);
  const [dl, setDl] = useState(true);
  const [police, setPolice] = useState(true);

  const addMember = () => {
    const clean = name.trim();
    if (clean.length < 3) {
      return;
    }
    set(s => ({
      staff: [
        ...s.staff,
        {
          id: String(Date.now()),
          name: clean,
          role,
          phone: phone.replace(/\D/g, '').slice(0, 10) || '9825000000',
          vehicleReg: vehicleReg.trim().toUpperCase() || undefined,
          status: 'available',
          codHeld: 0,
          codLimit: 2500,
          tasksDone: 0,
          onTimePct: 100,
          rating: 5,
          invited: false,
          docs: { dl, rc: !!vehicleReg.trim(), insurance: !!vehicleReg.trim(), police },
        },
      ],
    }));
    setName('');
    setPhone('');
    setVehicleReg('');
    notify(tx('Staff member added'));
  };

  return (
    <PartnerScreen
      title={tx(cat?.staffTitle ?? 'Staff and riders')}
      top={<Segments items={[tx('Roster'), tx('Live map'), tx('COD cash')]} value={tab} onChange={setTab} />}>
      {tab === 0 ? (
        <>
          <Section style={styles.gap}>
            <Row gap={12}>
              <ServiceImage name="homevisit" box={46} />
              <View style={styles.fill}>
                <T size={14.5} weight={700}>
                  {state.staff.length === 1 ? tx('1 team member') : tx('{{n}} team members', { n: state.staff.length })}
                </T>
                <T size={12} color={colors.sub}>
                  {tx('Staff sign into the Rider app with their own number and see only your tasks.')}
                </T>
              </View>
            </Row>
            <Divider />
            <Row>
              <View style={styles.fill}>
                <T size={13} weight={700}>
                  {tx('Auto-assign nearest free rider')}
                </T>
                <T size={11.5} color={colors.sub}>
                  {tx('When off, you choose a staff member per order.')}
                </T>
              </View>
              <Toggle
                label={tx('Auto-assign nearest free rider')}
                on={!!state.autoAssignStaff}
                onChange={autoAssignStaff => set(() => ({ autoAssignStaff }))}
              />
            </Row>
          </Section>

          <View style={styles.cardsPad}>
            {state.staff.length ? (
              state.staff.map(p => (
                <Card key={p.id} style={styles.cardGap}>
                  <Row gap={11} style={styles.topAlign}>
                    <Face name={p.name} box={44} round />
                    <View style={styles.fill}>
                      <Row gap={6}>
                        <T size={14} weight={700} style={styles.shrink} numberOfLines={1}>
                          {p.name}
                        </T>
                        <Tag
                          tone={p.status === 'on_task' ? 'warn' : p.status === 'off_duty' ? 'plain' : 'ok'}
                          text={tx(p.status === 'on_task' ? 'On task' : p.status === 'off_duty' ? 'Off duty' : 'Available')}
                        />
                      </Row>
                      <T size={12} color={colors.sub}>
                        {`${tx(p.role ?? fallbackRole)}${p.phone ? ` · +91 ${p.phone}` : ''}${p.vehicleReg ? ` · ${p.vehicleReg}` : ''}`}
                      </T>
                      <Row gap={6} style={styles.wrapRow}>
                        {p.docs?.dl ? <Tag tone="ok" text="DL" /> : null}
                        {p.docs?.rc ? <Tag tone="ok" text="RC" /> : null}
                        {p.docs?.insurance ? <Tag tone="ok" text={tx('Insurance')} /> : null}
                        {p.docs?.police ? <Tag tone="ok" text={tx('Police OK')} /> : <Tag tone="warn" text={tx('Police pending')} />}
                      </Row>
                    </View>
                  </Row>

                  <Row gap={12}>
                    <Row gap={4}>
                      <T size={12} weight={700}>
                        {`${p.tasksDone ?? 0}`}
                      </T>
                      <T size={11.5} color={colors.sub}>
                        {tx('tasks')}
                      </T>
                    </Row>
                    <Row gap={4}>
                      <T size={12} weight={700}>
                        {`${p.onTimePct ?? 100}%`}
                      </T>
                      <T size={11.5} color={colors.sub}>
                        {tx('on time')}
                      </T>
                    </Row>
                    <Row gap={3}>
                      <Star size={12} color={colors.highlight} fill={colors.highlight} />
                      <T size={12} weight={700}>
                        {`${(p.rating ?? 5).toFixed(1)}`}
                      </T>
                    </Row>
                  </Row>

                  <Divider />
                  <Row gap={8}>
                    <Button
                      small
                      kind="soft"
                      title={p.invited ? tx('Resend Rider app SMS') : tx('Send SMS invite')}
                      onPress={() => {
                        set(s => ({ staff: s.staff.map(x => (x.id === p.id ? { ...x, invited: true } : x)) }));
                        notify(tx('Demo build: SMS invite sent to {{name}}', { name: p.name }));
                      }}
                      style={styles.fill}
                    />
                    <LinkText
                      color={colors.bad}
                      title={tx('Remove')}
                      onPress={() => set(s => ({ staff: s.staff.filter(x => x.id !== p.id) }))}
                    />
                  </Row>
                </Card>
              ))
            ) : (
              <Empty image="homevisit" title={tx('No staff added yet')} text={tx('Add someone below so you can assign work.')} />
            )}
          </View>

          <Section style={styles.gap}>
            <SectionTitle title={tx('Add new member')} />
            <Field
              label={tx('Full name')}
              autoCapitalize="characters"
              placeholder={state.category === 'ambulance' ? 'DRIVER NAME, GJ-06-AB-1234' : 'RAMESH PATEL'}
              value={name}
              onChangeText={v => setName(v.toUpperCase())}
              note={tx('Saved in ALL CAPS.')}
            />
            <Row gap={8} style={styles.topAlign}>
              <Field
                label={tx('Mobile number')}
                keyboardType="phone-pad"
                maxLength={10}
                placeholder="9825011122"
                value={phone}
                onChangeText={v => setPhone(v.replace(/\D/g, ''))}
                style={styles.fill}
              />
              <Field
                label={tx('Vehicle reg. (optional)')}
                autoCapitalize="characters"
                placeholder="GJ-06-AB-1234"
                value={vehicleReg}
                onChangeText={v => setVehicleReg(v.toUpperCase())}
                style={styles.fill}
              />
            </Row>
            <T size={12.5} weight={600}>
              {tx('Role')}
            </T>
            <Choices items={ROLES.map(r => ({ id: r, title: tx(r) }))} value={[role]} onChange={setRole} />
            <CheckRow title={tx('Driving licence verified')} checked={dl} onChange={setDl} />
            <CheckRow title={tx('Police verification certificate uploaded')} checked={police} onChange={setPolice} />
            <Button icon={Plus} title={tx('Add')} disabled={name.trim().length < 3} onPress={addMember} />
          </Section>
        </>
      ) : null}

      {tab === 1 ? (
        <Section style={styles.gap}>
          <Row gap={10}>
            <IconBox icon={MapPin} tone="ok" box={38} />
            <View style={styles.fill}>
              <T size={14.5} weight={700}>
                {tx('Active staff locations')}
              </T>
              <T size={12} color={colors.sub}>
                {tx('Sample GPS map until live rider tracking connects.')}
              </T>
            </View>
          </Row>
          <View style={styles.mapFrame}>
            <SampleMap height={260} route={ROUTE} />
          </View>
          {state.staff.map(p => (
            <Card key={p.id}>
              <Row>
                <Face name={p.name} box={36} round />
                <View style={styles.fill}>
                  <T size={13.5} weight={700}>
                    {p.name}
                  </T>
                  <T size={11.5} color={colors.sub}>
                    {p.status === 'on_task' ? tx('On active delivery · Alkapuri Rd (1.2 km)') : tx('Waiting near main branch')}
                  </T>
                </View>
                <Tag tone={p.status === 'on_task' ? 'warn' : 'ok'} text={p.status === 'on_task' ? tx('Moving') : tx('Idle')} />
              </Row>
            </Card>
          ))}
        </Section>
      ) : null}

      {tab === 2 ? (
        <View style={styles.cardsPad}>
          <Note text={tx('Riders who reach their COD limit are paused from new cash orders until you mark cash received.')} />
          {state.staff.map(p => {
            const held = p.codHeld ?? 0;
            const limit = p.codLimit ?? 2500;
            const blocked = held >= limit;
            const pct = Math.min(100, Math.round((held / Math.max(1, limit)) * 100));
            return (
              <Card key={p.id} style={styles.cardGap}>
                <Row gap={10}>
                  <IconBox icon={Banknote} tone={blocked ? 'bad' : 'ok'} box={40} />
                  <View style={styles.fill}>
                    <T size={14} weight={700}>
                      {p.name}
                    </T>
                    <T size={12} color={colors.sub}>
                      {tx(p.role ?? fallbackRole)}
                    </T>
                  </View>
                  <Tag tone={blocked ? 'bad' : 'ok'} text={blocked ? tx('Limit reached') : tx('Clear')} />
                </Row>
                <KV k={tx('Cash held')} v={inr(held)} strong color={blocked ? colors.bad : colors.ink} />
                <KV k={tx('COD limit')} v={inr(limit)} />
                <Bar percent={pct} color={blocked ? colors.red : colors.primary} />
                <Button
                  small
                  kind="outline"
                  title={tx('Mark cash received')}
                  disabled={held === 0}
                  onPress={() => {
                    set(s => ({ staff: s.staff.map(x => (x.id === p.id ? { ...x, codHeld: 0 } : x)) }));
                    notify(tx('Cash handed over by {{name}}', { name: p.name }));
                  }}
                />
              </Card>
            );
          })}
        </View>
      ) : null}
    </PartnerScreen>
  );
}

const styles = themed(() => ({
  fill: { flex: 1, minWidth: 0 },
  shrink: { flexShrink: 1 },
  topAlign: { alignItems: 'flex-start' },
  gap: { gap: 11 },
  cardGap: { gap: 9 },
  wrapRow: { flexWrap: 'wrap', marginTop: 4 },
  cardsPad: { paddingHorizontal: space.gutter, paddingTop: 6, paddingBottom: 16, gap: 10 },
  mapFrame: { borderRadius: radius.lg, overflow: 'hidden', borderWidth: 1, borderColor: colors.line },
}));
