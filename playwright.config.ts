import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e/web',
  fullyParallel: true,
  use: { baseURL: 'http://127.0.0.1:8081', trace: 'on-first-retry' },
  webServer: { command: 'npx expo start --web --port 8081', url: 'http://127.0.0.1:8081', reuseExistingServer: true, timeout: 120_000, env: { EXPO_PUBLIC_ROOTNOTE_PREVIEW_MODE: 'true' } },
  projects: [
    { name: 'desktop-chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'narrow-chromium', use: { ...devices['Pixel 7'] } },
  ],
});
