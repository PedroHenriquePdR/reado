import { describe, expect, it } from 'vitest'
import Database from 'better-sqlite3'
import { mergeTodoistCsvFiles, parseTodoistCsv, parseTodoistJson } from '@shared/todoist-import'
import { BackupBuilder } from '@shared/testing/backup-builder'
import { listActivity } from './db/activity-log'
import { projectToCsv } from '@shared/project-csv'
import { undo, redo } from './history'
import { useTestDatabase } from './testing/database'
import { applyMigrations, closeDatabase, getSqlite, initDatabase } from './db/database'
import { createProject, deleteProject, listProjects, updateProject } from './db/projects'
import { archiveProject } from './db/archive'
import { createComment, deleteComment, listProjectComments, updateComment } from './db/comments'
import { createProjectFromTemplate, createTemplateFromImport } from './db/templates'
import { buildBackup, mergeBackup, parseBackup, restoreBackup, type FileStore } from './db/backup-core'
import { applyTodoistImport } from './todoist-import-core'

useTestDatabase()

const projects = [
  { id: 'p', name: 'Arquivo', view_style: 'calendar' },
  { id: 'i', name: 'Entrada', is_inbox_project: true }
]
const note = { id: 'a', project_id: 'p', content: 'Registro', posted_at: '2026-04-17T10:30:00-03:00' }
const json = (notes: unknown[], items: unknown[] = [{ id: 't', project_id: 'p', content: 'Uma tarefa' }]) =>
  parseTodoistJson(JSON.stringify({ projects, items, project_notes: notes }))
const texts = (id: string | null) => listProjectComments(id).map((item) => item.content)
const files: FileStore = {
  attachmentsDirectory: '/attachments',
  writeFile: () => { throw new Error('Gravação inesperada') },
  removeFile: () => { throw new Error('Remoção inesperada') }
}

describe('dados de projeto do Todoist (E116)', () => {
  it('importa as notas de texto nos destinos certos, com data, sem resgatar anexos nem deslocar órfãs', () => {
    const imported = applyTodoistImport(json([
      note,
      { id: 'b', project_id: 'i', content: 'Sem projeto', file_attachment: { resource: 'offline' } },
      { id: 'c', project_id: 'ausente', content: 'Órfã' },
      { id: 'd', project_id: 'p', content: '   ' },
      { id: 'e', project_id: 'p', content: 'Excluída', is_deleted: 1 },
      { id: 'f', project_id: 'p', content: 'Segunda', posted_at: '2026-02-05T08:00:00Z' }
    ]))
    const id = listProjects()[0].id
    expect(texts(id)).toEqual(['Segunda', 'Registro'])
    expect(listProjectComments(id)[1]).toMatchObject({
      postedAt: '2026-04-17T13:30:00.000Z', edited: false, taskId: null
    })
    expect(texts(null)).toEqual(['Sem projeto'])
    expect(imported).toMatchObject({ projectComments: 3, projects: 1, tasks: 1 })
    expect(imported.warnings).toEqual(expect.arrayContaining([
      { code: 'projectNotes', count: 2 }, { code: 'projectAttachments', count: 1 }
    ]))
    undo()
    expect(texts(id)).toEqual([])
    expect(texts(null)).toEqual([])
    expect(listProjects()).toHaveLength(0)
    redo()
    expect(texts(id)).toEqual(['Segunda', 'Registro'])
    expect(texts(null)).toEqual(['Sem projeto'])
    expect(listProjects()[0].viewStyle).toBe('calendar')
  })

  it('mantém os eventos na atividade do projeto e os da Entrada na Entrada', () => {
    applyTodoistImport(json([note, { id: 'b', project_id: 'i', content: 'Na entrada' }]))
    const id = listProjects()[0].id
    undo()
    redo()
    const inbox = listProjectComments(null)[0]
    const project = listProjectComments(id)[0]
    expect(inbox.content).toBe('Na entrada')
    expect(project.content).toBe('Registro')
    expect(project.id).not.toBe(inbox.id)
    const events = (projectId: string) => listActivity({ projectId }).items
      .filter((item) => item.objectType === 'comment')
      .map(({ eventType, objectId, title }) => [eventType, objectId, title])
    // Match each note by id. The activity must never carry its text.
    const sequence = (commentId: string) => ['added', 'deleted', 'added'].map(type => [type, commentId, ''])
    expect(events('inbox')).toEqual(sequence(inbox.id))
    expect(events(id)).toEqual(sequence(project.id))
  })

  it('uma nota sem ID e sem fuso não duplica após trocar de máquina', () => {
    const zone = process.env.TZ
    try {
      const raw = { project_id: 'p', content: 'Registro sem ID', posted_at: '2026-04-17T10:30:00' }
      process.env.TZ = 'America/Sao_Paulo'
      const offset = new Date(raw.posted_at).getTimezoneOffset()
      applyTodoistImport(json([raw]))
      process.env.TZ = 'Asia/Tokyo'
      expect(new Date(raw.posted_at).getTimezoneOffset()).not.toBe(offset)
      applyTodoistImport(json([raw]))
      expect(texts(listProjects()[0].id)).toEqual(['Registro sem ID'])
    } finally {
      if (zone === undefined) delete process.env.TZ
      else process.env.TZ = zone
    }
  })

  it.each(['excluído', 'arquivado'])('rejeita uma nova nota destinada a um projeto %s', (kind) => {
    const { id } = createProject({ name: 'Origem' })
    if (kind === 'excluído') deleteProject(id)
    else archiveProject(id)
    expect(() => createComment({ projectId: id, content: 'Fora de hora' })).toThrow(/Projeto/)
    expect(texts(id)).toEqual([])
    expect(texts(null)).toEqual([])
  })

  it('só notas, inclusive numa segunda importação sem criar projeto nem tarefa', () => {
    const first = json([note], [])
    applyTodoistImport(first)
    const id = listProjects()[0].id
    const original = listProjectComments(id)[0]
    updateComment({ id: original.id, content: 'Revisado' })
    const more = json([note, { ...note, id: 'b', content: 'Nova' }], [])
    expect(applyTodoistImport(more)).toMatchObject({ tasks: 0, projects: 0, projectComments: 1 })
    expect(texts(id)).toEqual(['Revisado', 'Nova'])
    undo()
    expect(texts(id)).toEqual(['Revisado'])
    redo()
    expect(texts(id)).toEqual(['Revisado', 'Nova'])
    expect(applyTodoistImport(more)).toMatchObject({ projectComments: 0 })
  })

  it('preserva as duas notas sem ID com texto igual ao repetir o mesmo arquivo', () => {
    const raw = { project_id: 'p', content: 'Igual' }
    const data = json([raw, raw, { ...raw, project_id: 'i' }])
    applyTodoistImport(data)
    applyTodoistImport(data)
    expect(texts(listProjects()[0].id)).toEqual(['Igual', 'Igual'])
    expect(texts(null)).toEqual(['Igual'])
  })

  it.each(['comentário', 'projeto'])('recupera o vínculo anterior depois de excluir %s, reimportar e desfazer duas vezes', (kind) => {
    const data = json([note])
    applyTodoistImport(data)
    const id = listProjects()[0].id
    const old = listProjectComments(id)[0]
    expect(old?.content).toBe('Registro')
    updateComment({ id: old.id, content: 'Texto local' })
    if (kind === 'projeto') deleteProject(id)
    else deleteComment(old.id)
    applyTodoistImport(data)
    expect(texts(listProjects()[0].id)).toEqual(['Registro'])
    undo()
    undo()
    expect(texts(id)).toEqual(['Texto local'])
    expect(applyTodoistImport(data)).toMatchObject({ projects: 0, tasks: 0, projectComments: 0 })
    expect(listProjects()).toHaveLength(1)
    expect(listProjectComments(id).map((item) => item.id)).toEqual([old.id])
  })

  it.each(['restaurar', 'mesclar'])('a origem sobrevive a %s uma cópia vazia de histórico em outra máquina', (kind) => {
    const data = json([note])
    applyTodoistImport(data)
    const backup = buildBackup(getSqlite(), { appVersion: '0.29.0', readAttachment: () => null })
    closeDatabase()
    initDatabase(':memory:')
    if (kind === 'restaurar') restoreBackup(getSqlite(), backup, files)
    else mergeBackup(getSqlite(), backup, files)
    expect(listProjects()).toHaveLength(1)
    expect(texts(listProjects()[0].id)).toEqual(['Registro'])
    expect(applyTodoistImport(data)).toMatchObject({ projects: 0, tasks: 0, projectComments: 0 })
    expect(texts(listProjects()[0].id)).toEqual(['Registro'])
  })

  it('migra a referência da v23 sem descartar a origem ao reaproveitar a chave', () => {
    const db = new Database(':memory:')
    try {
      applyMigrations(db, ':memory:', 23)
      db.exec("INSERT INTO external_refs VALUES ('todoist','task','t','local','2026-01-01')")
      applyMigrations(db, ':memory:')
      db.exec("INSERT OR IGNORE INTO external_refs VALUES ('todoist','task','t','novo','2026-02-01')")
      expect(db.prepare('SELECT local_id FROM external_refs ORDER BY local_id').pluck().all()).toEqual(['local', 'novo'])
    } finally {
      db.close()
    }
  })

  it.each(['calendar', 'table'] as const)('preserva %s no JSON, CSV, ZIP e modelo sem mudar uma escolha local', (style) => {
    const data = parseTodoistJson(JSON.stringify({
      projects: [{ id: 'p', name: 'Base', view_style: style }],
      items: [{ id: 'x', content: 'Teste', project_id: 'p' }]
    }))
    applyTodoistImport(data)
    const project = listProjects()[0]
    expect(project.viewStyle).toBe(style)
    const csv = projectToCsv({ project, sections: [], tasks: [], comments: new Map(), relativeDates: false, now: new Date() })
    expect(csv).toContain('meta,view_style=' + style + ',')
    const exported = parseTodoistCsv(csv, 'Exportado')
    expect(exported.projects[0].viewStyle).toBe(style)
    const zip = mergeTodoistCsvFiles([{ name: 'Projeto.csv', data: exported }])
    applyTodoistImport(zip)
    expect(listProjects()[1].viewStyle).toBe(style)
    const template = createTemplateFromImport('Modelo de CSV', exported)
    expect(createProjectFromTemplate({ templateId: template.id, name: 'Do modelo' }).viewStyle).toBe(style)
    updateProject({ id: project.id, viewStyle: 'board' })
    applyTodoistImport(data)
    applyTodoistImport(exported, { targetProjectId: project.id })
    expect(listProjects()[0].viewStyle).toBe('board')
    const another = createProject({ name: 'Destino' })
    expect(createProjectFromTemplate({ templateId: template.id, name: '', projectId: another.id }).viewStyle).toBe('list')
  })

  it('guarda o Calendário legado no próprio projeto oculto durante a atualização', () => {
    const db = new Database(':memory:')
    try {
      applyMigrations(db, ':memory:', 23)
      db.exec(`INSERT INTO projects (id, name, view_style, created_at, updated_at, archived_at)
        VALUES ('p', 'Arquivado', 'list', '2026-01-01', '2026-01-01', '2026-01-02')`)
      db.prepare("INSERT INTO settings VALUES ('viewOptions', ?)").run(JSON.stringify({ 'project:p': { layout: 'calendar' } }))
      applyMigrations(db, ':memory:')
      expect(db.prepare("SELECT view_style FROM projects WHERE id = 'p'").pluck().get()).toBe('calendar')
    } finally {
      db.close()
    }
  })

  it('restaura na tabela de projetos o layout herdado de configurações antigas', () => {
    const data = parseBackup(new BackupBuilder().project('p', 'Legado')
      .setting('viewOptions', { 'project:p': { layout: 'table' } }).toJSON())
    data.schemaVersion = 23
    restoreBackup(getSqlite(), data, files)
    expect(listProjects()[0].viewStyle).toBe('table')
  })

  it('mescla o layout efetivo de um projeto antigo sem aplicar filtros nem tocar num projeto local', () => {
    const local = createProject({ name: 'Local', viewStyle: 'board' })
    const data = parseBackup(new BackupBuilder()
      .project('p', 'Legado')
      .project(local.id, 'Não alterar')
      .setting('viewOptions', {
        'project:p': { layout: 'table', sortBy: 'name' },
        ['project:' + local.id]: { layout: 'calendar' }
      }).toJSON())
    data.schemaVersion = 23
    mergeBackup(getSqlite(), data, files)
    expect(listProjects().find((item) => item.id === 'p')?.viewStyle).toBe('table')
    expect(listProjects().find((item) => item.id === local.id)?.viewStyle).toBe('board')
    expect(getSqlite().prepare("SELECT value FROM settings WHERE key = 'viewOptions'").get()).toBeUndefined()
  })

  it('o aviso fica para layout desconhecido e a leitura de meta exige o valor completo', () => {
    const parsed = parseTodoistCsv('TYPE,CONTENT\nmeta,view_style=boardX\ntask,A', 'Arquivo')
    expect(parsed.projects[0].viewStyle).toBe('list')
    expect(parsed.warnings).toContainEqual({ code: 'viewStyleChanged', project: 'Arquivo', style: 'boardX' })
    expect(parseTodoistCsv('TYPE,CONTENT\nmeta, VIEW_STYLE = TABLE\ntask,A').projects[0].viewStyle).toBe('table')
  })
})
