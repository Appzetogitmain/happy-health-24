import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { router } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { advance, CASH_LIMIT, isBlocked, refusal, stepOf, type Duty } from '../src/features/jobs/rules';
import { jobTypes, roles } from '../src/job-types/registry';
import type { JobType, RiderRole } from '../src/job-types/types';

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
const code = async (label: string, value: string) => {
  await type(label, value);
  await press('Confirm code');
};

beforeEach(() => AsyncStorage.clear());

it('takes a new delivery rider from first launch to a delivered order', async () => {
  await renderRouter('./app');
  await screen.findByText('Choose your language');
  await press('Continue');
  await type('Mobile number', '9825055512');
  await press('Get code');
  await type('Verification code', '123456');
  await press('Verify');
  await type('Partner code', 'SHREE01');
  await fireEvent.press(screen.getByText('Medicine & Doorstep Delivery Rider'));
  await press('Continue');
  await type('Full name', 'IMRAN SHAIKH');
  await type('Emergency contact number', '9825055513');
  await type('Home address', 'AKOTA, VADODARA');
  await addPhotos();
  await press('Continue');
  await addPhotos();
  for (const doc of roles.delivery.docs) {
    await type(`${doc.title}: valid until`, '31122030');
  }
  await press('Send for verification');
  await press('Demo: approve now');

  await press('GJ-06-CD-5521');
  await fireEvent.press(screen.getByRole('switch', { name: 'Online' }));
  await go('/incoming/J501');
  await press('Accept');
  await press('I have arrived');
  await code('Pickup code from the pharmacy', '6104');
  await press('I have arrived');
  await press('Cash received');
  await code('Delivery code from the customer', '8256');
  screen.getByText('Job completed. You earned ₹45.');
  await go('/earnings');
  screen.getAllByText(/₹640/);
  await go('/wallet');
  screen.getByText('Cash Wallet');
  screen.getAllByText('₹640');
  await go('/notifications');
  screen.getByText('Notifications');
  await go('/support');
  screen.getByText('Help & Support');
  await go('/vehicle');
  screen.getByText('Vehicle Selection');
}, 120000);

it('supports all 11 Happy Health 24 SOW service categories', () => {
  const allCategories = Object.keys(jobTypes) as JobType[];
  expect(allCategories).toHaveLength(11);
  for (const type of allCategories) {
    const sample = {
      id: `T-${type}`,
      type,
      person: 'TEST PATIENT',
      from: 'Source Hub, Vadodara',
      to: 'Patient Home, Vadodara',
      note: 'Sample note',
      fee: 100,
      cod: 0,
      status: 'active' as const,
      step: 0,
      proofs: {},
    };
    let duty: Duty = { docs: {}, jobs: [sample], cash: 0 };
    while (stepOf(duty.jobs[0]!)) {
      duty = { ...duty, ...advance(duty, sample.id, 'ok') };
    }
    expect(duty.jobs[0]!.status).toBe('done');
  }
});

it('finishes every job type, and only counts cash once collected', () => {
  for (const role of Object.keys(roles) as RiderRole[]) {
    const job = { ...roles[role].jobs[0]!, status: 'active' as const };
    let duty: Duty = { role, docs: {}, jobs: [job], cash: 0 };
    while (stepOf(duty.jobs[0]!)) {
      duty = { ...duty, ...advance(duty, job.id, 'ok') };
    }
    expect([duty.jobs[0]!.status, duty.cash]).toEqual(['done', job.cod]);
  }
});

it('refuses work for expired documents, a second job and too much cash', () => {
  const [cash, online] = roles.delivery.jobs as [(typeof roles.delivery.jobs)[0], (typeof roles.delivery.jobs)[0]];
  const docs = Object.fromEntries(roles.delivery.docs.map(d => [d.id, { uri: 'x', expires: '2026-12-31' }]));
  const duty: Duty = { role: 'delivery', docs, jobs: roles.delivery.jobs, cash: 0 };
  expect(refusal(duty, cash, '2026-12-31')).toBeUndefined();
  expect(isBlocked(duty, '2027-01-01')).toBe(true);
  expect(refusal({ ...duty, jobs: [{ ...online, status: 'active' }, cash] }, cash, '2026-12-01')).toMatch('current job');
  expect(refusal({ ...duty, cash: CASH_LIMIT }, cash, '2026-12-01')).toMatch('Settle your cash');
  expect(refusal({ ...duty, cash: CASH_LIMIT }, online, '2026-12-01')).toBeUndefined();
});
