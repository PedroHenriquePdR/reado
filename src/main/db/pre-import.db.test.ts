import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BackupBuilder } from '@shared/testing/backup-builder'
import { getHistoryStatus } from '../history'
import { useTestDatabase } from '../testing/database'
import { readBackupFromFile } from './backup'
import { getSqlite } from './database'
import { createTask, listTasks } from './tasks'

// Only the file store is simulated. Exercise the real in-memory SQLite restore.
const store = vi.hoisted(() => ({
  input: '',
  data: new Map<string, string>(),
  fail: '',
  removed: [] as string[]
}))

vi.mock('electron', () => ({
  app: { getPath: () => 'virtual', getVersion: () => '0.1.0', getLocale: () => 'pt-BR' }
}))

vi.mock('node:fs', async importOriginal => {
  const original = await importOriginal<typeof import('node:fs')>()
  const { basename } = await import('node:path')
  const reject = (step: string) => {
    if (store.fail === step) throw new Error('Falha simulada em ' + step)
  }
  return {
    ...original,
    mkdirSync: (path: string) => {
      if (basename(path) === 'pre-import') reject('mkdir')
    },
    statSync: () => ({ dev: 1n, ino: 1n }),
    lstatSync: (path: string) => {
      const name = basename(path)
      if (name === 'attachments' || name === 'pre-import') return { isDirectory: () => true }
      return store.data.has(name)
        ? { isFile: () => true, mtimeMs: name.includes('2099') ? 1000n : 1n, dev: 2n, ino: 2n }
        : undefined
    },
    readFileSync: () => Buffer.from(store.input),
    openSync: (file: string, flags: string) => {
      if (flags !== 'wx' || store.data.has(basename(file))) throw new Error('Abertura inválida')
      store.data.set(basename(file), '')
      return file
    },
    closeSync: () => undefined,
    fsyncSync: () => undefined,
    writeFileSync: (file: string, data: string) => {
      reject('write')
      store.data.set(basename(file), data)
    },
    linkSync: (from: string, to: string) => {
      reject('publish')
      if (store.data.has(basename(to))) throw new Error('Nome ocupado')
      store.data.set(basename(to), store.data.get(basename(from))!)
    },
    readdirSync: () => {
      reject('list')
      return [...store.data.keys()]
    },
    unlinkSync: (file: string) => {
      if (basename(file).endsWith('.json')) reject('prune')
      store.removed.push(basename(file))
      store.data.delete(basename(file))
    }
  }
})

useTestDatabase()

const future = Array.from({ length: 5 }, (_, i) => 'ReaDo-pre-import-2099-01-01T00-00-00-00' + i + 'Z.json')

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  vi.stubEnv('READO_LANGUAGE', 'pt-BR')
  store.input = new BackupBuilder().task('nova', 'Substituta').toJSON()
  store.data.clear()
  store.removed = []
  for (const name of future) store.data.set(name, '{}')
  createTask({ content: 'Anterior' })
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
})

describe('E134: segurança da cópia anterior à restauração', () => {
  it('recusa substituir dados antigos se a cópia gerada não puder ser restaurada', () => {
    store.fail = ''
    const db = getSqlite()
    db.exec("INSERT INTO projects(id, name, created_at, updated_at) VALUES(' ', 'Antigo', '2025-01-01', '2025-01-01')")
    const history = getHistoryStatus()
    expect(() => readBackupFromFile('entrada.json')).toThrow(expect.objectContaining({ code: 'backup.preImportFailed' }))
    expect(listTasks().map(task => task.content)).toEqual(['Anterior'])
    expect(db.prepare('SELECT name FROM projects').pluck().get()).toBe('Antigo')
    expect(getHistoryStatus()).toEqual(history)
    expect(store.data.size).toBe(5)
    expect(store.removed).toEqual([])
  })

  it.each(['mkdir', 'write', 'publish'])('falha em %s preserva os dados e as cópias anteriores', step => {
    store.fail = step
    const history = getHistoryStatus()
    expect(() => readBackupFromFile('entrada.json')).toThrow(expect.objectContaining({ code: 'backup.preImportFailed' }))
    expect(listTasks().map(task => task.content)).toEqual(['Anterior'])
    expect(getHistoryStatus()).toEqual(history)
    expect(store.removed).toEqual(step === 'mkdir' ? [] : [expect.stringMatching(/\.json\.tmp$/)])
    expect([...store.data.keys()]).toEqual(future)
  })

  it.each(['list', 'prune', 'ok'])('a cópia nova sobrevive a datas futuras e falhas de limpeza (%s)', step => {
    store.fail = step
    expect(readBackupFromFile('entrada.json').imported).toBe(true)
    expect(listTasks().map(task => task.content)).toEqual(['Substituta'])
    const copy = [...store.data.keys()].find(name => !future.includes(name) && name.endsWith('.json'))
    expect(copy).toBeDefined()
    expect(JSON.parse(store.data.get(copy!)!).tables.tasks).toMatchObject([{ content: 'Anterior' }])
    expect(store.data.size).toBe(step === 'ok' ? 5 : 6)
  })
})
