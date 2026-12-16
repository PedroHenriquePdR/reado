import { defineConfig } from '@playwright/test'
import performance from './playwright.perf.config'

// Explicit opt-in: profiling reads /proc and waits for a fixed sampling time.
export default defineConfig({ ...performance, testMatch: 'memory.bench.ts' })
