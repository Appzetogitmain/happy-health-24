import React from 'react';
import { router } from 'expo-router';
import { useTx } from '@shared/i18n';
import { Button, Section, Toggle } from '@shared/components/ui';
import { Item } from '@shared/components/blocks';
import { Screen } from '@core/kit';
import { initial, useStore } from '../../lib/store';

export function Profile() {
  const { state, set } = useStore();
  const tx = useTx();
  const flag = (key: 'night' | 'contrast', title: string) => (
    <Item title={tx(title)} right={<Toggle label={tx(title)} on={state[key]} onChange={on => set(() => ({ [key]: on }))} />} />
  );
  return (
    <Screen title={tx('Profile')} root>
      <Section>
        <Item first title={state.profile?.name ?? ''} text={`+91 ${state.phone} · ${state.partnerCode}`} />
        <Item title={tx('Documents')} onPress={() => router.push('/documents')} />
        <Item title={tx('Language')} onPress={() => router.push('/language')} />
        {flag('night', 'Night driving mode')}
        {flag('contrast', 'High contrast for sunlight')}
      </Section>
      <Section>
        <Button
          kind="outline"
          title={tx('Demo: try another kind of work')}
          onPress={() => {
            set(() => ({ role: undefined, partnerCode: undefined, profile: undefined, approved: false, submitted: false, online: false }));
            router.replace('/');
          }}
        />
        <Button
          kind="softDanger"
          title={tx('Log out')}
          onPress={() => {
            set(s => ({ ...initial, language: s.language }));
            router.replace('/');
          }}
        />
      </Section>
    </Screen>
  );
}
