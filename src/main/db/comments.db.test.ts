import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { redo, undo } from '../history'
import { useTestDatabase } from '../testing/database'
import { purgeDeletedCommentAttachments } from './attachments'
import { createComment, deleteComment, listComments, updateComment } from './comments'
import { getSqlite } from './database'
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
