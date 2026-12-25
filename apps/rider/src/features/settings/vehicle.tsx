import React from 'react';
import { router } from 'expo-router';
import { Bike, ShieldCheck } from '@shared/icons';
import { useTx } from '@shared/i18n';
import { colors } from '@shared/theme';
import { Button, Note, Section, SectionTitle, T, Tag } from '@shared/components/ui';
import { Empty, IconBox, Item, Radio } from '@shared/components/blocks';
import { notify } from '@shared/components/Toast';
import { Screen } from '@core/kit';
import { roles } from '../../job-types/registry';
import { useStore } from '../../lib/store';

const vehicleSpecs: Record<string, { model: string; fuel: string; insurance: string }> = {
  'GJ-06-CD-5521': { model: 'Honda Activa 6G · 2-Wheeler', fuel: 'Petrol', insurance: 'Valid till Dec 2027' },
  'GJ-06-KL-9014': { model: 'Ather 450X · Electric Scooter', fuel: 'EV', insurance: 'Valid till Nov 2027' },
  'GJ-06-AB-1234': { model: 'Force Traveller · ALS Ambulance', fuel: 'Diesel', insurance: 'Valid till Mar 2028' },
  'GJ-06-OX-4410': { model: 'Mahindra Bolero Pik-Up · Oxygen Carrier', fuel: 'Diesel', insurance: 'Valid till Aug 2027' },
  'GJ-06-EQ-7782': { model: 'Tata Ace Gold · Equipment Van', fuel: 'CNG', insurance: 'Valid till Oct 2027' },
  'GJ-06-HV-3009': { model: 'Force Traveller · Subvahini Freezer Van', fuel: 'Diesel', insurance: 'Valid till Jan 2028' },
};

export function VehicleSelection() {
  const { state, set } = useStore();
  const tx = useTx();
  const vehicles = state.role ? roles[state.role].vehicles : [];

  return (
    <Screen
      title={tx('Vehicle Selection')}
      subtitle={state.role ? tx(roles[state.role].title) : undefined}
      footer={
        <Button
          title={tx('Save Vehicle')}
          onPress={() => {
            notify(tx('Shift vehicle updated'));
            router.back();
          }}
          style={{ flex: 1 }}
        />
      }>
      {vehicles.length === 0 ? (
        <Section>
          <Empty
            image="homevisit"
            title={tx('No fleet vehicle required')}
            text={tx('Your healthcare role does not require a registered fleet vehicle. You can use personal commute.')}
          />
        </Section>
      ) : (
        <>
          <Section>
            <SectionTitle title={tx('Assigned Vehicles')} />
            {vehicles.map(v => {
              const spec = vehicleSpecs[v] ?? { model: 'Registered Fleet Vehicle', fuel: 'Standard', insurance: 'Active' };
              return (
                <Radio
                  key={v}
                  title={v}
                  text={`${spec.model} · ${spec.fuel}`}
                  left={<IconBox icon={Bike} tone="info" />}
                  right={<Tag text={spec.fuel} tone="ok" />}
                  on={state.vehicle === v}
                  onPress={() => set(() => ({ vehicle: v }))}
                />
              );
            })}
          </Section>

          {state.vehicle ? (
            <Section>
              <SectionTitle title={tx('Selected Vehicle Compliance')} />
              <Item
                first
                left={<IconBox icon={ShieldCheck} tone="ok" />}
                title={tx('RC, Insurance & PUC')}
                text={vehicleSpecs[state.vehicle]?.insurance ?? tx('All vehicle documents verified')}
                right={<Tag text={tx('Verified')} tone="ok" />}
              />
              <T size={12} color={colors.sub}>
                {tx('Vehicle number is stored in ALL CAPS per Happy Health 24 compliance rules.')}
              </T>
            </Section>
          ) : (
            <Note tone="warn" text={tx('Select a vehicle before going online for your shift.')} />
          )}
        </>
      )}
    </Screen>
  );
}
