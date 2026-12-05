import { afterEach, describe, expect, it, vi } from 'vitest'
import type { DueReminder } from './db/reminders'
import {
  createReminderScheduler,
  LATE_REMINDER_MS,
  planReminderCheck,
  type ReminderNotice
} from './reminder-scheduler'

const NOW = new Date('2026-12-05T12:00:00.000Z')

function due(id: string, minutesAgo: number): DueReminder {
  return {
    id,
    taskId: `task-${id}`,
    remindAt: new Date(NOW.getTime() - minutesAgo * 60_000).toISOString(),
    taskContent: `Tarefa ${id}`,
    projectName: null
  }
}

const kinds = (notices: ReminderNotice[]): string[] =>
  notices.map((notice) =>
    notice.kind === 'single'
      ? `${notice.reminder.id}${notice.late ? ' (atrasado)' : ''}`
      : `resumo: ${notice.reminders.map((reminder) => reminder.id).join(', ')}`
  )

describe('o que uma verificação de lembretes mostra (E21)', () => {
  it('os da hora aparecem um a um; os atrasados há mais de 15 min, num resumo', () => {
    const plan = planReminderCheck([due('a', 120), due('b', 60), due('c', 1)], NOW, true)
    expect(kinds(plan.notices)).toEqual(['c', 'resumo: a, b'])
    expect(plan.fired.map((reminder) => reminder.id)).toEqual(['a', 'b', 'c'])
  })

  it('um só atrasado aparece sozinho, marcado como atrasado; 15 min ainda é a hora', () => {
    const exactly = due('limite', LATE_REMINDER_MS / 60_000)
    expect(kinds(planReminderCheck([due('a', 40), exactly], NOW, true).notices)).toEqual([
      'limite',
      'a (atrasado)'
    ])
  })

  it('mais de três na mesma hora: três sozinhos e o resto no resumo', () => {
    const plan = planReminderCheck(['a', 'b', 'c', 'd', 'e'].map((id) => due(id, 0)), NOW, true)
    expect(kinds(plan.notices)).toEqual(['a', 'b', 'c', 'resumo: d, e'])
  })

  it('com notificações desligadas nada aparece, e todos ficam marcados (não acumulam)', () => {
    const plan = planReminderCheck([due('a', 1), due('b', 90)], NOW, false)
    expect(plan.notices).toEqual([])
    expect(plan.fired.map((reminder) => reminder.id)).toEqual(['a', 'b'])
  })
})

describe('agendador de lembretes', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  /** A fake store: what was marked fired is no longer due. */
  function setup(reminders: DueReminder[], canNotify = true) {
    const fired = new Set<string>()
    const shown: ReminderNotice[] = []
    const changed: string[][] = []
    const errors: unknown[] = []
    let failShow = false
    const scheduler = createReminderScheduler({
      now: () => NOW,
      listDue: () => reminders.filter((reminder) => !fired.has(reminder.id)),
      markFired: (ids) => ids.forEach((id) => fired.add(id)),
      canNotify: () => canNotify,
      show: (notice) => {
        if (failShow) throw new Error('sem notificação')
        shown.push(notice)
      },
      changed: (taskIds) => changed.push(taskIds),
      log: (_message, error) => errors.push(error)
    })
    return { scheduler, fired, shown, changed, errors, failShows: () => (failShow = true) }
  }

  it('marca, mostra e avisa o renderer uma vez; a verificação seguinte não repete', () => {
    const { scheduler, fired, shown, changed } = setup([due('a', 0), due('b', 0)])
    scheduler.check()
    scheduler.check()
    expect([...fired]).toEqual(['a', 'b'])
    expect(shown).toHaveLength(2)
    expect(changed).toEqual([['task-a', 'task-b']])
  })

  it('uma notificação que falha não volta a cada 30 s', () => {
    const { scheduler, fired, errors, failShows } = setup([due('a', 0)])
    failShows()
    scheduler.check()
    scheduler.check()
    expect([...fired]).toEqual(['a'])
    expect(errors).toHaveLength(1)
  })

  it('start verifica na hora e a cada intervalo; stop para', () => {
    vi.useFakeTimers()
    const listDue = vi.fn(() => [])
    const scheduler = createReminderScheduler({
      now: () => NOW,
      listDue,
      markFired: () => undefined,
      canNotify: () => true,
      show: () => undefined,
      changed: () => undefined
    })
    scheduler.start(30_000)
    expect(listDue).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(90_000)
    expect(listDue).toHaveBeenCalledTimes(4)
    scheduler.stop()
    vi.advanceTimersByTime(90_000)
    expect(listDue).toHaveBeenCalledTimes(4)
  })
})
