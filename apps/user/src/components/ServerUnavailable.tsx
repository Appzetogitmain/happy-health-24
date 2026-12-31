import React from 'react';
import { colors } from '@shared/theme';
import { Section, T } from '@shared/components/ui';
import { Empty } from '@shared/components/blocks';
import { useTx } from '@shared/i18n';
import type { ServiceImageName } from '@shared/images';

export function ServerEmptyState({
  image,
  title,
  text,
}: {
  image: ServiceImageName;
  title: string;
  text: string;
}) {
  const tx = useTx();
  return (
    <Section>
      <Empty image={image} title={tx(title)} text={tx(text)} />
      <T size={11.5} color={colors.sub}>
        {tx('Sample demo content is disabled when connected to the backend.')}
      </T>
    </Section>
  );
}
