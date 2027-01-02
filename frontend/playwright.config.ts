import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: process.env.E2E_FRONTEND_URL || 'http://localhost:5173',
    headless: true,
    launchOptions: {
      slowMo: Number(process.env.E2E_SLOWMO || 0),
    },
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
});
