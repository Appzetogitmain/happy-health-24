import React, { useState } from 'react';
import { View } from 'react-native';
import { useTx } from '@shared/i18n';
import { colors, themed } from '@shared/theme';
import { Button, Field, Note, Row, Section, SectionTitle, T, Tag } from '@shared/components/ui';
import { Choices, IconBox, Radio } from '@shared/components/blocks';
import { notify } from '@shared/components/Toast';
import { GitBranch, Plus } from '../../components/icons';
import { PartnerScreen } from '../../components/PartnerUI';
import { useStore, type AccountRole } from '../../lib/store';

export function Branches() {
  const { state, set } = useStore();
  const tx = useTx();
  const branches = state.branches ?? [];
  const activeId = state.activeBranchId ?? branches[0]?.id;
  const role: AccountRole = state.role ?? 'owner';
  const [name, setName] = useState('');
  const [city, setCity] = useState('Vadodara');
  const [address, setAddress] = useState('');
  const [pincode, setPincode] = useState('');

  const addBranch = () => {
    const id = `b-${Date.now()}`;
    set(s => ({
      branches: [...(s.branches ?? []), { id, name: name.trim(), city: city.trim() || 'Vadodara', address: address.trim(), pincode: pincode.trim(), active: true }],
      activeBranchId: id,
    }));
    setName('');
    setAddress('');
    setPincode('');
    notify(tx('Branch added and selected'));
  };

  return (
    <PartnerScreen title={tx('Branches and roles')}>
      <Section style={styles.gap}>
        <Row gap={12}>
          <IconBox icon={GitBranch} box={42} />
          <View style={styles.fill}>
            <T size={15} weight={700}>
              {tx('Active role')}
            </T>
            <T size={12} color={colors.sub}>
              {tx('Managers handle orders and staff. Only the owner sees bank details and payouts.')}
            </T>
          </View>
        </Row>
        <Choices<AccountRole>
          items={[
            { id: 'owner', title: tx('Owner (full access)') },
            { id: 'manager', title: tx('Manager (orders only)') },
          ]}
          value={[role]}
          onChange={nextRole => set(() => ({ role: nextRole }))}
        />
        {role === 'manager' ? <Note tone="warn" text={tx('Wallet and bank details are hidden in Manager mode.')} /> : null}
      </Section>

      <Section style={styles.gap}>
        <SectionTitle title={tx('Switch branch')} />
        {branches.map(b => (
          <Radio
            key={b.id}
            title={b.name}
            text={`${b.address}, ${b.city} · ${b.pincode}`}
            right={<Tag tone={b.active ? 'ok' : 'plain'} text={b.active ? tx('Active') : tx('Paused')} />}
            on={b.id === activeId}
            onPress={() => {
              set(() => ({ activeBranchId: b.id }));
              notify(tx('Switched to {{name}}', { name: b.name }));
            }}
          />
        ))}
      </Section>

      <Section style={styles.gap}>
        <SectionTitle title={tx('Add new branch')} />
        <Field label={tx('Branch name')} value={name} onChangeText={setName} placeholder="Akota Centre" />
        <Field label={tx('City')} value={city} onChangeText={setCity} />
        <Field label={tx('Address')} value={address} onChangeText={setAddress} placeholder="Akota Main Road" />
        <Field label={tx('Pincode')} keyboardType="number-pad" maxLength={6} value={pincode} onChangeText={v => setPincode(v.replace(/\D/g, ''))} placeholder="390020" />
        <Button
          icon={Plus}
          title={tx('Add branch')}
          disabled={!name.trim() || !address.trim() || pincode.length !== 6}
          onPress={addBranch}
        />
      </Section>
    </PartnerScreen>
  );
}

const styles = themed(() => ({
  fill: { flex: 1, minWidth: 0 },
  gap: { gap: 11 },
}));
