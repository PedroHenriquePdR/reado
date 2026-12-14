import { createRequire } from 'node:module'
import { expect, it } from 'vitest'
import { attachmentsDirectory } from '../db/attachments'
import { listComments } from '../db/comments'
import { importTodoistFile } from '../todoist-import-core'

it('o banco e a importação não iniciam o instalador do Electron no Vitest', () => {
  const local = createRequire(import.meta.url)
  expect(listComments).toBeTypeOf('function')
  expect(importTodoistFile).toBeTypeOf('function')
  expect(local.cache[local.resolve('electron')] !== undefined).toBe(false)
})

it('uma chamada de desktop sem simulação específica falha antes de tocar no perfil', () => {
  expect(attachmentsDirectory).toThrow('Electron desativado no Vitest: app.getPath')
})
