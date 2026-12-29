import { defineConfig } from '@playwright/test';
const baseURL = 'http://127.0.0.1:4317';
// Starts a local copy on your machine. Never reuse a real student database.
export default defineConfig({
  testDir: 'tests',
  testMatch: '**/*.spec.js',
  use: { baseURL, trace: 'retain-on-failure' },
  projects: [
    { name: 'Desktop', use: { browserName: 'chromium', viewport: { width: 1440, height: 960 } } },
    {
      name: 'Mobile',
      use: {
        browserName: 'chromium',
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
      },
    },
  ],
  webServer: {
    command: 'node scripts/browser-server.js',
    url: baseURL,
    timeout: 30000,
    reuseExistingServer: false,
    gracefulShutdown: { signal: 'SIGTERM', timeout: 5000 },
    env: {
      NODE_ENV: 'test',
      HOST: '127.0.0.1',
      PORT: '4317',
      APP_URL: baseURL,
      RESEND_API_KEY: '',
      MAIL_FROM: '',
      BILLING_MODE: 'sandbox',
    },
  },
});
