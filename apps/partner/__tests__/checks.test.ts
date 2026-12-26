import { activeHoliday, dateToIso, decimalOnly, fareInputsOk, holidayError, overCashLimit, quoteOk, rxBlocks, typeDate, vehicleRegError } from '../src/engines/checks';
import { categories, defaultVehicles } from '../src/categories/registry';
import { chooseCategory, initial, toggleSelectedCategory, type State } from '../src/lib/store';

const now = new Date(2026, 11, 25);

it('accepts only a real, coming holiday date', () => {
  expect(typeDate('02012027')).toBe('02/01/2027');
  expect(dateToIso('31/02/2027')).toBeUndefined();
  expect(holidayError('abcd', now)).toBeTruthy();
  expect(holidayError('01/01/2020', now)).toBeTruthy();
  expect(holidayError('02/01/2062', now)).toBeTruthy();
  expect(holidayError('02/01/2027', now)).toBeUndefined();
  expect(activeHoliday('25/12/2026', now)).toBe('25/12/2026');
  expect(activeHoliday('24/12/2026', now)).toBeUndefined();
  expect(activeHoliday('abcd', now)).toBeUndefined();
});

it('refuses impossible quotes and fares', () => {
  expect(quoteOk(['100', '50.5'], '10', '45')).toBe(true);
  expect(quoteOk(['1000000000'], '0', '45')).toBe(false);
  expect(quoteOk(['100'], '100', '45')).toBe(false);
  expect(quoteOk(['100'], '0', '')).toBe(false);
  expect(quoteOk(['0'], '0', '45')).toBe(false);
  expect(decimalOnly('-12.3.456')).toBe('12.34');
  expect(fareInputsOk('9', '0', '')).toBe(true);
  expect(fareInputsOk('9999', '0', '0')).toBe(false);
  expect(fareInputsOk('', '0', '0')).toBe(false);
});

it('holds an order until the prescription is approved', () => {
  const order = { ...categories.pharmacy.bookings[0]!, status: 'active' as const };
  expect(rxBlocks(order)).toBe(true);
  expect(rxBlocks({ ...order, rxDecision: 'approved' })).toBe(false);
  expect(rxBlocks({ ...order, rxDecision: 'rejected', step: 3 })).toBe(true);
});

it('keeps riders at their limit off cash orders only', () => {
  const rider = { ...categories.pharmacy.staff[0]!, codHeld: 2500, codLimit: 2500 };
  const order = categories.pharmacy.bookings[0]!;
  expect(overCashLimit(rider, { ...order, paymentMode: 'Cash on delivery' })).toBe(true);
  expect(overCashLimit(rider, { ...order, paymentMode: 'Online' })).toBe(false);
});

it('refuses junk and repeated vehicle numbers', () => {
  expect(vehicleRegError('!!', [])).toBeTruthy();
  expect(vehicleRegError('GJ06EF9012', [])).toBeUndefined();
  expect(vehicleRegError('22 BH 1234 AA', [])).toBeUndefined();
  expect(vehicleRegError(defaultVehicles[0]!.reg.replace(/-/g, ' '), defaultVehicles)).toBeTruthy();
});

it('clears everything personal on a reset', () => {
  const full: State = { ...initial, phone: '9', appPin: '1234', bank: { account: '1', ifsc: '', gstin: '' }, workspaces: { doctor: { bookings: [], services: [], staff: [] } } };
  expect({ ...full, ...initial }).toEqual(initial);
});

it('keeps the work of a service when switching, removing and adding it back', () => {
  let s: State = { ...initial, ...toggleSelectedCategory(initial, 'doctor') };
  const done = s.bookings.map((b, i) => (i === 0 ? { ...b, status: 'done' as const } : b));
  s = { ...s, bookings: done, staff: [] };
  s = { ...s, ...chooseCategory(s, 'pharmacy') };
  expect(s.bookings[0]!.id).toBe('P201');
  s = { ...s, ...chooseCategory(s, 'doctor') };
  expect(s.bookings).toEqual(done);
  expect(s.staff).toEqual([]);
  s = { ...s, ...toggleSelectedCategory(s, 'doctor') };
  expect(s.category).toBe('pharmacy');
  s = { ...s, ...toggleSelectedCategory(s, 'pharmacy') };
  expect(s.category).toBeUndefined();
  expect(s.bookings).toEqual([]);
  s = { ...s, ...toggleSelectedCategory(s, 'doctor') };
  expect(s.bookings).toEqual(done);
});
