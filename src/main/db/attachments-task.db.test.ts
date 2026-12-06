import { describe, expect, it, vi } from 'vitest'
import { undo } from '../history'
import { useTestDatabase } from '../testing/database'
import { getSqlite } from './database'
import { createTaskWithAttachments, getTask } from './tasks'

// The real copy uses Electron's data folder; here only the attachment row
// matters (what the undo step holds).
vi.mock('./attachments', async (importOriginal) => {
  const original = await importOriginal<typeof import('./attachments')>()
  return {
    ...original,
    storeAttachments: (commentId: string, picked: Array<{ token: string; name: string; size: number; mimeType: string }>) => {
      for (const file of picked) {
        getSqlite()
          .prepare(
            'INSERT INTO attachments (id, comment_id, file_name, file_path, mime_type, size, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
          )
          .run(`a-${file.token}`, commentId, file.name, `/staged/${file.name}`, file.mimeType, file.size, new Date().toISOString())
      }
      return []
    }
  }
})

useTestDatabase()

describe('arquivo colado na lista vira tarefa com anexo (E19b)', () => {
  it('tarefa e comentário com o anexo num só passo de desfazer', () => {
    const task = createTaskWithAttachments({ content: 'orcamento.pdf' }, [
      { token: 't1', name: 'orcamento.pdf', size: 10, mimeType: 'application/pdf' }
    ])
    const comments = getSqlite().prepare('SELECT id FROM comments WHERE task_id = ? AND deleted_at IS NULL').all(task.id)
    expect(comments).toHaveLength(1)
    expect(getSqlite().prepare('SELECT file_name FROM attachments').all()).toEqual([{ file_name: 'orcamento.pdf' }])

    undo()
    expect(getTask(task.id)).toBeNull()
  })
})
