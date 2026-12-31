process.env.EXPO_PUBLIC_API_URL = 'http://192.168.1.18:5000';

import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { router } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';

const originalFetch = globalThis.fetch;

beforeEach(() => AsyncStorage.clear());

afterAll(() => {
  delete process.env.EXPO_PUBLIC_API_URL;
  globalThis.fetch = originalFetch;
});

it('recovers missing org, saves rider to backend DB, and shows the real created password', async () => {
  const provisionedPayloads: Array<Record<string, unknown>> = [];
  const fetchMock = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method ?? 'GET';
    const headers = new Headers({ 'content-length': '120' });

    if (url.endsWith('/api/v1/providers/orgs') && method === 'GET') {
      return { ok: true, status: 200, headers, json: async () => ({ items: [] }) } as unknown as Response;
    }
    if (url.endsWith('/api/v1/providers/orgs') && method === 'POST') {
      return {
        ok: true,
        status: 201,
        headers,
        json: async () => ({ id: '6b3600000000000000000001', legalName: 'CARE CLINIC', displayName: 'CARE CLINIC', status: 'draft' }),
      } as unknown as Response;
    }
    if (url.endsWith('/branches') && method === 'POST') {
      return {
        ok: true,
        status: 201,
        headers,
        json: async () => ({ id: '6b3600000000000000000002', name: 'CARE CLINIC - Main', online: false }),
      } as unknown as Response;
    }
    if (url.endsWith('/riders') && method === 'GET') {
      return { ok: true, status: 200, headers, json: async () => ({ items: [] }) } as unknown as Response;
    }
    if (url.endsWith('/riders') && method === 'POST') {
      const body = JSON.parse(String(init?.body ?? '{}'));
      provisionedPayloads.push(body);
      return {
        ok: true,
        status: 201,
        headers,
        json: async () => ({
          account: {
            id: '6b3600000000000000000003',
            context: 'rider',
            phone: '+919825011122',
            displayName: 'RAMESH PATEL',
            status: 'active',
            permissions: ['jobs.view', 'jobs.accept', 'otp.verify'],
          },
        }),
      } as unknown as Response;
    }
    if (url.includes('/riders/6b3600000000000000000003') && method === 'PATCH') {
      const body = JSON.parse(String(init?.body ?? '{}'));
      provisionedPayloads.push({ patch: body });
      return {
        ok: true,
        status: 200,
        headers,
        json: async () => ({
          account: {
            id: '6b3600000000000000000003',
            context: 'rider',
            phone: '+919825011122',
            username: 'hh-ramesh22',
            displayName: 'RAMESH PATEL',
            status: body.active === false ? 'suspended' : 'active',
            permissions: ['jobs.view', 'jobs.accept', 'otp.verify'],
          },
        }),
      } as unknown as Response;
    }
    return { ok: true, status: 200, headers, json: async () => ({ items: [] }) } as unknown as Response;
  });
  globalThis.fetch = fetchMock;

  await AsyncStorage.setItem(
    'partner.v2',
    JSON.stringify({
      verified: true,
      authToken: 'ptok_123',
      business: { name: 'CARE CLINIC', owner: 'DR. A SHAH', city: 'VADODARA', address: 'ALKAPURI', pincode: '390007', photo: '' },
    }),
  );

  await renderRouter('./app');
  await act(async () => {
    router.push('/staff');
  });

  await screen.findByText('Staff and riders');
  await fireEvent.press(screen.getByRole('button', { name: 'Add member' }));

  await fireEvent.changeText(screen.getByPlaceholderText('RAMESH PATEL'), 'RAMESH PATEL');
  await fireEvent.changeText(screen.getByPlaceholderText('9825011122'), '9825011122');
  await fireEvent.changeText(screen.getByPlaceholderText('Min 12 characters'), 'Hh24@99887766');
  await fireEvent.press(screen.getByRole('button', { name: 'Gallery: Driving licence' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Gallery: Aadhaar card' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Create login & add' }));

  await screen.findByText('Account & login ready');
  expect(screen.getByText('Hh24@99887766')).toBeTruthy();
  expect(screen.queryByText('Hh24@2026')).toBeNull();
  expect(provisionedPayloads).toHaveLength(1);
  expect(provisionedPayloads[0]).toEqual({
    username: 'HH-RAMESH22',
    phone: '9825011122',
    displayName: 'RAMESH PATEL',
    password: 'Hh24@99887766',
    branchIds: ['6b3600000000000000000002'],
  });

  await fireEvent.press(screen.getByRole('button', { name: 'Done' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Edit login' }));
  await fireEvent.changeText(screen.getByPlaceholderText('Min 12 characters'), 'Hh24@NewPass99');
  await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
  await screen.findByText('Staff and riders');
  expect(provisionedPayloads[1]).toEqual({
    patch: { username: 'HH-RAMESH22', active: true, password: 'Hh24@NewPass99' },
  });
}, 60000);
