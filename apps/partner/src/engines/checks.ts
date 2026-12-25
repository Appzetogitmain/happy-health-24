/** Checks on what a partner types in. No React here, so they can be tested alone. */
import { isoDay } from '@core/rules';
import type { Booking } from './flow';
import type { Person, Vehicle } from '../categories/registry';

export const MAX_ITEM_PRICE = 100000;
export const MAX_DELIVERY_MINUTES = 1440;
export const MAX_TRIP_KM = 2000;
export const MAX_TRIP_EXTRA = 50000;
export const MIN_SLOT_MINUTES = 5;
export const MAX_SLOT_MINUTES = 120;

export const digitsOnly = (v: string) => v.replace(/\D/g, '');
/** Digits with one decimal point and at most two decimals: "12.5". */
export const decimalOnly = (v: string) => {
  const [whole = '', ...rest] = v.replace(/[^\d.]/g, '').split('.');
  return rest.length ? `${whole}.${rest.join('').slice(0, 2)}` : whole;
};

const between = (v: string, min: number, max: number) => v.trim() !== '' && Number(v) >= min && Number(v) <= max;

// ---------------------------------------------------------------- holiday

/** Adds the slashes while typing: 02012027 -> 02/01/2027. */
export const typeDate = (v: string) => {
  const d = digitsOnly(v).slice(0, 8);
  return [d.slice(0, 2), d.slice(2, 4), d.slice(4)].filter(Boolean).join('/');
};

/** DD/MM/YYYY to YYYY-MM-DD, or undefined when there is no such day. */
export function dateToIso(text: string): string | undefined {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text.trim());
  if (!m) {
    return undefined;
  }
  const iso = `${m[3]}-${m[2]}-${m[1]}`;
  const d = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
  return isoDay(0, d) === iso ? iso : undefined;
}

export function holidayError(text: string, now = new Date()): string | undefined {
  const iso = dateToIso(text);
  if (!iso) {
    return 'Enter a real date as DD/MM/YYYY';
  }
  if (iso < isoDay(0, now)) {
    return 'This date has already passed';
  }
  return iso > isoDay(365, now) ? 'Choose a date within one year' : undefined;
}

/** The saved holiday while it still counts. A past or unreadable date no longer closes the listing. */
export const activeHoliday = (until?: string, now = new Date()) => {
  const iso = until ? dateToIso(until) : undefined;
  return iso && iso >= isoDay(0, now) ? until : undefined;
};

// ---------------------------------------------------------------- bookings

export const quoteOk = (prices: string[], discount: string, minutes: string) =>
  prices.length > 0 &&
  prices.every(p => Number(p) > 0 && Number(p) <= MAX_ITEM_PRICE) &&
  (discount === '' || between(discount, 0, 99)) &&
  between(minutes, 1, MAX_DELIVERY_MINUTES);

/** Nothing is quoted, packed or handed over until the pharmacist has approved the prescription. */
export const rxBlocks = (b: Booking) =>
  b.work === 'order' && (b.step === 0 ? b.rxDecision !== 'approved' : b.rxDecision === 'rejected' || b.rxDecision === 'reupload');

/** Riders at their cash limit take no more cash orders. Online orders are fine. */
export const overCashLimit = (p: Person, b: Booking) =>
  b.paymentMode === 'Cash on delivery' && !!p.codLimit && (p.codHeld ?? 0) >= p.codLimit;

export const fareOf = (km: string, waiting: string, tolls: string) =>
  Math.round(800 + (Number(km) || 0) * 25 + 300 + (Number(waiting) || 0) + (Number(tolls) || 0));

export const fareInputsOk = (km: string, waiting: string, tolls: string) =>
  Number(km) > 0 && Number(km) <= MAX_TRIP_KM && between(waiting || '0', 0, MAX_TRIP_EXTRA) && between(tolls || '0', 0, MAX_TRIP_EXTRA);

// ---------------------------------------------------------------- vehicles

const plate = (reg: string) => reg.toUpperCase().replace(/[^A-Z0-9]/g, '');

/** Usual plates (GJ06AB1234) and BH series plates (22BH1234AA). */
export function vehicleRegError(reg: string, vehicles: Vehicle[]): string | undefined {
  const p = plate(reg);
  if (!/^[A-Z]{2}\d{1,2}[A-Z]{0,3}\d{4}$/.test(p) && !/^\d{2}BH\d{4}[A-Z]{1,2}$/.test(p)) {
    return 'Example: GJ-06-AB-1234';
  }
  return vehicles.some(v => plate(v.reg) === p) ? 'This vehicle is already in your fleet' : undefined;
}
