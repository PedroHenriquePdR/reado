import type { MessageKey } from '@shared/i18n'

/**
 * One registry of keyboard commands (plan E15c): global shortcuts, the
 * task list and the focused task read their keys from here, the help dialog
 * lists them and the command palette offers the ones marked `palette`.
 */

/** Where a key works: anywhere, in a task list, or on the focused task row. */
export type CommandScope = 'global' | 'list' | 'task'

export interface KeyBinding {
  /** KeyboardEvent.key, lower case (' ' for Space). */
  key: string
  /** Ctrl, or Cmd on macOS. */
  ctrl?: boolean
  /** Undefined: letters and digits must not have Shift; symbols ignore it. */
  shift?: boolean
  alt?: boolean
}

export interface CommandSpec {
  id: string
  scope: CommandScope
  bindings: KeyBinding[]
  label: MessageKey
  /** Section of the help dialog. */
  group: 'global' | 'navigation' | 'history' | 'list' | 'task'
  /** Offered in the command palette. */
  palette?: boolean
}

export const COMMANDS = [
  { id: 'quickAdd', scope: 'global', bindings: [{ key: 'q' }], label: 'commands.quickAdd', group: 'global', palette: true },
  { id: 'search', scope: 'global', bindings: [{ key: 'k', ctrl: true }, { key: '/' }], label: 'commands.search', group: 'global', palette: true },
  { id: 'palette', scope: 'global', bindings: [{ key: 'p', ctrl: true, shift: true }], label: 'commands.palette', group: 'global' },
  { id: 'preferences', scope: 'global', bindings: [{ key: ',', ctrl: true }], label: 'commands.preferences', group: 'global', palette: true },
  { id: 'help', scope: 'global', bindings: [{ key: '?' }], label: 'commands.help', group: 'global', palette: true },
  { id: 'goInbox', scope: 'global', bindings: [{ key: 'i' }], label: 'commands.goInbox', group: 'navigation', palette: true },
  { id: 'goToday', scope: 'global', bindings: [{ key: 't' }], label: 'commands.goToday', group: 'navigation', palette: true },
  { id: 'goUpcoming', scope: 'global', bindings: [{ key: 'u' }], label: 'commands.goUpcoming', group: 'navigation', palette: true },
  { id: 'goProductivity', scope: 'global', bindings: [], label: 'commands.goProductivity', group: 'navigation', palette: true },
  { id: 'goArchive', scope: 'global', bindings: [], label: 'commands.goArchive', group: 'navigation', palette: true },
  { id: 'undo', scope: 'global', bindings: [{ key: 'z', ctrl: true }], label: 'commands.undo', group: 'history', palette: true },
  { id: 'redo', scope: 'global', bindings: [{ key: 'z', ctrl: true, shift: true }, { key: 'y', ctrl: true }], label: 'commands.redo', group: 'history', palette: true },
  { id: 'nextTask', scope: 'list', bindings: [{ key: 'arrowdown' }, { key: 'j' }], label: 'commands.nextTask', group: 'list' },
  { id: 'previousTask', scope: 'list', bindings: [{ key: 'arrowup' }, { key: 'k' }], label: 'commands.previousTask', group: 'list' },
  { id: 'firstTask', scope: 'list', bindings: [{ key: 'home' }], label: 'commands.firstTask', group: 'list' },
  { id: 'lastTask', scope: 'list', bindings: [{ key: 'end' }], label: 'commands.lastTask', group: 'list' },
  { id: 'openTask', scope: 'task', bindings: [{ key: 'enter' }], label: 'commands.openTask', group: 'task', palette: true },
  { id: 'editTask', scope: 'task', bindings: [{ key: 'e' }], label: 'commands.editTask', group: 'task' },
  { id: 'completeTask', scope: 'task', bindings: [{ key: 'enter', ctrl: true }], label: 'commands.completeTask', group: 'task', palette: true },
  { id: 'priority1', scope: 'task', bindings: [{ key: '1' }], label: 'commands.priority1', group: 'task', palette: true },
  { id: 'priority2', scope: 'task', bindings: [{ key: '2' }], label: 'commands.priority2', group: 'task', palette: true },
  { id: 'priority3', scope: 'task', bindings: [{ key: '3' }], label: 'commands.priority3', group: 'task', palette: true },
  { id: 'priority4', scope: 'task', bindings: [{ key: '4' }], label: 'commands.priority4', group: 'task', palette: true },
  { id: 'scheduleTask', scope: 'task', bindings: [{ key: 'd' }], label: 'commands.scheduleTask', group: 'task', palette: true },
  { id: 'moveTask', scope: 'task', bindings: [{ key: 'm' }], label: 'commands.moveTask', group: 'task', palette: true },
  { id: 'deleteTask', scope: 'task', bindings: [{ key: 'delete' }], label: 'commands.deleteTask', group: 'task', palette: true },
  { id: 'selectTask', scope: 'task', bindings: [{ key: ' ' }], label: 'commands.selectTask', group: 'task' },
  { id: 'indentTask', scope: 'task', bindings: [{ key: ']', ctrl: true }], label: 'commands.indentTask', group: 'task', palette: true },
  { id: 'outdentTask', scope: 'task', bindings: [{ key: '[', ctrl: true }], label: 'commands.outdentTask', group: 'task', palette: true },
  // As in the original (plan E40e).
  { id: 'copyTaskLink', scope: 'task', bindings: [{ key: 'c', ctrl: true, shift: true }], label: 'commands.copyTaskLink', group: 'task', palette: true },
  { id: 'taskMenu', scope: 'task', bindings: [{ key: 'f10', shift: true }, { key: 'contextmenu' }], label: 'commands.taskMenu', group: 'task' }
] as const satisfies readonly CommandSpec[]

export type CommandId = (typeof COMMANDS)[number]['id']

export interface KeyLike {
  key: string
  ctrlKey: boolean
  metaKey: boolean
  shiftKey: boolean
  altKey: boolean
}

export function matchesBinding(event: KeyLike, binding: KeyBinding): boolean {
  const key = event.key.toLowerCase()
  if (key !== binding.key) return false
  if ((event.ctrlKey || event.metaKey) !== Boolean(binding.ctrl)) return false
  if (event.altKey !== Boolean(binding.alt)) return false
  if (binding.shift !== undefined) return event.shiftKey === binding.shift
  // "?" needs Shift on most layouts; letters and digits must not have it.
  return /^[a-z0-9]$/.test(key) ? !event.shiftKey : true
}

/** The command of `scope` that `event` triggers, if any. */
export function matchCommand(event: KeyLike, scope: CommandScope): CommandId | null {
  for (const command of COMMANDS) {
    if (command.scope !== scope) continue
    if ((command.bindings as readonly KeyBinding[]).some((binding) => matchesBinding(event, binding))) {
      return command.id
    }
  }
  return null
}

const KEY_NAMES: Record<string, string> = {
  ' ': 'Espaço',
  arrowdown: '↓',
  arrowup: '↑',
  enter: 'Enter',
  delete: 'Delete',
  home: 'Home',
  end: 'End',
  f10: 'F10',
  contextmenu: 'Menu'
}

/** Keys of a binding for the help dialog, e.g. ["Ctrl", "Shift", "P"]. */
export function bindingKeys(binding: KeyBinding, spaceName = 'Espaço'): string[] {
  const keys: string[] = []
  if (binding.ctrl) keys.push('Ctrl')
  if (binding.alt) keys.push('Alt')
  if (binding.shift) keys.push('Shift')
  const name = binding.key === ' ' ? spaceName : (KEY_NAMES[binding.key] ?? binding.key.toUpperCase())
  keys.push(name)
  return keys
}

/** Scopes that are active at the same time (a task row lives in a list). */
const OVERLAP: Record<CommandScope, CommandScope[]> = {
  global: ['global', 'list', 'task'],
  list: ['global', 'list', 'task'],
  task: ['global', 'list', 'task']
}

/** Shift as matchesBinding reads it: letters/digits default to "without". */
function shiftOf(binding: KeyBinding): boolean | 'any' {
  if (binding.shift !== undefined) return binding.shift
  return /^[a-z0-9]$/.test(binding.key) ? false : 'any'
}

const same = (a: KeyBinding, b: KeyBinding): boolean => {
  const shiftA = shiftOf(a)
  const shiftB = shiftOf(b)
  return (
    a.key === b.key &&
    Boolean(a.ctrl) === Boolean(b.ctrl) &&
    Boolean(a.alt) === Boolean(b.alt) &&
    (shiftA === 'any' || shiftB === 'any' || shiftA === shiftB)
  )
}

/** Pairs of commands that would answer the same key at the same time. */
export function findConflicts(commands: readonly CommandSpec[] = COMMANDS): Array<[string, string, string]> {
  const conflicts: Array<[string, string, string]> = []
  commands.forEach((first, index) => {
    for (const second of commands.slice(index + 1)) {
      if (!OVERLAP[first.scope].includes(second.scope)) continue
      for (const a of first.bindings) {
        for (const b of second.bindings) {
          if (same(a, b)) conflicts.push([first.id, second.id, bindingKeys(a).join('+')])
        }
      }
    }
  })
  return conflicts
}

/** Next row index for the list keys (wrapping is off: it stops at the ends). */
export function nextRowIndex(
  command: 'nextTask' | 'previousTask' | 'firstTask' | 'lastTask',
  current: number,
  count: number
): number {
  if (count === 0) return -1
  switch (command) {
    case 'nextTask':
      return current < 0 ? 0 : Math.min(current + 1, count - 1)
    case 'previousTask':
      return current < 0 ? 0 : Math.max(current - 1, 0)
    case 'firstTask':
      return 0
    case 'lastTask':
      return count - 1
  }
}
