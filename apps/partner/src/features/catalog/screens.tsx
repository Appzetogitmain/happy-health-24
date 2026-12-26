import React, { memo, useCallback, useMemo, useRef, useState, type ComponentRef } from 'react';
import { FlatList, KeyboardAvoidingView, Pressable, ScrollView, View, type ListRenderItemInfo } from 'react-native';
import { router, useCanGoBack, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTx } from '@shared/i18n';
import { colors, themed } from '@shared/theme';
import {
  BottomBar,
  Button,
  Chip,
  Divider,
  Header,
  Note,
  Row,
  Section,
  SectionTitle,
  ServiceImage,
  T,
  Tag,
  Toggle,
} from '@shared/components/ui';
import { PageBar } from '@shared/components/PageBar';
import { Empty, IconBox, Segments } from '@shared/components/blocks';
import { notify } from '@shared/components/Toast';
import {
  Building2,
  CalendarDays,
  Check,
  ChevronRight,
  Clock,
  FileCheck,
  IndianRupee,
  Landmark,
  Layers,
  LayoutDashboard,
  MapPin,
  Phone,
  Plus,
  Receipt,
  ShieldCheck,
  Upload,
  Users,
  X,
} from '../../components/icons';
import { M3Button, M3Card, M3LinearProgress, M3SearchBar, M3TextField } from '../../components/MD3';
import {
  complianceSummary,
  DashboardContent,
  DocumentsList,
  PartnerNavRail,
  PartnerScreen,
  PartnerSidebar,
  useIsDesktop,
  useWindowClass,
} from '../../components/PartnerUI';
import { md3, md3Breakpoints, md3Shape, md3Space } from '../../theme/md3';
import { categories, CATEGORY_IDS, type CategoryId } from '../../categories/registry';
import { chooseCategory, toggleSelectedCategory, useStore } from '../../lib/store';

function fieldIconFor(key: string, label: string, defaultVerify = false) {
  const k = `${key} ${label}`.toLowerCase();
  if (k.includes('phone') || k.includes('contact')) return Phone;
  if (k.includes('hour') || k.includes('time') || k.includes('sla') || k.includes('duration') || k.includes('slot') || k.includes('day') || k.includes('turnaround')) return Clock;
  if (k.includes('year') || k.includes('date')) return CalendarDays;
  if (k.includes('fee') || k.includes('price') || k.includes('rate') || k.includes('deposit') || k.includes('charge') || k.includes('rent') || k.includes('moq') || k.includes('value') || k.includes('package') || k.includes('pass')) return IndianRupee;
  if (k.includes('radius') || k.includes('area') || k.includes('state') || k.includes('district')) return MapPin;
  if (k.includes('count') || k.includes('size') || k.includes('bed') || k.includes('fleet') || k.includes('vehicle') || k.includes('staff')) return Users;
  if (k.includes('authority') || k.includes('council') || k.includes('body') || k.includes('department') || k.includes('clinic') || k.includes('centre') || k.includes('hospital') || k.includes('agency')) return Building2;
  return defaultVerify ? ShieldCheck : FileCheck;
}

// ---------------------------------------------------------------- Memoized service tile

type ServiceTileProps = {
  id: CategoryId;
  title: string;
  blurb: string;
  authority: string;
  verifyCount: number;
  docCount: number;
  image: (typeof categories)[CategoryId]['image'];
  release: 1 | 2;
  isOn: boolean;
  done: boolean;
  desktop: boolean;
  onToggle: (id: CategoryId) => void;
  onSetup: (id: CategoryId) => void;
};

const ServiceTile = memo(function ServiceTile({
  id,
  title,
  blurb,
  authority,
  verifyCount,
  docCount,
  image,
  release,
  isOn,
  done,
  desktop,
  onToggle,
  onSetup,
}: ServiceTileProps) {
  const tx = useTx();
  const handleToggle = useCallback(() => onToggle(id), [id, onToggle]);
  const handleSetup = useCallback(() => onSetup(id), [id, onSetup]);

  return (
    <M3Card
      variant={isOn ? 'elevated' : 'outlined'}
      style={[styles.serviceTile, isOn && styles.serviceTileOn, desktop && styles.tileDesktop]}>
      <Row gap={12} style={styles.topAlign}>
        <ServiceImage name={image} box={48} />
        <View style={styles.fill}>
          <Row gap={6}>
            <T size={15} weight={600} color={md3.onSurface} style={styles.fill}>
              {tx(title)}
            </T>
            {isOn ? (
              <View style={styles.checkBadge}>
                <Check size={12} color={md3.onPrimary} strokeWidth={3.5} />
              </View>
            ) : null}
          </Row>
          <T size={13} color={md3.onSurfaceVariant} numberOfLines={2}>
            {tx(blurb)}
          </T>
          <Row gap={5} style={styles.authLine}>
            <ShieldCheck size={13} color={md3.primary} strokeWidth={2} />
            <T size={12} color={md3.onSurfaceVariant} numberOfLines={1} style={styles.fill}>
              {tx(authority)}
            </T>
          </Row>
          <Row gap={6} style={styles.metaWrap}>
            <Tag tone={release === 1 ? 'ok' : 'plain'} text={release === 1 ? tx('Core') : tx('Extended')} />
            <Tag tone="info" text={tx('{{n}} checks', { n: verifyCount })} />
            <Tag tone="plain" text={tx('{{n}} docs', { n: docCount })} />
          </Row>
        </View>
      </Row>

      <Divider />

      <Row gap={8}>
        <M3Button
          small
          variant={isOn ? 'tonal' : 'filled'}
          icon={isOn ? X : Plus}
          title={isOn ? tx('Remove') : tx('Select')}
          onPress={handleToggle}
          style={styles.fill}
        />
        {isOn ? (
          <M3Button
            small
            variant={done ? 'outlined' : 'filled'}
            icon={ChevronRight}
            title={done ? tx('Edit details') : tx('Add details')}
            onPress={handleSetup}
            style={styles.fill}
          />
        ) : null}
      </Row>
      {isOn ? (
        <T size={12.5} weight={500} color={done ? colors.good : colors.amber}>
          {done ? tx('Saved') : tx('Pending')}
        </T>
      ) : null}
    </M3Card>
  );
});

const serviceKeyExtractor = (id: CategoryId) => id;

// ---------------------------------------------------------------- Choose services (All 17 SOW modules!)

export function ChooseServices() {
  const { state, set } = useStore();
  const tx = useTx();
  const canGoBack = useCanGoBack();
  const winClass = useWindowClass();
  const desktop = useIsDesktop();
  const [tab, setTab] = useState(0);
  const [query, setQuery] = useState('');
  const selected = state.selectedCategories ?? [];
  const details = state.serviceDetails ?? {};
  const showNav = state.verified && !!state.business && winClass !== 'compact';

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CATEGORY_IDS.filter(id => {
      const cat = categories[id];
      if (tab === 1 && cat.release !== 1) return false;
      if (tab === 2 && cat.release !== 2) return false;
      if (tab === 3 && !selected.includes(id)) return false;
      if (!q) return true;
      return `${cat.title} ${cat.shortTitle} ${cat.blurb} ${cat.sowModule} ${cat.engine}`.toLowerCase().includes(q);
    });
  }, [tab, query, selected]);

  const segments = useMemo(
    () => [
      `${tx('All')} ${CATEGORY_IDS.length}`,
      tx('Core (4)'),
      tx('More (13)'),
      selected.length ? `${tx('Selected')} ${selected.length}` : tx('Selected'),
    ],
    [tx, selected.length],
  );

  const handleToggle = useCallback(
    (id: CategoryId) => set(s => toggleSelectedCategory(s, id)),
    [set],
  );

  const handleSetup = useCallback(
    (id: CategoryId) => router.push({ pathname: '/setup/[id]', params: { id } }),
    [],
  );

  const handleBack = useCallback(() => router.back(), []);
  const handleGoDashboard = useCallback(() => router.replace('/today'), []);

  const renderItem = useCallback(
    ({ item: id }: ListRenderItemInfo<CategoryId>) => {
      const cat = categories[id];
      return (
        <ServiceTile
          id={id}
          title={cat.title}
          blurb={cat.blurb}
          authority={cat.verification.authority}
          verifyCount={cat.verification.fields.length}
          docCount={cat.docs.length}
          image={cat.image}
          release={cat.release}
          isOn={selected.includes(id)}
          done={!!details[id]?.completed}
          desktop={desktop}
          onToggle={handleToggle}
          onSetup={handleSetup}
        />
      );
    },
    [selected, details, desktop, handleToggle, handleSetup],
  );

  const listHeader = useMemo(
    () => (
      <View style={styles.listHeader}>
        <Row gap={8}>
          <IconBox icon={Layers} box={32} />
          <T size={13} color={md3.onSurfaceVariant} style={styles.fill}>
            {tx('Select your services, then add verification details.')}
          </T>
        </Row>
      </View>
    ),
    [tx],
  );

  const listEmpty = useMemo(
    () => (
      <View style={styles.emptyWrap}>
        <Empty
          image="clipboard"
          title={tab === 3 ? tx('No services selected yet') : tx('No matching service')}
          text={tab === 3 ? tx('Switch to All to pick your services.') : tx('Try another keyword like lab, blood, oxygen or hearse.')}
        />
      </View>
    ),
    [tab, tx],
  );

  const page = (
    <View style={styles.page}>
      <PageBar />
      <Header
        title={tx('Choose your services')}
        subtitle={tx('17 services')}
        backLabel={tx('Back')}
        onBack={canGoBack ? handleBack : undefined}
      />
      <View style={styles.searchWrap}>
        <DashboardContent>
          <M3SearchBar
            value={query}
            onChangeText={setQuery}
            placeholder={tx('Search services')}
          />
        </DashboardContent>
      </View>
      <Segments items={segments} value={tab} onChange={setTab} />

      <FlatList
        key={desktop ? 'cols-2' : 'cols-1'}
        style={styles.fill}
        data={filtered}
        numColumns={desktop ? 2 : 1}
        keyExtractor={serviceKeyExtractor}
        renderItem={renderItem}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={listEmpty}
        columnWrapperStyle={desktop ? styles.columnWrap : undefined}
        contentContainerStyle={[styles.listContent, winClass !== 'compact' && styles.listContentWide]}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      />

      <BottomBar>
        <Row gap={10} style={styles.fill}>
          <View style={styles.fill}>
            <T size={13.5} weight={700} color={md3.onSurface}>
              {selected.length === 1 ? tx('1 selected') : tx('{{n}} selected', { n: selected.length })}
            </T>
            <T size={11.5} color={md3.onSurfaceVariant} numberOfLines={1}>
              {selected.length ? tx('Tap Add details to complete') : tx('Select at least one')}
            </T>
          </View>
          <M3Button title={tx('Go to dashboard')} onPress={handleGoDashboard} />
        </Row>
      </BottomBar>
    </View>
  );

  if (!showNav) {
    return page;
  }
  return (
    <View style={styles.desktopShell}>
      {winClass === 'expanded' ? <PartnerSidebar /> : <PartnerNavRail />}
      <View style={styles.fill}>{page}</View>
    </View>
  );
}

// ---------------------------------------------------------------- Tailored Service Details (/setup/[id])

export function ServiceSetup() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state, set } = useStore();
  const tx = useTx();
  const insets = useSafeAreaInsets();
  const canGoBack = useCanGoBack();
  const winClass = useWindowClass();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const sectionY = useRef<Record<string, number>>({});
  const cat = id && id in categories ? categories[id as CategoryId] : undefined;
  const showNav = state.verified && !!state.business && winClass !== 'compact';

  const existing = cat ? state.serviceDetails?.[cat.id] : undefined;
  const [fields, setFields] = useState<Record<string, string>>(existing?.fields ?? {});
  const [verificationFields, setVerificationFields] = useState<Record<string, string>>(existing?.verification ?? {});
  const [modes, setModes] = useState<string[]>(existing?.modes ?? (cat ? [cat.modeOptions[0]!] : []));
  const [prices, setPrices] = useState<Record<string, number>>(() => {
    const map: Record<string, number> = {};
    if (cat) {
      cat.services.forEach(s => {
        const saved = state.category === cat.id ? state.services.find(x => x.id === s.id) : undefined;
        map[s.id] = saved?.price ?? s.price;
      });
    }
    return map;
  });

  if (!cat) {
    return (
      <PartnerScreen title={tx('Service not found')}>
        <Empty image="clipboard" title={tx('This service category does not exist.')} action={tx('Choose services')} onAction={() => router.replace('/choose-services')} />
      </PartnerScreen>
    );
  }

  const toggleMode = (m: string) =>
    setModes(curr => (curr.includes(m) ? curr.filter(x => x !== m) : [...curr, m]));

  const jumpTo = (sectionKey: string) => {
    const y = sectionY.current[sectionKey] ?? 0;
    scrollRef.current?.scrollTo({ y: Math.max(0, y - 8), animated: true });
  };

  const save = () => {
    const now = new Date().toISOString();
    set(s => {
      const selectedCategories = s.selectedCategories.includes(cat.id)
        ? s.selectedCategories
        : [...s.selectedCategories, cat.id];
      const basePatch = !s.category ? chooseCategory(cat.id, selectedCategories) : {};
      const nextServices =
        (basePatch.category ?? s.category) === cat.id
          ? (basePatch.services ?? s.services).map(svc =>
              svc.id in prices ? { ...svc, price: prices[svc.id]! } : svc,
            )
          : s.services;
      return {
        ...basePatch,
        selectedCategories,
        services: nextServices,
        approved: true,
        serviceDetails: {
          ...(s.serviceDetails ?? {}),
          [cat.id]: { fields, verification: verificationFields, modes, completed: true, savedAt: now },
        },
      };
    });
    notify(tx('{{service}} details saved', { service: tx(cat.title) }));
    router.replace('/today');
  };

  const missingReq = cat.setupFields.some(f => f.required && !(fields[f.key] ?? '').trim());
  const reqTotal = cat.setupFields.filter(f => f.required).length;
  const reqDone = cat.setupFields.filter(f => f.required && (fields[f.key] ?? '').trim().length > 0).length;
  const enteredVerifyCount = cat.verification.fields.filter(f => (verificationFields[f.key] ?? '').trim().length > 0).length;
  const totalVerifyCount = cat.verification.fields.length;
  const docComp = complianceSummary(cat.docs, state.docs);

  const totalUnits = totalVerifyCount + Math.max(1, reqTotal) + docComp.total;
  const doneUnits = enteredVerifyCount + (reqTotal ? reqDone : 1) + docComp.valid;
  const overallProgress = totalUnits ? doneUnits / totalUnits : 0;

  const stepBadge = (num: string, done: boolean) => (
    <View style={[styles.stepDot, done && styles.stepDotDone]}>
      {done ? (
        <Check size={14} color={md3.onPrimary} strokeWidth={3} />
      ) : (
        <T size={12.5} weight={700} color={md3.onSecondaryContainer}>
          {num}
        </T>
      )}
    </View>
  );

  const page = (
    <KeyboardAvoidingView behavior="padding" style={styles.page}>
      <PageBar />
      <Header
        title={tx(cat.title)}
        subtitle={tx(cat.verification.authority)}
        backLabel={tx('Back')}
        onBack={canGoBack ? () => router.back() : undefined}
      />

      {/* Sticky MD3 readiness progress + quick-jump pills */}
      <View style={styles.progressBarWrap}>
        <DashboardContent style={styles.progressInner}>
          <Row gap={8}>
            <T size={12.5} weight={600} color={md3.onSurface} style={styles.fill}>
              {tx('Verification readiness')}
            </T>
            <T size={12.5} weight={700} color={md3.primary}>
              {tx('{{done}} of {{total}} ready', { done: doneUnits, total: totalUnits })}
            </T>
          </Row>
          <M3LinearProgress progress={overallProgress} label={tx('Verification readiness')} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.jumpStrip}>
            {[
              { key: 'verify', icon: ShieldCheck, label: `${tx('Verify')}${enteredVerifyCount === totalVerifyCount ? ' ✓' : ` ${enteredVerifyCount}/${totalVerifyCount}`}` },
              { key: 'details', icon: FileCheck, label: `${tx('Details')}${!missingReq ? ' ✓' : ''}` },
              { key: 'pricing', icon: IndianRupee, label: tx('Pricing') },
              { key: 'docs', icon: Upload, label: `${tx('Docs')}${docComp.valid === docComp.total ? ' ✓' : ` ${docComp.valid}/${docComp.total}`}` },
            ].map(item => {
              const JumpIcon = item.icon;
              return (
                <Pressable
                  key={item.key}
                  onPress={() => jumpTo(item.key)}
                  accessibilityRole="button"
                  accessibilityLabel={item.label}
                  style={({ pressed }) => [styles.jumpChip, pressed && styles.jumpChipPressed]}>
                  <JumpIcon size={14} color={md3.onSecondaryContainer} strokeWidth={2} />
                  <T size={12.5} weight={600} color={md3.onSecondaryContainer}>
                    {item.label}
                  </T>
                </Pressable>
              );
            })}
          </ScrollView>
        </DashboardContent>
      </View>

      <ScrollView
        ref={scrollRef}
        style={styles.fill}
        contentContainerStyle={[styles.setupScroll, { paddingBottom: Math.max(insets.bottom, md3Space.lg) }]}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        <DashboardContent style={styles.setupStack}>
          {/* Service identity card */}
          <M3Card variant="filled" style={styles.heroServiceCard}>
            <Row gap={12} style={styles.topAlign}>
              <ServiceImage name={cat.image} box={52} />
              <View style={styles.fill}>
                <Row gap={6} style={styles.wrapRow}>
                  <Tag tone={cat.release === 1 ? 'ok' : 'plain'} text={cat.release === 1 ? tx('Core service') : tx('Extended service')} />
                  <Tag tone="info" text={tx(cat.engine)} />
                </Row>
                <T size={16} weight={700} color={md3.onSurface} style={styles.heroTitle}>
                  {tx(cat.title)}
                </T>
                <T size={13} color={md3.onSurfaceVariant}>
                  {tx(cat.blurb)}
                </T>
              </View>
            </Row>
            <Row gap={8} style={styles.topAlign}>
              <ShieldCheck size={15} color={md3.onSecondaryContainer} strokeWidth={2} />
              <T size={12.5} color={md3.onSurfaceVariant} style={styles.fill}>
                {tx(cat.autoCheckNote)}
              </T>
            </Row>
            {cat.complianceNote ? <Note tone="warn" text={tx(cat.complianceNote)} /> : null}
          </M3Card>

          {/* Step 1: Service modes */}
          <M3Card variant="outlined" style={styles.stepCard}>
            <Row gap={10}>
              {stepBadge('1', modes.length > 0)}
              <View style={styles.fill}>
                <T size={15} weight={600} color={md3.onSurface}>
                  {tx('Service modes you offer')}
                </T>
              </View>
              <Tag tone="plain" text={`${modes.length}`} />
            </Row>
            <View style={styles.modesWrap}>
              {cat.modeOptions.map(m => {
                const selected = modes.includes(m);
                return (
                  <Pressable
                    key={m}
                    onPress={() => toggleMode(m)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: selected }}
                    accessibilityLabel={tx(m)}
                    style={({ pressed }) => [styles.modeChip, selected && styles.modeChipOn, pressed && styles.jumpChipPressed]}>
                    {selected ? (
                      <Check size={14} color={md3.onSecondaryContainer} strokeWidth={2.5} />
                    ) : (
                      <Plus size={14} color={md3.onSurfaceVariant} strokeWidth={2} />
                    )}
                    <T size={13} weight={selected ? 600 : 500} color={selected ? md3.onSecondaryContainer : md3.onSurface}>
                      {tx(m)}
                    </T>
                  </Pressable>
                );
              })}
            </View>
          </M3Card>

          {/* Step 2: Unique verification details */}
          <View onLayout={e => { sectionY.current.verify = e.nativeEvent.layout.y; }}>
            <M3Card variant="outlined" style={styles.stepCard}>
              <Row gap={10}>
                {stepBadge('2', enteredVerifyCount === totalVerifyCount)}
                <View style={styles.fill}>
                  <T size={15} weight={600} color={md3.onSurface} accessibilityRole="header">
                    {tx('Verification details')}
                  </T>
                  <T size={12.5} color={md3.onSurfaceVariant}>
                    {tx(cat.verification.authority)}
                  </T>
                </View>
                <Tag
                  tone={enteredVerifyCount === totalVerifyCount ? 'ok' : 'warn'}
                  text={`${enteredVerifyCount}/${totalVerifyCount}`}
                />
              </Row>

              <View style={styles.fieldsStack}>
                {cat.verification.fields.map(f => {
                  const val = verificationFields[f.key] ?? '';
                  const filled = val.trim().length > 0;
                  const LeadIcon = fieldIconFor(f.key, f.label, true);
                  return (
                    <M3TextField
                      key={f.key}
                      label={tx(f.label)}
                      placeholder={f.placeholder}
                      multiline={f.kind === 'multiline'}
                      keyboardType={f.kind === 'number' ? 'number-pad' : 'default'}
                      value={val}
                      onChangeText={next => setVerificationFields(prev => ({ ...prev, [f.key]: next }))}
                      leading={<LeadIcon size={17} color={filled ? md3.primary : md3.onSurfaceVariant} strokeWidth={1.9} />}
                      trailing={filled ? <Check size={17} color={colors.good} strokeWidth={2.5} /> : undefined}
                    />
                  );
                })}
              </View>

              <View style={styles.checksBox}>
                <Row gap={6}>
                  <ShieldCheck size={15} color={md3.primary} />
                  <T size={12.5} weight={600} color={md3.onSurface}>
                    {tx('What our team verifies')}
                  </T>
                </Row>
                {cat.verification.checks.map(chk => (
                  <Row key={chk} gap={8} style={styles.topAlign}>
                    <Check size={14} color={colors.good} strokeWidth={2.5} />
                    <T size={12.5} color={md3.onSurfaceVariant} style={styles.fill}>
                      {tx(chk)}
                    </T>
                  </Row>
                ))}
              </View>
            </M3Card>
          </View>

          {/* Step 3: Service-specific operational details */}
          <View onLayout={e => { sectionY.current.details = e.nativeEvent.layout.y; }}>
            <M3Card variant="outlined" style={styles.stepCard}>
              <Row gap={10}>
                {stepBadge('3', !missingReq)}
                <View style={styles.fill}>
                  <T size={15} weight={600} color={md3.onSurface} accessibilityRole="header">
                    {tx('Service-specific details')}
                  </T>
                  <T size={12.5} color={md3.onSurfaceVariant}>
                    {missingReq ? tx('Complete required fields to save') : tx('All required fields filled')}
                  </T>
                </View>
                <Tag tone={missingReq ? 'warn' : 'ok'} text={missingReq ? tx('Needed') : tx('Ready')} />
              </Row>

              <View style={styles.fieldsStack}>
                {cat.setupFields.map(f => {
                  const val = fields[f.key] ?? '';
                  const filled = val.trim().length > 0;
                  const LeadIcon = fieldIconFor(f.key, f.label, false);
                  return (
                    <M3TextField
                      key={f.key}
                      required={f.required}
                      label={tx(f.label)}
                      placeholder={f.placeholder}
                      multiline={f.kind === 'multiline'}
                      keyboardType={f.kind === 'number' ? 'number-pad' : 'default'}
                      value={val}
                      onChangeText={next => setFields(prev => ({ ...prev, [f.key]: next }))}
                      leading={<LeadIcon size={17} color={filled ? md3.primary : md3.onSurfaceVariant} strokeWidth={1.9} />}
                      trailing={filled ? <Check size={17} color={colors.good} strokeWidth={2.5} /> : undefined}
                    />
                  );
                })}
              </View>
            </M3Card>
          </View>

          {/* Step 4: Compact 2-column pricing rows */}
          <View onLayout={e => { sectionY.current.pricing = e.nativeEvent.layout.y; }}>
            <M3Card variant="outlined" style={styles.stepCard}>
              <Row gap={10}>
                {stepBadge('4', true)}
                <View style={styles.fill}>
                  <T size={15} weight={600} color={md3.onSurface} accessibilityRole="header">
                    {tx(cat.servicesTitle)}
                  </T>
                </View>
              </Row>
              <View style={styles.priceList}>
                {cat.services.map((svc, idx) => (
                  <View key={svc.id} style={[styles.priceRow, idx > 0 && styles.priceRowBorder]}>
                    <View style={styles.priceIcon}>
                      <Receipt size={16} color={md3.onSecondaryContainer} strokeWidth={1.9} />
                    </View>
                    <T size={14} weight={500} color={md3.onSurface} style={styles.fill}>
                      {tx(svc.title)}
                    </T>
                    <M3TextField
                      compact
                      prefixText="₹"
                      label={tx('{{name}}: price in ₹', { name: svc.title })}
                      keyboardType="number-pad"
                      value={String(prices[svc.id] ?? svc.price)}
                      onChangeText={v => setPrices(prev => ({ ...prev, [svc.id]: Number(v.replace(/\D/g, '')) }))}
                      style={styles.priceInput}
                    />
                  </View>
                ))}
              </View>
            </M3Card>
          </View>

          {/* Step 5: Required licences & documents */}
          <View style={styles.docsHeaderWrap} onLayout={e => { sectionY.current.docs = e.nativeEvent.layout.y; }}>
            <M3Card variant="outlined" style={styles.stepCard}>
              <Row gap={10}>
                {stepBadge('5', docComp.valid === docComp.total)}
                <View style={styles.fill}>
                  <T size={15} weight={600} color={md3.onSurface} accessibilityRole="header">
                    {tx('Required licences & documents')}
                  </T>
                  <T size={12.5} color={md3.onSurfaceVariant}>
                    {tx('{{valid}} of {{total}} uploaded', { valid: docComp.valid, total: docComp.total })}
                  </T>
                </View>
                <Tag tone={docComp.valid === docComp.total ? 'ok' : 'plain'} text={`${docComp.valid}/${docComp.total}`} />
              </Row>
              <Note text={tx('Optional in demo')} />
            </M3Card>

            <View style={styles.docsCardList}>
              <DocumentsList
                specs={cat.docs}
                docs={state.docs}
                reviews={state.docReviews}
                onChange={(docId, doc) => set(s => ({ docs: { ...s.docs, [docId]: doc } }))}
              />
            </View>
          </View>

          {/* Extra shortcuts */}
          <M3Card variant="outlined" style={styles.stepCard}>
            <Pressable
              onPress={() => router.push('/bank-tax')}
              accessibilityRole="button"
              style={styles.shortcutRow}>
              <View style={styles.shortcutIcon}>
                <Landmark size={18} color={md3.onSecondaryContainer} strokeWidth={1.9} />
              </View>
              <T size={14} weight={500} color={md3.primary} style={styles.fill}>
                {tx('Add payout bank, PAN or GSTIN')}
              </T>
              <ChevronRight size={18} color={md3.primary} />
            </Pressable>
            <Divider />
            <Row gap={12}>
              <View style={styles.shortcutIcon}>
                <LayoutDashboard size={18} color={md3.onSecondaryContainer} strokeWidth={1.9} />
              </View>
              <View style={styles.fill}>
                <T size={14} weight={500} color={md3.onSurface}>
                  {tx('Set as active dashboard workspace')}
                </T>
              </View>
              <Toggle
                label={tx('Set as active dashboard workspace')}
                on={state.category === cat.id}
                onChange={on => {
                  if (on) {
                    set(s => chooseCategory(cat.id, s.selectedCategories));
                  }
                }}
              />
            </Row>
          </M3Card>
        </DashboardContent>
      </ScrollView>

      <BottomBar>
        <Row gap={12} style={styles.fill}>
          <View style={styles.fill}>
            <T size={13.5} weight={600} color={md3.onSurface}>
              {missingReq ? tx('Required fields missing') : tx('Ready to save')}
            </T>
            <T size={12} color={md3.onSurfaceVariant} numberOfLines={1}>
              {tx('{{done}}/{{total}} complete', { done: doneUnits, total: totalUnits })}
            </T>
          </View>
          <M3Button
            icon={Check}
            title={tx('Save service details')}
            disabled={missingReq}
            onPress={save}
          />
        </Row>
      </BottomBar>
    </KeyboardAvoidingView>
  );

  if (!showNav) {
    return page;
  }
  return (
    <View style={styles.desktopShell}>
      {winClass === 'expanded' ? <PartnerSidebar /> : <PartnerNavRail />}
      <View style={styles.fill}>{page}</View>
    </View>
  );
}

const styles = themed(() => ({
  page: { flex: 1, backgroundColor: md3.surface },
  desktopShell: { flex: 1, flexDirection: 'row', backgroundColor: md3.surface },
  fill: { flex: 1, minWidth: 0 },
  topAlign: { alignItems: 'flex-start' },
  gap: { gap: md3Space.sm },
  searchWrap: {
    backgroundColor: md3.surface,
    paddingHorizontal: md3Space.md,
    paddingVertical: md3Space.xs,
    borderBottomWidth: 1,
    borderBottomColor: md3.outlineVariant,
  },
  listHeader: { paddingBottom: md3Space.xs },
  emptyWrap: { paddingVertical: md3Space.md },
  listContent: {
    paddingHorizontal: md3Space.md,
    paddingTop: md3Space.xs,
    paddingBottom: md3Space.lg,
    gap: md3Space.sm,
    flexGrow: 1,
  },
  listContentWide: {
    width: '100%',
    maxWidth: md3Breakpoints.maxContentWidth,
    alignSelf: 'center',
  },
  columnWrap: { gap: md3Space.sm },
  tileDesktop: { flex: 1, maxWidth: '49.3%' },
  serviceTile: { gap: md3Space.xs + 2 },
  serviceTileOn: { borderWidth: 1.5, borderColor: md3.primary, backgroundColor: md3.secondaryContainer },
  authLine: { marginTop: 2 },
  metaWrap: { flexWrap: 'wrap', marginTop: 6 },
  checksBox: {
    gap: md3Space.xs,
    padding: md3Space.sm,
    borderRadius: md3Shape.medium,
    borderCurve: 'continuous',
    backgroundColor: md3.surfaceContainerLow,
  },
  checkBadge: {
    width: 22,
    height: 22,
    borderRadius: md3Shape.full,
    backgroundColor: md3.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wrapRow: { flexWrap: 'wrap' },
  progressBarWrap: {
    backgroundColor: md3.surfaceContainerLow,
    borderBottomWidth: 1,
    borderBottomColor: md3.outlineVariant,
    paddingHorizontal: md3Space.md,
    paddingTop: md3Space.xs,
    paddingBottom: md3Space.xs + 2,
  },
  progressInner: { gap: md3Space.xs },
  jumpStrip: { gap: md3Space.xs, paddingTop: 2 },
  jumpChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 34,
    paddingHorizontal: md3Space.sm,
    borderRadius: md3Shape.full,
    borderCurve: 'continuous',
    backgroundColor: md3.secondaryContainer,
  },
  jumpChipPressed: { opacity: 0.85, transform: [{ scale: 0.97 }] },
  setupScroll: { paddingHorizontal: md3Space.md, paddingTop: md3Space.md, flexGrow: 1 },
  setupStack: { gap: md3Space.md },
  heroServiceCard: { backgroundColor: md3.secondaryContainer, gap: md3Space.sm, borderRadius: md3Shape.large },
  heroTitle: { marginTop: 4 },
  stepCard: { gap: md3Space.sm, borderRadius: md3Shape.large },
  stepDot: {
    width: 28,
    height: 28,
    borderRadius: md3Shape.full,
    backgroundColor: md3.secondaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepDotDone: { backgroundColor: md3.primary },
  fieldsStack: { gap: md3Space.sm },
  modesWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: md3Space.xs },
  modeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 38,
    paddingHorizontal: md3Space.sm,
    borderRadius: md3Shape.full,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: md3.outline,
    backgroundColor: md3.surfaceContainerLowest,
  },
  modeChipOn: {
    borderColor: md3.secondaryContainer,
    backgroundColor: md3.secondaryContainer,
  },
  priceList: { gap: 0 },
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: md3Space.xs + 2, paddingVertical: md3Space.xs },
  priceIcon: {
    width: 32,
    height: 32,
    borderRadius: md3Shape.small,
    borderCurve: 'continuous',
    backgroundColor: md3.secondaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  priceRowBorder: { borderTopWidth: 1, borderTopColor: md3.outlineVariant },
  priceInput: { width: 124 },
  docsHeaderWrap: { gap: md3Space.sm },
  docsCardList: {
    borderRadius: md3Shape.large,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: md3.outlineVariant,
    overflow: 'hidden',
    gap: 1,
    backgroundColor: md3.outlineVariant,
  },
  shortcutRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 },
  shortcutIcon: {
    width: 36,
    height: 36,
    borderRadius: md3Shape.medium,
    borderCurve: 'continuous',
    backgroundColor: md3.secondaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
