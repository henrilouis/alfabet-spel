import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  timeout: 60_000,
  use: { baseURL: 'http://localhost:4173', trace: 'retain-on-failure' },
  webServer: { command: 'npx http-server . -p 4173 -s -c-1', url: 'http://localhost:4173', reuseExistingServer: !process.env.CI },
  projects: [
    { name: 'ipad', use: { ...devices['iPad (gen 7)'] } }, // Safari's engine, what he plays on
    { name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1024, height: 1000 } } },
  ],
});
