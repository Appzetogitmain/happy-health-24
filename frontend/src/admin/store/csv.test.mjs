import test from 'node:test';
import assert from 'node:assert/strict';
import { csvCell } from './csv.ts';

test('CSV exports escape quotes and spreadsheet formulas', () => {
  assert.equal(csvCell('A "Clinic"'), '"A ""Clinic"""');
  assert.equal(csvCell(' =1+1'), '"\' =1+1"');
});
