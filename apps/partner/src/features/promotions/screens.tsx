import React, { useState } from 'react';
import { View } from 'react-native';
import { useTx } from '@shared/i18n';
import { colors, radius, space, themed } from '@shared/theme';
import { Button, Divider, Field, Note, Row, Section, SectionTitle, ServiceImage, T, Tag } from '@shared/components/ui';
import { Card, Choices, Empty, KV, Segments, Total } from '@shared/components/blocks';
import { notify } from '@shared/components/Toast';
import { inr } from '@core/rules';
import type { ServiceImageName } from '@shared/images';
import { Megaphone } from '../../components/icons';
import { PartnerScreen } from '../../components/PartnerUI';
import type { PromoAd } from '../../categories/registry';
import { useStore } from '../../lib/store';

const PLACEMENTS: { id: PromoAd['placement']; label: string; sharedPrice: number; wholePrice: number }[] = [
  { id: 'carousel', label: 'Home carousel (Pos 2–3)', sharedPrice: 1500, wholePrice: 3750 },
  { id: 'offer_strip', label: 'Home offer strip', sharedPrice: 750, wholePrice: 1800 },
  { id: 'category', label: 'Category banner', sharedPrice: 900, wholePrice: 2200 },
  { id: 'sponsored', label: 'Sponsored listing', sharedPrice: 1100, wholePrice: 2600 },
];
const WEEKS = ['5 Jan – 11 Jan', '12 Jan – 18 Jan', '19 Jan – 25 Jan'];
const CTAS: PromoAd['cta'][] = ['Book now', 'Order now', 'View offer'];
const ART: ServiceImageName[] = ['doctors', 'medicines', 'lab', 'heart', 'shield'];

/** Built directly from docs/PROMOTIONS-PLAN.md (template-based ads, shared rotation, GST, waitlist). */
export function Promotions() {
  const { state, set } = useStore();
  const tx = useTx();
  const [tab, setTab] = useState(0);
  const [placement, setPlacement] = useState<PromoAd['placement']>('carousel');
  const [shareMode, setShareMode] = useState<'shared' | 'whole'>('shared');
  const [district, setDistrict] = useState('Vadodara');
  const [week, setWeek] = useState(WEEKS[0]!);
  const [headline, setHeadline] = useState('Full Health Checkup');
  const [detail, setDetail] = useState('Same-day digital reports · Home pickup');
  const [offerLabel, setOfferLabel] = useState('20% OFF');
  const [cta, setCta] = useState<PromoAd['cta']>('Book now');
  const [image, setImage] = useState<ServiceImageName>('lab');

  const slot = PLACEMENTS.find(p => p.id === placement) ?? PLACEMENTS[0]!;
  const price = shareMode === 'whole' ? slot.wholePrice : slot.sharedPrice;
  const gst = Math.round(price * 0.18);
  const total = price + gst;
  const ads = state.ads ?? [];
  const waitlist = state.waitlist ?? [];

  const submitAd = () => {
    const ad: PromoAd = {
      id: `AD-${Math.floor(400 + Math.random() * 500)}`,
      placement,
      position: placement === 'carousel' ? 2 : 1,
      district: district.trim() || 'Vadodara',
      week,
      shareMode,
      headline: headline.trim(),
      detail: detail.trim(),
      offerLabel: offerLabel.trim(),
      cta,
      target: 'Partner profile',
      image,
      price: total,
      status: 'pending',
      views: 0,
      taps: 0,
      bookings: 0,
    };
    set(s => ({ ads: [ad, ...(s.ads ?? [])] }));
    setTab(1);
    notify(tx('Ad submitted for admin compliance review'));
  };

  return (
    <PartnerScreen
      title={tx('Promotions and banners')}
      top={<Segments items={[tx('Create ad'), `${tx('My ads')} ${ads.length}`, tx('Waitlist')]} value={tab} onChange={setTab} />}>
      {tab === 0 ? (
        <>
          <Section style={styles.gap}>
            <Note
              tone="warn"
              text={tx('Ads never appear on ambulance, SOS, hearse van, blood requests, payments, prescriptions or reports. Every ad requires admin approval.')}
            />
            <T size={12.5} weight={600}>
              {tx('Choose placement')}
            </T>
            <Choices
              items={PLACEMENTS.map(p => ({ id: p.id, title: tx(p.label) }))}
              value={[placement]}
              onChange={setPlacement}
            />
            <Row gap={8} style={styles.topAlign}>
              <Field label={tx('District')} value={district} onChangeText={setDistrict} style={styles.fill} />
            </Row>
            <T size={12.5} weight={600}>
              {tx('Week (Mon – Sun)')}
            </T>
            <Choices items={WEEKS.map(w => ({ id: w, title: w }))} value={[week]} onChange={setWeek} />
            <T size={12.5} weight={600}>
              {tx('Rotation mode')}
            </T>
            <Choices
              items={[
                { id: 'shared', title: tx('Shared (1 of 3 partners)') },
                { id: 'whole', title: tx('Whole position (exclusive)') },
              ]}
              value={[shareMode]}
              onChange={setShareMode}
            />
          </Section>

          {/* HH24 Template Editor + Live Preview */}
          <Section style={styles.gap}>
            <SectionTitle title={tx('Banner template preview')} />
            <View style={styles.previewBanner}>
              <View style={styles.fill}>
                <Row gap={6}>
                  <View style={styles.adPill}>
                    <T size={9.5} weight={800} color={colors.white}>
                      {tx('AD')}
                    </T>
                  </View>
                  {offerLabel.trim() ? (
                    <View style={styles.offerPill}>
                      <T size={10} weight={800} color={colors.onAccent}>
                        {offerLabel.trim()}
                      </T>
                    </View>
                  ) : null}
                </Row>
                <T size={16} weight={800} color={colors.white} style={styles.previewTitle}>
                  {headline || tx('Short headline')}
                </T>
                <T size={12} color={colors.onDeep} numberOfLines={2}>
                  {detail || tx('One-line service detail')}
                </T>
                <View style={styles.previewCta}>
                  <T size={11.5} weight={700} color={colors.onAccent}>
                    {tx(cta)}
                  </T>
                </View>
              </View>
              <ServiceImage name={image} box={64} />
            </View>

            <Field label={tx('Headline')} value={headline} onChangeText={setHeadline} maxLength={38} />
            <Field label={tx('One-line detail')} value={detail} onChangeText={setDetail} maxLength={64} />
            <Field label={tx('Offer label')} value={offerLabel} onChangeText={setOfferLabel} maxLength={16} />
            <T size={12.5} weight={600}>
              {tx('Button label')}
            </T>
            <Choices items={CTAS.map(c => ({ id: c, title: tx(c) }))} value={[cta]} onChange={setCta} />
            <T size={12.5} weight={600}>
              {tx('3D illustration')}
            </T>
            <Choices items={ART.map(a => ({ id: a, title: a }))} value={[image]} onChange={setImage} />
          </Section>

          <Section style={styles.gap}>
            <SectionTitle title={tx('Slot pricing')} />
            <KV k={tx('Slot fee ({{mode}})', { mode: shareMode === 'whole' ? tx('Whole') : tx('Shared') })} v={inr(price)} />
            <KV k={tx('GST (18%)')} v={inr(gst)} />
            <Divider />
            <Total k={tx('Total payable')} v={inr(total)} />
            <Button
              icon={Megaphone}
              title={tx('Submit ad for approval')}
              disabled={!headline.trim()}
              onPress={submitAd}
            />
          </Section>
        </>
      ) : null}

      {tab === 1 ? (
        <View style={styles.listPad}>
          {ads.length ? (
            ads.map(ad => (
              <Card key={ad.id} style={styles.cardGap}>
                <Row gap={10}>
                  <ServiceImage name={ad.image} box={46} />
                  <View style={styles.fill}>
                    <Row gap={6}>
                      <T size={14} weight={700} style={styles.fill} numberOfLines={1}>
                        {ad.headline}
                      </T>
                      <Tag
                        tone={ad.status === 'approved' ? 'ok' : ad.status === 'rejected' ? 'bad' : 'warn'}
                        text={tx(ad.status === 'approved' ? 'Live' : ad.status === 'rejected' ? 'Rejected' : ad.status === 'paused' ? 'Paused' : 'Pending review')}
                      />
                    </Row>
                    <T size={11.5} color={colors.sub}>
                      {`${ad.district} · ${ad.week} · ${ad.shareMode === 'whole' ? tx('Whole') : tx('Shared')}`}
                    </T>
                  </View>
                </Row>
                <Divider />
                <Row gap={8}>
                  <View style={styles.metricCell}>
                    <T size={15} weight={800}>
                      {ad.views}
                    </T>
                    <T size={10.5} color={colors.sub}>
                      {tx('Views')}
                    </T>
                  </View>
                  <View style={styles.metricCell}>
                    <T size={15} weight={800}>
                      {ad.taps}
                    </T>
                    <T size={10.5} color={colors.sub}>
                      {tx('Taps')}
                    </T>
                  </View>
                  <View style={styles.metricCell}>
                    <T size={15} weight={800} color={colors.good}>
                      {ad.bookings}
                    </T>
                    <T size={10.5} color={colors.sub}>
                      {tx('Bookings')}
                    </T>
                  </View>
                </Row>
              </Card>
            ))
          ) : (
            <Empty image="package" title={tx('No ads created yet')} />
          )}
        </View>
      ) : null}

      {tab === 2 ? (
        <Section style={styles.gap}>
          <T color={colors.sub}>
            {tx('When a weekly district slot is full, join the waitlist to get notified first if a slot opens.')}
          </T>
          <Button
            kind="outline"
            title={tx('Join waitlist for {{week}}', { week })}
            onPress={() => {
              set(s => ({
                waitlist: [
                  { id: `WL-${Date.now()}`, placement: slot.label, district, week },
                  ...(s.waitlist ?? []),
                ],
              }));
              notify(tx('Added to waitlist'));
            }}
          />
          {waitlist.map(w => (
            <Card key={w.id}>
              <T size={13.5} weight={700}>
                {w.placement}
              </T>
              <T size={12} color={colors.sub}>
                {`${w.district} · ${w.week}`}
              </T>
            </Card>
          ))}
        </Section>
      ) : null}
    </PartnerScreen>
  );
}

const styles = themed(() => ({
  fill: { flex: 1, minWidth: 0 },
  topAlign: { alignItems: 'flex-start' },
  gap: { gap: 11 },
  cardGap: { gap: 10 },
  listPad: { paddingHorizontal: space.gutter, paddingVertical: 6, gap: 10 },
  previewBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: radius.xl,
    padding: 16,
    backgroundColor: colors.deep,
  },
  adPill: { backgroundColor: 'rgba(255,255,255,0.22)', borderRadius: 4, paddingHorizontal: 5, paddingVertical: 1 },
  offerPill: { backgroundColor: colors.highlight, borderRadius: 4, paddingHorizontal: 6, paddingVertical: 1 },
  previewTitle: { marginTop: 6 },
  previewCta: {
    marginTop: 10,
    alignSelf: 'flex-start',
    backgroundColor: colors.accent,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.sm,
  },
  metricCell: { flex: 1, alignItems: 'center', backgroundColor: colors.bg, borderRadius: radius.md, paddingVertical: 8 },
}));
