import { resolve } from 'node:path'
import { defineConfig } from 'vitest/config'

const alias = [
  { find: '@shared', replacement: resolve('src/shared') },
  { find: '@renderer', replacement: resolve('src/renderer/src') },
  { find: /^electron$/, replacement: resolve('src/main/testing/electron.ts') }
]

/**
 * Every unit test runs in several time zones. Dates are the main source of
 * subtle bugs here (local day keys, UTC timestamps, recurrence), and the
 * whole suite takes well under a second, so all files run in each zone:
 * - America/Sao_Paulo: the reference zone (also used by the E2E suite);
 * - Asia/Tokyo and Pacific/Kiritimati (UTC+14): ahead of UTC;
 * - UTC;
 * - America/New_York: behind UTC, with daylight saving time.
 */
const ZONES = [
  ['unit', 'America/Sao_Paulo'],
  ['tz-tokyo', 'Asia/Tokyo'],
  ['tz-kiritimati', 'Pacific/Kiritimati'],
  ['tz-utc', 'UTC'],
  ['tz-new-york', 'America/New_York']
] as const

export default defineConfig({
  resolve: { alias },
  test: {
    projects: ZONES.map(([name, timeZone]) => ({
      resolve: { alias },
      test: {
        name,
        environment: 'node',
        include: ['src/**/*.test.ts'],
        // Separate processes so TZ is fixed before any Date is created.
        pool: 'forks',
        env: { TZ: timeZone }
      }
    }))
  }
})
