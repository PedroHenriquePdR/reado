import { app, clipboard, dialog, ipcMain, type WebContents } from 'electron'
import { join } from 'node:path'
import { stageBytes, stagePaths } from '../attachment-staging'
import { z, ZodError } from 'zod'
import { AppError, isAppError } from '@shared/errors'
import { EVENTS, IPC } from '@shared/ipc'
import { atomic } from '../db/helpers'
import { setTasksCollapsed } from '../db/collapsed'
import { getSnapshot } from '../db/snapshot'
import { focusReport } from '../db/focus-report'
import { changeFocus, readFocus } from '../db/focus'
import type { FocusStatus } from '@shared/focus'
import { listCompletions, productivityStats } from '../db/completions'
import { listPriorityReview, resetPriorities } from '../db/priority-review'
import { currentLocale, mainT } from '../i18n'
import { backupWriteError, exportBackup } from '../db/backup'
import { cancelRecovery, confirmRecovery, selectRecovery } from './backup-recovery'
import { automaticBackupState, listAutomaticBackups, runAutoBackup, startAutoBackup } from '../auto-backup'
import type { ShortcutStatus } from '../shortcuts'
import {
  archiveProject,
  archiveSection,
  archiveTasks,
  listArchive,
  restoreArchivedProject,
  restoreArchivedSection,
  restoreArchivedTasks
} from '../db/archive'
import { getHistoryStatus, redo, undo } from '../history'
import { pickAndImportTodoist } from '../todoist-import'
import {
  checkForUpdates,
  downloadUpdate,
  getUpdateStatus,
  installUpdate,
  openLatestRelease
} from '../updates'
import { createComment, deleteComment, listComments, listProjectComments, searchComments, updateComment } from '../db/comments'
import {
  openAttachment,
  previewAttachment,
  saveAttachmentAs,
  pickAttachmentFiles
} from '../db/attachments'
import {
  createFilter,
  duplicateFilter,
  deleteFilter,
  updateFilter,
  reorderFilters
} from '../db/filters'
import {
  createLabel,
  deleteLabel,
  reorderLabels,
  updateLabel
} from '../db/labels'
import {
  createProject,
  deleteProject,
  reorderProjects,
  updateProject
} from '../db/projects'
import {
  createSection,
  deleteSection,
  duplicateSection,
  moveSection,
  reorderSections,
  updateSection
} from '../db/sections'
import { listActivity } from '../db/activity-log'
import { exportActivity } from '../activity-export'
import { duplicateProject } from '../db/project-duplicate'
import { applyProjectCsv, exportProjectCsv, pickProjectCsv, pickTemplateCsv } from '../project-csv-io'
import { getSettings, updateSettings } from '../db/settings'
import {
  createProjectFromTemplate,
  createTemplateFromImport,
  createTemplateFromProject,
  deleteTemplate,
  listTemplates
} from '../db/templates'
import {
  createReminder,
  deleteReminder,
  listReminders
} from '../db/reminders'
import {
  bulkTasks,
  taskChanges,
  withDescendants,
  createTask,
  createTasks,
  createTaskWithAttachments,
  deleteTask,
  duplicateTask,
  moveTasks,
  reorderTasks,
  toggleTask,
  updateTask
} from '../db/tasks'
import {
  activityExportSchema,
  activityQuerySchema,
  archiveTasksSchema,
  archiveItemSchema,
  archiveRestoreTasksSchema,
  bulkTaskSchema,
  commentCreateSchema,
  commentDeleteSchema,
  commentUpdateSchema,
  completionsListSchema,
  copyTextSchema,
  filterCreateSchema,
  filterDuplicateSchema,
  filterReorderSchema,
  filterUpdateSchema,
  focusCommandSchema,
  focusPeriodSchema,
  historyUndoSchema,
  labelCreateSchema,
  labelReorderSchema,
  labelUpdateSchema,
  moveTasksSchema,
  projectCreateSchema,
  projectCsvExportSchema,
  projectReorderSchema,
  projectUpdateSchema,
  reminderCreateSchema,
  resetPrioritiesSchema,
  searchCommentsSchema,
  sectionCreateSchema,
  sectionMoveSchema,
  sectionReorderSchema,
  sectionUpdateSchema,
  settingsUpdateSchema,
  setShortcutSchema,
  pauseShortcutsSchema,
  backupFileSchema,
  stageImageSchema,
  stagePathsSchema,
  taskCreateManySchema,
  taskCreateSchema,
  taskCreateWithAttachmentsSchema,
  taskReorderSchema,
  collapsedIdsSchema,
  taskCollapseSchema,
  taskToggleSchema,
  taskUpdateSchema,
  templateCreateFromProjectSchema,
  templateCreateProjectSchema
} from './validation'

export interface DesktopActions {
  setBadge: (count: number, overlay: string | null) => void
  showMainWindow: () => void
  hideQuickAdd: () => void
  quickAddDone: () => void
  backupImported: () => void
  /** A reminder was created: check now instead of at the next tick (E21). */
  remindersEdited: () => void
  /** "Enviar lembrete de teste" in Preferences (E21d); false = no notifications here. */
  testReminder: () => boolean
  /** The global quick add shortcut in effect, for the Preferences (E10). */
  quickAddShortcut: () => string | null
  /** Both global shortcuts in effect, and why one is missing (plan E27a). */
  shortcuts: () => ShortcutStatus
  setShortcut: (kind: 'quickAdd' | 'showApp', accelerator: string | null) => ShortcutStatus
  /** Shows an automatic backup in the file manager (plan E27b). */
  showBackupFile: (path: string) => void
  pauseShortcuts: (paused: boolean, sender: WebContents) => boolean
  /** Start with the system: login item, or the Linux autostart file (E51f). */
  applyLoginItem: () => void
  /** Data or settings changed: the tray menu is built again (E51g), and
   *  the other windows reload (plan E70). */
  dataChanged: (sender?: WebContents) => void
  focusChanged: (status: FocusStatus) => void
  /** A new window on `target` (a deep link path, plan E70). */
  openWindow: (target: string) => void
  /** The interface language changed: menus and tray again (plan E27c2). */
  languageChanged: () => void
  /** Opens userData/logs in the file manager; '' or the error text (E2d). */
  openLogs: () => Promise<string>
}

/**
 * Every call may have changed the undo journal (including actions that are
 * not undoable but discard the redo stack), so the renderer gets the fresh
 * status after each one. Two indexed EXISTS queries: cheap.
 */
function notifyHistoryStatus(sender: Electron.WebContents): void {
  try {
    if (!sender.isDestroyed()) sender.send(EVENTS.historyChanged, getHistoryStatus())
  } catch (error) {
    console.warn('[history] could not send the history status:', error)
  }
}

/** Error result with a stable code for callers that need to decide by it. */
function failure(error: unknown): { ok: false; error: string; code?: string } {
  if (error instanceof ZodError) {
    const field = error.issues[0]?.path.join('.')
    console.warn('[ipc] invalid payload:', JSON.stringify(error.issues))
    return {
      ok: false,
      error: field ? `Dados inválidos (${field}).` : 'Dados inválidos.',
      code: 'validation.invalid'
    }
  }
  if (isAppError(error)) return { ok: false, error: error.message, code: error.code }
  const message =
    error instanceof Error && error.message
      ? error.message
      : 'Não foi possível concluir a operação'
  return { ok: false, error: message }
}

function register(
  channel: string,
  handler: (payload: unknown, sender: WebContents) => unknown | Promise<unknown>
): void {
  ipcMain.removeHandler(channel)
  ipcMain.handle(channel, async (event, payload: unknown) => {
    try {
      const data = await handler(payload, event.sender)
      notifyHistoryStatus(event.sender)
      return { ok: true, data }
    } catch (error) {
      return failure(error)
    }
  })
}

/**
 * Synchronous database write: runs in one transaction and becomes at most
 * one undo step (plan E30a), so a failure in the middle leaves nothing behind.
 */
/** Called after every write (plan E51g: the tray lists today's tasks). */
let afterWrite: (sender: WebContents) => void = () => undefined

// File dialogs and other asynchronous work must finish before atomic().
type Synchronous<T> = T & (T extends PromiseLike<unknown> ? never : unknown)

function registerWrite<T>(channel: string, handler: (payload: unknown) => Synchronous<T>): void {
  register(channel, (payload, sender) => {
    const result = atomic(() => handler(payload))
    afterWrite(sender)
    return result
  })
}

/** A failed journal lookup must never connect a toast to an unrelated step. */
function currentUndoStep(): number | null | undefined {
  try {
    return getHistoryStatus().undoSeq
  } catch {
    return undefined
  }
}

/** Read the step after the atomic journal flush. A no-op or failed
 * status read must never link a notice to someone else's edit. */
function writeWithUndo<T extends object>(sender: WebContents, write: () => Synchronous<T>) {
  const before = currentUndoStep()
  const result = atomic(write)
  const after = before === undefined ? null : currentUndoStep()
  afterWrite(sender)
  return { ...result, undoSeq: after === before ? null : after ?? null }
}

function registerUndoableWrite<T extends object>(channel: string, handler: (payload: unknown) => Synchronous<T>): void {
  register(channel, (payload, sender) => writeWithUndo<T>(sender, () => handler(payload)))
}

export function registerIpcHandlers(desktop: DesktopActions): void {
  afterWrite = (sender) => desktop.dataChanged(sender)
  let scheduled = false
  register(IPC.bootstrap, (payload) => {
    const legacy = collapsedIdsSchema.optional().parse(payload)
    const snapshot = getSnapshot(currentLocale(), legacy)
    if (!scheduled && legacy !== undefined) {
      // Wait for the first renderer to bring the pre-v24 tree state.
      startAutoBackup()
      scheduled = true
    }
    return snapshot
  })
  registerWrite(IPC.taskCollapse, (payload) => setTasksCollapsed(taskCollapseSchema.parse(payload)))

  registerWrite(IPC.taskCreate, (payload) => {
    const input = taskCreateSchema.parse(payload)
    const task = createTask(input, 'interactive')
    if (input.reminders?.length) desktop.remindersEdited()
    return task
  })
  register(IPC.taskCreateMany, (payload, sender) => {
    const { inputs } = taskCreateManySchema.parse(payload)
    const before = currentUndoStep()
    const tasks = createTasks(inputs)
    const after = before === undefined ? null : currentUndoStep()
    if (inputs.some(input => input.reminders?.length)) desktop.remindersEdited()
    afterWrite(sender)
    return { tasks, undoSeq: after === before ? null : after ?? null }
  })
  registerWrite(IPC.taskUpdate, (payload) => {
    const edit = taskUpdateSchema.parse(payload)
    const task = updateTask(edit)
    if (edit.reminderEdits?.add.length) desktop.remindersEdited()
    return task
  })
  register(IPC.taskToggle, (payload, sender) => {
    const input = taskToggleSchema.parse(payload)
    const before = input.completed ? currentUndoStep() : undefined
    const task = atomic(() => toggleTask(input))
    // Capture before any asynchronous work (such as checking today's goal).
    // An already-completed task has no new history step.
    const after = before === undefined ? null : currentUndoStep()
    afterWrite(sender)
    return { ...task, undoSeq: after === before ? null : after ?? null }
  })
  registerUndoableWrite(IPC.taskDelete, (payload) => {
    const { id, expectedArchivedAt } = archiveItemSchema.parse(payload)
    return { id, removedIds: deleteTask(id, expectedArchivedAt ?? null) }
  })
  registerWrite(IPC.taskReorder, (payload) => reorderTasks(taskReorderSchema.parse(payload)))
  register(IPC.taskBulk, (payload, sender) => {
    const input = bulkTaskSchema.parse(payload)
    const before = currentUndoStep()
    const result = atomic(() => {
      if (input.action !== 'archive') return bulkTasks(input)
      const touched = withDescendants(input.ids)
      const { count } = archiveTasks(input.ids)
      return taskChanges(touched, count)
    })
    // Capture the exact step after the journal flush, before a second
    // window can write. Looking it up after IPC delivery can undo a later task.
    // A repeated action (e.g. completing an already completed task) can
    // return a nonzero count without writing a new undo step.
    const after = before === undefined || !result.count ? null : currentUndoStep()
    afterWrite(sender)
    return { ...result, undoSeq: after === before ? null : after ?? null }
  })
  registerWrite(IPC.taskMove, (payload) => moveTasks(moveTasksSchema.parse(payload)))
  registerWrite(IPC.taskDuplicate, (payload) =>
    duplicateTask(taskToggleSchema.pick({ id: true }).parse(payload).id)
  )
  register(IPC.taskPriorityReview, () => listPriorityReview())
  registerWrite(IPC.taskResetPriorities, (payload) =>
    resetPriorities(resetPrioritiesSchema.parse(payload).ids)
  )

  registerWrite(IPC.projectCreate, (payload) => createProject(projectCreateSchema.parse(payload)))
  registerWrite(IPC.projectUpdate, (payload) => updateProject(projectUpdateSchema.parse(payload)))
  register(IPC.projectExportCsv, (payload) => {
    const parsed = projectCsvExportSchema.parse(payload)
    return exportProjectCsv(parsed.id, parsed.relativeDates)
  })
  register(IPC.projectPickCsv, () => pickProjectCsv())
  register(IPC.templatesImportCsv, async (_, sender) => {
    const selected = await pickTemplateCsv()
    if (!selected) return null
    return writeWithUndo(sender, () => createTemplateFromImport(selected.name, selected.data))
  })
  registerWrite(IPC.projectApplyCsv, (payload) => applyProjectCsv(taskToggleSchema.pick({ id: true }).parse(payload).id))
  registerWrite(IPC.projectDuplicate, (payload) => duplicateProject(taskToggleSchema.pick({ id: true }).parse(payload).id))
  registerWrite(IPC.projectDelete, (payload) => {
    const parsed = taskToggleSchema.pick({ id: true }).parse(payload)
    deleteProject(parsed.id)
    return { id: parsed.id }
  })
  registerWrite(IPC.projectReorder, (payload) =>
    reorderProjects(projectReorderSchema.parse(payload))
  )

  registerWrite(IPC.sectionCreate, (payload) => createSection(sectionCreateSchema.parse(payload)))
  registerWrite(IPC.sectionUpdate, (payload) => updateSection(sectionUpdateSchema.parse(payload)))
  registerWrite(IPC.sectionDuplicate, (payload) => duplicateSection(taskToggleSchema.pick({ id: true }).parse(payload).id))
  register(IPC.sectionMove, (payload, sender) => {
    const parsed = sectionMoveSchema.parse(payload)
    const before = currentUndoStep()
    const section = moveSection(parsed.id, parsed.projectId, parsed.expectedProjectId)
    const after = before === undefined ? null : currentUndoStep()
    afterWrite(sender)
    return { section, undoSeq: after === before ? null : after ?? null }
  })
  registerWrite(IPC.sectionDelete, (payload) => {
    const parsed = taskToggleSchema.pick({ id: true }).parse(payload)
    deleteSection(parsed.id)
    return { id: parsed.id }
  })
  registerWrite(IPC.sectionReorder, (payload) =>
    reorderSections(sectionReorderSchema.parse(payload))
  )

  registerWrite(IPC.labelCreate, (payload) => createLabel(labelCreateSchema.parse(payload)))
  registerWrite(IPC.labelUpdate, (payload) => updateLabel(labelUpdateSchema.parse(payload)))
  registerWrite(IPC.labelDelete, (payload) => {
    const parsed = taskToggleSchema.pick({ id: true }).parse(payload)
    deleteLabel(parsed.id)
    return { id: parsed.id }
  })
  registerWrite(IPC.labelReorder, (payload) =>
    reorderLabels(labelReorderSchema.parse(payload))
  )

  registerWrite(IPC.filterDuplicate, (payload) => duplicateFilter(filterDuplicateSchema.parse(payload).id, mainT()))
  registerWrite(IPC.filterCreate, (payload) => createFilter(filterCreateSchema.parse(payload)))
  registerWrite(IPC.filterUpdate, (payload) => updateFilter(filterUpdateSchema.parse(payload)))
  registerWrite(IPC.filterReorder, (payload) =>
    reorderFilters(filterReorderSchema.parse(payload))
  )
  registerWrite(IPC.filterDelete, (payload) => {
    const parsed = taskToggleSchema.pick({ id: true }).parse(payload)
    deleteFilter(parsed.id)
    return { id: parsed.id }
  })

  register(IPC.settingsUpdate, (payload) => {
    const { patch, viewEdit } = settingsUpdateSchema.parse(payload)
    const settings = updateSettings(patch, viewEdit)
    if (patch.openAtLogin !== undefined || patch.startMinimized !== undefined) {
      desktop.applyLoginItem()
    }
    // The tray shows the sidebar's views and "Manter na bandeja" (E51g).
    desktop.dataChanged()
    if (patch.language !== undefined) desktop.languageChanged()
    const checkNow = patch.autoBackup !== undefined || patch.backupFolder !== undefined
    if (checkNow) runAutoBackup()
    if (checkNow || patch.backupIntervalHours !== undefined || patch.backupKeep !== undefined) {
      startAutoBackup(checkNow)
    }
    return settings
  })

  register(IPC.commentsListForProject, (payload) =>
    listProjectComments(z.object({ projectId: z.string().min(1).max(100).nullable() }).parse(payload).projectId)
  )
  register(IPC.commentsList, (payload) =>
    listComments(taskToggleSchema.pick({ id: true }).parse(payload).id)
  )
  registerWrite(IPC.commentsCreate, (payload) =>
    createComment(commentCreateSchema.parse(payload))
  )
  registerUndoableWrite(IPC.commentsDelete, (payload) => {
    const { id, expected } = commentDeleteSchema.parse(payload)
    deleteComment(id, expected)
    return { id }
  })
  registerWrite(IPC.commentsUpdate, (payload) => updateComment(commentUpdateSchema.parse(payload)))

  register(IPC.attachmentsPickFiles, () => pickAttachmentFiles())
  register(IPC.attachmentsStagePaths, (payload) => stagePaths(stagePathsSchema.parse(payload).paths))
  register(IPC.attachmentsStageImage, (payload) => {
    const parsed = stageImageSchema.parse(payload)
    return stageBytes(parsed.bytes, parsed.mimeType, join(app.getPath('temp'), 'reado-paste'))
  })
  registerWrite(IPC.taskCreateWithAttachments, (payload) => {
    const parsed = taskCreateWithAttachmentsSchema.parse(payload)
    const task = createTaskWithAttachments(parsed.input, parsed.attachments)
    if (parsed.input.reminders?.length) desktop.remindersEdited()
    return task
  })
  register(IPC.attachmentsOpen, (payload) => {
    const parsed = taskToggleSchema.pick({ id: true }).parse(payload)
    return openAttachment(parsed.id)
  })
  register(IPC.attachmentsPreview, (payload) =>
    previewAttachment(taskToggleSchema.pick({ id: true }).parse(payload).id)
  )
  register(IPC.attachmentsSaveAs, (payload) =>
    saveAttachmentAs(taskToggleSchema.pick({ id: true }).parse(payload).id)
  )

  register(IPC.templatesList, () => listTemplates())
  registerWrite(IPC.templatesCreateFromProject, (payload) =>
    createTemplateFromProject(templateCreateFromProjectSchema.parse(payload))
  )
  registerWrite(IPC.templatesCreateProject, (payload) =>
    createProjectFromTemplate(templateCreateProjectSchema.parse(payload))
  )
  registerUndoableWrite(IPC.templatesDelete, (payload) => {
    const { id } = taskToggleSchema.pick({ id: true }).parse(payload)
    deleteTemplate(id)
    return { id }
  })

  register(IPC.remindersList, (payload) =>
    listReminders(taskToggleSchema.pick({ id: true }).parse(payload).id)
  )
  registerWrite(IPC.remindersCreate, (payload) => {
    const reminder = createReminder(reminderCreateSchema.parse(payload))
    desktop.remindersEdited()
    return reminder
  })
  register(IPC.remindersTest, () => ({ shown: desktop.testReminder() }))
  registerWrite(IPC.remindersDelete, (payload) => {
    const parsed = taskToggleSchema.pick({ id: true }).parse(payload)
    deleteReminder(parsed.id)
    return { id: parsed.id }
  })

  register(IPC.desktopSetBadge, (payload) => {
    const count = Number((payload as { count?: unknown } | null)?.count ?? 0)
    const safe = Number.isFinite(count) && count > 0 ? Math.floor(count) : 0
    // The Windows overlay drawn by the renderer (E28a): a small PNG or nothing.
    const image = (payload as { image?: unknown } | null)?.image
    const overlay = typeof image === 'string' && image.length < 20_000 && image.startsWith('data:image/png;base64,') ? image : null
    desktop.setBadge(safe, overlay)
    return { count: safe }
  })
  register(IPC.desktopCopyText, (payload) => {
    clipboard.writeText(copyTextSchema.parse(payload).text)
    return { copied: true }
  })
  register(IPC.desktopShowMainWindow, () => {
    desktop.showMainWindow()
    return { shown: true }
  })
  register(IPC.desktopHideQuickAdd, () => {
    desktop.hideQuickAdd()
    return { hidden: true }
  })
  register(IPC.desktopQuickAddDone, () => {
    desktop.quickAddDone()
    return { done: true }
  })

  register(IPC.historyUndo, (payload, sender) => {
    const result = undo(historyUndoSchema.parse(payload ?? {}).expectedSeq)
    if (result.performed) desktop.dataChanged(sender)
    return result
  })
  register(IPC.historyRedo, (_, sender) => {
    const result = redo()
    if (result.performed) desktop.dataChanged(sender)
    return result
  })
  register(IPC.historyStatus, () => getHistoryStatus())
  register(IPC.focusReport, payload => focusReport(focusPeriodSchema.parse(payload)))
  register(IPC.focusRead, () => readFocus())
  register(IPC.focusChange, (payload) => {
    const result = changeFocus(focusCommandSchema.parse(payload))
    desktop.focusChanged(result)
    return result
  })
  register(IPC.productivityStats, () => productivityStats())
  register(IPC.activityList, (payload) => listActivity(activityQuerySchema.parse(payload ?? {})))
  register(IPC.activityExport, (payload) => exportActivity(activityExportSchema.parse(payload).markdown))
  register(IPC.completionsList, (payload) => listCompletions(completionsListSchema.parse(payload ?? {})))
  register(IPC.searchComments, (payload) => searchComments(searchCommentsSchema.parse(payload).query))

  register(IPC.archiveList, () => listArchive())
  registerUndoableWrite(IPC.archiveTasks, (payload) => archiveTasks(archiveTasksSchema.parse(payload).ids))
  registerWrite(IPC.archiveRestoreTasks, (payload) => {
    const { ids, expectedArchivedAt } = archiveRestoreTasksSchema.parse(payload)
    return restoreArchivedTasks(ids, expectedArchivedAt)
  })
  registerWrite(IPC.archiveProject, (payload) => {
    const parsed = taskToggleSchema.pick({ id: true }).parse(payload)
    return archiveProject(parsed.id)
  })
  registerWrite(IPC.archiveRestoreProject, (payload) => {
    const { id, expectedArchivedAt } = archiveItemSchema.parse(payload)
    return restoreArchivedProject(id, expectedArchivedAt)
  })
  registerUndoableWrite(IPC.archiveSection, (payload) => archiveSection(taskToggleSchema.pick({ id: true }).parse(payload).id))
  registerUndoableWrite(IPC.archiveRestoreSection, (payload) => {
    const { id, expectedArchivedAt } = archiveItemSchema.parse(payload)
    return restoreArchivedSection(id, expectedArchivedAt)
  })

  register(IPC.todoistImport, async (_, sender) => {
    const result = await pickAndImportTodoist()
    if (result) desktop.dataChanged(sender)
    return result
  })
  register(IPC.desktopQuickAddShortcut, () => ({ accelerator: desktop.quickAddShortcut() }))
  register(IPC.desktopShortcuts, () => desktop.shortcuts())
  register(IPC.desktopSetShortcut, payload => {
    const { kind, accelerator } = setShortcutSchema.parse(payload)
    const result = desktop.setShortcut(kind, accelerator)
    // The sender receives the registered accelerator, which may be the
    // fallback. Refresh its saved preference as well as the other windows.
    if (!result.errors[kind]) desktop.dataChanged()
    return result
  })
  register(IPC.desktopPauseShortcuts, (payload, sender) => {
    const { paused } = pauseShortcutsSchema.parse(payload)
    return { paused: desktop.pauseShortcuts(paused, sender) }
  })
  function checkBackupFolder(expectedFolder: unknown): void {
    // Only the saved folder is used for IO. A late click cannot target
    // another folder if the preference changed in a different window.
    if (!expectedFolder || expectedFolder !== getSettings().backupFolder) {
      throw new AppError('backup.changedFolder', mainT()('preferences.backups.changedFolder'))
    }
  }
  register(IPC.backupRunNow, expectedFolder => {
    checkBackupFolder(expectedFolder)
    const result = runAutoBackup({ force: true })
    if (result.status === 'failed') throw backupWriteError(result.issue)
    if (result.status !== 'written' || !result.path) throw backupWriteError({ kind: 'writeFailed' })
    return { path: result.path, omittedAttachments: result.omittedAttachments }
  })
  register(IPC.backupListAutomatic, automaticBackupState)
  register(IPC.backupShowFile, (payload) => {
    const { name, expectedFolder } = backupFileSchema.parse(payload)
    checkBackupFolder(expectedFolder)
    // Use only paths obtained by scanning the current preference in main.
    const file = listAutomaticBackups().find((item) => item.name === name)
    if (file) {
      try {
        desktop.showBackupFile(file.path)
        return { shown: true }
      } catch {
        // Do not expose the native error or path.
      }
    }
    throw new AppError('backup.unavailable', mainT()('preferences.backups.unavailable'))
  })
  register(IPC.desktopOpenWindow, (payload) => {
    // A deep link path only (task/<id>, project/<id>, activity, …), plan E70.
    const { target } = z.object({ target: z.string().regex(/^[\w-]+(\/[\w-]{1,100})?$/).max(120) }).parse(payload)
    desktop.openWindow(target)
    return { opened: true }
  })
  register(IPC.desktopOpenLogs, async () => {
    const error = await desktop.openLogs()
    if (error) throw new Error(error)
    return { opened: true }
  })

  register(IPC.updatesStatus, () => getUpdateStatus())
  register(IPC.updatesCheck, () => checkForUpdates())
  register(IPC.updatesDownload, () => downloadUpdate())
  register(IPC.updatesInstall, () => installUpdate())
  register(IPC.updatesOpenRelease, () => openLatestRelease())

  register(IPC.backupExport, async () => {
    try {
      return await exportBackup()
    } catch (error) {
      if (isAppError(error)) throw error
      throw backupWriteError({ kind: 'writeFailed' })
    }
  })
  register(IPC.backupChooseFolder, async () => {
    try {
      const result = await dialog.showOpenDialog({
        title: mainT()('system.dialogs.chooseBackupFolder'),
        properties: ['openDirectory', 'createDirectory']
      })
      if (result.canceled || result.filePaths.length === 0) return { path: null }
      return { path: result.filePaths[0] }
    } catch {
      throw new AppError('backup.folderUnavailable', mainT()('preferences.backups.folderUnavailable'))
    }
  })
  register(IPC.backupPreview, (mode, sender) => selectRecovery(sender, mode))
  register(IPC.backupCancel, (id, sender) => cancelRecovery(sender, id))
  register(IPC.backupApply, (key, sender) => {
    const result = confirmRecovery(sender, key)
    desktop.backupImported()
    return result
  })
}
