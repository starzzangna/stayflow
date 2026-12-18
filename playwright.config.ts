import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: 'tests',
  testMatch: '**/*.spec.ts',
  workers: 2,
  fullyParallel: true,
  timeout: 30000,
  use: {
    baseURL: 'http://127.0.0.1:4332/',
    channel: process.env.BROWSER_CHANNEL || 'chrome',
    locale: 'ko-KR',
    trace: 'retain-on-failure',
  },
  webServer: {
    command:
      'node node_modules/vite/bin/vite.js preview --bypass-lock --host 127.0.0.1 --port 4332 --strictPort',
    url: 'http://127.0.0.1:4332',
    reuseExistingServer: false,
  },
})
