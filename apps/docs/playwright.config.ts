import { defineConfig, devices } from '@playwright/test'

const PORT = 4329

export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  expect: { timeout: 7_000 },
  fullyParallel: true,
  workers: 2,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}/`,
    trace: 'retain-on-failure',
  },
  projects: [
    // Builds the site again under a sub-path and checks every internal link. No browser needed.
    { name: 'base-path', testMatch: /base-path\.spec\.ts/ },
    { name: 'chromium', use: { ...devices['Desktop Chrome'] }, testIgnore: /base-path/ },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] }, testIgnore: /base-path/ },
    { name: 'webkit', use: { ...devices['Desktop Safari'] }, testIgnore: /base-path/ },
  ],
  webServer: {
    command: `pnpm build && pnpm preview --port ${PORT}`,
    url: `http://localhost:${PORT}/`,
    reuseExistingServer: !process.env.CI,
    timeout: 240_000,
    env: { DOCS_BASE: '/', DOCS_OUT_DIR: './dist' },
  },
})
