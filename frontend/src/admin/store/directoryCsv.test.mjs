import test from 'node:test';
import assert from 'node:assert/strict';
import { previewDirectoryCsv } from './directoryCsv.ts';

test('CSV preview keeps quoted commas and rejects invalid rows', () => {
  const result = previewDirectoryCsv('directoryType,name,category,district,state,helpline\nHospital,"A, B Clinic",Private,Surat,Gujarat,0265-1234567\nInsurer,Bad,Private,,Gujarat,123');
  assert.equal(result.rows.length, 1);
  assert.equal(result.rows[0].name, 'A, B Clinic');
  assert.deepEqual(result.errors.map(error => error.row), [3]);
});
