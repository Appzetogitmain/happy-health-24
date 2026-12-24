/** Small rules both apps need. No React here, so they can be tested alone. */

/** ₹1,50,000 or ₹629.50. Written by hand because Indian grouping is not available on every phone. */
export function inr(amount: number): string {
  const paise = Math.round(Math.abs(amount) * 100);
  const whole = String(Math.floor(paise / 100));
  const grouped = whole.length > 3 ? `${whole.slice(0, -3).replace(/\B(?=(\d{2})+$)/g, ',')},${whole.slice(-3)}` : whole;
  const rest = paise % 100;
  return `${amount < 0 ? '-' : ''}₹${grouped}${rest ? `.${String(rest).padStart(2, '0')}` : ''}`;
}

const pad = (n: number) => String(n).padStart(2, '0');
/** YYYY-MM-DD in the phone's own time zone, some days from now. */
export function isoDay(offset = 0, now = new Date()): string {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export const cleanPhone = (text: string) => {
  const d = text.replace(/\D/g, '');
  return (d.length > 10 ? d.replace(/^(91|0)/, '') : d).slice(0, 10);
};
export const isPhone = (digits: string) => /^[6-9]\d{9}$/.test(digits);

export type Doc = { uri?: string; /** YYYY-MM-DD */ expires?: string };
export type DocSpec = { id: string; title: string; expires?: boolean };
export type DocState = 'missing' | 'expired' | 'soon' | 'ok';

/** Reminders start 30 days before expiry. On the expiry date itself the document is still good. */
export function docState(spec: DocSpec, doc: Doc | undefined, today = isoDay()): DocState {
  if (!doc?.uri || (spec.expires && !doc.expires)) {
    return 'missing';
  }
  if (!spec.expires) {
    return 'ok';
  }
  const days = (Date.parse(doc.expires!) - Date.parse(today)) / 86400000;
  return days < 0 ? 'expired' : days <= 30 ? 'soon' : 'ok';
}
/** An expired or missing document hides a partner listing and stops a rider getting work. */
export const blocked = (specs: DocSpec[], docs: Record<string, Doc>, today = isoDay()) =>
  specs.some(s => ['missing', 'expired'].includes(docState(s, docs[s.id], today)));

/** "31/12/2027" to "2027-12-31". Null unless it is a real date. */
export function parseDate(text: string): string | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text);
  if (!m) {
    return null;
  }
  const [d, mo, y] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(y, mo - 1, d);
  return date.getDate() === d && date.getMonth() === mo - 1 ? `${m[3]}-${m[2]}-${m[1]}` : null;
}
export const maskDate = (text: string) => {
  const d = text.replace(/\D/g, '').slice(0, 8);
  return [d.slice(0, 2), d.slice(2, 4), d.slice(4)].filter(Boolean).join('/');
};
