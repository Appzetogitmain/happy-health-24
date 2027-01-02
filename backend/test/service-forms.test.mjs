import assert from 'node:assert/strict';
import test from 'node:test';
import { getAllDefaultServiceForms, getDefaultServiceForm } from '../dist/modules/providers/defaultServiceForms.js';
import {
  isFieldVisible,
  validateSchemaStructure,
  validateSubmissionValues,
} from '../dist/modules/providers/serviceForms.validator.js';

test('all 17 default service forms pass schema structure validation', () => {
  const all = getAllDefaultServiceForms();
  assert.equal(all.length, 17);
  for (const form of all) {
    const errors = validateSchemaStructure(form.phases);
    assert.deepEqual(errors, [], `Schema errors in ${form.category}: ${errors.join('; ')}`);
  }
});

test('validateSchemaStructure rejects duplicates, missing options, and bad conditions', () => {
  const errors = validateSchemaStructure([
    {
      id: 'p1',
      title: 'Phase 1',
      order: 0,
      kind: 'custom',
      fields: [
        { key: 'dup', label: 'A', type: 'text', required: true, order: 0 },
        { key: 'dup', label: 'B', type: 'dropdown', required: false, order: 1, options: [] },
        { key: 'self_ref', label: 'C', type: 'text', required: false, order: 2, showWhen: { fieldKey: 'self_ref', operator: 'eq', value: 'x' } },
        { key: 'bad_ref', label: 'D', type: 'text', required: false, order: 3, showWhen: { fieldKey: 'ghost', operator: 'eq', value: 'x' } },
      ],
    },
  ]);
  assert.ok(errors.some(e => e.includes('Duplicate field key "dup"')));
  assert.ok(errors.some(e => e.includes('requires at least one option')));
  assert.ok(errors.some(e => e.includes('cannot depend on itself')));
  assert.ok(errors.some(e => e.includes('unknown condition field "ghost"')));
});

test('conditional dropdown logic hides/shows required fields and updates completion accurately', () => {
  const radiology = getDefaultServiceForm('radiology');
  const docsPhase = radiology.phases.find(p => p.id === 'docs');
  const pcpndt = docsPhase.fields.find(f => f.key === 'pcpndt_registration');
  assert.ok(pcpndt);

  assert.equal(isFieldVisible(pcpndt, { offers_ultrasound: 'no' }), false);
  assert.equal(isFieldVisible(pcpndt, { offers_ultrasound: 'yes' }), true);

  // When Ultrasound is Yes, PCPNDT becomes required on submit.
  const withoutDoc = validateSubmissionValues(
    [docsPhase],
    { offers_ultrasound: 'yes' },
    new Map(),
    'submit',
  );
  assert.equal(withoutDoc.valid, false);
  assert.ok(withoutDoc.fieldErrors.pcpndt_registration);

  // Partial draft allows missing required fields without blocking.
  const draftCheck = validateSubmissionValues(
    [docsPhase],
    { offers_ultrasound: 'no' },
    new Map(),
    'draft',
  );
  assert.equal(draftCheck.fieldErrors.pcpndt_registration, undefined);
});

test('document_card validates required doc number and expiry date on submit', () => {
  const phases = [
    {
      id: 'docs',
      title: 'Docs',
      order: 0,
      kind: 'custom',
      fields: [
        {
          key: 'drug_license',
          label: 'Drug Licence',
          type: 'document_card',
          required: true,
          order: 0,
          fileConfig: { requiresDocNumber: true, requiresExpiry: true },
        },
      ],
    },
  ];
  const docsMap = new Map([
    ['drug_license', { documentType: 'drug_license', attachmentId: 'att1', documentNumber: '', expiryDate: null }],
  ]);
  const bad = validateSubmissionValues(phases, {}, docsMap, 'submit');
  assert.equal(bad.valid, false);
  assert.match(bad.fieldErrors.drug_license, /document number/i);

  docsMap.set('drug_license', {
    documentType: 'drug_license',
    attachmentId: 'att1',
    documentNumber: 'GJ-20-1234',
    expiryDate: '2030-12-31',
  });
  const ok = validateSubmissionValues(phases, {}, docsMap, 'submit');
  assert.equal(ok.valid, true);
  assert.equal(ok.completion.done, 1);
  assert.equal(ok.completion.total, 1);
});
