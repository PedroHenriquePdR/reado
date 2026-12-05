import { describe, expect, it } from 'vitest'
import { AttachmentStaging } from './attachment-staging'

const file = { path: '/home/user/nota.txt', name: 'nota.txt', size: 5, mimeType: 'text/plain' }

describe('staging de anexos', () => {
  it('troca o caminho por um token opaco e resolve de volta', () => {
    const staging = new AttachmentStaging(() => 1_000)
    const staged = staging.stage(file)
    expect(staged.token).not.toContain('/')
    expect(staging.resolve(staged.token)?.path).toBe('/home/user/nota.txt')
    expect(staging.resolve('token-inventado')).toBeNull()
  })

  it('tokens expiram e são de uso único', () => {
    let now = 0
    const staging = new AttachmentStaging(() => now, 100)
    const first = staging.stage(file)
    const second = staging.stage(file)
    expect(first.token).not.toBe(second.token)

    staging.consume([first.token])
    expect(staging.resolve(first.token)).toBeNull()
    expect(staging.resolve(second.token)).not.toBeNull()

    now = 100
    expect(staging.resolve(second.token)).toBeNull()
  })
})
