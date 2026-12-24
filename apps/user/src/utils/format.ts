/** ₹1,50,000 or ₹629.50. Written by hand because Indian grouping is not available on every phone. */
export function inr(amount: number): string {
  const paise = Math.round(Math.abs(amount) * 100);
  const whole = String(Math.floor(paise / 100));
  const grouped = whole.length > 3 ? `${whole.slice(0, -3).replace(/\B(?=(\d{2})+$)/g, ',')},${whole.slice(-3)}` : whole;
  const rest = paise % 100;
  return `${amount < 0 ? '-' : ''}₹${grouped}${rest ? `.${String(rest).padStart(2, '0')}` : ''}`;
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const pad = (n: number) => String(n).padStart(2, '0');

/** YYYY-MM-DD in the phone's own time zone, some days from now. */
export function isoDay(offset = 0, now = new Date()): string {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
const parse = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y!, m! - 1, d);
};

/** 18 Dec */
export const shortDate = (iso: string) => `${parse(iso).getDate()} ${MONTHS[parse(iso).getMonth()]}`;
/** 18 Dec 2026 */
export const longDate = (iso: string) => `${shortDate(iso)} ${parse(iso).getFullYear()}`;
export const weekday = (iso: string) => DAYS[parse(iso).getDay()]!;
/** Today, Tomorrow, or Mon 21 Dec. */
export function dayLabel(iso: string, now = new Date()): string {
  if (iso === isoDay(0, now)) {
    return 'Today';
  }
  return iso === isoDay(1, now) ? 'Tomorrow' : `${weekday(iso)} ${shortDate(iso)}`;
}

/** Minutes after midnight for "5:30 pm". For "4:00 to 6:00 pm" it is the start. */
export function minutes(time: string): number {
  const m = /^(\d{1,2})(?::(\d{2}))?.*?(am|pm)/.exec(time);
  if (!m) {
    return 0;
  }
  return ((Number(m[1]) % 12) + (m[3] === 'pm' ? 12 : 0)) * 60 + Number(m[2] ?? 0);
}
export function clock(date = new Date()): string {
  const h = date.getHours();
  return `${h % 12 || 12}:${pad(date.getMinutes())} ${h < 12 ? 'am' : 'pm'}`;
}

export const ageOn = (dob: string, now = new Date()): number => {
  const b = parse(dob);
  const had = now.getMonth() > b.getMonth() || (now.getMonth() === b.getMonth() && now.getDate() >= b.getDate());
  return now.getFullYear() - b.getFullYear() - (had ? 0 : 1);
};
