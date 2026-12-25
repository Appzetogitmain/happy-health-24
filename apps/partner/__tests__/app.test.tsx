import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { router } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { advance, flows } from '../src/engines/flow';
import { settle } from '../src/engines/money';
import { categories, CATEGORY_IDS } from '../src/categories/registry';
import { initial } from '../src/lib/store';

const press = async (name: string) => {
  const all = screen.getAllByRole('button', { name });
  await fireEvent.press(all[all.length - 1]!);
};
const type = async (label: string, value: string) => fireEvent.changeText(screen.getByLabelText(label), value);
const addPhotos = async () => {
  for (const b of screen.getAllByRole('button', { name: 'Gallery' })) {
    await fireEvent.press(b);
  }
};
const go = async (href: string) => act(async () => router.push(href));

beforeEach(() => AsyncStorage.clear());

it('runs fast splash -> login -> register -> otp -> dashboard service selection -> completed visit', async () => {
  await renderRouter('./app');
  await press('Happy Health 24 Partner. Skip opening animation');
  await screen.findByText('Welcome back');
  await fireEvent.press(screen.getByRole('radio', { name: 'Register' }));

  // Registration collects mobile number + basic business details, then verifies OTP into dashboard.
  await screen.findByText('Registration');
  await type('Mobile number', '9825055512');
  await type('Password', '123456');
  await type('Business or clinic name', 'CARE CLINIC');
  await type('Owner or doctor name', 'DR. A SHAH');
  await type('Full address', 'ALKAPURI, VADODARA');
  await type('Pincode', '390007');
  await press('Continue to verify');
  await type('Verification code', '123456');
  await press('Verify');

  // Partner chooses their service on the dashboard, then enters service-specific details.
  await screen.findByText('Choose the services you provide');
  await press('Doctor or specialist');
  await screen.findByText('Service-specific details');
  screen.getByText('Verification details');
  await type('Primary specialty', 'General Medicine');
  await addPhotos();
  await type('Medical council registration: valid until', '31122030');
  await press('Save service details');

  expect((await screen.findAllByText('RAMESH PATEL, 64')).length).toBeGreaterThan(0);

  await go('/bookings/D102');
  await press('Accept');
  await type('Patient check-in code', '0000');
  await press('Confirm code');
  screen.getByText('That code does not match. Ask for it again.');
  await type('Patient check-in code', '7310');
  await press('Confirm code');
  await type('Prescription and advice', 'Paracetamol 500 mg');
  await press('Send to patient');
  screen.getByText('Completed');

  await go('/wallet');
  screen.getAllByText('₹528.60');
}, 120000);

it('includes all 17 Partner SOW service modules with distinct verification data and clean initial disputes', () => {
  expect(CATEGORY_IDS).toHaveLength(17);
  expect(categories.hearse.sowModule).toBe('Module 17');
  expect(categories.oxygen.sowModule).toBe('Module 10');
  expect(categories.blood_bank.sowModule).toBe('Module 8');
  expect(initial.disputes).toHaveLength(0);

  const authorities = new Set<string>();
  const allVerifyKeys = new Set<string>();
  for (const id of CATEGORY_IDS) {
    const v = categories[id].verification;
    expect(v.authority.length).toBeGreaterThan(5);
    expect(v.fields.length).toBeGreaterThanOrEqual(3);
    expect(v.checks.length).toBeGreaterThanOrEqual(2);
    expect(authorities.has(v.authority)).toBe(false);
    authorities.add(v.authority);
    for (const f of v.fields) {
      expect(allVerifyKeys.has(f.key)).toBe(false);
      allVerifyKeys.add(f.key);
    }
  }
});

it('runs a pharmacy order from quote to handover', () => {
  let b = { ...categories.pharmacy.bookings[0]!, status: 'active' as 'active' | 'done', amount: 100 };
  for (const step of flows.order) {
    b = advance(b, step.title) as typeof b;
  }
  expect(b.status).toBe('done');
});

it('splits a payment into whole paise that add back to the total', () => {
  const s = settle(629.5, true);
  expect(s.fee + s.gst + s.tcs + s.tds + s.net).toBeCloseTo(629.5, 2);
  expect(settle(1000, false).tcs).toBe(0);
});
