import type { Translator } from '@shared/i18n'
import type { SidebarView } from '@shared/types'
import type { MenuItemConstructorOptions } from 'electron'

/**
 * The tray menu (plan E51g), as the original's: open, add a task, the tasks
 * of today (overdue first), the views shown in the sidebar, favorites,
 * preferences, "Manter na bandeja" and quit. Pure (Electron types only).
 */
export interface TrayTask {
  id: string
  content: string
  priority: 1 | 2 | 3 | 4
}

export interface TrayInput {
  t: Translator
  version: string
  overdue: TrayTask[]
  today: TrayTask[]
  sidebarHidden: SidebarView[]
  favorites: Array<{ kind: 'project' | 'label' | 'filter'; id: string; name: string }>
  stayInTray: boolean
  /** The accelerators in effect, shown next to the items (plan E27a). */
  showAppAccelerator?: string | null
  quickAddAccelerator?: string | null
  actions: {
    open: () => void
    quickAdd: () => void
    openTask: (id: string) => void
    navigate: (view: 'inbox' | 'today' | 'upcoming' | 'completed') => void
    openFavorite: (kind: 'project' | 'label' | 'filter', id: string) => void
    preferences: () => void
    toggleStayInTray: () => void
    quit: () => void
  }
  /** The image of a priority (built by the caller; Electron's NativeImage). */
  icon: (priority: 1 | 2 | 3 | 4) => MenuItemConstructorOptions['icon']
}

const MAX_TASKS = 10
const TITLE_LIMIT = 50

/** As the original: up to 50 characters, cut at a word, with "…". */
export function trayTaskTitle(content: string): string {
  const text = content.replace(/\s+/g, ' ').trim()
  if (text.length <= TITLE_LIMIT) return text
  const head = text.slice(0, TITLE_LIMIT - 1)
  const space = head.lastIndexOf(' ')
  return `${space > 0 ? head.slice(0, space) : head}…`
}

export function buildTrayTemplate(input: TrayInput): MenuItemConstructorOptions[] {
  const { t, actions } = input
  const separator: MenuItemConstructorOptions = { type: 'separator' }
  const items: MenuItemConstructorOptions[] = [
    { label: t('tray.open'), click: actions.open, accelerator: input.showAppAccelerator ?? undefined, registerAccelerator: false },
    { label: t('tray.quickAdd'), click: actions.quickAdd, accelerator: input.quickAddAccelerator ?? undefined, registerAccelerator: false }
  ]

  // Today's tasks, overdue first (at most 10, then "Ver todas").
  let room = MAX_TASKS
  const taskItems: MenuItemConstructorOptions[] = []
  for (const [title, tasks] of [
    [t('tray.overdue'), input.overdue],
    [t('tray.today'), input.today]
  ] as const) {
    if (tasks.length === 0 || room === 0) continue
    taskItems.push({ label: title, enabled: false })
    for (const task of tasks.slice(0, room)) {
      taskItems.push({ label: trayTaskTitle(task.content), icon: input.icon(task.priority), click: () => actions.openTask(task.id) })
    }
    room -= Math.min(room, tasks.length)
  }
  const total = input.overdue.length + input.today.length
  if (total > MAX_TASKS) taskItems.push({ label: t('tray.seeAll', { count: total }), click: () => actions.navigate('today') })
  if (taskItems.length > 0) items.push(separator, ...taskItems)

  // The views the sidebar shows (plan E50d), as the original's tray.
  const views = (['inbox', 'today', 'upcoming'] as const).filter((view) => !input.sidebarHidden.includes(view))
  items.push(
    separator,
    ...views.map((view) => ({ label: t(`sidebar.${view}`), click: () => actions.navigate(view) })),
    { label: t('tray.completed'), click: () => actions.navigate('completed') },
    separator,
    {
      label: t('tray.favorites'),
      submenu:
        input.favorites.length > 0
          ? input.favorites.map((favorite) => ({
              label: favorite.name,
              click: () => actions.openFavorite(favorite.kind, favorite.id)
            }))
          : [{ label: t('tray.noFavorites'), enabled: false }]
    },
    separator,
    { label: t('tray.preferences'), click: actions.preferences },
    { label: t('tray.stayInTray'), type: 'checkbox', checked: input.stayInTray, click: actions.toggleStayInTray },
    separator,
    { label: t('tray.quit'), click: actions.quit }
  )
  return items
}

/**
 * A small disc in one color, as a BGRA bitmap for nativeImage.createFromBitmap
 * (the main process has no canvas); ReaDo's own, not the original's images.
 */
export function priorityDotBitmap(size: number, [red, green, blue]: [number, number, number]): Buffer {
  const bitmap = Buffer.alloc(size * size * 4)
  const center = (size - 1) / 2
  const radius = size * 0.32
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const distance = Math.hypot(x - center, y - center)
      // Soft edge: one pixel of anti-aliasing.
      const alpha = Math.max(0, Math.min(1, radius + 0.5 - distance))
      const offset = (y * size + x) * 4
      bitmap[offset] = blue
      bitmap[offset + 1] = green
      bitmap[offset + 2] = red
      bitmap[offset + 3] = Math.round(alpha * 255)
    }
  }
  return bitmap
}
