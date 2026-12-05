import { app, dialog, ipcMain } from 'electron'
import { EVENTS, IPC } from '@shared/ipc'
import { getSnapshot } from '../db/snapshot'
import { exportBackup, importBackup, mergeBackup } from '../db/backup'
import { runAutoBackup } from '../auto-backup'
import {
  archiveProject,
  archiveTasks,
  listArchive,
  restoreArchivedProject,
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
import {
  createComment,
  deleteComment,
  listComments
} from '../db/comments'
import {
  openAttachment,
  pickAttachmentFiles
} from '../db/attachments'
import {
  createFilter,
  deleteFilter,
  updateFilter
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
  reorderSections,
  updateSection
} from '../db/sections'
import { updateSettings } from '../db/settings'
import {
  createProjectFromTemplate,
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
  createTask,
  deleteTask,
  reorderTasks,
  toggleTask,
  updateTask
} from '../db/tasks'
import {
  archiveTasksSchema,
  bulkTaskSchema,
  commentCreateSchema,
  filterCreateSchema,
  filterUpdateSchema,
  labelCreateSchema,
  labelReorderSchema,
  labelUpdateSchema,
  projectCreateSchema,
  projectReorderSchema,
  projectUpdateSchema,
  sectionCreateSchema,
  sectionReorderSchema,
  sectionUpdateSchema,
  reminderCreateSchema,
  settingsUpdateSchema,
  taskCreateSchema,
  taskReorderSchema,
  taskToggleSchema,
  taskUpdateSchema,
  templateCreateFromProjectSchema,
  templateCreateProjectSchema
} from './validation'

export interface DesktopActions {
  setBadge: (count: number) => void
  showMainWindow: () => void
  hideQuickAdd: () => void
  quickAddDone: () => void
  backupImported: () => void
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

function register(
  channel: string,
  handler: (payload: unknown) => unknown | Promise<unknown>
): void {
  ipcMain.removeHandler(channel)
  ipcMain.handle(channel, async (event, payload: unknown) => {
    try {
      const data = await handler(payload)
      notifyHistoryStatus(event.sender)
      return { ok: true, data }
    } catch (error) {
      const message =
        error instanceof Error && error.message
          ? error.message
          : 'Não foi possível concluir a operação'
      return { ok: false, error: message }
    }
  })
}

export function registerIpcHandlers(desktop: DesktopActions): void {
  register(IPC.bootstrap, () => getSnapshot())

  register(IPC.taskCreate, (payload) => createTask(taskCreateSchema.parse(payload)))
  register(IPC.taskUpdate, (payload) => updateTask(taskUpdateSchema.parse(payload)))
  register(IPC.taskToggle, (payload) => toggleTask(taskToggleSchema.parse(payload)))
  register(IPC.taskDelete, (payload) => {
    const parsed = taskToggleSchema.pick({ id: true }).parse(payload)
    deleteTask(parsed.id)
    return { id: parsed.id }
  })
  register(IPC.taskReorder, (payload) => reorderTasks(taskReorderSchema.parse(payload)))
  register(IPC.taskBulk, (payload) => {
    const input = bulkTaskSchema.parse(payload)
    if (input.action === 'archive') return archiveTasks(input.ids)
    return bulkTasks(input)
  })

  register(IPC.projectCreate, (payload) => createProject(projectCreateSchema.parse(payload)))
  register(IPC.projectUpdate, (payload) => updateProject(projectUpdateSchema.parse(payload)))
  register(IPC.projectDelete, (payload) => {
    const parsed = taskToggleSchema.pick({ id: true }).parse(payload)
    deleteProject(parsed.id)
    return { id: parsed.id }
  })
  register(IPC.projectReorder, (payload) =>
    reorderProjects(projectReorderSchema.parse(payload))
  )

  register(IPC.sectionCreate, (payload) => createSection(sectionCreateSchema.parse(payload)))
  register(IPC.sectionUpdate, (payload) => updateSection(sectionUpdateSchema.parse(payload)))
  register(IPC.sectionDelete, (payload) => {
    const parsed = taskToggleSchema.pick({ id: true }).parse(payload)
    deleteSection(parsed.id)
    return { id: parsed.id }
  })
  register(IPC.sectionReorder, (payload) =>
    reorderSections(sectionReorderSchema.parse(payload))
  )

  register(IPC.labelCreate, (payload) => createLabel(labelCreateSchema.parse(payload)))
  register(IPC.labelUpdate, (payload) => updateLabel(labelUpdateSchema.parse(payload)))
  register(IPC.labelDelete, (payload) => {
    const parsed = taskToggleSchema.pick({ id: true }).parse(payload)
    deleteLabel(parsed.id)
    return { id: parsed.id }
  })
  register(IPC.labelReorder, (payload) =>
    reorderLabels(labelReorderSchema.parse(payload))
  )

  register(IPC.filterCreate, (payload) => createFilter(filterCreateSchema.parse(payload)))
  register(IPC.filterUpdate, (payload) => updateFilter(filterUpdateSchema.parse(payload)))
  register(IPC.filterDelete, (payload) => {
    const parsed = taskToggleSchema.pick({ id: true }).parse(payload)
    deleteFilter(parsed.id)
    return { id: parsed.id }
  })

  register(IPC.settingsUpdate, (payload) => {
    const patch = settingsUpdateSchema.parse(payload).patch
    const settings = updateSettings(patch)
    if (patch.openAtLogin !== undefined) {
      app.setLoginItemSettings({ openAtLogin: settings.openAtLogin })
    }
    if (patch.autoBackup !== undefined || patch.backupFolder !== undefined) {
      runAutoBackup()
    }
    return settings
  })

  register(IPC.commentsList, (payload) =>
    listComments(taskToggleSchema.pick({ id: true }).parse(payload).id)
  )
  register(IPC.commentsCreate, (payload) =>
    createComment(commentCreateSchema.parse(payload))
  )
  register(IPC.commentsDelete, (payload) => {
    const parsed = taskToggleSchema.pick({ id: true }).parse(payload)
    deleteComment(parsed.id)
    return { id: parsed.id }
  })

  register(IPC.attachmentsPickFiles, () => pickAttachmentFiles())
  register(IPC.attachmentsOpen, (payload) => {
    const parsed = taskToggleSchema.pick({ id: true }).parse(payload)
    return openAttachment(parsed.id)
  })

  register(IPC.templatesList, () => listTemplates())
  register(IPC.templatesCreateFromProject, (payload) =>
    createTemplateFromProject(templateCreateFromProjectSchema.parse(payload))
  )
  register(IPC.templatesCreateProject, (payload) =>
    createProjectFromTemplate(templateCreateProjectSchema.parse(payload))
  )
  register(IPC.templatesDelete, (payload) => {
    const parsed = taskToggleSchema.pick({ id: true }).parse(payload)
    deleteTemplate(parsed.id)
    return { id: parsed.id }
  })

  register(IPC.remindersList, (payload) =>
    listReminders(taskToggleSchema.pick({ id: true }).parse(payload).id)
  )
  register(IPC.remindersCreate, (payload) =>
    createReminder(reminderCreateSchema.parse(payload))
  )
  register(IPC.remindersDelete, (payload) => {
    const parsed = taskToggleSchema.pick({ id: true }).parse(payload)
    deleteReminder(parsed.id)
    return { id: parsed.id }
  })

  register(IPC.desktopSetBadge, (payload) => {
    const count = Number((payload as { count?: unknown } | null)?.count ?? 0)
    const safe = Number.isFinite(count) && count > 0 ? Math.floor(count) : 0
    desktop.setBadge(safe)
    return { count: safe }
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

  register(IPC.historyUndo, () => undo())
  register(IPC.historyRedo, () => redo())
  register(IPC.historyStatus, () => getHistoryStatus())

  register(IPC.archiveList, () => listArchive())
  register(IPC.archiveTasks, (payload) => archiveTasks(archiveTasksSchema.parse(payload).ids))
  register(IPC.archiveRestoreTasks, (payload) =>
    restoreArchivedTasks(archiveTasksSchema.parse(payload).ids)
  )
  register(IPC.archiveProject, (payload) => {
    const parsed = taskToggleSchema.pick({ id: true }).parse(payload)
    return archiveProject(parsed.id)
  })
  register(IPC.archiveRestoreProject, (payload) => {
    const parsed = taskToggleSchema.pick({ id: true }).parse(payload)
    return restoreArchivedProject(parsed.id)
  })

  register(IPC.todoistImport, () => pickAndImportTodoist())

  register(IPC.updatesStatus, () => getUpdateStatus())
  register(IPC.updatesCheck, () => checkForUpdates())
  register(IPC.updatesDownload, () => downloadUpdate())
  register(IPC.updatesInstall, () => installUpdate())
  register(IPC.updatesOpenRelease, () => openLatestRelease())

  register(IPC.backupExport, () => exportBackup())
  register(IPC.backupChooseFolder, async () => {
    const result = await dialog.showOpenDialog({
      title: 'Escolher pasta para backup automático',
      properties: ['openDirectory', 'createDirectory']
    })
    if (result.canceled || result.filePaths.length === 0) return { path: null }
    return { path: result.filePaths[0] }
  })
  register(IPC.backupImport, async () => {
    const result = await importBackup()
    if (result.imported) desktop.backupImported()
    return result
  })
  register(IPC.backupMerge, async () => {
    const result = await mergeBackup()
    if (result.imported) desktop.backupImported()
    return result
  })
}
