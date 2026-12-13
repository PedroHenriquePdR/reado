import type { MessageKey } from '@shared/i18n'

/**
 * One registry of keyboard commands (plan E15c): global shortcuts, the
 * task list and the focused task read their keys from here, the help dialog
 * lists them and the command palette offers the ones marked `palette`.
 */

/**
 * Where a key works: anywhere, in a task list, or on the focused task row.
 * `view` keys belong to the view (project, calendar) and only work when no
 * task has the focus: there the task's keys win (t is its date), as in the
 * original. `help` entries are only shown in the help (keys of the quick
 * add and of text editors), never matched here.
 */
export type CommandScope = 'global' | 'list' | 'task' | 'view' | 'help'

export interface KeyBinding {
  /** KeyboardEvent.key, lower case (' ' for Space). */
  key: string
  /** Second key of a sequence: `{ after: 'g', key: 'i' }` is "g, then i" (E41c). */
  after?: string
  /** Ctrl, or Cmd on macOS. */
  ctrl?: boolean
  /** Undefined: letters and digits must not have Shift; symbols ignore it. */
  shift?: boolean
  alt?: boolean
}

/** Groups of the help, in the original's order (E41g). */
export const HELP_GROUPS = ['general', 'quickAdd', 'navigate', 'editTask', 'moveByKeyboard', 'addTask', 'subtask', 'projects', 'calendar'] as const
export type HelpGroup = (typeof HELP_GROUPS)[number]

export interface CommandSpec {
  id: string
  scope: CommandScope
  bindings: KeyBinding[]
  label: MessageKey
  /** Section of the help dialog. */
  group: HelpGroup
  /** Offered in the command palette. */
  palette?: boolean
}

/**
 * The original's keymap (decision 18, plan E41). Keys the ReaDo had that do
 * not clash stay as aliases: Enter, Ctrl+Enter, Delete, Space, Shift+F10.
 */
export const COMMANDS = [
  // General
  { id: 'openTask', scope: 'task', bindings: [{ key: 'enter' }], label: 'commands.openTask', group: 'general', palette: true },
  { id: 'selectTask', scope: 'task', bindings: [{ key: 'x' }, { key: ' ', shift: false }], label: 'commands.selectTask', group: 'general' },
  { id: 'extendDown', scope: 'list', bindings: [{ key: 'arrowdown', shift: true }], label: 'commands.extendDown', group: 'general' },
  { id: 'extendUp', scope: 'list', bindings: [{ key: 'arrowup', shift: true }], label: 'commands.extendUp', group: 'general' },
  { id: 'selectAll', scope: 'list', bindings: [{ key: 'a', ctrl: true }], label: 'commands.selectAll', group: 'general' },
  { id: 'previousTask', scope: 'list', bindings: [{ key: 'arrowup', shift: false }, { key: 'k' }], label: 'commands.previousTask', group: 'general' },
  { id: 'nextTask', scope: 'list', bindings: [{ key: 'arrowdown', shift: false }, { key: 'j' }], label: 'commands.nextTask', group: 'general' },
  { id: 'firstTask', scope: 'list', bindings: [{ key: 'home' }, { key: 'home', ctrl: true }], label: 'commands.firstTask', group: 'general' },
  { id: 'lastTask', scope: 'list', bindings: [{ key: 'end' }, { key: 'end', ctrl: true }], label: 'commands.lastTask', group: 'general' },
  { id: 'dismiss', scope: 'help', bindings: [{ key: 'escape' }], label: 'commands.dismiss', group: 'general' },
  { id: 'undo', scope: 'global', bindings: [{ key: 'z' }, { key: 'z', ctrl: true }], label: 'commands.undo', group: 'general', palette: true },
  { id: 'redo', scope: 'global', bindings: [{ key: 'z', ctrl: true, shift: true }, { key: 'y', ctrl: true }], label: 'commands.redo', group: 'general', palette: true },
  { id: 'search', scope: 'global', bindings: [{ key: 'k', ctrl: true }, { key: 'f' }, { key: '/' }], label: 'commands.search', group: 'general', palette: true },
  { id: 'palette', scope: 'global', bindings: [{ key: 'p', ctrl: true, shift: true }], label: 'commands.palette', group: 'general' },
  // As the original's Ctrl+Shift+N: the open task, or the view, in another window (plan E70).
  { id: 'openNewWindow', scope: 'global', bindings: [{ key: 'n', ctrl: true, shift: true }], label: 'commands.openNewWindow', group: 'general', palette: true },
  { id: 'help', scope: 'global', bindings: [{ key: '?' }], label: 'commands.help', group: 'general', palette: true },
  { id: 'toggleSidebar', scope: 'global', bindings: [{ key: 'm' }], label: 'commands.toggleSidebar', group: 'general', palette: true },
  { id: 'focusSidebar', scope: 'global', bindings: [{ key: 'f6', shift: false }, { key: 'f6', shift: true }], label: 'commands.focusSidebar', group: 'general' },
  { id: 'toggleAll', scope: 'global', bindings: [{ key: '0', ctrl: true, alt: true }], label: 'commands.toggleAll', group: 'general', palette: true },
  // These accelerators belong to the native menu. The renderer only documents them.
  { id: 'print', scope: 'help', bindings: [{ key: 'p', ctrl: true }], label: 'commands.print', group: 'general' },
  { id: 'zoomIn', scope: 'help', bindings: [{ key: '=', ctrl: true }], label: 'commands.zoomIn', group: 'general' },
  { id: 'zoomOut', scope: 'help', bindings: [{ key: '-', ctrl: true }], label: 'commands.zoomOut', group: 'general' },
  { id: 'zoomReset', scope: 'help', bindings: [{ key: '0', ctrl: true }], label: 'commands.zoomReset', group: 'general' },
  { id: 'keepOnTop', scope: 'help', bindings: [{ key: 'f11', ctrl: true }], label: 'commands.keepOnTop', group: 'general' },
  // Quick add (what the field understands)
  { id: 'quickAdd', scope: 'global', bindings: [{ key: 'q' }], label: 'commands.quickAdd', group: 'quickAdd', palette: true },
  { id: 'quickAddProject', scope: 'help', bindings: [{ key: '#' }], label: 'commands.quickAddProject', group: 'quickAdd' },
  { id: 'quickAddSection', scope: 'help', bindings: [{ key: '/' }], label: 'commands.quickAddSection', group: 'quickAdd' },
  { id: 'quickAddLabel', scope: 'help', bindings: [{ key: '@' }], label: 'commands.quickAddLabel', group: 'quickAdd' },
  { id: 'quickAddPriority', scope: 'help', bindings: [{ key: 'p1' }, { key: 'p2' }, { key: 'p3' }, { key: 'p4' }], label: 'commands.quickAddPriority', group: 'quickAdd' },
  { id: 'quickAddDeadline', scope: 'help', bindings: [{ key: '{' }], label: 'commands.quickAddDeadline', group: 'quickAdd' },
  { id: 'quickAddReminder', scope: 'help', bindings: [{ key: '!' }], label: 'commands.quickAddReminder', group: 'quickAdd' },
  { id: 'quickAddDescription', scope: 'help', bindings: [{ key: 'arrowdown' }], label: 'commands.quickAddDescription', group: 'quickAdd' },
  // Navigate
  { id: 'goHome', scope: 'global', bindings: [{ after: 'g', key: 'h' }, { key: 'h' }], label: 'commands.goHome', group: 'navigate', palette: true },
  // Back and forward between views, as the original (plan E51d).
  { id: 'goBack', scope: 'global', bindings: [{ key: 'arrowleft', alt: true }], label: 'commands.goBack', group: 'navigate', palette: true },
  { id: 'goForward', scope: 'global', bindings: [{ key: 'arrowright', alt: true }], label: 'commands.goForward', group: 'navigate', palette: true },
  { id: 'goInbox', scope: 'global', bindings: [{ after: 'g', key: 'i' }], label: 'commands.goInbox', group: 'navigate', palette: true },
  { id: 'goToday', scope: 'global', bindings: [{ after: 'g', key: 't' }], label: 'commands.goToday', group: 'navigate', palette: true },
  { id: 'goUpcoming', scope: 'global', bindings: [{ after: 'g', key: 'u' }], label: 'commands.goUpcoming', group: 'navigate', palette: true },
  { id: 'goCompleted', scope: 'global', bindings: [{ after: 'g', key: 'c' }], label: 'commands.goCompleted', group: 'navigate', palette: true },
  { id: 'goProject', scope: 'global', bindings: [{ after: 'g', key: 'p' }], label: 'commands.goProjectPicker', group: 'navigate', palette: true },
  { id: 'goSection', scope: 'global', bindings: [{ after: 'g', key: '/' }], label: 'commands.goSectionPicker', group: 'navigate', palette: true },
  { id: 'goFiltersLabels', scope: 'global', bindings: [{ after: 'g', key: 'v' }], label: 'commands.goFiltersLabels', group: 'navigate', palette: true },
  { id: 'goLabel', scope: 'global', bindings: [{ after: 'g', key: 'l' }], label: 'commands.goLabelPicker', group: 'navigate', palette: true },
  { id: 'openInProject', scope: 'task', bindings: [{ key: 'g', shift: true }], label: 'commands.openInProject', group: 'navigate', palette: true },
  { id: 'openTheme', scope: 'global', bindings: [{ after: 'o', key: 't' }], label: 'commands.openTheme', group: 'navigate', palette: true },
  { id: 'openResources', scope: 'global', bindings: [{ after: 'o', key: 'h' }], label: 'commands.openResources', group: 'navigate', palette: true },
  { id: 'openProfile', scope: 'global', bindings: [{ after: 'o', key: 'u' }], label: 'commands.openProfile', group: 'navigate', palette: true },
  { id: 'goProductivity', scope: 'global', bindings: [{ after: 'o', key: 'p' }], label: 'commands.goProductivity', group: 'navigate', palette: true },
  { id: 'preferences', scope: 'global', bindings: [{ after: 'o', key: 's' }, { key: ',', ctrl: true }], label: 'commands.preferences', group: 'navigate', palette: true },
  { id: 'goArchive', scope: 'global', bindings: [], label: 'commands.goArchive', group: 'navigate', palette: true },
  { id: 'goActivity', scope: 'global', bindings: [{ after: 'g', key: 'a' }], label: 'commands.goActivity', group: 'navigate', palette: true },
  // Plan E49c: a CSV as a template; no key in the original.
  { id: 'importTemplateCsv', scope: 'global', bindings: [], label: 'commands.importTemplateCsv', group: 'projects', palette: true },
  // Edit task
  { id: 'editTask', scope: 'task', bindings: [{ key: 'e', ctrl: true }], label: 'commands.editTask', group: 'editTask' },
  { id: 'completeTask', scope: 'task', bindings: [{ key: 'e' }, { key: 'enter', ctrl: true }], label: 'commands.completeTask', group: 'editTask', palette: true },
  { id: 'commentTask', scope: 'task', bindings: [{ key: 'c' }], label: 'commands.commentTask', group: 'editTask', palette: true },
  { id: 'scheduleTask', scope: 'task', bindings: [{ key: 't' }], label: 'commands.scheduleTask', group: 'editTask', palette: true },
  { id: 'removeDate', scope: 'task', bindings: [{ key: 't', shift: true }], label: 'commands.removeDate', group: 'editTask', palette: true },
  { id: 'setDeadline', scope: 'task', bindings: [{ key: 'd' }], label: 'commands.setDeadline', group: 'editTask', palette: true },
  { id: 'removeDeadline', scope: 'task', bindings: [{ key: 'd', shift: true }], label: 'commands.removeDeadline', group: 'editTask', palette: true },
  { id: 'changePriority', scope: 'task', bindings: [{ key: 'y' }], label: 'commands.changePriority', group: 'editTask' },
  { id: 'priority1', scope: 'task', bindings: [{ key: '1' }], label: 'commands.priority1', group: 'editTask', palette: true },
  { id: 'priority2', scope: 'task', bindings: [{ key: '2' }], label: 'commands.priority2', group: 'editTask', palette: true },
  { id: 'priority3', scope: 'task', bindings: [{ key: '3' }], label: 'commands.priority3', group: 'editTask', palette: true },
  { id: 'priority4', scope: 'task', bindings: [{ key: '4' }], label: 'commands.priority4', group: 'editTask', palette: true },
  { id: 'changeLabels', scope: 'task', bindings: [{ key: 'l' }], label: 'commands.changeLabels', group: 'editTask', palette: true },
  { id: 'reminders', scope: 'task', bindings: [{ key: '!' }], label: 'commands.reminders', group: 'editTask', palette: true },
  { id: 'moveTask', scope: 'task', bindings: [{ key: 'v' }], label: 'commands.moveTask', group: 'editTask', palette: true },
  { id: 'deleteTask', scope: 'task', bindings: [{ key: 'delete', shift: true }, { key: 'delete', shift: false }], label: 'commands.deleteTask', group: 'editTask', palette: true },
  // As in the original (plan E40e).
  { id: 'copyTaskLink', scope: 'task', bindings: [{ key: 'c', ctrl: true, shift: true }], label: 'commands.copyTaskLink', group: 'editTask', palette: true },
  { id: 'taskMenu', scope: 'task', bindings: [{ key: '.' }, { key: 'f10', shift: true }, { key: 'contextmenu' }], label: 'commands.taskMenu', group: 'editTask' },
  { id: 'editBelow', scope: 'task', bindings: [{ key: 'arrowdown', ctrl: true }], label: 'commands.editBelow', group: 'editTask' },
  { id: 'editAbove', scope: 'task', bindings: [{ key: 'arrowup', ctrl: true }], label: 'commands.editAbove', group: 'editTask' },
  { id: 'focusBulkBar', scope: 'list', bindings: [{ key: ',' }], label: 'commands.focusBulkBar', group: 'editTask' },
  // Move by keyboard (plan E41f)
  { id: 'pickUp', scope: 'task', bindings: [{ key: ' ', shift: true }], label: 'commands.pickUp', group: 'moveByKeyboard' },
  { id: 'dragMove', scope: 'help', bindings: [{ key: 'arrowup' }, { key: 'arrowdown' }], label: 'commands.dragMove', group: 'moveByKeyboard' },
  { id: 'dragToSidebar', scope: 'help', bindings: [{ key: 'f6' }], label: 'commands.dragToSidebar', group: 'moveByKeyboard' },
  { id: 'dragDrop', scope: 'help', bindings: [{ key: ' ' }], label: 'commands.dragDrop', group: 'moveByKeyboard' },
  { id: 'dragCancel', scope: 'help', bindings: [{ key: 'escape' }], label: 'commands.dragCancel', group: 'moveByKeyboard' },
  // Add task
  { id: 'addTaskBottom', scope: 'global', bindings: [{ key: 'a' }], label: 'commands.addTaskBottom', group: 'addTask', palette: true },
  { id: 'addTaskTop', scope: 'global', bindings: [{ key: 'a', shift: true }], label: 'commands.addTaskTop', group: 'addTask', palette: true },
  // Keys of the task editor (plan E20i).
  { id: 'saveNext', scope: 'help', bindings: [{ key: 'enter' }], label: 'commands.saveNext', group: 'addTask' },
  { id: 'saveBelow', scope: 'help', bindings: [{ key: 'enter', shift: true }], label: 'commands.saveBelow', group: 'addTask' },
  { id: 'saveAbove', scope: 'help', bindings: [{ key: 'enter', ctrl: true }], label: 'commands.saveAbove', group: 'addTask' },
  // Sub-task
  { id: 'toggleSubtasks', scope: 'task', bindings: [{ key: 'e', shift: true }], label: 'commands.toggleSubtasks', group: 'subtask' },
  { id: 'indentTask', scope: 'task', bindings: [{ key: ']', ctrl: true }], label: 'commands.indentTask', group: 'subtask', palette: true },
  { id: 'outdentTask', scope: 'task', bindings: [{ key: '[', ctrl: true }], label: 'commands.outdentTask', group: 'subtask', palette: true },
  // Projects
  { id: 'viewComments', scope: 'view', bindings: [{ key: 'c' }], label: 'commands.viewComments', group: 'projects' },
  { id: 'copyViewLink', scope: 'view', bindings: [{ key: 'c', ctrl: true, shift: true }], label: 'commands.copyViewLink', group: 'general' },
  { id: 'addProject', scope: 'global', bindings: [{ key: 'p', alt: true }], label: 'commands.addProject', group: 'projects', palette: true },
  { id: 'addSection', scope: 'view', bindings: [{ key: 's' }], label: 'commands.addSection', group: 'projects' },
  { id: 'toggleLayout', scope: 'view', bindings: [{ key: 'v', shift: true }], label: 'commands.toggleLayout', group: 'projects' },
  { id: 'sortDate', scope: 'view', bindings: [{ key: 'd' }], label: 'commands.sortDate', group: 'projects' },
  { id: 'sortPriority', scope: 'view', bindings: [{ key: 'p' }], label: 'commands.sortPriority', group: 'projects' },
  { id: 'sortName', scope: 'view', bindings: [{ key: 'n' }], label: 'commands.sortName', group: 'projects' },
  { id: 'projectActions', scope: 'view', bindings: [{ key: 'w' }], label: 'commands.projectActions', group: 'projects' },
  // Calendar and Upcoming
  { id: 'calendarToday', scope: 'view', bindings: [{ key: 't' }, { key: 'y', alt: true, shift: true }], label: 'commands.calendarToday', group: 'calendar' },
  { id: 'calendarNext', scope: 'view', bindings: [{ key: 'arrowright', shift: true }], label: 'commands.calendarNext', group: 'calendar' },
  { id: 'calendarPrev', scope: 'view', bindings: [{ key: 'arrowleft', shift: true }], label: 'commands.calendarPrev', group: 'calendar' }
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

function plainMatch(event: KeyLike, scope: CommandScope, after?: string): CommandId | null {
  for (const command of COMMANDS) {
    if (command.scope !== scope || scope === 'help') continue
    const bindings = command.bindings as readonly KeyBinding[]
    if (bindings.some((binding) => binding.after === after && matchesBinding(event, binding))) return command.id
  }
  return null
}

/** How long the second key of a sequence ("g", then "i") is awaited. */
export const SEQUENCE_TIMEOUT_MS = 1_500

const MODIFIER_KEYS = new Set(['shift', 'control', 'alt', 'meta', 'altgraph'])

/**
 * Key sequences of the original (`g i`, `o s`, plan E41c). The first key of
 * a sequence is taken by the global scope; while the second is awaited, the
 * other scopes let keys through, so "g t" never sets the focused task's
 * date. A key that ends no sequence cancels it and is not taken.
 */
export class KeySequence {
  private pending: { key: string; at: number } | null = null

  constructor(private readonly now: () => number = Date.now) {}

  match(event: KeyLike, scope: CommandScope): CommandId | 'pending' | null {
    const key = event.key.toLowerCase()
    if (MODIFIER_KEYS.has(key)) return null
    if (this.pending && this.now() - this.pending.at > SEQUENCE_TIMEOUT_MS) this.pending = null
    if (this.pending) {
      if (scope !== 'global') return null
      const after = this.pending.key
      this.pending = null
      return plainMatch(event, 'global', after)
    }
    const plain = !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey
    if (scope === 'global' && plain && SEQUENCE_PREFIXES.has(key)) {
      this.pending = { key, at: this.now() }
      return 'pending'
    }
    return plainMatch(event, scope)
  }
}

const SEQUENCE_PREFIXES = new Set(
  COMMANDS.flatMap((command) => (command.bindings as readonly KeyBinding[]).map((binding) => binding.after)).filter(
    (after): after is string => Boolean(after)
  )
)

const keySequence = new KeySequence()

/**
 * The command of `scope` that `event` triggers, if any; 'pending' when it
 * starts a sequence (only in the global scope).
 */
export function matchCommand(event: KeyLike, scope: CommandScope): CommandId | 'pending' | null {
  return keySequence.match(event, scope)
}

const KEY_NAMES: Record<string, string> = {
  ' ': 'Espaço',
  arrowdown: '↓',
  arrowup: '↑',
  arrowleft: '←',
  arrowright: '→',
  escape: 'Esc',
  tab: 'Tab',
  f6: 'F6',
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
  // A sequence: the first key, then the second (the help puts "then" between them).
  return binding.after ? [binding.after.toUpperCase(), ...keys] : keys
}

/** Scopes that are active at the same time (a task row lives in a list). */
const OVERLAP: Record<CommandScope, CommandScope[]> = {
  global: ['global', 'list', 'task', 'view'],
  list: ['global', 'list', 'task', 'view'],
  task: ['global', 'list', 'task'],
  view: ['global', 'list', 'view'],
  help: []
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
    a.after === b.after &&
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
