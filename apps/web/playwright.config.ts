import { defineConfig } from '@playwright/test';

/** Uses the installed Chrome, or Edge with BROWSER=msedge, so there is no browser download. Run `npm run build` first. */
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  workers: 3,
  timeout: 20_000,
  use: { baseURL: 'http://localhost:4173', channel: process.env.BROWSER ?? 'chrome', viewport: { width: 1280, height: 720 } },
  webServer: { command: 'npm run preview', url: 'http://localhost:4173', reuseExistingServer: true },
});
