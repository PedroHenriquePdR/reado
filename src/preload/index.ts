import type { DeepLinkTarget, QuickAddPrefill } from '../shared/deeplink'
import { contextBridge, ipcRenderer, webUtils } from 'electron'
import type { DesktopApi, GlobalShortcutStatus, HistoryStatus, PickedFile } from '@shared/api'
import { EVENTS, IPC } from '@shared/ipc'
import type { FocusStatus } from '@shared/focus'
import type { UpdateStatus } from '@shared/types'
import type { BackupIssue } from '@shared/backup'

function invoke<T>(channel: string, payload?: unknown): Promise<T> {
  return ipcRenderer.invoke(channel, payload) as Promise<T>
}

const api: DesktopApi = {
  bootstrap: (legacyCollapsed) => invoke(IPC.bootstrap, legacyCollapsed),
  tasks: {
    create: (input) => invoke(IPC.taskCreate, input),
    createMany: (inputs) => invoke(IPC.taskCreateMany, { inputs }),
    createWithAttachments: (input, attachments) => invoke(IPC.taskCreateWithAttachments, { input, attachments }),
    update: (input) => invoke(IPC.taskUpdate, input),
    toggle: (input) => invoke(IPC.taskToggle, input),
    collapse: (input) => invoke(IPC.taskCollapse, input),
    delete: (id, expectedArchivedAt) => invoke(IPC.taskDelete, { id, expectedArchivedAt }),
    reorder: (input) => invoke(IPC.taskReorder, input),
    move: (input) => invoke(IPC.taskMove, input),
    duplicate: (id) => invoke(IPC.taskDuplicate, { id }),
    bulk: (input) => invoke(IPC.taskBulk, input),
    priorityReview: () => invoke(IPC.taskPriorityReview),
    resetPriorities: (input) => invoke(IPC.taskResetPriorities, input)
  },
  projects: {
    create: (input) => invoke(IPC.projectCreate, input),
    update: (input) => invoke(IPC.projectUpdate, input),
    delete: (id) => invoke(IPC.projectDelete, { id }),
    reorder: (input) => invoke(IPC.projectReorder, input),
    duplicate: (id) => invoke(IPC.projectDuplicate, { id }),
    exportCsv: (id, relativeDates) => invoke(IPC.projectExportCsv, { id, relativeDates }),
    pickCsv: () => invoke(IPC.projectPickCsv),
    applyCsv: (id) => invoke(IPC.projectApplyCsv, { id })
  },
  sections: {
    create: (input) => invoke(IPC.sectionCreate, input),
    update: (input) => invoke(IPC.sectionUpdate, input),
    delete: (id) => invoke(IPC.sectionDelete, { id }),
    reorder: (input) => invoke(IPC.sectionReorder, input),
    move: (id, projectId, expectedProjectId) => invoke(IPC.sectionMove, { id, projectId, expectedProjectId }),
    duplicate: (id) => invoke(IPC.sectionDuplicate, { id })
  },
  labels: {
    create: (input) => invoke(IPC.labelCreate, input),
    update: (input) => invoke(IPC.labelUpdate, input),
    delete: (id) => invoke(IPC.labelDelete, { id }),
    reorder: (input) => invoke(IPC.labelReorder, input)
  },
  filters: {
    create: (input) => invoke(IPC.filterCreate, input),
    duplicate: (id) => invoke(IPC.filterDuplicate, { id }),
    update: (input) => invoke(IPC.filterUpdate, input),
    delete: (id) => invoke(IPC.filterDelete, { id }),
    reorder: (input) => invoke(IPC.filterReorder, input)
  },
  settings: {
    update: (input) => invoke(IPC.settingsUpdate, input)
  },
  comments: {
    list: (taskId) => invoke(IPC.commentsList, { id: taskId }),
    listForProject: (projectId) => invoke(IPC.commentsListForProject, { projectId }),
    create: (input) => invoke(IPC.commentsCreate, input),
    delete: (id, expected) => invoke(IPC.commentsDelete, { id, expected }),
    update: (input) => invoke(IPC.commentsUpdate, input)
  },
  attachments: {
    pickFiles: () => invoke(IPC.attachmentsPickFiles),
    // Paths come from real File objects only: a File made by the page has none (E30d, E19b).
    stageFiles: (files) =>
      invoke(IPC.attachmentsStagePaths, {
        paths: files.map((file) => webUtils.getPathForFile(file)).filter((path) => path.length > 0)
      }),
    stageImage: async (image) =>
      invoke(IPC.attachmentsStageImage, { bytes: new Uint8Array(await image.arrayBuffer()), mimeType: image.type }),
    open: (id) => invoke(IPC.attachmentsOpen, { id }),
    preview: (id) => invoke(IPC.attachmentsPreview, { id }),
    saveAs: (id) => invoke(IPC.attachmentsSaveAs, { id })
  },
  templates: {
    list: () => invoke(IPC.templatesList),
    createFromProject: (input) => invoke(IPC.templatesCreateFromProject, input),
    createProject: (input) => invoke(IPC.templatesCreateProject, input),
    delete: (id) => invoke(IPC.templatesDelete, { id }),
    importCsv: () => invoke(IPC.templatesImportCsv)
  },
  reminders: {
    list: (taskId) => invoke(IPC.remindersList, { id: taskId }),
    create: (input) => invoke(IPC.remindersCreate, input),
    delete: (id) => invoke(IPC.remindersDelete, { id }),
    test: () => invoke(IPC.remindersTest)
  },
  desktop: {
    setBadge: (count, image) => invoke(IPC.desktopSetBadge, { count, image }),
    copyText: (text) => invoke(IPC.desktopCopyText, { text }),
    showMainWindow: () => invoke(IPC.desktopShowMainWindow),
    hideQuickAdd: () => invoke(IPC.desktopHideQuickAdd),
    quickAddDone: () => invoke(IPC.desktopQuickAddDone),
    quickAddShortcut: () => invoke(IPC.desktopQuickAddShortcut),
    shortcuts: () => invoke(IPC.desktopShortcuts),
    setShortcut: (kind: 'quickAdd' | 'showApp', accelerator: string | null) => invoke(IPC.desktopSetShortcut, { kind, accelerator }),
    pauseShortcuts: (paused: boolean) => invoke(IPC.desktopPauseShortcuts, { paused }),
    onShortcutsChanged: (callback) => {
      const listener = (_event: Electron.IpcRendererEvent, status: GlobalShortcutStatus) => callback(status)
      ipcRenderer.on(EVENTS.shortcutsChanged, listener)
      return () => ipcRenderer.removeListener(EVENTS.shortcutsChanged, listener)
    },
    onCancelShortcutRecording: (callback) => {
      const listener = (): void => callback()
      ipcRenderer.on(EVENTS.cancelShortcutRecording, listener)
      return () => ipcRenderer.removeListener(EVENTS.cancelShortcutRecording, listener)
    },
    backupNow: (expectedFolder) => invoke(IPC.backupRunNow, expectedFolder),
    listAutomaticBackups: () => invoke(IPC.backupListAutomatic),
    onBackupChanged: (callback) => {
      const listener = (_event: Electron.IpcRendererEvent, issue: BackupIssue | null): void => callback(issue)
      ipcRenderer.on(EVENTS.backupChanged, listener)
      return () => ipcRenderer.removeListener(EVENTS.backupChanged, listener)
    },
    showBackupFile: (name, expectedFolder) => invoke(IPC.backupShowFile, { name, expectedFolder }),
    openLogs: () => invoke(IPC.desktopOpenLogs),
    openWindow: (target: string) => invoke(IPC.desktopOpenWindow, { target }),
    exportBackup: () => invoke(IPC.backupExport),
    backupPreview: mode => invoke(IPC.backupPreview, mode),
    backupApply: key => invoke(IPC.backupApply, key),
    backupCancel: id => invoke(IPC.backupCancel, id),
    chooseBackupFolder: () => invoke(IPC.backupChooseFolder)
  },
  history: {
    undo: (input) => invoke(IPC.historyUndo, input),
    redo: () => invoke(IPC.historyRedo),
    status: () => invoke(IPC.historyStatus)
  },
  search: {
    comments: (query) => invoke(IPC.searchComments, { query })
  },
  activity: {
    list: (query) => invoke(IPC.activityList, query),
    export: (markdown) => invoke(IPC.activityExport, { markdown })
  },
  focus: {
    read: () => invoke(IPC.focusRead),
    report: period => invoke(IPC.focusReport, period),
    change: (input) => invoke(IPC.focusChange, input),
    onChanged: (callback) => {
      const listener = (_event: Electron.IpcRendererEvent, status: FocusStatus) => callback(status)
      ipcRenderer.on(EVENTS.focusChanged, listener)
      return () => ipcRenderer.removeListener(EVENTS.focusChanged, listener)
    }
  },
  productivity: {
    stats: () => invoke(IPC.productivityStats),
    completions: (input) => invoke(IPC.completionsList, input)
  },
  archive: {
    list: () => invoke(IPC.archiveList),
    archiveTasks: (input) => invoke(IPC.archiveTasks, input),
    restoreTasks: (input) => invoke(IPC.archiveRestoreTasks, input),
    archiveProject: (id) => invoke(IPC.archiveProject, { id }),
    restoreProject: (id, expectedArchivedAt) => invoke(IPC.archiveRestoreProject, { id, expectedArchivedAt }),
    archiveSection: (id) => invoke(IPC.archiveSection, { id }),
    restoreSection: (id, expectedArchivedAt) => invoke(IPC.archiveRestoreSection, { id, expectedArchivedAt })
  },
  todoistImport: () => invoke(IPC.todoistImport),
  updates: {
    status: () => invoke(IPC.updatesStatus),
    check: () => invoke(IPC.updatesCheck),
    download: () => invoke(IPC.updatesDownload),
    install: () => invoke(IPC.updatesInstall),
    openRelease: () => invoke(IPC.updatesOpenRelease),
    onStatus: (callback) => {
      const listener = (_event: Electron.IpcRendererEvent, status: UpdateStatus) =>
        callback(status)
      ipcRenderer.on(EVENTS.updateStatus, listener)
      return () => ipcRenderer.removeListener(EVENTS.updateStatus, listener)
    }
  },
  onNavigate: (callback) => {
    const listener = (_event: Electron.IpcRendererEvent, view: DeepLinkTarget) =>
      callback(view)
    ipcRenderer.on(EVENTS.navigate, listener)
    return () => ipcRenderer.removeListener(EVENTS.navigate, listener)
  },
  onOpenSearch: (callback) => {
    const listener = (_event: Electron.IpcRendererEvent, query: string): void => callback(query)
    ipcRenderer.on(EVENTS.openSearch, listener)
    return () => ipcRenderer.removeListener(EVENTS.openSearch, listener)
  },
  onOpenQuickAdd: (callback) => {
    const listener = (_event: Electron.IpcRendererEvent, prefill: QuickAddPrefill): void => callback(prefill)
    ipcRenderer.on(EVENTS.openQuickAdd, listener)
    return () => ipcRenderer.removeListener(EVENTS.openQuickAdd, listener)
  },
  onViewHistory: (callback) => {
    const listener = (_event: Electron.IpcRendererEvent, direction: 'back' | 'forward'): void => callback(direction)
    ipcRenderer.on(EVENTS.viewHistory, listener)
    return () => ipcRenderer.removeListener(EVENTS.viewHistory, listener)
  },
  onOpenShortcutsHelp: (callback) => {
    const listener = (): void => callback()
    ipcRenderer.on(EVENTS.openShortcutsHelp, listener)
    return () => ipcRenderer.removeListener(EVENTS.openShortcutsHelp, listener)
  },
  onDeepLinkInvalid: (callback) => {
    const listener = (): void => callback()
    ipcRenderer.on(EVENTS.deepLinkInvalid, listener)
    return () => ipcRenderer.removeListener(EVENTS.deepLinkInvalid, listener)
  },
  onOpenFiles: (callback) => {
    const listener = (_event: Electron.IpcRendererEvent, files: PickedFile[]): void => callback(files)
    ipcRenderer.on(EVENTS.openFiles, listener)
    return () => ipcRenderer.removeListener(EVENTS.openFiles, listener)
  },
  onOpenPreferences: (callback) => {
    const listener = () => callback()
    ipcRenderer.on(EVENTS.openPreferences, listener)
    return () => ipcRenderer.removeListener(EVENTS.openPreferences, listener)
  },
  onRemindersChanged: (callback) => {
    const listener = (_event: Electron.IpcRendererEvent, taskIds: string[]): void => callback(taskIds)
    ipcRenderer.on(EVENTS.remindersChanged, listener)
    return () => ipcRenderer.removeListener(EVENTS.remindersChanged, listener)
  },
  onTasksChanged: (callback) => {
    const listener = () => callback()
    ipcRenderer.on(EVENTS.tasksChanged, listener)
    return () => ipcRenderer.removeListener(EVENTS.tasksChanged, listener)
  },
  onHistoryChanged: (callback) => {
    const listener = (_event: Electron.IpcRendererEvent, status: HistoryStatus) =>
      callback(status)
    ipcRenderer.on(EVENTS.historyChanged, listener)
    return () => ipcRenderer.removeListener(EVENTS.historyChanged, listener)
  }
}

if (process.contextIsolated) {
  contextBridge.exposeInMainWorld('rea', api)
} else {
  // Fallback only for environments where context isolation is disabled.
  ;(globalThis as unknown as { rea: DesktopApi }).rea = api
}
