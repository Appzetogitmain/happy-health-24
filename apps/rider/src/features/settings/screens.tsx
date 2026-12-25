import React from 'react';
import { router } from 'expo-router';
import { Bell, Bike, FileText, HelpCircle, Languages, ShieldCheck, Wallet } from '@shared/icons';
import { useTx } from '@shared/i18n';
import { Button, Section, SectionTitle, Tag, Toggle } from '@shared/components/ui';
import { Face, IconBox, Item } from '@shared/components/blocks';
import { Screen } from '@core/kit';
import { inr } from '@core/rules';
import { roles } from '../../job-types/registry';
import { initial, useStore } from '../../lib/store';

export function Profile() {
  const { state, set } = useStore();
  const tx = useTx();
  const roleTitle = state.role ? roles[state.role].title : 'Rider';
  const unread = state.notifications.filter(n => !n.read).length;

  const flag = (key: 'night' | 'contrast', title: string) => (
    <Item title={tx(title)} right={<Toggle label={tx(title)} on={state[key]} onChange={on => set(() => ({ [key]: on }))} />} />
  );

  return (
    <Screen title={tx('Profile')} root>
      <Section>
        <Item
          first
          left={<Face photo="rohan" name={state.profile?.name ?? 'Rider'} box={50} round />}
          title={state.profile?.name ?? tx('Happy Health Rider')}
          text={`+91 ${state.phone ?? '98250 00000'} · ${state.partnerCode ?? 'HH24'} · ${tx(roleTitle)}`}
          right={<Tag text={state.approved ? tx('Verified') : tx('Pending')} tone={state.approved ? 'ok' : 'warn'} />}
        />
      </Section>

      <Section>
        <SectionTitle title={tx('Work & Account')} />
        <Item
          first
          left={<IconBox icon={Bike} tone="info" />}
          title={tx('Vehicle Selection')}
          text={state.vehicle ?? tx('No vehicle selected')}
          onPress={() => router.push('/vehicle')}
        />
        <Item
          left={<IconBox icon={FileText} tone="ok" />}
          title={tx('Documents & KYC')}
          text={tx('Licence, RC, insurance & police verification')}
          onPress={() => router.push('/documents')}
        />
        <Item
          left={<IconBox icon={Wallet} tone="warn" />}
          title={tx('Cash Wallet')}
          text={tx('Holding {{amt}}', { amt: inr(state.cash) })}
          onPress={() => router.push('/wallet')}
        />
        <Item
          left={<IconBox icon={Bell} tone="info" />}
          title={tx('Notifications')}
          text={unread ? tx('{{n}} unread alerts', { n: unread }) : tx('All caught up')}
          onPress={() => router.push('/notifications')}
        />
      </Section>

      <Section>
        <SectionTitle title={tx('Display & Language')} />
        <Item
          first
          left={<IconBox icon={Languages} tone="info" />}
          title={tx('Language')}
          text={tx('English, Hindi, Gujarati & 20 more')}
          onPress={() => router.push('/language')}
        />
        {flag('night', 'Night driving mode')}
        {flag('contrast', 'High contrast for sunlight')}
      </Section>

      <Section>
        <SectionTitle title={tx('Help')} />
        <Item
          first
          left={<IconBox icon={HelpCircle} tone="info" />}
          title={tx('Help & Support')}
          text={tx('24x7 rider helpline, SOS & FAQs')}
          onPress={() => router.push('/support')}
        />
        <Item
          left={<IconBox icon={ShieldCheck} tone="ok" />}
          title={tx('Splash Preview')}
          text={tx('View Happy Health 24 Rider branding')}
          onPress={() => router.push('/splash')}
        />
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
