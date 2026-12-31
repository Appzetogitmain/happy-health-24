import React, { useState } from 'react';
import { PageBar } from '@shared/components/PageBar';
import { useTranslation } from 'react-i18next';
import { colors, themed } from '@shared/theme';
import { BottomBar, Button, CheckRow, Divider, Header, Page, Row, Section, SectionTitle, ServiceImage, T } from '@shared/components/ui';
import { createConsent, isUserApiConfigured } from '../lib/api';
import { useSession } from '../store/session';
import { nextRoute, type ScreenProps } from '../navigation/routes';

/** Raise this when the legal text changes, so everyone is asked again. */
const CONSENT_VERSION = 1;

export function ConsentScreen({ navigation }: ScreenProps<'Consent'>) {
  const { t } = useTranslation();
  const { session, update } = useSession();
  // Nothing is ticked in advance: consent has to be given, not assumed.
  const [terms, setTerms] = useState(false);
  const [share, setShare] = useState(false);
  const [adult, setAdult] = useState(false);
  const [whatsapp, setWhatsapp] = useState(false);
  const [offers, setOffers] = useState(false);
  const [error, setError] = useState('');
  const ok = terms && share && adult;

  const agree = async () => {
    setError('');
    const consent = {
      terms,
      shareWithProviders: share,
      adult,
      whatsapp,
      offers,
      agreedAt: new Date().toISOString(),
      version: CONSENT_VERSION,
    };
    if (isUserApiConfigured() && session.authToken) {
      try {
        const version = `v${CONSENT_VERSION}`;
        await Promise.all([
          createConsent(session.authToken, { purpose: 'terms', documentVersion: version, status: 'granted' }),
          createConsent(session.authToken, { purpose: 'share_with_providers', documentVersion: version, status: 'granted' }),
          createConsent(session.authToken, { purpose: 'whatsapp', documentVersion: version, status: whatsapp ? 'granted' : 'withdrawn' }),
          createConsent(session.authToken, { purpose: 'offers', documentVersion: version, status: offers ? 'granted' : 'withdrawn' }),
        ]);
      } catch {
        setError('Could not save your consent. Check your connection and try again.');
        return;
      }
    }
    update({ consent });
    navigation.replace(nextRoute({ ...session, consent }));
  };

  return (
    <Page
      header={
        <Header title={t('consent.header')} subtitle={t('common.step', { n: 1, total: 4 })} backLabel={t('common.back')} progress={0.25} />
      }
      footer={
        <BottomBar>
          <Button title={t('consent.agree')} onPress={agree} disabled={!ok} style={styles.fill} />
        </BottomBar>
      }>
      <PageBar />
      <Section>
        <Row gap={12}>
          <ServiceImage name="shield" box={60} />
          <T color={colors.sub} style={styles.fill}>
            {t('consent.intro')}
          </T>
        </Row>
      </Section>
      <Section style={styles.tight}>
        <SectionTitle title={t('consent.needed')} />
        <CheckRow required title={t('consent.terms')} subtitle={t('consent.termsText')} checked={terms} onChange={setTerms} />
        <Divider />
        <CheckRow required title={t('consent.share')} subtitle={t('consent.shareText')} checked={share} onChange={setShare} />
        <Divider />
        <CheckRow required title={t('consent.adult')} subtitle={t('consent.adultText')} checked={adult} onChange={setAdult} />
      </Section>
      <Section style={styles.tight}>
        <SectionTitle title={t('consent.optional')} />
        <CheckRow title={t('consent.whatsapp')} subtitle={t('consent.whatsappText')} checked={whatsapp} onChange={setWhatsapp} />
        <Divider />
        <CheckRow title={t('consent.offers')} subtitle={t('consent.offersText')} checked={offers} onChange={setOffers} />
      </Section>
      {error ? (
        <Section>
          <T size={12.5} color={colors.bad} accessibilityLiveRegion="polite">
            {error}
          </T>
        </Section>
      ) : null}
      {ok ? null : (
        <T size={12.5} color={colors.sub} style={styles.hint}>
          {t('consent.missing')}
        </T>
      )}
    </Page>
  );
}

const styles = themed(() => ({
  fill: { flex: 1 },
  tight: { gap: 2 },
  hint: { paddingHorizontal: 16, paddingBottom: 12 },
}));
