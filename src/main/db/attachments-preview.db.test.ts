import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { useTestDatabase } from '../testing/database'
import { attachmentsDirectory, PREVIEW_LIMITS, previewAttachment } from './attachments'
import { createComment } from './comments'
import { getSqlite } from './database'
import { createTask } from './tasks'

const profile = mkdtempSync(join(tmpdir(), 'reado-preview-'))
vi.mock('electron', () => ({ app: { getPath: () => profile } }))

useTestDatabase()

function attach(name: string, mimeType: string, bytes: Buffer): string {
  const task = createTask({ content: 'Com anexo' })
  const comment = createComment({ taskId: task.id, content: 'veja' })
  const id = `a-${name}`
  const path = join(attachmentsDirectory(), `${id}-${name}`)
  writeFileSync(path, bytes)
  getSqlite()
    .prepare('INSERT INTO attachments (id, comment_id, file_name, file_path, mime_type, size, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(id, comment.id, name, path, mimeType, bytes.length, new Date().toISOString())
  return id
}

describe('pré-visualização de anexos no app (E60)', () => {
  it('imagem e texto vêm com os bytes; PDF, SVG e o que passa do limite não', () => {
    const png = attach('a.png', 'image/png', Buffer.from([0x89, 0x50, 0x4e, 0x47]))
    expect(previewAttachment(png)).toMatchObject({ kind: 'image', mimeType: 'image/png' })
    expect(previewAttachment(png).bytes).toHaveLength(4)

    const text = attach('n.txt', 'text/plain', Buffer.from('olá'))
    const preview = previewAttachment(text)
    expect(preview.kind).toBe('text')
    expect(new TextDecoder().decode(preview.bytes ?? new Uint8Array())).toBe('olá')

    expect(previewAttachment(attach('d.pdf', 'application/pdf', Buffer.from('%PDF')))).toEqual({
      kind: 'none',
      bytes: null,
      mimeType: 'application/pdf'
    })
    expect(previewAttachment(attach('i.svg', 'image/svg+xml', Buffer.from('<svg/>'))).kind).toBe('none')
    const big = attach('grande.txt', 'text/plain', Buffer.alloc(PREVIEW_LIMITS.text + 1, 97))
    expect(previewAttachment(big).kind).toBe('none')
  })

  it('anexo que não existe dá o erro de sempre', () => {
    expect(() => previewAttachment('nenhum')).toThrow('Anexo não encontrado')
  })
})
