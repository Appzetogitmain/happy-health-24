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

process.env.EXPO_PUBLIC_API_URL = 'http://192.168.1.18:5000';

import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import AsyncStorage from '@react-native-async-storage/async-storage';

const originalFetch = globalThis.fetch;

beforeEach(() => AsyncStorage.clear());

afterAll(() => {
  delete process.env.EXPO_PUBLIC_API_URL;
  globalThis.fetch = originalFetch;
});

it('signs in a partner-provisioned rider via API and opens /home without redirect loop', async () => {
  const fetchMock = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url === 'http://192.168.1.18:5000/api/v1/rider/auth/login') {
      const body = JSON.parse(String(init?.body ?? '{}'));
      expect(body).toEqual({ loginId: 'HH-RAMESH22', password: 'Hh24@12345678' });
      return {
        ok: true,
        status: 200,
        headers: new Headers(),
        json: async () => ({
          account: {
            id: '6b3600000000000000000099',
            email: null,
            phone: '+919825011122',
            username: 'hh-ramesh22',
            displayName: 'RAMESH PATEL',
            status: 'active',
            permissions: ['jobs.view', 'jobs.accept', 'otp.verify'],
          },
          memberships: [{ id: 'm1', organizationId: '6b3600000000000000000001', branchIds: [], role: 'staff' }],
          session: {
            id: 's1',
            token: 'rider_tok_123',
            expiresAt: new Date(Date.now() + 3600_000).toISOString(),
          },
        }),
      } as unknown as Response;
    }
    return {
      ok: true,
      status: 200,
      headers: new Headers(),
      json: async () => ({ items: [] }),
    } as unknown as Response;
  });
  globalThis.fetch = fetchMock;

  await AsyncStorage.setItem('rider.v1', JSON.stringify({ language: 'en' }));
  await renderRouter('./app');

  await screen.findByText('Welcome back');
  await fireEvent.changeText(screen.getByLabelText('Email / Login ID'), 'HH-RAMESH22');
  await fireEvent.changeText(screen.getByLabelText('Password'), 'Hh24@12345678');
  await fireEvent.press(screen.getByRole('button', { name: '→ Sign in' }));

  await screen.findByText('Pharmacy Dashboard');
  expect(screen.queryByText('You cannot take jobs: a document is missing or expired.')).toBeNull();
  expect(fetchMock).toHaveBeenCalledWith(
    'http://192.168.1.18:5000/api/v1/rider/auth/login',
    expect.objectContaining({ method: 'POST' }),
  );
}, 60000);
