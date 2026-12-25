import React from 'react';
import { router } from 'expo-router';
import { useTx } from '@shared/i18n';
import { Empty } from '@shared/components/blocks';
import { PartnerScreen } from '../src/components/PartnerUI';

export default function NotFound() {
  const tx = useTx();
  return (
    <PartnerScreen title={tx('Page not found')}>
      <Empty image="clipboard" title={tx('This page does not exist.')} action={tx('Go to dashboard')} onAction={() => router.replace('/')} />
    </PartnerScreen>
  );
}
