import { createTranslator, type Language } from '@shared/i18n'
import type { SidebarView } from '@shared/types'
import type { Menu, MenuItemConstructorOptions } from 'electron'

/**
 * The tray menu (plan E51g), as the original's: open, add a task, the tasks
 * of today (overdue first), the views shown in the sidebar, favorites,
 * preferences, "Manter na bandeja" and quit. Pure (Electron types only).
 */
interface TrayTask {
  id: string
  content: string
  priority: number
}

export interface TrayInput {
  language: Language
  overdue: TrayTask[]
  today: TrayTask[]
  sidebarHidden: SidebarView[]
  favorites: Array<{ kind: 'project' | 'label' | 'filter'; id: string; name: string }>
  stayInTray: boolean
  showAppAccelerator?: string | null
  quickAddAccelerator?: string | null
}

export interface TrayActions {
  open: () => void
  quickAdd: () => void
  openTask: (id: string) => void
  navigate: (view: 'inbox' | 'today' | 'upcoming' | 'completed') => void
  openFavorite: (kind: 'project' | 'label' | 'filter', id: string) => void
  preferences: () => void
  toggleStayInTray: () => void
  quit: () => void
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

// Native menus may outlive the refresh that installed them. Keep the full
// task lists out of click handlers, even if V8 shares a closure's context.
// Include IDs as well as labels: a new task can have the same visible title.
export function trayMenuState(input: TrayInput) {
  const visible = (tasks: TrayTask[], room: number) => tasks.slice(0, room).map(({ id, content, priority }) => ({
    id,
    title: trayTaskTitle(content),
    priority: (priority >= 1 && priority <= 4 ? priority : 4) as 1 | 2 | 3 | 4
  }))
  const overdue = visible(input.overdue, MAX_TASKS)
  const views = (['inbox', 'today', 'upcoming'] as const).filter(view => !input.sidebarHidden.includes(view))
  return {
    language: input.language,
    overdue,
    today: visible(input.today, MAX_TASKS - overdue.length),
    total: input.overdue.length + input.today.length,
    views,
    favorites: input.favorites.map(({ kind, id, name }) => ({ kind, id, name })),
    stayInTray: input.stayInTray,
    showAppAccelerator: input.showAppAccelerator ?? undefined,
    quickAddAccelerator: input.quickAddAccelerator ?? undefined
  }
}

export type TrayMenuState = ReturnType<typeof trayMenuState>

export function buildTrayFavorites(
  { language, favorites }: Pick<TrayMenuState, 'language' | 'favorites'>,
  actions: TrayActions
): MenuItemConstructorOptions[] {
  if (!favorites.length) return [{ label: createTranslator(language)('tray.noFavorites'), enabled: false }]
  return favorites.map(({ name, kind, id }) => ({
    label: name,
    click: () => actions.openFavorite(kind, id)
  }))
}

export function buildTrayTemplate(
  menu: TrayMenuState,
  actions: TrayActions,
  icon: (priority: 1 | 2 | 3 | 4) => MenuItemConstructorOptions['icon'],
  favoritesMenu?: Menu
): MenuItemConstructorOptions[] {
  const t = createTranslator(menu.language)
  const separator: MenuItemConstructorOptions = { type: 'separator' }
  const items: MenuItemConstructorOptions[] = [
    { label: t('tray.open'), click: actions.open, accelerator: menu.showAppAccelerator, registerAccelerator: false },
    { label: t('tray.quickAdd'), click: actions.quickAdd, accelerator: menu.quickAddAccelerator, registerAccelerator: false }
  ]

  // Today's tasks, overdue first (at most 10, then "Ver todas").
  const taskItems: MenuItemConstructorOptions[] = []
  for (const [title, tasks] of [
    [t('tray.overdue'), menu.overdue],
    [t('tray.today'), menu.today]
  ] as const) {
    if (tasks.length === 0) continue
    taskItems.push({ label: title, enabled: false })
    for (const { id, title, priority } of tasks) {
      taskItems.push({ label: title, icon: icon(priority), click: () => actions.openTask(id) })
    }
  }
  if (menu.total > MAX_TASKS) taskItems.push({ label: t('tray.seeAll', { count: menu.total }), click: () => actions.navigate('today') })
  if (taskItems.length > 0) items.push(separator, ...taskItems)

  // The views the sidebar shows (plan E50d), as the original's tray.
  items.push(
    separator,
    ...menu.views.map((view) => ({ label: t(`sidebar.${view}`), click: () => actions.navigate(view) })),
    { label: t('tray.completed'), click: () => actions.navigate('completed') },
    separator,
    {
      label: t('tray.favorites'),
      submenu: favoritesMenu ?? buildTrayFavorites(menu, actions)
    },
    separator,
    { label: t('tray.preferences'), click: actions.preferences },
    { label: t('tray.stayInTray'), type: 'checkbox', checked: menu.stayInTray, click: actions.toggleStayInTray },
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
