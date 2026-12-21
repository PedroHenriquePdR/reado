import { describe, expect, it, vi } from 'vitest'
import { startFocusCommand } from '@shared/focus'
import { BackupBuilder } from '@shared/testing/backup-builder'
import { focusPeriodSchema } from '../ipc/validation'
import { useTestDatabase } from '../testing/database'
import { parseBackup, restoreBackup } from './backup-core'
import { getSqlite } from './database'
import { changeFocus, readFocus } from './focus'
import { focusReport } from './focus-report'
import { createTask, toggleTask } from './tasks'
import { productivityStats } from './completions'

useTestDatabase()

const all = { since: null, until: null }
const today = { since: '2026-12-04', until: '2026-12-04' }
const day = '2026-12-04'
const before = '2026-12-03'
const at = day + 'T12:00:00.000Z'
function measured(ms: number, date = day) {
  return { started_day: date, elapsed_ms: ms, elapsed_by_day: JSON.stringify([[date, ms]]) }
}
function load(data: BackupBuilder): void {
  restoreBackup(getSqlite(), parseBackup(data.toJSON()), {
    attachmentsDirectory: '/virtual', writeFile() {}, removeFile() {}
  })
}

describe('E163, tempo efetivo', () => {
  it('fixa a estimativa antes de filtrar, mesmo quando era ausente, e soma antes de arredondar', () => {
    load(new BackupBuilder().task('a', 'Revisão').task('b', 'Leitura').task('c', 'Pauta')
      .focus('a1', 'a', measured(600000, before))
      .focus('a2', 'a', { ...measured(300000), estimate_amount: 30, estimate_unit: 'minute' })
      .focus('b1', 'b', { ...measured(30000), estimate_amount: 15, estimate_unit: 'minute' })
      .focus('b2', 'b', { ...measured(35000), estimate_amount: 60, estimate_unit: 'minute' })
      .focus('c1', 'c', { ...measured(10000), estimate_amount: 2, estimate_unit: 'day' }))
    const result = focusReport(today)
    expect(result).toMatchObject({ elapsedMs: 375000, minutes: 15, days: 2, unestimated: 1, unestimatedMs: 300000 })
    expect(result.entries).toHaveLength(3)
    expect(result.entries.find(entry => entry.taskId === 'b')).toMatchObject({ elapsedMs: 65000, estimateAmount: 15 })
    expect(focusReport(all)).toMatchObject({ minutes: 15, elapsedMs: 975000, unestimatedMs: 900000 })
    expect(productivityStats().totalCompleted).toBe(0)
  })

  it('a meia-noite e os limites de 7 e 30 dias preservam os dois lados do intervalo', () => {
    const data = new BackupBuilder().task('a', 'Noite').focus('s', 'a', {
      started_day: before, elapsed_ms: 300000, elapsed_by_day: JSON.stringify([[before, 120000], [day, 180000]])
    })
    for (const date of ['2026-11-04', '2026-11-05', '2026-11-27', '2026-11-28', '2026-12-05']) {
      data.task(date, date).focus('s' + date, date, measured(1000, date))
    }
    load(data)
    expect(focusReport({ since: before, until: before }).elapsedMs).toBe(120000)
    expect(focusReport(today).elapsedMs).toBe(180000)
    expect(focusReport({ since: '2026-11-28', until: day }).elapsedMs).toBe(301000)
    expect(focusReport({ since: '2026-11-05', until: day }).elapsedMs).toBe(303000)
    expect(focusReport(all).elapsedMs).toBe(305000)
    for (const invalid of [{ since: day, until: before }, { since: '2026-02-29', until: null }, { ...all, elapsedMs: 1 }]) {
      expect(focusPeriodSchema.safeParse(invalid).success).toBe(false)
    }
  })

  it('distingue ocorrências, vínculo e tempo avulso sem duplicar o Karma, mesmo após remoção', () => {
    load(new BackupBuilder().task('a', 'Nova', { deleted_at: at }).task('b', 'Arquivada', { archived_at: at })
      .completion('1', 'a', 'Primeira', at, day, { priority: 2 })
      .completion('2', 'a', 'Segunda', at, day, { priority: 3 })
      .focus('s1', 'a', { ...measured(10000), completion_id: '1', due_date: before })
      .focus('s2', 'a', { ...measured(180000), completion_id: '2', occurrence: '1', due_date: day })
      .focus('s3', 'a', { ...measured(60000), occurrence: '1', due_date: day })
      .focus('s4', 'b', measured(1000)))
    const snapshot = productivityStats(new Date(at))
    const { entries } = focusReport(today)
    expect(entries).toHaveLength(3)
    expect(entries).toMatchObject([
      { content: 'Arquivada', elapsedMs: 1000, linkedMs: 0 },
      { content: 'Segunda', dueDate: day, elapsedMs: 240000, linkedMs: 180000, completedDay: day },
      { content: 'Primeira', dueDate: before, elapsedMs: 10000, linkedMs: 10000, completedDay: day }
    ])
    expect(snapshot).toMatchObject({ totalCompleted: 2, points: 5 })
    expect(productivityStats(new Date(at))).toEqual(snapshot)
  })

  it('uma data de conclusão danificada não invalida o tempo já medido', () => {
    load(new BackupBuilder().task('a', 'Leitura')
      .completion('1', 'a', 'Leitura', at, day)
      .focus('f', 'a', { ...measured(10000), completion_id: '1' }))
    for (const damaged of ['sem-data', '2026-02-31']) {
      getSqlite().prepare('UPDATE task_completions SET completed_day = ?').run(damaged)
      expect(focusReport(today).entries).toMatchObject([
        { content: 'Leitura', elapsedMs: 10000, linkedMs: 10000, completedDay: null }
      ])
    }
  })

  it('o relatório lê o relógio ativo, sem avançar sessão, conclusão ou histórico', () => {
    const spy = vi.spyOn(performance, 'now').mockReturnValue(100)
    try {
      const task = createTask({ content: 'Exemplo', durationAmount: 45 })
      changeFocus(startFocusCommand(task, readFocus().slot))
      const image = getSqlite().serialize()
      spy.mockReturnValue(65100)
      expect(focusReport(all)).toMatchObject({ minutes: 45, elapsedMs: 65000 })
      expect(getSqlite().serialize().equals(image)).toBe(true)
      toggleTask({ id: task.id, completed: true })
      expect(focusReport(all).entries[0]).toMatchObject({ elapsedMs: 65000, linkedMs: 65000 })
    } finally {
      spy.mockRestore()
    }
  })
})
