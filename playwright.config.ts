import { defineConfig, devices } from '@playwright/test';

// Let context.route() mocks also catch requests made by the app's service worker
// (Chromium only), so tests can mock Main Roads WA API routes and still test
// offline behaviour that needs the service worker. See e2e/fixtures/mrwa-mocks.ts.
process.env.PW_EXPERIMENTAL_SERVICE_WORKER_NETWORK_EVENTS = '1';

/**
 * TC Work Zone Locator - Playwright E2E Configuration
 *
 * Tests are located in the /e2e directory
 * Run with: npm run test:e2e
 */
export default defineConfig({
  // Test directory
  testDir: './e2e',

  // Run tests in parallel
  fullyParallel: true,

  // Fail build on CI if you accidentally left test.only in source code
  forbidOnly: !!process.env.CI,

  // Retry failed tests on CI
  retries: process.env.CI ? 2 : 0,

  // Opt out of parallel tests on CI
  workers: process.env.CI ? 1 : undefined,

  // Reporter configuration
  reporter: [['html', { outputFolder: 'playwright-report' }], ['list']],

  // Global test settings
  use: {
    // Base URL for tests
    baseURL: 'http://localhost:3000',

    // Collect trace on retry
    trace: 'on-first-retry',

    // Screenshot on failure
    screenshot: 'only-on-failure',

    // Video on failure for debugging
    video: 'retain-on-failure',

    // Default timeout for each action
    actionTimeout: 10000,
  },

  // Configure projects for major browsers
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
    // Uncomment to test on additional browsers
    // {
    //   name: 'firefox',
    //   use: { ...devices['Desktop Firefox'] },
    // },
    // {
    //   name: 'webkit',
    //   use: { ...devices['Desktop Safari'] },
    // },
    // {
    //   name: 'Mobile Chrome',
    //   use: { ...devices['Pixel 5'] },
    // },
  ],

  // Server for the tests. In CI: the production build (CI runs `bun run build` first), which is
  // what users get – the dev server behaves differently offline (Next 16.5 dev doesn't finish
  // loading a page without its live-reload connection). Locally: the dev server.
  webServer: {
    command: process.env.CI
      ? 'PORT=3000 HOSTNAME=127.0.0.1 node .next/standalone/server.js'
      : 'npm run dev',
    url: 'http://localhost:3000',
    reuseExistingServer: !process.env.CI,
    timeout: 120000,
  },
});
