import React from 'react';
import { router } from 'expo-router';
import { Bell, Bike, FileText, HelpCircle, Languages, ShieldCheck, Wallet } from '@shared/icons';
import { useTx } from '@shared/i18n';
import { Button, Section, SectionTitle, Tag, Toggle } from '@shared/components/ui';
import { Face, IconBox, Item, KV } from '@shared/components/blocks';
import { Screen } from '@core/kit';
import { inr } from '@core/rules';
import { jobTypes, roles } from '../../job-types/registry';
import { logoutRider, useStore } from '../../lib/store';
import { TabBottomSpacer } from '../../components/rider/TabBottomSpacer';

export function Profile() {
  const { state, set } = useStore();
  const tx = useTx();
  const session = state.session;
  const roleTitle = state.role ? roles[state.role].title : 'Rider';
  const categoryTitle = state.assignedCategory ? jobTypes[state.assignedCategory].title : roleTitle;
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
          text={`+91 ${state.phone ?? '98250 00000'} · ${session?.loginId ?? state.partnerCode ?? 'HH24'}`}
          right={<Tag text={session?.accountStatus === 'active' ? tx('Active') : tx('Restricted')} tone={session?.accountStatus === 'active' ? 'ok' : 'warn'} />}
        />
        <KV k={tx('Partner')} v={session ? `${session.partnerName} (${session.partnerId})` : state.partnerCode ?? '—'} />
        <KV k={tx('Assigned Category')} v={tx(categoryTitle)} strong />
        <KV k={tx('Permissions')} v={session?.permissions.length ? session.permissions.join(', ') : tx('Standard')} />
      </Section>

      <Section>
        <SectionTitle title={tx('Work & Account')} />
        <Item
          first
          left={<IconBox icon={Bike} tone="info" />}
          title={tx('Assigned Vehicle')}
          text={state.vehicle ?? tx('No vehicle assigned')}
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
          kind="softDanger"
          title={tx('Log out')}
          onPress={() => {
            set(s => logoutRider(s));
            router.replace('/');
          }}
        />
      </Section>
      <TabBottomSpacer />
    </Screen>
  );
}
