import {
  existsSync, linkSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, utimesSync, writeFileSync
} from 'node:fs'
import Database from 'better-sqlite3'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { automaticBackupState, listAutomaticBackups, runAutoBackup, startAutoBackup, stopAutoBackup } from './auto-backup'
import { automaticBackupFileName } from './backup-names'
import { applyPreview, buildCurrentBackup, mergeBackupFromFile, previewRecovery, readBackupFromFile, writeBackupToFile } from './db/backup'
import { BackupBuilder } from '@shared/testing/backup-builder'
import { backupFingerprint, parseBackup } from './db/backup-core'
import { createComment } from './db/comments'
import { closeDatabase, getSqlite, initDatabase } from './db/database'
import { getSettings, updateSettings } from './db/settings'
import { createTask } from './db/tasks'
import { useTestDatabase } from './testing/database'
import { getHistoryStatus } from './history'

const probe = vi.hoisted(() => ({
  root: '', failure: '', collision: '', reads: [] as string[],
  duringRead: undefined as ((file: string) => void) | undefined,
  duringWrite: undefined as (() => void) | undefined
}))
vi.mock('electron', () => ({
  app: { getPath: () => probe.root, getVersion: () => '0.47.1', getLocale: () => 'pt-BR' }
}))

// Keep the actual SQLite, paths, bytes, folder and timer. Fail one OS operation.
vi.mock('node:fs', async importOriginal => {
  const fs = await importOriginal<typeof import('node:fs')>()
  const fail = (code: string) => {
    throw Object.assign(new Error('marcador-privado'), { code })
  }
  return {
    ...fs,
    writeFileSync: (...args: Parameters<typeof fs.writeFileSync>) => {
      if (probe.failure === 'write') fail('ENOSPC')
      if (probe.failure === 'attachment' && Buffer.isBuffer(args[1])) fail('EIO')
      fs.writeFileSync(...args)
      probe.duringWrite?.()
      if (probe.collision) fs.writeFileSync(probe.collision, 'Outra gravação', { flag: 'wx' })
    },
    fsyncSync: (fd: number) => {
      if (probe.failure === 'sync') fail('ENOSPC')
      fs.fsyncSync(fd)
    },
    linkSync: (...args: Parameters<typeof fs.linkSync>) => {
      if (probe.failure === 'publish') fail('EACCES')
      if (probe.failure === 'link' || probe.failure === 'late') fail('ENOTSUP')
      return fs.linkSync(...args)
    },
    copyFileSync: (...args: Parameters<typeof fs.copyFileSync>) => {
      if (probe.failure === 'late') fs.writeFileSync(args[1], 'Outra gravação', { flag: 'wx' })
      return fs.copyFileSync(...args)
    },
    renameSync: (...args: Parameters<typeof fs.renameSync>) => {
      if (probe.failure === 'late') fs.writeFileSync(args[1], 'Outra gravação', { flag: 'wx' })
      if (probe.failure === 'rename') fail('EACCES')
      return fs.renameSync(...args)
    },
    readFileSync: (...args: Parameters<typeof fs.readFileSync>) => {
      probe.reads.push(String(args[0]))
      probe.duringRead?.(String(args[0]))
      if (probe.failure === 'read') fail('EIO')
      return fs.readFileSync(...args)
    }
  }
})

useTestDatabase()
let folder: string
const instant = new Date('2030-03-02T20:08:00Z')

beforeEach(() => {
  probe.duringWrite = undefined
  probe.duringRead = undefined
  probe.root = mkdtempSync(join(tmpdir(), 'reado-backup-'))
  probe.failure = ''
  probe.collision = ''
  probe.reads = []
  folder = join(probe.root, 'Cópias')
  mkdirSync(folder)
  vi.useFakeTimers()
  vi.setSystemTime(instant)
  vi.spyOn(console, 'info').mockImplementation(() => undefined)
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  updateSettings({ autoBackup: true, backupFolder: folder, backupKeep: 1, backupIntervalHours: 6 })
})

afterEach(() => {
  stopAutoBackup()
  vi.useRealTimers()
  vi.restoreAllMocks()
  closeDatabase()
  rmSync(probe.root, { recursive: true, force: true })
})

function references() {
  const task = createTask({ content: 'Com arquivos' })
  const comment = createComment({ taskId: task.id, content: 'Amostra' })
  const dir = join(probe.root, 'attachments')
  mkdirSync(dir)
  const valid = join(dir, 'a-local.txt')
  const absent = join(dir, 'b-ausente.txt')
  const outside = join(probe.root, 'c-fora.txt')
  writeFileSync(valid, 'Lido')
  writeFileSync(outside, 'marcador-privado')
  const add = getSqlite().prepare(
    'INSERT INTO attachments (id, comment_id, file_name, file_path, mime_type, size, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
  )
  for (const [id, path] of [['a', valid], ['b', absent], ['c', outside]]) {
    add.run(id, comment.id, id + '.txt', path, 'text/plain', 4, instant.toISOString())
  }
  return valid
}

describe('E156: duração, falhas e conteúdo das cópias automáticas', () => {
  it.each([['write', 'diskFull'], ['sync', 'diskFull'], ['publish', 'accessDenied']])(
    'uma falha em %s não confirma, não deixa a escrita pela metade e permite repetir',
    (step, kind) => {
      const manual = 'ReaDo-backup-2030-03-02.json'
      const older = automaticBackupFileName(new Date('2030-03-01'))
      for (const name of [manual, older]) writeFileSync(join(folder, name), 'Anterior')
      probe.failure = step
      const failed = runAutoBackup({ force: true })
      expect(failed).toMatchObject({ status: 'failed', issue: { kind } })
      expect(JSON.stringify(failed)).not.toContain('marcador-privado')
      expect(vi.mocked(console.error).mock.calls.flat().map(String).join(' ')).not.toContain('marcador-privado')
      expect(readdirSync(folder).sort()).toEqual([manual, older].sort())
      expect(readFileSync(join(folder, older), 'utf8')).toBe('Anterior')
      probe.failure = ''
      const result = runAutoBackup({ force: true })
      expect(result.status).toBe('written')
      expect(readFileSync(join(folder, manual), 'utf8')).toBe('Anterior')
      expect(existsSync(join(folder, older))).toBe(false)
      const [current] = listAutomaticBackups()
      expect(parseBackup(readFileSync(current.path, 'utf8')).schemaVersion).toBe(26)
    }
  )

  it('uma falha na substituição manual não altera o destino nem deixa o temporário', () => {
    const prior = join(folder, 'anterior.json')
    writeFileSync(prior, 'Íntegra')
    probe.failure = 'rename'
    expect(() => writeBackupToFile(prior)).toThrow(expect.objectContaining({ code: 'backup.accessDenied' }))
    expect(readFileSync(prior, 'utf8')).toBe('Íntegra')
    expect(readdirSync(folder)).toEqual(['anterior.json'])
  })

  it('uma verificação sem gravar não apaga o alerta anterior de falta de espaço', () => {
    expect(runAutoBackup().status).toBe('written')
    const original = readdirSync(folder)
    probe.failure = 'write'
    expect(runAutoBackup({ force: true }).status).toBe('failed')
    expect(automaticBackupState().issue).toEqual({ kind: 'diskFull' })
    expect(runAutoBackup().status).toBe('unchanged')
    expect(automaticBackupState().issue).toEqual({ kind: 'diskFull' })
    expect(readdirSync(folder)).toEqual(original)
    probe.failure = ''
    expect(runAutoBackup({ force: true }).status).toBe('written')
    expect(automaticBackupState().issue).toBeNull()
  })

  it('retenta após falha agendada, mantém a preferência e não repete sem alteração', () => {
    probe.failure = 'write'
    startAutoBackup()
    vi.advanceTimersByTime(5_000)
    expect(getSettings().autoBackup).toBe(true)
    expect(console.error).toHaveBeenCalledTimes(1)
    expect(readdirSync(folder)).toEqual([])
    probe.failure = ''
    vi.advanceTimersByTime(6 * 3_600_000 - 1)
    expect(readdirSync(folder)).toEqual([])
    vi.advanceTimersByTime(1)
    const names = readdirSync(folder)
    expect(names).toHaveLength(1)
    vi.advanceTimersByTime(6 * 3_600_000)
    expect(readdirSync(folder)).toEqual(names)
    stopAutoBackup()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('a última cópia gravada sobrevive à rotação mesmo com uma data futura', () => {
    const old = join(folder, automaticBackupFileName(new Date('2030-03-01')))
    writeFileSync(old, 'Anterior')
    const future = new Date('2031-01-01')
    utimesSync(old, future, future)
    createTask({ content: 'Depois' })
    const saved = runAutoBackup({ force: true })
    expect(saved).toMatchObject({ path: join(folder, automaticBackupFileName()) })
    const [current] = listAutomaticBackups()
    expect(current.path).not.toBe(old)
    expect(parseBackup(readFileSync(current.path, 'utf8')).tables.tasks[0].content).toBe('Depois')
  })

  it('datas futuras não duplicam Y nem ocultam o retorno ao conteúdo X', () => {
    updateSettings({ backupKeep: 4, theme: 'light' })
    const old = join(folder, automaticBackupFileName(new Date('2030-03-01')))
    writeFileSync(old, JSON.stringify(buildCurrentBackup()))
    const future = new Date('2031-01-01')
    utimesSync(old, future, future)
    updateSettings({ theme: 'dark' })
    runAutoBackup()
    expect(listAutomaticBackups()).toHaveLength(2)
    vi.advanceTimersByTime(1000)
    runAutoBackup()
    expect(listAutomaticBackups()).toHaveLength(2)
    updateSettings({ theme: 'light' })
    runAutoBackup()
    expect(listAutomaticBackups()).toHaveLength(3)
  })

  it('a cópia válida sobrevive a uma chave legada que o restaurador rejeitaria', () => {
    runAutoBackup({ force: true })
    const [initial] = listAutomaticBackups()
    const before = readFileSync(initial.path)
    const manual = join(folder, 'manual.json')
    writeFileSync(manual, before)
    getSqlite().exec("INSERT INTO projects(id, name, created_at, updated_at) VALUES(' ', 'Inválido', '2025-01-01', '2025-01-01')")
    vi.advanceTimersByTime(1000)
    expect(runAutoBackup()).toMatchObject({ status: 'failed' })
    expect(() => writeBackupToFile(manual)).toThrow()
    expect(readdirSync(folder).sort()).toEqual([initial.name, 'manual.json'].sort())
    for (const path of [initial.path, manual]) expect(readFileSync(path)).toEqual(before)
  })

  it('alcançar o horário anterior não volta a promover X nem descarta Y antes de X', () => {
    updateSettings({ backupKeep: 2, theme: 'light' })
    const x = join(folder, automaticBackupFileName(new Date('2030-03-01')))
    writeFileSync(x, JSON.stringify(buildCurrentBackup()))
    const future = new Date(instant.getTime() + 1000)
    utimesSync(x, future, future)
    updateSettings({ theme: 'dark' })
    expect(runAutoBackup().status).toBe('written')
    const [y] = listAutomaticBackups()
    expect(y.path).not.toBe(x)
    vi.advanceTimersByTime(1001)
    expect(runAutoBackup().status).toBe('unchanged')
    updateSettings({ theme: 'light' })
    expect(runAutoBackup().status).toBe('written')
    expect(existsSync(x)).toBe(false)
    expect(existsSync(y.path)).toBe(true)
    expect(listAutomaticBackups()).toHaveLength(2)
  })

  it.each(['normal', 'link'])('uma publicação concorrente não é substituída (%s)', mode => {
    const other = join(folder, automaticBackupFileName())
    probe.collision = other
    probe.failure = mode
    expect(runAutoBackup({ force: true }).status).toBe('failed')
    expect(readFileSync(other, 'utf8')).toBe('Outra gravação')
    expect(readdirSync(folder)).toEqual([automaticBackupFileName()])
  })

  it('uma parcial em volume sem links físicos nunca substitui uma gravação durante a publicação', () => {
    references()
    probe.failure = 'late'
    const manual = join(folder, 'outra.json')
    expect(() => writeBackupToFile(manual)).toThrow(expect.objectContaining({ code: 'backup.partialOverwrite' }))
    expect(readFileSync(manual, 'utf8')).toBe('Outra gravação')
    expect(readdirSync(folder)).toEqual(['outra.json'])
  })

  it('em volume sem links físicos, uma parcial nova não substitui um arquivo existente', () => {
    references()
    probe.failure = 'link'
    const manual = join(folder, 'livre.json')
    const prior = join(folder, 'anterior.json')
    writeFileSync(prior, 'Íntegra')
    expect(writeBackupToFile(manual).omittedAttachments).toBe(2)
    expect(parseBackup(readFileSync(manual, 'utf8')).omittedAttachments).toBe(2)
    expect(() => writeBackupToFile(prior)).toThrow(expect.objectContaining({ code: 'backup.partialOverwrite' }))
    expect(readFileSync(prior, 'utf8')).toBe('Íntegra')
    expect(runAutoBackup({ force: true })).toMatchObject({ status: 'written', omittedAttachments: 2 })
    expect(readdirSync(folder)).toHaveLength(3)
  })

  it('dois pedidos no mesmo milissegundo conservam os dois conteúdos', () => {
    updateSettings({ backupKeep: 2 })
    runAutoBackup({ force: true })
    createTask({ content: 'Extra' })
    runAutoBackup({ force: true })
    const counts = listAutomaticBackups().map(item => parseBackup(readFileSync(item.path, 'utf8')).tables.tasks.length)
    expect(counts.sort()).toEqual([0, 1])
  })

  it('avisa de duas omissões sem abrir o arquivo externo ou o ausente e mantém a íntegra', () => {
    runAutoBackup({ force: true })
    const [complete] = listAutomaticBackups()
    const before = readFileSync(complete.path)
    vi.advanceTimersByTime(1000)
    const valid = references()
    probe.reads = []
    const saved = runAutoBackup({ force: true })
    expect(probe.reads).toEqual([valid])
    expect(saved).toMatchObject({ status: 'written', omittedAttachments: 2 })
    expect(listAutomaticBackups()).toHaveLength(2)
    const current = listAutomaticBackups().find(item => item.name.endsWith('.partial.json'))!
    const raw = readFileSync(current.path, 'utf8')
    const payload = parseBackup(raw)
    expect(raw).not.toContain('marcador-privado')
    expect(payload.omittedAttachments).toBe(2)
    expect(payload.tables.attachments.map(row => row.id)).toEqual(['a'])
    expect(Buffer.from(payload.files!.a.dataBase64, 'base64').toString()).toBe('Lido')
    expect(runAutoBackup()).toMatchObject({ status: 'unchanged', omittedAttachments: 2 })
    vi.advanceTimersByTime(1000)
    const next = runAutoBackup({ force: true })
    expect(next.status).toBe('written')
    expect(existsSync(current.path)).toBe(false)
    expect(listAutomaticBackups()).toHaveLength(2)
    expect(readFileSync(complete.path)).toEqual(before)
  })

  it('não substitui o destino de uma exportação manual por uma cópia parcial', () => {
    references()
    const path = join(folder, 'anterior.json')
    writeFileSync(path, 'Íntegra')
    expect(() => writeBackupToFile(path)).toThrow(expect.objectContaining({ code: 'backup.partialOverwrite' }))
    expect(readFileSync(path, 'utf8')).toBe('Íntegra')
  })

  it('uma falha de leitura não é confundida com uma referência ausente', () => {
    references()
    probe.failure = 'read'
    expect(runAutoBackup({ force: true })).toMatchObject({ status: 'failed' })
    expect(readdirSync(folder)).toEqual([])
  })

  it('o marcador de omissões é validado e altera a comparação de conteúdo', () => {
    const base = buildCurrentBackup()
    expect(backupFingerprint({ ...base, omittedAttachments: 1 })).not.toBe(backupFingerprint(base))
    for (const value of [false, -1, 1.2, '3', null, Number.MAX_SAFE_INTEGER + 1]) {
      expect(() => parseBackup(JSON.stringify({ ...base, omittedAttachments: value }))).toThrow()
    }
    expect(backupFingerprint({ ...base, omittedAttachments: 0 })).toBe(backupFingerprint(base))
  })
})

describe('E157: cópia antes da recuperação', () => {
  const input = () => {
    const path = join(probe.root, 'renomeado.json')
    const backup = new BackupBuilder().task('nova', 'Substituta').build()
    writeFileSync(path, JSON.stringify({ ...backup, omittedAttachments: 3 }))
    return path
  }

  it.each([['restauração', readBackupFromFile], ['mescla', mergeBackupFromFile]] as const)(
    '%s mantém as cinco íntegras e indica a parcial prévia mesmo com horário repetido', (_, apply) => {
      const path = input()
      const safety = join(probe.root, 'backups', 'pre-import')
      mkdirSync(safety, { recursive: true })
      const names = Array.from({ length: 5 }, (_, i) => 'ReaDo-pre-import-2030-03-02T20-08-00-00' + i + 'Z')
      for (const name of names) {
        writeFileSync(join(safety, name + '.json'), JSON.stringify(buildCurrentBackup()))
        writeFileSync(join(safety, name + '.partial.json'), 'Parcial anterior')
      }
      const old = names.map(name => readFileSync(join(safety, name + '.json')))
      writeFileSync(join(safety, 'ReaDo-pre-import-meu.json'), 'Particular')
      references()
      const result = apply(path)
      expect(result.warnings).toMatchObject({
        sourceOmissions: 3, missingAttachments: 0, ignoredColumns: 0,
        safety: { kind: 'partial', count: 2 }
      })
      for (const [i, name] of names.entries()) {
        expect(readFileSync(join(safety, name + '.json'))).toEqual(old[i])
      }
      expect(readFileSync(join(safety, 'ReaDo-pre-import-meu.json'), 'utf8')).toBe('Particular')
      const partials = readdirSync(safety).filter(name => name.endsWith('.partial.json'))
      expect(partials).toHaveLength(5)
      const fresh = partials.filter(name => !names.includes(name.replace('.partial.json', '')))
      expect(fresh).toEqual(['ReaDo-pre-import-2030-03-02T20-08-00-005Z.partial.json'])
      const copy = parseBackup(readFileSync(join(safety, fresh[0]), 'utf8'))
      expect(copy.omittedAttachments).toBe(2)
      expect(copy.tables.tasks.map(item => item.content)).toEqual(['Com arquivos'])
      expect(Object.keys(copy.files!)).toEqual(['a'])
      expect(getSqlite().pragma('foreign_key_check')).toEqual([])
    }
  )

  it('sem espaço para a segurança prévia, a restauração para e a mescla retorna aviso', () => {
    const path = input()
    createTask({ content: 'Manter' })
    probe.failure = 'write'
    expect(() => readBackupFromFile(path)).toThrow(expect.objectContaining({ code: 'backup.preImportFailed' }))
    const read = () => getSqlite().prepare('SELECT content FROM tasks ORDER BY content').pluck().all()
    expect(read()).toEqual(['Manter'])
    const result = mergeBackupFromFile(path)
    expect(result.warnings).toMatchObject({ safety: { kind: 'failed' }, sourceOmissions: 3 })
    expect(read()).toEqual(['Manter', 'Substituta'])
    expect(readdirSync(join(probe.root, 'backups', 'pre-import'))).toEqual([])
  })
})

describe('E157: uma recuperação nunca retira a própria origem', () => {
  for (const [mode, apply] of [['restaurar', readBackupFromFile], ['mesclar', mergeBackupFromFile]] as const) {
    it.each(['ok', 'alias', 'base64', 'attachment'])(mode + ' a mais antiga das cinco prévias, etapa %s', step => {
      const safety = join(probe.root, 'backups', 'pre-import')
      mkdirSync(safety, { recursive: true })
      const names = Array.from({ length: 5 }, (_, index) => 'ReaDo-pre-import-2025-01-0' + (index + 1) + 'T00-00-00-000Z.json')
      const source = join(safety, names[0])
      const payload = new BackupBuilder().task('first', 'Preservar')
        .comment('c', 'first', 'Nota').attachment('a', 'c', 'nota.txt', 'Exemplo').build()
      if (step === 'base64') payload.files.a.dataBase64 = 'inválido%'
      const bytes = JSON.stringify(payload)
      for (const [i, name] of names.entries()) {
        const path = join(safety, name)
        writeFileSync(path, i === 0 ? bytes : new BackupBuilder().task('other' + i, 'Outra').toJSON())
        const day = new Date(Date.UTC(2025, 0, i + 1))
        utimesSync(path, day, day)
      }
      createTask({ content: 'Anterior' })
      const history = getHistoryStatus()
      const chosen = step === 'alias' ? join(probe.root, 'outra-grafia.json') : source
      if (step === 'alias') linkSync(source, chosen)
      const invalid = step === 'base64' || step === 'attachment'
      probe.failure = step
      if (invalid) {
        expect(() => apply(chosen)).toThrow(expect.objectContaining({
          code: step === 'base64' ? 'backup.invalid' : 'backup.recoveryFailed'
        }))
        expect(getHistoryStatus()).toEqual(history)
        expect(readdirSync(join(probe.root, 'attachments'))).toEqual([])
      } else expect(apply(chosen).imported).toBe(true)
      expect(readFileSync(chosen, 'utf8')).toEqual(bytes)
      expect(existsSync(source)).toBe(true)
      expect(readFileSync(source, 'utf8')).toEqual(bytes)
      const files = readdirSync(safety)
      expect(files).toHaveLength(5)
      const fresh = files.filter(name => !names.includes(name))
      expect(fresh).toHaveLength(1)
      expect(parseBackup(readFileSync(join(safety, fresh[0]), 'utf8')).tables.tasks[0].content).toBe('Anterior')
      const tasks = getSqlite().prepare('SELECT content FROM tasks ORDER BY content').pluck().all()
      expect(tasks).toEqual(invalid ? ['Anterior'] : mode === 'restaurar' ? ['Preservar'] : ['Anterior', 'Preservar'])
    })
  }
})

describe('E157b: a exportação manual fica fora da rotação', () => {
  it.each([
    'ReaDo-backup-2030-03-02T20-08-00-003Z.json',
    'ReaDo-backup-2030-03-02T20-08-00-003Z.partial.json',
    'ReaDo-pre-import-2030-03-02T20-08-00-003Z.json',
    'ReaDo-pre-import-2030-03-02T20-08-00-003Z.partial.json',
    'reado-BACKUP-2030-03-02t20-08-00-003z.JSON'
  ])('recusa criar e substituir %s sem mudar o destino', name => {
    const target = join(folder, name)
    const check = () => expect(() => writeBackupToFile(target))
      .toThrow(expect.objectContaining({ code: 'backup.reservedName' }))
    check()
    expect(readdirSync(folder)).toEqual([])
    writeFileSync(target, 'Íntegra')
    check()
    expect(readFileSync(target, 'utf8')).toBe('Íntegra')
    expect(readdirSync(folder)).toEqual([name])
  })

  it('uma parcial manual não pode entrar na lista com o nome de uma completa', () => {
    references()
    const file = join(folder, automaticBackupFileName())
    expect(() => writeBackupToFile(file)).toThrow(expect.objectContaining({ code: 'backup.reservedName' }))
    expect(existsSync(file)).toBe(false)
    expect(automaticBackupState().files).toEqual([])
  })

  it('o nome sugerido e nomes personalizados continuam fora das duas rotações', () => {
    const names = [
      'ReaDo-backup-2030-03-02.json',
      'Cópia de ' + automaticBackupFileName(),
      'ReaDo-pre-import-meu.json'
    ]
    references()
    for (const name of names) {
      expect(writeBackupToFile(join(folder, name)).omittedAttachments).toBe(2)
    }
    for (let i = 0; i < 3; ++i) expect(runAutoBackup({ force: true }).status).toBe('written')
    expect(listAutomaticBackups()).toHaveLength(1)
    for (const name of names) {
      expect(parseBackup(readFileSync(join(folder, name), 'utf8')).omittedAttachments).toBe(2)
    }
  })
})

describe('E159: confirmação da prévia', () => {
  it.each(['restore', 'merge'] as const)('recusa aplicar se o anexo muda durante a cópia prévia (%s)', mode => {
    const valid = references()
    const data = new BackupBuilder().task('nova', 'Substituta').toJSON()
    const file = join(probe.root, 'entrada.json')
    writeFileSync(file, data)
    probe.reads = []
    const { source, preview } = previewRecovery(file, mode)
    expect(probe.reads).toEqual([file, valid])
    expect(preview.localOmissions).toBe(2)
    const history = getHistoryStatus()
    const before = getSqlite().prepare('SELECT * FROM tasks').all()
    probe.duringWrite = () => {
      probe.duringWrite = undefined
      writeFileSync(valid, 'Novo')
    }
    expect(() => applyPreview(source)).toThrow(expect.objectContaining({ code: 'backup.expired' }))
    expect(getSqlite().prepare('SELECT * FROM tasks').all()).toEqual(before)
    expect(getHistoryStatus()).toEqual(history)
    expect(readFileSync(valid, 'utf8')).toBe('Novo')
    const dir = join(probe.root, 'backups', 'pre-import')
    const saved = readdirSync(dir)
    expect(saved).toHaveLength(1)
    const copy = parseBackup(readFileSync(join(dir, saved[0]), 'utf8'))
    expect(Buffer.from(copy.files!.a.dataBase64, 'base64').toString()).toBe('Lido')
  })

  it('aplica os mesmos bytes que conferiu, sem reabrir o arquivo depois da cópia prévia', () => {
    const file = join(probe.root, 'escolha.json')
    writeFileSync(file, new BackupBuilder().task('nova', 'Conferida').toJSON())
    const { source } = previewRecovery(file, 'restore')
    probe.reads = []
    probe.duringWrite = () => {
      probe.duringWrite = undefined
      writeFileSync(file, new BackupBuilder().task('nova', 'Diferença tardia').toJSON())
    }
    expect(applyPreview(source).imported).toBe(true)
    expect(probe.reads.filter(path => path === file)).toHaveLength(1)
    expect(getSqlite().prepare('SELECT content FROM tasks').pluck().all()).toEqual(['Conferida'])
    expect(readFileSync(file, 'utf8')).toContain('Diferença tardia')
  })
})

describe('E159: estabilidade durante a seleção', () => {
  it('invalida uma simulação que não viu a gravação feita durante a leitura dos anexos', () => {
    closeDatabase()
    const path = join(probe.root, 'atual.db')
    initDatabase(path)
    const valid = references()
    const file = join(probe.root, 'selecao.json')
    writeFileSync(file, new BackupBuilder().task('nova', 'Substituta').toJSON())
    probe.duringRead = filePath => {
      if (filePath !== valid) return
      probe.duringRead = undefined
      const writer = new Database(path)
      try {
        expect(writer.pragma('journal_mode', { simple: true })).toBe('wal')
        writer.prepare(`INSERT INTO tasks (id, content, created_at, updated_at) VALUES (?, ?, ?, ?)`)
          .run('outra', 'Chegou depois da simulação', instant.toISOString(), instant.toISOString())
      } finally {
        writer.close()
      }
    }
    expect(() => previewRecovery(file, 'restore')).toThrow(expect.objectContaining({ code: 'backup.expired' }))
    expect(getSqlite().prepare('SELECT content FROM tasks').pluck().all()).toContain('Chegou depois da simulação')
    expect(existsSync(join(probe.root, 'backups'))).toBe(false)
  }, 30_000)

  it('uma falha local de leitura recusa a restauração e ainda admite mescla com aviso', () => {
    const valid = references()
    const file = join(probe.root, 'selecao.json')
    writeFileSync(file, new BackupBuilder().task('nova', 'Mesclada').toJSON())
    const legible = previewRecovery(file, 'merge')
    const refuse = (path: string): void => {
      if (path === valid) throw Object.assign(new Error('marcador-privado'), { code: 'EACCES' })
    }
    probe.duringRead = refuse
    expect(() => applyPreview(legible.source)).toThrow(expect.objectContaining({ code: 'backup.expired' }))
    expect(() => previewRecovery(file, 'restore')).toThrow(expect.objectContaining({ code: 'backup.preImportFailed' }))
    const missing = previewRecovery(file, 'merge')
    expect(missing.preview).toMatchObject({ localOmissions: 3, safetyUnavailable: true })
    probe.duringRead = undefined
    expect(() => applyPreview(missing.source)).toThrow(expect.objectContaining({ code: 'backup.expired' }))
    expect(existsSync(join(probe.root, 'backups'))).toBe(false)
    probe.duringRead = refuse
    const next = previewRecovery(file, 'merge')
    expect(applyPreview(next.source)).toMatchObject({
      imported: true, summary: { tasks: 1 }, warnings: { safety: { kind: 'failed' } }
    })
    probe.duringRead = undefined
    expect(readFileSync(valid, 'utf8')).toBe('Lido')
    expect(getSqlite().prepare('SELECT content FROM tasks ORDER BY content').pluck().all()).toEqual(['Com arquivos', 'Mesclada'])
  })
})
