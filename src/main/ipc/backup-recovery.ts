import { BrowserWindow, dialog, type WebContents } from 'electron'
import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import type { BackupPreview } from '@shared/backup'
import { AppError } from '@shared/errors'
import { applyPreview, expiredPreview, previewRecovery, type RecoverySource } from '../db/backup'
import { mainT } from '../i18n'

const modeSchema = z.enum(['merge', 'restore'])
const keySchema = z.strictObject({ id: z.uuid(), mode: modeSchema })

interface Selection {
  id: string
  source?: RecoverySource
  dispose: () => void
}

// The identity of this entry is also the generation of the native picker.
// Register it before waiting, so a late choice cannot supersede a newer one.
const selections = new Map<WebContents, Selection>()

export function cancelRecovery(sender: WebContents, id: unknown): boolean {
  const current = selections.get(sender)
  if (!current || (id !== null && current.id !== id)) return false
  current.dispose()
  return true
}

export async function selectRecovery(sender: WebContents, input: unknown): Promise<BackupPreview | null> {
  const parsed = modeSchema.safeParse(input)
  if (!parsed.success || sender.isDestroyed()) throw expiredPreview()
  const mode = parsed.data
  const owner = BrowserWindow.fromWebContents(sender)
  if (!owner || !owner.isVisible() || owner.isMinimized()) throw expiredPreview()
  cancelRecovery(sender, null)
  const dispose = (): void => {
    if (selections.get(sender) !== entry) return
    selections.delete(sender)
    sender.removeListener('destroyed', dispose)
    sender.removeListener('did-start-loading', dispose)
    sender.removeListener('render-process-gone', dispose)
    owner.removeListener('hide', dispose)
    owner.removeListener('minimize', dispose)
  }
  const entry: Selection = { id: randomUUID(), dispose }
  selections.set(sender, entry)
  sender.once('destroyed', dispose)
  sender.once('did-start-loading', dispose)
  sender.once('render-process-gone', dispose)
  owner.once('hide', dispose)
  owner.once('minimize', dispose)
  try {
    const t = mainT()
    let result: Electron.OpenDialogReturnValue
    try {
      result = await dialog.showOpenDialog(owner, {
        title: t(mode === 'restore' ? 'system.dialogs.importBackup' : 'system.dialogs.mergeBackup'),
        properties: ['openFile'],
        filters: [{ name: t('system.dialogs.backupFiles'), extensions: ['json'] }]
      })
    } catch {
      if (selections.get(sender) !== entry) return null
      throw new AppError('backup.openFailed', t('preferences.backups.openFailed'))
    }
    if (selections.get(sender) !== entry || result.canceled || !result.filePaths[0]) return null
    const { preview, source } = previewRecovery(result.filePaths[0], mode)
    entry.source = source
    return { id: entry.id, ...preview }
  } finally {
    if (!entry.source) dispose()
  }
}

export function confirmRecovery(sender: WebContents, payload: unknown) {
  const parsed = keySchema.safeParse(payload)
  const entry = selections.get(sender)
  if (!parsed.success || !entry?.source || parsed.data.id !== entry.id) throw expiredPreview()
  entry.dispose()
  if (parsed.data.mode !== entry.source.mode) throw expiredPreview()
  return applyPreview(entry.source)
}
