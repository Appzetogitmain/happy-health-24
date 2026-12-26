import type { DirectoryEntry } from '../types';
import { DEMO_TODAY } from './demoRules.ts';

const columns = ['directoryType', 'name', 'category', 'district', 'state', 'helpline'] as const;

function parseRows(csv: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < csv.length; i += 1) {
    const char = csv[i];
    if (char === '"') {
      if (quoted && csv[i + 1] === '"') { cell += '"'; i += 1; }
      else quoted = !quoted;
    } else if (char === ',' && !quoted) {
      row.push(cell.trim()); cell = '';
    } else if ((char === '\n' || char === '\r') && !quoted) {
      if (char === '\r' && csv[i + 1] === '\n') i += 1;
      row.push(cell.trim());
      if (row.some(Boolean)) rows.push(row);
      row = []; cell = '';
    } else cell += char;
  }
  if (quoted) throw new Error('Unclosed quoted field');
  row.push(cell.trim());
  if (row.some(Boolean)) rows.push(row);
  return rows;
}

export function previewDirectoryCsv(csv: string): { rows: DirectoryEntry[]; errors: { row: number; message: string }[] } {
  const parsed = parseRows(csv.replace(/^\uFEFF/, ''));
  if (!parsed.length || columns.some((column, index) => parsed[0][index] !== column) || parsed[0].length !== columns.length) {
    throw new Error(`CSV header must be ${columns.join(',')}`);
  }
  const rows: DirectoryEntry[] = [];
  const errors: { row: number; message: string }[] = [];
  parsed.slice(1).forEach((fields, index) => {
    const [directoryType, name, category, district, state, helpline] = fields;
    if (fields.length !== columns.length || !['PM-JAY', 'Hospital', 'Insurer'].includes(directoryType) ||
      !name || !category || !district || !state || (helpline && !/^[+\d ()-]{7,20}$/.test(helpline))) {
      errors.push({ row: index + 2, message: 'Invalid type, required field, or helpline' });
      return;
    }
    rows.push({ id: `DIR-CSV-${index + 2}`, directoryType: directoryType as DirectoryEntry['directoryType'],
      name, category, district, state, helpline, lastUpdated: DEMO_TODAY });
  });
  return { rows, errors };
}
