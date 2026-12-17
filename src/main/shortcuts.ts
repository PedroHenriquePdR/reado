/**
 * The global shortcuts (plan E27a): quick add and show or hide the window,
 * as the original's "Mostrar / Ocultar". Pure: the caller passes Electron's
 * globalShortcut.register, so the rules are unit tested.
 */
export const DEFAULT_QUICK_ADD_SHORTCUT = 'Control+Space'

/** An accelerator as the recorder makes it: modifiers, then one key. */
export const ACCELERATOR_PATTERN = /^(?:(?:Control|Alt|Shift|Super)\+){0,4}[A-Za-z0-9=\-,./;'[\]\\`]{1,9}$/
/** Tried when the default is taken by another app (E10). */
const QUICK_ADD_FALLBACK = 'Control+Shift+Space'

export type ShortcutError = 'taken' | 'invalid' | 'conflict'

export interface ShortcutStatus {
  /** The accelerators really registered; null when none. */
  quickAdd: string | null
  /** True only when the registered shortcut is the alternative to a busy default. */
  fallback?: true
  showApp: string | null
  errors: { quickAdd?: ShortcutError; showApp?: ShortcutError }
}

type Register = (accelerator: string, handler: () => void) => boolean

/** Electron accepts the same combination in different modifier orders. */
export function sameShortcut(left: string | null, right: string | null): boolean {
  if (!left || !right) return false
  const normalize = (value: string) => [...new Set(value.toLowerCase().split('+'))].sort().join('+')
  return normalize(left) === normalize(right)
}

function tryRegister(register: Register, accelerator: string, handler: () => void): ShortcutError | null {
  try {
    return register(accelerator, handler) ? null : 'taken'
  } catch {
    return 'invalid'
  }
}

export function registerShortcuts(
  wanted: { quickAdd: string | null; showApp: string | null },
  register: Register,
  handlers: { quickAdd: () => void; showApp: () => void }
): ShortcutStatus {
  const status: ShortcutStatus = { quickAdd: null, showApp: null, errors: {} }
  if (wanted.quickAdd) {
    const candidates = [wanted.quickAdd]
    if (sameShortcut(wanted.quickAdd, DEFAULT_QUICK_ADD_SHORTCUT) && !sameShortcut(wanted.showApp, QUICK_ADD_FALLBACK)) {
      candidates.push(QUICK_ADD_FALLBACK)
    }
    for (const accelerator of candidates) {
      const error = tryRegister(register, accelerator, handlers.quickAdd)
      if (!error) {
        status.quickAdd = accelerator
        if (accelerator !== wanted.quickAdd) status.fallback = true
        delete status.errors.quickAdd
        break
      }
      status.errors.quickAdd ??= error
    }
  }
  if (wanted.showApp) {
    if (sameShortcut(wanted.showApp, status.quickAdd)) {
      status.errors.showApp = 'conflict'
    } else {
      const error = tryRegister(register, wanted.showApp, handlers.showApp)
      if (error) status.errors.showApp = error
      else status.showApp = wanted.showApp
    }
  }
  return status
}
