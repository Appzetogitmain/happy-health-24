import React, { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useTx } from '@shared/i18n';
import { colors, themed } from '@shared/theme';
import { router } from 'expo-router';
import { Button, Chip, Note, Row, Section, T, Tag } from '@shared/components/ui';
import { Bar, Empty, IconBox, KV } from '@shared/components/blocks';
import { AlertTriangle, Pencil, ShieldCheck } from '../../components/icons';
import { complianceSummary, DocumentsList, PartnerScreen } from '../../components/PartnerUI';
import { categories, type CategoryId } from '../../categories/registry';
import { listingHidden, useStore } from '../../lib/store';
import { md3, md3Shape, md3Space } from '../../theme/md3';

export function Compliance() {
  const { state, set } = useStore();
  const tx = useTx();
  const selectedIds = state.selectedCategories ?? [];
  const [viewedId, setViewedId] = useState<CategoryId | undefined>(state.category ?? selectedIds[0]);
  const activeId = viewedId && (selectedIds.includes(viewedId) || viewedId === state.category)
    ? viewedId
    : (state.category ?? selectedIds[0]);
  const cat = activeId ? categories[activeId] : undefined;

  if (!cat) {
    return (
      <PartnerScreen title={tx('Licences and documents')}>
        <Empty
          image="shield"
          title={tx('No services selected yet')}
          text={tx('Choose the services you provide to see which licences and verification details apply.')}
          action={tx('Choose services')}
          onAction={() => router.push('/choose-services')}
        />
      </PartnerScreen>
    );
  }

  const specs = cat.docs;
  const hidden = listingHidden(state);
  const comp = complianceSummary(specs, state.docs);
  const pct = comp.total ? (comp.valid / comp.total) * 100 : 0;
  const savedVerify = state.serviceDetails?.[cat.id]?.verification ?? {};
  const enteredVerify = cat.verification.fields.filter(f => (savedVerify[f.key] ?? '').trim().length > 0).length;
  const totalVerify = cat.verification.fields.length;

  const tone = hidden ? 'bad' : comp.soon > 0 || comp.missing > 0 ? 'warn' : 'ok';
  const headline = hidden
    ? tx('Listing hidden: licence expired or missing')
    : comp.soon > 0
    ? tx('{{n}} licence expiring soon', { n: comp.soon })
    : comp.missing > 0
    ? tx('{{valid}} of {{total}} documents uploaded', { valid: comp.valid, total: comp.total })
    : tx('All licences are up to date');

  return (
    <PartnerScreen title={tx('Licences and verification')}>
      {selectedIds.length > 1 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.switcher}>
          {selectedIds.map(id => (
            <Chip
              key={id}
              title={tx(categories[id].shortTitle)}
              selected={id === cat.id}
              onPress={() => setViewedId(id)}
            />
          ))}
        </ScrollView>
      ) : null}

      <Section style={styles.gap}>
        <Row gap={12}>
          <IconBox icon={hidden ? AlertTriangle : ShieldCheck} tone={tone} box={44} />
          <View style={styles.fill}>
            <T size={15} weight={600} color={md3.onSurface}>
              {headline}
            </T>
            <T size={13} color={md3.onSurfaceVariant}>
              {tx(cat.autoCheckNote)}
            </T>
          </View>
          <Tag tone={tone} text={hidden ? tx('Hidden') : comp.soon > 0 ? tx('Renew') : tx('Active')} />
        </Row>
        <Bar percent={pct} color={tone === 'bad' ? colors.red : tone === 'warn' ? colors.highlight : colors.green} />
        <Row gap={8}>
          <View style={styles.pill}>
            <T size={14} weight={700} color={colors.good}>
              {comp.ok}
            </T>
            <T size={12} color={md3.onSurfaceVariant}>
              {tx('Valid')}
            </T>
          </View>
          <View style={styles.pill}>
            <T size={14} weight={700} color={colors.amber}>
              {comp.soon}
            </T>
            <T size={12} color={md3.onSurfaceVariant}>
              {tx('Expiring')}
            </T>
          </View>
          <View style={styles.pill}>
            <T size={14} weight={700} color={colors.bad}>
              {comp.expired}
            </T>
            <T size={12} color={md3.onSurfaceVariant}>
              {tx('Expired')}
            </T>
          </View>
          <View style={styles.pill}>
            <T size={14} weight={700} color={md3.onSurface}>
              {comp.missing}
            </T>
            <T size={12} color={md3.onSurfaceVariant}>
              {tx('Missing')}
            </T>
          </View>
        </Row>
      </Section>

      {/* Per-service verification data summary */}
      <Section style={styles.gap}>
        <Row gap={10}>
          <IconBox icon={ShieldCheck} tone={enteredVerify === totalVerify ? 'ok' : 'info'} box={38} />
          <View style={styles.fill}>
            <T size={15} weight={600} color={md3.onSurface}>
              {tx('{{service}} verification', { service: tx(cat.shortTitle) })}
            </T>
            <T size={12.5} color={md3.onSurfaceVariant}>
              {tx(cat.verification.authority)}
            </T>
          </View>
          <Tag
            tone={enteredVerify === totalVerify ? 'ok' : 'warn'}
            text={`${enteredVerify}/${totalVerify}`}
          />
        </Row>
        {cat.verification.fields.map(f => (
          <KV
            key={f.key}
            k={tx(f.label)}
            v={(savedVerify[f.key] ?? '').trim() || tx('Not added')}
          />
        ))}
        <Button
          small
          kind="outline"
          icon={Pencil}
          title={tx('Update verification details')}
          onPress={() => router.push({ pathname: '/setup/[id]', params: { id: cat.id } })}
        />
      </Section>

      <View style={styles.notePad}>
        <Note text={tx('Reminders: 30, 15 and 7 days prior.')} />
      </View>

      <DocumentsList
        specs={specs}
        docs={state.docs}
        reviews={state.docReviews}
        onChange={(id, doc) => set(s => ({ docs: { ...s.docs, [id]: doc } }))}
      />
    </PartnerScreen>
  );
}

const styles = themed(() => ({
  fill: { flex: 1, minWidth: 0 },
  gap: { gap: md3Space.sm },
  switcher: { paddingHorizontal: md3Space.md, paddingTop: md3Space.xs, gap: md3Space.xs },
  notePad: { paddingHorizontal: md3Space.md },
  pill: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: md3Space.xs + 2,
    borderRadius: md3Shape.medium,
    borderCurve: 'continuous',
    backgroundColor: md3.surfaceContainerLow,
  },
}));
