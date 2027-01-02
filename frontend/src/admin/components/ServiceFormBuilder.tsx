import {
  ArrowDown,
  ArrowUp,
  Copy,
  Eye,
  Plus,
  RotateCcw,
  Save,
  Send,
  Settings2,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  fetchAdminServiceForm,
  publishAdminServiceForm,
  saveAdminServiceFormDraft,
  seedAdminServiceFormDefaults,
  type AdminServiceFormDetail,
  type ServiceFormFieldDef,
  type ServiceFormFieldType,
  type ServiceFormPhaseDef,
  type ServiceFormSchemaPayload,
} from '../../lib/api';
import { StatusBadge } from './ui';

const FIELD_TYPES: Array<{ value: ServiceFormFieldType; label: string }> = [
  { value: 'text', label: 'Text' },
  { value: 'textarea', label: 'Long text' },
  { value: 'number', label: 'Number' },
  { value: 'phone', label: 'Phone' },
  { value: 'email', label: 'Email' },
  { value: 'date', label: 'Date' },
  { value: 'dropdown', label: 'Dropdown' },
  { value: 'radio', label: 'Radio choice' },
  { value: 'multiselect', label: 'Multi-select chips' },
  { value: 'checkbox', label: 'Checkbox' },
  { value: 'toggle', label: 'Toggle switch' },
  { value: 'file', label: 'File upload' },
  { value: 'document_card', label: 'Document card (photo + no. + expiry)' },
];

const CHOICE_TYPES = new Set<ServiceFormFieldType>(['dropdown', 'radio', 'multiselect']);
const FILE_TYPES = new Set<ServiceFormFieldType>(['file', 'document_card']);

function toKey(raw: string, fallback = 'item'): string {
  const slug = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 56);
  return slug.length >= 2 ? slug : fallback;
}

function uniqueKey(base: string, existing: Set<string>): string {
  const clean = toKey(base, 'field');
  if (!existing.has(clean)) return clean;
  let i = 2;
  while (existing.has(`${clean}_${i}`)) i += 1;
  return `${clean}_${i}`;
}

export function ServiceFormBuilder({
  category,
  title,
  readOnly = false,
}: {
  category: string;
  title: string;
  readOnly?: boolean;
}) {
  const [meta, setMeta] = useState<AdminServiceFormDetail | null>(null);
  const [form, setForm] = useState<ServiceFormSchemaPayload>({
    title,
    subtitle: '',
    complianceNote: '',
    adminChecklist: [],
    phases: [],
  });
  const [selectedPhaseId, setSelectedPhaseId] = useState<string>('');
  const [selectedFieldKey, setSelectedFieldKey] = useState<string>('');
  const [showSettings, setShowSettings] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [newChecklistLine, setNewChecklistLine] = useState('');

  const applyServerDetail = (detail: AdminServiceFormDetail) => {
    setMeta(detail);
    const source = detail.draft ?? detail.published ?? detail.defaultTemplate;
    if (source) {
      setForm({
        title: source.title ?? title,
        subtitle: source.subtitle ?? '',
        complianceNote: source.complianceNote ?? '',
        adminChecklist: source.adminChecklist ?? [],
        phases: (source.phases ?? []).map((p, i) => ({ ...p, order: i })),
      });
      const firstPhase = source.phases?.[0];
      setSelectedPhaseId(firstPhase?.id ?? '');
      setSelectedFieldKey(firstPhase?.fields?.[0]?.key ?? '');
    }
    setDirty(false);
  };

  const load = async () => {
    setLoading(true);
    setError('');
    setMsg('');
    try {
      const detail = await fetchAdminServiceForm(category);
      applyServerDetail(detail);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load form builder');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [category]);

  const allFields = useMemo(
    () => form.phases.flatMap(p => p.fields.map(f => ({ ...f, phaseTitle: p.title }))),
    [form.phases],
  );
  const allKeys = useMemo(() => new Set(allFields.map(f => f.key)), [allFields]);
  const selectedPhase = form.phases.find(p => p.id === selectedPhaseId) ?? form.phases[0] ?? null;
  const selectedField = selectedPhase?.fields.find(f => f.key === selectedFieldKey) ?? null;

  const updateForm = (updater: (prev: ServiceFormSchemaPayload) => ServiceFormSchemaPayload) => {
    setForm(prev => updater(prev));
    setDirty(true);
    setMsg('');
  };

  const addPhase = () => {
    const existingIds = new Set(form.phases.map(p => p.id));
    const id = uniqueKey(`phase_${form.phases.length + 1}`, existingIds);
    const next: ServiceFormPhaseDef = {
      id,
      title: `Phase ${form.phases.length + 1}`,
      description: '',
      order: form.phases.length,
      kind: 'custom',
      fields: [],
    };
    updateForm(prev => ({ ...prev, phases: [...prev.phases, next] }));
    setSelectedPhaseId(id);
    setSelectedFieldKey('');
  };

  const movePhase = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= form.phases.length) return;
    updateForm(prev => {
      const next = [...prev.phases];
      const [moved] = next.splice(idx, 1);
      next.splice(target, 0, moved!);
      return { ...prev, phases: next.map((p, i) => ({ ...p, order: i })) };
    });
  };

  const deletePhase = (phaseId: string) => {
    if (form.phases.length <= 1) {
      setError('A form needs at least one phase.');
      return;
    }
    updateForm(prev => {
      const next = prev.phases.filter(p => p.id !== phaseId).map((p, i) => ({ ...p, order: i }));
      if (selectedPhaseId === phaseId) {
        setSelectedPhaseId(next[0]?.id ?? '');
        setSelectedFieldKey(next[0]?.fields[0]?.key ?? '');
      }
      return { ...prev, phases: next };
    });
  };

  const updatePhase = (phaseId: string, patch: Partial<ServiceFormPhaseDef>) => {
    updateForm(prev => ({
      ...prev,
      phases: prev.phases.map(p => (p.id === phaseId ? { ...p, ...patch } : p)),
    }));
  };

  const addField = (type: ServiceFormFieldType = 'text') => {
    if (!selectedPhase) return;
    const key = uniqueKey(`${type}_field`, allKeys);
    const field: ServiceFormFieldDef = {
      key,
      label: `New ${FIELD_TYPES.find(t => t.value === type)?.label ?? 'field'}`,
      type,
      required: false,
      order: selectedPhase.fields.length,
      placeholder: '',
      helperText: '',
      sharedKey: null,
      options: CHOICE_TYPES.has(type) ? [{ value: 'option_1', label: 'Option 1' }, { value: 'option_2', label: 'Option 2' }] : [],
      fileConfig: FILE_TYPES.has(type)
        ? {
            acceptedMime: ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'],
            maxSizeMb: 10,
            allowCamera: true,
            allowGallery: true,
            requiresDocNumber: type === 'document_card',
            requiresExpiry: type === 'document_card',
          }
        : null,
      validation: null,
      showWhen: null,
    };
    updatePhase(selectedPhase.id, { fields: [...selectedPhase.fields, field] });
    setSelectedFieldKey(key);
  };

  const updateField = (fieldKey: string, patch: Partial<ServiceFormFieldDef>) => {
    if (!selectedPhase) return;
    const nextFields = selectedPhase.fields.map(f => (f.key === fieldKey ? { ...f, ...patch } : f));
    updatePhase(selectedPhase.id, { fields: nextFields });
    if (patch.key && patch.key !== fieldKey) setSelectedFieldKey(patch.key);
  };

  const moveField = (idx: number, dir: -1 | 1) => {
    if (!selectedPhase) return;
    const target = idx + dir;
    if (target < 0 || target >= selectedPhase.fields.length) return;
    const next = [...selectedPhase.fields];
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved!);
    updatePhase(selectedPhase.id, { fields: next.map((f, i) => ({ ...f, order: i })) });
  };

  const duplicateField = (field: ServiceFormFieldDef) => {
    if (!selectedPhase) return;
    const copyKey = uniqueKey(`${field.key}_copy`, allKeys);
    const copy: ServiceFormFieldDef = {
      ...structuredClone(field),
      key: copyKey,
      label: `${field.label} (Copy)`,
      order: selectedPhase.fields.length,
    };
    updatePhase(selectedPhase.id, { fields: [...selectedPhase.fields, copy] });
    setSelectedFieldKey(copyKey);
  };

  const deleteField = (fieldKey: string) => {
    if (!selectedPhase) return;
    const next = selectedPhase.fields.filter(f => f.key !== fieldKey).map((f, i) => ({ ...f, order: i }));
    updatePhase(selectedPhase.id, { fields: next });
    if (selectedFieldKey === fieldKey) setSelectedFieldKey(next[0]?.key ?? '');
  };

  const saveDraft = async () => {
    setBusy(true);
    setError('');
    setMsg('');
    try {
      const saved = await saveAdminServiceFormDraft(category, form);
      const detail = await fetchAdminServiceForm(category);
      setMeta(detail);
      setDirty(false);
      setMsg(`Saved draft v${saved.version}. Click Publish to make it live for new partner submissions.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to save draft');
    } finally {
      setBusy(false);
    }
  };

  const publish = async () => {
    setBusy(true);
    setError('');
    setMsg('');
    try {
      if (dirty || !meta?.draft) {
        await saveAdminServiceFormDraft(category, form);
      }
      const published = await publishAdminServiceForm(category);
      const detail = await fetchAdminServiceForm(category);
      applyServerDetail(detail);
      setMsg(`Published v${published.version}! New enrollments will use this form. Existing drafts stay on their version.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to publish form');
    } finally {
      setBusy(false);
    }
  };

  const resetToDefaults = async () => {
    if (!window.confirm(`Reset draft for ${title} to the built-in default template?`)) return;
    setBusy(true);
    setError('');
    setMsg('');
    try {
      await seedAdminServiceFormDefaults(category);
      const detail = await fetchAdminServiceForm(category);
      applyServerDetail(detail);
      setMsg('Loaded default template into draft. Review and click Publish when ready.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load default template');
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return <div className="rounded-xl border border-hh-line bg-hh-surface p-6 text-xs text-hh-sub">Loading form builder…</div>;
  }

  const totalFields = allFields.length;

  return (
    <div className="space-y-4">
      {/* Header Toolbar */}
      <div className="rounded-xl border border-hh-line bg-hh-surface p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-semibold text-hh-ink">Onboarding Form Builder — {title}</h2>
            {meta?.published ? (
              <StatusBadge label={`Live v${meta.published.version}`} tone="good" />
            ) : (
              <StatusBadge label="Using default template" tone="warn" />
            )}
            {meta?.draft && <StatusBadge label={`Draft v${meta.draft.version}`} tone="info" />}
            {dirty && <StatusBadge label="Unsaved edits" tone="warn" />}
          </div>
          <p className="text-xs text-hh-sub">
            {form.phases.length} phase(s) · {totalFields} field(s). Drafts stay on the version partners started. Super Admin only.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowSettings(s => !s)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-hh-line px-3 py-2 text-xs font-medium text-hh-ink cursor-pointer"
          >
            <Settings2 className="h-3.5 w-3.5" />
            Settings
          </button>
          <button
            type="button"
            onClick={() => setShowPreview(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-hh-line px-3 py-2 text-xs font-medium text-hh-ink cursor-pointer"
          >
            <Eye className="h-3.5 w-3.5" />
            Preview
          </button>
          {!readOnly && (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => void resetToDefaults()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-hh-line px-3 py-2 text-xs font-medium text-hh-sub hover:text-hh-ink cursor-pointer disabled:opacity-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Defaults
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void saveDraft()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-hh-line bg-hh-bg px-3 py-2 text-xs font-medium text-hh-ink cursor-pointer disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" />
                Save draft
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void publish()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-hh-primary px-4 py-2 text-xs font-medium text-white cursor-pointer disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                {busy ? 'Publishing…' : 'Publish'}
              </button>
            </>
          )}
        </div>
      </div>

      {error && <div className="rounded-lg border border-hh-red/20 bg-hh-red-tint px-4 py-2.5 text-xs text-hh-bad">{error}</div>}
      {msg && <div className="rounded-lg border border-hh-green/20 bg-hh-green-tint px-4 py-2.5 text-xs text-hh-good">{msg}</div>}

      {/* Form Header / Compliance / Admin Checklist Settings */}
      {showSettings && (
        <div className="hh-admin-tab-enter rounded-xl border border-hh-line bg-hh-surface p-4 space-y-3 text-xs">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1">
              <span className="font-medium text-hh-sub">Hero title</span>
              <input
                value={form.title}
                onChange={e => updateForm(p => ({ ...p, title: e.target.value }))}
                className="w-full rounded-lg border border-hh-line bg-hh-bg px-3 py-2 text-xs text-hh-ink"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-medium text-hh-sub">Subtitle / Authority</span>
              <input
                value={form.subtitle}
                onChange={e => updateForm(p => ({ ...p, subtitle: e.target.value }))}
                className="w-full rounded-lg border border-hh-line bg-hh-bg px-3 py-2 text-xs text-hh-ink"
              />
            </label>
          </div>
          <label className="block space-y-1">
            <span className="font-medium text-hh-sub">Compliance notice banner (optional)</span>
            <input
              value={form.complianceNote}
              onChange={e => updateForm(p => ({ ...p, complianceNote: e.target.value }))}
              placeholder="e.g. Schedule X and narcotic medicines are strictly blocked."
              className="w-full rounded-lg border border-hh-line bg-hh-bg px-3 py-2 text-xs text-hh-ink"
            />
          </label>
          <div className="space-y-1.5">
            <span className="font-medium text-hh-sub">Reviewer checklist</span>
            <div className="space-y-1">
              {form.adminChecklist.map((chk, idx) => (
                <div key={idx} className="flex items-center gap-2 rounded border border-hh-line bg-hh-bg px-2.5 py-1.5">
                  <span className="flex-1 text-hh-ink">{chk}</span>
                  <button
                    type="button"
                    onClick={() => updateForm(p => ({ ...p, adminChecklist: p.adminChecklist.filter((_, i) => i !== idx) }))}
                    className="text-hh-bad cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                value={newChecklistLine}
                onChange={e => setNewChecklistLine(e.target.value)}
                placeholder="Add reviewer checklist item"
                className="flex-1 rounded-lg border border-hh-line bg-hh-bg px-3 py-1.5 text-xs text-hh-ink"
              />
              <button
                type="button"
                onClick={() => {
                  const line = newChecklistLine.trim();
                  if (!line) return;
                  updateForm(p => ({ ...p, adminChecklist: [...p.adminChecklist, line] }));
                  setNewChecklistLine('');
                }}
                className="rounded-lg border border-hh-line px-3 py-1.5 text-xs font-medium text-hh-ink cursor-pointer"
              >
                + Add
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3-Column Builder Workspace */}
      <div className="grid gap-4 lg:grid-cols-12">
        {/* Column 1: Phases */}
        <div className="lg:col-span-3 rounded-xl border border-hh-line bg-hh-surface p-3 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-hh-ink">Phases ({form.phases.length})</h3>
            {!readOnly && (
              <button
                type="button"
                onClick={addPhase}
                className="inline-flex items-center gap-1 rounded-md border border-hh-line px-2 py-1 text-[11px] font-medium text-hh-ink cursor-pointer"
              >
                <Plus className="h-3 w-3" />
                Add phase
              </button>
            )}
          </div>
          <div className="space-y-1.5">
            {form.phases.map((phase, idx) => {
              const active = selectedPhase?.id === phase.id;
              return (
                <div
                  key={phase.id}
                  onClick={() => {
                    setSelectedPhaseId(phase.id);
                    setSelectedFieldKey(phase.fields[0]?.key ?? '');
                  }}
                  className={`rounded-lg border p-2.5 text-xs cursor-pointer transition-colors ${
                    active ? 'border-hh-primary bg-hh-primary/5' : 'border-hh-line bg-hh-bg hover:border-hh-ink/30'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-semibold text-hh-ink truncate">{idx + 1}. {phase.title}</div>
                      <div className="text-[11px] text-hh-sub">
                        {phase.fields.length} fields · {phase.kind === 'shared_kyc' ? 'Shared KYC' : 'Custom'}
                      </div>
                    </div>
                    {!readOnly && (
                      <div className="flex items-center gap-0.5 shrink-0" onClick={e => e.stopPropagation()}>
                        <button type="button" onClick={() => movePhase(idx, -1)} disabled={idx === 0} className="p-1 text-hh-sub disabled:opacity-30 cursor-pointer"><ArrowUp className="h-3 w-3" /></button>
                        <button type="button" onClick={() => movePhase(idx, 1)} disabled={idx === form.phases.length - 1} className="p-1 text-hh-sub disabled:opacity-30 cursor-pointer"><ArrowDown className="h-3 w-3" /></button>
                        <button type="button" onClick={() => deletePhase(phase.id)} className="p-1 text-hh-bad cursor-pointer"><Trash2 className="h-3 w-3" /></button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          {selectedPhase && !readOnly && (
            <div className="border-t border-hh-line pt-3 space-y-2 text-xs">
              <div className="font-semibold text-hh-ink">Edit phase</div>
              <input
                value={selectedPhase.title}
                onChange={e => updatePhase(selectedPhase.id, { title: e.target.value })}
                placeholder="Phase title"
                className="w-full rounded border border-hh-line bg-hh-bg px-2.5 py-1.5 text-xs text-hh-ink"
              />
              <input
                value={selectedPhase.description ?? ''}
                onChange={e => updatePhase(selectedPhase.id, { description: e.target.value })}
                placeholder="Short description"
                className="w-full rounded border border-hh-line bg-hh-bg px-2.5 py-1.5 text-xs text-hh-ink"
              />
              <select
                value={selectedPhase.kind}
                onChange={e => updatePhase(selectedPhase.id, { kind: e.target.value as 'shared_kyc' | 'custom' })}
                className="w-full rounded border border-hh-line bg-hh-bg px-2.5 py-1.5 text-xs text-hh-ink"
              >
                <option value="custom">Custom phase</option>
                <option value="shared_kyc">Shared KYC phase</option>
              </select>
            </div>
          )}
        </div>

        {/* Column 2: Fields in Selected Phase */}
        <div className="lg:col-span-4 rounded-xl border border-hh-line bg-hh-surface p-3 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-semibold text-hh-ink">
              Fields — {selectedPhase?.title ?? '—'} ({selectedPhase?.fields.length ?? 0})
            </h3>
            {!readOnly && selectedPhase && (
              <select
                defaultValue=""
                onChange={e => {
                  if (!e.target.value) return;
                  addField(e.target.value as ServiceFormFieldType);
                  e.target.value = '';
                }}
                className="rounded-md border border-hh-line bg-hh-bg px-2 py-1 text-[11px] font-medium text-hh-ink cursor-pointer"
              >
                <option value="">+ Add field…</option>
                {FIELD_TYPES.map(t => (
                  <option key={t.value} value={t.value}>{t.label}</option>
                ))}
              </select>
            )}
          </div>

          {!selectedPhase || selectedPhase.fields.length === 0 ? (
            <p className="rounded-lg border border-dashed border-hh-line p-4 text-center text-xs text-hh-sub">
              No fields in this phase yet. Use “+ Add field” above.
            </p>
          ) : (
            <div className="space-y-1.5 max-h-[560px] overflow-y-auto pr-1">
              {selectedPhase.fields.map((field, idx) => {
                const active = selectedFieldKey === field.key;
                return (
                  <div
                    key={field.key}
                    onClick={() => setSelectedFieldKey(field.key)}
                    className={`rounded-lg border p-2.5 text-xs cursor-pointer transition-colors ${
                      active ? 'border-hh-primary bg-hh-primary/5' : 'border-hh-line bg-hh-bg hover:border-hh-ink/30'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 space-y-1">
                        <div className="font-semibold text-hh-ink truncate">{field.label}</div>
                        <div className="flex flex-wrap items-center gap-1 text-[10px]">
                          <span className="rounded bg-hh-surface px-1.5 py-0.5 border border-hh-line text-hh-sub">{field.type}</span>
                          {field.required && <span className="rounded bg-hh-red-tint px-1.5 py-0.5 text-hh-bad font-medium">Required</span>}
                          {field.sharedKey && <span className="rounded bg-hh-green-tint px-1.5 py-0.5 text-hh-good font-medium">Shared</span>}
                          {field.showWhen?.fieldKey && <span className="rounded bg-hh-amber-tint/70 px-1.5 py-0.5 text-hh-ink">Conditional</span>}
                        </div>
                      </div>
                      {!readOnly && (
                        <div className="flex items-center gap-0.5 shrink-0" onClick={e => e.stopPropagation()}>
                          <button type="button" onClick={() => moveField(idx, -1)} disabled={idx === 0} className="p-1 text-hh-sub disabled:opacity-30 cursor-pointer"><ArrowUp className="h-3 w-3" /></button>
                          <button type="button" onClick={() => moveField(idx, 1)} disabled={idx === selectedPhase.fields.length - 1} className="p-1 text-hh-sub disabled:opacity-30 cursor-pointer"><ArrowDown className="h-3 w-3" /></button>
                          <button type="button" onClick={() => duplicateField(field)} title="Duplicate" className="p-1 text-hh-sub cursor-pointer"><Copy className="h-3 w-3" /></button>
                          <button type="button" onClick={() => deleteField(field.key)} title="Delete" className="p-1 text-hh-bad cursor-pointer"><Trash2 className="h-3 w-3" /></button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Column 3: Field Inspector */}
        <div className="lg:col-span-5 rounded-xl border border-hh-line bg-hh-surface p-4 space-y-3 text-xs">
          <h3 className="text-xs font-semibold text-hh-ink">Field Inspector</h3>
          {!selectedField ? (
            <p className="text-hh-sub">Select a field to edit its label, type, options, file rules, and conditions.</p>
          ) : (
            <div className="space-y-3">
              <div className="grid gap-2 sm:grid-cols-2">
                <label className="block space-y-1">
                  <span className="text-hh-sub font-medium">Label</span>
                  <input
                    value={selectedField.label}
                    onChange={e => updateField(selectedField.key, { label: e.target.value })}
                    className="w-full rounded border border-hh-line bg-hh-bg px-2.5 py-1.5 text-xs text-hh-ink"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-hh-sub font-medium">Field key (snake_case)</span>
                  <input
                    value={selectedField.key}
                    onChange={e => {
                      const k = toKey(e.target.value, selectedField.key);
                      if (k !== selectedField.key && !allKeys.has(k)) {
                        updateField(selectedField.key, { key: k });
                      }
                    }}
                    className="w-full rounded border border-hh-line bg-hh-bg px-2.5 py-1.5 text-xs font-mono text-hh-ink"
                  />
                </label>
              </div>

              <div className="grid gap-2 sm:grid-cols-2">
                <label className="block space-y-1">
                  <span className="text-hh-sub font-medium">Input type</span>
                  <select
                    value={selectedField.type}
                    onChange={e => {
                      const t = e.target.value as ServiceFormFieldType;
                      updateField(selectedField.key, {
                        type: t,
                        options: CHOICE_TYPES.has(t) && (!selectedField.options || selectedField.options.length === 0)
                          ? [{ value: 'option_1', label: 'Option 1' }]
                          : selectedField.options,
                        fileConfig: FILE_TYPES.has(t)
                          ? selectedField.fileConfig ?? {
                              acceptedMime: ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'],
                              maxSizeMb: 10,
                              allowCamera: true,
                              allowGallery: true,
                              requiresDocNumber: t === 'document_card',
                              requiresExpiry: t === 'document_card',
                            }
                          : null,
                      });
                    }}
                    className="w-full rounded border border-hh-line bg-hh-bg px-2.5 py-1.5 text-xs text-hh-ink"
                  >
                    {FIELD_TYPES.map(t => (
                      <option key={t.value} value={t.value}>{t.label}</option>
                    ))}
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="text-hh-sub font-medium">Shared key (optional)</span>
                  <input
                    value={selectedField.sharedKey ?? ''}
                    onChange={e => updateField(selectedField.key, { sharedKey: e.target.value.trim() ? toKey(e.target.value, '') : null })}
                    placeholder="e.g. pan_number (auto-fetches)"
                    className="w-full rounded border border-hh-line bg-hh-bg px-2.5 py-1.5 text-xs font-mono text-hh-ink"
                  />
                </label>
              </div>

              <div className="grid gap-2 sm:grid-cols-2">
                <label className="block space-y-1">
                  <span className="text-hh-sub font-medium">Placeholder</span>
                  <input
                    value={selectedField.placeholder ?? ''}
                    onChange={e => updateField(selectedField.key, { placeholder: e.target.value })}
                    className="w-full rounded border border-hh-line bg-hh-bg px-2.5 py-1.5 text-xs text-hh-ink"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-hh-sub font-medium">Helper text</span>
                  <input
                    value={selectedField.helperText ?? ''}
                    onChange={e => updateField(selectedField.key, { helperText: e.target.value })}
                    className="w-full rounded border border-hh-line bg-hh-bg px-2.5 py-1.5 text-xs text-hh-ink"
                  />
                </label>
              </div>

              <label className="inline-flex items-center gap-2 cursor-pointer font-medium text-hh-ink">
                <input
                  type="checkbox"
                  checked={selectedField.required}
                  onChange={e => updateField(selectedField.key, { required: e.target.checked })}
                />
                Required field
              </label>

              {/* Options Editor for dropdown / radio / multiselect */}
              {CHOICE_TYPES.has(selectedField.type) && (
                <div className="border-t border-hh-line pt-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-hh-ink">Options</span>
                    <button
                      type="button"
                      onClick={() => {
                        const opts = selectedField.options ?? [];
                        const nextVal = `option_${opts.length + 1}`;
                        updateField(selectedField.key, { options: [...opts, { value: nextVal, label: `Option ${opts.length + 1}` }] });
                      }}
                      className="text-hh-link font-medium cursor-pointer"
                    >
                      + Add option
                    </button>
                  </div>
                  {(selectedField.options ?? []).map((opt, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <input
                        value={opt.label}
                        onChange={e => {
                          const label = e.target.value;
                          const opts = [...(selectedField.options ?? [])];
                          opts[i] = { value: toKey(label, opt.value), label };
                          updateField(selectedField.key, { options: opts });
                        }}
                        placeholder="Label"
                        className="flex-1 rounded border border-hh-line bg-hh-bg px-2 py-1 text-xs text-hh-ink"
                      />
                      <code className="text-[10px] text-hh-sub">{opt.value}</code>
                      <button
                        type="button"
                        onClick={() => {
                          const opts = (selectedField.options ?? []).filter((_, idx) => idx !== i);
                          updateField(selectedField.key, { options: opts });
                        }}
                        className="text-hh-bad cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* File / Document Card Config */}
              {FILE_TYPES.has(selectedField.type) && (
                <div className="border-t border-hh-line pt-3 space-y-2">
                  <div className="font-semibold text-hh-ink">File / document settings</div>
                  <div className="flex flex-wrap gap-4">
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={selectedField.fileConfig?.allowCamera !== false}
                        onChange={e => updateField(selectedField.key, { fileConfig: { ...selectedField.fileConfig, allowCamera: e.target.checked } })}
                      />
                      Camera
                    </label>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={selectedField.fileConfig?.allowGallery !== false}
                        onChange={e => updateField(selectedField.key, { fileConfig: { ...selectedField.fileConfig, allowGallery: e.target.checked } })}
                      />
                      Gallery
                    </label>
                    {selectedField.type === 'document_card' && (
                      <>
                        <label className="inline-flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(selectedField.fileConfig?.requiresDocNumber)}
                            onChange={e => updateField(selectedField.key, { fileConfig: { ...selectedField.fileConfig, requiresDocNumber: e.target.checked } })}
                          />
                          Ask doc number
                        </label>
                        <label className="inline-flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(selectedField.fileConfig?.requiresExpiry)}
                            onChange={e => updateField(selectedField.key, { fileConfig: { ...selectedField.fileConfig, requiresExpiry: e.target.checked } })}
                          />
                          Ask expiry date
                        </label>
                      </>
                    )}
                  </div>
                </div>
              )}

              {/* Conditional Logic (dropdowns / toggles / radios) */}
              <div className="border-t border-hh-line pt-3 space-y-2">
                <div className="font-semibold text-hh-ink">Show conditionally (optional)</div>
                <div className="grid gap-2 sm:grid-cols-3">
                  <select
                    value={selectedField.showWhen?.fieldKey ?? ''}
                    onChange={e => {
                      const fk = e.target.value;
                      if (!fk) {
                        updateField(selectedField.key, { showWhen: null });
                      } else {
                        updateField(selectedField.key, { showWhen: { fieldKey: fk, operator: 'eq', value: '' } });
                      }
                    }}
                    className="rounded border border-hh-line bg-hh-bg px-2 py-1.5 text-xs text-hh-ink"
                  >
                    <option value="">Always visible</option>
                    {allFields
                      .filter(f => f.key !== selectedField.key && !FILE_TYPES.has(f.type))
                      .map(f => (
                        <option key={f.key} value={f.key}>{f.label}</option>
                      ))}
                  </select>
                  {selectedField.showWhen?.fieldKey && (
                    <>
                      <select
                        value={selectedField.showWhen.operator}
                        onChange={e =>
                          updateField(selectedField.key, {
                            showWhen: { ...selectedField.showWhen!, operator: e.target.value as 'eq' | 'neq' | 'in' | 'truthy' },
                          })
                        }
                        className="rounded border border-hh-line bg-hh-bg px-2 py-1.5 text-xs text-hh-ink"
                      >
                        <option value="eq">Equals</option>
                        <option value="neq">Not equal</option>
                        <option value="truthy">Is checked / ON</option>
                      </select>
                      {selectedField.showWhen.operator !== 'truthy' && (
                        <input
                          value={String(selectedField.showWhen.value ?? '')}
                          onChange={e => {
                            const raw = e.target.value;
                            const val = raw === 'true' ? true : raw === 'false' ? false : raw;
                            updateField(selectedField.key, {
                              showWhen: { ...selectedField.showWhen!, value: val },
                            });
                          }}
                          placeholder="Value (e.g. yes or true)"
                          className="rounded border border-hh-line bg-hh-bg px-2 py-1.5 text-xs text-hh-ink"
                        />
                      )}
                    </>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Live Mobile Preview Modal */}
      {showPreview && (
        <div className="hh-admin-backdrop-enter fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setShowPreview(false)}>
          <div className="hh-admin-modal-enter max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-hh-bg border border-hh-line p-4 space-y-4" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm font-semibold text-hh-ink">{form.title || title}</div>
                <div className="text-xs text-hh-sub">{form.subtitle}</div>
              </div>
              <button type="button" aria-label="Close preview" onClick={() => setShowPreview(false)} className="rounded-full p-1 text-hh-sub hover:text-hh-ink cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {form.phases.map((p, idx) => (
                <span key={p.id} className="whitespace-nowrap rounded-full border border-hh-line bg-hh-surface px-3 py-1 text-xs font-medium text-hh-ink">
                  {idx + 1}. {p.title} ({p.fields.filter(f => f.required).length} req)
                </span>
              ))}
            </div>
            {form.complianceNote && (
              <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-900">
                {form.complianceNote}
              </div>
            )}
            {form.phases.map((p, idx) => (
              <div key={p.id} className="rounded-xl border border-hh-line bg-hh-surface p-3 space-y-2">
                <div className="text-xs font-semibold text-hh-ink">{idx + 1}. {p.title}</div>
                {p.description && <div className="text-[11px] text-hh-sub">{p.description}</div>}
                {p.fields.map(f => (
                  <div key={f.key} className="rounded-lg border border-hh-line bg-hh-bg px-3 py-2 text-xs space-y-0.5">
                    <div className="font-medium text-hh-ink">
                      {f.label} {f.required && <span className="text-hh-bad">*</span>}
                    </div>
                    <div className="text-[11px] text-hh-sub">
                      {f.type}{f.sharedKey ? ` · shared: ${f.sharedKey}` : ''}{f.options?.length ? ` · ${f.options.map(o => o.label).join(', ')}` : ''}
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
