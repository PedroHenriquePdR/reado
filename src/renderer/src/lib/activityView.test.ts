import { describe, expect, it } from 'vitest'
import type { ActivityEvent } from '@shared/types'
import { ACTIVITY_FILTER_GROUPS, ACTIVITY_PRESETS, activityMarkdown, activityRangeDays, groupActivityByDay, presetOf } from './activityView'

const event = (id: number, eventDate: string, patch: Partial<ActivityEvent> = {}): ActivityEvent => ({
  id,
  eventDate,
  objectType: 'task',
  objectId: `t${id}`,
  eventType: 'completed',
  title: `Tarefa ${id}`,
  projectId: null,
  taskId: `t${id}`,
  ...patch
})

describe('visão Atividade (E25e)', () => {
  it('agrupa por dia local, na ordem recebida', () => {
    const groups = groupActivityByDay([event(3, new Date(2026, 11, 6, 9).toISOString()), event(2, new Date(2026, 11, 6, 8).toISOString()), event(1, new Date(2026, 11, 5, 23).toISOString())])
    expect(groups.map((group) => [group.day, group.items.map((item) => item.id)])).toEqual([
      ['2026-12-06', [3, 2]],
      ['2026-12-05', [1]]
    ])
  })

  it('o filtro tem os grupos do original, e cada tipo aparece uma vez', () => {
    expect(ACTIVITY_FILTER_GROUPS.map((group) => group.object)).toEqual(['task', 'comment', 'project', 'section'])
    const kinds = ACTIVITY_FILTER_GROUPS.flatMap((group) => group.kinds)
    expect(new Set(kinds).size).toBe(kinds.length)
    expect(ACTIVITY_FILTER_GROUPS[0].kinds.slice(0, 6)).toEqual([
      'task:added',
      'task:updated',
      'task:completed',
      'task:uncompleted',
      'task:deleted',
      'task:moved'
    ])
  })

  it('exporta em Markdown: um título por dia e uma linha por evento', () => {
    const groups = groupActivityByDay([event(2, new Date(2026, 11, 6, 9, 5).toISOString(), { projectId: 'p' }), event(1, new Date(2026, 11, 5, 8).toISOString())])
    const markdown = activityMarkdown(groups, {
      title: 'Atividade',
      dayTitle: (day) => `Dia ${day}`,
      line: (item) => `Você concluiu “${item.title}”`,
      time: (item) => new Date(item.eventDate).toTimeString().slice(0, 5),
      project: (id) => (id === 'p' ? 'Obra' : 'Caixa de entrada')
    })
    expect(markdown).toBe(
      ['# Atividade', '', '## Dia 2026-12-06', '', '- 09:05 · Você concluiu “Tarefa 2” · Obra', '', '## Dia 2026-12-05', '', '- 08:00 · Você concluiu “Tarefa 1” · Caixa de entrada', ''].join('\n')
    )
  })
})

describe('relatórios prontos da Atividade', () => {
  it('os quatro do original, na ordem, com o filtro de cada um', () => {
    expect(ACTIVITY_PRESETS.map((preset) => [preset.id, preset.kinds, preset.range])).toEqual([
      ['all', [], 'any'],
      ['myCompleted', ['task:completed'], 'any'],
      ['recentlyAdded', ['task:added'], 'last7'],
      ['recentlyCompleted', ['task:completed'], 'last7']
    ])
    expect(presetOf(['task:completed'], 'any')).toBe('myCompleted')
    expect(presetOf(['task:moved'], 'any')).toBeNull()
  })
})

describe('E152: períodos dos relatórios', () => {
  it('meses, semana civil e últimos dias usam o calendário local', () => {
    const span = (range: Parameters<typeof activityRangeDays>[0], start: 'monday' | 'sunday' = 'monday') =>
      activityRangeDays(range, '2032-03-01', start)
    expect(span('lastMonth')).toEqual({ from: '2032-02-01', to: '2032-02-29' })
    expect(span('thisMonth')).toEqual({ from: '2032-03-01', to: '2032-03-01' })
    expect(span('lastWeek')).toEqual({ from: '2032-02-23', to: '2032-02-29' })
    expect(span('lastWeek', 'sunday')).toEqual({ from: '2032-02-22', to: '2032-02-28' })
    expect(span('thisWeek', 'sunday')).toEqual({ from: '2032-02-29', to: '2032-03-01' })
    expect(span('last7')).toEqual({ from: '2032-02-24', to: '2032-03-01' })
    expect(span('last30')).toEqual({ from: '2032-02-01', to: '2032-03-01' })
    expect(span('today')).toEqual({ from: '2032-03-01', to: '2032-03-01' })
    expect(span('yesterday')).toEqual({ from: '2032-02-29', to: '2032-02-29' })
    expect(span('any')).toEqual({})
    expect(span('2031-04-11')).toEqual({ from: '2031-04-11', to: '2031-04-11' })
  })

  it('preserva o grupo do primeiro evento mesmo que o relógio retroceda', () => {
    const item = (id: number, d: number) => event(id, new Date(2031, 11, d, 23).toISOString())
    const days = groupActivityByDay([item(3, 31), item(2, 30), item(1, 31)])
    expect(days.map(day => day.items.map(current => current.id))).toEqual([[3, 1], [2]])
  })
})
