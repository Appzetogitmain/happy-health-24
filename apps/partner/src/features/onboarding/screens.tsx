import React, { useState } from 'react';
import { Image, KeyboardAvoidingView, Pressable, ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTx } from '@shared/i18n';
import { colors, radius, space, themed } from '@shared/theme';
import { Logo } from '@shared/components/Logo';
import { PageBar } from '@shared/components/PageBar';
import { Button, CheckRow, Chip, Divider, Field, Note, Row, Section, SectionTitle, ServiceImage, T, Tag } from '@shared/components/ui';
import { Bar, Card, IconBox, KV, Radio, Steps } from '@shared/components/blocks';
import { SampleMap } from '@shared/components/SampleMap';
import { pickPhoto } from '@core/kit';
import { cleanPhone, docState, inr, isPhone } from '@core/rules';
import { ArrowRight, Building2, Check, ChevronRight, Clock4, Eye, EyeOff, Landmark, Languages, Lock, MapPin, Phone, Plus, ShieldCheck, User } from '../../components/icons';
import { complianceSummary, DemoBanner, DocumentsList, formatPhoneDisplay, PartnerScreen, PhotoDropzone } from '../../components/PartnerUI';
import { M3Button, M3Card, M3TextField } from '../../components/MD3';
import { md3, md3Elevation, md3Shape, md3Space } from '../../theme/md3';
import { categories, CATEGORY_IDS, type CategoryId } from '../../categories/registry';
import { AGREEMENT_VERSION, PARTNER_PLANS, type PlanId } from '../../engines/money';
import { chooseCategory, PHOTOS_REQUIRED, useStore } from '../../lib/store';

const next = () => router.replace('/');

// ---------------------------------------------------------------- Basic registration (single fast step -> Dashboard!)

export function Business() {
  const { state, set } = useStore();
  const tx = useTx();
  const insets = useSafeAreaInsets();
  const isEditing = !!state.business && state.verified;
  const needsPhone = !state.verified;
  const [phone, setPhone] = useState(state.phone ?? '');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [form, setForm] = useState({
    name: state.business?.name ?? '',
    owner: state.business?.owner ?? '',
    city: state.business?.city ?? 'VADODARA',
    address: state.business?.address ?? '',
    pincode: state.business?.pincode ?? '',
    photo: state.business?.photo ?? '',
    mapPin: state.business?.mapPin ?? ([195, 150] as [number, number]),
    photos: state.business?.photos ?? ([] as string[]),
  });
  const field = (key: 'name' | 'owner' | 'city' | 'address') => (v: string) =>
    setForm(f => ({ ...f, [key]: v.toUpperCase() }));
  const pinValid = /^\d{6}$/.test(form.pincode);
  const passValid = !needsPhone || password.length >= 6;
  const phoneOk = !needsPhone || isPhone(phone);
  const ok = Boolean(
    phoneOk &&
    passValid &&
    form.name.trim() &&
    form.owner.trim() &&
    form.address.trim() &&
    pinValid,
  );

  const goLogin = () => {
    set(() => ({ verified: false }));
    router.replace('/login');
  };

  const submit = () => {
    set(() => ({
      business: form,
      ...(needsPhone ? { phone } : {}),
      approved: true,
      submitted: state.submitted,
    }));
    if (isEditing) {
      router.back();
    } else if (needsPhone) {
      router.push({ pathname: '/otp', params: { phone } });
    } else {
      router.replace('/today');
    }
  };

  const langCode = (state.language ?? 'en').toUpperCase();

  if (isEditing) {
    return (
      <PartnerScreen
        title={tx('Business details')}
        subtitle={tx('Update your profile')}
        footer={
          <M3Button
            icon={Check}
            title={tx('Save changes')}
            disabled={!ok}
            style={styles.fill}
            onPress={submit}
          />
        }>
        <View style={styles.wizardLimit}>
          <M3Card variant="outlined" style={styles.regCard}>
            <M3TextField
              label={tx('Business or clinic name')}
              required
              value={form.name}
              onChangeText={field('name')}
              autoCapitalize="characters"
              placeholder="CARE CLINIC"
              leading={<Building2 size={17} color={form.name.trim() ? md3.primary : md3.onSurfaceVariant} strokeWidth={1.9} />}
              trailing={form.name.trim() ? <Check size={17} color={colors.good} strokeWidth={2.5} /> : undefined}
            />
            <M3TextField
              label={tx('Owner or doctor name')}
              required
              value={form.owner}
              onChangeText={field('owner')}
              autoCapitalize="characters"
              placeholder="DR. A SHAH"
              leading={<User size={17} color={form.owner.trim() ? md3.primary : md3.onSurfaceVariant} strokeWidth={1.9} />}
              trailing={form.owner.trim() ? <Check size={17} color={colors.good} strokeWidth={2.5} /> : undefined}
            />
            <Row gap={10} style={styles.topAlign}>
              <M3TextField
                label={tx('City')}
                value={form.city}
                onChangeText={field('city')}
                autoCapitalize="characters"
                placeholder="VADODARA"
                style={styles.fill}
              />
              <M3TextField
                label={tx('Pincode')}
                required
                keyboardType="number-pad"
                maxLength={6}
                placeholder="390007"
                value={form.pincode}
                errorText={form.pincode.length === 6 && !pinValid ? tx('6 digits') : undefined}
                onChangeText={pincode => setForm(f => ({ ...f, pincode: pincode.replace(/\D/g, '') }))}
                trailing={pinValid ? <Check size={17} color={colors.good} strokeWidth={2.5} /> : undefined}
                style={styles.fill}
              />
            </Row>
            <M3TextField
              label={tx('Full address')}
              required
              multiline
              value={form.address}
              onChangeText={field('address')}
              autoCapitalize="characters"
              placeholder="ALKAPURI, VADODARA"
              leading={<MapPin size={17} color={form.address.trim() ? md3.primary : md3.onSurfaceVariant} strokeWidth={1.9} />}
              trailing={form.address.trim() ? <Check size={17} color={colors.good} strokeWidth={2.5} /> : undefined}
            />
          </M3Card>

          <M3Card variant="outlined" style={styles.photoCard}>
            <PhotoDropzone
              label={tx('Shop or clinic photo')}
              uri={form.photo || undefined}
              onChange={photo => setForm(f => ({ ...f, photo }))}
            />
            <Divider />
            <Row gap={10}>
              <IconBox icon={MapPin} box={36} />
              <T size={14} weight={600} color={md3.onSurface} style={styles.fill}>
                {tx('Map location pin')}
              </T>
            </Row>
            <View style={styles.mapFrame}>
              <SampleMap height={150} pin={form.mapPin} />
            </View>
            <Row gap={8} style={styles.wrap}>
              {[
                { label: 'Alkapuri', point: [148, 130] as [number, number] },
                { label: 'Karelibaug', point: [215, 112] as [number, number] },
                { label: 'Manjalpur', point: [200, 215] as [number, number] },
              ].map(p => (
                <Chip
                  key={p.label}
                  title={p.label}
                  selected={form.mapPin[0] === p.point[0] && form.mapPin[1] === p.point[1]}
                  onPress={() => setForm(f => ({ ...f, mapPin: p.point }))}
                />
              ))}
            </Row>
            <Row>
              <T size={12.5} weight={600} style={styles.fill}>
                {tx('Facility photos ({{n}})', { n: form.photos.length })}
              </T>
              <M3Button
                small
                variant="tonal"
                icon={Plus}
                title={tx('Add photo')}
                onPress={() => pickPhoto('gallery', uri => setForm(f => ({ ...f, photos: [...f.photos, uri] })))}
              />
            </Row>
            {form.photos.length ? (
              <Row gap={8} style={styles.wrap}>
                {form.photos.map((uri, idx) => (
                  <Image key={`${uri}-${idx}`} source={{ uri }} style={styles.extraThumb} accessibilityLabel={tx('Facility photo')} />
                ))}
              </Row>
            ) : null}
          </M3Card>
        </View>
      </PartnerScreen>
    );
  }

  return (
    <KeyboardAvoidingView behavior="padding" style={styles.regCanvas}>
      <PageBar />
      <View style={[styles.topLangRow, { paddingTop: Math.max(insets.top, 8) + 4 }]}>
        <Pressable
          onPress={() => router.push('/language')}
          accessibilityRole="button"
          accessibilityLabel={tx('Choose language')}
          style={({ pressed }) => [styles.langPill, pressed && styles.pressed]}>
          <Languages size={13} color={md3.onSurfaceVariant} strokeWidth={2} />
          <T size={11.5} weight={600} color={md3.onSurface}>
            {langCode}
          </T>
        </Pressable>
      </View>

      <View
        style={[
          styles.regFixed,
          { paddingBottom: Math.max(insets.bottom, 14) },
        ]}>
        <View style={[styles.regLimit, styles.regCentered]}>
          {/* Compact centered brand header */}
          <View style={styles.brandCenter}>
            <Row gap={10} style={styles.centerRow}>
              <Logo size={38} />
              <T size={24} weight={700} color={md3.onSurface} style={styles.heroHeading} accessibilityRole="header">
                {tx('Registration')}
              </T>
            </Row>
            <T size={13} color={md3.onSurfaceVariant} style={styles.centerText}>
              {tx('Create your partner account')}
            </T>
          </View>

          {/* Always-visible Sign in / Register pill switcher */}
          <View style={styles.authToggle} accessibilityRole="radiogroup" accessibilityLabel={tx('Account mode')}>
            <Pressable
              onPress={goLogin}
              accessibilityRole="radio"
              accessibilityState={{ checked: false }}
              accessibilityLabel={tx('Sign in')}
              style={styles.authTab}>
              <T size={13.5} weight={500} color={md3.onSurfaceVariant}>
                {tx('Sign in')}
              </T>
            </Pressable>
            <Pressable
              accessibilityRole="radio"
              accessibilityState={{ checked: true }}
              accessibilityLabel={tx('Register')}
              style={[styles.authTab, styles.authTabActive]}>
              <T size={13.5} weight={600} color={md3.onSurface}>
                {tx('Register')}
              </T>
            </Pressable>
          </View>

          {/* Compact non-scrolling inputs */}
          <View style={styles.inputGroup}>
            {needsPhone ? (
              <M3TextField
                variant="filled"
                dense
                label={tx('Mobile number')}
                keyboardType="phone-pad"
                prefixText="+91"
                placeholder={tx('Mobile number')}
                value={formatPhoneDisplay(phone)}
                onChangeText={v => setPhone(cleanPhone(v))}
                leading={<Phone size={16} color={isPhone(phone) ? md3.primary : md3.onSurfaceVariant} strokeWidth={1.9} />}
                trailing={isPhone(phone) ? <Check size={16} color={colors.good} strokeWidth={2.5} /> : undefined}
              />
            ) : null}

            {needsPhone ? (
              <M3TextField
                variant="filled"
                dense
                label={tx('Password')}
                placeholder={tx('Password (min 6 chars)')}
                value={password}
                onChangeText={setPassword}
                autoCapitalize="none"
                secureTextEntry={!showPass}
                leading={<Lock size={16} color={passValid ? md3.primary : md3.onSurfaceVariant} strokeWidth={1.9} />}
                trailing={
                  <Pressable
                    onPress={() => setShowPass(p => !p)}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel={showPass ? tx('Hide password') : tx('Show password')}>
                    {showPass ? (
                      <EyeOff size={16} color={md3.onSurfaceVariant} strokeWidth={1.9} />
                    ) : (
                      <Eye size={16} color={md3.onSurfaceVariant} strokeWidth={1.9} />
                    )}
                  </Pressable>
                }
              />
            ) : null}

            <M3TextField
              variant="filled"
              dense
              label={tx('Business or clinic name')}
              value={form.name}
              onChangeText={field('name')}
              autoCapitalize="characters"
              placeholder={tx('Business or clinic name')}
              leading={<Building2 size={16} color={form.name.trim() ? md3.primary : md3.onSurfaceVariant} strokeWidth={1.9} />}
              trailing={form.name.trim() ? <Check size={16} color={colors.good} strokeWidth={2.5} /> : undefined}
            />

            <M3TextField
              variant="filled"
              dense
              label={tx('Owner or doctor name')}
              value={form.owner}
              onChangeText={field('owner')}
              autoCapitalize="characters"
              placeholder={tx('Owner or doctor name')}
              leading={<User size={16} color={form.owner.trim() ? md3.primary : md3.onSurfaceVariant} strokeWidth={1.9} />}
              trailing={form.owner.trim() ? <Check size={16} color={colors.good} strokeWidth={2.5} /> : undefined}
            />

            <Row gap={8} style={styles.topAlign}>
              <M3TextField
                variant="filled"
                dense
                label={tx('City')}
                value={form.city}
                onChangeText={field('city')}
                autoCapitalize="characters"
                placeholder={tx('City')}
                style={styles.fill}
              />
              <M3TextField
                variant="filled"
                dense
                label={tx('Pincode')}
                keyboardType="number-pad"
                maxLength={6}
                placeholder={tx('Pincode')}
                value={form.pincode}
                onChangeText={pincode => setForm(f => ({ ...f, pincode: pincode.replace(/\D/g, '') }))}
                trailing={pinValid ? <Check size={16} color={colors.good} strokeWidth={2.5} /> : undefined}
                style={styles.fill}
              />
            </Row>

            <M3TextField
              variant="filled"
              dense
              label={tx('Full address')}
              value={form.address}
              onChangeText={field('address')}
              autoCapitalize="characters"
              placeholder={tx('Full address')}
              leading={<MapPin size={16} color={form.address.trim() ? md3.primary : md3.onSurfaceVariant} strokeWidth={1.9} />}
              trailing={form.address.trim() ? <Check size={16} color={colors.good} strokeWidth={2.5} /> : undefined}
            />

            <M3Button
              icon={ArrowRight}
              title={needsPhone ? tx('Continue to verify') : tx('Enter dashboard')}
              disabled={!ok}
              onPress={submit}
              style={styles.primaryCta}
            />
          </View>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

// ---------------------------------------------------------------- Legacy route compatibility: Category picker

export function Category() {
  const { state, set } = useStore();
  const tx = useTx();
  return (
    <PartnerScreen title={tx('Switch active service')}>
      <View style={styles.wizardLimit}>
        <View style={styles.listPad}>
          {CATEGORY_IDS.map(id => {
            const cat = categories[id];
            return (
              <Pressable
                key={id}
                accessibilityRole="button"
                accessibilityLabel={tx(cat.title)}
                onPress={() => {
                  set(() => chooseCategory(id, state.selectedCategories));
                  router.replace('/today');
                }}
                style={({ pressed }) => [styles.catCard, pressed && styles.pressed]}>
                <ServiceImage name={cat.image} box={48} />
                <View style={styles.fill}>
                  <T size={14.5} weight={700}>
                    {tx(cat.title)}
                  </T>
                  <T size={12} color={colors.sub}>
                    {tx(cat.blurb)}
                  </T>
                </View>
                <ChevronRight size={18} color={colors.link} />
              </Pressable>
            );
          })}
        </View>
      </View>
    </PartnerScreen>
  );
}

// ---------------------------------------------------------------- Bank, PAN & GSTIN (accessed from Dashboard!)

export function BankTax() {
  const { state, set } = useStore();
  const tx = useTx();
  const [bank, setBank] = useState({
    account: state.bank?.account ?? '',
    ifsc: state.bank?.ifsc ?? '',
    pan: state.bank?.pan ?? '',
    gstin: state.bank?.gstin ?? '',
  });
  const accountOk = /^\d{9,18}$/.test(bank.account);
  const ifscOk = /^[A-Z]{4}0[A-Z0-9]{6}$/.test(bank.ifsc);
  const panOk = !bank.pan || /^[A-Z]{5}\d{4}[A-Z]$/.test(bank.pan);
  const gstinOk = !bank.gstin || bank.gstin.length === 15;
  const ok = accountOk && ifscOk && panOk && gstinOk;

  return (
    <PartnerScreen
      title={tx('Bank and tax')}
      subtitle={tx('Payout account & GST details')}
      footer={
        <Button
          title={tx('Save bank details')}
          disabled={!ok}
          style={styles.fill}
          onPress={() => {
            set(() => ({ bank }));
            router.back();
          }}
        />
      }>
      <Section>
        <Row gap={12}>
          <IconBox icon={Landmark} tone="ok" box={44} />
          <View style={styles.fill}>
            <T size={15} weight={700}>
              {tx('Where we send payouts')}
            </T>
            <T size={12} color={colors.sub}>
              {tx('Automatic penny-drop bank check, PAN and GSTIN verification run once live.')}
            </T>
          </View>
        </Row>
      </Section>

      <Section style={styles.formGap}>
        <Field
          label={tx('Bank account number')}
          required
          keyboardType="number-pad"
          placeholder="123456789012"
          value={bank.account}
          error={bank.account.length > 0 && bank.account.length < 9 ? tx('Enter 9 to 18 digits') : undefined}
          onChangeText={account => setBank(b => ({ ...b, account: account.replace(/\D/g, '').slice(0, 18) }))}
        />
        <Field
          label={tx('IFSC code')}
          required
          autoCapitalize="characters"
          maxLength={11}
          placeholder="SBIN0001234"
          value={bank.ifsc}
          note={tx('11 characters: 4 letters, 0, then 6 letters or digits')}
          error={bank.ifsc.length === 11 && !ifscOk ? tx('Check the IFSC code format') : undefined}
          onChangeText={v => setBank(b => ({ ...b, ifsc: v.toUpperCase() }))}
        />
        <Field
          label={tx('PAN number')}
          autoCapitalize="characters"
          maxLength={10}
          placeholder="ABCDE1234F"
          value={bank.pan}
          error={bank.pan.length > 0 && !panOk ? tx('Format: ABCDE1234F') : undefined}
          onChangeText={v => setBank(b => ({ ...b, pan: v.toUpperCase() }))}
        />
        <Field
          label={tx('GSTIN, if registered')}
          autoCapitalize="characters"
          maxLength={15}
          placeholder="24AAAAA0000A1Z5"
          value={bank.gstin}
          error={bank.gstin.length > 0 && !gstinOk ? tx('GSTIN must be 15 characters') : undefined}
          onChangeText={v => setBank(b => ({ ...b, gstin: v.toUpperCase() }))}
        />
      </Section>

      <Section style={styles.formGap}>
        <SectionTitle title={tx('Verification checks')} />
        <KV k={tx('Bank penny drop')} v={accountOk && ifscOk ? tx('Ready to verify') : tx('Pending')} color={accountOk && ifscOk ? colors.good : colors.sub} />
        <KV k={tx('PAN registry')} v={bank.pan && panOk ? tx('Ready to verify') : tx('Optional in demo')} />
        <KV k={tx('GSTIN status')} v={bank.gstin && gstinOk ? tx('Ready to verify') : tx('Optional')} />
        <DemoBanner text={tx('Demo build: the account is not checked with the bank yet.')} />
      </Section>
    </PartnerScreen>
  );
}

// ---------------------------------------------------------------- Plan & agreement (accessed from Dashboard!)

export function PlanSelection() {
  const { state, set } = useStore();
  const tx = useTx();
  const [picked, setPicked] = useState<PlanId>(state.plan ?? 'commission');
  const [agreed, setAgreed] = useState(!!state.agreementAcceptedAt);

  return (
    <PartnerScreen
      title={tx('Plan and agreement')}
      subtitle={tx('Partner fee plan')}
      footer={
        <Button
          title={tx('Accept and save')}
          disabled={!agreed}
          style={styles.fill}
          onPress={() => {
            set(() => ({ plan: picked, agreementAcceptedAt: new Date().toISOString() }));
            router.back();
          }}
        />
      }>
      <Section style={styles.formGap}>
        <T size={15} weight={700}>
          {tx('Choose how you want to pay platform fees')}
        </T>
        <T size={12} color={colors.sub}>
          {tx('All plans receive identical listing visibility. You can switch plans before the next billing cycle.')}
        </T>
        {state.selectedCategories.includes('doctor') ? (
          <Note text={tx('For doctors, fees are charged as a fixed technology/listing service fee per booking or month (NMC-compliant wording).')} />
        ) : null}
      </Section>

      <View style={styles.listPad}>
        {PARTNER_PLANS.map(p => (
          <Radio
            key={p.id}
            on={picked === p.id}
            onPress={() => setPicked(p.id)}
            title={tx(p.title)}
            text={`${tx(p.bestFor)}\n${tx(p.feeLabel)}`}
            right={
              <T size={14} weight={800} color={picked === p.id ? colors.link : colors.ink}>
                {p.monthlyFee === 0 ? tx('₹0/mo') : `${inr(p.monthlyFee)}/mo`}
              </T>
            }
          />
        ))}
      </View>

      <Section style={styles.formGap}>
        <SectionTitle title={tx('Partner agreement')} />
        <CheckRow
          required
          title={tx('I accept the Happy Health 24 Partner Agreement (v{{v}})', { v: AGREEMENT_VERSION })}
          subtitle={tx('Includes settlement terms, quality standards, data privacy (DPDP) and licence compliance rules.')}
          checked={agreed}
          onChange={setAgreed}
        />
        {state.agreementAcceptedAt ? (
          <T size={11.5} color={colors.good}>
            {tx('Accepted on {{date}}', { date: state.agreementAcceptedAt.slice(0, 10) })}
          </T>
        ) : null}
        <DemoBanner text={tx('Proposed starting plan rates for review. Final rates come from Admin settings.')} />
      </Section>
    </PartnerScreen>
  );
}

// ---------------------------------------------------------------- Documents (for active category)

export function Docs() {
  const { state, set } = useStore();
  const tx = useTx();
  const id: CategoryId = state.category ?? 'doctor';
  const cat = categories[id];
  const specs = cat.docs;
  const summary = complianceSummary(specs, state.docs);
  const complete = !PHOTOS_REQUIRED || specs.every(s => ['ok', 'soon'].includes(docState(s, state.docs[s.id])));
  const pct = summary.total ? (summary.valid / summary.total) * 100 : 0;

  return (
    <PartnerScreen
      title={tx('Licences and documents')}
      subtitle={tx(cat.title)}
      footer={
        <Button
          title={tx('Send for verification')}
          disabled={!complete}
          style={styles.fill}
          onPress={() => {
            set(() => ({ submitted: true }));
            router.push('/status');
          }}
        />
      }>
      <Section style={styles.formGap}>
        <Row>
          <View style={styles.fill}>
            <T size={14} weight={700}>
              {tx('{{valid}} of {{total}} documents ready', { valid: summary.valid, total: summary.total })}
            </T>
            <T size={12} color={colors.sub}>
              {tx(cat.autoCheckNote)}
            </T>
          </View>
          <Tag
            tone={summary.valid === summary.total ? 'ok' : summary.expired ? 'bad' : 'warn'}
            text={summary.valid === summary.total ? tx('Ready') : tx('In progress')}
          />
        </Row>
        <Bar percent={pct} color={summary.valid === summary.total ? colors.green : colors.primary} />
        {PHOTOS_REQUIRED ? null : <Note text={tx('Test build: documents are optional. You can add them later.')} />}
      </Section>

      <DocumentsList
        specs={specs}
        docs={state.docs}
        reviews={state.docReviews}
        onChange={(docId, doc) => set(s => ({ docs: { ...s.docs, [docId]: doc } }))}
      />
    </PartnerScreen>
  );
}

// ---------------------------------------------------------------- Verification status

export function Status() {
  const { state, set } = useStore();
  const tx = useTx();
  const cat = state.category ? categories[state.category] : undefined;
  const summary = cat ? complianceSummary(cat.docs, state.docs) : null;
  const plan = PARTNER_PLANS.find(p => p.id === (state.plan ?? 'commission'));
  const tail = state.bank?.account ? `•••• ${state.bank.account.slice(-4)}` : '—';
  const docReviews = state.docReviews ?? {};
  const hasRejected = Object.values(docReviews).some(r => r.status === 'rejected');

  return (
    <PartnerScreen title={tx('Verification')}>
      <View style={[styles.statusHero, hasRejected && styles.statusHeroWarn]}>
        <View style={styles.statusIcon}>
          <Clock4 size={26} color={colors.white} strokeWidth={2.2} />
        </View>
        <View style={styles.fill}>
          <T size={18} weight={800} color={colors.white}>
            {hasRejected ? tx('Action needed on a document') : tx('Your documents are being checked')}
          </T>
          <T size={12.5} color={colors.onDeep}>
            {hasRejected ? tx('Re-upload the rejected document below to resume review.') : tx('We will tell you when your listing goes live.')}
          </T>
        </View>
      </View>

      <Section style={styles.formGap}>
        <SectionTitle title={tx('Review progress')} />
        <Steps
          items={[
            [tx('Submitted'), tx('Done')],
            [tx('Under review'), hasRejected ? tx('Fix needed') : tx('In progress')],
            [tx('Listing live'), tx('Up next')],
          ]}
          done={1}
        />
      </Section>

      {cat ? (
        <Section style={styles.formGap}>
          <SectionTitle title={tx('Document status')} />
          {cat.docs.map(spec => {
            const rev = docReviews[spec.id];
            const tone = rev?.status === 'rejected' ? 'bad' : rev?.status === 'approved' ? 'ok' : 'warn';
            const label = rev?.status === 'rejected' ? 'Rejected' : rev?.status === 'approved' ? 'Approved' : 'Under review';
            return (
              <Card key={spec.id} style={styles.docReviewCard}>
                <Row>
                  <T size={13.5} weight={700} style={styles.fill}>
                    {tx(spec.title)}
                  </T>
                  <Tag tone={tone} text={tx(label)} />
                </Row>
                {rev?.status === 'rejected' ? (
                  <>
                    <T size={12} color={colors.bad}>
                      {rev.reason ?? tx('Photo blurry. Please upload a clearer copy.')}
                    </T>
                    <Button
                      small
                      kind="outline"
                      title={tx('Re-upload document')}
                      onPress={() =>
                        pickPhoto('gallery', uri =>
                          set(s => ({
                            docs: { ...s.docs, [spec.id]: { ...s.docs[spec.id], uri } },
                            docReviews: { ...(s.docReviews ?? {}), [spec.id]: { status: 'pending' } },
                          })),
                        )
                      }
                    />
                  </>
                ) : null}
              </Card>
            );
          })}
        </Section>
      ) : null}

      {state.business && cat ? (
        <Section style={styles.formGap}>
          <SectionTitle title={tx('Submitted details')} />
          <Card>
            <Row gap={12}>
              <ServiceImage name={cat.image} box={44} />
              <View style={styles.fill}>
                <T size={14} weight={700}>
                  {state.business.name}
                </T>
                <T size={12} color={colors.sub}>
                  {`${state.business.owner} · ${tx(cat.title)}`}
                </T>
              </View>
            </Row>
            <Divider />
            <KV k={tx('Address')} v={`${state.business.address}, ${state.business.pincode}`} />
            <KV k={tx('Payout account')} v={`${tail}${state.bank?.ifsc ? ` · ${state.bank.ifsc}` : ''}`} />
            {plan ? <KV k={tx('Selected plan')} v={tx(plan.title)} /> : null}
            {summary ? <KV k={tx('Documents attached')} v={`${summary.valid} / ${summary.total}`} /> : null}
          </Card>
        </Section>
      ) : null}

      <View style={styles.demoPad}>
        <DemoBanner
          text={tx('Demo: mark verification approved and return to dashboard.')}
          action={tx('Demo: approve now')}
          onAction={() => {
            set(() => ({ approved: true }));
            next();
          }}
        />
        {cat ? (
          <Button
            small
            kind="outline"
            title={tx('Demo: simulate rejected document')}
            onPress={() => {
              const target = cat.docs[cat.docs.length - 1]!;
              set(s => ({
                docReviews: {
                  ...(s.docReviews ?? {}),
                  [target.id]: { status: 'rejected', reason: tx('Expiry date is cut off. Re-upload full page.') },
                },
              }));
            }}
          />
        ) : null}
      </View>
    </PartnerScreen>
  );
}

const styles = themed(() => ({
  fill: { flex: 1, minWidth: 0 },
  wrap: { flexWrap: 'wrap' },
  topAlign: { alignItems: 'flex-start' },
  pressed: { opacity: 0.78 },
  wizardLimit: { width: '100%', maxWidth: 680, alignSelf: 'center', gap: space.section },
  listPad: { paddingHorizontal: space.gutter, paddingTop: 4, paddingBottom: 16, gap: 10 },
  catCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 14,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  formGap: { gap: 12 },
  regCanvas: { flex: 1, backgroundColor: md3.surfaceContainerLowest },
  topLangRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingHorizontal: md3Space.lg,
    paddingBottom: 4,
  },
  regLimit: { width: '100%', maxWidth: 520, alignSelf: 'center' },
  regFixed: { flex: 1, justifyContent: 'center', paddingHorizontal: md3Space.lg },
  regCentered: { gap: md3Space.sm + 2 },
  brandCenter: { alignItems: 'center', gap: 4 },
  centerRow: { justifyContent: 'center' },
  centerText: { textAlign: 'center' },
  heroHeading: { letterSpacing: -0.4 },
  langPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: md3Shape.full,
    borderCurve: 'continuous',
    backgroundColor: md3.surfaceContainerLow,
  },
  authToggle: {
    flexDirection: 'row',
    padding: 3,
    borderRadius: md3Shape.full,
    borderCurve: 'continuous',
    backgroundColor: md3.surfaceContainer,
  },
  authTab: {
    flex: 1,
    minHeight: 38,
    borderRadius: md3Shape.full,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  authTabActive: {
    backgroundColor: md3.surfaceContainerLowest,
    ...md3Elevation.level1,
  },
  inputGroup: { gap: md3Space.xs },
  primaryCta: { marginTop: 4 },
  switchPrompt: { justifyContent: 'center', paddingTop: 4 },
  regFooter: { justifyContent: 'center', paddingTop: md3Space.md },
  regCard: {
    backgroundColor: md3.surfaceContainerLowest,
    borderRadius: md3Shape.largeIncreased,
    borderCurve: 'continuous',
    padding: md3Space.md,
    gap: md3Space.sm + 2,
  },
  photoCard: { borderRadius: md3Shape.largeIncreased, padding: md3Space.md, gap: md3Space.sm },
  mapFrame: { borderRadius: radius.lg, overflow: 'hidden', borderWidth: 1, borderColor: colors.line },
  extraThumb: { width: 64, height: 64, borderRadius: radius.md, backgroundColor: colors.line },
  statusHero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: colors.deep,
    paddingHorizontal: space.gutter,
    paddingVertical: 20,
    borderRadius: radius.lg,
  },
  statusHeroWarn: { backgroundColor: colors.red },
  statusIcon: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.32)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  docReviewCard: { gap: 8 },
  demoPad: { paddingHorizontal: space.gutter, paddingVertical: 6, gap: 10 },
}));
