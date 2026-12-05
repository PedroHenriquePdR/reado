import { describe, expect, it } from 'vitest'

describe('fuso dos testes', () => {
  it('roda no fuso configurado para o projeto', () => {
    expect(process.env.TZ).toBeTruthy()
    expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe(process.env.TZ)
  })
})
