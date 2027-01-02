import { expect, test } from '@playwright/test';

const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL || 'admin@admin.com';
const ADMIN_PASS = process.env.E2E_ADMIN_PASSWORD || 'admin@123';

test('Policies tab renders non-technical cards and interactive editors', async ({ page }) => {
  await page.goto('/admin/login');
  await page.getByLabel(/email/i).fill(ADMIN_EMAIL);
  await page.locator('#admin-login-password').fill(ADMIN_PASS);
  await page.getByRole('button', { name: /sign in|log in|continue/i }).click();
  await expect(page).toHaveURL(/\/admin\/?$/);

  await page.goto('/admin/services/doctors');
  await page.getByRole('button', { name: 'Policies' }).click();

  // No raw JSON or technical field names.
  await expect(page.getByText('Pricing & Fees')).toBeVisible();
  await expect(page.getByText('Cancellation & Refund')).toBeVisible();
  await expect(page.getByText('Cash on Delivery (COD)')).toBeVisible();
  await expect(page.getByText('platformFeeMinor')).toHaveCount(0);
  await expect(page.getByText('cutoffMinutesBeforeStart')).toHaveCount(0);
  await expect(page.getByText('maxExposureMinor')).toHaveCount(0);

  // Readable formatted values from seeded doctor policies.
  await expect(page.getByText('₹25').first()).toBeVisible();
  await expect(page.getByText('18%').first()).toBeVisible();
  await expect(page.getByText('1 hour').first()).toBeVisible();
  await expect(page.getByText('100%').first()).toBeVisible();
  await expect(page.getByText('₹5,000').first()).toBeVisible();

  // Pricing editor live preview updates in ₹ and %.
  await page.getByRole('button', { name: /Update pricing policy/i }).click();
  await page.getByLabel('Fixed platform fee (₹)').fill('30');
  await page.getByLabel('Platform fee percentage (%)').fill('5');
  await expect(page.getByText(/Example on a/)).toContainText('Fee ₹55');
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();

  // Cancellation editor live summary.
  await page.getByRole('button', { name: /Update cancellation policy/i }).click();
  await expect(page.getByText(/If a patient cancels/)).toContainText('1 hour');
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();

  // COD editor toggle & summary.
  await page.getByRole('button', { name: /Update COD policy/i }).click();
  await expect(page.getByText(/Cash on delivery is enabled up to/)).toBeVisible();
  await page.getByLabel('Allow Cash on Delivery for this service').uncheck();
  await expect(page.getByText(/Cash on delivery is disabled/)).toBeVisible();
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
});
