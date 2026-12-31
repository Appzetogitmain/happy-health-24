import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { router } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { advance, flows } from '../src/engines/flow';
import { settle } from '../src/engines/money';
import { categories, CATEGORY_IDS } from '../src/categories/registry';
import { initial } from '../src/lib/store';

// The login tests need the checks; one test below turns them off.
let mockChecks = true;
jest.mock('../src/config/loginChecks', () => ({
  SAMPLE_PARTNER: jest.requireActual('../src/config/loginChecks').SAMPLE_PARTNER,
  get LOGIN_CHECKS() {
    return mockChecks;
  },
}));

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

beforeEach(() => {
  mockChecks = true;
  return AsyncStorage.clear();
});

it('runs fast splash -> login -> register -> otp -> dashboard service selection -> completed visit', async () => {
  await renderRouter('./app');
  await press('Happy Health 24 Partner. Skip opening animation');
  await screen.findByText('Welcome back');

  await press('Get code');
  screen.getByText('Enter a valid 10-digit mobile number');

  // A number that is not registered has to register; it is already filled in.
  await type('Mobile number', '9825055512');
  await press('Get code');
  await screen.findByText('This number is not registered. Please register first.');
  expect(screen.getByLabelText('Mobile number').props.value).toBe('98250 55512');
  await type('Password', '123456');
  await type('Business or clinic name', 'Care Clinic');
  await type('Owner or doctor name', 'Dr. A Shah');
  await type('Pincode', '390007');
  await press('Create account');
  screen.getByText('Enter your full address');
  await type('Full address', 'Alkapuri, Vadodara');
  await press('Create account');

  // A wrong code is refused; a pasted right one opens the dashboard.
  await type('Code digit 1 of 6', '999999');
  screen.getByText('That code is not correct. Try again.');
  await type('Code digit 1 of 6', '123456');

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

it('signs a registered number in with number and code only, also after logging out', async () => {
  const business = { name: 'CARE CLINIC', owner: 'DR. A SHAH', address: 'ALKAPURI', pincode: '390007', photo: '' };
  await AsyncStorage.setItem('partner.v2', JSON.stringify({ phone: '9825055512', business, verified: true }));
  await renderRouter('./app');
  await screen.findByText('Choose the services you provide');
  await go('/account');
  await press('Log out');

  await screen.findByText('Welcome back');
  await type('Mobile number', '9825055512');
  await press('Get code');
  await type('Code digit 1 of 6', '123456');
  await screen.findByText('Choose the services you provide');
}, 60000);

it.each([
  ['Sign in', 'Get code'],
  ['Register', 'Create account'],
])('while checks are off, %s takes any number and any code', async (tab, button) => {
  mockChecks = false;
  await renderRouter('./app');
  await screen.findByText('Welcome back');
  await fireEvent.press(screen.getByRole('radio', { name: tab }));
  await type('Mobile number', '123');
  await press(button);
  await type('Code digit 1 of 6', '987654');
  await screen.findByText('Choose the services you provide');
}, 60000);

it('switches the login screen to Hindi and back', async () => {
  await renderRouter('./app');
  await screen.findByText('Welcome back');
  await press('हिन्दी में बदलें');
  await screen.findByText('फिर से स्वागत है');
  await press('कोड पाएँ');
  screen.getByText('सही 10 अंकों का मोबाइल नंबर डालें');
  await press('Switch to English');
  await screen.findByText('Welcome back');
}, 60000);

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
