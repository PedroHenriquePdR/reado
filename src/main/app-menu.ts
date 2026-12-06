import type { Translator } from '@shared/i18n'
import type { MenuItemConstructorOptions } from 'electron'

/**
 * The application menu (plan E51a), as the original's on Linux and Windows
 * too: File, Edit, View, Window and Help; on macOS the app menu first.
 * Pure (Electron types only), so the template is unit tested.
 */
export interface AppMenuActions {
  back: () => void
  forward: () => void
  zoom: (direction: ZoomDirection) => void
  toggleOnTop: () => void
  preferences: () => void
  shortcuts: () => void
  logs: () => void
  print: () => void
}

export type ZoomDirection = 'in' | 'out' | 'reset'

const MIN_ZOOM = -3
const MAX_ZOOM = 5

/** Half a level per step, as Electron's zoom roles; 0 is the original size. */
export function nextZoomLevel(level: number, direction: ZoomDirection): number {
  if (direction === 'reset') return 0
  const next = level + (direction === 'in' ? 0.5 : -0.5)
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, next))
}

export function buildAppMenuTemplate(input: {
  platform: NodeJS.Platform
  t: Translator
  alwaysOnTop: boolean
  appName: string
  actions: AppMenuActions
}): MenuItemConstructorOptions[] {
  const { platform, t, actions } = input
  const mac = platform === 'darwin'
  const separator: MenuItemConstructorOptions = { type: 'separator' }

  const appMenu: MenuItemConstructorOptions = {
    label: input.appName,
    submenu: [
      { role: 'about' },
      separator,
      { label: t('menu.app.preferences'), accelerator: 'Cmd+,', click: actions.preferences },
      separator,
      { role: 'hide' },
      { role: 'hideOthers' },
      { role: 'unhide' },
      separator,
      { role: 'quit' }
    ]
  }
  const file: MenuItemConstructorOptions = {
    label: t('menu.file.title'),
    submenu: [
      ...(mac ? [] : [{ label: t('menu.app.preferences'), accelerator: 'CmdOrCtrl+,', click: actions.preferences }, separator]),
      { label: t('menu.file.print'), accelerator: 'CmdOrCtrl+P', click: actions.print },
      separator,
      { role: 'close', label: t('menu.file.close') },
      ...(mac ? [] : [{ role: 'quit' as const, label: t('menu.file.quit') }])
    ]
  }
  const edit: MenuItemConstructorOptions = {
    label: t('menu.edit.title'),
    submenu: [
      { role: 'cut', label: t('menu.edit.cut') },
      { role: 'copy', label: t('menu.edit.copy') },
      { role: 'paste', label: t('menu.edit.paste') },
      { role: 'pasteAndMatchStyle', accelerator: 'CmdOrCtrl+Shift+V', label: t('menu.edit.pasteAndMatchStyle') },
      { role: 'selectAll', label: t('menu.edit.selectAll') }
    ]
  }
  const view: MenuItemConstructorOptions = {
    label: t('menu.view.title'),
    submenu: [
      { label: t('menu.view.back'), accelerator: mac ? 'Cmd+[' : 'Alt+Left', click: actions.back },
      { label: t('menu.view.forward'), accelerator: mac ? 'Cmd+]' : 'Alt+Right', click: actions.forward },
      separator,
      { role: 'reload', label: t('menu.view.reload') },
      { label: t('menu.view.resetZoom'), accelerator: 'CmdOrCtrl+0', click: () => actions.zoom('reset') },
      { label: t('menu.view.zoomIn'), accelerator: mac ? 'CmdOrCtrl+Plus' : 'CmdOrCtrl+=', click: () => actions.zoom('in') },
      { label: t('menu.view.zoomOut'), accelerator: 'CmdOrCtrl+-', click: () => actions.zoom('out') },
      separator,
      { role: 'togglefullscreen', label: t('menu.view.fullScreen') }
    ]
  }
  const window: MenuItemConstructorOptions = {
    label: t('menu.window.title'),
    submenu: [
      { role: 'minimize', label: t('menu.window.minimize') },
      separator,
      {
        label: t('menu.window.onTop'),
        type: 'checkbox',
        checked: input.alwaysOnTop,
        accelerator: mac ? 'CmdOrCtrl+Option+F' : 'Ctrl+F11',
        click: actions.toggleOnTop
      }
    ]
  }
  const help: MenuItemConstructorOptions = {
    label: t('menu.help.title'),
    submenu: [
      { label: t('menu.help.shortcuts'), click: actions.shortcuts },
      { label: t('menu.help.logs'), click: actions.logs },
      ...(mac ? [] : [separator, { role: 'about' as const, label: t('menu.help.about', { name: input.appName }) }])
    ]
  }
  return mac ? [appMenu, file, edit, view, window, help] : [file, edit, view, window, help]
}
