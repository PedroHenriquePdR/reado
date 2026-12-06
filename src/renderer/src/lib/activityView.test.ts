import { describe, expect, it } from 'vitest'
import type { ActivityEvent } from '@shared/types'
import { ACTIVITY_FILTER_GROUPS, ACTIVITY_PRESETS, activityMarkdown, groupActivityByDay, presetOf } from './activityView'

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
