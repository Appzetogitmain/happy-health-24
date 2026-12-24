import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { router } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { advance, flows } from '../src/engines/flow';
import { settle } from '../src/engines/money';
import { categories } from '../src/categories/registry';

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

it('takes a new doctor through onboarding to a completed visit', async () => {
  await renderRouter('./app');
  await screen.findByText('Choose your language');
  await press('Continue');
  await type('Mobile number', '9825055512');
  await press('Get code');
  await type('Verification code', '123456');
  await press('Verify');
  await press('Doctor or specialist');
  await type('Business or clinic name', 'CARE CLINIC');
  await type('Owner or doctor name', 'DR. A SHAH');
  await type('Full address', 'ALKAPURI, VADODARA');
  await type('Pincode', '390007');
  await addPhotos();
  await press('Continue');
  await type('Bank account number', '123456789012');
  await type('IFSC code', 'sbin0001234');
  await press('Continue');
  await addPhotos();
  await type('Medical council registration: valid until', '31122030');
  await press('Send for verification');
  await press('Demo: approve now');
  await screen.findByText('RAMESH PATEL, 64');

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
