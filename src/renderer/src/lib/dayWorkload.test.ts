import { describe, expect, it } from 'vitest'
import { makeTask } from '@shared/testing/factories'
import type { Task } from '@shared/types'
import { DEFAULT_VIEW_OPTIONS, matchesViewFilter } from '@shared/view-options'
import { timedSlots } from './calendarGrid'
import { dayWorkload, indexDayTasks, projectDays } from './dayWorkload'
import { buildViewData, flattenTree } from './selectors'

const day = '2026-12-04'
const minute = 60_000
const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
function task(id: string, clock: string | null = '09:00', amount: number | null = 10, date = day, extra: Partial<Task> = {}) {
  return makeTask({
    id, content: id, durationAmount: amount, durationUnit: amount ? 'minute' : null,
    dueDate: date, dueDatetime: clock ? new Date(date + 'T' + clock).toISOString() : null,
    ...extra
  })
}

function load(tasks: Task[], date = day, projections = false) {
  return dayWorkload(indexDayTasks(tasks, day), date, projections ? projectDays(tasks, date, date) : undefined)
}

function minutes(tasks: Task[], date = day, projections = false) {
  const result = load(tasks, date, projections)
  return [result.estimateMs, result.occupiedMs, result.overlapMs].map(ms => ms / minute)
}

describe('carga de um dia (E160)', () => {
  it('o mínimo visual da grade não é uma estimativa', () => {
    const tasks = [task('a'), task('b', '09:10')]
    expect(timedSlots(tasks).map(slot => slot.lanes)).toEqual([2, 2])
    expect(minutes(tasks)).toEqual([20, 20, 0])
    expect(load(tasks).conflicts).toEqual([])
  })

  it('mede as uniões do tempo ocupado e do tempo com dois ou mais blocos', () => {
    expect(minutes([task('a'), task('b', '09:05')])).toEqual([20, 15, 5])
    expect(minutes([task('a'), task('b'), task('c')])).toEqual([30, 10, 10])
    const chain = [task('a'), task('b', '09:05'), task('c', '09:10'), task('d', '09:20')]
    expect(minutes(chain)).toEqual([40, 30, 10])
    expect(load(chain).conflicts.map(c => c.task.id)).toEqual(['a', 'b', 'c'])
    expect(minutes([task('a', '08:00', 60), task('b', '08:10'), task('c', '08:40')])).toEqual([80, 60, 20])
  })

  it('preserva segundos nas interseções, sem arredondar cada participante', () => {
    const tasks = [task('a', '09:00:18'), task('b', '09:10:07')]
    expect(load(tasks)).toMatchObject({ estimateMs: 20 * minute, occupiedMs: 20 * minute - 11000, overlapMs: 11000 })
  })

  it('separa minutos sem hora, dias e falta de estimativa, inclusive para uma tarefa com hora', () => {
    const tasks = [task('a', null, 45), task('b', null, 3, day, { durationUnit: 'day' }),
      task('c', '09:20', null), task('d', null, null), task('e')]
    expect(minutes(tasks)).toEqual([55, 10, 0])
    expect(load(tasks)).toMatchObject({ starts: 5, withoutTime: 3, withoutEstimate: 2, inDays: 1, days: 3 })
    expect(load([])).toMatchObject({ starts: 0, continued: 0, estimateMs: 0, occupiedMs: 0, overlapMs: 0 })
  })

  it('mantém a filha antes de recolher ou paginar e conta cada ID só uma vez', () => {
    const labels = ['l', 'm']
    const extra = { priority: 1, labelIds: labels } as const
    const tasks = [task('pai', '08:00', null, day, extra), task('filha', '09:00', 10, day, { ...extra, parentId: 'pai' }),
      task('só a segunda', '10:00', 15, day, { priority: 1, labelIds: ['m'] }),
      task('outra prioridade', '09:00', 20, day, { labelIds: ['m'] }),
      task('outra etiqueta', '09:00', 30, day, { priority: 1 }),
      task('terminada', '09:00', 20, day, { ...extra, isCompleted: true, completedAt: new Date(day + 'T09:00').toISOString() }),
      task('atrasada', '12:20', 45, '2026-12-03', extra), task('inválida', null, 99, '2026-11-31', extra)]
    const view = buildViewData({
      tasks, projects: [], sections: [], labels: [], filters: [],
      viewOptions: { ...DEFAULT_VIEW_OPTIONS, showCompleted: true, filterBy: { priorities: [1], labelIds: labels } }
    }, { type: 'today' }, new Date(day + 'T10:00'))
    const rows = view.groups.flatMap(group => flattenTree(group.tasks))
    expect(rows.map(row => row.id)).toEqual(expect.arrayContaining(['terminada', 'filha', 'atrasada', 'só a segunda']))
    expect(rows.some(row => row.id.startsWith('outra'))).toBe(false)
    const source = [...rows, tasks[1]]
    expect(load(source)).toMatchObject({ starts: 3, overdue: 1, conflicts: [] })
    expect(minutes(source)).toEqual([25, 25, 0])
  })

  it('não ocupa a grade com uma hora ilegível, um dia impossível ou uma duração inválida', () => {
    const tasks = [task('inválida', null, 20, '2026-02-31'), task('sem data', '09:00', 60, day, { dueDate: null, dueDatetime: null }),
      task('hora', null, 35, day, { dueDatetime: 'inválida' }), task('minutos', '08:00', 1440), task('negativo', '08:00', -20)]
    expect(minutes(tasks)).toEqual([35, 0, 0])
    expect(load(tasks)).toMatchObject({ overdue: 0, withoutTime: 1, withoutEstimate: 2 })
  })

  it('reparte na meia-noite local e não cria continuação para um fim exato', () => {
    const tasks = [task('ontem', '23:50', 20, '2026-12-03'), task('até meia-noite', '23:50', 10, '2026-12-03')]
    expect(minutes(tasks, '2026-12-03')).toEqual([20, 10, 10])
    expect(minutes(tasks)).toEqual([10, 10, 0])
    expect(load(tasks)).toMatchObject({ starts: 0, continued: 1, overdue: 2 })
    const current = [...tasks, task('hoje', '00:05')]
    expect(minutes(current)).toEqual([20, 15, 5])
    expect(load(current).conflicts.map(c => c.task.id)).toEqual(['ontem', 'hoje'])
  })

  it('respeita a opção, o relógio civil, o filtro, o fim da série e a continuação de uma projeção', () => {
    const seed = task('série', '23:50', 20, '2026-12-02', { isRecurring: true, recurrence: 'FREQ=DAILY;COUNT=2' })
    const done = { ...seed, id: 'fim', isCompleted: true }
    const excluded = { ...seed, id: 'outra', priority: 1 as const }
    const tasks = [seed, seed, done, task('hoje', '00:05'), excluded].filter(row =>
      matchesViewFilter(row, { priorities: [4] }, { now: new Date(day + 'T10:00'), startOfWeek: 'monday' })
    )
    expect(tasks.map(row => row.id)).not.toContain('outra')
    expect(minutes(tasks)).toEqual([10, 10, 0])
    expect(minutes(tasks, day, true)).toEqual([20, 15, 5])
    expect(load(tasks, day, true)).toMatchObject({ projected: 1, continued: 1, starts: 1 })
    expect(load(tasks, day, true).conflicts.map(c => [c.task.id, c.date, c.projected]))
      .toEqual([['série', '2026-12-03', true], ['hoje', day, false]])
    expect(minutes(tasks, '2026-12-05', true)).toEqual([0, 0, 0])
    expect(minutes([task('sem hora', null, 25, '2026-12-03', { isRecurring: true, recurrence: 'FREQ=DAILY' })], day, true))
      .toEqual([25, 0, 0])
  })

  it('uma série horária projeta apenas uma marca por dia e nunca infere seus minutos', () => {
    const seed = task('hora', '18:30', 80, '2026-12-03', { isRecurring: true, recurrence: 'FREQ=HOURLY;INTERVAL=3;COUNT=3' })
    expect(minutes([seed], '2026-12-03', true)).toEqual([80, 80, 0])
    expect(load([seed, seed], day, true)).toMatchObject({ hourly: 1, starts: 0, projected: 0, withoutEstimate: 0, withoutTime: 0 })
    expect(minutes([seed], day, true)).toEqual([0, 0, 0])
    expect(load([seed], '2026-12-05', true).hourly).toBe(0)
    expect(load([seed]).hourly).toBe(0)
  })

  it('uma série horária sem instante confiável não usa a hora da consulta como âncora', () => {
    const seed = task('série', '23:30', 15, '2026-12-03', { isRecurring: true, recurrence: 'FREQ=HOURLY;INTERVAL=3;COUNT=2' })
    expect(load([seed], day, true).hourly).toBe(1)
    expect(load([{ ...seed, dueDatetime: null }], day, true).hourly).toBe(0)
    expect(load([{ ...seed, dueDatetime: 'inválida' }], day, true).hourly).toBe(0)
  })

  it('um bloco cabe em três dias quando o domingo perde uma hora, mesmo na primeira página de projeções', () => {
    const date = '2026-03-07'
    const tasks = [task('sábado', '23:50', 1439, date)]
    const projected = [task('sexta', '23:50', 1439, '2026-03-06', { isRecurring: true, recurrence: 'FREQ=DAILY;COUNT=2' })]
    const ny = zone === 'America/New_York'
    expect(minutes(tasks, date)).toEqual([10, 10, 0])
    const sunday = ny ? 1380 : 1429
    const monday = ny ? 49 : 0
    expect(minutes(tasks, '2026-03-08')).toEqual([sunday, sunday, 0])
    expect(minutes(tasks, '2026-03-09')).toEqual([monday, monday, 0])
    expect(minutes(projected, '2026-03-09', true)).toEqual([monday, monday, 0])
  })

  it('respeita a meia-noite inexistente sem deslocar o fim do dia seguinte', () => {
    const seed = task('sábado', '23:55', 20, '2018-11-03')
    const end = task('domingo', '23:55', 20, '2018-11-04')
    expect(minutes([seed, end], '2018-11-04')).toEqual([20, 20, 0])
    expect(minutes([seed, end], '2018-11-05')).toEqual([15, 15, 0])
  })

  it('confere as uniões e os participantes contra um relógio de minutos independente', () => {
    const slots = Array.from({ length: 1440 }, () => new Set<string>())
    let total = 0
    const tasks = Array.from({ length: 300 }, (_, i) => {
      const start = (i * 71 + i * i) % 1440
      const duration = (i * 13) % 17 + 1
      const id = String(i)
      for (let k = start; k < Math.min(start + duration, 1440); k++) {
        slots[k].add(id)
        total++
      }
      const instant = new Date(day + 'T00:00')
      instant.setMinutes(start)
      return task(id, null, duration, day, { dueDatetime: instant.toISOString() })
    })
    const shared = slots.filter(slot => slot.size > 1)
    const ids = new Set(shared.flatMap(slot => [...slot]))
    expect(ids.size).toBeGreaterThan(0)
    expect(ids.size).toBeLessThan(tasks.length)
    expect(minutes(tasks)).toEqual([total, slots.filter(slot => slot.size).length, shared.length])
    expect(load(tasks).conflicts.map(c => c.task.id).sort()).toEqual([...ids].sort())
  })

  it('um horário civil flutuante permanece às 09h após mudança de fuso ou de horário de verão', () => {
    const seed = task('recorrente', '08:00', 20, '2026-03-07', {
      isRecurring: true, recurrence: 'FREQ=DAILY', dueLocalTime: '09:00:00.000'
    })
    expect(minutes([seed, task('outra', '09:10', 10, '2026-03-08')], '2026-03-08', true)).toEqual([30, 20, 10])
  })

  it('distingue as duas 01h30 no dia em que o relógio volta em Nova York', () => {
    const date = '2026-11-01'
    const tasks = ['05', '06'].map(hour => task(hour, null, 10, date, {
      dueDatetime: date + 'T' + hour + ':30:00Z', dueLocalTime: '01:30:00.000'
    }))
    if (zone === 'America/New_York') expect(minutes(tasks, date)).toEqual([20, 20, 0])
    else expect(minutes(tasks, date)).toEqual([20, 10, 10])
  })
})
