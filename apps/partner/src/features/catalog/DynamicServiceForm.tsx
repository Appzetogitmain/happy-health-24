import React, { useCallback, useMemo, useRef, useState, type ComponentRef } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  View,
} from 'react-native';
import { router, useCanGoBack, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  createEnrollmentApi,
  fetchOrgBranchesApi,
  fetchPartnerOrgsApi,
  fetchPartnerServiceFormApi,
  getMobileApiBase,
  savePartnerServiceFormDraftApi,
  submitPartnerServiceFormApi,
  submitProviderDocumentApi,
  createAttachmentIntentApi,
  uploadAttachmentContentApi,
  type DynamicFormDocRow,
  type DynamicFormFieldDef,
  type DynamicFormSnapshot,
  type PartnerServiceFormResponse,
} from '@core/api';
import { useTx } from '@shared/i18n';
import { colors, isDark, themed } from '@shared/theme';
import { serviceImages } from '@shared/images';
import { Header, Note, Row, T, Tag, Toggle } from '@shared/components/ui';
import { PageBar } from '@shared/components/PageBar';
import { notify } from '@shared/components/Toast';
import {
  AlertTriangle,
  BadgeCheck,
  Check,
  ChevronDown,
  FileCheck,
  Landmark,
  Plus,
  ShieldCheck,
  Upload,
  X,
} from '../../components/icons';
import { M3Button, M3Card, M3LinearProgress, M3TextField } from '../../components/MD3';
import {
  DocumentsList,
  PartnerNavRail,
  PartnerScreen,
  PartnerSidebar,
  useWindowClass,
} from '../../components/PartnerUI';
import { hh24Brand, md3, md3Shape, md3Space } from '../../theme/md3';
import type { Category } from '../../categories/registry';
import { toBackendCategory, type PickedAttachment } from '../../lib/serviceDocs';
import { useStore } from '../../lib/store';

function isFieldVisible(field: DynamicFormFieldDef, values: Record<string, unknown>): boolean {
  const cond = field.showWhen;
  if (!cond || !cond.fieldKey) return true;
  const actual = values[cond.fieldKey];
  switch (cond.operator) {
    case 'truthy':
      return Boolean(actual) && actual !== 'false' && (!Array.isArray(actual) || actual.length > 0);
    case 'eq':
      return Array.isArray(actual) ? actual.includes(cond.value) : actual === cond.value;
    case 'neq':
      return Array.isArray(actual) ? !actual.includes(cond.value) : actual !== cond.value;
    case 'in': {
      const allowed = Array.isArray(cond.value) ? cond.value : [cond.value];
      return Array.isArray(actual) ? actual.some(v => allowed.includes(v)) : allowed.includes(actual as string);
    }
    default:
      return true;
  }
}

function statusMeta(status: string): { label: string; tone: 'plain' | 'info' | 'warn' | 'ok' | 'bad' } {
  switch (status) {
    case 'approved':
      return { label: 'Approved', tone: 'ok' };
    case 'submitted':
      return { label: 'Submitted', tone: 'info' };
    case 'under_review':
      return { label: 'Under review', tone: 'info' };
    case 'changes_requested':
      return { label: 'Changes requested', tone: 'warn' };
    case 'rejected':
      return { label: 'Rejected', tone: 'bad' };
    default:
      return { label: 'Draft', tone: 'plain' };
  }
}

function hasFieldFilled(
  field: DynamicFormFieldDef,
  values: Record<string, unknown>,
  docsByKey: Map<string, DynamicFormDocRow>,
): boolean {
  if (field.type === 'file' || field.type === 'document_card') {
    if (docsByKey.get(field.key) || (field.sharedKey && docsByKey.get(field.sharedKey))) return true;
    const raw = values[field.key];
    return typeof raw === 'string' && raw.trim().length > 0;
  }
  const raw = values[field.key];
  if (field.type === 'checkbox' || field.type === 'toggle') {
    return field.required ? raw === true : raw !== undefined && raw !== null;
  }
  if (field.type === 'multiselect') return Array.isArray(raw) && raw.length > 0;
  if (field.type === 'number') return raw !== undefined && raw !== null && String(raw).trim() !== '';
  return typeof raw === 'string' && raw.trim().length > 0;
}

export function DynamicServiceForm({ cat }: { cat: Category }) {
  const { state, set } = useStore();
  const tx = useTx();
  const insets = useSafeAreaInsets();
  const canGoBack = useCanGoBack();
  const winClass = useWindowClass();
  const dark = isDark();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const sectionY = useRef<Record<string, number>>({});
  const showNav = state.verified && !!state.business && winClass !== 'compact';
  const wrapStyle = winClass !== 'compact' ? styles.deskWrap : styles.fullW;

  const token = state.authToken!;
  const backendCategory = toBackendCategory(cat.id);

  const [orgId, setOrgId] = useState(state.organizationId ?? '');
  const [branchId, setBranchId] = useState(state.activeBranchId ?? '');
  const [enrollmentId, setEnrollmentId] = useState<string | null>(null);
  const [formData, setFormData] = useState<PartnerServiceFormResponse | null>(null);
  const [values, setValues] = useState<Record<string, unknown>>({});
  const [docs, setDocs] = useState<DynamicFormDocRow[]>([]);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [dropdownField, setDropdownField] = useState<DynamicFormFieldDef | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      let resolvedOrgId = orgId || state.organizationId || '';
      if (!resolvedOrgId) {
        const orgsRes = await fetchPartnerOrgsApi(token);
        resolvedOrgId = orgsRes.items[0]?.id ?? '';
        if (resolvedOrgId) {
          setOrgId(resolvedOrgId);
          set(() => ({ organizationId: resolvedOrgId }));
        }
      }
      let resolvedBranchId = branchId || state.activeBranchId || '';
      if (resolvedOrgId && !resolvedBranchId) {
        const brRes = await fetchOrgBranchesApi(token, resolvedOrgId);
        resolvedBranchId = brRes.items[0]?.id ?? '';
        if (resolvedBranchId) {
          setBranchId(resolvedBranchId);
          set(() => ({ activeBranchId: resolvedBranchId }));
        }
      }

      const res = await fetchPartnerServiceFormApi(token, backendCategory, {
        ...(resolvedOrgId ? { orgId: resolvedOrgId } : {}),
        ...(resolvedBranchId ? { branchId: resolvedBranchId } : {}),
      });
      setFormData(res);
      setEnrollmentId(res.enrollmentId);
      setValues(res.values ?? {});
      setDocs(res.documents ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : tx('Could not load service form'));
    } finally {
      setLoading(false);
    }
  }, [token, backendCategory, orgId, branchId, state.organizationId, state.activeBranchId, set, tx]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const docsByKey = useMemo(() => {
    const map = new Map<string, DynamicFormDocRow>();
    for (const d of docs) {
      if (!map.has(d.documentType)) map.set(d.documentType, d);
    }
    return map;
  }, [docs]);

  const schema: DynamicFormSnapshot | null = formData?.schema ?? null;

  const progress = useMemo(() => {
    if (!schema) return { done: 0, total: 0, phases: [] as Array<{ id: string; title: string; done: number; total: number }> };
    let done = 0;
    let total = 0;
    const phases = schema.phases.map(p => {
      let pDone = 0;
      let pTotal = 0;
      for (const f of p.fields) {
        if (!isFieldVisible(f, values) || !f.required) continue;
        pTotal += 1;
        total += 1;
        if (hasFieldFilled(f, values, docsByKey)) {
          pDone += 1;
          done += 1;
        }
      }
      return { id: p.id, title: p.title, done: pDone, total: pTotal };
    });
    return { done, total, phases };
  }, [schema, values, docsByKey]);

  const ensureEnrollment = async (): Promise<{ orgId: string; branchId: string; enrollmentId: string }> => {
    const resolvedOrgId = orgId || state.organizationId || '';
    const resolvedBranchId = branchId || state.activeBranchId || '';
    if (!resolvedOrgId || !resolvedBranchId) {
      throw new Error(tx('Create your business profile and branch first.'));
    }
    if (enrollmentId) return { orgId: resolvedOrgId, branchId: resolvedBranchId, enrollmentId };
    const created = await createEnrollmentApi(token, resolvedOrgId, {
      branchId: resolvedBranchId,
      category: cat.id,
    });
    setEnrollmentId(created.id);
    return { orgId: resolvedOrgId, branchId: resolvedBranchId, enrollmentId: created.id };
  };

  const setValue = (key: string, val: unknown) => {
    setValues(prev => ({ ...prev, [key]: val }));
    setFieldErrors(prev => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const handleSaveDraft = async () => {
    setBusy(true);
    setError('');
    try {
      const ctx = await ensureEnrollment();
      const res = await savePartnerServiceFormDraftApi(token, ctx.orgId, ctx.branchId, ctx.enrollmentId, values);
      setFieldErrors(res.fieldErrors ?? {});
      notify(tx('Draft saved'));
      await load();
    } catch (err) {
      const msg = err instanceof Error ? err.message : tx('Could not save draft');
      setError(msg);
      notify(msg);
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async () => {
    setBusy(true);
    setError('');
    try {
      const ctx = await ensureEnrollment();
      await submitPartnerServiceFormApi(token, ctx.orgId, ctx.branchId, ctx.enrollmentId, values);
      setFieldErrors({});
      notify(tx('Submitted for verification'));
      await load();
    } catch (err: unknown) {
      const apiErr = err as { message?: string; details?: { fieldErrors?: Record<string, string> } };
      if (apiErr?.details?.fieldErrors) {
        setFieldErrors(apiErr.details.fieldErrors);
        // Jump to the first phase containing an error.
        const firstErrKey = Object.keys(apiErr.details.fieldErrors)[0];
        const phase = schema?.phases.find(p => p.fields.some(f => f.key === firstErrKey));
        if (phase) {
          const y = sectionY.current[phase.id] ?? 0;
          scrollRef.current?.scrollTo({ y: Math.max(0, y - 8), animated: true });
        }
      }
      const msg = apiErr?.message || tx('Please complete all required fields');
      setError(msg);
      notify(msg);
    } finally {
      setBusy(false);
    }
  };

  const handleDocUpload = async (
    field: DynamicFormFieldDef,
    payload: { attachment?: PickedAttachment; docNumber?: string; expiryDate?: string },
  ) => {
    const ctx = await ensureEnrollment();
    let attachmentId: string | undefined;
    if (payload.attachment?.base64) {
      const intent = await createAttachmentIntentApi(token, {
        purpose: 'kyc',
        fileName: payload.attachment.fileName,
        mimeType: payload.attachment.mimeType,
        sizeBytes: payload.attachment.sizeBytes,
      });
      await uploadAttachmentContentApi(token, intent.id, payload.attachment.base64);
      attachmentId = intent.id;
    }
    const isShared = Boolean(field.sharedKey);
    await submitProviderDocumentApi(token, ctx.orgId, {
      subjectType: isShared ? 'organization' : 'enrollment',
      subjectId: isShared ? ctx.orgId : ctx.enrollmentId,
      documentType: field.sharedKey || field.key,
      ...(attachmentId ? { attachmentId } : {}),
      ...(payload.docNumber?.trim() ? { documentNumber: payload.docNumber.trim() } : {}),
      ...(payload.expiryDate ? { expiryDate: payload.expiryDate } : {}),
    });
    if (payload.attachment?.uri || payload.expiryDate) {
      set(s => ({
        docs: {
          ...s.docs,
          [field.key]: {
            ...(s.docs[field.key] ?? {}),
            ...(payload.attachment?.uri ? { uri: payload.attachment.uri } : {}),
            ...(payload.expiryDate ? { expires: payload.expiryDate } : {}),
          },
        },
      }));
    }
    notify(tx('Document uploaded'));
    await load();
  };

  const jumpTo = (phaseId: string) => {
    const y = sectionY.current[phaseId] ?? 0;
    scrollRef.current?.scrollTo({ y: Math.max(0, y - 8), animated: true });
  };

  if (loading || !schema) {
    return (
      <PartnerScreen title={tx(cat.title)} subtitle={tx('Loading form…')}>
        <View style={styles.loaderBox}>
          <ActivityIndicator size="large" color={md3.primary} />
          {error ? <Note tone="bad" text={error} /> : null}
        </View>
      </PartnerScreen>
    );
  }

  const currentStatus = formData?.submission?.status ?? formData?.enrollmentStatus ?? 'draft';
  const statusInfo = statusMeta(currentStatus);
  const overallPct = progress.total > 0 ? progress.done / progress.total : 1;
  const missingCount = Math.max(0, progress.total - progress.done);

  const page = (
    <KeyboardAvoidingView behavior="padding" style={styles.page}>
      <PageBar />
      <Header
        title={tx(schema.title || cat.title)}
        subtitle={schema.subtitle || tx(cat.verification.authority)}
        backLabel={tx('Back')}
        onBack={canGoBack ? () => router.back() : undefined}
      />

      {/* Sticky progress bar + dynamic phase pills */}
      <View style={styles.progressWrap}>
        <View style={[wrapStyle, styles.progressInner]}>
          <Row gap={8}>
            <T size={12.5} weight={600} color={md3.onSurface} style={styles.fill}>
              {tx('Onboarding readiness')}
            </T>
            <Tag tone={statusInfo.tone} text={tx(statusInfo.label)} />
            <T size={12.5} weight={700} color={md3.primary} style={styles.tabular}>
              {`${progress.done}/${progress.total}`}
            </T>
          </Row>
          <M3LinearProgress progress={overallPct} label={tx('Onboarding readiness')} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.jumpStrip}>
            {progress.phases.map((p, idx) => {
              const phaseObj = schema.phases[idx];
              const JumpIcon = phaseObj?.kind === 'shared_kyc' ? Landmark : p.id.includes('doc') ? Upload : FileCheck;
              const isDone = p.total > 0 && p.done === p.total;
              return (
                <Pressable
                  key={p.id}
                  onPress={() => jumpTo(p.id)}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.jumpChip, pressed && styles.pressed]}>
                  <JumpIcon size={14} color={md3.onSecondaryContainer} strokeWidth={2} />
                  <T size={12.5} weight={600} color={md3.onSecondaryContainer}>
                    {`${idx + 1}. ${tx(p.title)}${p.total > 0 ? (isDone ? ' ✓' : ` ${p.done}/${p.total}`) : ''}`}
                  </T>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      </View>

      <ScrollView
        ref={scrollRef}
        style={styles.fill}
        contentContainerStyle={[styles.scroll, { paddingBottom: Math.max(insets.bottom, md3Space.lg) }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        <View style={[wrapStyle, styles.stack]}>
          {/* Hero identity card */}
          <View style={[styles.heroCard, dark && styles.cardDark]}>
            <Row gap={12}>
              <View style={styles.heroIconWrap}>
                <Image
                  source={serviceImages[cat.image].source}
                  style={styles.heroIcon}
                  resizeMode="contain"
                  accessibilityIgnoresInvertColors
                />
              </View>
              <View style={styles.fill}>
                <Row gap={6}>
                  <View style={styles.badge}>
                    <T size={10.5} weight={700} color={colors.white}>
                      {`v${formData?.schemaVersion ?? 1}`}
                    </T>
                  </View>
                  <View style={styles.badgeAlt}>
                    <T size={10.5} weight={700} color={colors.white}>
                      {cat.release === 1 ? tx('Core') : tx('Extended')}
                    </T>
                  </View>
                </Row>
                <T size={17} weight={700} color={colors.white} style={styles.heroTitle}>
                  {tx(schema.title || cat.title)}
                </T>
                <T size={12.5} color={colors.onDeep} numberOfLines={2}>
                  {tx(cat.blurb)}
                </T>
              </View>
            </Row>
            <View style={styles.autoStrip}>
              <BadgeCheck size={15} color={hh24Brand.aqua} strokeWidth={2.2} />
              <T size={12} weight={500} color={colors.white} style={styles.fill}>
                {tx('Shared KYC fields auto-fetch across all 17 services — enter once.')}
              </T>
            </View>
          </View>

          {schema.complianceNote ? <Note tone="warn" text={tx(schema.complianceNote)} /> : null}
          {error ? <Note tone="bad" text={error} /> : null}

          {/* Admin rejection / changes requested banner */}
          {formData?.submission?.reviewNotes ? (
            <View style={styles.reviewBanner}>
              <Row gap={8} style={styles.topAlign}>
                <AlertTriangle size={18} color={colors.bad} />
                <View style={styles.fill}>
                  <T size={13} weight={700} color={colors.bad}>
                    {currentStatus === 'rejected' ? tx('Submission rejected') : tx('Changes requested')}
                  </T>
                  <T size={12.5} color={md3.onSurface}>{formData.submission.reviewNotes}</T>
                  {formData.submission.reviewAttachmentDownloadUrl ? (
                    <Pressable
                      onPress={() => void Linking.openURL(`${getMobileApiBase()}${formData.submission!.reviewAttachmentDownloadUrl}`)}
                      style={styles.attachLink}>
                      <T size={12.5} weight={700} color={md3.primary}>
                        {tx('Open reviewer attachment')}
                      </T>
                    </Pressable>
                  ) : null}
                </View>
              </Row>
            </View>
          ) : null}

          {/* Dynamic Phases */}
          {schema.phases.map((phase, pIdx) => {
            const pProg = progress.phases[pIdx];
            const visibleFields = phase.fields.filter(f => isFieldVisible(f, values));
            return (
              <View key={phase.id} onLayout={e => { sectionY.current[phase.id] = e.nativeEvent.layout.y; }}>
                <M3Card variant="outlined" style={styles.phaseCard}>
                  <Row gap={10}>
                    <View style={[styles.stepDot, pProg && pProg.total > 0 && pProg.done === pProg.total && styles.stepDotDone]}>
                      {pProg && pProg.total > 0 && pProg.done === pProg.total ? (
                        <Check size={14} color={md3.onPrimary} strokeWidth={3} />
                      ) : (
                        <T size={12.5} weight={700} color={md3.onSecondaryContainer}>
                          {String(pIdx + 1)}
                        </T>
                      )}
                    </View>
                    <View style={styles.fill}>
                      <T size={15} weight={700} color={md3.onSurface} accessibilityRole="header">
                        {tx(phase.title)}
                      </T>
                      {phase.description ? (
                        <T size={12} color={md3.onSurfaceVariant}>{tx(phase.description)}</T>
                      ) : null}
                    </View>
                    {phase.kind === 'shared_kyc' ? (
                      <Tag tone="ok" text={tx('Shared')} />
                    ) : pProg && pProg.total > 0 ? (
                      <Tag tone={pProg.done === pProg.total ? 'ok' : 'plain'} text={`${pProg.done}/${pProg.total}`} />
                    ) : null}
                  </Row>

                  <View style={styles.fieldsStack}>
                    {visibleFields.map(field => {
                      const err = fieldErrors[field.key];
                      const val = values[field.key];

                      if (field.type === 'document_card' || field.type === 'file') {
                        const docMatch = docsByKey.get(field.key) ?? (field.sharedKey ? docsByKey.get(field.sharedKey) : undefined);
                        const localDoc = state.docs[field.key];
                        const status: 'pending' | 'approved' | 'rejected' =
                          docMatch?.reviewStatus === 'approved'
                            ? 'approved'
                            : docMatch?.reviewStatus === 'rejected' || docMatch?.reviewStatus === 'changes_requested'
                              ? 'rejected'
                              : 'pending';
                        return (
                          <View key={field.key} style={styles.docWrap}>
                            <DocumentsList
                              specs={[
                                {
                                  id: field.key,
                                  title: field.label,
                                  expires: Boolean(field.fileConfig?.requiresExpiry),
                                  required: field.required,
                                  requiresNumber: Boolean(field.fileConfig?.requiresDocNumber),
                                  description: field.helperText || '',
                                  submitted: Boolean(docMatch),
                                },
                              ]}
                              docs={{
                                [field.key]: {
                                  uri:
                                    localDoc?.uri ??
                                    (docMatch?.attachmentId
                                      ? `${getMobileApiBase()}/api/v1/attachments/${docMatch.attachmentId}/download`
                                      : undefined),
                                  expires: docMatch?.expiryDate ?? localDoc?.expires,
                                },
                              }}
                              reviews={docMatch ? { [field.key]: { status, reason: docMatch.reviewNotes || undefined } } : undefined}
                              onChange={(_id, nextDoc) => {
                                set(s => ({ docs: { ...s.docs, [field.key]: nextDoc } }));
                              }}
                              onServerSubmit={(_id, payload) => handleDocUpload(field, payload)}
                            />
                            {err ? <T size={11.5} color={colors.bad}>{err}</T> : null}
                          </View>
                        );
                      }

                      if (field.type === 'toggle' || field.type === 'checkbox') {
                        const checked = Boolean(val);
                        return (
                          <View key={field.key} style={styles.toggleBox}>
                            <View style={styles.fill}>
                              <T size={13.5} weight={600} color={md3.onSurface}>
                                {`${tx(field.label)}${field.required ? ' *' : ''}`}
                              </T>
                              {field.helperText ? (
                                <T size={11.5} color={md3.onSurfaceVariant}>{tx(field.helperText)}</T>
                              ) : null}
                              {err ? <T size={11.5} color={colors.bad}>{err}</T> : null}
                            </View>
                            <Toggle
                              label={tx(field.label)}
                              on={checked}
                              onChange={next => setValue(field.key, next)}
                            />
                          </View>
                        );
                      }

                      if (field.type === 'dropdown') {
                        const selectedOpt = (field.options ?? []).find(o => o.value === String(val ?? ''));
                        return (
                          <View key={field.key} style={styles.choiceBlock}>
                            <T size={12.5} weight={600} color={md3.onSurfaceVariant}>
                              {`${tx(field.label)}${field.required ? ' *' : ''}`}
                            </T>
                            <Pressable
                              onPress={() => setDropdownField(field)}
                              accessibilityRole="button"
                              accessibilityLabel={tx(field.label)}
                              style={({ pressed }) => [styles.dropdownBtn, err && styles.inputErr, pressed && styles.pressed]}>
                              <T size={14} color={selectedOpt ? md3.onSurface : md3.outline} style={styles.fill}>
                                {selectedOpt ? tx(selectedOpt.label) : tx(field.placeholder || 'Select an option')}
                              </T>
                              <ChevronDown size={18} color={md3.onSurfaceVariant} />
                            </Pressable>
                            {err ? <T size={11.5} color={colors.bad}>{err}</T> : null}
                          </View>
                        );
                      }

                      if (field.type === 'radio') {
                        return (
                          <View key={field.key} style={styles.choiceBlock}>
                            <T size={12.5} weight={600} color={md3.onSurfaceVariant}>
                              {`${tx(field.label)}${field.required ? ' *' : ''}`}
                            </T>
                            <View style={styles.chipsWrap}>
                              {(field.options ?? []).map(opt => {
                                const active = String(val ?? '') === opt.value;
                                return (
                                  <Pressable
                                    key={opt.value}
                                    onPress={() => setValue(field.key, opt.value)}
                                    accessibilityRole="radio"
                                    accessibilityState={{ checked: active }}
                                    style={[styles.chip, active && styles.chipOn]}>
                                    {active ? <Check size={14} color={md3.onSecondaryContainer} strokeWidth={2.5} /> : null}
                                    <T size={12.5} weight={active ? 700 : 500} color={active ? md3.onSecondaryContainer : md3.onSurface}>
                                      {tx(opt.label)}
                                    </T>
                                  </Pressable>
                                );
                              })}
                            </View>
                            {err ? <T size={11.5} color={colors.bad}>{err}</T> : null}
                          </View>
                        );
                      }

                      if (field.type === 'multiselect') {
                        const picked = Array.isArray(val) ? (val as string[]) : [];
                        return (
                          <View key={field.key} style={styles.choiceBlock}>
                            <T size={12.5} weight={600} color={md3.onSurfaceVariant}>
                              {`${tx(field.label)}${field.required ? ' *' : ''}`}
                            </T>
                            <View style={styles.chipsWrap}>
                              {(field.options ?? []).map(opt => {
                                const active = picked.includes(opt.value);
                                return (
                                  <Pressable
                                    key={opt.value}
                                    onPress={() => {
                                      const next = active ? picked.filter(x => x !== opt.value) : [...picked, opt.value];
                                      setValue(field.key, next);
                                    }}
                                    accessibilityRole="checkbox"
                                    accessibilityState={{ checked: active }}
                                    style={[styles.chip, active && styles.chipOn]}>
                                    {active ? (
                                      <Check size={14} color={md3.onSecondaryContainer} strokeWidth={2.5} />
                                    ) : (
                                      <Plus size={14} color={md3.onSurfaceVariant} strokeWidth={2} />
                                    )}
                                    <T size={12.5} weight={active ? 700 : 500} color={active ? md3.onSecondaryContainer : md3.onSurface}>
                                      {tx(opt.label)}
                                    </T>
                                  </Pressable>
                                );
                              })}
                            </View>
                            {err ? <T size={11.5} color={colors.bad}>{err}</T> : null}
                          </View>
                        );
                      }

                      return (
                        <M3TextField
                          key={field.key}
                          required={field.required}
                          label={tx(field.label)}
                          placeholder={field.type === 'date' ? 'YYYY-MM-DD' : field.placeholder}
                          value={val === undefined || val === null ? '' : String(val)}
                          errorText={err}
                          multiline={field.type === 'textarea'}
                          keyboardType={
                            field.type === 'number'
                              ? 'numeric'
                              : field.type === 'phone'
                                ? 'phone-pad'
                                : field.type === 'email'
                                  ? 'email-address'
                                  : 'default'
                          }
                          onChangeText={next => setValue(field.key, next)}
                          trailing={hasFieldFilled(field, values, docsByKey) && !err ? <Check size={17} color={colors.good} strokeWidth={2.5} /> : undefined}
                        />
                      );
                    })}
                  </View>
                </M3Card>
              </View>
            );
          })}

          {/* Reviewer checklist preview */}
          {schema.adminChecklist.length > 0 ? (
            <M3Card variant="outlined" style={styles.phaseCard}>
              <Row gap={8}>
                <ShieldCheck size={16} color={md3.primary} />
                <T size={14} weight={700} color={md3.onSurface}>
                  {tx('What our verification team checks')}
                </T>
              </Row>
              {schema.adminChecklist.map(chk => (
                <Row key={chk} gap={8} style={styles.topAlign}>
                  <Check size={14} color={colors.good} strokeWidth={2.5} />
                  <T size={12.5} color={md3.onSurfaceVariant} style={styles.fill}>{tx(chk)}</T>
                </Row>
              ))}
            </M3Card>
          ) : null}
        </View>
      </ScrollView>

      {/* Sticky Footer */}
      <View style={[styles.footer, dark && styles.cardDark, { paddingBottom: Math.max(insets.bottom, md3Space.sm) }]}>
        <View style={[wrapStyle, styles.footerStack]}>
          <Row gap={8}>
            <T size={12.5} weight={600} color={md3.onSurface} style={styles.fill} numberOfLines={1}>
              {missingCount > 0 ? tx('Required fields missing') : tx('Ready to submit')}
            </T>
            <T size={12} color={md3.onSurfaceVariant} style={styles.tabular}>
              {tx('{{done}}/{{total}} complete', { done: progress.done, total: progress.total })}
            </T>
          </Row>
          <Row gap={8}>
            <M3Button
              variant="outlined"
              small
              disabled={busy}
              title={tx('Save draft')}
              onPress={() => void handleSaveDraft()}
            />
            <M3Button
              icon={Check}
              disabled={busy || missingCount > 0}
              title={busy ? tx('Submitting…') : tx('Submit for verification')}
              onPress={() => void handleSubmit()}
              style={styles.fill}
            />
          </Row>
        </View>
      </View>

      {/* Dropdown Picker Modal */}
      <Modal visible={Boolean(dropdownField)} transparent animationType="fade" onRequestClose={() => setDropdownField(null)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setDropdownField(null)}>
          <Pressable style={styles.modalSheet} onPress={e => e.stopPropagation()}>
            <Row gap={8}>
              <T size={15} weight={700} color={md3.onSurface} style={styles.fill}>
                {dropdownField ? tx(dropdownField.label) : ''}
              </T>
              <Pressable onPress={() => setDropdownField(null)}>
                <X size={20} color={md3.onSurfaceVariant} />
              </Pressable>
            </Row>
            <ScrollView style={styles.modalList}>
              {(dropdownField?.options ?? []).map(opt => {
                const selected = String(values[dropdownField!.key] ?? '') === opt.value;
                return (
                  <Pressable
                    key={opt.value}
                    onPress={() => {
                      setValue(dropdownField!.key, opt.value);
                      setDropdownField(null);
                    }}
                    style={[styles.modalRow, selected && styles.modalRowOn]}>
                    <T size={14} weight={selected ? 700 : 500} color={selected ? md3.primary : md3.onSurface} style={styles.fill}>
                      {tx(opt.label)}
                    </T>
                    {selected ? <Check size={16} color={md3.primary} strokeWidth={2.5} /> : null}
                  </Pressable>
                );
              })}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </KeyboardAvoidingView>
  );

  if (!showNav) return page;
  return (
    <View style={styles.desktopShell}>
      {winClass === 'expanded' ? <PartnerSidebar /> : <PartnerNavRail />}
      <View style={styles.fill}>{page}</View>
    </View>
  );
}

const styles = themed(() => ({
  page: { flex: 1, backgroundColor: md3.surface },
  fill: { flex: 1, minWidth: 0 },
  fullW: { width: '100%' },
  deskWrap: { width: '100%', maxWidth: 820, alignSelf: 'center' },
  desktopShell: { flex: 1, flexDirection: 'row', backgroundColor: md3.surface },
  loaderBox: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24 },
  progressWrap: {
    backgroundColor: md3.surface,
    borderBottomWidth: 1,
    borderBottomColor: md3.outlineVariant,
    paddingHorizontal: md3Space.md,
    paddingVertical: md3Space.xs + 2,
  },
  progressInner: { gap: 8 },
  tabular: { fontVariant: ['tabular-nums'] },
  jumpStrip: { gap: 8, paddingTop: 2 },
  jumpChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: md3Shape.full,
    backgroundColor: md3.secondaryContainer,
  },
  pressed: { opacity: 0.78 },
  scroll: { padding: md3Space.md },
  stack: { gap: md3Space.md },
  heroCard: {
    backgroundColor: colors.deep,
    borderRadius: md3Shape.largeIncreased,
    padding: md3Space.md,
    gap: md3Space.sm,
  },
  cardDark: { backgroundColor: md3.surfaceContainer },
  heroIconWrap: { width: 54, height: 54, alignItems: 'center', justifyContent: 'center' },
  heroIcon: { width: 54, height: 54 },
  heroTitle: { marginTop: 4 },
  badge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: md3Shape.full, backgroundColor: 'rgba(255,255,255,0.2)' },
  badgeAlt: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: md3Shape.full, backgroundColor: 'rgba(255,255,255,0.14)' },
  autoStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: md3Shape.medium,
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  reviewBanner: {
    borderRadius: md3Shape.large,
    borderWidth: 1,
    borderColor: colors.bad,
    backgroundColor: colors.redTint,
    padding: 12,
  },
  attachLink: { marginTop: 6 },
  topAlign: { alignItems: 'flex-start' },
  phaseCard: { borderRadius: md3Shape.largeIncreased, padding: md3Space.md, gap: md3Space.md },
  stepDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: md3.secondaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepDotDone: { backgroundColor: md3.primary },
  fieldsStack: { gap: 12 },
  docWrap: { gap: 4 },
  toggleBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: md3.outlineVariant,
    borderRadius: md3Shape.medium,
    padding: 12,
    backgroundColor: md3.surfaceContainerLowest,
  },
  choiceBlock: { gap: 6 },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: md3Shape.full,
    borderWidth: 1,
    borderColor: md3.outlineVariant,
    backgroundColor: md3.surfaceContainerLowest,
  },
  chipOn: {
    backgroundColor: md3.secondaryContainer,
    borderColor: md3.secondaryContainer,
  },
  dropdownBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 48,
    borderWidth: 1,
    borderColor: md3.outlineVariant,
    borderRadius: md3Shape.medium,
    paddingHorizontal: 14,
    backgroundColor: md3.surfaceContainerLowest,
  },
  inputErr: { borderColor: colors.bad },
  footer: {
    backgroundColor: md3.surfaceContainerLowest,
    borderTopWidth: 1,
    borderTopColor: md3.outlineVariant,
    paddingHorizontal: md3Space.md,
    paddingTop: md3Space.sm,
  },
  footerStack: { gap: 8 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    padding: 20,
  },
  modalSheet: {
    backgroundColor: md3.surface,
    borderRadius: md3Shape.largeIncreased,
    padding: 16,
    maxHeight: '70%',
    gap: 12,
  },
  modalList: { flexGrow: 0 },
  modalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: md3Shape.medium,
  },
  modalRowOn: { backgroundColor: md3.secondaryContainer },
}));
