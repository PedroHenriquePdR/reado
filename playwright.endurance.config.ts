import { defineConfig } from '@playwright/test'

// Separate opt-in run. Do not retain an hour of tracing or capture an
// automatic retry as a second sample.
export default defineConfig({
  testDir: './e2e',
  testMatch: 'endurance.bench.ts',
  timeout: 80 * 60_000,
  expect: { timeout: 10_000 },
  workers: 1,
  retries: 0,
  fullyParallel: false,
  reporter: [['list']],
  use: {
    actionTimeout: 12_000,
    trace: 'off',
    video: 'off',
    screenshot: 'off'
  }
})
