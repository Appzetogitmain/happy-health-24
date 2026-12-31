import React, { memo, useCallback, useEffect, useMemo, useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  TextInput,
  View,
} from 'react-native';
import { router, useCanGoBack, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  fetchOrgDocumentsApi,
  fetchOrgEnrollmentsApi,
  fetchPartnerOrgsApi,
  fetchServiceDocumentRulesApi,
  getMobileApiBase,
  isMobileApiConfigured,
  type DynamicServiceDocDef,
} from '@core/api';
import { useTx } from '@shared/i18n';
import { colors, font, isDark, themed } from '@shared/theme';
import { PageBar } from '@shared/components/PageBar';
import { Row, T } from '@shared/components/ui';
import { notify } from '@shared/components/Toast';
import { pickPhoto } from '@core/kit';
import { maskDate, parseDate, type Doc } from '@core/rules';
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  Camera,
  ChevronDown,
  ChevronRight,
  FileCheck,
  Info,
  Lock,
  Pencil,
  ShieldCheck,
  Trash2,
  Truck,
  Upload,
  Users,
  X,
} from '../../components/icons';
import { PartnerNavRail, PartnerSidebar, useWindowClass } from '../../components/PartnerUI';
import { categories, type CategoryId } from '../../categories/registry';
import { hh24Brand, md3, md3Breakpoints, md3Shape, md3Space } from '../../theme/md3';
import {
  enrolledCategoryIds,
  findSubmittedDoc,
  pickServerPhoto,
  submitServerProviderDoc,
  toBackendCategory,
  toFrontendCategoryId,
  type PickedAttachment,
} from '../../lib/serviceDocs';
import { useStore, type DocReview } from '../../lib/store';
import {
  evaluateCategoryDocs,
  filterComplianceDocs,
  fleetComplianceSummary,
  overallCompliance,
  staffComplianceSummary,
  STATUS_META,
  verificationProgress,
  type ComplianceFilterId,
  type EvaluatedDoc,
  type RuleSpecOverride,
} from './logic';

type ServerDocRow = Awaited<ReturnType<typeof fetchOrgDocumentsApi>>['items'][number];

// ---------------------------------------------------------------- Collapsible Smart Document Row

const ComplianceDocItem = memo(function ComplianceDocItem({
  item,
  expanded,
  readOnly,
  isServer,
  busy,
  onToggle,
  onSave,
  onRemovePhoto,
  onPreview,
}: {
  item: EvaluatedDoc;
  expanded: boolean;
  readOnly: boolean;
  isServer?: boolean;
  busy?: boolean;
  onToggle: (id: string) => void;
  onSave: (
    id: string,
    nextUri: string | undefined,
    nextExpires: string | undefined,
    extra?: { attachment?: PickedAttachment; docNumber?: string },
  ) => void;
  onRemovePhoto: (id: string) => void;
  onPreview: (uri: string, title: string) => void;
}) {
  const tx = useTx();
  const dark = isDark();
  const { spec, doc, review, status, daysLeft, shared, autoCheck } = item;
  const meta = STATUS_META[status];

  const savedDateDisplay = doc?.expires ? doc.expires.split('-').reverse().join('/') : '';
  const [draftDate, setDraftDate] = useState(savedDateDisplay);
  const [draftUri, setDraftUri] = useState<string | undefined>(doc?.uri);
  const [draftAttachment, setDraftAttachment] = useState<PickedAttachment | undefined>(undefined);
  const [draftNumber, setDraftNumber] = useState('');
  const [dateErr, setDateErr] = useState('');

  // Keep draft synchronized when switching categories or receiving external store updates.
  useEffect(() => {
    setDraftDate(savedDateDisplay);
  }, [savedDateDisplay]);

  useEffect(() => {
    setDraftUri(doc?.uri);
    setDraftAttachment(undefined);
  }, [doc?.uri]);

  const badgeColors =
    meta.tone === 'bad'
      ? { bg: colors.redTint, fg: dark ? '#FCA5A5' : colors.bad }
      : meta.tone === 'warn'
      ? { bg: colors.amberTint, fg: colors.amber }
      : meta.tone === 'info'
      ? { bg: md3.primaryContainer, fg: md3.onPrimaryContainer }
      : meta.tone === 'plain'
      ? { bg: md3.surfaceContainer, fg: md3.onSurfaceVariant }
      : { bg: colors.greenTint, fg: colors.good };

  const expiryText =
    !spec.expires
      ? draftUri
        ? tx('No expiry date needed')
        : tx('Clear photo required')
      : daysLeft === null
      ? tx('Expiry date needed')
      : daysLeft < 0
      ? tx('Expired {{n}} days ago', { n: Math.abs(daysLeft) })
      : daysLeft === 0
      ? tx('Expires today')
      : daysLeft <= 30
      ? tx('Expires in {{n}} days', { n: daysLeft })
      : tx('Valid · {{n}} days left', { n: daysLeft });

  const handleDateChange = (raw: string) => {
    const masked = maskDate(raw);
    setDraftDate(masked);
    if (masked.length === 10 && !parseDate(masked)) {
      setDateErr(tx('Enter a valid date (DD/MM/YYYY)'));
    } else {
      setDateErr('');
    }
  };

  const handleSave = () => {
    let nextExpires = doc?.expires;
    if (spec.expires) {
      if (draftDate.trim() === '') {
        nextExpires = undefined;
      } else {
        const parsed = parseDate(draftDate);
        if (!parsed) {
          setDateErr(tx('Enter a valid date (DD/MM/YYYY)'));
          return;
        }
        nextExpires = parsed;
      }
    }
    setDateErr('');
    onSave(
      spec.id,
      draftUri,
      nextExpires,
      isServer ? { attachment: draftAttachment, docNumber: draftNumber.trim() || undefined } : undefined,
    );
  };

  const hasChanges =
    draftUri !== doc?.uri ||
    draftDate !== savedDateDisplay ||
    (isServer ? Boolean(draftAttachment || draftNumber.trim()) : false);
  const canSubmit = isServer
    ? !busy && Boolean(draftAttachment || draftNumber.trim() || (draftUri && draftDate !== savedDateDisplay))
    : hasChanges || status === 'missing';

  return (
    <View style={[styles.docCard, status === 'expired' || status === 'rejected' ? styles.docCardUrgent : null]}>
      <Pressable
        onPress={() => onToggle(spec.id)}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityLabel={`${tx(spec.title)}, ${tx(meta.label)}. ${expiryText}`}
        style={({ pressed }) => [styles.docHeader, pressed && styles.rowPressed]}>
        <View style={[styles.docIconBox, { backgroundColor: badgeColors.bg }]}>
          <FileCheck size={19} color={badgeColors.fg} strokeWidth={2.1} />
        </View>
        <View style={styles.fill}>
          <T size={14.5} weight={700} color={md3.onSurface} numberOfLines={2}>
            {tx(spec.title)}
          </T>
          <Row gap={6} style={styles.docMetaRow}>
            <T size={12} color={status === 'expired' ? colors.bad : status === 'soon' ? colors.amber : md3.onSurfaceVariant} style={styles.tabular}>
              {expiryText}
            </T>
          </Row>
          <Row gap={6} style={styles.docTagsRow}>
            {item.required !== undefined ? (
              <View style={styles.microChip}>
                <T size={10.5} weight={600} color={item.required ? md3.primary : md3.onSurfaceVariant}>
                  {item.required ? tx('Required') : tx('Optional')}
                </T>
              </View>
            ) : null}
            {shared ? (
              <View style={styles.microChip}>
                <T size={10.5} weight={600} color={md3.onSurfaceVariant}>
                  {tx('Shared across all services')}
                </T>
              </View>
            ) : null}
            <View style={styles.microChip}>
              <T size={10.5} weight={600} color={md3.onSurfaceVariant}>
                {autoCheck ? tx('Auto-check') : tx('Manual review')}
              </T>
            </View>
          </Row>
        </View>
        <View style={[styles.statusBadge, { backgroundColor: badgeColors.bg }]}>
          <T size={11} weight={700} color={badgeColors.fg}>
            {tx(meta.label)}
          </T>
        </View>
        {expanded ? (
          <ChevronDown size={18} color={md3.onSurfaceVariant} />
        ) : (
          <ChevronRight size={18} color={md3.onSurfaceVariant} />
        )}
      </Pressable>

      {expanded ? (
        <View style={styles.docBody}>
          {status === 'rejected' ? (
            <View style={styles.rejectBanner}>
              <AlertTriangle size={16} color={dark ? '#FCA5A5' : colors.bad} strokeWidth={2.1} />
              <T size={12.5} color={dark ? '#FCA5A5' : colors.bad} style={styles.fill}>
                {review?.reason ?? tx('Please upload a clearer photo to resubmit for verification.')}
              </T>
            </View>
          ) : null}

          {status === 'pending' ? (
            <View style={styles.pendingBanner}>
              <Info size={16} color={md3.onPrimaryContainer} />
              <T size={12.5} color={md3.onPrimaryContainer} style={styles.fill}>
                {tx('Submitted for verification. You can replace the file if needed.')}
              </T>
            </View>
          ) : null}

          {item.description ? (
            <T size={12} color={md3.onSurfaceVariant}>
              {tx(item.description)}
            </T>
          ) : null}

          {shared ? (
            <T size={12} color={md3.onSurfaceVariant}>
              {tx('Updating this document applies across all your selected services.')}
            </T>
          ) : null}

          {/* Attached thumbnail with tap-to-zoom preview */}
          {draftUri ? (
            <View style={styles.previewRow}>
              <Pressable
                onPress={() => onPreview(draftUri, tx(spec.title))}
                accessibilityRole="button"
                accessibilityLabel={tx('Preview {{title}} photo', { title: tx(spec.title) })}
                style={({ pressed }) => [pressed && styles.pressed]}>
                <Image source={{ uri: draftUri }} style={styles.thumbImg} resizeMode="cover" />
              </Pressable>
              <View style={styles.fill}>
                <T size={13} weight={700} color={md3.onSurface}>
                  {tx('Photo attached')}
                </T>
                <T size={12} color={md3.onSurfaceVariant}>
                  {tx('Tap image to check legibility before review.')}
                </T>
              </View>
              {!readOnly ? (
                <Pressable
                  onPress={() => {
                    setDraftUri(undefined);
                    onRemovePhoto(spec.id);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={tx('Remove {{title}} photo', { title: tx(spec.title) })}
                  style={({ pressed }) => [styles.iconDangerBtn, pressed && styles.pressed]}>
                  <Trash2 size={16} color={dark ? '#FCA5A5' : colors.bad} />
                </Pressable>
              ) : null}
            </View>
          ) : (
            <View style={styles.emptyUploadHint}>
              <Upload size={18} color={md3.primary} />
              <T size={12.5} color={md3.onSurfaceVariant} style={styles.fill}>
                {tx('Attach a well-lit photo with all four corners and numbers visible.')}
              </T>
            </View>
          )}

          {!readOnly ? (
            <>
              <Row gap={8}>
                <Pressable
                  onPress={() => {
                    if (isServer) {
                      void pickServerPhoto(
                        'camera',
                        spec.id,
                        att => {
                          setDraftUri(att.uri);
                          setDraftAttachment(att);
                        },
                        msg => notify(tx(msg)),
                      );
                    } else {
                      pickPhoto('camera', setDraftUri);
                    }
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={tx('Camera for {{title}}', { title: tx(spec.title) })}
                  style={({ pressed }) => [styles.uploadBtn, pressed && styles.pressed]}>
                  <Camera size={16} color={md3.primary} strokeWidth={2.1} />
                  <T size={13} weight={600} color={md3.primary}>
                    {tx('Camera')}
                  </T>
                </Pressable>
                <Pressable
                  onPress={() => {
                    if (isServer) {
                      void pickServerPhoto(
                        'gallery',
                        spec.id,
                        att => {
                          setDraftUri(att.uri);
                          setDraftAttachment(att);
                        },
                        msg => notify(tx(msg)),
                      );
                    } else {
                      pickPhoto('gallery', setDraftUri);
                    }
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={tx('Gallery for {{title}}', { title: tx(spec.title) })}
                  style={({ pressed }) => [styles.uploadBtn, pressed && styles.pressed]}>
                  <Upload size={16} color={md3.primary} strokeWidth={2.1} />
                  <T size={13} weight={600} color={md3.primary}>
                    {tx('Gallery')}
                  </T>
                </Pressable>
              </Row>

              {isServer && item.requiresNumber !== false ? (
                <View style={styles.dateWrap}>
                  <T size={12.5} weight={600} color={md3.onSurfaceVariant}>
                    {tx('Document / licence number')}
                  </T>
                  <TextInput
                    value={draftNumber}
                    onChangeText={setDraftNumber}
                    placeholder={tx('e.g. GJ-123456')}
                    placeholderTextColor={md3.outline}
                    accessibilityLabel={tx('{{title}} number', { title: tx(spec.title) })}
                    style={styles.dateInput}
                  />
                </View>
              ) : null}

              {spec.expires ? (
                <View style={styles.dateWrap}>
                  <T size={12.5} weight={600} color={md3.onSurfaceVariant}>
                    {tx('Valid until (DD/MM/YYYY)')}
                  </T>
                  <TextInput
                    value={draftDate}
                    onChangeText={handleDateChange}
                    placeholder="DD/MM/YYYY"
                    placeholderTextColor={md3.outline}
                    keyboardType="number-pad"
                    accessibilityLabel={tx('{{title}} valid until', { title: tx(spec.title) })}
                    maxLength={10}
                    style={[styles.dateInput, dateErr ? styles.dateInputError : null]}
                  />
                  {dateErr ? (
                    <T size={12} color={colors.bad} accessibilityLiveRegion="polite">
                      {dateErr}
                    </T>
                  ) : null}
                </View>
              ) : null}

              <Pressable
                disabled={!canSubmit}
                onPress={handleSave}
                accessibilityRole="button"
                accessibilityState={{ disabled: !canSubmit }}
                style={({ pressed }) => [
                  styles.saveBtn,
                  !canSubmit && styles.btnDisabled,
                  pressed && styles.pressed,
                ]}>
                <T size={13.5} weight={700} color={md3.onPrimary}>
                  {busy
                    ? tx('Uploading...')
                    : status === 'rejected' || status === 'expired'
                    ? tx('Save & resubmit for review')
                    : tx('Save & submit for review')}
                </T>
              </Pressable>
            </>
          ) : (
            <Row gap={8} style={styles.roleReadOnlyNote}>
              <Lock size={14} color={md3.onSurfaceVariant} />
              <T size={12} color={md3.onSurfaceVariant} style={styles.fill}>
                {tx('Only the owner can replace licences or edit expiry dates.')}
              </T>
            </Row>
          )}
        </View>
      ) : null}
    </View>
  );
});

// ---------------------------------------------------------------- Main Compliance Screen

export function Compliance() {
  const { state, set } = useStore();
  const tx = useTx();
  const insets = useSafeAreaInsets();
  const canGoBack = useCanGoBack();
  const winClass = useWindowClass();
  const isExpanded = winClass === 'expanded';
  const dark = isDark();
  const showNav = state.verified && !!state.business && winClass !== 'compact';
  const wrapStyle = winClass !== 'compact' ? styles.deskWrap : styles.fullW;
  const isServer = isMobileApiConfigured() && !!state.authToken;
  const token = state.authToken;

  const isOwner = (state.role ?? 'owner') === 'owner';
  const [serverOrgId, setServerOrgId] = useState(state.organizationId ?? '');
  const [serverEnrolledIds, setServerEnrolledIds] = useState<CategoryId[] | null>(null);
  const [serverDocs, setServerDocs] = useState<ServerDocRow[]>([]);
  const [serverRulesByCat, setServerRulesByCat] = useState<Partial<Record<CategoryId, DynamicServiceDocDef[]>>>({});
  const [localPreviews, setLocalPreviews] = useState<Record<string, string>>({});
  const [busyDocId, setBusyDocId] = useState<string | null>(null);

  const orgIdRef = React.useRef(state.organizationId ?? '');
  const selectedCatsRef = React.useRef(state.selectedCategories ?? []);
  orgIdRef.current = state.organizationId || serverOrgId || orgIdRef.current;
  selectedCatsRef.current = state.selectedCategories ?? [];

  const loadServerCompliance = React.useCallback(async () => {
    if (!isServer || !token) return;
    try {
      let resolvedOrgId = orgIdRef.current;
      if (!resolvedOrgId) {
        const orgsRes = await fetchPartnerOrgsApi(token);
        resolvedOrgId = orgsRes.items[0]?.id ?? '';
        if (resolvedOrgId) {
          orgIdRef.current = resolvedOrgId;
          setServerOrgId(resolvedOrgId);
          set(s => (s.organizationId === resolvedOrgId ? {} : { organizationId: resolvedOrgId }));
        }
      }
      if (!resolvedOrgId) {
        setServerEnrolledIds([]);
        return;
      }

      const [docsRes, enrRes] = await Promise.all([
        fetchOrgDocumentsApi(token, resolvedOrgId),
        fetchOrgEnrollmentsApi(token, resolvedOrgId).catch(() => null),
      ]);
      setServerDocs([...docsRes.items]);

      const enrolledIds = enrRes
        ? enrolledCategoryIds(enrRes.items)
        : selectedCatsRef.current;
      setServerEnrolledIds(enrolledIds);
      if (enrRes) {
        set(s => {
          const same =
            s.selectedCategories.length === enrolledIds.length &&
            s.selectedCategories.every((x, i) => x === enrolledIds[i]);
          if (same) return {};
          return {
            selectedCategories: enrolledIds,
            category: enrolledIds.includes(s.category as CategoryId) ? s.category : enrolledIds[0],
          };
        });
      }

      const backendCats = enrolledIds.map(toBackendCategory);
      if (backendCats.length > 0) {
        const rulesRes = await fetchServiceDocumentRulesApi(backendCats);
        const byCat: Partial<Record<CategoryId, DynamicServiceDocDef[]>> = {};
        for (const item of rulesRes.items) {
          const fid = toFrontendCategoryId(item.category);
          if (fid) byCat[fid] = item.documents;
        }
        setServerRulesByCat(byCat);
      } else {
        setServerRulesByCat({});
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : tx('Could not load documents'));
    }
  }, [isServer, token, set, tx]);

  useFocusEffect(
    useCallback(() => {
      void loadServerCompliance();
    }, [loadServerCompliance]),
  );

  const selectedIds = useMemo(() => {
    if (isServer && serverEnrolledIds !== null) return serverEnrolledIds;
    return Array.from(
      new Set([...(state.selectedCategories ?? []), ...(state.category ? [state.category] : [])]),
    );
  }, [isServer, serverEnrolledIds, state.selectedCategories, state.category]);

  const [viewedId, setViewedId] = useState<CategoryId | undefined>(state.category ?? selectedIds[0]);
  const [filter, setFilter] = useState<ComplianceFilterId>('all');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [previewImage, setPreviewImage] = useState<{ uri: string; title: string } | null>(null);

  const activeId =
    viewedId && selectedIds.includes(viewedId) ? viewedId : (state.category && selectedIds.includes(state.category) ? state.category : selectedIds[0]);

  // Build server-backed specs, docs, and review statuses in the exact shape Compliance UI uses.
  const serverModel = useMemo(() => {
    if (!isServer) return null;
    const specsByCat: Partial<Record<CategoryId, RuleSpecOverride[]>> = {};
    const docsMap: Record<string, Doc> = {};
    const reviewsMap: Record<string, DocReview> = {};
    const submittedNoFileIds = new Set<string>();
    const baseUrl = getMobileApiBase();

    for (const cid of selectedIds) {
      const defs = serverRulesByCat[cid];
      if (!defs) continue;
      specsByCat[cid] = defs.map(def => {
        const sub = findSubmittedDoc(def, serverDocs);
        const previewUri = localPreviews[def.key] ?? (sub?.attachmentId ? `${baseUrl}/api/v1/attachments/${sub.attachmentId}/download` : undefined);
        if (sub && !previewUri) {
          submittedNoFileIds.add(def.key);
        }
        if (sub || previewUri) {
          docsMap[def.key] = {
            uri: previewUri,
            expires: sub?.expiryDate ?? undefined,
          };
        }
        if (sub) {
          reviewsMap[def.key] = {
            status:
              sub.reviewStatus === 'approved'
                ? 'approved'
                : sub.reviewStatus === 'rejected' || sub.reviewStatus === 'changes_requested'
                ? 'rejected'
                : 'pending',
            reason: sub.reviewNotes || undefined,
          };
        }
        return {
          id: def.key,
          title: def.label,
          expires: def.requiresExpiry,
          shared: def.key === 'pan_card' || def.key === 'government_id' || def.key === 'clinic_address_proof' || def.key === 'gst_certificate' || selectedIds.filter(otherId => serverRulesByCat[otherId]?.some(d => d.key === def.key)).length > 1,
          requiresNumber: def.requiresNumber,
          required: def.required,
          description: def.description,
        };
      });
    }
    return { specsByCat, docsMap, reviewsMap, submittedNoFileIds };
  }, [isServer, selectedIds, serverRulesByCat, serverDocs, localPreviews]);

  const activeDocs = isServer && serverModel ? serverModel.docsMap : state.docs;
  const activeReviews = isServer && serverModel ? serverModel.reviewsMap : state.docReviews;

  const overall = useMemo(
    () =>
      overallCompliance(
        selectedIds,
        activeDocs,
        activeReviews,
        undefined,
        serverModel?.specsByCat,
        serverModel?.submittedNoFileIds,
      ),
    [selectedIds, activeDocs, activeReviews, serverModel],
  );

  const currentEval = useMemo(
    () =>
      activeId
        ? evaluateCategoryDocs(
            activeId,
            activeDocs,
            activeReviews,
            undefined,
            serverModel?.specsByCat[activeId],
            serverModel?.submittedNoFileIds,
          )
        : undefined,
    [activeId, activeDocs, activeReviews, serverModel],
  );

  const staffSum = useMemo(() => staffComplianceSummary(state.staff), [state.staff]);
  const fleetSum = useMemo(() => fleetComplianceSummary(state.vehicles), [state.vehicles]);
  const showFleetRow =
    selectedIds.includes('ambulance') || selectedIds.includes('hearse') || state.category === 'ambulance' || state.category === 'hearse';

  const remindersOn = state.notifications?.expiryReminders !== false;

  const handleBack = useCallback(() => router.back(), []);

  const handleToggleDoc = useCallback(
    (id: string) => {
      setExpandedIds(prev => {
        const evalItem = currentEval?.items.find(x => x.spec.id === id);
        const defaultOpen = evalItem ? STATUS_META[evalItem.status].actionNeeded : false;
        const currentlyOpen = prev[id] !== undefined ? prev[id]! : defaultOpen;
        return { ...prev, [id]: !currentlyOpen };
      });
    },
    [currentEval],
  );

  const handleSaveDoc = useCallback(
    async (
      id: string,
      nextUri: string | undefined,
      nextExpires: string | undefined,
      extra?: { attachment?: PickedAttachment; docNumber?: string },
    ) => {
      if (!isServer) {
        set(s => ({
          docs: {
            ...s.docs,
            [id]: { ...(s.docs[id] ?? {}), uri: nextUri, expires: nextExpires },
          },
          // Always reset review state so a re-uploaded rejected/expired doc moves back to Under review!
          docReviews: {
            ...(s.docReviews ?? {}),
            [id]: { status: 'pending' },
          },
        }));
        notify(tx('Submitted for verification'));
        return;
      }

      const activeOrgId = orgIdRef.current;
      if (!token || !activeOrgId) {
        notify(tx('Create your business organization first.'));
        return;
      }

      setBusyDocId(id);
      try {
        await submitServerProviderDoc(token, activeOrgId, id, {
          attachment: extra?.attachment,
          docNumber: extra?.docNumber,
          expiryDate: nextExpires,
        });
        if (extra?.attachment?.uri) {
          setLocalPreviews(prev => ({ ...prev, [id]: extra.attachment!.uri }));
        }
        notify(tx('Submitted for verification'));
        await loadServerCompliance();
      } catch (err) {
        notify(err instanceof Error ? err.message : tx('Document upload failed'));
      } finally {
        setBusyDocId(null);
      }
    },
    [isServer, token, set, loadServerCompliance, tx],
  );

  const handleRemovePhoto = useCallback(
    (id: string) => {
      set(s => ({
        docs: {
          ...s.docs,
          [id]: { ...(s.docs[id] ?? {}), uri: undefined },
        },
      }));
    },
    [set],
  );

  if (!currentEval) {
    return (
      <View style={styles.page}>
        <PageBar />
        <View style={[styles.topBar, { paddingTop: Math.max(insets.top, 10) + 4 }]}>
          <View style={wrapStyle}>
            <Row gap={10} style={styles.topRow}>
              {canGoBack ? (
                <Pressable onPress={handleBack} accessibilityRole="button" accessibilityLabel={tx('Back')} style={styles.backBtn}>
                  <ArrowLeft size={21} color={md3.onSurface} strokeWidth={2.1} />
                </Pressable>
              ) : null}
              <T size={22} weight={700} color={md3.onSurface} accessibilityRole="header">
                {tx('Licences & verification')}
              </T>
            </Row>
          </View>
        </View>
        <View style={styles.emptyWrap}>
          <View style={styles.emptyCard}>
            <ShieldCheck size={36} color={md3.primary} strokeWidth={1.8} />
            <T size={18} weight={700} color={md3.onSurface}>
              {tx('No services selected yet')}
            </T>
            <T size={13.5} color={md3.onSurfaceVariant} style={styles.center}>
              {tx('Choose the services you provide to see required licences and verification checks.')}
            </T>
            <Pressable
              onPress={() => router.push('/choose-services')}
              accessibilityRole="button"
              style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}>
              <T size={14} weight={700} color={md3.onPrimary}>
                {tx('Choose services')}
              </T>
            </Pressable>
          </View>
        </View>
      </View>
    );
  }

  const { cat, items, counts, hidden, hasBlocker } = currentEval;
  const savedVerify = state.serviceDetails?.[cat.id]?.verification ?? {};
  const vProg = verificationProgress(cat, savedVerify);
  const filteredItems = filterComplianceDocs(items, filter);

  const actionCount = counts.expired + counts.rejected + counts.soon + counts.missing;
  const heroTone = hasBlocker ? 'bad' : counts.soon > 0 || counts.missing > 0 ? 'warn' : 'ok';
  const heroHeadline = hidden
    ? tx('Listing hidden: licence expired')
    : counts.rejected > 0
    ? counts.rejected === 1
      ? tx('1 document rejected — re-upload needed')
      : tx('{{n}} documents rejected — re-upload needed', { n: counts.rejected })
    : counts.soon > 0
    ? counts.soon === 1
      ? tx('1 licence expiring within 30 days')
      : tx('{{n}} licences expiring within 30 days', { n: counts.soon })
    : counts.missing > 0
    ? counts.missing === 1
      ? tx('1 document still needed')
      : tx('{{n}} documents still needed', { n: counts.missing })
    : counts.pending > 0
    ? counts.pending === 1
      ? tx('1 document under review')
      : tx('{{n}} documents under review', { n: counts.pending })
    : tx('All licences are up to date');

  const headerSub =
    overall.totalServices > 1
      ? overall.blockerCount > 0
        ? tx('{{n}} of {{total}} services need urgent renewal', { n: overall.blockerCount, total: overall.totalServices })
        : tx('{{clear}} of {{total}} services clear', { clear: overall.clearCount, total: overall.totalServices })
      : tx(cat.shortTitle);

  // Proportional segmented bar matching exact counts (zero contradiction!)
  const barSegments = [
    { id: 'valid', count: counts.valid, color: colors.good },
    { id: 'pending', count: counts.pending, color: md3.primary },
    { id: 'soon', count: counts.soon, color: hh24Brand.amber },
    { id: 'expired', count: counts.expired + counts.rejected, color: colors.bad },
    { id: 'missing', count: counts.missing, color: md3.outlineVariant },
  ].filter(seg => seg.count > 0);

  const healthHeroCard = (
    <View style={styles.card}>
      <Row gap={12} style={styles.topAlign}>
        <View
          style={[
            styles.heroIconBox,
            {
              backgroundColor:
                heroTone === 'bad' ? colors.redTint : heroTone === 'warn' ? colors.amberTint : colors.greenTint,
            },
          ]}>
          {heroTone === 'bad' ? (
            <AlertTriangle size={22} color={dark ? '#FCA5A5' : colors.bad} strokeWidth={2.2} />
          ) : (
            <ShieldCheck size={22} color={heroTone === 'warn' ? colors.amber : colors.good} strokeWidth={2.2} />
          )}
        </View>
        <View style={styles.fill}>
          <T size={15.5} weight={700} color={md3.onSurface}>
            {heroHeadline}
          </T>
          <T size={12.5} color={md3.onSurfaceVariant}>
            {tx(cat.autoCheckNote)}
          </T>
        </View>
        <View
          style={[
            styles.statusBadge,
            {
              backgroundColor:
                hidden ? colors.redTint : heroTone === 'warn' ? colors.amberTint : colors.greenTint,
            },
          ]}>
          <T
            size={11}
            weight={700}
            color={hidden ? (dark ? '#FCA5A5' : colors.bad) : heroTone === 'warn' ? colors.amber : colors.good}>
            {hidden ? tx('Hidden') : heroTone === 'warn' ? tx('Action') : tx('Active')}
          </T>
        </View>
      </Row>

      {/* Accessible proportional status bar */}
      <View
        style={styles.segTrack}
        accessibilityRole="progressbar"
        accessibilityLabel={tx('{{valid}} of {{total}} licences valid', { valid: counts.valid, total: counts.total })}
        accessibilityValue={{ min: 0, max: counts.total, now: counts.valid }}>
        {barSegments.map(seg => (
          <View key={seg.id} style={[styles.segFill, { flex: seg.count, backgroundColor: seg.color }]} />
        ))}
      </View>

      {/* Interactive Status Filter Counters */}
      <Row gap={8}>
        {[
          { id: 'valid' as const, label: tx('Valid'), val: counts.valid + counts.pending, fg: colors.good },
          { id: 'expiring' as const, label: tx('Expiring'), val: counts.soon, fg: colors.amber },
          { id: 'expired' as const, label: tx('Expired'), val: counts.expired + counts.rejected, fg: colors.bad },
          { id: 'action' as const, label: tx('Needed'), val: counts.missing, fg: md3.onSurface },
        ].map(p => {
          const active = filter === p.id;
          return (
            <Pressable
              key={p.id}
              onPress={() => setFilter(prev => (prev === p.id ? 'all' : p.id))}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              style={({ pressed }) => [styles.counterPill, active && styles.counterPillOn, pressed && styles.pressed]}>
              <T size={16} weight={800} color={p.fg} style={styles.tabular}>
                {String(p.val)}
              </T>
              <T size={11.5} weight={600} color={active ? md3.onPrimaryContainer : md3.onSurfaceVariant}>
                {p.label}
              </T>
            </Pressable>
          );
        })}
      </Row>
    </View>
  );

  const verificationCard = (
    <View style={styles.card}>
      <Row gap={10}>
        <View style={[styles.docIconBox, { backgroundColor: vProg.complete ? colors.greenTint : md3.primaryContainer }]}>
          <ShieldCheck size={18} color={vProg.complete ? colors.good : md3.onPrimaryContainer} strokeWidth={2.2} />
        </View>
        <View style={styles.fill}>
          <T size={15} weight={700} color={md3.onSurface}>
            {tx('{{service}} verification', { service: tx(cat.shortTitle) })}
          </T>
          <T size={12} color={md3.onSurfaceVariant}>
            {tx(cat.verification.authority)}
          </T>
        </View>
        <View
          style={[
            styles.statusBadge,
            { backgroundColor: vProg.complete ? colors.greenTint : colors.amberTint },
          ]}>
          <T size={11} weight={700} color={vProg.complete ? colors.good : colors.amber} style={styles.tabular}>
            {`${vProg.requiredDone}/${vProg.requiredTotal} ${tx('req')}`}
          </T>
        </View>
      </Row>

      <View style={styles.kvList}>
        {cat.verification.fields.map((f, idx) => {
          const val = (savedVerify[f.key] ?? '').trim();
          return (
            <Row key={f.key} gap={8} style={[styles.kvRow, idx > 0 && styles.kvDivider]}>
              <T size={12.5} color={md3.onSurfaceVariant} style={styles.kvKey}>
                {tx(f.label)}
              </T>
              <T
                size={13}
                weight={val ? 600 : 500}
                color={val ? md3.onSurface : f.required ? colors.amber : md3.onSurfaceVariant}
                style={styles.kvVal}>
                {val || (f.required ? tx('Not added') : tx('Optional'))}
              </T>
            </Row>
          );
        })}
      </View>

      {cat.complianceNote ? (
        <Row gap={8} style={styles.regNote}>
          <Info size={15} color={md3.onPrimaryContainer} />
          <T size={12} color={md3.onPrimaryContainer} style={styles.fill}>
            {tx(cat.complianceNote)}
          </T>
        </Row>
      ) : null}

      {isOwner ? (
        <Pressable
          onPress={() => router.push({ pathname: '/setup/[id]', params: { id: cat.id } })}
          accessibilityRole="button"
          style={({ pressed }) => [styles.outlineBtn, pressed && styles.pressed]}>
          <Pencil size={15} color={md3.primary} strokeWidth={2.2} />
          <T size={13.5} weight={700} color={md3.primary}>
            {tx('Update verification details')}
          </T>
        </Pressable>
      ) : null}
    </View>
  );

  const reminderRow = (
    <Pressable
      onPress={() => router.push('/account')}
      accessibilityRole="button"
      style={({ pressed }) => [styles.reminderCard, pressed && styles.pressed]}>
      <View
        style={[
          styles.docIconBox,
          { backgroundColor: remindersOn ? md3.secondaryContainer : colors.amberTint },
        ]}>
        <Bell size={18} color={remindersOn ? md3.onSecondaryContainer : colors.amber} strokeWidth={2.1} />
      </View>
      <View style={styles.fill}>
        <T size={13.5} weight={700} color={md3.onSurface}>
          {remindersOn ? tx('Expiry reminders are on') : tx('Expiry reminders are off')}
        </T>
        <T size={12} color={md3.onSurfaceVariant}>
          {remindersOn
            ? tx('Alerts arrive 30, 15 and 7 days before expiry.')
            : tx('Tap to turn on reminders in Account settings.')}
        </T>
      </View>
      <ChevronRight size={17} color={md3.onSurfaceVariant} />
    </Pressable>
  );

  const relatedHubCard = (
    <View style={styles.card}>
      <T size={14.5} weight={700} color={md3.onSurface}>
        {tx('Related compliance')}
      </T>
      <Pressable
        onPress={() => router.push('/staff')}
        accessibilityRole="button"
        style={({ pressed }) => [styles.hubRow, pressed && styles.rowPressed]}>
        <View style={styles.hubIconBox}>
          <Users size={17} color={md3.onSecondaryContainer} strokeWidth={2.1} />
        </View>
        <View style={styles.fill}>
          <T size={13.5} weight={600} color={md3.onSurface}>
            {tx('Staff KYC documents')}
          </T>
          <T size={12} color={md3.onSurfaceVariant} style={styles.tabular}>
            {staffSum.total > 0
              ? staffSum.incomplete > 0
                ? tx('{{n}} of {{total}} staff missing ID/DL', { n: staffSum.incomplete, total: staffSum.total })
                : tx('All {{total}} staff verified', { total: staffSum.total })
              : tx('No staff added yet')}
          </T>
        </View>
        <ChevronRight size={17} color={md3.onSurfaceVariant} />
      </Pressable>
      {showFleetRow ? (
        <Pressable
          onPress={() => router.push('/fleet')}
          accessibilityRole="button"
          style={({ pressed }) => [styles.hubRow, styles.kvDivider, pressed && styles.rowPressed]}>
          <View style={styles.hubIconBox}>
            <Truck size={17} color={md3.onSecondaryContainer} strokeWidth={2.1} />
          </View>
          <View style={styles.fill}>
            <T size={13.5} weight={600} color={md3.onSurface}>
              {tx('Vehicle RC, permit & PUC')}
            </T>
            <T size={12} color={md3.onSurfaceVariant} style={styles.tabular}>
              {fleetSum.total > 0
                ? fleetSum.issues > 0
                  ? tx('{{n}} of {{total}} vehicles need docs', { n: fleetSum.issues, total: fleetSum.total })
                  : tx('All {{total}} vehicles compliant', { total: fleetSum.total })
                : tx('No vehicles added yet')}
            </T>
          </View>
          <ChevronRight size={17} color={md3.onSurfaceVariant} />
        </Pressable>
      ) : null}
    </View>
  );

  const checklistSection = (
    <View style={styles.stack}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
        {[
          { id: 'all' as const, label: tx('All'), count: counts.total },
          { id: 'action' as const, label: tx('Action needed'), count: actionCount },
          { id: 'expiring' as const, label: tx('Expiring'), count: counts.soon },
          { id: 'expired' as const, label: tx('Expired / rejected'), count: counts.expired + counts.rejected },
          { id: 'valid' as const, label: tx('Valid'), count: counts.valid + counts.pending },
        ].map(chip => {
          const active = filter === chip.id;
          return (
            <Pressable
              key={chip.id}
              onPress={() => setFilter(chip.id)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              style={({ pressed }) => [styles.filterChip, active && styles.filterChipOn, pressed && styles.pressed]}>
              <T size={12.5} weight={active ? 700 : 500} color={active ? md3.onSecondaryContainer : md3.onSurface}>
                {`${chip.label} (${chip.count})`}
              </T>
            </Pressable>
          );
        })}
      </ScrollView>

      {filteredItems.length > 0 ? (
        filteredItems.map(item => {
          const defaultOpen = STATUS_META[item.status].actionNeeded;
          const expanded =
            expandedIds[item.spec.id] !== undefined ? expandedIds[item.spec.id]! : defaultOpen;
          return (
            <ComplianceDocItem
              key={`${cat.id}-${item.spec.id}`}
              item={item}
              expanded={expanded}
              readOnly={!isOwner}
              isServer={isServer}
              busy={busyDocId === item.spec.id}
              onToggle={handleToggleDoc}
              onSave={(id, nextUri, nextExpires, extra) => void handleSaveDoc(id, nextUri, nextExpires, extra)}
              onRemovePhoto={handleRemovePhoto}
              onPreview={(uri, title) => setPreviewImage({ uri, title })}
            />
          );
        })
      ) : (
        <View style={styles.emptyCard}>
          <ShieldCheck size={30} color={colors.good} strokeWidth={1.8} />
          <T size={15.5} weight={700} color={md3.onSurface}>
            {tx('Nothing in this filter')}
          </T>
          <Pressable
            onPress={() => setFilter('all')}
            accessibilityRole="button"
            style={({ pressed }) => [styles.outlineBtn, pressed && styles.pressed]}>
            <T size={13} weight={700} color={md3.primary}>
              {tx('Show all documents')}
            </T>
          </Pressable>
        </View>
      )}
    </View>
  );

  const page = (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.page}>
      <PageBar />

      <View style={[styles.topBar, { paddingTop: Math.max(insets.top, 10) + 4 }]}>
        <View style={wrapStyle}>
          <Row gap={10} style={styles.topRow}>
            {canGoBack ? (
              <Pressable
                onPress={handleBack}
                accessibilityRole="button"
                accessibilityLabel={tx('Back')}
                style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]}>
                <ArrowLeft size={21} color={md3.onSurface} strokeWidth={2.1} />
              </Pressable>
            ) : null}
            <View style={styles.fill}>
              <T size={22} weight={700} color={md3.onSurface} accessibilityRole="header" numberOfLines={1}>
                {tx('Licences & verification')}
              </T>
              <T size={12} color={md3.onSurfaceVariant} numberOfLines={1}>
                {headerSub}
              </T>
            </View>
          </Row>

          {/* Multi-service switcher pills WITH live status dots */}
          {overall.perService.length > 1 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.serviceStrip}>
              {overall.perService.map(srv => {
                const active = srv.id === cat.id;
                const dotColor =
                  srv.dotTone === 'bad'
                    ? colors.bad
                    : srv.dotTone === 'warn'
                    ? hh24Brand.amber
                    : colors.good;
                return (
                  <Pressable
                    key={srv.id}
                    onPress={() => {
                      setViewedId(srv.id);
                      setFilter('all');
                    }}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: active }}
                    style={({ pressed }) => [
                      styles.servicePill,
                      active && styles.servicePillOn,
                      pressed && styles.pressed,
                    ]}>
                    <View style={[styles.serviceDot, { backgroundColor: dotColor }]} />
                    <T size={13} weight={active ? 700 : 500} color={active ? md3.onPrimaryContainer : md3.onSurface}>
                      {tx(categories[srv.id].shortTitle)}
                    </T>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : null}
        </View>
      </View>

      <ScrollView
        style={styles.fill}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, 24) + 16 },
        ]}
        showsVerticalScrollIndicator={false}>
        <View style={[wrapStyle, styles.stack]}>
          {!isOwner ? (
            <Pressable
              onPress={() => router.push('/branches')}
              accessibilityRole="button"
              style={({ pressed }) => [styles.roleBanner, pressed && styles.pressed]}>
              <Lock size={15} color={md3.onSurfaceVariant} />
              <T size={12.5} color={md3.onSurfaceVariant} style={styles.fill}>
                {tx('View-only for managers. Only the owner can replace licences or PAN.')}
              </T>
              <T size={12} weight={700} color={md3.primary}>
                {tx('Roles')}
              </T>
            </Pressable>
          ) : null}

          {isExpanded ? (
            <View style={styles.twoCol}>
              <View style={styles.sideCol}>
                {healthHeroCard}
                {reminderRow}
                {verificationCard}
                {relatedHubCard}
              </View>
              <View style={styles.mainCol}>{checklistSection}</View>
            </View>
          ) : (
            <View style={styles.stack}>
              {healthHeroCard}
              {checklistSection}
              {reminderRow}
              {verificationCard}
              {relatedHubCard}
            </View>
          )}
        </View>
      </ScrollView>

      {/* Full-Screen Document Legibility Preview Modal */}
      <Modal
        visible={!!previewImage}
        transparent
        animationType="fade"
        onRequestClose={() => setPreviewImage(null)}>
        <View style={styles.viewerBackdrop}>
          <Row style={[styles.viewerTop, { paddingTop: Math.max(insets.top, 16) }]}>
            <T size={15} weight={700} color={colors.white} style={styles.fill} numberOfLines={1}>
              {previewImage?.title ?? tx('Document preview')}
            </T>
            <Pressable
              onPress={() => setPreviewImage(null)}
              accessibilityRole="button"
              accessibilityLabel={tx('Close preview')}
              style={styles.viewerClose}>
              <X size={20} color={colors.white} />
            </Pressable>
          </Row>
          {previewImage ? (
            <Image source={{ uri: previewImage.uri }} style={styles.viewerImg} resizeMode="contain" />
          ) : null}
          <Row style={[styles.viewerBottom, { paddingBottom: Math.max(insets.bottom, 20) }]}>
            <Pressable
              onPress={() => setPreviewImage(null)}
              accessibilityRole="button"
              style={styles.viewerDoneBtn}>
              <T size={14} weight={700} color={md3.onSurface}>
                {tx('Done')}
              </T>
            </Pressable>
          </Row>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );

  if (!showNav) {
    return page;
  }
  return (
    <View style={styles.deskShell}>
      {winClass === 'expanded' ? <PartnerSidebar /> : <PartnerNavRail />}
      <View style={styles.fill}>{page}</View>
    </View>
  );
}

const styles = themed(() => ({
  fill: { flex: 1, minWidth: 0 },
  fullW: { width: '100%' },
  tabular: { fontVariant: ['tabular-nums'] },
  center: { textAlign: 'center' },
  topAlign: { alignItems: 'flex-start' },
  pressed: { opacity: 0.82, transform: [{ scale: 0.985 }] },
  rowPressed: { backgroundColor: md3.surfaceContainerLow },
  btnDisabled: { opacity: 0.4 },
  deskShell: { flex: 1, flexDirection: 'row', backgroundColor: md3.surface },
  deskWrap: { width: '100%', maxWidth: md3Breakpoints.maxContentWidth, alignSelf: 'center' },
  page: { flex: 1, backgroundColor: md3.surface },

  topBar: {
    backgroundColor: md3.surfaceContainerLowest,
    borderBottomWidth: 1,
    borderBottomColor: md3.outlineVariant,
    paddingHorizontal: md3Space.md,
    paddingBottom: 10,
  },
  topRow: { alignItems: 'center', minHeight: 50 },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: -8,
  },
  serviceStrip: { gap: 8, paddingTop: 6, paddingBottom: 2 },
  servicePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 36,
    paddingHorizontal: 13,
    borderRadius: md3Shape.full,
    borderWidth: 1,
    borderColor: md3.outlineVariant,
    backgroundColor: md3.surfaceContainerLowest,
  },
  servicePillOn: {
    borderColor: md3.primary,
    backgroundColor: md3.primaryContainer,
  },
  serviceDot: { width: 8, height: 8, borderRadius: 4 },

  scrollContent: { paddingHorizontal: md3Space.md, paddingTop: md3Space.md },
  stack: { gap: 14 },
  twoCol: { flexDirection: 'row', gap: 14, alignItems: 'flex-start' },
  sideCol: { flex: 0.95, minWidth: 280, maxWidth: 380, gap: 14 },
  mainCol: { flex: 1.45, minWidth: 0, gap: 14 },

  roleBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: md3.surfaceContainerLow,
    borderRadius: md3Shape.medium,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },

  card: {
    backgroundColor: md3.surfaceContainerLowest,
    borderRadius: md3Shape.large,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: md3.outlineVariant,
    padding: md3Space.md,
    gap: 12,
  },
  heroIconBox: {
    width: 44,
    height: 44,
    borderRadius: md3Shape.medium,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: md3Shape.full,
  },
  segTrack: {
    flexDirection: 'row',
    height: 8,
    borderRadius: md3Shape.full,
    overflow: 'hidden',
    backgroundColor: md3.surfaceContainerHighest,
    gap: 2,
  },
  segFill: { height: '100%' },
  counterPill: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 9,
    borderRadius: md3Shape.medium,
    backgroundColor: md3.surfaceContainerLow,
    borderWidth: 1,
    borderColor: 'transparent',
    gap: 1,
  },
  counterPillOn: {
    backgroundColor: md3.primaryContainer,
    borderColor: md3.primary,
  },

  chipRow: { gap: 8, paddingVertical: 2 },
  filterChip: {
    minHeight: 36,
    paddingHorizontal: 13,
    borderRadius: md3Shape.full,
    borderWidth: 1,
    borderColor: md3.outlineVariant,
    backgroundColor: md3.surfaceContainerLowest,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterChipOn: {
    backgroundColor: md3.secondaryContainer,
    borderColor: md3.secondaryContainer,
  },

  // Document checklist card
  docCard: {
    backgroundColor: md3.surfaceContainerLowest,
    borderRadius: md3Shape.large,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: md3.outlineVariant,
    overflow: 'hidden',
  },
  docCardUrgent: { borderColor: colors.bad },
  docHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    padding: 14,
  },
  docIconBox: {
    width: 38,
    height: 38,
    borderRadius: md3Shape.medium,
    alignItems: 'center',
    justifyContent: 'center',
  },
  docMetaRow: { marginTop: 1 },
  docTagsRow: { flexWrap: 'wrap', marginTop: 4 },
  microChip: {
    backgroundColor: md3.surfaceContainerLow,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: md3Shape.full,
  },
  docBody: {
    borderTopWidth: 1,
    borderTopColor: md3.outlineVariant,
    backgroundColor: md3.surfaceContainerLow,
    padding: 14,
    gap: 12,
  },
  rejectBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.redTint,
    borderRadius: md3Shape.medium,
    padding: 10,
  },
  pendingBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: md3.primaryContainer,
    borderRadius: md3Shape.medium,
    padding: 10,
  },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: md3.surfaceContainerLowest,
    borderRadius: md3Shape.medium,
    padding: 10,
  },
  thumbImg: {
    width: 64,
    height: 64,
    borderRadius: md3Shape.small,
    backgroundColor: md3.surfaceContainerHighest,
  },
  iconDangerBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.redTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyUploadHint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: md3Shape.medium,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: md3.outline,
    backgroundColor: md3.surfaceContainerLowest,
    padding: 12,
  },
  uploadBtn: {
    flex: 1,
    minHeight: 44,
    flexDirection: 'row',
    gap: 6,
    borderRadius: md3Shape.full,
    borderWidth: 1,
    borderColor: md3.outlineVariant,
    backgroundColor: md3.surfaceContainerLowest,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateWrap: { gap: 5 },
  dateInput: {
    minHeight: 46,
    borderRadius: md3Shape.medium,
    borderWidth: 1,
    borderColor: md3.outlineVariant,
    backgroundColor: md3.surfaceContainerLowest,
    paddingHorizontal: 12,
    fontFamily: font[500],
    fontSize: 15,
    color: md3.onSurface,
  },
  dateInputError: { borderColor: colors.bad },
  saveBtn: {
    minHeight: 46,
    borderRadius: md3Shape.full,
    backgroundColor: md3.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  roleReadOnlyNote: { alignItems: 'center' },

  // Verification card
  kvList: { marginHorizontal: -4 },
  kvRow: { paddingVertical: 8, paddingHorizontal: 4, alignItems: 'flex-start' },
  kvDivider: { borderTopWidth: 1, borderTopColor: md3.outlineVariant },
  kvKey: { flex: 1 },
  kvVal: { flex: 1.05, textAlign: 'right' },
  regNote: {
    backgroundColor: md3.primaryContainer,
    borderRadius: md3Shape.medium,
    padding: 10,
    alignItems: 'flex-start',
  },
  outlineBtn: {
    minHeight: 42,
    flexDirection: 'row',
    gap: 7,
    borderRadius: md3Shape.full,
    borderWidth: 1,
    borderColor: md3.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },

  // Reminder & related hub
  reminderCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    backgroundColor: md3.surfaceContainerLowest,
    borderRadius: md3Shape.large,
    borderWidth: 1,
    borderColor: md3.outlineVariant,
    padding: 14,
  },
  hubRow: { flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 10 },
  hubIconBox: {
    width: 36,
    height: 36,
    borderRadius: md3Shape.medium,
    backgroundColor: md3.secondaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Empty state
  emptyWrap: { flex: 1, justifyContent: 'center', padding: md3Space.lg },
  emptyCard: {
    backgroundColor: md3.surfaceContainerLowest,
    borderRadius: md3Shape.large,
    borderWidth: 1,
    borderColor: md3.outlineVariant,
    padding: md3Space.xl,
    alignItems: 'center',
    gap: 10,
  },
  primaryBtn: {
    minHeight: 46,
    borderRadius: md3Shape.full,
    backgroundColor: md3.primary,
    paddingHorizontal: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Viewer modal
  viewerBackdrop: { flex: 1, backgroundColor: '#000000' },
  viewerTop: { paddingHorizontal: 16, paddingBottom: 12, alignItems: 'center' },
  viewerClose: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewerImg: { flex: 1, width: '100%' },
  viewerBottom: { paddingHorizontal: 16, justifyContent: 'center' },
  viewerDoneBtn: {
    minHeight: 46,
    minWidth: 140,
    borderRadius: md3Shape.full,
    backgroundColor: md3.surfaceContainerLowest,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
}));
