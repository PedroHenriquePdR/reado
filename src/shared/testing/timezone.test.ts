import { describe, expect, it } from 'vitest'

// src/shared is also type-checked by the web project (no Node types), so
// read the environment through globalThis instead of the `process` global.
const env = (globalThis as unknown as { process: { env: Record<string, string | undefined> } })
  .process.env

describe('fuso dos testes', () => {
  it('roda no fuso configurado para o projeto', () => {
    expect(env.TZ).toBeTruthy()
    expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe(env.TZ)
  })
})
