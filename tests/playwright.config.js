import { defineConfig, devices } from '@playwright/test';
import dotenv from 'dotenv';

dotenv.config();

/**
 * See https://playwright.dev/docs/test-configuration.
 * Config file lives in tests/; testDir values are relative to this file.
 */
export default defineConfig({
  timeout: 60 * 1000,
  /* Run tests in files in parallel */
  fullyParallel: true,
  /* Fail the build on CI if you accidentally left test.only in the source code. */
  forbidOnly: !!process.env.CI,
  /* Retry on CI only */
  retries: process.env.CI ? 2 : 0,
  /* Opt out of parallel tests on CI. */
  workers: process.env.CI ? 1 : undefined,
  /* Reporter to use. See https://playwright.dev/docs/test-reporters */
  reporter: 'list',
  /* Shared settings for all the projects below. See https://playwright.dev/docs/api/class-testoptions. */
  use: {
    baseURL:process.env.BASE_URL,
    /* DAST: route traffic through OWASP ZAP when ZAP_PROXY is set (e.g. http://localhost:8090). */
    ...(process.env.ZAP_PROXY ? { proxy: { server: process.env.ZAP_PROXY } } : {}),
    /* Per-step locator/API wait; without this, Playwright uses the test timeout for each action.
     */
    actionTimeout: 15 * 1000,
    /* Record trace each run; discard if the test passes (valid TraceMode — not `on-failure`, which Playwright rejects). See https://playwright.dev/docs/trace-viewer */
    trace: 'retain-on-failure',
    /* Capture screenshots when tests fail */
    screenshot: 'on',
    /* Record video every run at reduced resolution so uploads stay reasonably small. */
    video: {
      mode: 'on',
      size: { width: 800, height: 450 },
    },
  },

  projects: [
    {
      name: 'setup',
      testDir: 'setup',
      testMatch: /global\.setup\.spec\.(js|ts)$/,
    },
    {
      name: 'chromium',
      dependencies: ['setup'],
      testDir: '.',
      testIgnore: ['**/setup/**', '**/k6/**'],
      testMatch: '**/*.spec.{js,ts}',
      use: { ...devices['Desktop Chrome'], actionTimeout: 15 * 1000 },
    },
  ],
});
