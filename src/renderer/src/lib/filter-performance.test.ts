import { describe, expect, it } from 'vitest'
import { makeLabel, makeProject, makeTask } from '@shared/testing/factories'
import { runFilter } from './filter'

/**
 * The sidebar counts every saved filter on each change. Measured in E36:
 * 20 typical filters over 10 000 tasks take a few milliseconds, so they run
 * inline (deferring them only added a second render pass).
 */
describe('contagem de filtros com 10 mil tarefas (E36d)', () => {
  it('20 filtros típicos em menos de 100 ms (o melhor de 5)', () => {
    const projects = Array.from({ length: 20 }, (_, index) =>
      makeProject({ id: `p${index}`, name: `Projeto de performance ${String(index + 1).padStart(2, '0')}` })
    )
    const labels = Array.from({ length: 30 }, (_, index) =>
      makeLabel({ id: `l${index}`, name: `etiqueta-${String(index + 1).padStart(2, '0')}` })
    )
    const now = new Date(2026, 11, 4, 10, 0)
    const tasks = Array.from({ length: 10_000 }, (_, index) =>
      makeTask({
        id: `t${index}`,
        content: `Tarefa de performance ${index} ${index % 10 === 0 ? 'relatório' : 'rotina'}`,
        projectId: index < 4000 ? null : `p${index % 20}`,
        labelIds: index % 3 === 0 ? [`l${index % 30}`] : [],
        priority: ((index % 4) + 1) as 1 | 2 | 3 | 4,
        dueDate: index < 4500 ? null : `2026-12-${String((index % 28) + 1).padStart(2, '0')}`,
        dueDatetime:
          index % 3 === 0 && index >= 4500 ? new Date(2026, 11, (index % 28) + 1, 9 + (index % 10)).toISOString() : null,
        isRecurring: index % 18 === 0
      })
    )
    const queries = [
      'hoje', 'atrasadas', 'amanhã', 'p1', 'p2', 'p3', 'sem data', 'próximos 7 dias', 'esta semana',
      '@etiqueta-05', '@etiqueta-02 & p2', '!@etiqueta-01 & p1', 'hoje | amanhã', 'atrasadas & p1',
      '@etiqueta-10 | @etiqueta-11', '#"Projeto de performance 03"', '#"Projeto de performance 07" & hoje',
      'search: relatório', 'recurring', 'overdue & @etiqueta-03'
    ]
    const countAll = (): number[] =>
      queries.map((query) => runFilter(query, { tasks, projects, labels, now }).tasks.filter((task) => !task.isCompleted).length)
    // Best of 5: the 5 time zone projects run in parallel and compete for the
    // CPU; a quadratic slip would take seconds, far above this.
    countAll()
    const runs = Array.from({ length: 5 }, () => {
      const start = performance.now()
      countAll()
      return performance.now() - start
    })
    expect(Math.min(...runs)).toBeLessThan(100)
  })
})
