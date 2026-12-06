import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { filesFromArgv } from './open-files'

describe('arquivo aberto com o ReaDo (E19b)', () => {
  const folder = mkdtempSync(join(tmpdir(), 'reado-open-'))
  const file = join(folder, 'orçamento.pdf')
  writeFileSync(file, 'x')
  mkdirSync(join(folder, 'pasta'))
  afterAll(() => rmSync(folder, { recursive: true, force: true }))

  it('pega só arquivos que existem, depois do executável, sem opções nem links', () => {
    const argv = ['/opt/ReaDo/rea-todoist', '--no-sandbox', `--user-data-dir=${folder}`, 'reado://task/1', file, join(folder, 'pasta'), join(folder, 'sumiu.txt')]
    expect(filesFromArgv(argv, folder, 1)).toEqual([file])
  })

  it('caminho relativo é resolvido pela pasta de trabalho; o executável nunca entra', () => {
    expect(filesFromArgv([file, 'orçamento.pdf'], folder, 1)).toEqual([file])
  })

  it('em desenvolvimento pula também o caminho do app', () => {
    expect(filesFromArgv(['/usr/bin/electron', file, file], folder, 2)).toEqual([file])
  })
})
