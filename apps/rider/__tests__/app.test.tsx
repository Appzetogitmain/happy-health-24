jest.mock('../src/features/auth/reanimated', () => {
  const View = (props: { children?: unknown }) => (props && props.children) || null;
  const Animated = { View, Text: View, Image: View, ScrollView: View, createAnimatedComponent: (c: unknown) => c };
  return {
    __esModule: true,
    default: Animated,
    useSharedValue: (v: unknown) => ({ value: v }),
    useAnimatedStyle: (fn: () => unknown) => fn(),
    useAnimatedProps: (fn: () => unknown) => fn(),
    withTiming: (v: unknown) => v,
    withSpring: (v: unknown) => v,
    withRepeat: (v: unknown) => v,
    withSequence: (...args: unknown[]) => args[args.length - 1],
    Easing: { linear: (x: unknown) => x, ease: (x: unknown) => x, sin: (x: unknown) => x, inOut: (fn: unknown) => fn },
    FadeInDown: { duration: () => undefined },
  };
});
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { router } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { categoryDashboards } from '../src/features/duty/category-dashboards';
import { advance, CASH_LIMIT, isBlocked, refusal, stepOf, type Duty } from '../src/features/jobs/rules';
import { jobTypes, roles } from '../src/job-types/registry';
import type { JobType, RiderRole } from '../src/job-types/types';
import { authenticateRider, isSessionExpired } from '../src/lib/auth';

const press = async (name: string) => {
  const all = screen.getAllByRole('button', { name });
  await fireEvent.press(all[all.length - 1]!);
};
const type = async (label: string, value: string) => fireEvent.changeText(screen.getByLabelText(label), value);
const go = async (href: string) => act(async () => router.push(href));
const code = async (label: string, value: string) => {
  await type(label, value);
  await press('Confirm code');
};

beforeEach(() => AsyncStorage.clear());

it('authenticates via RiderAuthScreen email & password flow, opens Pharmacy Dashboard, and completes a delivery', async () => {
  await renderRouter('./app');
  await screen.findByText('Choose your language');
  await press('Continue');

  await screen.findByText('Welcome back');
  await type('Email / Login ID', 'RDR-PHARM-01');
  await type('Password', 'Hh24@1234');
  await press('→ Sign in');

  await screen.findByText("You're Online!");
  await press('Go to Rider Dashboard');

  await screen.findByText('Pharmacy Dashboard');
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

it('enforces account states, accepts dummy credentials, and maps category dashboards', async () => {
  const empty = await authenticateRider('', '');
  expect(empty.ok).toBe(false);
  if (!empty.ok) expect(empty.code).toBe('INVALID_CREDENTIALS');

  const dummy = await authenticateRider('dummy.rider@gmail.com', 'anypass123');
  expect(dummy.ok).toBe(true);
  if (dummy.ok) {
    expect(dummy.session.name).toBe('DUMMY RIDER');
    expect(dummy.session.assignedCategory).toBe('pharmacy-delivery');
  }

  const inactive = await authenticateRider('RDR-INACTIVE', 'Hh24@1234');
  expect(inactive.ok).toBe(false);
  if (!inactive.ok) expect(inactive.code).toBe('inactive');

  const suspended = await authenticateRider('RDR-SUSPENDED', 'Hh24@1234');
  expect(suspended.ok).toBe(false);
  if (!suspended.ok) expect(suspended.code).toBe('suspended');

  const reset = await authenticateRider('RDR-RESET', 'Temp@1234');
  expect(reset.ok).toBe(false);
  if (!reset.ok) expect(reset.code).toBe('password_reset_required');

  const pending = await authenticateRider('RDR-PENDING', 'Hh24@1234');
  expect(pending.ok).toBe(true);
  if (pending.ok) expect(pending.session.accountStatus).toBe('pending_verification');

  const expired = await authenticateRider('RDR-EXPIRED', 'Hh24@1234');
  expect(expired.ok).toBe(true);
  if (expired.ok) expect(expired.session.accountStatus).toBe('expired_documents');

  const lab = await authenticateRider('RDR-LAB-01', 'Hh24@1234');
  expect(lab.ok).toBe(true);
  if (lab.ok) {
    expect(lab.session.assignedCategory).toBe('lab-collection');
    expect(categoryDashboards[lab.session.assignedCategory].title).toBe('Phlebotomist Dashboard');
    expect(isSessionExpired(lab.session)).toBe(false);
  }
});

it('supports all 11 Happy Health 24 SOW service categories and dashboards', () => {
  const allCategories = Object.keys(jobTypes) as JobType[];
  expect(allCategories).toHaveLength(11);
  for (const type of allCategories) {
    expect(categoryDashboards[type].title).toBeTruthy();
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
