import { describe, expect, it } from 'vitest'
import { parseTodoistCsv } from '@shared/todoist-import'
import { undo } from '../history'
import { useTestDatabase } from '../testing/database'
import { createTemplateFromImport, listTemplates } from './templates'

useTestDatabase()

/** Plan E49c: a CSV as a template, besides "Salvar como template". */
describe('modelo a partir de CSV (E49c)', () => {
  it('seções, tarefas e subtarefas do CSV viram um template; um Desfazer o tira', () => {
    const data = parseTodoistCsv(
      'TYPE,CONTENT,DESCRIPTION,PRIORITY,INDENT\ntask,Solta,,4,1\nsection,Fase,,,\ntask,Pai,Detalhe,1,1\ntask,Filho,,4,2\n',
      'Obra'
    )
    const template = createTemplateFromImport('Obra', data)
    expect(template).toMatchObject({ name: 'Obra', sectionCount: 1, taskCount: 3 })
    expect(listTemplates()).toHaveLength(1)
    undo()
    expect(listTemplates()).toHaveLength(0)
  })
})
