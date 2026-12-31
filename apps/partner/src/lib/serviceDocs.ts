import * as ImagePicker from 'expo-image-picker';
import type { DocSpec } from '@core/rules';
import {
  createAttachmentIntentApi,
  submitProviderDocumentApi,
  uploadAttachmentContentApi,
  type DynamicServiceDocDef,
} from '@core/api';
import { categories, type CategoryId } from '../categories/registry';

export type PickedAttachment = {
  uri: string;
  base64?: string;
  mimeType: string;
  fileName: string;
  sizeBytes: number;
};

/** Picks an image from camera or gallery along with base64 metadata for server upload. */
export async function pickServerPhoto(
  from: 'camera' | 'gallery',
  docId: string,
  onPicked: (picked: PickedAttachment) => void,
  onError: (msg: string) => void,
) {
  try {
    if (from === 'camera' && !(await ImagePicker.requestCameraPermissionsAsync()).granted) {
      onError('Allow the camera in phone settings, or choose from the gallery');
      return;
    }
    const launch = from === 'camera' ? ImagePicker.launchCameraAsync : ImagePicker.launchImageLibraryAsync;
    const res = await launch({ mediaTypes: ['images'], base64: true, quality: 0.7 });
    const asset = res.assets?.[0];
    if (res.canceled || !asset?.uri) return;
    const mimeType = asset.mimeType === 'image/png' || asset.mimeType === 'image/webp' ? asset.mimeType : 'image/jpeg';
    const fileName = asset.fileName ?? `${docId}-${Date.now()}.jpg`;
    onPicked({
      uri: asset.uri,
      base64: asset.base64 ?? undefined,
      mimeType,
      fileName,
      sizeBytes: asset.base64 ? Math.max(1, Math.floor((asset.base64.length * 3) / 4)) : 1024,
    });
  } catch {
    onError('This photo could not be opened. Try another one.');
  }
}

/** Uploads an optional image attachment and submits a provider document record to the backend. */
export async function submitServerProviderDoc(
  token: string,
  orgId: string,
  documentType: string,
  payload: { attachment?: PickedAttachment; docNumber?: string; expiryDate?: string },
) {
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
  await submitProviderDocumentApi(token, orgId, {
    subjectType: 'organization',
    subjectId: orgId,
    documentType,
    ...(attachmentId ? { attachmentId } : {}),
    ...(payload.docNumber?.trim() ? { documentNumber: payload.docNumber.trim() } : {}),
    ...(payload.expiryDate ? { expiryDate: payload.expiryDate } : {}),
  });
}

const BACKEND_TO_FRONTEND: Record<string, CategoryId> = {
  wholesale: 'wholesale_pharmacy',
  blood: 'blood_bank',
};

const FRONTEND_TO_BACKEND: Partial<Record<CategoryId, string>> = {
  wholesale_pharmacy: 'wholesale',
  blood_bank: 'blood',
};

/** Maps a backend service category (e.g. `wholesale`, `blood`) to the partner app CategoryId. */
export function toFrontendCategoryId(raw: string): CategoryId | undefined {
  const key = raw.trim().toLowerCase();
  const mapped = BACKEND_TO_FRONTEND[key] ?? key;
  return mapped in categories ? (mapped as CategoryId) : undefined;
}

/** Maps a partner app CategoryId to the backend canonical category name. */
export function toBackendCategory(id: CategoryId): string {
  return FRONTEND_TO_BACKEND[id] ?? id;
}

/** Extracts unique frontend CategoryIds from backend enrollment records. */
export function enrolledCategoryIds(enrollments: ReadonlyArray<{ category: string }>): CategoryId[] {
  const out: CategoryId[] = [];
  for (const e of enrollments) {
    const id = toFrontendCategoryId(e.category);
    if (id && !out.includes(id)) out.push(id);
  }
  return out;
}

/** Merges per-category dynamic document rules so shared documents appear once across services. */
export function mergeServiceRuleDocs(
  items: ReadonlyArray<{ category: string; documents: DynamicServiceDocDef[] }>,
): DynamicServiceDocDef[] {
  const out: DynamicServiceDocDef[] = [];
  for (const r of items) {
    for (const d of r.documents) {
      const normLabel = d.label.trim().toLowerCase().replace(/\s+/g, ' ');
      const existing = out.find(
        x => x.key === d.key || x.label.trim().toLowerCase().replace(/\s+/g, ' ') === normLabel,
      );
      if (existing) {
        existing.categories = [...new Set([...(existing.categories ?? []), r.category])];
        if (existing.key !== d.key) {
          existing.aliases = [...new Set([...(existing.aliases ?? []), d.key])];
        }
        existing.required = existing.required || d.required;
        existing.requiresExpiry = existing.requiresExpiry || d.requiresExpiry;
        existing.requiresNumber = existing.requiresNumber || d.requiresNumber;
      } else {
        out.push({ ...d, categories: [r.category], aliases: [...(d.aliases ?? [])] });
      }
    }
  }
  return out;
}

/** Finds the latest uploaded document submission matching a rule definition or any of its aliases. */
export function findSubmittedDoc<T extends { documentType: string }>(
  def: DynamicServiceDocDef,
  docs: ReadonlyArray<T>,
): T | undefined {
  const keys = new Set([def.key, ...(def.aliases ?? [])]);
  return docs.find(d => keys.has(d.documentType));
}

/** Deduplicates local registry DocSpecs across multiple selected services for offline/demo mode. */
export function deduplicateLocalSpecs(
  selectedIds: ReadonlyArray<CategoryId>,
): Array<{ spec: DocSpec; categories: CategoryId[] }> {
  const out: Array<{ spec: DocSpec; categories: CategoryId[] }> = [];
  const byId = new Map<string, { spec: DocSpec; categories: CategoryId[] }>();
  for (const id of selectedIds) {
    const cat = categories[id];
    if (!cat) continue;
    for (const spec of cat.docs) {
      const existing = byId.get(spec.id);
      if (existing) {
        if (!existing.categories.includes(id)) existing.categories.push(id);
      } else {
        const entry = { spec, categories: [id] };
        byId.set(spec.id, entry);
        out.push(entry);
      }
    }
  }
  return out;
}

/** Formats a backend or frontend category slug into a short readable service label. */
export function categoryShortLabel(raw: string): string {
  const id = toFrontendCategoryId(raw);
  return id ? categories[id].shortTitle : raw.toUpperCase();
}
