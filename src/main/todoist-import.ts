import { dialog } from 'electron'
import type { TodoistImportSummary } from '@shared/todoist-import'
import { mainT } from './i18n'
import { importTodoistFile } from './todoist-import-core'

export { importTodoistFile } from './todoist-import-core'

export async function pickAndImportTodoist(): Promise<TodoistImportSummary | null> {
  const t = mainT()
  const result = await dialog.showOpenDialog({
    title: t('todoistImport.dialogTitle'),
    properties: ['openFile'],
    filters: [
      { name: t('todoistImport.fileType'), extensions: ['zip', 'csv', 'json'] },
      { name: 'ZIP', extensions: ['zip'] },
      { name: 'CSV', extensions: ['csv'] },
      { name: 'JSON', extensions: ['json'] }
    ]
  })
  if (result.canceled || result.filePaths.length === 0) return null
  return importTodoistFile(result.filePaths[0])
}
