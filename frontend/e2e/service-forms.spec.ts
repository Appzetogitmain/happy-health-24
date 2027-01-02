import { expect, test, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const API_BASE = process.env.E2E_API_URL || 'http://localhost:5000';
const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL || 'admin@admin.com';
const ADMIN_PASS = process.env.E2E_ADMIN_PASSWORD || 'admin@123';
const TEST_PHONE = '9998877661';

// Minimal valid 1x1 PNG buffer for real local-storage file upload tests.
const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

const STATE_FILE = path.resolve(process.cwd(), 'e2e', '.last-run-state.json');

type SharedState = {
  partnerToken?: string;
  accountId?: string;
  orgId?: string;
  orgName?: string;
  branchId?: string;
  doctorEnrollmentId?: string;
  pharmacyEnrollmentId?: string;
  submissionId?: string;
  publishedVersionBeforeLock?: number;
  rejectionAttachmentId?: string;
};

const state: SharedState = {};

function persistState() {
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
}

async function loginAsAdmin(page: Page) {
  await page.goto('/admin/login');
  await page.getByLabel(/email/i).fill(ADMIN_EMAIL);
  await page.locator('#admin-login-password').fill(ADMIN_PASS);
  await page.getByRole('button', { name: /sign in|log in|continue/i }).click();
  await expect(page).toHaveURL(/\/admin\/?$/);
}

test.describe.serial('Dynamic Service Onboarding Forms E2E', () => {
  test('1. Admin configures and publishes custom phase & conditional field on Doctors form', async ({ page }) => {
    await loginAsAdmin(page);
    await page.goto('/admin/services/doctors');

    await page.getByRole('button', { name: 'Onboarding form' }).click();
    await expect(page.getByText(/Onboarding Form Builder/i)).toBeVisible();
    await expect(page.getByText('1. KYC')).toBeVisible();
    await expect(page.getByText('2. Docs')).toBeVisible();
    await expect(page.getByText('3. Details')).toBeVisible();

    // Add a custom 4th phase.
    await page.getByRole('button', { name: 'Add phase' }).click();
    await page.getByPlaceholder('Phase title').fill('Clinic verification');
    await page.getByPlaceholder('Short description').fill('E2E custom verification phase');

    // Add dropdown field "Has ICU backup?".
    const addFieldSelect = page.locator('select').filter({ hasText: '+ Add field…' });
    await addFieldSelect.selectOption('dropdown');
    const labelInput = page.locator('label', { hasText: 'Label' }).locator('input').first();
    await labelInput.fill('Has ICU backup?');
    const keyInput = page.locator('label', { hasText: 'Field key (snake_case)' }).locator('input').first();
    await keyInput.fill('has_icu_backup');

    // Rename dropdown options to No / Yes.
    const optInputs = page.getByPlaceholder('Label');
    await optInputs.nth(0).fill('No');
    await optInputs.nth(1).fill('Yes');

    // Add conditional text field "ICU bed count" shown when has_icu_backup == yes.
    await addFieldSelect.selectOption('text');
    await labelInput.fill('ICU bed count');
    await keyInput.fill('icu_bed_count');
    await page.getByLabel('Required field').check();

    const condSelect = page.locator('select').filter({ hasText: 'Always visible' });
    await condSelect.selectOption('has_icu_backup');
    await page.getByPlaceholder('Value (e.g. yes or true)').fill('yes');

    // Open Live Preview and verify phase & fields appear.
    await page.getByRole('button', { name: 'Preview' }).click();
    const preview = page.locator('.fixed.inset-0');
    await expect(preview.getByText('4. Clinic verification (1 req)')).toBeVisible();
    await expect(preview.getByText('Has ICU backup?')).toBeVisible();
    await expect(preview.getByText('ICU bed count')).toBeVisible();
    // Close preview modal.
    await preview.getByRole('button', { name: 'Close preview' }).click();
    await expect(preview).toBeHidden();

    // Publish schema.
    await page.getByRole('button', { name: 'Publish' }).click();
    await expect(page.getByText(/Published v\d+!/i)).toBeVisible();

    const badgeText = await page.getByText(/^Live v\d+$/).first().textContent();
    state.publishedVersionBeforeLock = Number((badgeText ?? '').replace(/\D+/g, ''));
    persistState();
    expect(state.publishedVersionBeforeLock).toBeGreaterThanOrEqual(2);

    // Reload and confirm DB persistence.
    await page.reload();
    await page.getByRole('button', { name: 'Onboarding form' }).click();
    await expect(page.getByText('4. Clinic verification').first()).toBeVisible();
    await expect(page.getByText(`Live v${state.publishedVersionBeforeLock}`).first()).toBeVisible();
  });

  test('2. Admin Release 2 page (Radiology) renders Form Builder directly with conditional PCPNDT', async ({ page }) => {
    await loginAsAdmin(page);
    await page.goto('/admin/services/radiology');
    await expect(page.getByText(/Onboarding Form Builder — Radiology/i)).toBeVisible();
    await page.getByText('2. Docs').click();
    await expect(page.getByText('Offers Ultrasound (USG)?').first()).toBeVisible();
    await expect(page.getByText('PCPNDT Registration (if Ultrasound)').first()).toBeVisible();
    await expect(page.getByText('Conditional').first()).toBeVisible();
  });

  test('3. Partner completes real OTP flow, verifies draft version lock, shared KYC prefill, local upload & submit', async ({ request, page }) => {
    // Partner OTP dev login.
    const chRes = await request.post(`${API_BASE}/api/v1/auth/challenges`, {
      data: { context: 'partner', phone: TEST_PHONE, intent: 'register' },
    });
    expect(chRes.ok(), await chRes.text()).toBeTruthy();
    const { challengeId } = (await chRes.json()) as { challengeId: string };

    const otpRes = await request.post(`${API_BASE}/api/v1/auth/sessions/otp`, {
      data: { challengeId, code: '123456', clientType: 'mobile' },
    });
    expect(otpRes.ok(), await otpRes.text()).toBeTruthy();
    const otpData = (await otpRes.json()) as {
      account: { id: string };
      session: { token: string };
    };
    state.accountId = otpData.account.id;
    state.partnerToken = otpData.session.token;
    const authHeaders = { Authorization: `Bearer ${state.partnerToken}` };

    // Create Org & Branch.
    state.orgName = `E2E Dynamic Clinic ${Date.now()}`;
    const orgRes = await request.post(`${API_BASE}/api/v1/providers/orgs`, {
      headers: authHeaders,
      data: { legalName: `${state.orgName} Pvt Ltd`, displayName: state.orgName, ownerName: 'Dr. E2E Tester' },
    });
    expect(orgRes.ok(), await orgRes.text()).toBeTruthy();
    state.orgId = ((await orgRes.json()) as { id: string }).id;

    const brRes = await request.post(`${API_BASE}/api/v1/providers/orgs/${state.orgId}/branches`, {
      headers: authHeaders,
      data: {
        name: 'Main E2E Branch',
        city: 'Vadodara',
        state: 'Gujarat',
        postalCode: '390007',
        addressLine: '123 Test Avenue, Alkapuri',
        serviceAreas: ['390007'],
      },
    });
    expect(brRes.ok(), await brRes.text()).toBeTruthy();
    state.branchId = ((await brRes.json()) as { id: string }).id;

    // Enroll in doctor & pharmacy.
    const docEnrRes = await request.post(
      `${API_BASE}/api/v1/providers/orgs/${state.orgId}/branches/${state.branchId}/enrollments`,
      { headers: authHeaders, data: { category: 'doctor' } },
    );
    expect(docEnrRes.ok(), await docEnrRes.text()).toBeTruthy();
    state.doctorEnrollmentId = ((await docEnrRes.json()) as { id: string }).id;

    const phmEnrRes = await request.post(
      `${API_BASE}/api/v1/providers/orgs/${state.orgId}/branches/${state.branchId}/enrollments`,
      { headers: authHeaders, data: { category: 'pharmacy' } },
    );
    expect(phmEnrRes.ok(), await phmEnrRes.text()).toBeTruthy();
    state.pharmacyEnrollmentId = ((await phmEnrRes.json()) as { id: string }).id;
    persistState();

    // Fetch doctor form -> verify it has published v2+ with custom Clinic verification phase.
    const form1Res = await request.get(
      `${API_BASE}/api/v1/service-forms/doctor?orgId=${state.orgId}&branchId=${state.branchId}`,
      { headers: authHeaders },
    );
    expect(form1Res.ok()).toBeTruthy();
    const form1 = (await form1Res.json()) as {
      schemaVersion: number;
      schema: { phases: Array<{ id: string; title: string; fields: Array<{ key: string; required: boolean; type: string; sharedKey?: string | null; fileConfig?: { requiresDocNumber?: boolean; requiresExpiry?: boolean } }> }> };
    };
    expect(form1.schemaVersion).toBe(state.publishedVersionBeforeLock);
    expect(form1.schema.phases.some(p => p.title === 'Clinic verification')).toBeTruthy();

    // Save partial draft with Shared KYC values & conditional dropdown set to "yes".
    const draftValues: Record<string, unknown> = {
      legal_business_name: `${state.orgName} Pvt Ltd`,
      owner_name: 'Dr. E2E Tester',
      pan_number: 'ABCDE1234F',
      gst_exempt: true,
      bank_account: '123456789012',
      ifsc_code: 'HDFC0001234',
      operational_hours: '9am - 8pm',
      service_pincodes: '390007',
      whatsapp_phone: TEST_PHONE,
      has_icu_backup: 'yes',
    };
    const draftRes = await request.put(
      `${API_BASE}/api/v1/providers/orgs/${state.orgId}/branches/${state.branchId}/enrollments/${state.doctorEnrollmentId}/form`,
      { headers: authHeaders, data: { values: draftValues } },
    );
    expect(draftRes.ok(), await draftRes.text()).toBeTruthy();
    const draftData = (await draftRes.json()) as { id: string; schemaVersion: number };
    state.submissionId = draftData.id;
    persistState();

    // Admin publishes a NEW version of Doctors form adding "Later Required Note".
    await loginAsAdmin(page);
    await page.goto('/admin/services/doctors');
    await page.getByRole('button', { name: 'Onboarding form' }).click();
    await page.getByText('4. Clinic verification').click();
    await page.locator('select').filter({ hasText: '+ Add field…' }).selectOption('text');
    await page.locator('label', { hasText: 'Label' }).locator('input').first().fill('Later Added Field');
    await page.locator('label', { hasText: 'Field key (snake_case)' }).locator('input').first().fill('later_added_field');
    await page.getByLabel('Required field').check();
    await page.getByRole('button', { name: 'Publish' }).click();
    await expect(page.getByText(new RegExp(`Published v${state.publishedVersionBeforeLock! + 1}!`))).toBeVisible();

    // Partner re-fetches doctor form -> MUST stay locked on draft version!
    const lockedRes = await request.get(
      `${API_BASE}/api/v1/service-forms/doctor?orgId=${state.orgId}&branchId=${state.branchId}`,
      { headers: authHeaders },
    );
    const lockedForm = (await lockedRes.json()) as {
      schemaVersion: number;
      latestPublishedVersion: number;
      schema: { phases: Array<{ fields: Array<{ key: string }> }> };
    };
    expect(lockedForm.schemaVersion).toBe(state.publishedVersionBeforeLock);
    expect(lockedForm.latestPublishedVersion).toBe(state.publishedVersionBeforeLock! + 1);
    const allLockedKeys = lockedForm.schema.phases.flatMap(p => p.fields.map(f => f.key));
    expect(allLockedKeys).not.toContain('later_added_field');

    // Verify Shared KYC auto-prefill on Pharmacy!
    const phmFormRes = await request.get(
      `${API_BASE}/api/v1/service-forms/pharmacy?orgId=${state.orgId}&branchId=${state.branchId}`,
      { headers: authHeaders },
    );
    const phmForm = (await phmFormRes.json()) as { values: Record<string, unknown> };
    expect(phmForm.values.pan_number).toBe('ABCDE1234F');
    expect(phmForm.values.legal_business_name).toBe(`${state.orgName} Pvt Ltd`);

    // Attempting submit with missing required fields (docs + icu_bed_count + details) must return 400!
    const failSubmit = await request.post(
      `${API_BASE}/api/v1/providers/orgs/${state.orgId}/branches/${state.branchId}/enrollments/${state.doctorEnrollmentId}/form/submit`,
      { headers: authHeaders, data: { values: draftValues } },
    );
    expect(failSubmit.status()).toBe(400);
    const failJson = (await failSubmit.json()) as { code: string; details: { fieldErrors: Record<string, string> } };
    expect(failJson.code).toBe('VALIDATION_FAILED');
    expect(failJson.details.fieldErrors.icu_bed_count).toBeTruthy();

    // Upload real PNGs for every required document_card field in doctor schema.
    const docFields = form1.schema.phases
      .flatMap(p => p.fields)
      .filter(f => (f.type === 'document_card' || f.type === 'file') && f.required);
    for (const df of docFields) {
      const intentRes = await request.post(`${API_BASE}/api/v1/attachments/intents`, {
        headers: authHeaders,
        data: { purpose: 'kyc', fileName: `${df.key}.png`, mimeType: 'image/png', sizeBytes: TINY_PNG.byteLength },
      });
      expect(intentRes.ok()).toBeTruthy();
      const { id: attId } = (await intentRes.json()) as { id: string };

      const upRes = await request.post(`${API_BASE}/api/v1/attachments/${attId}/upload`, {
        headers: authHeaders,
        data: { base64Data: TINY_PNG.toString('base64') },
      });
      expect(upRes.ok()).toBeTruthy();

      const docRes = await request.post(`${API_BASE}/api/v1/providers/orgs/${state.orgId}/documents`, {
        headers: authHeaders,
        data: {
          subjectType: df.sharedKey ? 'organization' : 'enrollment',
          subjectId: df.sharedKey ? state.orgId : state.doctorEnrollmentId,
          documentType: df.sharedKey || df.key,
          attachmentId: attId,
          ...(df.fileConfig?.requiresDocNumber ? { documentNumber: `PLAIN-${df.key.toUpperCase()}-001` } : {}),
          ...(df.fileConfig?.requiresExpiry ? { expiryDate: '2030-12-31' } : {}),
        },
      });
      expect(docRes.ok(), await docRes.text()).toBeTruthy();
    }

    // Complete remaining required fields and submit!
    const completeValues: Record<string, unknown> = {
      ...draftValues,
      specialty: 'Cardiology',
      experience_years: 12,
      consultation_modes: ['clinic_opd', 'video'],
      consultation_fee: 800,
      telemed_undertaking_ack: true,
      icu_bed_count: '6',
    };
    const submitRes = await request.post(
      `${API_BASE}/api/v1/providers/orgs/${state.orgId}/branches/${state.branchId}/enrollments/${state.doctorEnrollmentId}/form/submit`,
      { headers: authHeaders, data: { values: completeValues } },
    );
    expect(submitRes.ok(), await submitRes.text()).toBeTruthy();
    const submitted = (await submitRes.json()) as { id: string; status: string };
    expect(submitted.status).toBe('submitted');
  });

  test('4. Admin reviews whole submission (reject w/ reason + attachment, partner downloads, resubmits, approve)', async ({ page, request }) => {
    await loginAsAdmin(page);
    await page.goto('/admin/partners/pending');

    const partnerRow = page.getByRole('row', { name: new RegExp(state.orgName!) });
    await partnerRow.getByRole('button', { name: /View & Review/i }).click();
    await expect(page.getByRole('heading', { name: /Submitted Onboarding Forms/i })).toBeVisible();
    // Verify plain unencrypted values render cleanly (not ciphertext!).
    await expect(page.getByText('ABCDE1234F').first()).toBeVisible();
    await expect(page.getByText('Cardiology').first()).toBeVisible();
    await expect(page.getByText('PLAIN-MEDICAL_REGISTRATION-001').first()).toBeVisible();

    // Open Reject panel inside Submitted Onboarding Forms.
    const formsCard = page.locator('div.rounded-xl').filter({ has: page.getByRole('heading', { name: /Submitted Onboarding Forms/i }) }).first();
    await formsCard.getByRole('button', { name: 'Reject', exact: true }).first().click();

    // Blank reason must fail validation.
    await formsCard.getByRole('button', { name: 'Confirm reject' }).click();
    await expect(formsCard.getByText('Enter a reason (at least 3 characters).')).toBeVisible();

    // Enter reason + attach PNG file.
    await formsCard.getByPlaceholder('Reason visible to partner (required)').fill('Blurry clinic licence photo — re-upload clearly.');
    await formsCard.locator('input[type="file"]').setInputFiles({
      name: 'rejection-proof.png',
      mimeType: 'image/png',
      buffer: TINY_PNG,
    });
    await formsCard.getByRole('button', { name: 'Confirm reject' }).click();
    await expect(formsCard.getByText('Review note: Blurry clinic licence photo — re-upload clearly.')).toBeVisible();
    await expect(formsCard.getByRole('link', { name: 'View attachment' })).toBeVisible();

    // Verify partner can see rejection reason & download reviewer attachment.
    const authHeaders = { Authorization: `Bearer ${state.partnerToken}` };
    const pFormRes = await request.get(
      `${API_BASE}/api/v1/service-forms/doctor?orgId=${state.orgId}&branchId=${state.branchId}`,
      { headers: authHeaders },
    );
    const pForm = (await pFormRes.json()) as {
      submission: { status: string; reviewNotes: string; reviewAttachmentDownloadUrl: string | null; reviewAttachmentId: string | null };
    };
    expect(pForm.submission.status).toBe('rejected');
    expect(pForm.submission.reviewNotes).toContain('Blurry clinic licence photo');
    expect(pForm.submission.reviewAttachmentDownloadUrl).toBeTruthy();
    state.rejectionAttachmentId = pForm.submission.reviewAttachmentId ?? undefined;
    persistState();

    const dlRes = await request.get(`${API_BASE}${pForm.submission.reviewAttachmentDownloadUrl}`, { headers: authHeaders });
    expect(dlRes.status()).toBe(200);
    const dlBuf = await dlRes.body();
    expect(Buffer.compare(dlBuf, TINY_PNG)).toBe(0);

    // Partner resubmits.
    const resubmitRes = await request.post(
      `${API_BASE}/api/v1/providers/orgs/${state.orgId}/branches/${state.branchId}/enrollments/${state.doctorEnrollmentId}/form/submit`,
      { headers: authHeaders, data: { values: { icu_bed_count: '8' } } },
    );
    expect(resubmitRes.ok(), await resubmitRes.text()).toBeTruthy();

    // Admin reloads partner detail and approves the whole service!
    await page.reload();
    await page.getByRole('row', { name: new RegExp(state.orgName!) }).getByRole('button', { name: /View & Review/i }).click();
    const formsCardAfter = page.locator('div.rounded-xl').filter({ has: page.getByRole('heading', { name: /Submitted Onboarding Forms/i }) }).first();
    await expect(formsCardAfter.getByText('8').first()).toBeVisible();
    await formsCardAfter.getByRole('button', { name: 'Approve service' }).click();
    await expect(page.getByText(/Service submission marked approved/i)).toBeVisible();

    // Confirm partner enrollment is now approved & online.
    const enrRes = await request.get(`${API_BASE}/api/v1/providers/orgs/${state.orgId}/enrollments`, { headers: authHeaders });
    const enrData = (await enrRes.json()) as { items: Array<{ id: string; verificationStatus: string; online: boolean }> };
    const docEnr = enrData.items.find(e => e.id === state.doctorEnrollmentId);
    expect(docEnr?.verificationStatus).toBe('approved');
    expect(docEnr?.online).toBe(true);
  });
});
