import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import Database from 'better-sqlite3'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { startFocusCommand, type ActiveFocus } from '@shared/focus'
import { BackupBuilder } from '@shared/testing/backup-builder'
import { redo, undo } from '../history'
import { useTestDatabase } from '../testing/database'
import { archiveTasks } from './archive'
import { buildBackup, mergeBackup, parseBackup, restoreBackup, type FileStore } from './backup-core'
import { inspectBackup } from './backup-preview'
import { productivityStats } from './completions'
import { applyMigrations, closeDatabase, getSqlite, initDatabase } from './database'
import { changeFocus, checkpointFocus, readFocus, recoverFocus } from './focus'
import type { FocusRow } from './focus-row'
import { createTask, deleteTask, duplicateTask, getTask, toggleTask, updateTask } from './tasks'

useTestDatabase()

const files: FileStore = { attachmentsDirectory: '/virtual', writeFile() {}, removeFile() {} }
const minute = 60_000
let tick = 0
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 4, 10))
  tick = 0
  vi.spyOn(performance, 'now').mockImplementation(() => tick)
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
})

function advance(duration: number): void {
  tick += duration
  vi.setSystemTime(Date.now() + duration)
}

function start(taskId: string): ActiveFocus {
  const task = getTask(taskId) ?? {
    id: taskId, updatedAt: '', dueDate: null, dueDatetime: null, durationAmount: null, durationUnit: null
  }
  return changeFocus(startFocusCommand(task, readFocus().slot)).active!
}

function command({ id, revision }: ActiveFocus, action: 'pause' | 'resume' | 'finish') {
  return changeFocus({ action, id, revision })
}

function sessions(db = getSqlite()): FocusRow[] {
  return db.prepare('SELECT * FROM focus_sessions ORDER BY rowid').all() as FocusRow[]
}

function exportProfile() {
  const backup = buildBackup(getSqlite(), { appVersion: '0.50.0', readAttachment: () => null })
  return parseBackup(JSON.stringify(backup))
}

describe('E162, relógio de foco por perfil', () => {
  it('duas janelas não iniciam duas sessões, mesmo com a primeira em pausa', () => {
    const first = createTask({ content: 'A' })
    const second = createTask({ content: 'B' })
    const a = start(first.id)
    const direct = getSqlite().prepare(`INSERT INTO focus_sessions
      (id, task_id, occurrence, started_at, started_day, measured_at, elapsed_ms, elapsed_by_day, state, revision)
      SELECT 'segunda', ?, '', started_at, started_day, measured_at, 0, '[]', 'running', 1 FROM focus_sessions`)
    for (const state of ['running', 'paused']) {
      expect(() => start(second.id)).toThrowError(expect.objectContaining({ code: 'focus.busy' }))
      expect(() => direct.run(second.id)).toThrow(/focus_one_open/)
      expect(sessions()).toMatchObject([{ id: a.id, state }])
      if (state === 'running') command(a, 'pause')
    }
    command(readFocus().active!, 'finish')
    expect(start(second.id).taskId).toBe(second.id)
  })

  it('não inicia numa vaga reutilizada nem na ocorrência seguinte exibindo ainda a anterior', () => {
    const task = createTask({ content: 'A', dueDate: '2026-12-04', recurrence: 'FREQ=DAILY' })
    const stale = { action: 'start' as const, taskId: task.id, revision: readFocus().slot, expected: {
      updatedAt: task.updatedAt, dueDate: task.dueDate, dueDatetime: task.dueDatetime,
      durationAmount: task.durationAmount, durationUnit: task.durationUnit
    } }
    const other = start(createTask({ content: 'B' }).id)
    command(other, 'finish')
    expect(() => changeFocus(stale)).toThrowError(expect.objectContaining({ code: 'focus.stale' }))
    const oldOccurrence = { ...stale, revision: readFocus().slot }
    toggleTask({ id: task.id, completed: true })
    expect(getTask(task.id)?.dueDate).toBe('2026-12-05')
    expect(() => changeFocus(oldOccurrence)).toThrowError(expect.objectContaining({ code: 'focus.stale' }))
    expect(readFocus().active).toBeNull()
    expect(start(task.id).state).toBe('running')
  })

  it('recusa por revisão uma pausa antiga após voltar a correr e o encerramento repetido', () => {
    const first = start(createTask({ content: 'A' }).id)
    const pause = command(first, 'pause').active!
    const again = command(pause, 'resume').active!
    expect(again).toMatchObject({ id: first.id, state: first.state, revision: first.revision + 2 })
    expect(() => command(first, 'pause')).toThrowError(expect.objectContaining({ code: 'focus.stale' }))
    expect(readFocus().active).toEqual(again)
    const before = readFocus()
    const end = command(again, 'finish')
    expect(end.active).toBeNull()
    expect(end.serial).toBeGreaterThan(before.serial)
    expect(() => command(again, 'finish')).toThrowError(expect.objectContaining({ code: 'focus.stale' }))
    expect(sessions()).toHaveLength(1)
  })

  it('soma 12 + 3 minutos, sem os sete de pausa e sem o salto do relógio civil', () => {
    const id = createTask({ content: 'A', durationAmount: 20 }).id
    const first = start(id)
    advance(12 * minute)
    vi.setSystemTime(Date.now() - 5 * 60 * minute)
    expect(checkpointFocus()?.active).toMatchObject({ elapsedMs: 12 * minute, revision: first.revision })
    const paused = command(first, 'pause').active!
    advance(7 * minute)
    updateTask({ id, durationAmount: 45 })
    expect(readFocus().active).toMatchObject({ elapsedMs: 12 * minute, estimateAmount: 20 })
    const running = command(paused, 'resume').active!
    advance(3 * minute)
    vi.setSystemTime(Date.now() + 8 * 60 * minute)
    command(running, 'finish')
    expect(sessions()).toMatchObject([{
      state: 'finished', elapsed_ms: 15 * minute, estimate_amount: 20, estimate_unit: 'minute',
      elapsed_by_day: JSON.stringify([['2026-12-04', 15 * minute]])
    }])
    expect(getTask(id)).toMatchObject({ durationAmount: 45, isCompleted: false })
    expect(productivityStats().totalCompleted).toBe(0)
  })

  it('separa a meia-noite local e não inclui a suspensão nem conta duas vezes a leitura', () => {
    vi.setSystemTime(new Date(2026, 11, 4, 23, 58))
    const a = start(createTask({ content: 'A' }).id)
    advance(5 * minute)
    expect(readFocus().active?.elapsedMs).toBe(5 * minute)
    const pause = checkpointFocus(true)!.active!
    expect(pause).toMatchObject({ state: 'paused', elapsedMs: 5 * minute, revision: a.revision + 1 })
    advance(360 * minute)
    expect(checkpointFocus(true)).toBeNull()
    expect(readFocus().active).toEqual(pause)
    expect(JSON.parse(sessions()[0].elapsed_by_day)).toEqual([['2026-12-04', 120000], ['2026-12-05', 180000]])
  })

  it('não cobra a suspensão se a escrita da pausa falhar', () => {
    start(createTask({ content: 'A' }).id)
    advance(minute)
    checkpointFocus()
    advance(5_000)
    getSqlite().exec("CREATE TRIGGER falhar BEFORE UPDATE ON focus_sessions BEGIN SELECT RAISE(ABORT, 'sem espaço'); END")
    expect(() => checkpointFocus(true)).toThrow(/sem espaço/)
    advance(180 * minute)
    getSqlite().exec('DROP TRIGGER falhar')
    const paused = readFocus().active!
    expect(paused).toMatchObject({ elapsedMs: 65_000, state: 'paused', savePending: true })
    expect(checkpointFocus()?.active).toEqual({ ...paused, savePending: false })
    expect(sessions()).toMatchObject([{ elapsed_ms: 65_000, state: 'paused' }])
    command(paused, 'resume')
    advance(4000)
    expect(readFocus().active?.elapsedMs).toBe(69_000)
  })

  it('congela o tempo antes da leitura que pode falhar ao suspender', () => {
    start(createTask({ content: 'A' }).id)
    advance(65_000)
    vi.spyOn(getSqlite(), 'prepare').mockImplementationOnce(() => { throw new Error('leitura falhou') })
    expect(() => checkpointFocus(true)).toThrow(/leitura falhou/)
    advance(180 * minute)
    const paused = readFocus().active!
    expect(paused).toMatchObject({ elapsedMs: 65_000, state: 'paused', savePending: true })
    expect(checkpointFocus()?.active).toEqual({ ...paused, savePending: false })
    expect(sessions()).toMatchObject([{ elapsed_ms: 65_000, state: 'paused' }])
  })

  it('um reinício inesperado recupera a última medição confirmada em pausa', () => {
    const dir = mkdtempSync(join(tmpdir(), 'reado-foco-'))
    const file = join(dir, 'reado.db')
    closeDatabase()
    try {
      initDatabase(file)
      const first = start(createTask({ content: 'Reinício' }).id)
      advance(2 * minute)
      checkpointFocus()
      advance(14_000)
      closeDatabase()
      advance(86_400_000)
      initDatabase(file)
      recoverFocus(getSqlite())
      recoverFocus(getSqlite())
      const recovered = readFocus().active!
      expect(recovered).toMatchObject({ id: first.id, state: 'paused', elapsedMs: 120000, revision: 2 })
      command(recovered, 'resume')
      advance(minute)
      expect(readFocus().active?.elapsedMs).toBe(180000)
    } finally {
      closeDatabase()
      rmSync(dir, { recursive: true, force: true })
    }
  }, 30_000)
})

describe('E162, ocorrência e histórico', () => {
  it('distingue dois avanços no mesmo instante e desfaz só o vínculo da ocorrência certa', () => {
    const id = createTask({ content: 'A', dueDate: '2026-12-04', recurrence: 'FREQ=DAILY' }).id
    const first = start(id)
    advance(minute)
    command(first, 'finish')
    start(id)
    advance(minute)
    const same = Date.now()
    toggleTask({ id, completed: true })
    const second = start(id)
    advance(3 * minute)
    command(second, 'pause')
    vi.setSystemTime(same)
    toggleTask({ id, completed: true })
    const [one, two] = getSqlite().prepare('SELECT * FROM task_completions ORDER BY rowid').all() as
      { id: string; completed_at: string }[]
    expect(one.id).not.toBe(two.id)
    expect(one.completed_at).toBe(two.completed_at)
    expect(getTask(id)?.dueDate).toBe('2026-12-06')
    expect(sessions()).toMatchObject([
      { completion_id: one.id, due_date: '2026-12-04', elapsed_ms: minute, state: 'finished' },
      { completion_id: one.id, due_date: '2026-12-04', elapsed_ms: minute, state: 'finished' },
      { completion_id: two.id, due_date: '2026-12-05', elapsed_ms: 3 * minute, occurrence: one.id, state: 'finished' }
    ])
    expect(productivityStats().totalCompleted).toBe(2)
    expect(undo().performed).toBe(true)
    expect(sessions().map(row => row.completion_id)).toEqual([one.id, one.id, null])
    expect(getTask(id)?.dueDate).toBe('2026-12-05')
    expect(readFocus().active).toBeNull()
    // A session started after undo must not be stolen by redo.
    start(id)
    advance(minute)
    expect(redo().performed).toBe(true)
    expect(sessions().map(row => row.completion_id)).toEqual([one.id, one.id, two.id, null])
    expect(sessions().map(row => row.elapsed_ms)).toEqual([minute, minute, 3 * minute, minute])
    expect(readFocus().active).toBeNull()
    expect(productivityStats().totalCompleted).toBe(2)
  })

  it('reabrir após o relógio voltar desfaz a conclusão da tarefa e preserva a ocorrência anterior', () => {
    const id = createTask({ content: 'A', dueDate: '2026-12-04', recurrence: 'FREQ=DAILY' }).id
    start(id)
    advance(minute)
    toggleTask({ id, completed: true })
    start(id)
    advance(2 * minute)
    vi.setSystemTime(Date.now() - 60 * minute)
    toggleTask({ id, completed: true, forever: true })
    const [first, last] = sessions()
    expect(first.completion_id).toBeTruthy()
    expect(last.completion_id).toBeTruthy()
    expect(first.completion_id).not.toEqual(last.completion_id)
    toggleTask({ id, completed: false })
    expect(sessions()).toEqual([first, { ...last, completion_id: null }])
    expect(undo().performed).toBe(true)
    expect(sessions()).toEqual([first, last])
    expect(redo().performed).toBe(true)
    expect(sessions()).toEqual([first, { ...last, completion_id: null }])
    expect(readFocus().active).toBeNull()
  })

  it('reabrir, desfazer e refazer preservam sessões sem reiniciar o foco', () => {
    const id = createTask({ content: 'A' }).id
    start(id)
    advance(minute)
    toggleTask({ id, completed: true })
    const linked = sessions()[0]
    expect(linked.completion_id).toBeTruthy()
    expect(() => start(id)).toThrowError(expect.objectContaining({ code: 'focus.unavailable' }))
    toggleTask({ id, completed: false })
    expect(sessions()[0].completion_id).toBeNull()
    expect(undo().performed).toBe(true)
    expect(sessions()).toEqual([linked])
    expect(redo().performed).toBe(true)
    expect(sessions()).toEqual([{ ...linked, completion_id: null }])
    expect(readFocus().active).toBeNull()
  })

  it('falhar ao registrar a conclusão desfaz a sessão, a tarefa e o vínculo na mesma transação', () => {
    const id = createTask({ content: 'A' }).id
    const initial = start(id)
    advance(minute)
    getSqlite().exec("CREATE TRIGGER falhar BEFORE INSERT ON change_log BEGIN SELECT RAISE(ABORT, 'bloqueado'); END")
    expect(() => toggleTask({ id, completed: true })).toThrow(/bloqueado/)
    expect(productivityStats().totalCompleted).toBe(0)
    expect(getTask(id)?.isCompleted).toBe(false)
    advance(minute)
    expect(readFocus().active).toEqual({ ...initial, elapsedMs: 2 * minute })
    expect(sessions()).toMatchObject([{ id: initial.id, completion_id: null, state: 'running' }])
  })

  it.each(['archive', 'delete'])('encerra no %s, preserva no desfazer e não copia ao duplicar', mode => {
    const id = createTask({ content: 'A' }).id
    const a = start(id)
    const copy = duplicateTask(id)
    toggleTask({ id: copy.id, completed: true })
    expect(readFocus().active).toEqual(a)
    advance(minute)
    if (mode === 'archive') archiveTasks([id])
    else deleteTask(id)
    expect(() => start(id)).toThrowError(expect.objectContaining({ code: 'focus.unavailable' }))
    expect(undo().performed).toBe(true)
    expect(getTask(id)?.content).toBe('A')
    expect(readFocus().active).toBeNull()
    expect(sessions()).toMatchObject([{ task_id: id, elapsed_ms: minute, state: 'finished', completion_id: null }])
  })
})

describe('E162, troca de perfis', () => {
  it('exporta o tempo até a leitura sem alterar o perfil e restaura o timer como encerrado', () => {
    const id = createTask({ content: 'A' }).id
    start(id)
    advance(minute)
    const before = getSqlite().serialize()
    const file = exportProfile()
    expect(file.tables.focus_sessions).toMatchObject([{ state: 'running', elapsed_ms: minute }])
    const preview = inspectBackup(getSqlite(), Buffer.from(JSON.stringify(file)), 'restore')
    expect(preview.differences.find(item => item.area === 'focus_sessions')).toMatchObject({ replaced: 1 })
    expect(getSqlite().serialize().equals(before)).toBe(true)
    advance(minute)
    expect(readFocus().active?.elapsedMs).toBe(2 * minute)
    restoreBackup(getSqlite(), file, files)
    expect(readFocus().active).toBeNull()
    expect(sessions()).toMatchObject([{ state: 'finished', elapsed_ms: minute, ended_at: file.tables.focus_sessions[0].measured_at }])
    expect(start(id).elapsedMs).toBe(0)
  })

  it.each(['running', 'paused'])('duas mesclas preservam o foco local em %s sem repetir os minutos', state => {
    const remote = start(createTask({ content: 'Remota' }).id)
    advance(7 * minute)
    command(remote, 'pause')
    const file = exportProfile()
    const db = new Database(':memory:')
    try {
      applyMigrations(db, ':memory:')
      restoreBackup(getSqlite(), buildBackup(db, { appVersion: '0.50.0', readAttachment: () => null }), files)
    } finally {
      db.close()
    }
    const original = start(createTask({ content: 'Local' }).id)
    advance(minute)
    if (state === 'paused') command(original, 'pause')
    const local = readFocus().active!
    const preview = inspectBackup(getSqlite(), Buffer.from(JSON.stringify(file)), 'merge')
    expect(preview.summary).toMatchObject({ focusSessions: 1 })
    expect(mergeBackup(getSqlite(), file, files).summary.focusSessions).toBe(1)
    expect(mergeBackup(getSqlite(), file, files).summary.focusSessions).toBe(0)
    expect(readFocus().active).toEqual(local)
    expect(sessions()).toMatchObject([{ id: local.id, state }, { id: remote.id, state: 'finished', elapsed_ms: 7 * minute }])
    advance(minute)
    expect(readFocus().active?.elapsedMs).toBe(state === 'running' ? 2 * minute : minute)
  })

  it('aceita cópia 25, recusa tabela ausente na 26 e exige minutos, dias e conclusão da mesma tarefa', () => {
    const db = getSqlite()
    const file = parseBackup(new BackupBuilder().task('a', 'A').task('b', 'B')
      .completion('c', 'b', 'B', '2026-01-01T12:00:00.000Z', '2026-01-01').toJSON())
    delete file.tables.focus_sessions
    expect(() => restoreBackup(db, file, files)).toThrow(/incompleto/)
    restoreBackup(db, { ...file, schemaVersion: 25 }, files)
    expect(getTask('a')?.content).toBe('A')
    const before = db.serialize()
    for (const bad of [
      { completion_id: 'c' }, { task_id: 'inexistente' }, { estimate_amount: 120 },
      { elapsed_ms: -10 }, { elapsed_ms: 101, elapsed_by_day: '[["2026-01-01",100]]' },
      { elapsed_ms: 2, elapsed_by_day: '[["2026-01-01",1],["2026-01-01",1]]' },
      { elapsed_ms: 10, elapsed_by_day: '[["2026-02-31",10]]' }, { elapsed_by_day: 'null' }
    ]) {
      file.tables.focus_sessions = new BackupBuilder().focus('s', 'a', bad).build().tables.focus_sessions
      expect(() => restoreBackup(db, file, files)).toThrow(/foco/)
      expect(() => mergeBackup(db, file, files)).toThrow(/foco/)
    }
    expect(db.serialize().equals(before)).toBe(true)
  })

  it.each([
    ['data impossível', '2026-02-31', 'id', ''],
    ['dia ilegível', 'sem-data', 'id', ''],
    ['conclusões distintas para a mesma ocorrência', '2026-02-01', 'id2', ''],
    ['duas ocorrências para a mesma conclusão', '2026-02-01', 'id', 'outra']
  ])('recusa vínculos de foco inconsistentes na restauração e mescla, %s', (_, day, link, occurrence) => {
    const db = getSqlite()
    const backup = parseBackup(new BackupBuilder().task('a', 'Leitura')
      .completion('id', 'a', 'Ler', '2026-02-01T10:00:00.000Z', day)
      .completion('id2', 'a', 'Reler', '2026-02-01T12:00:00.000Z', '2026-02-01')
      .focus('s1', 'a', { completion_id: 'id' })
      .focus('s2', 'a', { completion_id: link, occurrence }).toJSON())
    const before = db.serialize()
    expect(() => restoreBackup(db, backup, files)).toThrow(/foco/)
    expect(() => mergeBackup(db, backup, files)).toThrow(/foco/)
    expect(db.serialize().equals(before)).toBe(true)
  })

  it('a ordem das conclusões repetidas não permite importar vínculo com outra tarefa', () => {
    const file = new BackupBuilder().task('a', 'A').task('b', 'B')
      .completion('c', 'a', 'A', '2026-01-01T10:00:00.000Z', '2026-01-01')
      .completion('c', 'b', 'B', '2026-01-01T12:00:00.000Z', '2026-01-01')
      .focus('s', 'b', { completion_id: 'c' })
    expect(() => mergeBackup(getSqlite(), parseBackup(file.toJSON()), files)).toThrow(/referências inválidas/)
    expect(sessions()).toEqual([])
  })

  it('uma mescla não ocupa o identificador que refazer vai restaurar', () => {
    const id = createTask({ content: 'Local' }).id
    start(id)
    advance(minute)
    toggleTask({ id, completed: true })
    const linked = sessions()[0]
    expect(linked.completion_id).toBeTruthy()
    expect(undo().performed).toBe(true)
    const remote = new BackupBuilder().task('b', 'B')
      .completion(linked.completion_id!, 'b', 'B', '2026-01-02T12:00:00.000Z', '2026-01-02')
      .focus('s', 'b', { completion_id: linked.completion_id })
    const db = getSqlite()
    const data = parseBackup(remote.toJSON())
    expect(() => mergeBackup(db, data, files)).toThrow(/histórico/)
    expect(getTask('b')).toBeNull()
    expect(() => inspectBackup(db, Buffer.from(JSON.stringify(data)), 'merge')).toThrow(/histórico/)
    expect(redo().performed).toBe(true)
    expect(sessions()).toEqual([linked])
    expect(undo().performed).toBe(true)
    expect(sessions()).toEqual([{ ...linked, completion_id: null }])
  })

  it('uma conclusão que colide com a local não captura tempo importado', () => {
    const db = getSqlite()
    const base = new BackupBuilder().task('a', 'A').completion('c', 'a', 'A', '2026-01-01T12:00:00.000Z', '2026-01-01')
    restoreBackup(db, parseBackup(base.toJSON()), files)
    const remote = new BackupBuilder().task('b', 'B').completion('c', 'b', 'B', '2026-01-02T12:00:00.000Z', '2026-01-02')
      .focus('s', 'b', { completion_id: 'c' })
    expect(() => mergeBackup(db, parseBackup(remote.toJSON()), files)).toThrow(/Conflito/)
    expect(getTask('b')).toBeNull()
    expect(sessions()).toEqual([])
  })
})
