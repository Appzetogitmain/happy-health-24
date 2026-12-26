export function csvCell(value: string | number): string {
  const safe = typeof value === 'number' ? String(value) : value.replace(/^\s*[=+@-]/, match => `'${match}`);
  return `"${safe.replaceAll('"', '""')}"`;
}
