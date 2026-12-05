import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { formatLogLine, rotatedName, rotateIfNeeded } from './logger'

describe('log em arquivo (E2d)', () => {
  const dirs: string[] = []
  const tempDir = (): string => {
    const dir = mkdtempSync(join(tmpdir(), 'reado-log-'))
    dirs.push(dir)
    return dir
  }
  afterEach(() => {
    for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true })
  })

  it('gira ao passar do tamanho e guarda no máximo 3 arquivos', () => {
    const file = join(tempDir(), 'main.log')
    writeFileSync(file, 'a'.repeat(10))
    expect(rotateIfNeeded(file, 100, 2)).toBe(false)

    for (const content of ['primeiro', 'segundo', 'terceiro']) {
      writeFileSync(file, content.padEnd(120, '.'))
      expect(rotateIfNeeded(file, 100, 2)).toBe(true)
    }
    expect(existsSync(file)).toBe(false)
    expect(readFileSync(rotatedName(file, 1), 'utf8')).toMatch(/^terceiro/)
    expect(readFileSync(rotatedName(file, 2), 'utf8')).toMatch(/^segundo/)
    expect(existsSync(rotatedName(file, 3))).toBe(false)
  })

  it('linha com hora, nível, erro com pilha e objeto com ciclo', () => {
    const cyclic: Record<string, unknown> = { name: 'x' }
    cyclic.self = cyclic
    const line = formatLogLine('error', ['falhou:', new Error('quebrou'), cyclic], new Date('2026-12-05T10:00:00Z'))
    expect(line.startsWith('2026-12-05T10:00:00.000Z [error] falhou: Error: quebrou')).toBe(true)
    expect(line).toContain('[Circular')
    expect(line.endsWith('\n')).toBe(true)
  })
})
