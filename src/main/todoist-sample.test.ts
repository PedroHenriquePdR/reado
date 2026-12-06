import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { createTranslator } from '@shared/i18n'
import {
  describeTodoistSkipped,
  describeTodoistSummary,
  describeTodoistWarning,
  parseTodoistJson
} from '@shared/todoist-import'

/** The Sync API sample in fixtures/ (read from disk, so it lives on the main side). */
const NOW = new Date(2026, 11, 4, 10, 0)

describe('JSON da Sync API (E35a)', () => {
  const sample = readFileSync(path.join(process.cwd(), 'fixtures', 'todoist-sync-sample.json'), 'utf8')
  const data = parseTodoistJson(sample, NOW)
  const task = (content: string) => data.tasks.find((item) => item.content === content)

  it('pula e conta concluídas, excluídas e arquivadas (com o que estava dentro)', () => {
    // The Inbox is ReaDo's own (E35b): no project of that name.
    expect(data.projects.map((project) => project.name)).toEqual(['Casa Todoist'])
    // The archived section comes archived, with its task (E35b).
    expect(data.sections.map((section) => [section.name, section.archived])).toEqual([
      ['Cozinha', false],
      ['Seção arquivada', true]
    ])
    expect(data.tasks.map((item) => item.content).sort()).toEqual(
      [
        'Clube do livro',
        'Comprar café',
        'Limpar a cozinha',
        'Na seção arquivada',
        'Regar as plantas',
        'Reunião com o time',
        'Secar a louça'
      ].sort()
    )
    // archived: the archived project + its section + its task
    expect(data.skipped).toEqual({ completed: 1, deleted: 2, archived: 3 })
  })

  it('subtarefa antes da mãe, notas apagadas fora, hora flutuante separada', () => {
    expect(task('Secar a louça')?.parentKey).toBe(task('Limpar a cozinha')?.key)
    expect(task('Limpar a cozinha')).toMatchObject({
      // The note is a comment since E35b (decision 11).
      description: 'Fogão e pia',
      comments: ['Usar o desengordurante'],
      dueDate: '2026-12-10',
      dueDatetime: new Date(2026, 11, 10, 15, 0).toISOString(),
      priority: 1,
      labels: ['casa']
    })
    expect(task('Reunião com o time')?.dueDatetime).toBe('2026-12-08T12:00:00.000Z')
  })

  it('recorrência pelo texto do Todoist; a data é a ocorrência que ele calculou', () => {
    expect(task('Regar as plantas')).toMatchObject({
      dueDate: '2026-12-05',
      recurrence: 'FREQ=DAILY',
      dueString: 'every day'
    })
    expect(task('Clube do livro')).toMatchObject({ dueDate: '2026-12-18', recurrence: null })
    expect(data.warnings).toEqual([
      { code: 'recurrenceNotRecognized', task: 'Clube do livro', text: 'every 3rd friday' }
    ])
  })

  it('lista da API REST e JSON inválido', () => {
    const rest = parseTodoistJson(
      JSON.stringify([{ id: '1', content: 'Da API REST', is_completed: false, order: 1, due: null }]),
      NOW
    )
    expect(rest.tasks.map((item) => item.content)).toEqual(['Da API REST'])
    expect(rest.projects.map((project) => project.name)).toEqual(['Importado do Todoist'])
    expect(() => parseTodoistJson('{ nada', NOW)).toThrow(
      expect.objectContaining({ code: 'todoist.invalidJson' })
    )
  })

  it('resumo, itens pulados e avisos em texto do catálogo', () => {
    const t = createTranslator('pt-BR')
    expect(
      describeTodoistSummary(
        { projects: 1, sections: 0, tasks: 3, labels: 1, skipped: data.skipped, warnings: [] },
        t
      )
    ).toBe('1 projeto, 3 tarefas, 1 etiqueta')
    expect(describeTodoistSkipped(data.skipped, t)).toEqual([
      '1 tarefa concluída não importada',
      '2 itens excluídos ignorados',
      '3 itens arquivados ignorados'
    ])
    expect(describeTodoistWarning(data.warnings[0], t)).toBe(
      '“Clube do livro”: repetição “every 3rd friday” não reconhecida; a tarefa entrou sem repetir'
    )
  })
})
