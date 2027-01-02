import {
  SERVICE_FORM_FIELD_TYPES,
  type ServiceFormFieldDef,
  type ServiceFormPhaseDef,
} from './serviceForms.model.js';

const CHOICE_TYPES = new Set(['dropdown', 'radio', 'multiselect']);
const FILE_TYPES = new Set(['file', 'document_card']);
const FIELD_TYPE_SET = new Set<string>(SERVICE_FORM_FIELD_TYPES);
const KEY_REGEX = /^[a-z0-9_]{2,60}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export function isFieldVisible(
  field: Pick<ServiceFormFieldDef, 'showWhen'>,
  values: Record<string, unknown>,
): boolean {
  const cond = field.showWhen;
  if (!cond || !cond.fieldKey) return true;
  const actual = values[cond.fieldKey];
  switch (cond.operator) {
    case 'truthy':
      return Boolean(actual) && actual !== 'false' && (!Array.isArray(actual) || actual.length > 0);
    case 'eq':
      if (Array.isArray(actual)) return actual.includes(cond.value);
      return actual === cond.value;
    case 'neq':
      if (Array.isArray(actual)) return !actual.includes(cond.value);
      return actual !== cond.value;
    case 'in': {
      const allowed = Array.isArray(cond.value) ? cond.value : [cond.value];
      if (Array.isArray(actual)) return actual.some(v => allowed.includes(v));
      return allowed.includes(actual as string | number | boolean);
    }
    default:
      return true;
  }
}

export function validateSchemaStructure(phases: ServiceFormPhaseDef[]): string[] {
  const errors: string[] = [];
  if (!Array.isArray(phases) || phases.length === 0) {
    return ['Form must have at least one phase'];
  }
  const phaseIds = new Set<string>();
  const allFieldKeys = new Set<string>();

  for (const phase of phases) {
    if (!KEY_REGEX.test(phase.id)) {
      errors.push(`Invalid phase id "${phase.id}" (use lowercase letters, numbers, underscores)`);
    }
    if (phaseIds.has(phase.id)) {
      errors.push(`Duplicate phase id "${phase.id}"`);
    }
    phaseIds.add(phase.id);
    if (!phase.title?.trim()) {
      errors.push(`Phase "${phase.id}" requires a title`);
    }
    for (const field of phase.fields ?? []) {
      if (!KEY_REGEX.test(field.key)) {
        errors.push(`Invalid field key "${field.key}" (use lowercase letters, numbers, underscores)`);
      }
      if (allFieldKeys.has(field.key)) {
        errors.push(`Duplicate field key "${field.key}"`);
      }
      allFieldKeys.add(field.key);
      if (!FIELD_TYPE_SET.has(field.type)) {
        errors.push(`Unsupported field type "${field.type}" on "${field.key}"`);
      }
      if (CHOICE_TYPES.has(field.type)) {
        if (!Array.isArray(field.options) || field.options.length === 0) {
          errors.push(`Field "${field.key}" (${field.type}) requires at least one option`);
        } else {
          const optVals = new Set<string>();
          for (const opt of field.options) {
            if (!opt.value?.trim() || !opt.label?.trim()) {
              errors.push(`Field "${field.key}" has an option with empty value or label`);
            }
            if (optVals.has(opt.value)) {
              errors.push(`Field "${field.key}" has duplicate option value "${opt.value}"`);
            }
            optVals.add(opt.value);
          }
        }
      }
      if (field.validation?.pattern) {
        try {
          new RegExp(field.validation.pattern);
        } catch {
          errors.push(`Field "${field.key}" has an invalid regex pattern`);
        }
      }
    }
  }

  // Verify conditional references point to real fields (not self).
  for (const phase of phases) {
    for (const field of phase.fields ?? []) {
      if (field.showWhen?.fieldKey) {
        if (field.showWhen.fieldKey === field.key) {
          errors.push(`Field "${field.key}" cannot depend on itself`);
        } else if (!allFieldKeys.has(field.showWhen.fieldKey)) {
          errors.push(`Field "${field.key}" references unknown condition field "${field.showWhen.fieldKey}"`);
        }
      }
    }
  }

  return errors;
}

export type SubmittedDocLookup = {
  documentType: string;
  attachmentId?: string | null;
  documentNumber?: string;
  expiryDate?: string | null;
  reviewStatus?: string;
};

export function hasFieldValue(
  field: ServiceFormFieldDef,
  values: Record<string, unknown>,
  docsByType: Map<string, SubmittedDocLookup>,
): boolean {
  const raw = values[field.key];
  if (FILE_TYPES.has(field.type)) {
    const doc = docsByType.get(field.key) ?? (field.sharedKey ? docsByType.get(field.sharedKey) : undefined);
    if (doc) return true;
    if (raw && typeof raw === 'object') {
      const obj = raw as Record<string, unknown>;
      return Boolean(obj.attachmentId || obj.documentSubmissionId || obj.uri);
    }
    return typeof raw === 'string' && raw.trim().length > 0;
  }
  if (field.type === 'checkbox' || field.type === 'toggle') {
    return field.required ? raw === true : raw !== undefined && raw !== null;
  }
  if (field.type === 'multiselect') {
    return Array.isArray(raw) && raw.length > 0;
  }
  if (field.type === 'number') {
    return raw !== undefined && raw !== null && raw !== '' && Number.isFinite(Number(raw));
  }
  return typeof raw === 'string' && raw.trim().length > 0;
}

export function validateSubmissionValues(
  phases: ServiceFormPhaseDef[],
  values: Record<string, unknown>,
  docsByType: Map<string, SubmittedDocLookup>,
  mode: 'draft' | 'submit',
  todayDateOnly?: string,
): {
  valid: boolean;
  fieldErrors: Record<string, string>;
  completion: {
    done: number;
    total: number;
    phases: Array<{ id: string; title: string; done: number; total: number }>;
  };
} {
  const fieldErrors: Record<string, string> = {};
  const today = todayDateOnly ?? new Date().toISOString().slice(0, 10);
  let totalReq = 0;
  let doneReq = 0;
  const phaseProgress: Array<{ id: string; title: string; done: number; total: number }> = [];

  for (const phase of phases) {
    let pTotal = 0;
    let pDone = 0;

    for (const field of phase.fields ?? []) {
      if (!isFieldVisible(field, values)) continue;
      const raw = values[field.key];
      const filled = hasFieldValue(field, values, docsByType);

      if (field.required) {
        pTotal += 1;
        totalReq += 1;
        if (filled) {
          pDone += 1;
          doneReq += 1;
        }
      }

      if (mode === 'submit' && field.required && !filled) {
        fieldErrors[field.key] = FILE_TYPES.has(field.type)
          ? `${field.label} is required (upload document)`
          : field.type === 'checkbox' || field.type === 'toggle'
            ? `Please confirm ${field.label}`
            : `${field.label} is required`;
        continue;
      }

      if (!filled) continue;

      if (FILE_TYPES.has(field.type)) {
        if (mode === 'submit' && field.type === 'document_card') {
          const doc = docsByType.get(field.key) ?? (field.sharedKey ? docsByType.get(field.sharedKey) : undefined);
          const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
          const docNum = String(doc?.documentNumber ?? obj.documentNumber ?? '').trim();
          const expiry = String(doc?.expiryDate ?? obj.expiryDate ?? '').trim();
          if (field.fileConfig?.requiresDocNumber && !docNum) {
            fieldErrors[field.key] = `Enter document number for ${field.label}`;
          } else if (field.fileConfig?.requiresExpiry && !DATE_ONLY_REGEX.test(expiry)) {
            fieldErrors[field.key] = `Enter valid expiry date (YYYY-MM-DD) for ${field.label}`;
          }
        }
        continue;
      }

      const v = field.validation;
      if (field.type === 'number') {
        const num = Number(raw);
        if (!Number.isFinite(num)) {
          fieldErrors[field.key] = `${field.label} must be a valid number`;
        } else {
          if (v?.min !== undefined && num < v.min) fieldErrors[field.key] = `${field.label} must be at least ${v.min}`;
          if (v?.max !== undefined && num > v.max) fieldErrors[field.key] = `${field.label} must be at most ${v.max}`;
        }
      } else if (field.type === 'email' && typeof raw === 'string') {
        if (!EMAIL_REGEX.test(raw.trim())) fieldErrors[field.key] = 'Enter a valid email address';
      } else if (field.type === 'date' && typeof raw === 'string') {
        const dateStr = raw.trim();
        if (!DATE_ONLY_REGEX.test(dateStr)) {
          fieldErrors[field.key] = 'Use YYYY-MM-DD date format';
        } else if (v?.noPastDate && dateStr < today) {
          fieldErrors[field.key] = `${field.label} cannot be in the past`;
        }
      } else if (field.type === 'dropdown' || field.type === 'radio') {
        const allowed = new Set((field.options ?? []).map(o => o.value));
        if (allowed.size > 0 && !allowed.has(String(raw))) {
          fieldErrors[field.key] = `Select a valid option for ${field.label}`;
        }
      } else if (field.type === 'multiselect') {
        if (!Array.isArray(raw)) {
          fieldErrors[field.key] = `${field.label} must be a list of selections`;
        } else {
          const allowed = new Set((field.options ?? []).map(o => o.value));
          if (allowed.size > 0 && raw.some(x => !allowed.has(String(x)))) {
            fieldErrors[field.key] = `Invalid selection in ${field.label}`;
          }
        }
      } else if ((field.type === 'text' || field.type === 'textarea' || field.type === 'phone') && typeof raw === 'string') {
        const trimmed = raw.trim();
        if (v?.minLength !== undefined && trimmed.length < v.minLength) {
          fieldErrors[field.key] = `${field.label} must be at least ${v.minLength} characters`;
        } else if (v?.maxLength !== undefined && trimmed.length > v.maxLength) {
          fieldErrors[field.key] = `${field.label} must be at most ${v.maxLength} characters`;
        } else if (v?.pattern && !new RegExp(v.pattern).test(trimmed)) {
          fieldErrors[field.key] = v.patternMessage || `Invalid format for ${field.label}`;
        }
      }
    }

    phaseProgress.push({ id: phase.id, title: phase.title, done: pDone, total: pTotal });
  }

  return {
    valid: Object.keys(fieldErrors).length === 0,
    fieldErrors,
    completion: { done: doneReq, total: totalReq, phases: phaseProgress },
  };
}
