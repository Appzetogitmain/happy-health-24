/** Digits of an Indian mobile number, without +91 or a leading 0. */
export function cleanPhone(text: string): string {
  let d = text.replace(/\D/g, '');
  if (d.length > 10 && d.startsWith('91')) {
    d = d.slice(2);
  }
  if (d.length > 10 && d.startsWith('0')) {
    d = d.slice(1);
  }
  return d.slice(0, 10);
}
export const isPhone = (digits: string) => /^[6-9]\d{9}$/.test(digits);
export const formatPhone = (digits: string) => (digits.length > 5 ? `${digits.slice(0, 5)} ${digits.slice(5)}` : digits);

/** Adds the separators while typing: 14081962 becomes 14 / 08 / 1962. */
export function maskDate(text: string): string {
  const d = text.replace(/\D/g, '').slice(0, 8);
  return [d.slice(0, 2), d.slice(2, 4), d.slice(4)].filter(Boolean).join(' / ');
}

/** A real calendar date, not in the future and not over 120 years ago. Returns YYYY-MM-DD. */
export function parseBirthDate(text: string, today = new Date()): string | null {
  const m = /^(\d{2}) \/ (\d{2}) \/ (\d{4})$/.exec(text);
  if (!m) {
    return null;
  }
  const [day, month, year] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(year, month - 1, day);
  const real = date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
  if (!real || date > today || year < today.getFullYear() - 120) {
    return null;
  }
  return `${m[3]}-${m[2]}-${m[1]}`;
}

export const isEmail = (text: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(text);
export const isName = (text: string) => text.trim().length >= 3 && /[A-Za-z]{2,}/.test(text);
