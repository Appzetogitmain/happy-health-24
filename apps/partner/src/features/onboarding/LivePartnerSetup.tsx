import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { useTx } from '@shared/i18n';
import { colors, radius, space, themed } from '@shared/theme';
import { Button, Chip, Divider, Field, Note, Row, Section, SectionTitle, T, Tag, Toggle } from '@shared/components/ui';
import { Empty, KV } from '@shared/components/blocks';
import { notify } from '@shared/components/Toast';
import {
  createAttachmentIntentApi,
  createEnrollmentApi,
  createOfferingApi,
  createOrgBranchApi,
  createOrgVehicleApi,
  fetchCatalogApi,
  fetchOrgBranchesApi,
  fetchOrgDocumentsApi,
  fetchOrgEnrollmentsApi,
  fetchOrgStatementsApi,
  fetchOrgVehiclesApi,
  fetchPartnerOrgsApi,
  fetchServiceDocumentRulesApi,
  submitProviderDocumentApi,
  type DynamicServiceDocDef,
  updateBranchApi,
  updateEnrollmentApi,
  updateVehicleApi,
  uploadAttachmentContentApi,
  upsertCapacityWindowsApi,
  upsertPharmacyStockApi,
} from '@core/api';
import { PartnerScreen } from '../../components/PartnerUI';
import { categoryShortLabel, enrolledCategoryIds, findSubmittedDoc, mergeServiceRuleDocs, toBackendCategory } from '../../lib/serviceDocs';
import { useStore } from '../../lib/store';

const CATEGORIES = ['doctor', 'pharmacy', 'laboratory', 'ambulance'] as const;
const VEHICLE_TYPES = ['bls', 'als', 'icu', 'two_wheeler', 'van'] as const;

function inrMinor(minor: number): string {
  return `₹${(minor / 100).toFixed(minor % 100 === 0 ? 0 : 2)}`;
}

export function LiveBranches() {
  const { state, set } = useStore();
  const tx = useTx();
  const token = state.authToken!;
  const orgId = state.organizationId;

  const [branches, setBranches] = useState<Array<{ id: string; name: string; city: string; online: boolean; suspended: boolean }>>([]);
  const [name, setName] = useState('');
  const [city, setCity] = useState('Vadodara');
  const [address, setAddress] = useState('');
  const [postalCode, setPostalCode] = useState('390007');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!orgId) return;
    setError('');
    try {
      const res = await fetchOrgBranchesApi(token, orgId);
      setBranches(res.items);
      if (!state.activeBranchId && res.items[0]) {
        set(() => ({ activeBranchId: res.items[0]!.id }));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : tx('Could not load branches'));
    }
  }, [token, orgId, state.activeBranchId, set, tx]);

  useEffect(() => { void load(); }, [load]);

  const add = async () => {
    if (!orgId || !name.trim() || !address.trim()) return;
    setBusy(true);
    setError('');
    try {
      const created = await createOrgBranchApi(token, orgId, {
        name: name.trim(),
        city: city.trim() || 'Vadodara',
        state: 'Gujarat',
        postalCode: postalCode.trim() || '390007',
        addressLine: address.trim(),
        serviceAreas: [postalCode.trim() || '390007'],
      });
      set(() => ({ activeBranchId: created.id }));
      setName('');
      setAddress('');
      notify(tx('Branch created'));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : tx('Could not create branch'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <PartnerScreen title={tx('Branches')}>
      <ScrollView contentContainerStyle={styles.scroll}>
        {!orgId ? <Section><Note tone="warn" text={tx('Create your business organization first.')} /></Section> : null}
        {error ? <Section><Note tone="bad" text={error} /></Section> : null}

        <Section style={styles.card}>
          <SectionTitle title={tx('Existing branches')} />
          {branches.length === 0 ? (
            <Empty image="clipboard" title={tx('No branches yet')} />
          ) : (
            branches.map(b => (
              <Row key={b.id} gap={8}>
                <View style={styles.fill}>
                  <T weight={700}>{b.name}</T>
                  <T size={12} color={colors.sub}>{b.city}</T>
                </View>
                <Tag text={b.suspended ? tx('Suspended') : b.online ? tx('Online') : tx('Offline')} tone={b.suspended ? 'bad' : b.online ? 'ok' : 'plain'} />
                <Toggle
                  label={`${b.name} online`}
                  on={b.online}
                  onChange={next => {
                    void updateBranchApi(token, orgId!, b.id, { online: next })
                      .then(() => load())
                      .catch(err => setError(err instanceof Error ? err.message : tx('Update failed')));
                  }}
                />
              </Row>
            ))
          )}
        </Section>

        {orgId ? (
          <Section style={styles.card}>
            <SectionTitle title={tx('Add branch')} />
            <Field label={tx('Branch name')} value={name} onChangeText={setName} placeholder={tx('Alkapuri Main Branch')} />
            <Field label={tx('Address')} value={address} onChangeText={setAddress} placeholder={tx('Street & landmark')} />
            <Field label={tx('City')} value={city} onChangeText={setCity} />
            <Field label={tx('Pincode')} value={postalCode} onChangeText={setPostalCode} keyboardType="number-pad" />
            <Button title={tx('Create branch')} disabled={busy || !name.trim() || !address.trim()} onPress={() => void add()} />
          </Section>
        ) : null}
      </ScrollView>
    </PartnerScreen>
  );
}

export function LiveSchedule() {
  const { state } = useStore();
  const tx = useTx();
  const token = state.authToken!;
  const orgId = state.organizationId;

  const [enrollments, setEnrollments] = useState<Array<{ id: string; branchId: string; category: string; verificationStatus: string; online: boolean; suspended: boolean }>>([]);
  const [selectedId, setSelectedId] = useState('');
  const [maxUnits, setMaxUnits] = useState('2');
  const [slotsCount, setSlotsCount] = useState('3');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!orgId) return;
    setError('');
    try {
      const res = await fetchOrgEnrollmentsApi(token, orgId);
      setEnrollments(res.items);
      if (!selectedId && res.items[0]) setSelectedId(res.items[0].id);
    } catch (err) {
      setError(err instanceof Error ? err.message : tx('Could not load enrollments'));
    }
  }, [token, orgId, selectedId, tx]);

  useEffect(() => { void load(); }, [load]);

  const publishTomorrowSlots = async () => {
    const enr = enrollments.find(e => e.id === selectedId);
    if (!orgId || !enr) return;
    setBusy(true);
    setError('');
    try {
      const count = Math.max(1, Math.min(12, Number(slotsCount) || 3));
      const cap = Math.max(1, Math.min(50, Number(maxUnits) || 2));
      const base = new Date();
      base.setUTCDate(base.getUTCDate() + 1);
      base.setUTCHours(4, 30, 0, 0); // 10:00 IST
      const windows = Array.from({ length: count }, (_, i) => {
        const start = new Date(base.getTime() + i * 3_600_000);
        const end = new Date(start.getTime() + 3_600_000);
        return { startAt: start.toISOString(), endAt: end.toISOString(), maxUnits: cap };
      });
      await upsertCapacityWindowsApi(token, orgId, {
        branchId: enr.branchId,
        enrollmentId: enr.id,
        resourceKey: `${enr.category}-default`,
        windows,
      });
      notify(tx('Published {{n}} tomorrow slots', { n: count }));
    } catch (err) {
      setError(err instanceof Error ? err.message : tx('Could not publish slots'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <PartnerScreen title={tx('Schedule & availability')}>
      <ScrollView contentContainerStyle={styles.scroll}>
        {error ? <Section><Note tone="bad" text={error} /></Section> : null}

        <Section style={styles.card}>
          <SectionTitle title={tx('Service enrollments')} />
          {enrollments.length === 0 ? (
            <Empty image="clipboard" title={tx('No service enrollments yet')} text={tx('Enroll in a service category from Services first.')} />
          ) : (
            enrollments.map(e => (
              <Row key={e.id} gap={8}>
                <View style={styles.fill}>
                  <T weight={700}>{e.category.toUpperCase()}</T>
                  <T size={12} color={colors.sub}>{e.verificationStatus}</T>
                </View>
                <Tag text={e.online ? tx('Online') : tx('Offline')} tone={e.online ? 'ok' : 'plain'} />
                <Toggle
                  label={`${e.category} online`}
                  on={e.online}
                  onChange={next => {
                    void updateEnrollmentApi(token, orgId!, e.id, { online: next })
                      .then(() => load())
                      .catch(err => setError(err instanceof Error ? err.message : tx('Update failed')));
                  }}
                />
              </Row>
            ))
          )}
        </Section>

        {enrollments.length > 0 ? (
          <Section style={styles.card}>
            <SectionTitle title={tx('Publish tomorrow capacity windows')} />
            <Row gap={6} style={styles.wrap}>
              {enrollments.filter(e => e.category === 'doctor' || e.category === 'laboratory').map(e => (
                <Chip key={e.id} title={e.category.toUpperCase()} selected={selectedId === e.id} onPress={() => setSelectedId(e.id)} />
              ))}
            </Row>
            <Field label={tx('Hourly slots starting 10:00 IST')} value={slotsCount} onChangeText={setSlotsCount} keyboardType="number-pad" />
            <Field label={tx('Max bookings per slot')} value={maxUnits} onChangeText={setMaxUnits} keyboardType="number-pad" />
            <Button title={tx('Publish slots')} disabled={busy || !selectedId} onPress={() => void publishTomorrowSlots()} />
          </Section>
        ) : null}
      </ScrollView>
    </PartnerScreen>
  );
}

export function LiveFleet() {
  const { state } = useStore();
  const tx = useTx();
  const token = state.authToken!;
  const orgId = state.organizationId;
  const branchId = state.activeBranchId;

  const [vehicles, setVehicles] = useState<Array<{ id: string; registrationNumber: string; vehicleType: string; verificationStatus: string; active: boolean; suspended: boolean }>>([]);
  const [reg, setReg] = useState('');
  const [vehicleType, setVehicleType] = useState<(typeof VEHICLE_TYPES)[number]>('als');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!orgId) return;
    setError('');
    try {
      const res = await fetchOrgVehiclesApi(token, orgId);
      setVehicles(res.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : tx('Could not load vehicles'));
    }
  }, [token, orgId, tx]);

  useEffect(() => { void load(); }, [load]);

  const add = async () => {
    if (!orgId || !branchId || !reg.trim()) return;
    setBusy(true);
    setError('');
    try {
      await createOrgVehicleApi(token, orgId, {
        branchId,
        registrationNumber: reg.trim().toUpperCase(),
        vehicleType,
        fitnessExpiryDate: '2030-12-31',
        insuranceExpiryDate: '2030-12-31',
      });
      setReg('');
      notify(tx('Vehicle submitted for admin approval'));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : tx('Could not add vehicle'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <PartnerScreen title={tx('Fleet & vehicles')}>
      <ScrollView contentContainerStyle={styles.scroll}>
        {error ? <Section><Note tone="bad" text={error} /></Section> : null}

        <Section style={styles.card}>
          <SectionTitle title={tx('Registered vehicles')} />
          {vehicles.length === 0 ? (
            <Empty image="ambulance" title={tx('No vehicles yet')} />
          ) : (
            vehicles.map(v => (
              <Row key={v.id} gap={8}>
                <View style={styles.fill}>
                  <T weight={700}>{v.registrationNumber}</T>
                  <T size={12} color={colors.sub}>{`${v.vehicleType.toUpperCase()} · ${v.verificationStatus}`}</T>
                </View>
                <Tag text={v.active ? tx('Active') : tx('Paused')} tone={v.active ? 'ok' : 'plain'} />
                <Toggle
                  label={`${v.registrationNumber} active`}
                  on={v.active}
                  onChange={next => {
                    void updateVehicleApi(token, orgId!, v.id, { active: next })
                      .then(() => load())
                      .catch(err => setError(err instanceof Error ? err.message : tx('Update failed')));
                  }}
                />
              </Row>
            ))
          )}
        </Section>

        {orgId && branchId ? (
          <Section style={styles.card}>
            <SectionTitle title={tx('Add vehicle')} />
            <Field label={tx('Registration number')} value={reg} onChangeText={setReg} placeholder="GJ06AB1234" />
            <Row gap={6} style={styles.wrap}>
              {VEHICLE_TYPES.map(t => (
                <Chip key={t} title={t.toUpperCase()} selected={vehicleType === t} onPress={() => setVehicleType(t)} />
              ))}
            </Row>
            <Button title={tx('Add vehicle')} disabled={busy || !reg.trim()} onPress={() => void add()} />
          </Section>
        ) : null}
      </ScrollView>
    </PartnerScreen>
  );
}

export function LiveCatalogSetup() {
  const { state } = useStore();
  const tx = useTx();
  const token = state.authToken!;
  const orgId = state.organizationId;

  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('doctor');
  const [branches, setBranches] = useState<Array<{ id: string; name: string }>>([]);
  const [branchId, setBranchId] = useState(state.activeBranchId ?? '');
  const [enrollments, setEnrollments] = useState<Array<{ id: string; branchId: string; category: string; verificationStatus: string }>>([]);
  const [catalog, setCatalog] = useState<Array<{ id: string; code: string; name: string }>>([]);
  const [selectedCatalogId, setSelectedCatalogId] = useState('');
  const [title, setTitle] = useState('');
  const [priceRupees, setPriceRupees] = useState('500');
  const [stockQty, setStockQty] = useState('50');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!orgId) return;
    setError('');
    try {
      const [br, en, cat] = await Promise.all([
        fetchOrgBranchesApi(token, orgId),
        fetchOrgEnrollmentsApi(token, orgId),
        fetchCatalogApi(category),
      ]);
      setBranches(br.items);
      if (!branchId && br.items[0]) setBranchId(br.items[0].id);
      setEnrollments(en.items);
      setCatalog(cat.items);
      setSelectedCatalogId(cat.items[0]?.id ?? '');
    } catch (err) {
      setError(err instanceof Error ? err.message : tx('Could not load catalog'));
    }
  }, [token, orgId, branchId, category, tx]);

  useEffect(() => { void load(); }, [load]);

  const activeEnrollment = enrollments.find(e => e.branchId === branchId && e.category === category);

  const enroll = async () => {
    if (!orgId || !branchId) return;
    setBusy(true);
    setError('');
    try {
      await createEnrollmentApi(token, orgId, { branchId, category, licenceExpiryDate: '2030-12-31' });
      notify(tx('Enrollment created (pending admin approval)'));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : tx('Enrollment failed'));
    } finally {
      setBusy(false);
    }
  };

  const publishOffering = async () => {
    if (!orgId || !branchId || !activeEnrollment || !selectedCatalogId) return;
    const priceMinor = Math.round(Number(priceRupees) * 100);
    if (!Number.isFinite(priceMinor) || priceMinor <= 0) {
      setError(tx('Enter a valid price'));
      return;
    }
    setBusy(true);
    setError('');
    try {
      const chosen = catalog.find(c => c.id === selectedCatalogId);
      const offering = await createOfferingApi(token, orgId, branchId, {
        enrollmentId: activeEnrollment.id,
        catalogItemId: selectedCatalogId,
        title: title.trim() || chosen?.name || 'Offering',
        priceMinor,
        available: true,
      });
      if (category === 'pharmacy') {
        await upsertPharmacyStockApi(token, orgId, offering.id, {
          branchId,
          batchCode: 'B1',
          expiryDate: '2030-12-31',
          quantityOnHand: Math.max(0, Number(stockQty) || 0),
        });
      }
      setTitle('');
      notify(tx('Offering published'));
    } catch (err) {
      setError(err instanceof Error ? err.message : tx('Could not publish offering'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <PartnerScreen title={tx('Services & offerings')}>
      <ScrollView contentContainerStyle={styles.scroll}>
        {error ? <Section><Note tone="bad" text={error} /></Section> : null}

        <Section style={styles.card}>
          <SectionTitle title={tx('Category & branch')} />
          <Row gap={6} style={styles.wrap}>
            {CATEGORIES.map(c => (
              <Chip key={c} title={c.toUpperCase()} selected={category === c} onPress={() => setCategory(c)} />
            ))}
          </Row>
          <Row gap={6} style={styles.wrap}>
            {branches.map(b => (
              <Chip key={b.id} title={b.name} selected={branchId === b.id} onPress={() => setBranchId(b.id)} />
            ))}
          </Row>
          <Divider />
          {!activeEnrollment ? (
            <Button title={tx('Enroll in {{cat}}', { cat: category })} disabled={busy || !branchId} onPress={() => void enroll()} />
          ) : (
            <KV k={tx('Enrollment status')} v={activeEnrollment.verificationStatus} strong />
          )}
        </Section>

        {activeEnrollment ? (
          <Section style={styles.card}>
            <SectionTitle title={tx('Publish offering from catalog')} />
            <Row gap={6} style={styles.wrap}>
              {catalog.slice(0, 8).map(c => (
                <Chip key={c.id} title={c.name} selected={selectedCatalogId === c.id} onPress={() => setSelectedCatalogId(c.id)} />
              ))}
            </Row>
            <Field label={tx('Custom title (optional)')} value={title} onChangeText={setTitle} />
            <Field label={tx('Price (₹)')} value={priceRupees} onChangeText={setPriceRupees} keyboardType="numeric" />
            {category === 'pharmacy' ? (
              <Field label={tx('Opening stock quantity')} value={stockQty} onChangeText={setStockQty} keyboardType="number-pad" />
            ) : null}
            <Button title={tx('Save offering')} disabled={busy || !selectedCatalogId} onPress={() => void publishOffering()} />
          </Section>
        ) : null}
      </ScrollView>
    </PartnerScreen>
  );
}

export function LiveWalletStatements() {
  const { state } = useStore();
  const tx = useTx();
  const token = state.authToken!;
  const orgId = state.organizationId;

  const [totals, setTotals] = useState<Record<string, number>>({});
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!orgId) return;
    setError('');
    try {
      const res = await fetchOrgStatementsApi(token, orgId);
      setTotals(res.totalsByStatusMinor);
    } catch (err) {
      setError(err instanceof Error ? err.message : tx('Could not load statements'));
    }
  }, [token, orgId, tx]);

  useEffect(() => { void load(); }, [load]);

  const statuses = ['not_eligible', 'eligible', 'held', 'scheduled', 'settled'] as const;

  return (
    <PartnerScreen title={tx('Wallet & statements')} root>
      <ScrollView contentContainerStyle={styles.scroll}>
        {error ? <Section><Note tone="bad" text={error} /></Section> : null}
        <Section style={styles.card}>
          <Row>
            <SectionTitle title={tx('Ledger obligation totals')} />
            <Button kind="outline" title={tx('Refresh')} onPress={() => void load()} />
          </Row>
          {statuses.map(st => (
            <KV key={st} k={st.replace('_', ' ').toUpperCase()} v={inrMinor(totals[st] ?? 0)} strong={st === 'eligible' || st === 'settled'} />
          ))}
        </Section>
      </ScrollView>
    </PartnerScreen>
  );
}

export function LivePartnerDocuments() {
  const { state, set } = useStore();
  const tx = useTx();
  const token = state.authToken!;

  const [orgId, setOrgId] = useState(state.organizationId ?? '');
  const [activeCategories, setActiveCategories] = useState<string[]>([]);
  const [ruleItems, setRuleItems] = useState<Array<{ category: string; documents: DynamicServiceDocDef[] }>>([]);
  const [uniqueDefs, setUniqueDefs] = useState<DynamicServiceDocDef[]>([]);
  const [selectedService, setSelectedService] = useState<string>('all');
  const [docs, setDocs] = useState<Awaited<ReturnType<typeof fetchOrgDocumentsApi>>['items']>([]);
  const [docType, setDocType] = useState<string>('');
  const [docNumber, setDocNumber] = useState('');
  const [expiryDate, setExpiryDate] = useState('2030-12-31');
  const [picked, setPicked] = useState<{ base64: string; mimeType: string; fileName: string; sizeBytes: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');

  const orgIdRef = useRef(state.organizationId ?? '');
  const selectedCatsRef = useRef(state.selectedCategories ?? []);
  orgIdRef.current = state.organizationId || orgId || orgIdRef.current;
  selectedCatsRef.current = state.selectedCategories ?? [];

  const load = useCallback(async () => {
    setError('');
    try {
      let resolvedOrgId = orgIdRef.current;
      if (!resolvedOrgId) {
        const orgsRes = await fetchPartnerOrgsApi(token);
        resolvedOrgId = orgsRes.items[0]?.id ?? '';
        if (resolvedOrgId) {
          orgIdRef.current = resolvedOrgId;
          setOrgId(resolvedOrgId);
          set(s => (s.organizationId === resolvedOrgId ? {} : { organizationId: resolvedOrgId }));
        }
      }
      if (!resolvedOrgId) {
        setLoaded(true);
        return;
      }

      const [docRes, enrRes] = await Promise.all([
        fetchOrgDocumentsApi(token, resolvedOrgId),
        fetchOrgEnrollmentsApi(token, resolvedOrgId).catch(() => null),
      ]);
      setDocs(docRes.items);

      if (enrRes) {
        const enrolledIds = enrolledCategoryIds(enrRes.items);
        set(s => {
          const same =
            s.selectedCategories.length === enrolledIds.length &&
            s.selectedCategories.every((x, i) => x === enrolledIds[i]);
          if (same) return {};
          return {
            selectedCategories: enrolledIds,
            category: enrolledIds.includes(s.category as (typeof enrolledIds)[number]) ? s.category : enrolledIds[0],
          };
        });
      }

      const cats = enrRes
        ? [...new Set(enrRes.items.map(e => e.category))]
        : [...new Set(selectedCatsRef.current.map(toBackendCategory))];
      setActiveCategories(cats);

      if (cats.length === 0) {
        setRuleItems([]);
        setUniqueDefs([]);
        setDocType('');
        setLoaded(true);
        return;
      }

      const rulesRes = await fetchServiceDocumentRulesApi(cats);
      const merged = rulesRes.deduplicatedDocuments ?? mergeServiceRuleDocs(rulesRes.items);
      setRuleItems(rulesRes.items);
      setUniqueDefs(merged);
      setSelectedService(prev => (prev === 'all' || cats.includes(prev) ? prev : 'all'));
      setDocType(prev => (merged.some(d => d.key === prev) ? prev : (merged[0]?.key ?? '')));
    } catch (err) {
      setError(err instanceof Error ? err.message : tx('Could not load documents'));
    } finally {
      setLoaded(true);
    }
  }, [token, set, tx]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const displayedDefs =
    selectedService === 'all'
      ? uniqueDefs
      : (ruleItems.find(r => r.category === selectedService)?.documents ?? []).map(d => {
          const dedupMatch = uniqueDefs.find(u => u.key === d.key);
          return dedupMatch ?? { ...d, categories: [selectedService] };
        });

  const effectiveDocType = displayedDefs.some(d => d.key === docType) ? docType : (displayedDefs[0]?.key ?? '');
  const selectedDef = displayedDefs.find(d => d.key === effectiveDocType) ?? uniqueDefs.find(d => d.key === effectiveDocType);
  const requiredDefs = displayedDefs.filter(d => d.required);
  const submittedRequiredCount = requiredDefs.filter(d => !!findSubmittedDoc(d, docs)).length;
  const expiryInvalid =
    selectedDef?.requiresExpiry !== false &&
    expiryDate.trim().length > 0 &&
    !/^\d{4}-\d{2}-\d{2}$/.test(expiryDate.trim());

  const pickFile = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      base64: true,
      quality: 0.7,
    });
    const asset = res.assets?.[0];
    if (res.canceled || !asset?.base64) return;
    const mimeType = asset.mimeType === 'image/png' || asset.mimeType === 'image/webp' ? asset.mimeType : 'image/jpeg';
    const fileName = asset.fileName ?? `${effectiveDocType}-${Date.now()}.jpg`;
    setPicked({
      base64: asset.base64,
      mimeType,
      fileName,
      sizeBytes: Math.max(1, Math.floor((asset.base64.length * 3) / 4)),
    });
  };

  const submitDoc = async () => {
    const activeOrgId = state.organizationId ?? orgId;
    if (!activeOrgId || !effectiveDocType || expiryInvalid) return;
    setBusy(true);
    setError('');
    try {
      let attachmentId: string | undefined;
      if (picked) {
        const intent = await createAttachmentIntentApi(token, {
          purpose: 'kyc',
          fileName: picked.fileName,
          mimeType: picked.mimeType,
          sizeBytes: picked.sizeBytes,
        });
        await uploadAttachmentContentApi(token, intent.id, picked.base64);
        attachmentId = intent.id;
      }
      await submitProviderDocumentApi(token, activeOrgId, {
        subjectType: 'organization',
        subjectId: activeOrgId,
        documentType: effectiveDocType,
        ...(attachmentId ? { attachmentId } : {}),
        ...(docNumber.trim() ? { documentNumber: docNumber.trim() } : {}),
        ...(selectedDef?.requiresExpiry !== false && expiryDate.trim() ? { expiryDate: expiryDate.trim() } : {}),
      });
      setPicked(null);
      setDocNumber('');
      notify(tx('Document submitted for admin verification'));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : tx('Document upload failed'));
    } finally {
      setBusy(false);
    }
  };

  const resolvedOrgId = state.organizationId ?? orgId;

  return (
    <PartnerScreen title={tx('Licences & documents')}>
      <ScrollView contentContainerStyle={styles.scroll}>
        {loaded && !resolvedOrgId ? (
          <Section><Note tone="warn" text={tx('Create your business organization first.')} /></Section>
        ) : null}
        {error ? <Section><Note tone="bad" text={error} /></Section> : null}

        {resolvedOrgId ? (
          <Section style={styles.card}>
            <Row>
              <View style={styles.fill}>
                <SectionTitle title={tx('Required documents')} />
                <T size={12} color={colors.sub}>
                  {activeCategories.length > 0
                    ? tx('{{done}}/{{total}} required submitted across {{n}} service(s)', {
                        done: submittedRequiredCount,
                        total: requiredDefs.length,
                        n: activeCategories.length,
                      })
                    : tx('Add services in My services to see required documents')}
                </T>
              </View>
              <Button kind="outline" small title={tx('My services')} onPress={() => router.push('/choose-services')} />
            </Row>

            {loaded && activeCategories.length === 0 ? (
              <Empty
                image="package"
                title={tx('No services selected yet')}
                text={tx('Add one or more services in My services so we can list your required documents.')}
                action={tx('Choose services')}
                onAction={() => router.push('/choose-services')}
              />
            ) : uniqueDefs.length === 0 ? (
              <Note tone="info" text={loaded ? tx('No documents are configured for your selected services yet.') : tx('Loading required documents...')} />
            ) : (
              <>
                {activeCategories.length > 1 ? (
                  <Row gap={6} style={styles.wrap}>
                    <Chip
                      title={tx('All ({{n}})', { n: uniqueDefs.length })}
                      selected={selectedService === 'all'}
                      onPress={() => setSelectedService('all')}
                    />
                    {activeCategories.map(cat => (
                      <Chip
                        key={cat}
                        title={tx(categoryShortLabel(cat))}
                        selected={selectedService === cat}
                        onPress={() => setSelectedService(cat)}
                      />
                    ))}
                  </Row>
                ) : null}

                <View style={styles.docList}>
                  {displayedDefs.map(d => {
                    const sub = findSubmittedDoc(d, docs);
                    const active = effectiveDocType === d.key;
                    const tagTone =
                      sub?.reviewStatus === 'approved'
                        ? 'ok'
                        : sub?.reviewStatus === 'rejected'
                        ? 'bad'
                        : sub?.reviewStatus === 'changes_requested'
                        ? 'warn'
                        : sub
                        ? 'info'
                        : d.required
                        ? 'warn'
                        : 'plain';
                    const tagLabel =
                      sub?.reviewStatus === 'approved'
                        ? tx('Approved')
                        : sub?.reviewStatus === 'rejected'
                        ? tx('Rejected')
                        : sub?.reviewStatus === 'changes_requested'
                        ? tx('Fix needed')
                        : sub
                        ? tx('Submitted')
                        : d.required
                        ? tx('Required')
                        : tx('Optional');
                    const catNames = (d.categories ?? []).map(c => tx(categoryShortLabel(c)));
                    return (
                      <Pressable
                        key={d.key}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active }}
                        onPress={() => setDocType(d.key)}
                        style={[styles.docChoiceRow, active && styles.docChoiceRowOn]}>
                        <View style={styles.fill}>
                          <T weight={700}>{tx(d.label)}</T>
                          {catNames.length > 0 ? (
                            <T size={11.5} color={colors.sub}>
                              {catNames.length > 1
                                ? tx('Shared: {{cats}}', { cats: catNames.join(', ') })
                                : tx('For: {{cat}}', { cat: catNames[0]! })}
                            </T>
                          ) : null}
                          {sub?.reviewNotes ? <T size={11.5} color={colors.bad}>{sub.reviewNotes}</T> : null}
                        </View>
                        <Tag text={tagLabel} tone={tagTone} />
                      </Pressable>
                    );
                  })}
                </View>

                <Divider />
                {selectedDef ? (
                  <>
                    <T weight={700}>{tx('Upload: {{doc}}', { doc: tx(selectedDef.label) })}</T>
                    {selectedDef.categories && selectedDef.categories.length > 1 ? (
                      <Note
                        tone="info"
                        text={tx('Upload once — applies to: {{cats}}', {
                          cats: selectedDef.categories.map(c => tx(categoryShortLabel(c))).join(', '),
                        })}
                      />
                    ) : null}
                    {findSubmittedDoc(selectedDef, docs) ? (
                      <Note tone="ok" text={tx('Already submitted once — uploading again creates a new version.')} />
                    ) : null}
                    {selectedDef.description ? <T size={12} color={colors.sub}>{tx(selectedDef.description)}</T> : null}
                    {selectedDef.requiresNumber !== false ? (
                      <Field label={tx('Document / licence number')} value={docNumber} onChangeText={setDocNumber} placeholder={tx('e.g. GJ-123456')} />
                    ) : null}
                    {selectedDef.requiresExpiry !== false ? (
                      <Field
                        label={tx('Expiry date (YYYY-MM-DD)')}
                        value={expiryDate}
                        onChangeText={setExpiryDate}
                        placeholder="2030-12-31"
                        error={expiryInvalid ? tx('Use YYYY-MM-DD format') : undefined}
                      />
                    ) : null}
                    <Button kind="outline" title={picked ? tx('Picked: {{name}}', { name: picked.fileName }) : tx('Choose photo / scan')} onPress={() => void pickFile()} />
                    <Button
                      title={busy ? tx('Uploading...') : tx('Submit document')}
                      disabled={busy || !effectiveDocType || expiryInvalid || (!picked && !docNumber.trim())}
                      onPress={() => void submitDoc()}
                    />
                  </>
                ) : null}
              </>
            )}
          </Section>
        ) : null}

        <Section style={styles.card}>
          <SectionTitle title={tx('Submitted documents ({{n}})', { n: docs.length })} />
          {docs.length === 0 ? (
            <Empty image="clipboard" title={tx('No documents submitted yet')} text={tx('Upload your licences so admin can approve your account.')} />
          ) : (
            docs.map(d => (
              <View key={d.id} style={styles.submittedRow}>
                <Row>
                  <T weight={700} style={styles.fill}>{d.documentType}</T>
                  <Tag
                    text={d.reviewStatus}
                    tone={d.reviewStatus === 'approved' ? 'ok' : d.reviewStatus === 'rejected' ? 'bad' : 'warn'}
                  />
                </Row>
                <T size={12} color={colors.sub}>
                  {`v${d.version}${d.expiryDate ? ` · Exp ${d.expiryDate}` : ''}${d.attachmentId ? ' · File attached' : ''}`}
                </T>
                {d.reviewNotes ? <Note tone="info" text={d.reviewNotes} /> : null}
              </View>
            ))
          )}
        </Section>
      </ScrollView>
    </PartnerScreen>
  );
}

const styles = themed(() => ({
  fill: { flex: 1 },
  wrap: { flexWrap: 'wrap' },
  scroll: { paddingBottom: 48 },
  card: {
    marginHorizontal: space.gutter,
    marginBottom: space.section,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  docList: { gap: 8 },
  docChoiceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  docChoiceRowOn: {
    borderColor: colors.primary,
    borderWidth: 1.5,
  },
  submittedRow: { gap: 4, paddingVertical: 6 },
}));
