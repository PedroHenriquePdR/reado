import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { AttachmentStaging, stageBytes, stagePaths } from './attachment-staging'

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

describe('arrastar e colar anexos (E19b)', () => {
  const folder = mkdtempSync(join(tmpdir(), 'reado-staging-'))
  afterAll(() => rmSync(folder, { recursive: true, force: true }))

  it('prepara só arquivos que existem, até 5 e até 50 MB', () => {
    const staging = new AttachmentStaging(() => 1_000)
    const note = join(folder, 'nota.txt')
    writeFileSync(note, 'texto')
    const picked = stagePaths([note, join(folder, 'sumiu.txt'), folder], staging)
    expect(picked).toEqual([{ token: expect.any(String), selectionId: expect.stringMatching(/^[0-9a-f]{64}$/),
      name: 'nota.txt', size: 5, mimeType: 'text/plain' }])
    expect(staging.resolve(picked[0].token)?.path).toBe(note)
    expect(stagePaths(Array.from({ length: 7 }, () => note), staging)).toHaveLength(5)
    expect(stagePaths([note], staging, 4)).toEqual([])
  })

  it('E153: reconhece o mesmo caminho sem expô-lo nem reutilizar o token', () => {
    const staging = new AttachmentStaging(() => 1_000)
    const a = join(folder, 'um.txt')
    const b = join(folder, 'dois.txt')
    writeFileSync(a, 'ABC')
    writeFileSync(b, 'XYZ')
    const [first, second, again] = stagePaths([a, b, a], staging)
    expect(first.selectionId).toMatch(/^[a-f0-9]{64}$/)
    expect(first.selectionId).toBe(again.selectionId)
    expect(first.selectionId).not.toBe(second.selectionId)
    expect(first.token).not.toBe(again.token)
    expect(staging.resolve(first.selectionId!)).toBeNull()
    expect(JSON.stringify(first)).not.toContain(folder)
  })

  it('imagem colada vira um arquivo temporário com token', () => {
    const staging = new AttachmentStaging(() => 1_000)
    const bytes = new Uint8Array([137, 80, 78, 71])
    const picked = stageBytes(bytes, 'image/png', folder, staging, new Date(2026, 11, 4, 10, 5, 0))
    expect(picked).toEqual({ token: expect.any(String), name: 'imagem-colada-2026-12-04-1005.png', size: 4, mimeType: 'image/png' })
    expect(readFileSync(staging.resolve(picked!.token)!.path)).toEqual(Buffer.from(bytes))
    expect(stageBytes(new Uint8Array(10), 'image/png', folder, staging, new Date(), 5)).toBeNull()
  })
})
