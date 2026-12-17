import { randomUUID } from 'node:crypto'
import { linkSync, symlinkSync, mkdirSync, readFileSync, existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import Database from 'better-sqlite3'
import { afterAll, describe, expect, it, vi } from 'vitest'
import { atomic, HISTORY_KEEP_UNDO, pruneHistory } from './helpers'
import { redo, undo } from '../history'
import { useTestDatabase } from '../testing/database'
import { purgeDeletedCommentAttachments } from './attachments'
import { createComment, deleteComment, listComments, searchComments, updateComment } from './comments'
import { applyMigrations, getSqlite } from './database'
import { archiveProject, archiveTasks } from './archive'
import { createProject } from './projects'
import { createTask, deleteTask } from './tasks'

useTestDatabase()

const folder = mkdtempSync(join(tmpdir(), 'reado-comments-'))
afterAll(() => rmSync(folder, { recursive: true, force: true }))

/** A comment with an attachment whose file really exists on disk. */
function commentWithFile(taskId: string): { commentId: string; filePath: string } {
  const comment = createComment({ taskId, content: 'Com anexo' })
  const filePath = join(folder, `${randomUUID()}-nota.txt`)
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
    expect(purgeDeletedCommentAttachments(new Date(Date.now() + 29 * day), folder)).toBe(0)
    expect(existsSync(filePath)).toBe(true)
    expect(purgeDeletedCommentAttachments(new Date(Date.now() + 31 * day), folder)).toBe(0)
    expect(existsSync(filePath)).toBe(true)
    getSqlite().exec("UPDATE change_log SET action = 'history.invalid' WHERE undoable = 1")
    pruneHistory()
    expect(purgeDeletedCommentAttachments(new Date(Date.now() + 31 * day), folder)).toBe(1)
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

/** E117 only exercises the disposable attachment directory of this test. */
describe('retenção dos anexos removidos (E117)', () => {
  const later = (days: number) => new Date(Date.now() + days * 86_400_000)
  const expireHistory = () => {
    getSqlite().exec("UPDATE change_log SET action = 'history.invalid' WHERE undoable = 1")
    pruneHistory()
  }
  function detach(commentId: string) {
    return updateComment({ id: commentId, content: 'Sem anexo', removeAttachmentIds: ['a-' + commentId] })
  }

  it('aguarda o prazo e o fim do histórico, mesmo em lote, após desfazer e refazer', () => {
    const task = createTask({ content: 'Origem' })
    const { filePath, commentId } = commentWithFile(task.id)
    atomic(() => {
      detach(commentId)
      createTask({ content: 'Outra operação' })
    })
    expect(listComments(task.id)[0].attachments).toEqual([])
    expect(purgeDeletedCommentAttachments(later(40), folder)).toBe(0)
    expect(undo().performed).toBe(true)
    expect(listComments(task.id)[0].attachments).toHaveLength(1)
    expect(readFileSync(filePath, 'utf8')).toBe('anexo')
    expect(purgeDeletedCommentAttachments(later(40), folder)).toBe(0)
    expect(redo().performed).toBe(true)
    expect(listComments(task.id)[0].attachments).toEqual([])
    expect(purgeDeletedCommentAttachments(later(40), folder)).toBe(0)
    expect(existsSync(filePath)).toBe(true)
    expireHistory()
    expect(purgeDeletedCommentAttachments(later(29), folder)).toBe(0)
    expect(purgeDeletedCommentAttachments(later(31), folder)).toBe(1)
    expect(existsSync(filePath)).toBe(false)
    expect(purgeDeletedCommentAttachments(later(35), folder)).toBe(0)
  })

  it('desfazer e descartar refazer conserva os bytes do anexo que voltou', () => {
    const task = createTask({ content: 'Desfazer' })
    const { filePath, commentId } = commentWithFile(task.id)
    detach(commentId)
    undo()
    createTask({ content: 'Remove refazer' })
    pruneHistory()
    expect(redo().performed).toBe(false)
    purgeDeletedCommentAttachments(later(60), folder)
    expect(readFileSync(filePath, 'utf8')).toBe('anexo')
    expect(listComments(task.id)[0].attachments).toHaveLength(1)
  })

  it('não apaga por uma edição nem por um comentário excluído enquanto outro usa o arquivo', () => {
    const task = createTask({ content: 'Compartilhado' })
    const { filePath, commentId } = commentWithFile(task.id)
    const db = getSqlite()
    const shared = createComment({ taskId: task.id, content: 'Segundo' })
    const live = createComment({ taskId: task.id, content: 'Terceiro' })
    const add = db.prepare(`INSERT INTO attachments (id, comment_id, file_name, file_path, mime_type, size, created_at)
      SELECT ?, ?, file_name, file_path, mime_type, size, created_at FROM attachments WHERE comment_id = ?`)
    add.run('a-' + shared.id, shared.id, commentId)
    add.run('a-' + live.id, live.id, commentId)
    detach(commentId)
    deleteComment(shared.id)
    expireHistory()
    expect(purgeDeletedCommentAttachments(later(31), folder)).toBe(0)
    expect(readFileSync(filePath, 'utf8')).toBe('anexo')
    detach(live.id)
    expireHistory()
    expect(purgeDeletedCommentAttachments(later(31), folder)).toBe(1)
    expect(existsSync(filePath)).toBe(false)
  })

  it('falha de acesso é repetível e arquivo já ausente encerra a pendência', () => {
    const task = createTask({ content: 'Falha' })
    const { filePath, commentId } = commentWithFile(task.id)
    detach(commentId)
    expireHistory()
    const denied = vi.fn(() => { throw Object.assign(new Error('Indisponível'), { code: 'EACCES' }) })
    expect(purgeDeletedCommentAttachments(later(31), folder, denied)).toBe(0)
    expect(denied).toHaveBeenCalledWith(filePath)
    expect(existsSync(filePath)).toBe(true)
    expect(purgeDeletedCommentAttachments(later(31), folder)).toBe(1)
    expect(existsSync(filePath)).toBe(false)
    const other = commentWithFile(task.id)
    detach(other.commentId)
    expireHistory()
    const missing = vi.fn(() => { throw Object.assign(new Error('Ausente'), { code: 'ENOENT' }) })
    expect(purgeDeletedCommentAttachments(later(31), folder, missing)).toBe(0)
    expect(missing).toHaveBeenCalledOnce()
    expect(getSqlite().prepare('SELECT COUNT(*) FROM attachment_retention').pluck().get()).toBe(0)
  })

  it('a edição revertida não agenda limpeza e nunca há remoção numa transação aberta', () => {
    const task = createTask({ content: 'Falha transacional' })
    const { filePath, commentId } = commentWithFile(task.id)
    expect(() => atomic(() => {
      detach(commentId)
      throw new Error('Simulada')
    })).toThrow('Simulada')
    expect(listComments(task.id)[0].attachments).toHaveLength(1)
    expect(getSqlite().prepare('SELECT COUNT(*) FROM attachment_retention').pluck().get()).toBe(0)
    detach(commentId)
    expireHistory()
    atomic(() => expect(purgeDeletedCommentAttachments(later(32), folder)).toBe(0))
    expect(readFileSync(filePath, 'utf8')).toBe('anexo')
    expect(purgeDeletedCommentAttachments(later(32), folder)).toBe(1)
  })

  it('a v25 só recupera arquivos com remoção conhecida no histórico anterior', () => {
    const task = createTask({ content: 'Antiga' })
    const detached = commentWithFile(task.id)
    const present = commentWithFile(task.id)
    atomic(() => {
      detach(detached.commentId)
      createTask({ content: 'Outra alteração' })
    })
    detach(present.commentId)
    expect(undo().performed).toBe(true)
    const db = getSqlite()
    const legacy = new Database(':memory:')
    try {
      applyMigrations(legacy, ':memory:', 24)
      for (const table of ['tasks', 'comments', 'attachments', 'change_log']) {
        const rows = db.prepare('SELECT * FROM ' + table).all() as Record<string, string>[]
        const columns = Object.keys(rows[0])
        const insert = legacy.prepare('INSERT INTO ' + table + ' (' + columns.join(',') +
          ') VALUES (' + columns.map(() => '?').join(',') + ')')
        for (const row of rows) insert.run(...columns.map((key) => row[key]))
      }
      legacy.exec("UPDATE change_log SET created_at='2000-01-01T00:00:00.000Z'")
      const start = new Date().toISOString()
      applyMigrations(legacy, ':memory:')
      const rows = legacy.prepare('SELECT * FROM attachment_retention').all() as { removed_at: string }[]
      expect(rows).toEqual([{
        attachment_id: 'a-' + detached.commentId,
        file_path: detached.filePath,
        removed_at: expect.any(String)
      }])
      expect(rows[0].removed_at >= start).toBe(true)
      expect(readFileSync(present.filePath, 'utf8')).toBe('anexo')
    } finally {
      legacy.close()
    }
  })

  it('a poda real de 500 ações não recolhe o arquivo dentro da transação', () => {
    const task = createTask({ content: 'Poda' })
    const { filePath, commentId } = commentWithFile(task.id)
    detach(commentId)
    const other = createComment({ taskId: task.id, content: 'Outro' })
    const db = getSqlite()
    db.transaction(() => {
      for (let step = 0; step < HISTORY_KEEP_UNDO; step++) {
        updateComment({ id: other.id, content: 'Revisão ' + step })
      }
      pruneHistory()
      expect(db.prepare('SELECT 1 FROM change_log WHERE undoable = 1 AND entity_id = ?').get(commentId)).toBeUndefined()
      expect(readFileSync(filePath, 'utf8')).toBe('anexo')
    })()
    expect(purgeDeletedCommentAttachments(later(15), folder)).toBe(0)
    expect(purgeDeletedCommentAttachments(later(31), folder)).toBe(1)
    expect(existsSync(filePath)).toBe(false)
  })

  it('refazer uma exclusão completa reinicia os trinta dias', () => {
    const task = createTask({ content: 'Excluir' })
    const { filePath, commentId } = commentWithFile(task.id)
    vi.useFakeTimers({ toFake: ['Date'] })
    try {
      deleteComment(commentId)
      expect(undo().performed).toBe(true)
      vi.setSystemTime(later(42))
      expect(redo().performed).toBe(true)
      expireHistory()
      expect(purgeDeletedCommentAttachments(later(29), folder)).toBe(0)
      expect(readFileSync(filePath, 'utf8')).toBe('anexo')
      expect(purgeDeletedCommentAttachments(later(31), folder)).toBe(1)
    } finally {
      vi.useRealTimers()
    }
  })

  it('protege a referência ativa que usa outro nome para o arquivo', () => {
    const task = createTask({ content: 'Compartilhado' })
    const { filePath, commentId } = commentWithFile(task.id)
    const db = getSqlite()
    const other = createComment({ taskId: task.id, content: 'Outro' })
    const alias = join(folder, randomUUID() + '-alias.txt')
    if (process.platform === 'win32') linkSync(filePath, alias)
    else symlinkSync(filePath, alias)
    db.prepare(`INSERT INTO attachments (id, comment_id, file_name, file_path, mime_type, size, created_at)
      SELECT ?, ?, file_name, ?, mime_type, size, created_at FROM attachments WHERE comment_id = ?`)
      .run('a-' + other.id, other.id, alias, commentId)
    detach(commentId)
    expireHistory()
    expect(purgeDeletedCommentAttachments(later(40), folder)).toBe(0)
    expect(readFileSync(alias, 'utf8')).toBe('anexo')
    expect(readFileSync(filePath, 'utf8')).toBe('anexo')
  })

  it('ignora o caminho fora da pasta de anexos e deixa em paz arquivos sem dono conhecido', () => {
    const task = createTask({ content: 'Outro caminho' })
    const { filePath, commentId } = commentWithFile(task.id)
    const directory = join(folder, 'privado')
    mkdirSync(directory)
    const extra = join(directory, 'sem-referencia.txt')
    writeFileSync(extra, 'manter')
    deleteComment(commentId)
    expireHistory()
    expect(purgeDeletedCommentAttachments(later(31), directory)).toBe(0)
    expect(readFileSync(filePath, 'utf8')).toBe('anexo')
    expect(readFileSync(extra, 'utf8')).toBe('manter')
  })
})

describe('comentários em duas janelas (E153)', () => {
  const conflict = { code: 'comment.changed' }
  const missing = { code: 'task.notFound' }

  it.each(['arquivada', 'excluída'])('recusa a tarefa %s antes de usar o anexo', (action) => {
    const { id } = createTask({ content: 'Destino' })
    const saved = createComment({ taskId: id, content: 'Mantido' })
    if (action === 'arquivada') archiveTasks([id])
    else deleteTask(id)
    const file = { token: 'expirado', name: 'nota.txt', size: 2, mimeType: 'text/plain' }
    expect(() => createComment({ taskId: id, content: 'A', attachments: [file] })).toThrow(expect.objectContaining(missing))
    expect(() => updateComment({ id: saved.id, content: 'B' })).toThrow(expect.objectContaining(missing))
    expect(() => deleteComment(saved.id)).toThrow(expect.objectContaining(missing))
    expect(listComments(id)).toEqual([saved])
  })

  it('recusa a edição ou exclusão em projeto já arquivado', () => {
    const projectId = createProject({ name: 'Consulta' }).id
    const saved = createComment({ projectId, content: 'A' })
    archiveProject(projectId)
    const absent = expect.objectContaining({ code: 'project.notFound' })
    expect(() => updateComment({ id: saved.id, content: 'B' })).toThrow(absent)
    expect(() => deleteComment(saved.id)).toThrow(absent)
  })

  it('reconhece edição concorrente mesmo com a mesma data de modificação', () => {
    const { id, version: expected, updatedAt } = createComment({ projectId: null, content: 'Antes' })
    updateComment({ id, content: 'Depois' })
    getSqlite().prepare('UPDATE comments SET updated_at = ? WHERE id = ?').run(updatedAt, id)
    expect(() => updateComment({ id, content: 'Outra', expected })).toThrow(expect.objectContaining(conflict))
    expect(() => deleteComment(id, expected)).toThrow(expect.objectContaining(conflict))
    undo()
    expect(updateComment({ id, content: 'Após desfazer' }).content).toBe('Após desfazer')
  })

  it('reconhece a retirada concorrente de anexo sem mudança no texto', () => {
    const taskId = createTask({ content: 'Anexo' }).id
    const { commentId: id } = commentWithFile(taskId)
    const attachmentIds = ['a-' + id]
    const { version: expected, updatedAt } = listComments(taskId)[0]
    updateComment({ id, content: 'Com anexo', removeAttachmentIds: attachmentIds })
    getSqlite().prepare('UPDATE comments SET updated_at = ? WHERE id = ?').run(updatedAt, id)
    expect(() => deleteComment(id, expected)).toThrow(expect.objectContaining(conflict))
    expect(() => updateComment({ id, content: 'Outra', expected })).toThrow(expect.objectContaining(conflict))
    expect(listComments(taskId)[0].content).toBe('Com anexo')
    deleteComment(id, listComments(taskId)[0].version)
    expect(listComments(taskId)).toEqual([])
  })

  it('a versão de notas longas importadas é curta, estável e separada do novo texto', () => {
    const taskId = createTask({ content: 'Recebida' }).id
    const input = { content: 'x'.repeat(15_001), taskId }
    const original = createComment(input, { postedAt: null })
    const other = createComment(input, { postedAt: original.postedAt })
    expect(original.version).toMatch(/^[0-9a-f]{64}$/)
    expect(other.version).not.toEqual(original.version)
    expect(listComments(taskId).find(row => row.id === original.id)?.version).toBe(original.version)
    const saved = updateComment({ id: original.id, expected: original.version, content: 'Resumo' })
    expect(saved.content).toBe('Resumo')
    expect(saved.version).not.toEqual(original.version)
    expect(() => deleteComment(original.id, original.version)).toThrow(expect.objectContaining(conflict))
    deleteComment(other.id, other.version)
    expect(listComments(taskId)).toEqual([saved])
  })

  it('uma data de edição diferente também impede sobrescrever', () => {
    const { id, version: expected } = createComment({ projectId: null, content: 'Atual' })
    getSqlite().prepare('UPDATE comments SET updated_at = ? WHERE id = ?').run('2001-01-01T00:00:00.000Z', id)
    expect(() => updateComment({ id, content: 'Outra', expected })).toThrow(expect.objectContaining(conflict))
  })
})
