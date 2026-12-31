process.env.EXPO_PUBLIC_API_URL = 'http://192.168.1.18:5000';

import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { router } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { CATEGORY_IDS } from '../src/categories/registry';
import {
  deduplicateLocalSpecs,
  enrolledCategoryIds,
  mergeServiceRuleDocs,
  toBackendCategory,
  toFrontendCategoryId,
} from '../src/lib/serviceDocs';

const originalFetch = globalThis.fetch;

const RULES_BY_CATEGORY: Record<
  string,
  Array<{
    key: string;
    label: string;
    required: boolean;
    requiresExpiry: boolean;
    requiresNumber: boolean;
    description: string;
  }>
> = {
  doctor: [
    { key: 'medical_registration', label: 'Medical Council Registration', required: true, requiresExpiry: true, requiresNumber: true, description: 'NMC / State Council' },
    { key: 'pan_card', label: 'PAN Card', required: true, requiresExpiry: false, requiresNumber: true, description: 'Entity PAN' },
  ],
  pharmacy: [
    { key: 'drug_license', label: 'Retail Drug Licence (Form 20/21)', required: true, requiresExpiry: true, requiresNumber: true, description: '' },
    { key: 'pan_card', label: 'PAN Card', required: true, requiresExpiry: false, requiresNumber: true, description: 'Entity PAN' },
  ],
  wholesale: [
    { key: 'wholesale_drug_license', label: 'Wholesale Drug Licence (Form 20B/21B)', required: true, requiresExpiry: true, requiresNumber: true, description: '' },
    { key: 'pan_card', label: 'PAN Card', required: true, requiresExpiry: false, requiresNumber: true, description: 'Entity PAN' },
  ],
  radiology: [
    { key: 'aerb_registration', label: 'AERB Registration (X-ray / CT)', required: true, requiresExpiry: true, requiresNumber: true, description: '' },
    { key: 'pan_card', label: 'PAN Card', required: true, requiresExpiry: false, requiresNumber: true, description: 'Entity PAN' },
    { key: 'nabh_accreditation', label: 'NABH Accreditation', required: false, requiresExpiry: false, requiresNumber: false, description: 'Admin optional quality note' },
  ],
};

function rulesFor(cats: string[]) {
  const target = cats.length ? cats : [...CATEGORY_IDS];
  const items = target.map(c => {
    const norm = c === 'wholesale_pharmacy' ? 'wholesale' : c === 'blood_bank' ? 'blood' : c;
    return {
      category: norm,
      configured: false,
      version: 0,
      documents: RULES_BY_CATEGORY[norm] ?? [
        { key: 'pan_card', label: 'PAN Card', required: true, requiresExpiry: false, requiresNumber: true, description: '' },
      ],
    };
  });
  return { items, deduplicatedDocuments: mergeServiceRuleDocs(items) };
}

beforeEach(() => AsyncStorage.clear());

afterAll(() => {
  delete process.env.EXPO_PUBLIC_API_URL;
  globalThis.fetch = originalFetch;
});

describe('serviceDocs helpers', () => {
  it('maps all 17 categories cleanly between frontend and backend', () => {
    expect(CATEGORY_IDS).toHaveLength(17);
    for (const id of CATEGORY_IDS) {
      const backend = toBackendCategory(id);
      expect(toFrontendCategoryId(backend)).toBe(id);
    }
    expect(toBackendCategory('wholesale_pharmacy')).toBe('wholesale');
    expect(toBackendCategory('blood_bank')).toBe('blood');
    expect(enrolledCategoryIds([{ category: 'wholesale' }, { category: 'blood' }, { category: 'wholesale' }])).toEqual([
      'wholesale_pharmacy',
      'blood_bank',
    ]);
  });

  it('deduplicates shared documents across multiple services', () => {
    const merged = deduplicateLocalSpecs(['doctor', 'pharmacy', 'hearse']);
    const pan = merged.find(x => x.spec.id === 'pan');
    expect(pan?.categories).toEqual(['doctor', 'pharmacy', 'hearse']);
    expect(merged.filter(x => x.spec.id === 'pan')).toHaveLength(1);
  });
});

describe('My services and dynamic required documents (server mode)', () => {
  it('shows all 17 services, allows adding multiple services, and updates required documents dynamically', async () => {
    const orgId = '6b3600000000000000000001';
    const branchId = '6b3600000000000000000002';
    const enrollments: Array<{
      id: string;
      branchId: string;
      category: string;
      verificationStatus: string;
      online: boolean;
      suspended: boolean;
      licenceExpiryDate: string | null;
    }> = [
      {
        id: '6b3600000000000000000010',
        branchId,
        category: 'doctor',
        verificationStatus: 'approved',
        online: true,
        suspended: false,
        licenceExpiryDate: null,
      },
    ];
    const submittedDocs = [
      {
        id: '6b3600000000000000000090',
        subjectType: 'organization',
        subjectId: orgId,
        documentType: 'pan_card',
        attachmentId: null,
        expiryDate: null,
        reviewStatus: 'submitted',
        reviewNotes: '',
        version: 1,
        submittedAt: '2026-12-30T10:00:00.000Z',
      },
    ];
    const createdCategories: string[] = [];
    const deletedIds: string[] = [];

    globalThis.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      const headers = new Headers({ 'content-length': '120' });

      if (url.endsWith(`/api/v1/providers/orgs/${orgId}/branches`) && method === 'GET') {
        return {
          ok: true,
          status: 200,
          headers,
          json: async () => ({ items: [{ id: branchId, name: 'Main Branch', city: 'Vadodara', online: true, suspended: false }] }),
        } as unknown as Response;
      }
      if (url.endsWith(`/api/v1/providers/orgs/${orgId}/enrollments`) && method === 'GET') {
        return { ok: true, status: 200, headers, json: async () => ({ items: [...enrollments] }) } as unknown as Response;
      }
      if (url.endsWith(`/api/v1/providers/orgs/${orgId}/documents`) && method === 'GET') {
        return { ok: true, status: 200, headers, json: async () => ({ items: [...submittedDocs] }) } as unknown as Response;
      }
      if (url.includes('/api/v1/service-document-rules')) {
        const q = url.split('categories=')[1] ?? '';
        const cats = q ? decodeURIComponent(q).split(',').filter(Boolean) : [];
        return { ok: true, status: 200, headers, json: async () => rulesFor(cats) } as unknown as Response;
      }
      if (url.endsWith(`/api/v1/providers/orgs/${orgId}/branches/${branchId}/enrollments`) && method === 'POST') {
        const body = JSON.parse(String(init?.body ?? '{}')) as { category: string };
        createdCategories.push(body.category);
        const norm = body.category === 'wholesale_pharmacy' ? 'wholesale' : body.category;
        const created = {
          id: `6b36000000000000000000${enrollments.length + 20}`,
          branchId,
          category: norm,
          verificationStatus: 'draft',
          online: false,
          suspended: false,
          licenceExpiryDate: null,
        };
        enrollments.push(created);
        return {
          ok: true,
          status: 201,
          headers,
          json: async () => ({
            id: created.id,
            category: created.category,
            verificationStatus: created.verificationStatus,
            requiredDocuments: (RULES_BY_CATEGORY[norm] ?? []).filter(d => d.required).map(d => d.key),
          }),
        } as unknown as Response;
      }
      if (url.includes(`/api/v1/providers/orgs/${orgId}/enrollments/`) && method === 'DELETE') {
        const id = url.split('/').pop()!;
        deletedIds.push(id);
        const idx = enrollments.findIndex(e => e.id === id);
        if (idx >= 0) enrollments.splice(idx, 1);
        return { ok: true, status: 200, headers, json: async () => ({ deleted: true, id }) } as unknown as Response;
      }
      return { ok: true, status: 200, headers, json: async () => ({ items: [] }) } as unknown as Response;
    });

    await AsyncStorage.setItem(
      'partner.v2',
      JSON.stringify({
        verified: true,
        authToken: 'ptok_123',
        organizationId: orgId,
        activeBranchId: branchId,
        business: { name: 'CARE CLINIC', owner: 'DR. A SHAH', city: 'VADODARA', address: 'ALKAPURI', pincode: '390007', photo: '' },
      }),
    );

    await renderRouter('./app');
    await act(async () => {
      router.push('/choose-services');
    });

    await screen.findByText('Choose from 17 healthcare services');
    await screen.findByText('Medical Council Registration');
    expect(screen.getByText('1/17')).toBeTruthy();

    // Approved service shows Go offline instead of Remove.
    expect(screen.getByRole('button', { name: 'Go offline' })).toBeTruthy();

    // Add Retail pharmacy (second service) -> Retail Drug Licence becomes required.
    const addButtons = screen.getAllByRole('button', { name: 'Add service' });
    await fireEvent.press(addButtons[0]!); // Retail pharmacy is right after Doctor
    await screen.findByText('2/17');
    await screen.findByText('Retail Drug Licence (Form 20/21)');
    expect(createdCategories).toContain('pharmacy');

    // Search for a Release-2 service (Wholesale pharmacy) and add it as a third service.
    await fireEvent.changeText(screen.getByLabelText('Search services'), 'wholesale');
    await screen.findByText('Wholesale pharmacy');
    await fireEvent.press(screen.getByRole('button', { name: 'Add service' }));
    await screen.findByText('3/17');
    await screen.findByText('Wholesale Drug Licence (Form 20B/21B)');
    expect(createdCategories).toContain('wholesale_pharmacy');

    // Shared PAN Card is deduplicated once across all 3 services and shows admin field hints.
    expect(screen.getAllByText('PAN Card')).toHaveLength(1);
    await screen.findByText('Shared: Doctors, Pharmacy, Wholesale');
    await screen.findByText('Doc number · Entity PAN');

    // Clear search, switch to Selected tab, and remove Retail pharmacy (non-approved).
    await fireEvent.changeText(screen.getByLabelText('Search services'), '');
    await fireEvent.press(screen.getByRole('tab', { name: 'Selected 3' }));
    const removeButtons = screen.getAllByRole('button', { name: 'Remove' });
    await fireEvent.press(removeButtons[0]!);
    await fireEvent.press(screen.getByRole('button', { name: 'Yes, remove' }));

    await screen.findByText('2/17');
    expect(deletedIds).toHaveLength(1);
    expect(screen.queryByText('Retail Drug Licence (Form 20/21)')).toBeNull();
    expect(screen.getByText('Wholesale Drug Licence (Form 20B/21B)')).toBeTruthy();

    // Also verify Search finds Release-2 categories like Hearse van.
    await fireEvent.press(screen.getByRole('tab', { name: 'All 17' }));
    await fireEvent.changeText(screen.getByLabelText('Search services'), 'hearse');
    await screen.findByText('Hearse van (Shavvahini)');
  }, 60000);

  it('loads and submits dynamic required documents in Compliance for enrolled services', async () => {
    const orgId = '6b3600000000000000000001';
    const branchId = '6b3600000000000000000002';
    const submittedPayloads: Array<Record<string, unknown>> = [];

    globalThis.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      const headers = new Headers({ 'content-length': '120' });

      if (url.endsWith(`/api/v1/providers/orgs/${orgId}/enrollments`) && method === 'GET') {
        return {
          ok: true,
          status: 200,
          headers,
          json: async () => ({
            items: [
              { id: 'e1', branchId, category: 'doctor', verificationStatus: 'draft', online: false, suspended: false, licenceExpiryDate: null },
              { id: 'e2', branchId, category: 'radiology', verificationStatus: 'draft', online: false, suspended: false, licenceExpiryDate: null },
            ],
          }),
        } as unknown as Response;
      }
      if (url.endsWith(`/api/v1/providers/orgs/${orgId}/documents`) && method === 'GET') {
        return { ok: true, status: 200, headers, json: async () => ({ items: [] }) } as unknown as Response;
      }
      if (url.includes('/api/v1/service-document-rules')) {
        const q = url.split('categories=')[1] ?? '';
        const cats = q ? decodeURIComponent(q).split(',').filter(Boolean) : [];
        return { ok: true, status: 200, headers, json: async () => rulesFor(cats) } as unknown as Response;
      }
      if (url.endsWith(`/api/v1/providers/orgs/${orgId}/documents`) && method === 'POST') {
        const body = JSON.parse(String(init?.body ?? '{}'));
        submittedPayloads.push(body);
        return {
          ok: true,
          status: 201,
          headers,
          json: async () => ({ id: 'doc_1', version: 1, reviewStatus: 'submitted' }),
        } as unknown as Response;
      }
      return { ok: true, status: 200, headers, json: async () => ({ items: [] }) } as unknown as Response;
    });

    await AsyncStorage.setItem(
      'partner.v2',
      JSON.stringify({
        verified: true,
        authToken: 'ptok_123',
        organizationId: orgId,
        activeBranchId: branchId,
        business: { name: 'CARE CLINIC', owner: 'DR. A SHAH', city: 'VADODARA', address: 'ALKAPURI', pincode: '390007', photo: '' },
      }),
    );

    await renderRouter('./app');
    await act(async () => {
      router.push('/compliance');
    });

    await screen.findByText('Licences & verification');
    await screen.findByText('0 of 2 services clear');
    // Switch to Radiology tab and verify dynamic AERB document appears in Compliance UI.
    await fireEvent.press(screen.getByRole('tab', { name: 'Radiology' }));
    await screen.findByText('AERB Registration (X-ray / CT)');

    await fireEvent.changeText(screen.getByLabelText('AERB Registration (X-ray / CT) number'), 'AERB-GJ-2026');
    await fireEvent.changeText(screen.getByLabelText('AERB Registration (X-ray / CT) valid until'), '31122030');
    await fireEvent.press(screen.getByRole('button', { name: 'Gallery for AERB Registration (X-ray / CT)' }));
    const saveButtons = screen.getAllByRole('button', { name: 'Save & submit for review' });
    await fireEvent.press(saveButtons[0]!);

    await screen.findByText('Submitted for verification');
    expect(submittedPayloads).toHaveLength(1);
    expect(submittedPayloads[0]).toMatchObject({
      subjectType: 'organization',
      subjectId: orgId,
      documentType: 'aerb_registration',
      documentNumber: 'AERB-GJ-2026',
      expiryDate: '2030-12-31',
    });

    // Optional admin-configured rule shows Optional badge, description, and omits disabled number/expiry inputs.
    expect(screen.getAllByText('Optional').length).toBeGreaterThanOrEqual(1);
    await fireEvent.press(screen.getByText('NABH Accreditation'));
    await screen.findByText('Admin optional quality note');
    expect(screen.queryByLabelText('NABH Accreditation number')).toBeNull();
    expect(screen.queryByLabelText('NABH Accreditation valid until')).toBeNull();
  }, 60000);

  it('renders and submits admin-configured document rules and fields in ServiceSetup (/setup/[id])', async () => {
    const orgId = '6b3600000000000000000001';
    const branchId = '6b3600000000000000000002';
    const submittedDocs: Array<Record<string, unknown>> = [];
    const submittedPayloads: Array<Record<string, unknown>> = [];

    globalThis.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      const headers = new Headers({ 'content-length': '120' });

      if (url.includes('/api/v1/service-document-rules')) {
        const q = url.split('categories=')[1] ?? '';
        const cats = q ? decodeURIComponent(q).split(',').filter(Boolean) : [];
        return { ok: true, status: 200, headers, json: async () => rulesFor(cats) } as unknown as Response;
      }
      if (url.endsWith(`/api/v1/providers/orgs/${orgId}/documents`) && method === 'GET') {
        return { ok: true, status: 200, headers, json: async () => ({ items: [...submittedDocs] }) } as unknown as Response;
      }
      if (url.includes('/api/v1/attachments') && method === 'POST') {
        return { ok: true, status: 201, headers, json: async () => ({ id: 'att_setup_1', downloadUrl: '/att_setup_1' }) } as unknown as Response;
      }
      if (url.endsWith(`/api/v1/providers/orgs/${orgId}/documents`) && method === 'POST') {
        const body = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
        submittedPayloads.push(body);
        submittedDocs.push({
          id: 'doc_setup_1',
          subjectType: 'organization',
          subjectId: orgId,
          documentType: body.documentType,
          attachmentId: body.attachmentId ?? null,
          expiryDate: body.expiryDate ?? null,
          reviewStatus: 'submitted',
          reviewNotes: '',
          version: 1,
          submittedAt: '2026-12-31T10:00:00.000Z',
        });
        return {
          ok: true,
          status: 201,
          headers,
          json: async () => ({ id: 'doc_setup_1', version: 1, reviewStatus: 'submitted' }),
        } as unknown as Response;
      }
      return { ok: true, status: 200, headers, json: async () => ({ items: [] }) } as unknown as Response;
    });

    await AsyncStorage.setItem(
      'partner.v2',
      JSON.stringify({
        verified: true,
        authToken: 'ptok_123',
        organizationId: orgId,
        activeBranchId: branchId,
        business: { name: 'CARE CLINIC', owner: 'DR. A SHAH', city: 'VADODARA', address: 'ALKAPURI', pincode: '390007', photo: '' },
      }),
    );

    await renderRouter('./app');
    await act(async () => {
      router.push('/setup/radiology');
    });

    // Wait for admin rules to populate Step 2 checklist and DocumentsList cards.
    const adminNotes = await screen.findAllByText('Admin optional quality note');
    expect(adminNotes.length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText('AERB Registration (X-ray / CT)').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByLabelText('AERB Registration (X-ray / CT): document number')).toBeTruthy();
    expect(screen.getByLabelText('AERB Registration (X-ray / CT): valid until')).toBeTruthy();
    expect(screen.queryByLabelText('NABH Accreditation: document number')).toBeNull();
    expect(screen.queryByLabelText('NABH Accreditation: valid until')).toBeNull();

    await fireEvent.changeText(screen.getByLabelText('AERB Registration (X-ray / CT): document number'), 'AERB-SETUP-99');
    await fireEvent.changeText(screen.getByLabelText('AERB Registration (X-ray / CT): valid until'), '31122030');
    await fireEvent.press(screen.getAllByRole('button', { name: 'Submit document' })[0]!);

    await screen.findByText('Pending review');
    expect(submittedPayloads).toHaveLength(1);
    expect(submittedPayloads[0]).toMatchObject({
      subjectType: 'organization',
      subjectId: orgId,
      documentType: 'aerb_registration',
      documentNumber: 'AERB-SETUP-99',
      expiryDate: '2030-12-31',
    });
  }, 60000);

  it('supports adding multiple services and dynamically listing required documents in demo mode too', async () => {
    const prevUrl = process.env.EXPO_PUBLIC_API_URL;
    delete process.env.EXPO_PUBLIC_API_URL;
    try {
      await AsyncStorage.setItem(
        'partner.v2',
        JSON.stringify({
          verified: true,
          selectedCategories: [],
          business: { name: 'CARE CLINIC', owner: 'DR. A SHAH', city: 'VADODARA', address: 'ALKAPURI', pincode: '390007', photo: '' },
        }),
      );

      await renderRouter('./app');
      await act(async () => {
        router.push('/choose-services');
      });

      await screen.findByText('Pick your services');
      expect(screen.getByText('0/17')).toBeTruthy();

      const addButtons = screen.getAllByRole('button', { name: 'Add service' });
      await fireEvent.press(addButtons[0]!); // Doctor
      await screen.findByText('1/17');
      await screen.findByText('Medical council registration');

      const nextAddButtons = screen.getAllByRole('button', { name: 'Add service' });
      await fireEvent.press(nextAddButtons[0]!); // Retail pharmacy
      await screen.findByText('2/17');
      await screen.findByText('Retail drug licence (Form 20/21)');
      expect(screen.getAllByText('PAN card')).toHaveLength(1);
      await screen.findByText('Shared: Doctors, Pharmacy');
    } finally {
      if (prevUrl !== undefined) process.env.EXPO_PUBLIC_API_URL = prevUrl;
    }
  }, 60000);
});
