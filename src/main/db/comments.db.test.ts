import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import Database from 'better-sqlite3'
import { afterAll, describe, expect, it } from 'vitest'
import { redo, undo } from '../history'
import { useTestDatabase } from '../testing/database'
import { purgeDeletedCommentAttachments } from './attachments'
import { createComment, deleteComment, listComments, searchComments, updateComment } from './comments'
import { applyMigrations, getSqlite } from './database'
import { createTask } from './tasks'

useTestDatabase()

const folder = mkdtempSync(join(tmpdir(), 'reado-comments-'))
afterAll(() => rmSync(folder, { recursive: true, force: true }))

/** A comment with an attachment whose file really exists on disk. */
function commentWithFile(taskId: string): { commentId: string; filePath: string } {
  const comment = createComment({ taskId, content: 'Com anexo' })
  const filePath = join(folder, `${comment.id}.txt`)
  writeFileSync(filePath, 'anexo')
  getSqlite()
    .prepare(
      'INSERT INTO attachments (id, comment_id, file_name, file_path, mime_type, size, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    )
    .run(`a-${comment.id}`, comment.id, 'nota.txt', filePath, 'text/plain', 5, new Date().toISOString())
  return { commentId: comment.id, filePath }
}

describe('editar comentário (E19a)', () => {
  it('troca o texto, marca como editado e desfaz/refaz', () => {
    const task = createTask({ content: 'Tarefa' })
    const comment = createComment({ taskId: task.id, content: 'Primeira versão' })
    expect(comment.edited).toBe(false)

    const edited = updateComment({ id: comment.id, content: 'Segunda versão' })
    expect(edited).toMatchObject({ content: 'Segunda versão', edited: true })

    undo()
    expect(listComments(task.id)[0]).toMatchObject({ content: 'Primeira versão', edited: false })
    redo()
    expect(listComments(task.id)[0]).toMatchObject({ content: 'Segunda versão', edited: true })
  })
})

describe('excluir comentário com Desfazer (E19f, E24c)', () => {
  it('some da lista, o arquivo fica no disco, e desfazer devolve tudo', () => {
    const task = createTask({ content: 'Com anexo' })
    const { commentId, filePath } = commentWithFile(task.id)

    deleteComment(commentId)
    expect(listComments(task.id)).toEqual([])
    expect(existsSync(filePath)).toBe(true)

    undo()
    expect(listComments(task.id)).toMatchObject([{ id: commentId, attachments: [{ fileName: 'nota.txt' }] }])
    redo()
    expect(listComments(task.id)).toEqual([])
  })

  it('a limpeza apaga o arquivo só depois de 30 dias', () => {
    const task = createTask({ content: 'Velho' })
    const { commentId, filePath } = commentWithFile(task.id)
    deleteComment(commentId)

    const day = 86_400_000
    expect(purgeDeletedCommentAttachments(new Date(Date.now() + 29 * day))).toBe(0)
    expect(existsSync(filePath)).toBe(true)
    expect(purgeDeletedCommentAttachments(new Date(Date.now() + 31 * day))).toBe(1)
    expect(existsSync(filePath)).toBe(false)
    expect(getSqlite().prepare('SELECT COUNT(*) AS n FROM attachments WHERE comment_id = ?').get(commentId)).toEqual({ n: 0 })
  })
})

describe('busca em comentários (E19c)', () => {
  it('acha pelo texto sem acentos, ignora excluídos e acompanha edição e desfazer', () => {
    const task = createTask({ content: 'Tarefa sem a palavra' })
    const comment = createComment({ taskId: task.id, content: 'Lembrar do Café da manhã com a equipe' })
    expect(searchComments('cafe da manha')).toEqual([{ taskId: task.id, snippet: expect.stringContaining('Café da manhã') }])

    updateComment({ id: comment.id, content: 'Agora fala de almoço' })
    expect(searchComments('cafe')).toEqual([])
    expect(searchComments('almoco')).toHaveLength(1)
    undo()
    expect(searchComments('cafe')).toHaveLength(1)

    deleteComment(comment.id)
    expect(searchComments('cafe')).toEqual([])
    expect(searchComments('')).toEqual([])
  })

  it('a migração v14 preenche o texto de busca dos comentários antigos', () => {
    const legacy = new Database(':memory:')
    applyMigrations(legacy, ':memory:', 13)
    legacy.prepare("INSERT INTO tasks (id, content, created_at, updated_at) VALUES ('t', 'T', 'x', 'x')").run()
    legacy
      .prepare("INSERT INTO comments (id, task_id, content, posted_at, updated_at) VALUES ('c', 't', 'Reunião às 15h', 'x', 'x')")
      .run()
    applyMigrations(legacy, ':memory:')
    expect(legacy.prepare("SELECT search_text FROM comments WHERE id = 'c'").get()).toEqual({ search_text: 'reuniao as 15h' })
    legacy.close()
  })
})

describe('remover anexo ao editar (E68)', () => {
  it('tira o anexo na edição, num passo de desfazer; refazer tira de novo', async () => {
    const { createTask } = await import('./tasks')
    const { getSqlite } = await import('./database')
    const { undo, redo } = await import('../history')
    const task = createTask({ content: 'Com anexos E68' })
    const comment = createComment({ taskId: task.id, content: 'veja' })
    const insert = getSqlite().prepare(
      'INSERT INTO attachments (id, comment_id, file_name, file_path, mime_type, size, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    )
    insert.run('a1', comment.id, 'um.txt', '/tmp/um.txt', 'text/plain', 1, '2026-12-07T10:00:00.000Z')
    insert.run('a2', comment.id, 'dois.txt', '/tmp/dois.txt', 'text/plain', 1, '2026-12-07T10:00:00.000Z')
    const names = (): string[] =>
      (getSqlite().prepare('SELECT file_name FROM attachments WHERE comment_id = ? ORDER BY file_name').all(comment.id) as Array<{
        file_name: string
      }>).map((row) => row.file_name)

    const updated = updateComment({ id: comment.id, content: 'veja', removeAttachmentIds: ['a1'] })
    expect(updated.attachments.map((item) => item.fileName)).toEqual(['dois.txt'])
    expect(undo()).toMatchObject({ performed: true })
    expect(names()).toEqual(['dois.txt', 'um.txt'])
    redo()
    expect(names()).toEqual(['dois.txt'])
  })

  it('não tira anexo de outro comentário e não deixa o comentário vazio', async () => {
    const { createTask } = await import('./tasks')
    const { getSqlite } = await import('./database')
    const task = createTask({ content: 'Outro E68' })
    const mine = createComment({ taskId: task.id, content: 'só o anexo' })
    const other = createComment({ taskId: task.id, content: 'outro' })
    const insert = getSqlite().prepare(
      'INSERT INTO attachments (id, comment_id, file_name, file_path, mime_type, size, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    )
    insert.run('b1', mine.id, 'so.txt', '/tmp/so.txt', 'text/plain', 1, '2026-12-07T10:00:00.000Z')
    insert.run('b2', other.id, 'alheio.txt', '/tmp/alheio.txt', 'text/plain', 1, '2026-12-07T10:00:00.000Z')
    expect(() => updateComment({ id: mine.id, content: '', removeAttachmentIds: ['b1'] })).toThrow('O comentário precisa de texto ou de um anexo')
    updateComment({ id: other.id, content: 'outro editado', removeAttachmentIds: ['b1'] })
    expect(getSqlite().prepare('SELECT COUNT(*) AS n FROM attachments WHERE id = ?').get('b1')).toEqual({ n: 1 })
  })
})

describe('comentários de projeto (E71)', () => {
  it('ficam no projeto ou na Entrada, fora dos da tarefa, e voltam com o desfazer do projeto', async () => {
    const { listProjectComments } = await import('./comments')
    const { createProject, deleteProject } = await import('./projects')
    const project = createProject({ name: 'Com comentários E71' })
    const task = createTask({ content: 'Tarefa E71', projectId: project.id })
    createComment({ taskId: task.id, content: 'da tarefa' })
    const mine = createComment({ projectId: project.id, content: 'do projeto' })
    createComment({ projectId: null, content: 'da Entrada' })
    expect(mine).toMatchObject({ taskId: null, projectId: project.id })
    expect(listProjectComments(project.id).map((comment) => comment.content)).toEqual(['do projeto'])
    expect(listProjectComments(null).map((comment) => comment.content)).toEqual(['da Entrada'])
    expect(listComments(task.id).map((comment) => comment.content)).toEqual(['da tarefa'])
    // The task search leaves project comments out.
    expect(searchComments('projeto')).toEqual([])
    // Deleting the project is a soft delete (undoable): its comments stay
    // stored and come back with it.
    deleteProject(project.id)
    undo()
    expect(listProjectComments(project.id).map((comment) => comment.content)).toEqual(['do projeto'])
  })
})
