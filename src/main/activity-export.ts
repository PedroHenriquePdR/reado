import { writeFileSync } from 'node:fs'
import { dialog } from 'electron'
import { formatDateKey } from '@shared/date'

/** "Exportar" of the Activity view (plan E25e): Markdown, where chosen. */
export async function exportActivity(markdown: string): Promise<{ path: string | null }> {
  const result = await dialog.showSaveDialog({
    title: 'Exportar atividade',
    defaultPath: `ReaDo-atividade-${formatDateKey(new Date())}.md`,
    filters: [{ name: 'Markdown', extensions: ['md'] }]
  })
  if (result.canceled || !result.filePath) return { path: null }
  writeFileSync(result.filePath, markdown, 'utf8')
  return { path: result.filePath }
}
