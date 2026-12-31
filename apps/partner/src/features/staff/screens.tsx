import React, { memo, useCallback, useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  TextInput,
  View,
  type ListRenderItemInfo,
} from 'react-native';
import { router, useCanGoBack } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTx } from '@shared/i18n';
import { colors, font, isDark, themed } from '@shared/theme';
import { serviceImages } from '@shared/images';
import { Row, T, Toggle } from '@shared/components/ui';
import { PageBar } from '@shared/components/PageBar';
import { Face } from '@shared/components/blocks';
import { notify } from '@shared/components/Toast';
import {
  createOrgBranchApi,
  createProviderOrgApi,
  fetchOrgBranchesApi,
  fetchOrgRidersApi,
  fetchPartnerOrgsApi,
  isMobileApiConfigured,
  MobileApiError,
  provisionRiderApi,
  updatePartnerRiderApi,
} from '@core/api';
import { pickPhoto } from '@core/kit';
import { maskDate, parseDate } from '@core/rules';
import {
  ArrowLeft,
  Camera,
  Check,
  CheckCircle2,
  CircleAlert,
  Clock,
  Eye,
  EyeOff,
  FileCheck,
  KeyRound,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Share as ShareIcon,
  ShieldCheck,
  Star,
  Trash2,
  Truck,
  Upload,
  Users,
  X,
} from '../../components/icons';
import { M3LinearProgress, M3TextField } from '../../components/MD3';
import {
  PartnerNavRail,
  PartnerSidebar,
  useIsDesktop,
  useWindowClass,
} from '../../components/PartnerUI';
import { hh24Brand, md3, md3Breakpoints, md3Shape, md3Space } from '../../theme/md3';
import { categories, type CategoryId, type Person, type StaffRole } from '../../categories/registry';
import { useStore } from '../../lib/store';

const DEFAULT_ROLES: StaffRole[] = [
  'Delivery rider',
  'Phlebotomist',
  'Driver',
  'Paramedic',
  'Desk staff',
];

const defaultRoleFor: Partial<Record<CategoryId, StaffRole>> = {
  doctor: 'Desk staff',
  pharmacy: 'Delivery rider',
  laboratory: 'Phlebotomist',
  ambulance: 'Driver',
  hearse: 'Driver',
};

type StatusFilter = 'all' | 'available' | 'on_task' | 'off_duty' | 'paused' | 'docs_due';
type DutyStatus = NonNullable<Person['status']>;

function nextDutyStatus(curr: DutyStatus): DutyStatus {
  if (curr === 'available') return 'on_task';
  if (curr === 'on_task') return 'off_duty';
  return 'available';
}

function toTitleCase(input: string): string {
  return input
    .trim()
    .replace(/\s+/g, ' ')
    .split(' ')
    .map(w => (w ? w[0]!.toUpperCase() + w.slice(1).toLowerCase() : ''))
    .join(' ');
}

function formatAadhaar(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 12);
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
}

function buildUniqueLoginId(rawName: string, rawPhone: string, taken: Set<string>): string {
  const first = rawName.trim().toUpperCase().replace(/[^A-Z]/g, '').slice(0, 6) || 'STAFF';
  const digits = rawPhone.replace(/\D/g, '').slice(-2) || String((rawName.length * 17 + 13) % 90 + 10);
  let candidate = `HH-${first}${digits}`;
  let suffix = 1;
  while (taken.has(candidate) && suffix < 99) {
    candidate = `HH-${first}${digits}${suffix}`;
    suffix += 1;
  }
  return candidate;
}

function generateTempPassword(): string {
  const num = Math.floor(10000000 + Math.random() * 90000000);
  return `Hh24@${num}`;
}

function getLoginId(p: Person): string {
  return p.loginId?.trim() || buildUniqueLoginId(p.name, p.phone ?? '', new Set());
}

function isMongoId(id?: string): id is string {
  return !!id && /^[a-f\d]{24}$/i.test(id);
}

function getLoginPassword(p: Person): string {
  return p.loginPassword?.trim() || (isMobileApiConfigured() ? '' : 'Hh24@2026');
}

function isLoginActive(p: Person): boolean {
  return p.loginActive !== false;
}

function hasDl(p: Person): boolean {
  return !!p.dlUri || !!p.docs?.dl;
}

function hasAadhaar(p: Person): boolean {
  return !!p.aadhaarUri || !!p.docs?.aadhaar;
}

function statusMeta(status: DutyStatus, dark: boolean) {
  if (status === 'on_task') {
    return {
      label: 'On task',
      stripe: '#D97706',
      dot: '#F59E0B',
      bg: dark ? '#34240B' : '#FEF3C7',
      fg: dark ? '#FCD34D' : '#92400E',
    };
  }
  if (status === 'off_duty') {
    return {
      label: 'Off duty',
      stripe: dark ? '#52525B' : '#94A3B8',
      dot: dark ? '#71717A' : '#94A3B8',
      bg: dark ? '#1E1E24' : '#EEF2F6',
      fg: dark ? '#A1A1AA' : '#475569',
    };
  }
  return {
    label: 'Available',
    stripe: '#0A7A43',
    dot: '#10B981',
    bg: dark ? '#0D2E20' : '#E6F7EE',
    fg: dark ? '#6EE7B7' : '#0A7A43',
  };
}

function roleIconFor(role: string) {
  const low = role.toLowerCase();
  if (low.includes('rider') || low.includes('driver')) return Truck;
  if (low.includes('paramedic') || low.includes('phlebo') || low.includes('nurse')) return ShieldCheck;
  return Users;
}

const staffKeyExtractor = (item: Person) => item.id;

// ---------------------------------------------------------------- Required Document Upload Card

type DocUploadCardProps = {
  title: string;
  subtitle: string;
  uri?: string;
  dark: boolean;
  onSelect: (uri: string) => void;
  onClear: () => void;
  children?: React.ReactNode;
};

const DocUploadCard = memo(function DocUploadCard({
  title,
  subtitle,
  uri,
  dark,
  onSelect,
  onClear,
  children,
}: DocUploadCardProps) {
  const tx = useTx();
  const uploaded = !!uri;

  return (
    <View
      style={[
        styles.docUploadCard,
        uploaded
          ? dark
            ? styles.docUploadCardDoneDark
            : styles.docUploadCardDone
          : dark
          ? styles.docUploadCardReqDark
          : styles.docUploadCardReq,
      ]}>
      <Row gap={10}>
        <View
          style={[
            styles.docUploadIcon,
            uploaded
              ? dark
                ? styles.docPillOkDark
                : styles.docPillOk
              : dark
              ? styles.docPillWarnDark
              : styles.docPillWarn,
          ]}>
          <FileCheck
            size={18}
            color={uploaded ? (dark ? '#6EE7B7' : '#0A7A43') : dark ? '#FCD34D' : '#92400E'}
            strokeWidth={2.1}
          />
        </View>
        <View style={styles.fill}>
          <T size={13.5} weight={700} color={md3.onSurface}>
            {title}
          </T>
          <T size={11.5} color={md3.onSurfaceVariant}>
            {subtitle}
          </T>
        </View>
        <View
          style={
            uploaded
              ? dark
                ? styles.docPillOkDark
                : styles.docPillOk
              : dark
              ? styles.codBadgeBadDark
              : styles.codBadgeBad
          }>
          <T
            size={10}
            weight={700}
            color={uploaded ? (dark ? '#6EE7B7' : '#0A7A43') : dark ? '#FF8A80' : '#991B1B'}
            maxFontSizeMultiplier={1.1}>
            {uploaded ? tx('Uploaded ✓') : tx('Required')}
          </T>
        </View>
      </Row>

      {uploaded ? (
        <View style={styles.docPreviewRow}>
          <Image
            source={{ uri }}
            style={styles.docThumb}
            resizeMode="cover"
            accessibilityLabel={title}
          />
          <View style={styles.fill}>
            <T size={12.5} weight={700} color={md3.onSurface}>
              {tx('Document photo attached')}
            </T>
            <T size={11} color={md3.onSurfaceVariant}>
              {tx('Use Camera or Gallery to replace.')}
            </T>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={tx('Remove {{doc}} photo', { doc: title })}
            onPress={onClear}
            style={({ pressed }) => [styles.docClearBtn, pressed && styles.pressed]}>
            <X size={15} color={dark ? '#FF8A80' : '#C62828'} strokeWidth={2.3} />
          </Pressable>
        </View>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={tx('Upload {{doc}}', { doc: title })}
          onPress={() => pickPhoto('gallery', onSelect)}
          style={({ pressed }) => [styles.docDropzone, pressed && styles.pressed]}>
          <Upload size={16} color={md3.primary} strokeWidth={2.2} />
          <T size={12.5} weight={600} color={md3.primary}>
            {tx('Tap to attach clear front photo')}
          </T>
        </Pressable>
      )}

      <Row gap={8}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={tx('Camera: {{doc}}', { doc: title })}
          onPress={() => pickPhoto('camera', onSelect)}
          style={({ pressed }) => [styles.docPickBtn, styles.fill, pressed && styles.pressed]}>
          <Camera size={15} color={md3.primary} strokeWidth={2.1} />
          <T size={12.5} weight={700} color={md3.primary}>
            {tx('Camera')}
          </T>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={tx('Gallery: {{doc}}', { doc: title })}
          onPress={() => pickPhoto('gallery', onSelect)}
          style={({ pressed }) => [styles.docPickBtn, styles.fill, pressed && styles.pressed]}>
          <Upload size={15} color={md3.primary} strokeWidth={2.1} />
          <T size={12.5} weight={700} color={md3.primary}>
            {tx('Gallery')}
          </T>
        </Pressable>
      </Row>

      {children}
    </View>
  );
});

// ---------------------------------------------------------------- Memoized Roster Card

type StaffCardProps = {
  person: Person;
  fallbackRole: StaffRole;
  confirmingDelete: boolean;
  revealed: boolean;
  dark: boolean;
  desktop: boolean;
  onCycleStatus: (id: string) => void;
  onToggleReveal: (id: string) => void;
  onCall: (person: Person) => void;
  onShareLogin: (person: Person) => void;
  onEditLogin: (person: Person) => void;
  onAskDelete: (id: string | null) => void;
  onConfirmDelete: (person: Person) => void;
};

const StaffCard = memo(function StaffCard({
  person,
  fallbackRole,
  confirmingDelete,
  revealed,
  dark,
  desktop,
  onCycleStatus,
  onToggleReveal,
  onCall,
  onShareLogin,
  onEditLogin,
  onAskDelete,
  onConfirmDelete,
}: StaffCardProps) {
  const tx = useTx();
  const status: DutyStatus = person.status ?? 'available';
  const meta = statusMeta(status, dark);
  const roleLabel = tx(person.role ?? fallbackRole);
  const dlOk = hasDl(person);
  const aadhaarOk = hasAadhaar(person);
  const policeOk = !!person.docs?.police;
  const activeLogin = isLoginActive(person);
  const loginId = getLoginId(person);
  const loginPassword = getLoginPassword(person);
  const shared = !!person.credentialsShared;

  const handleCycle = useCallback(() => onCycleStatus(person.id), [onCycleStatus, person.id]);
  const handleReveal = useCallback(() => onToggleReveal(person.id), [onToggleReveal, person.id]);
  const handleCall = useCallback(() => onCall(person), [onCall, person]);
  const handleShare = useCallback(() => onShareLogin(person), [onShareLogin, person]);
  const handleEditLogin = useCallback(() => onEditLogin(person), [onEditLogin, person]);
  const handleAsk = useCallback(
    () => onAskDelete(confirmingDelete ? null : person.id),
    [confirmingDelete, onAskDelete, person.id],
  );
  const handleDelete = useCallback(() => onConfirmDelete(person), [onConfirmDelete, person]);

  const docPills = [
    { key: 'dl', label: dlOk ? tx('DL OK') : tx('DL due'), ok: dlOk },
    { key: 'aadhaar', label: aadhaarOk ? tx('Aadhaar OK') : tx('Aadhaar due'), ok: aadhaarOk },
    person.docs?.rc ? { key: 'rc', label: 'RC', ok: true } : null,
    person.docs?.insurance ? { key: 'ins', label: tx('Insurance'), ok: true } : null,
    { key: 'pol', label: policeOk ? tx('Police OK') : tx('Police due'), ok: policeOk },
  ].filter(Boolean) as { key: string; label: string; ok: boolean }[];

  return (
    <View style={[styles.card, dark && styles.cardDark, desktop && styles.cardHalf]}>
      <View
        style={[
          styles.cardStripe,
          { backgroundColor: activeLogin ? meta.stripe : '#C62828' },
        ]}
      />

      <View style={styles.cardBody}>
        <Row gap={12} style={styles.topAlign}>
          <View style={styles.avatarWrap}>
            <Face name={person.name} box={48} round />
            <View
              style={[
                styles.liveDot,
                { backgroundColor: activeLogin ? meta.dot : '#C62828', borderColor: dark ? '#0E0E10' : '#FFFFFF' },
              ]}
            />
          </View>

          <View style={styles.fill}>
            <T size={15.5} weight={700} color={md3.onSurface} numberOfLines={1}>
              {person.name}
            </T>
            <T size={12.5} color={md3.onSurfaceVariant} numberOfLines={2} style={styles.roleLine}>
              {roleLabel}
              {person.phone ? ` · +91 ${person.phone}` : ''}
            </T>
            {person.vehicleReg ? (
              <Row gap={5} style={styles.vehicleRow}>
                <Truck size={12} color={md3.primary} strokeWidth={2.2} />
                <T size={11.5} weight={600} color={md3.primary} style={styles.tabular}>
                  {person.vehicleReg}
                </T>
              </Row>
            ) : null}
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={tx('Status: {{status}}. Tap to switch.', { status: tx(meta.label) })}
            onPress={handleCycle}
            style={({ pressed }) => [
              styles.statusPill,
              { backgroundColor: meta.bg },
              pressed && styles.pressed,
            ]}>
            <View style={[styles.statusMiniDot, { backgroundColor: meta.dot }]} />
            <T size={11.5} weight={700} color={meta.fg} maxFontSizeMultiplier={1.15}>
              {tx(meta.label)}
            </T>
          </Pressable>
        </Row>

        <View style={styles.docPillsRow}>
          {docPills.map(dp => (
            <View
              key={dp.key}
              style={[
                styles.docPill,
                dp.ok
                  ? dark
                    ? styles.docPillOkDark
                    : styles.docPillOk
                  : dark
                  ? styles.docPillWarnDark
                  : styles.docPillWarn,
              ]}>
              {dp.ok ? (
                <Check size={11} color={dark ? '#6EE7B7' : '#0A7A43'} strokeWidth={2.8} />
              ) : (
                <Clock size={11} color={dark ? '#FCD34D' : '#92400E'} strokeWidth={2.4} />
              )}
              <T
                size={11}
                weight={600}
                color={dp.ok ? (dark ? '#6EE7B7' : '#0A7A43') : dark ? '#FCD34D' : '#92400E'}
                maxFontSizeMultiplier={1.15}>
                {dp.label}
              </T>
            </View>
          ))}
        </View>

        <View style={[styles.credBox, !activeLogin && (dark ? styles.credBoxPausedDark : styles.credBoxPaused)]}>
          <Row gap={6}>
            <KeyRound size={14} color={activeLogin ? md3.primary : dark ? '#FF8A80' : '#C62828'} strokeWidth={2.2} />
            <T size={12} weight={700} color={md3.onSurface} style={styles.fill}>
              {tx('Rider app login')}
            </T>
            {!shared && activeLogin ? (
              <View style={dark ? styles.docPillWarnDark : styles.docPillWarn}>
                <T size={10} weight={700} color={dark ? '#FCD34D' : '#92400E'} maxFontSizeMultiplier={1.1}>
                  {tx('Not shared')}
                </T>
              </View>
            ) : null}
            <View
              style={[
                styles.accessPill,
                activeLogin
                  ? dark
                    ? styles.docPillOkDark
                    : styles.docPillOk
                  : dark
                  ? styles.codBadgeBadDark
                  : styles.codBadgeBad,
              ]}>
              <T
                size={10}
                weight={700}
                color={activeLogin ? (dark ? '#6EE7B7' : '#0A7A43') : dark ? '#FF8A80' : '#991B1B'}
                maxFontSizeMultiplier={1.1}>
                {activeLogin ? tx('Active') : tx('Paused')}
              </T>
            </View>
          </Row>

          <Row gap={10} style={styles.credRow}>
            <View style={styles.credCol}>
              <T size={10.5} color={md3.onSurfaceVariant}>
                {tx('Login ID')}
              </T>
              <T selectable size={13.5} weight={700} color={md3.onSurface} style={styles.tabular} numberOfLines={1}>
                {loginId}
              </T>
            </View>
            <View style={styles.credDivider} />
            <View style={styles.credCol}>
              <T size={10.5} color={md3.onSurfaceVariant}>
                {tx('Password')}
              </T>
              <T selectable={revealed && !!loginPassword} size={13.5} weight={700} color={md3.onSurface} style={styles.tabular} numberOfLines={1}>
                {loginPassword ? (revealed ? loginPassword : '••••••••') : tx('Saved on server')}
              </T>
            </View>
            {loginPassword ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={revealed ? tx('Hide password') : tx('Show password')}
                onPress={handleReveal}
                style={({ pressed }) => [styles.eyeBtn, pressed && styles.pressed]}>
                {revealed ? (
                  <EyeOff size={16} color={md3.primary} strokeWidth={2.1} />
                ) : (
                  <Eye size={16} color={md3.onSurfaceVariant} strokeWidth={2.1} />
                )}
              </Pressable>
            ) : null}
          </Row>
        </View>

        <View style={styles.kpiStrip}>
          <View style={styles.kpiCell}>
            <T size={14.5} weight={700} color={md3.onSurface} style={styles.tabular}>
              {String(person.tasksDone ?? 0)}
            </T>
            <T size={11} color={md3.onSurfaceVariant}>
              {tx('Tasks')}
            </T>
          </View>
          <View style={[styles.kpiCell, styles.kpiDivider]}>
            <T size={14.5} weight={700} color={md3.onSurface} style={styles.tabular}>
              {`${person.onTimePct ?? 100}%`}
            </T>
            <T size={11} color={md3.onSurfaceVariant}>
              {tx('On time')}
            </T>
          </View>
          <View style={[styles.kpiCell, styles.kpiDivider]}>
            <Row gap={3}>
              <Star size={12.5} color={hh24Brand.amber} fill={hh24Brand.amber} />
              <T size={14.5} weight={700} color={md3.onSurface} style={styles.tabular}>
                {(person.rating ?? 5).toFixed(1)}
              </T>
            </Row>
            <T size={11} color={md3.onSurfaceVariant}>
              {tx('Rating')}
            </T>
          </View>
        </View>

        {confirmingDelete ? (
          <View style={[styles.confirmRow, dark && styles.confirmRowDark]}>
            <T size={12.5} weight={600} color={dark ? '#FF9A9A' : '#991B1B'} style={styles.fill}>
              {tx('Remove {{name}} & login?', { name: person.name })}
            </T>
            <Pressable
              accessibilityRole="button"
              onPress={handleAsk}
              style={({ pressed }) => [styles.confirmCancelBtn, pressed && styles.pressed]}>
              <T size={12.5} weight={600} color={md3.onSurface}>
                {tx('Keep')}
              </T>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={handleDelete}
              style={({ pressed }) => [styles.confirmDeleteBtn, pressed && styles.pressed]}>
              <T size={12.5} weight={700} color={colors.white}>
                {tx('Remove')}
              </T>
            </Pressable>
          </View>
        ) : (
          <Row gap={8}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={tx('Call {{name}}', { name: person.name })}
              onPress={handleCall}
              style={({ pressed }) => [styles.iconBtnTonal, pressed && styles.pressed]}>
              <Phone size={16} color={md3.primary} strokeWidth={2.2} />
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={tx('Share login')}
              onPress={handleShare}
              style={({ pressed }) => [styles.actionPillPrimary, styles.fill, pressed && styles.pressed]}>
              <ShareIcon size={15} color={md3.onPrimary} strokeWidth={2.2} />
              <T size={13} weight={700} color={md3.onPrimary} numberOfLines={1}>
                {tx('Share')}
              </T>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={tx('Edit login')}
              onPress={handleEditLogin}
              style={({ pressed }) => [styles.actionPillTonal, pressed && styles.pressed]}>
              <Pencil size={14} color={md3.primary} strokeWidth={2.2} />
              <T size={13} weight={700} color={md3.primary}>
                {tx('Edit')}
              </T>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={tx('Remove {{name}}', { name: person.name })}
              onPress={handleAsk}
              style={({ pressed }) => [styles.iconBtnDanger, dark && styles.iconBtnDangerDark, pressed && styles.pressed]}>
              <Trash2 size={16} color={dark ? '#FF8A80' : '#C62828'} strokeWidth={2.1} />
            </Pressable>
          </Row>
        )}
      </View>
    </View>
  );
});

// ---------------------------------------------------------------- Main Screen

export function Staff() {
  const { state, set } = useStore();
  const tx = useTx();
  const insets = useSafeAreaInsets();
  const canGoBack = useCanGoBack();
  const winClass = useWindowClass();
  const desktop = useIsDesktop();
  const dark = isDark();

  const cat = state.category ? categories[state.category] : undefined;
  const fallbackRole: StaffRole = (state.category && defaultRoleFor[state.category]) || 'Delivery rider';
  const showNav = state.verified && !!state.business && winClass !== 'compact';
  const wrapStyle = winClass !== 'compact' ? styles.deskWrap : styles.fullW;
  const partnerName = state.business?.name || 'Happy Health 24 Partner';
  const customRoles = state.customStaffRoles ?? [];
  const allRoles = useMemo(() => [...DEFAULT_ROLES, ...customRoles], [customRoles]);

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});

  // Add Member & Create Login Modal state
  const [sheetOpen, setSheetOpen] = useState(false);
  const [createdMember, setCreatedMember] = useState<Person | null>(null);
  const [createdSecret, setCreatedSecret] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [emergencyContact, setEmergencyContact] = useState('');
  const [vehicleReg, setVehicleReg] = useState('');
  const [role, setRole] = useState<StaffRole>(fallbackRole);
  const [creatingRole, setCreatingRole] = useState(false);
  const [newRoleDraft, setNewRoleDraft] = useState('');
  const [roleError, setRoleError] = useState<string | undefined>(undefined);

  // Required KYC uploads: Driving Licence + Aadhaar Card
  const [dlUri, setDlUri] = useState<string | undefined>(undefined);
  const [dlNumber, setDlNumber] = useState('');
  const [dlExpiry, setDlExpiry] = useState('');
  const [aadhaarUri, setAadhaarUri] = useState<string | undefined>(undefined);
  const [aadhaarNumber, setAadhaarNumber] = useState('');
  const [police, setPolice] = useState(false);

  // Partner-issued Rider app login state
  const [newLoginId, setNewLoginId] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newPassVisible, setNewPassVisible] = useState(true);
  const [loginIdEdited, setLoginIdEdited] = useState(false);

  // Manage Login / Reset Password Modal state
  const [editingPerson, setEditingPerson] = useState<Person | null>(null);
  const [editLoginId, setEditLoginId] = useState('');
  const [editPassword, setEditPassword] = useState('');
  const [editPassVisible, setEditPassVisible] = useState(false);
  const [editActive, setEditActive] = useState(true);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState('');

  const staff = state.staff;

  const ensureOrgId = useCallback(
    async (token: string): Promise<string> => {
      if (isMongoId(state.organizationId)) {
        return state.organizationId;
      }
      const orgs = await fetchPartnerOrgsApi(token);
      const existing = orgs.items[0];
      if (existing) {
        const branches = await fetchOrgBranchesApi(token, existing.id).catch(() => ({ items: [] }));
        const branchId = branches.items[0]?.id;
        set(() => ({
          organizationId: existing.id,
          ...(branchId ? { activeBranchId: branchId } : {}),
        }));
        return existing.id;
      }
      const bizName = (state.business?.name || partnerName || 'Partner Organization').trim();
      const org = await createProviderOrgApi(token, bizName, bizName);
      const branch = await createOrgBranchApi(token, org.id, {
        name: `${bizName} - Main`,
        city: state.business?.city || 'Vadodara',
        state: 'Gujarat',
        postalCode: state.business?.pincode || '390007',
        addressLine: state.business?.address || state.business?.city || 'Vadodara',
        serviceAreas: [state.business?.pincode || '390007'],
      }).catch(() => null);
      set(() => ({
        organizationId: org.id,
        ...(branch ? { activeBranchId: branch.id } : {}),
      }));
      return org.id;
    },
    [state.organizationId, state.business, partnerName, set],
  );

  useEffect(() => {
    if (!isMobileApiConfigured() || !state.authToken) return;
    let cancelled = false;
    (async () => {
      const orgId = await ensureOrgId(state.authToken!);
      const res = await fetchOrgRidersApi(state.authToken!, orgId);
      if (cancelled) return;
      set(s => {
        const byId = new Map(s.staff.map(p => [p.id, p]));
        const synced: Person[] = res.items.map(r => {
          const prev = byId.get(r.id);
          return {
            ...(prev ?? {
              codHeld: 0,
              codLimit: 2500,
              tasksDone: 0,
              onTimePct: 100,
              rating: 5,
              invited: false,
              docs: { dl: false, aadhaar: false, rc: false, insurance: false, police: false },
            }),
            id: r.id,
            name: r.displayName,
            role: prev?.role ?? fallbackRole,
            phone: r.phone ?? prev?.phone,
            status: r.status === 'active' ? (prev?.status ?? 'available') : 'off_duty',
            loginId: (r.username ?? prev?.loginId)?.toUpperCase() || undefined,
            loginPassword: undefined,
            loginActive: r.status === 'active',
            credentialsShared: prev?.credentialsShared ?? true,
          };
        });
        return { staff: synced };
      });
    })().catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [state.authToken, ensureOrgId, fallbackRole, set]);

  const existingLoginIds = useMemo(
    () => new Set(staff.map(p => getLoginId(p).toUpperCase())),
    [staff],
  );

  const stats = useMemo(() => {
    let available = 0;
    let onTask = 0;
    let offDuty = 0;
    let loginsOn = 0;
    let pausedCount = 0;
    let docsDue = 0;
    for (const p of staff) {
      const st = p.status ?? 'available';
      if (st === 'on_task') onTask += 1;
      else if (st === 'off_duty') offDuty += 1;
      else available += 1;
      if (isLoginActive(p)) loginsOn += 1;
      else pausedCount += 1;
      if (!hasDl(p) || !hasAadhaar(p) || !p.docs?.police) docsDue += 1;
    }
    return { total: staff.length, available, onTask, offDuty, loginsOn, pausedCount, docsDue };
  }, [staff]);

  const filteredStaff = useMemo(() => {
    const q = query.trim().toLowerCase();
    return staff.filter(p => {
      const st = p.status ?? 'available';
      if (statusFilter === 'available' && st !== 'available') return false;
      if (statusFilter === 'on_task' && st !== 'on_task') return false;
      if (statusFilter === 'off_duty' && st !== 'off_duty') return false;
      if (statusFilter === 'paused' && isLoginActive(p)) return false;
      if (statusFilter === 'docs_due' && hasDl(p) && hasAadhaar(p) && !!p.docs?.police) return false;
      if (!q) return true;
      return `${p.name} ${p.role ?? fallbackRole} ${p.phone ?? ''} ${p.vehicleReg ?? ''} ${getLoginId(p)}`
        .toLowerCase()
        .includes(q);
    });
  }, [staff, query, statusFilter, fallbackRole]);

  const filterChips = useMemo(
    () => [
      { id: 'all' as StatusFilter, label: `${tx('All')} ${stats.total}` },
      { id: 'available' as StatusFilter, label: `${tx('Available')} ${stats.available}` },
      { id: 'on_task' as StatusFilter, label: `${tx('On task')} ${stats.onTask}` },
      { id: 'off_duty' as StatusFilter, label: `${tx('Off duty')} ${stats.offDuty}` },
      ...(stats.pausedCount > 0
        ? [{ id: 'paused' as StatusFilter, label: `${tx('Login paused')} ${stats.pausedCount}` }]
        : []),
      ...(stats.docsDue > 0
        ? [{ id: 'docs_due' as StatusFilter, label: `${tx('Docs due')} ${stats.docsDue}` }]
        : []),
    ],
    [tx, stats],
  );

  const shareCredentials = useCallback(
    async (person: Person, passwordOverride?: string) => {
      const id = getLoginId(person);
      const pass = passwordOverride ?? getLoginPassword(person);
      const passLine = pass ? `Password: ${pass}` : 'Password: (use password set at creation)';
      const msg = `${partnerName} — Happy Health 24 Rider App Login\n\nName: ${person.name}\nRole: ${person.role ?? fallbackRole}\nLogin ID: ${id}\n${passLine}\n\nOpen the Rider app and sign in using this ID and password.`;
      set(s => ({
        staff: s.staff.map(x => (x.id === person.id ? { ...x, credentialsShared: true, invited: true } : x)),
      }));
      try {
        await Share.share({ message: msg });
      } catch {
        notify(tx('Ready to share: {{id}} / {{pass}}', { id, pass: pass || '***' }));
      }
    },
    [partnerName, fallbackRole, set, tx],
  );

  const openAddSheet = useCallback(() => {
    setCreatedMember(null);
    setCreatedSecret(null);
    setCreateError('');
    setCreating(false);
    setRole(fallbackRole);
    setCreatingRole(false);
    setNewRoleDraft('');
    setRoleError(undefined);
    setName('');
    setPhone('');
    setEmergencyContact('');
    setVehicleReg('');
    setDlUri(undefined);
    setDlNumber('');
    setDlExpiry('');
    setAadhaarUri(undefined);
    setAadhaarNumber('');
    setPolice(false);
    setNewLoginId('');
    setNewPassword(generateTempPassword());
    setNewPassVisible(true);
    setLoginIdEdited(false);
    setSheetOpen(true);
  }, [fallbackRole]);

  const closeAddSheet = useCallback(() => {
    setSheetOpen(false);
    setCreatedMember(null);
    setCreatedSecret(null);
    setCreateError('');
    setCreating(false);
  }, []);

  const handleNameChange = useCallback(
    (v: string) => {
      const upper = v.toUpperCase();
      setName(upper);
      if (!loginIdEdited && upper.trim().length >= 2) {
        setNewLoginId(buildUniqueLoginId(upper, phone, existingLoginIds));
      }
    },
    [loginIdEdited, phone, existingLoginIds],
  );

  const handlePhoneChange = useCallback(
    (v: string) => {
      const digits = v.replace(/\D/g, '').slice(0, 10);
      setPhone(digits);
      if (!loginIdEdited && name.trim().length >= 2) {
        setNewLoginId(buildUniqueLoginId(name, digits, existingLoginIds));
      }
    },
    [loginIdEdited, name, existingLoginIds],
  );

  const saveCustomRole = useCallback(() => {
    const formatted = toTitleCase(newRoleDraft);
    if (formatted.length < 2) {
      setRoleError(tx('Enter at least 2 letters'));
      return;
    }
    const exists = allRoles.some(r => r.toLowerCase() === formatted.toLowerCase());
    if (exists) {
      const match = allRoles.find(r => r.toLowerCase() === formatted.toLowerCase())!;
      setRole(match);
      setNewRoleDraft('');
      setRoleError(undefined);
      setCreatingRole(false);
      notify(tx('Selected existing role: {{role}}', { role: match }));
      return;
    }
    set(s => ({ customStaffRoles: [...(s.customStaffRoles ?? []), formatted] }));
    setRole(formatted);
    setNewRoleDraft('');
    setRoleError(undefined);
    setCreatingRole(false);
    notify(tx('Role "{{role}}" created', { role: formatted }));
  }, [newRoleDraft, allRoles, set, tx]);

  const removeCustomRole = useCallback(
    (target: string) => {
      set(s => ({ customStaffRoles: (s.customStaffRoles ?? []).filter(r => r !== target) }));
      if (role === target) setRole(fallbackRole);
      notify(tx('Removed role "{{role}}"', { role: target }));
    },
    [set, role, fallbackRole, tx],
  );

  // Live validation across all required fields
  const cleanLoginId = newLoginId.trim().toUpperCase();
  const duplicateLoginId = cleanLoginId.length >= 4 && existingLoginIds.has(cleanLoginId);
  const phoneDigits = phone.replace(/\D/g, '');
  const emergencyDigits = emergencyContact.replace(/\D/g, '');
  const aadhaarDigits = aadhaarNumber.replace(/\D/g, '');
  const dlExpiryParsed = dlExpiry.length === 10 ? parseDate(dlExpiry) : null;
  const dlExpiryError =
    dlExpiry.length > 0 && dlExpiry.length < 10
      ? tx('Use DD/MM/YYYY')
      : dlExpiry.length === 10 && !dlExpiryParsed
      ? tx('Enter a real date')
      : undefined;
  const aadhaarNumError =
    aadhaarDigits.length > 0 && aadhaarDigits.length !== 12
      ? tx('Aadhaar must be 12 digits')
      : undefined;

  const requiredChecks = [
    { ok: name.trim().length >= 3, label: tx('Full name') },
    { ok: phoneDigits.length === 10, label: tx('10-digit mobile') },
    { ok: !!dlUri, label: tx('Driving licence photo') },
    { ok: !!aadhaarUri, label: tx('Aadhaar card photo') },
    { ok: cleanLoginId.length >= 4 && !duplicateLoginId, label: tx('Unique Login ID') },
    { ok: newPassword.trim().length >= 12, label: tx('Password (12+ chars)') },
  ];
  const reqDoneCount = requiredChecks.filter(c => c.ok).length;
  const missingLabels = requiredChecks.filter(c => !c.ok).map(c => c.label);
  const canCreateMember =
    reqDoneCount === requiredChecks.length && !dlExpiryError && !aadhaarNumError;

  const createMember = useCallback(async () => {
    if (!canCreateMember || creating) return;
    const cleanName = name.trim().toUpperCase();
    const cleanReg = vehicleReg.trim().toUpperCase();
    const cleanPass = newPassword.trim();
    const serverConfigured = isMobileApiConfigured();
    let provisionedId: string | undefined;
    if (serverConfigured) {
      if (!state.authToken) {
        setCreateError(tx('Please sign in again before adding a rider.'));
        return;
      }
      setCreating(true);
      setCreateError('');
      try {
        const orgId = await ensureOrgId(state.authToken);
        const res = await provisionRiderApi(state.authToken, orgId, {
          username: cleanLoginId,
          phone: phoneDigits,
          displayName: cleanName,
          password: cleanPass,
          ...(isMongoId(state.activeBranchId) ? { branchIds: [state.activeBranchId] } : {}),
        });
        provisionedId = res.account.id;
      } catch (err) {
        setCreateError(
          err instanceof MobileApiError
            ? err.message
            : tx('Failed to create rider login on server. Check your connection.'),
        );
        return;
      } finally {
        setCreating(false);
      }
    }
    const newMember: Person = {
      id: provisionedId ?? String(Date.now()),
      name: cleanName,
      role,
      phone: phoneDigits,
      emergencyContact: emergencyDigits.length === 10 ? emergencyDigits : undefined,
      vehicleReg: cleanReg || undefined,
      status: 'available',
      codHeld: 0,
      codLimit: 2500,
      tasksDone: 0,
      onTimePct: 100,
      rating: 5,
      invited: false,
      loginId: cleanLoginId,
      // Never persist plaintext loginPassword locally when server-provisioned (fixes A08).
      loginPassword: serverConfigured ? undefined : cleanPass,
      loginActive: true,
      credentialsShared: false,
      dlNumber: dlNumber.trim().toUpperCase() || undefined,
      dlExpiry: dlExpiryParsed ?? undefined,
      dlUri,
      aadhaarNumber: aadhaarDigits.length === 12 ? aadhaarDigits : undefined,
      aadhaarUri,
      docs: {
        dl: !!dlUri,
        aadhaar: !!aadhaarUri,
        rc: !!cleanReg,
        insurance: !!cleanReg,
        police,
      },
    };
    set(s => ({ staff: [newMember, ...s.staff] }));
    setCreatedSecret(cleanPass);
    setCreatedMember(newMember);
    notify(tx('Account & login created for {{name}}', { name: cleanName }));
  }, [
    canCreateMember,
    creating,
    name,
    role,
    phoneDigits,
    emergencyDigits,
    vehicleReg,
    newPassword,
    cleanLoginId,
    dlNumber,
    dlExpiryParsed,
    dlUri,
    aadhaarDigits,
    aadhaarUri,
    police,
    state.authToken,
    state.activeBranchId,
    ensureOrgId,
    set,
    tx,
  ]);

  const openEditLogin = useCallback((p: Person) => {
    setEditingPerson(p);
    setEditLoginId(getLoginId(p));
    setEditPassword(getLoginPassword(p));
    setEditActive(isLoginActive(p));
    setEditPassVisible(false);
    setEditError('');
    setSavingEdit(false);
  }, []);

  const closeEditLogin = useCallback(() => {
    setEditingPerson(null);
    setEditError('');
    setSavingEdit(false);
  }, []);

  const saveEditLogin = useCallback(
    async (alsoShare: boolean) => {
      if (!editingPerson || savingEdit) return;
      const cleanId = editLoginId.trim().toUpperCase();
      const cleanPass = editPassword.trim();
      const serverConfigured = isMobileApiConfigured();
      if (cleanId.length < 4) return;
      if (serverConfigured ? cleanPass.length > 0 && cleanPass.length < 12 : cleanPass.length < 12) return;
      if (serverConfigured) {
        if (!state.authToken || !isMongoId(editingPerson.id)) {
          setEditError(tx('Please sign in again to update this rider on the server.'));
          return;
        }
        setSavingEdit(true);
        setEditError('');
        try {
          const orgId = await ensureOrgId(state.authToken);
          await updatePartnerRiderApi(state.authToken, orgId, editingPerson.id, {
            username: cleanId,
            active: editActive,
            ...(cleanPass ? { password: cleanPass } : {}),
          });
        } catch (err) {
          setEditError(
            err instanceof MobileApiError
              ? err.message
              : tx('Failed to update rider login on server.'),
          );
          return;
        } finally {
          setSavingEdit(false);
        }
      }
      const updated: Person = {
        ...editingPerson,
        loginId: cleanId,
        loginPassword: serverConfigured ? undefined : cleanPass,
        loginActive: editActive,
        credentialsShared: alsoShare ? true : false,
      };
      set(s => ({
        staff: s.staff.map(x => (x.id === editingPerson.id ? updated : x)),
      }));
      setEditingPerson(null);
      if (alsoShare) {
        void shareCredentials(updated, cleanPass || undefined);
      } else {
        notify(
          editActive
            ? tx('Login updated for {{name}}', { name: updated.name })
            : tx('Login paused for {{name}}', { name: updated.name }),
        );
      }
    },
    [
      editingPerson,
      savingEdit,
      editLoginId,
      editPassword,
      editActive,
      state.authToken,
      ensureOrgId,
      set,
      shareCredentials,
      tx,
    ],
  );

  const handleCycleStatus = useCallback(
    (id: string) => {
      set(s => ({
        staff: s.staff.map(p =>
          p.id === id ? { ...p, status: nextDutyStatus(p.status ?? 'available') } : p,
        ),
      }));
    },
    [set],
  );

  const handleToggleReveal = useCallback((id: string) => {
    setRevealedIds(prev => ({ ...prev, [id]: !prev[id] }));
  }, []);

  const handleCall = useCallback(
    (p: Person) => {
      notify(tx('Demo build: calling +91 {{phone}}', { phone: p.phone || '9825000000' }));
    },
    [tx],
  );

  const handleConfirmDelete = useCallback(
    (p: Person) => {
      setConfirmDeleteId(null);
      set(s => ({ staff: s.staff.filter(x => x.id !== p.id) }));
      notify(tx('Removed {{name}}', { name: p.name }));
    },
    [set, tx],
  );

  const handleBack = useCallback(() => router.back(), []);

  const renderRosterItem = useCallback(
    ({ item }: ListRenderItemInfo<Person>) => (
      <StaffCard
        person={item}
        fallbackRole={fallbackRole}
        confirmingDelete={confirmDeleteId === item.id}
        revealed={!!revealedIds[item.id]}
        dark={dark}
        desktop={desktop}
        onCycleStatus={handleCycleStatus}
        onToggleReveal={handleToggleReveal}
        onCall={handleCall}
        onShareLogin={shareCredentials}
        onEditLogin={openEditLogin}
        onAskDelete={setConfirmDeleteId}
        onConfirmDelete={handleConfirmDelete}
      />
    ),
    [
      fallbackRole,
      confirmDeleteId,
      revealedIds,
      dark,
      desktop,
      handleCycleStatus,
      handleToggleReveal,
      handleCall,
      shareCredentials,
      openEditLogin,
      handleConfirmDelete,
    ],
  );

  const rosterHeader = useMemo(
    () => (
      <View style={styles.headerStack}>
        <View style={[styles.heroCard, dark && styles.cardDark]}>
          <View style={styles.heroArcLg} />
          <View style={styles.heroArcSm} />
          <Row gap={12} style={styles.heroRow}>
            <Image
              source={serviceImages.homevisit.source}
              style={styles.heroIcon}
              resizeMode="contain"
              accessibilityIgnoresInvertColors
            />
            <View style={styles.fill}>
              <T size={18} weight={700} color={colors.white}>
                {stats.total === 1 ? tx('1 team member') : tx('{{n}} team members', { n: stats.total })}
              </T>
              <T size={12.5} color={colors.onDeep} style={styles.heroSub}>
                {tx('Create Rider app logins with an ID and password. Share or reset anytime.')}
              </T>
            </View>
          </Row>
          <View style={styles.heroMetricsStrip}>
            <View style={styles.heroMetric}>
              <T size={17} weight={700} color={colors.white} style={styles.tabular}>
                {String(stats.available)}
              </T>
              <T size={11} color={colors.onDeep}>
                {tx('Available')}
              </T>
            </View>
            <View style={[styles.heroMetric, styles.heroMetricSep]}>
              <T size={17} weight={700} color={colors.white} style={styles.tabular}>
                {String(stats.onTask)}
              </T>
              <T size={11} color={colors.onDeep}>
                {tx('On task')}
              </T>
            </View>
            <View style={[styles.heroMetric, styles.heroMetricSep]}>
              <T size={17} weight={700} color={colors.white} style={styles.tabular}>
                {`${stats.loginsOn}/${stats.total}`}
              </T>
              <T size={11} color={colors.onDeep}>
                {tx('Logins on')}
              </T>
            </View>
          </View>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterStrip}>
          {filterChips.map(fc => {
            const active = statusFilter === fc.id;
            return (
              <Pressable
                key={fc.id}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                onPress={() => setStatusFilter(fc.id)}
                style={({ pressed }) => [
                  styles.filterPill,
                  active && styles.filterPillOn,
                  pressed && styles.pressed,
                ]}>
                <T
                  size={12.5}
                  weight={active ? 700 : 600}
                  color={active ? md3.onPrimary : md3.onSurfaceVariant}
                  maxFontSizeMultiplier={1.15}>
                  {fc.label}
                </T>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
    ),
    [dark, stats, tx, filterChips, statusFilter],
  );

  const emptyRoster = useMemo(
    () => (
      <View style={[styles.emptyCard, dark && styles.cardDark]}>
        <Image
          source={serviceImages.homevisit.source}
          style={styles.emptyIcon}
          resizeMode="contain"
          accessibilityIgnoresInvertColors
        />
        <T size={16} weight={700} color={md3.onSurface} style={styles.center}>
          {staff.length === 0 ? tx('No team members yet') : tx('No matching members')}
        </T>
        <T size={13} color={md3.onSurfaceVariant} style={styles.center}>
          {staff.length === 0
            ? tx('Create a Login ID and password with verified Driving Licence and Aadhaar.')
            : tx('Clear your search or choose All to view everyone.')}
        </T>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            if (staff.length === 0) openAddSheet();
            else {
              setQuery('');
              setStatusFilter('all');
            }
          }}
          style={({ pressed }) => [styles.emptyCta, pressed && styles.pressed]}>
          {staff.length === 0 ? <Plus size={16} color={md3.onPrimary} strokeWidth={2.4} /> : null}
          <T size={13.5} weight={700} color={md3.onPrimary}>
            {staff.length === 0 ? tx('Add member & create login') : tx('Show all staff')}
          </T>
        </Pressable>
      </View>
    ),
    [dark, staff.length, tx, openAddSheet],
  );

  const editPassTrim = editPassword.trim();
  const canSaveEdit =
    !savingEdit &&
    editLoginId.trim().length >= 4 &&
    (isMobileApiConfigured() ? editPassTrim.length === 0 || editPassTrim.length >= 12 : editPassTrim.length >= 12);

  const page = (
    <View style={styles.page}>
      <PageBar />

      <View
        style={[
          styles.navbar,
          dark && styles.navbarDark,
          { paddingTop: Math.max(insets.top, 10) + 6 },
        ]}>
        <View style={wrapStyle}>
          <Row gap={10} style={styles.navRow}>
            {canGoBack ? (
              <Pressable
                onPress={handleBack}
                accessibilityRole="button"
                accessibilityLabel={tx('Back')}
                style={({ pressed }) => [styles.navCircle, pressed && styles.pressed]}>
                <ArrowLeft size={20} color={md3.onSurface} strokeWidth={2.1} />
              </Pressable>
            ) : (
              <Image
                source={serviceImages.homevisit.source}
                style={styles.navImg}
                resizeMode="contain"
                accessibilityIgnoresInvertColors
              />
            )}
            <View style={styles.fill}>
              <T size={19} weight={700} color={md3.onSurface} accessibilityRole="header" numberOfLines={1}>
                {tx(cat?.staffTitle ?? 'Staff and riders')}
              </T>
              <T size={12} color={md3.onSurfaceVariant} numberOfLines={1}>
                {stats.loginsOn === 1 ? tx('1 active login · issued by you') : tx('{{n}} active logins · issued by you', { n: stats.loginsOn })}
              </T>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={tx('Add member')}
              onPress={openAddSheet}
              style={({ pressed }) => [styles.addNavPill, pressed && styles.pressed]}>
              <Plus size={16} color={md3.onPrimary} strokeWidth={2.5} />
              <T size={13} weight={700} color={md3.onPrimary}>
                {tx('Add')}
              </T>
            </Pressable>
          </Row>

          <View style={styles.searchWrap}>
            <View style={styles.searchPill}>
              <Search size={18} color={md3.onSurfaceVariant} strokeWidth={2} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder={tx('Search name, Login ID, role, vehicle...')}
                placeholderTextColor={md3.outline}
                accessibilityLabel={tx('Search staff')}
                returnKeyType="search"
                maxFontSizeMultiplier={1.3}
                style={styles.searchInput}
              />
              {query ? (
                <Pressable onPress={() => setQuery('')} hitSlop={8} accessibilityRole="button" accessibilityLabel={tx('Clear search')}>
                  <X size={17} color={md3.onSurfaceVariant} />
                </Pressable>
              ) : null}
            </View>
          </View>
        </View>
      </View>

      <FlatList
        key={desktop ? 'staff-2' : 'staff-1'}
        style={styles.fill}
        data={filteredStaff}
        numColumns={desktop ? 2 : 1}
        keyExtractor={staffKeyExtractor}
        renderItem={renderRosterItem}
        ListHeaderComponent={rosterHeader}
        ListEmptyComponent={emptyRoster}
        columnWrapperStyle={desktop ? styles.colWrap : undefined}
        contentContainerStyle={[
          styles.listContent,
          winClass !== 'compact' && styles.listWide,
          { paddingBottom: Math.max(insets.bottom, 20) + 18 },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      />

      {/* MODAL 1: Redesigned Add Member, Custom Role, Mandatory KYC & Rider App Login */}
      <Modal
        visible={sheetOpen}
        transparent
        animationType="slide"
        onRequestClose={closeAddSheet}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalBackdrop}>
          <Pressable style={styles.backdropTap} onPress={closeAddSheet} accessibilityLabel={tx('Close')} />
          <View
            style={[
              styles.sheet,
              dark && styles.sheetDark,
              { paddingBottom: Math.max(insets.bottom, 14) },
            ]}>
            <View style={styles.sheetHandle} />

            {createdMember ? (
              <View style={styles.createdWrap}>
                <View style={dark ? styles.createdBadgeDark : styles.createdBadge}>
                  <CheckCircle2 size={32} color={dark ? '#6EE7B7' : '#0A7A43'} strokeWidth={2.2} />
                </View>
                <T size={19} weight={700} color={md3.onSurface} style={styles.center}>
                  {tx('Account & login ready')}
                </T>
                <T size={13} color={md3.onSurfaceVariant} style={styles.center}>
                  {tx('Share this ID and password with {{name}} ({{role}}) to sign in to the Rider app.', {
                    name: createdMember.name,
                    role: tx(createdMember.role ?? fallbackRole),
                  })}
                </T>

                <Row gap={8}>
                  <View style={dark ? styles.docPillOkDark : styles.docPillOk}>
                    <T size={11} weight={700} color={dark ? '#6EE7B7' : '#0A7A43'}>
                      {tx('Driving licence ✓')}
                    </T>
                  </View>
                  <View style={dark ? styles.docPillOkDark : styles.docPillOk}>
                    <T size={11} weight={700} color={dark ? '#6EE7B7' : '#0A7A43'}>
                      {tx('Aadhaar card ✓')}
                    </T>
                  </View>
                </Row>

                <View style={[styles.createdCredCard, dark && styles.cardDark]}>
                  <View style={styles.createdCredRow}>
                    <T size={12} color={md3.onSurfaceVariant}>
                      {tx('Login ID')}
                    </T>
                    <T selectable size={17} weight={700} color={md3.primary} style={styles.tabular}>
                      {getLoginId(createdMember)}
                    </T>
                  </View>
                  <View style={styles.sheetDivider} />
                  <View style={styles.createdCredRow}>
                    <T size={12} color={md3.onSurfaceVariant}>
                      {tx('Password')}
                    </T>
                    <T selectable size={17} weight={700} color={md3.onSurface} style={styles.tabular}>
                      {createdSecret ?? (getLoginPassword(createdMember) || tx('Saved on server'))}
                    </T>
                  </View>
                </View>

                <Pressable
                  accessibilityRole="button"
                  onPress={() => void shareCredentials(createdMember, createdSecret ?? undefined)}
                  style={({ pressed }) => [styles.sheetSubmit, styles.fullW, pressed && styles.pressed]}>
                  <ShareIcon size={17} color={md3.onPrimary} strokeWidth={2.2} />
                  <T size={14.5} weight={700} color={md3.onPrimary}>
                    {tx('Share login details')}
                  </T>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={closeAddSheet}
                  style={({ pressed }) => [styles.sheetSecondaryBtn, styles.fullW, pressed && styles.pressed]}>
                  <T size={14} weight={700} color={md3.primary}>
                    {tx('Done')}
                  </T>
                </Pressable>
              </View>
            ) : (
              <>
                <Row gap={10} style={styles.sheetHeader}>
                  <View style={styles.fill}>
                    <T size={18} weight={700} color={md3.onSurface}>
                      {tx('Add member & create login')}
                    </T>
                    <T size={12} color={md3.onSurfaceVariant}>
                      {tx('{{done}} of {{total}} required fields completed', {
                        done: reqDoneCount,
                        total: requiredChecks.length,
                      })}
                    </T>
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={tx('Close')}
                    onPress={closeAddSheet}
                    style={({ pressed }) => [styles.navCircle, pressed && styles.pressed]}>
                    <X size={18} color={md3.onSurface} strokeWidth={2.2} />
                  </Pressable>
                </Row>

                <View style={styles.sheetProgressWrap}>
                  <M3LinearProgress
                    progress={reqDoneCount / requiredChecks.length}
                    label={tx('Required fields completed')}
                  />
                </View>

                <ScrollView
                  keyboardShouldPersistTaps="handled"
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={styles.sheetScroll}>
                  {/* 1. Personal & Contact */}
                  <View style={styles.formSection}>
                    <T size={13} weight={700} color={md3.onSurface}>
                      {tx('1. Personal & contact')}
                    </T>
                    <M3TextField
                      required
                      label={tx('Full name')}
                      autoCapitalize="characters"
                      placeholder={state.category === 'ambulance' ? 'DRIVER NAME' : 'RAMESH PATEL'}
                      value={name}
                      onChangeText={handleNameChange}
                    />
                    <Row gap={10} style={styles.topAlign}>
                      <M3TextField
                        required
                        label={tx('Mobile number')}
                        keyboardType="phone-pad"
                        maxLength={10}
                        placeholder="9825011122"
                        value={phone}
                        errorText={
                          phoneDigits.length > 0 && phoneDigits.length < 10
                            ? tx('Enter 10 digits')
                            : undefined
                        }
                        onChangeText={handlePhoneChange}
                        style={styles.fill}
                      />
                      <M3TextField
                        label={tx('Emergency no.')}
                        keyboardType="phone-pad"
                        maxLength={10}
                        placeholder="9825099988"
                        value={emergencyContact}
                        onChangeText={v => setEmergencyContact(v.replace(/\D/g, '').slice(0, 10))}
                        style={styles.fill}
                      />
                    </Row>
                    <M3TextField
                      label={tx('Vehicle registration (optional)')}
                      autoCapitalize="characters"
                      placeholder="GJ-06-AB-1234"
                      supportingText={
                        vehicleReg.trim()
                          ? tx('RC & insurance marked on staff profile.')
                          : tx('Add only for bike riders, ambulance or van drivers.')
                      }
                      value={vehicleReg}
                      onChangeText={v => setVehicleReg(v.toUpperCase())}
                    />
                  </View>

                  {/* 2. Role (Built-in + Partner-Created Custom Roles) */}
                  <View style={styles.formSection}>
                    <Row gap={8}>
                      <T size={13} weight={700} color={md3.onSurface} style={styles.fill}>
                        {tx('2. Role')}
                      </T>
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => {
                          setCreatingRole(curr => !curr);
                          setRoleError(undefined);
                        }}
                        style={({ pressed }) => [styles.createRolePill, pressed && styles.pressed]}>
                        <Plus size={13} color={md3.primary} strokeWidth={2.5} />
                        <T size={12} weight={700} color={md3.primary}>
                          {creatingRole ? tx('Cancel') : tx('Create role')}
                        </T>
                      </Pressable>
                    </Row>

                    {creatingRole ? (
                      <View style={[styles.roleCreatorBox, dark && styles.credEditorCardDark]}>
                        <Row gap={8} style={styles.bottomAlign}>
                          <M3TextField
                            dense
                            label={tx('New role name')}
                            placeholder="e.g. Home Nurse, Lab Assistant"
                            value={newRoleDraft}
                            errorText={roleError}
                            onChangeText={v => {
                              setNewRoleDraft(v);
                              if (roleError) setRoleError(undefined);
                            }}
                            style={styles.fill}
                          />
                          <Pressable
                            accessibilityRole="button"
                            onPress={saveCustomRole}
                            style={({ pressed }) => [styles.saveRoleBtn, pressed && styles.pressed]}>
                            <Check size={15} color={md3.onPrimary} strokeWidth={2.5} />
                            <T size={12.5} weight={700} color={md3.onPrimary}>
                              {tx('Save')}
                            </T>
                          </Pressable>
                        </Row>
                        <T size={11} color={md3.onSurfaceVariant}>
                          {tx('Saved roles stay available for all future staff members.')}
                        </T>
                      </View>
                    ) : null}

                    <View style={styles.chipsWrap}>
                      {allRoles.map(r => {
                        const active = role === r;
                        const isCustom = customRoles.includes(r);
                        const Icon = roleIconFor(r);
                        return (
                          <View key={r} style={styles.roleChipWrap}>
                            <Pressable
                              accessibilityRole="radio"
                              accessibilityState={{ checked: active }}
                              onPress={() => setRole(r)}
                              style={({ pressed }) => [
                                styles.roleChip,
                                active && styles.roleChipOn,
                                isCustom && styles.roleChipWithRemove,
                                pressed && styles.pressed,
                              ]}>
                              <Icon
                                size={14}
                                color={active ? md3.onPrimary : md3.onSurfaceVariant}
                                strokeWidth={2.1}
                              />
                              <T
                                size={12.5}
                                weight={active ? 700 : 600}
                                color={active ? md3.onPrimary : md3.onSurface}>
                                {tx(r)}
                              </T>
                            </Pressable>
                            {isCustom ? (
                              <Pressable
                                accessibilityRole="button"
                                accessibilityLabel={tx('Delete custom role {{role}}', { role: r })}
                                onPress={() => removeCustomRole(r)}
                                hitSlop={6}
                                style={({ pressed }) => [styles.removeRoleX, pressed && styles.pressed]}>
                                <X size={11} color={dark ? '#FF8A80' : '#C62828'} strokeWidth={2.6} />
                              </Pressable>
                            ) : null}
                          </View>
                        );
                      })}
                    </View>
                  </View>

                  {/* 3. Mandatory KYC Uploads: Driving Licence + Aadhaar Card */}
                  <View style={styles.formSection}>
                    <Row gap={6}>
                      <T size={13} weight={700} color={md3.onSurface} style={styles.fill}>
                        {tx('3. Required KYC documents')}
                      </T>
                      <T size={11.5} weight={600} color={dlUri && aadhaarUri ? (dark ? '#6EE7B7' : '#0A7A43') : dark ? '#FF8A80' : '#C62828'}>
                        {`${Number(!!dlUri) + Number(!!aadhaarUri)}/2 ${tx('uploaded')}`}
                      </T>
                    </Row>

                    <DocUploadCard
                      title={tx('Driving licence')}
                      subtitle={tx('Required front photo (DL)')}
                      uri={dlUri}
                      dark={dark}
                      onSelect={setDlUri}
                      onClear={() => setDlUri(undefined)}>
                      <Row gap={8} style={styles.topAlign}>
                        <M3TextField
                          dense
                          label={tx('DL number (optional)')}
                          autoCapitalize="characters"
                          placeholder="GJ06 20200012345"
                          value={dlNumber}
                          onChangeText={v => setDlNumber(v.toUpperCase())}
                          style={styles.fill}
                        />
                        <M3TextField
                          dense
                          label={tx('Valid until')}
                          keyboardType="number-pad"
                          maxLength={10}
                          placeholder="DD/MM/YYYY"
                          value={dlExpiry}
                          errorText={dlExpiryError}
                          onChangeText={v => setDlExpiry(maskDate(v))}
                          style={styles.expiryField}
                        />
                      </Row>
                    </DocUploadCard>

                    <DocUploadCard
                      title={tx('Aadhaar card')}
                      subtitle={tx('Required front photo (ID proof)')}
                      uri={aadhaarUri}
                      dark={dark}
                      onSelect={setAadhaarUri}
                      onClear={() => setAadhaarUri(undefined)}>
                      <M3TextField
                        dense
                        label={tx('Aadhaar number (optional)')}
                        keyboardType="number-pad"
                        maxLength={14}
                        placeholder="1234 5678 9012"
                        value={aadhaarNumber}
                        errorText={aadhaarNumError}
                        onChangeText={v => setAadhaarNumber(formatAadhaar(v))}
                      />
                    </DocUploadCard>
                  </View>

                  {/* 4. Rider App Login (Created by Partner) */}
                  <View style={[styles.credEditorCard, dark && styles.credEditorCardDark]}>
                    <Row gap={8}>
                      <KeyRound size={16} color={md3.primary} strokeWidth={2.2} />
                      <T size={13.5} weight={700} color={md3.onSurface} style={styles.fill}>
                        {tx('4. Rider app login (set by you)')}
                      </T>
                    </Row>

                    <Row gap={8} style={styles.bottomAlign}>
                      <M3TextField
                        required
                        label={tx('Login ID')}
                        autoCapitalize="characters"
                        placeholder="HH-RAMESH22"
                        value={newLoginId}
                        errorText={duplicateLoginId ? tx('This Login ID is already used') : undefined}
                        onChangeText={v => {
                          setLoginIdEdited(true);
                          setNewLoginId(v.toUpperCase().replace(/\s+/g, ''));
                        }}
                        style={styles.fill}
                      />
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => {
                          setLoginIdEdited(false);
                          setNewLoginId(buildUniqueLoginId(name || 'RIDER', phone, existingLoginIds));
                        }}
                        style={({ pressed }) => [styles.inlineToolBtn, pressed && styles.pressed]}>
                        <RefreshCw size={14} color={md3.primary} strokeWidth={2.2} />
                        <T size={12} weight={700} color={md3.primary}>
                          {tx('Auto')}
                        </T>
                      </Pressable>
                    </Row>

                    <Row gap={8} style={styles.bottomAlign}>
                      <M3TextField
                        required
                        label={tx('Password')}
                        placeholder="Min 12 characters"
                        secureTextEntry={!newPassVisible}
                        value={newPassword}
                        onChangeText={setNewPassword}
                        trailing={
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={newPassVisible ? tx('Hide password') : tx('Show password')}
                            onPress={() => setNewPassVisible(v => !v)}
                            hitSlop={8}>
                            {newPassVisible ? (
                              <EyeOff size={17} color={md3.primary} />
                            ) : (
                              <Eye size={17} color={md3.onSurfaceVariant} />
                            )}
                          </Pressable>
                        }
                        style={styles.fill}
                      />
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => {
                          setNewPassword(generateTempPassword());
                          setNewPassVisible(true);
                        }}
                        style={({ pressed }) => [styles.inlineToolBtn, pressed && styles.pressed]}>
                        <KeyRound size={14} color={md3.primary} strokeWidth={2.2} />
                        <T size={12} weight={700} color={md3.primary}>
                          {tx('New')}
                        </T>
                      </Pressable>
                    </Row>

                    <T size={11.5} color={md3.onSurfaceVariant}>
                      {tx('Rider signs in with this exact ID and password. You can reset or pause access anytime.')}
                    </T>
                  </View>

                  {/* 5. Extra check */}
                  <View style={styles.sheetToggleBox}>
                    <Row gap={10}>
                      <View style={styles.fill}>
                        <T size={13.5} weight={600} color={md3.onSurface}>
                          {tx('Police verification completed')}
                        </T>
                        <T size={11.5} color={md3.onSurfaceVariant}>
                          {tx('Recommended for home-visit and night-shift staff.')}
                        </T>
                      </View>
                      <T size={11.5} weight={700} color={police ? md3.primary : md3.onSurfaceVariant}>
                        {police ? tx('Yes') : tx('No')}
                      </T>
                      <Toggle label={tx('Police verification completed')} on={police} onChange={setPolice} />
                    </Row>
                  </View>
                </ScrollView>

                {/* Sticky footer inside Modal with missing-field guidance */}
                <View style={[styles.sheetFooter, dark && styles.sheetFooterDark]}>
                  {createError ? (
                    <Row gap={6} style={styles.footerStatusRow}>
                      <CircleAlert size={14} color={dark ? '#FF8A80' : '#C62828'} strokeWidth={2.2} />
                      <T size={12} weight={600} color={dark ? '#FF8A80' : '#C62828'} style={styles.fill} numberOfLines={3}>
                        {createError}
                      </T>
                    </Row>
                  ) : canCreateMember ? (
                    <Row gap={6} style={styles.footerStatusRow}>
                      <CheckCircle2 size={14} color={dark ? '#6EE7B7' : '#0A7A43'} strokeWidth={2.4} />
                      <T size={12} weight={600} color={dark ? '#6EE7B7' : '#0A7A43'} style={styles.fill}>
                        {tx('All required details & documents ready')}
                      </T>
                    </Row>
                  ) : (
                    <Row gap={6} style={styles.footerStatusRow}>
                      <CircleAlert size={14} color={dark ? '#FCD34D' : '#92400E'} strokeWidth={2.2} />
                      <T size={11.5} weight={600} color={dark ? '#FCD34D' : '#92400E'} style={styles.fill} numberOfLines={2}>
                        {missingLabels.length > 0
                          ? `${tx('Still needed')}: ${missingLabels.join(' · ')}`
                          : dlExpiryError ?? aadhaarNumError ?? tx('Check highlighted fields')}
                      </T>
                    </Row>
                  )}

                  <Pressable
                    accessibilityRole="button"
                    disabled={!canCreateMember || creating}
                    onPress={createMember}
                    style={({ pressed }) => [
                      styles.sheetSubmit,
                      (!canCreateMember || creating) && styles.disabled,
                      pressed && canCreateMember && !creating && styles.pressed,
                    ]}>
                    <KeyRound size={17} color={md3.onPrimary} strokeWidth={2.3} />
                    <T size={14.5} weight={700} color={md3.onPrimary}>
                      {creating ? tx('Saving to database...') : tx('Create login & add')}
                    </T>
                  </Pressable>
                </View>
              </>
            )}
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* MODAL 2: Manage Login ID, Reset Password & Pause Access */}
      <Modal
        visible={!!editingPerson}
        transparent
        animationType="slide"
        onRequestClose={closeEditLogin}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalBackdrop}>
          <Pressable style={styles.backdropTap} onPress={closeEditLogin} accessibilityLabel={tx('Close')} />
          <View
            style={[
              styles.sheet,
              dark && styles.sheetDark,
              { paddingBottom: Math.max(insets.bottom, 16) },
            ]}>
            <View style={styles.sheetHandle} />
            <Row gap={10} style={styles.sheetHeader}>
              <View style={styles.fill}>
                <T size={18} weight={700} color={md3.onSurface}>
                  {tx('Manage login')}
                </T>
                <T size={12} color={md3.onSurfaceVariant} numberOfLines={1}>
                  {editingPerson ? `${editingPerson.name} · ${tx(editingPerson.role ?? fallbackRole)}` : ''}
                </T>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={tx('Close')}
                onPress={closeEditLogin}
                style={({ pressed }) => [styles.navCircle, pressed && styles.pressed]}>
                <X size={18} color={md3.onSurface} strokeWidth={2.2} />
              </Pressable>
            </Row>

            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.sheetScroll}>
              <View style={styles.sheetToggleBox}>
                <Row gap={10}>
                  <View style={styles.fill}>
                    <T size={14} weight={700} color={md3.onSurface}>
                      {tx('Rider app sign-in access')}
                    </T>
                    <T size={11.5} color={md3.onSurfaceVariant}>
                      {editActive
                        ? tx('Allowed to sign in and accept tasks.')
                        : tx('Blocked from signing in to the Rider app.')}
                    </T>
                  </View>
                  <T size={11.5} weight={700} color={editActive ? (dark ? '#6EE7B7' : '#0A7A43') : dark ? '#FF8A80' : '#C62828'}>
                    {editActive ? tx('Active') : tx('Paused')}
                  </T>
                  <Toggle label={tx('Rider app sign-in access')} on={editActive} onChange={setEditActive} />
                </Row>
              </View>

              <Row gap={8} style={styles.bottomAlign}>
                <M3TextField
                  required
                  label={tx('Login ID')}
                  autoCapitalize="characters"
                  value={editLoginId}
                  onChangeText={v => setEditLoginId(v.toUpperCase().replace(/\s+/g, ''))}
                  style={styles.fill}
                />
                <Pressable
                  accessibilityRole="button"
                  onPress={() =>
                    editingPerson &&
                    setEditLoginId(buildUniqueLoginId(editingPerson.name, editingPerson.phone ?? '', new Set()))
                  }
                  style={({ pressed }) => [styles.inlineToolBtn, pressed && styles.pressed]}>
                  <RefreshCw size={14} color={md3.primary} strokeWidth={2.2} />
                  <T size={12} weight={700} color={md3.primary}>
                    {tx('Auto')}
                  </T>
                </Pressable>
              </Row>

              <Row gap={8} style={styles.bottomAlign}>
                <M3TextField
                  required
                  label={tx('Password')}
                  placeholder="Min 12 characters"
                  secureTextEntry={!editPassVisible}
                  value={editPassword}
                  onChangeText={setEditPassword}
                  trailing={
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={editPassVisible ? tx('Hide password') : tx('Show password')}
                      onPress={() => setEditPassVisible(v => !v)}
                      hitSlop={8}>
                      {editPassVisible ? (
                        <EyeOff size={17} color={md3.primary} />
                      ) : (
                        <Eye size={17} color={md3.onSurfaceVariant} />
                      )}
                    </Pressable>
                  }
                  style={styles.fill}
                />
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    setEditPassword(generateTempPassword());
                    setEditPassVisible(true);
                  }}
                  style={({ pressed }) => [styles.inlineToolBtn, pressed && styles.pressed]}>
                  <KeyRound size={14} color={md3.primary} strokeWidth={2.2} />
                  <T size={12} weight={700} color={md3.primary}>
                    {tx('Reset')}
                  </T>
                </Pressable>
              </Row>

              <T size={11.5} color={md3.onSurfaceVariant}>
                {isMobileApiConfigured()
                  ? tx('Leave password blank to keep current password, or tap Reset / enter 12+ chars to update on the server.')
                  : tx('Demo UI: passwords will be encrypted on the server once connected.')}
              </T>

              {editError ? (
                <Row gap={6} style={styles.footerStatusRow}>
                  <CircleAlert size={14} color={dark ? '#FF8A80' : '#C62828'} strokeWidth={2.2} />
                  <T size={12} weight={600} color={dark ? '#FF8A80' : '#C62828'} style={styles.fill} numberOfLines={3}>
                    {editError}
                  </T>
                </Row>
              ) : null}

              <Row gap={8}>
                <Pressable
                  accessibilityRole="button"
                  disabled={!canSaveEdit}
                  onPress={() => void saveEditLogin(false)}
                  style={({ pressed }) => [
                    styles.sheetSecondaryBtn,
                    styles.fill,
                    !canSaveEdit && styles.disabled,
                    pressed && canSaveEdit && styles.pressed,
                  ]}>
                  <T size={14} weight={700} color={md3.primary}>
                    {savingEdit ? tx('Saving...') : tx('Save')}
                  </T>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  disabled={!canSaveEdit}
                  onPress={() => void saveEditLogin(true)}
                  style={({ pressed }) => [
                    styles.sheetSubmit,
                    styles.sheetSubmitCompact,
                    styles.fill,
                    !canSaveEdit && styles.disabled,
                    pressed && canSaveEdit && styles.pressed,
                  ]}>
                  <ShareIcon size={16} color={md3.onPrimary} strokeWidth={2.2} />
                  <T size={14} weight={700} color={md3.onPrimary}>
                    {tx('Save & share')}
                  </T>
                </Pressable>
              </Row>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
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

const styles = themed(() => ({
  page: { flex: 1, backgroundColor: md3.surface },
  desktopShell: { flex: 1, flexDirection: 'row', backgroundColor: md3.surface },
  fill: { flex: 1, minWidth: 0 },
  topAlign: { alignItems: 'flex-start' },
  bottomAlign: { alignItems: 'flex-end' },
  fullW: { width: '100%' },
  deskWrap: { width: '100%', maxWidth: md3Breakpoints.maxContentWidth, alignSelf: 'center' },
  listWide: { width: '100%', maxWidth: md3Breakpoints.maxContentWidth, alignSelf: 'center' },
  colWrap: { gap: md3Space.sm },
  pressed: { opacity: 0.78 },
  disabled: { opacity: 0.42 },
  tabular: { fontVariant: ['tabular-nums'] },
  center: { textAlign: 'center' },

  navbar: {
    flexShrink: 0,
    backgroundColor: md3.surfaceContainerLowest,
    borderBottomWidth: 1,
    borderBottomColor: md3.outlineVariant,
    boxShadow: '0 2px 10px rgba(38, 55, 70, 0.05)',
    zIndex: 2,
  },
  navbarDark: { boxShadow: '0 2px 10px rgba(0, 0, 0, 0.36)' },
  navRow: { paddingHorizontal: md3Space.md, paddingBottom: md3Space.xs + 2, alignItems: 'center' },
  navCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: md3.surfaceContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navImg: { width: 38, height: 38 },
  addNavPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 38,
    paddingHorizontal: md3Space.sm + 2,
    borderRadius: md3Shape.full,
    backgroundColor: md3.primary,
  },

  searchWrap: { paddingHorizontal: md3Space.md, paddingBottom: md3Space.sm },
  searchPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 44,
    paddingHorizontal: md3Space.md - 2,
    borderRadius: md3Shape.full,
    borderCurve: 'continuous',
    backgroundColor: md3.surface,
    borderWidth: 1,
    borderColor: md3.outlineVariant,
  },
  searchInput: {
    flex: 1,
    minHeight: 42,
    fontFamily: font[400],
    fontSize: 14.5,
    color: md3.onSurface,
    padding: 0,
  },

  listContent: {
    paddingHorizontal: md3Space.md,
    paddingTop: md3Space.md,
    gap: md3Space.sm + 2,
    flexGrow: 1,
  },
  headerStack: { gap: md3Space.sm + 2, paddingBottom: 2 },

  heroCard: {
    backgroundColor: hh24Brand.trustBlue,
    borderRadius: md3Shape.largeIncreased,
    borderCurve: 'continuous',
    padding: md3Space.md,
    gap: md3Space.sm + 2,
    overflow: 'hidden',
    position: 'relative',
    boxShadow: '0 8px 20px rgba(23, 107, 135, 0.22)',
  },
  heroArcLg: {
    position: 'absolute',
    right: -36,
    top: -42,
    width: 152,
    height: 152,
    borderRadius: 76,
    backgroundColor: 'rgba(85, 184, 176, 0.28)',
  },
  heroArcSm: {
    position: 'absolute',
    left: -22,
    bottom: -36,
    width: 104,
    height: 104,
    borderRadius: 52,
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
  },
  heroRow: { alignItems: 'center', zIndex: 1 },
  heroIcon: { width: 52, height: 52 },
  heroSub: { marginTop: 2 },
  heroMetricsStrip: {
    flexDirection: 'row',
    backgroundColor: 'rgba(0, 0, 0, 0.2)',
    borderRadius: md3Shape.medium + 2,
    paddingVertical: md3Space.xs + 2,
    zIndex: 1,
  },
  heroMetric: { flex: 1, alignItems: 'center', gap: 2 },
  heroMetricSep: { borderLeftWidth: 1, borderLeftColor: 'rgba(255, 255, 255, 0.22)' },

  filterStrip: { gap: md3Space.xs, paddingBottom: 2 },
  filterPill: {
    minHeight: 34,
    paddingHorizontal: md3Space.sm + 2,
    borderRadius: md3Shape.full,
    backgroundColor: md3.surfaceContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterPillOn: { backgroundColor: md3.primary },

  card: {
    flexDirection: 'row',
    backgroundColor: md3.surfaceContainerLowest,
    borderRadius: md3Shape.largeIncreased,
    borderCurve: 'continuous',
    overflow: 'hidden',
    boxShadow: '0 4px 14px rgba(38, 55, 70, 0.07), 0 1px 2px rgba(38, 55, 70, 0.04)',
  },
  cardDark: { boxShadow: '0 4px 14px rgba(0, 0, 0, 0.36)' },
  cardHalf: { flex: 1, maxWidth: '49.3%' },
  cardStripe: { width: 4 },
  cardBody: { flex: 1, padding: md3Space.md, gap: md3Space.sm },

  avatarWrap: { position: 'relative' },
  liveDot: {
    position: 'absolute',
    right: -1,
    bottom: -1,
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 2,
  },
  roleLine: { marginTop: 2 },
  vehicleRow: { marginTop: 3, alignItems: 'center' },

  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 30,
    paddingHorizontal: 10,
    borderRadius: md3Shape.full,
  },
  statusMiniDot: { width: 7, height: 7, borderRadius: 4 },

  docPillsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  docPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: md3Shape.full,
  },
  docPillOk: { backgroundColor: '#E6F7EE', borderRadius: md3Shape.full, paddingHorizontal: 8, paddingVertical: 3 },
  docPillOkDark: { backgroundColor: '#0D2E20', borderRadius: md3Shape.full, paddingHorizontal: 8, paddingVertical: 3 },
  docPillWarn: { backgroundColor: '#FEF3C7', borderRadius: md3Shape.full, paddingHorizontal: 8, paddingVertical: 3 },
  docPillWarnDark: { backgroundColor: '#34240B', borderRadius: md3Shape.full, paddingHorizontal: 8, paddingVertical: 3 },
  codBadgeBad: { backgroundColor: '#FDECEC', borderRadius: md3Shape.full, paddingHorizontal: 8, paddingVertical: 3 },
  codBadgeBadDark: { backgroundColor: '#381010', borderRadius: md3Shape.full, paddingHorizontal: 8, paddingVertical: 3 },

  credBox: {
    backgroundColor: md3.surface,
    borderRadius: md3Shape.medium + 2,
    borderCurve: 'continuous',
    padding: md3Space.sm,
    gap: 8,
    borderWidth: 1,
    borderColor: md3.outlineVariant,
  },
  credBoxPaused: { backgroundColor: '#FFF5F5', borderColor: '#FECACA' },
  credBoxPausedDark: { backgroundColor: '#261212', borderColor: '#5C2222' },
  accessPill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: md3Shape.full },
  credRow: { alignItems: 'center' },
  credCol: { flex: 1, minWidth: 0, gap: 1 },
  credDivider: { width: 1, height: 28, backgroundColor: md3.outlineVariant },
  eyeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: md3.surfaceContainerLowest,
    alignItems: 'center',
    justifyContent: 'center',
  },

  kpiStrip: {
    flexDirection: 'row',
    backgroundColor: md3.surface,
    borderRadius: md3Shape.medium + 2,
    paddingVertical: md3Space.xs + 2,
  },
  kpiCell: { flex: 1, alignItems: 'center', gap: 2 },
  kpiDivider: { borderLeftWidth: 1, borderLeftColor: md3.outlineVariant },

  iconBtnTonal: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: md3.primaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionPillTonal: {
    minHeight: 42,
    paddingHorizontal: md3Space.sm + 4,
    borderRadius: md3Shape.full,
    backgroundColor: md3.primaryContainer,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  actionPillPrimary: {
    minHeight: 42,
    paddingHorizontal: md3Space.md - 2,
    borderRadius: md3Shape.full,
    backgroundColor: md3.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  iconBtnDanger: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#FDECEC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtnDangerDark: { backgroundColor: '#381010' },

  confirmRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FDECEC',
    borderRadius: md3Shape.medium + 2,
    paddingHorizontal: md3Space.sm,
    paddingVertical: md3Space.xs,
  },
  confirmRowDark: { backgroundColor: '#381010' },
  confirmCancelBtn: {
    minHeight: 36,
    paddingHorizontal: md3Space.sm,
    borderRadius: md3Shape.full,
    backgroundColor: md3.surfaceContainerLowest,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmDeleteBtn: {
    minHeight: 36,
    paddingHorizontal: md3Space.sm + 2,
    borderRadius: md3Shape.full,
    backgroundColor: '#C62828',
    alignItems: 'center',
    justifyContent: 'center',
  },

  emptyCard: {
    backgroundColor: md3.surfaceContainerLowest,
    borderRadius: md3Shape.largeIncreased,
    borderCurve: 'continuous',
    paddingVertical: md3Space.xxl,
    paddingHorizontal: md3Space.lg,
    alignItems: 'center',
    gap: md3Space.xs + 2,
    boxShadow: '0 4px 14px rgba(38, 55, 70, 0.07)',
  },
  emptyIcon: { width: 72, height: 72, marginBottom: 4 },
  emptyCta: {
    marginTop: 6,
    minHeight: 44,
    paddingHorizontal: md3Space.lg,
    borderRadius: md3Shape.full,
    backgroundColor: md3.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },

  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.56)',
    justifyContent: 'flex-end',
  },
  backdropTap: { flex: 1 },
  sheet: {
    backgroundColor: md3.surfaceContainerLowest,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    maxHeight: '92%',
    paddingTop: 10,
    paddingHorizontal: md3Space.md,
    boxShadow: '0 -8px 28px rgba(0, 0, 0, 0.18)',
  },
  sheetDark: { backgroundColor: '#121216', borderTopWidth: 1, borderColor: '#24242A' },
  sheetHandle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: md3.outlineVariant,
    marginBottom: 10,
  },
  sheetHeader: { marginBottom: 8, alignItems: 'center' },
  sheetProgressWrap: { marginBottom: md3Space.sm },
  sheetScroll: { gap: md3Space.md, paddingBottom: md3Space.md },
  formSection: { gap: md3Space.xs + 2 },

  createRolePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 30,
    paddingHorizontal: 10,
    borderRadius: md3Shape.full,
    backgroundColor: md3.primaryContainer,
  },
  roleCreatorBox: {
    backgroundColor: '#EEF6F9',
    borderRadius: md3Shape.medium + 2,
    padding: md3Space.sm,
    gap: 6,
    borderWidth: 1,
    borderColor: '#CBE3EC',
  },
  saveRoleBtn: {
    minHeight: 46,
    paddingHorizontal: md3Space.sm + 4,
    borderRadius: md3Shape.medium,
    backgroundColor: md3.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  roleChipWrap: { position: 'relative' },
  roleChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 38,
    paddingHorizontal: md3Space.sm + 2,
    borderRadius: md3Shape.full,
    backgroundColor: md3.surfaceContainer,
  },
  roleChipWithRemove: { paddingRight: 28 },
  roleChipOn: { backgroundColor: md3.primary },
  removeRoleX: {
    position: 'absolute',
    right: 6,
    top: 10,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: md3.surfaceContainerLowest,
    alignItems: 'center',
    justifyContent: 'center',
  },

  docUploadCard: {
    borderRadius: md3Shape.large,
    borderCurve: 'continuous',
    padding: md3Space.sm + 2,
    gap: md3Space.xs + 2,
    borderWidth: 1,
  },
  docUploadCardReq: { backgroundColor: '#FFFBEB', borderColor: '#FDE68A' },
  docUploadCardReqDark: { backgroundColor: '#1E1A10', borderColor: '#5C4A18' },
  docUploadCardDone: { backgroundColor: '#F0FDF4', borderColor: '#BBF7D0' },
  docUploadCardDoneDark: { backgroundColor: '#0E2017', borderColor: '#1D5236' },
  docUploadIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  docPreviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: md3.surfaceContainerLowest,
    borderRadius: md3Shape.medium,
    padding: 8,
  },
  docThumb: { width: 52, height: 38, borderRadius: 6, backgroundColor: md3.surfaceContainer },
  docClearBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: md3.surfaceContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  docDropzone: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 46,
    borderRadius: md3Shape.medium,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: md3.primary,
    backgroundColor: md3.surfaceContainerLowest,
  },
  docPickBtn: {
    minHeight: 38,
    borderRadius: md3Shape.full,
    backgroundColor: md3.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: md3.outlineVariant,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  expiryField: { width: 132 },

  sheetToggleBox: {
    backgroundColor: md3.surface,
    borderRadius: md3Shape.medium + 2,
    padding: md3Space.sm + 2,
    gap: md3Space.sm,
  },
  sheetDivider: { height: 1, backgroundColor: md3.outlineVariant },
  credEditorCard: {
    backgroundColor: '#EEF6F9',
    borderRadius: md3Shape.large,
    borderCurve: 'continuous',
    padding: md3Space.sm + 2,
    gap: md3Space.sm,
    borderWidth: 1,
    borderColor: '#CBE3EC',
  },
  credEditorCardDark: {
    backgroundColor: '#0E2027',
    borderColor: '#1E404D',
  },
  inlineToolBtn: {
    minHeight: 50,
    paddingHorizontal: md3Space.sm + 2,
    borderRadius: md3Shape.medium,
    backgroundColor: md3.primaryContainer,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  sheetFooter: {
    paddingTop: md3Space.xs + 2,
    borderTopWidth: 1,
    borderTopColor: md3.outlineVariant,
    gap: 8,
    backgroundColor: md3.surfaceContainerLowest,
  },
  sheetFooterDark: { backgroundColor: '#121216' },
  footerStatusRow: { alignItems: 'center' },
  sheetSubmit: {
    minHeight: 50,
    borderRadius: md3Shape.full,
    backgroundColor: md3.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  sheetSubmitCompact: { marginTop: 0 },
  sheetSecondaryBtn: {
    minHeight: 50,
    borderRadius: md3Shape.full,
    backgroundColor: md3.primaryContainer,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  createdWrap: {
    alignItems: 'center',
    gap: md3Space.sm + 2,
    paddingVertical: md3Space.sm,
  },
  createdBadge: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#E6F7EE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  createdBadgeDark: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#0D2E20',
    alignItems: 'center',
    justifyContent: 'center',
  },
  createdCredCard: {
    width: '100%',
    backgroundColor: md3.surface,
    borderRadius: md3Shape.large,
    padding: md3Space.md,
    gap: md3Space.sm,
    borderWidth: 1,
    borderColor: md3.outlineVariant,
  },
  createdCredRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
}));
