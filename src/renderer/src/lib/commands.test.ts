import { describe, expect, it } from 'vitest'
import {
  bindingKeys,
  COMMANDS,
  findConflicts,
  HELP_GROUPS,
  KeySequence,
  matchCommand,
  nextRowIndex,
  SEQUENCE_TIMEOUT_MS,
  type CommandSpec
} from './commands'

const press = (key: string, modifiers: Partial<{ ctrl: boolean; shift: boolean; alt: boolean; meta: boolean }> = {}) => ({
  key,
  ctrlKey: Boolean(modifiers.ctrl),
  metaKey: Boolean(modifiers.meta),
  shiftKey: Boolean(modifiers.shift),
  altKey: Boolean(modifiers.alt)
})

describe('registro de comandos (E15c)', () => {
  it.each([['t', 'openTheme'], ['h', 'openResources'], ['u', 'openProfile']])('O depois %s tem destino local (E113)', (key, id) => {
    const seq = new KeySequence()
    expect(seq.match(press('o'), 'global')).toBe('pending')
    expect(seq.match(press(key), 'task')).toBeNull()
    expect(seq.match(press(key), 'global')).toBe(id)
  })

  it('nenhuma tecla repetida em escopos que valem ao mesmo tempo', () => {
    expect(findConflicts()).toEqual([])
  })

  it('acusa conflito quando ele existe', () => {
    const clash: CommandSpec[] = [
      { id: 'a', scope: 'global', bindings: [{ key: 'd' }], label: 'commands.quickAdd', group: 'general' },
      { id: 'b', scope: 'task', bindings: [{ key: 'd' }], label: 'commands.quickAdd', group: 'editTask' }
    ]
    expect(findConflicts(clash)).toEqual([['a', 'b', 'D']])
  })

  it('teclas do original (decisão 18, E41)', () => {
    expect(matchCommand(press('e'), 'task')).toBe('completeTask')
    expect(matchCommand(press('Enter', { ctrl: true }), 'task')).toBe('completeTask')
    expect(matchCommand(press('e', { ctrl: true }), 'task')).toBe('editTask')
    expect(matchCommand(press('t'), 'task')).toBe('scheduleTask')
    expect(matchCommand(press('T', { shift: true }), 'task')).toBe('removeDate')
    expect(matchCommand(press('y'), 'task')).toBe('changePriority')
    expect(matchCommand(press('l'), 'task')).toBe('changeLabels')
    expect(matchCommand(press('c'), 'task')).toBe('commentTask')
    expect(matchCommand(press('!', { shift: true }), 'task')).toBe('reminders')
    expect(matchCommand(press('v'), 'task')).toBe('moveTask')
    expect(matchCommand(press('G', { shift: true }), 'task')).toBe('openInProject')
    expect(matchCommand(press('E', { shift: true }), 'task')).toBe('toggleSubtasks')
    expect(matchCommand(press('.'), 'task')).toBe('taskMenu')
    expect(matchCommand(press('Delete', { shift: true }), 'task')).toBe('deleteTask')
    expect(matchCommand(press('Delete'), 'task')).toBe('deleteTask')
    expect(matchCommand(press('ArrowUp', { ctrl: true }), 'task')).toBe('editAbove')
    expect(matchCommand(press('ArrowDown', { ctrl: true }), 'task')).toBe('editBelow')
    expect(matchCommand(press('x'), 'task')).toBe('selectTask')
    expect(matchCommand(press(' ', { shift: true }), 'task')).toBe('pickUp')
    expect(matchCommand(press(' '), 'task')).toBe('selectTask')
    expect(matchCommand(press('ArrowDown', { shift: true }), 'list')).toBe('extendDown')
    expect(matchCommand(press('ArrowUp', { shift: true }), 'list')).toBe('extendUp')
    expect(matchCommand(press('ArrowDown'), 'list')).toBe('nextTask')
    expect(matchCommand(press('a', { ctrl: true }), 'list')).toBe('selectAll')
    expect(matchCommand(press(','), 'list')).toBe('focusBulkBar')
    expect(matchCommand(press('m'), 'global')).toBe('toggleSidebar')
    expect(matchCommand(press('F6'), 'global')).toBe('focusSidebar')
    expect(matchCommand(press('F6', { shift: true }), 'global')).toBe('focusSidebar')
    expect(matchCommand(press('z'), 'global')).toBe('undo')
    expect(matchCommand(press('f'), 'global')).toBe('search')
    expect(matchCommand(press('p', { alt: true }), 'global')).toBe('addProject')
    expect(matchCommand(press('a'), 'global')).toBe('addTaskBottom')
    expect(matchCommand(press('A', { shift: true }), 'global')).toBe('addTaskTop')
    expect(matchCommand(press('0', { ctrl: true, alt: true }), 'global')).toBe('toggleAll')
    expect(matchCommand(press('h'), 'global')).toBe('goHome')
    // Single letters no longer navigate: "t" is the date of the focused task.
    expect(matchCommand(press('i'), 'global')).toBeNull()
    expect(matchCommand(press('u'), 'global')).toBeNull()
    expect(matchCommand(press('t'), 'global')).toBeNull()
  })

  it('teclas de projeto e do calendário valem sem tarefa em foco (E41e)', () => {
    expect(matchCommand(press('s'), 'view')).toBe('addSection')
    expect(matchCommand(press('V', { shift: true }), 'view')).toBe('toggleLayout')
    expect(matchCommand(press('d'), 'view')).toBe('sortDate')
    expect(matchCommand(press('p'), 'view')).toBe('sortPriority')
    expect(matchCommand(press('n'), 'view')).toBe('sortName')
    expect(matchCommand(press('w'), 'view')).toBe('projectActions')
    expect(matchCommand(press('t'), 'view')).toBe('calendarToday')
    expect(matchCommand(press('ArrowRight', { shift: true }), 'view')).toBe('calendarNext')
    expect(matchCommand(press('ArrowLeft', { shift: true }), 'view')).toBe('calendarPrev')
    // On a focused task, t is the date of the task.
    expect(matchCommand(press('t'), 'task')).toBe('scheduleTask')
  })

  it('c e Ctrl+Shift+C distinguem a visão da tarefa em foco (E104)', () => {
    expect(matchCommand(press('c'), 'view')).toBe('viewComments')
    expect(matchCommand(press('C', { ctrl: true, shift: true }), 'view')).toBe('copyViewLink')
    expect(matchCommand(press('c'), 'task')).toBe('commentTask')
    expect(matchCommand(press('C', { ctrl: true, shift: true }), 'task')).toBe('copyTaskLink')
  })

  it('g a abre Relatórios sem acionar a adição de tarefa (E104)', () => {
    const keys = new KeySequence()
    expect(keys.match(press('g'), 'global')).toBe('pending')
    expect(keys.match(press('a'), 'global')).toBe('goActivity')
    expect(keys.match(press('a'), 'global')).toBe('addTaskBottom')
  })

  it('Ctrl+Home e Ctrl+End chegam às pontas da lista (E104)', () => {
    expect(matchCommand(press('Home', { ctrl: true }), 'list')).toBe('firstTask')
    expect(matchCommand(press('End', { ctrl: true }), 'list')).toBe('lastTask')
    expect(matchCommand(press('Home'), 'list')).toBe('firstTask')
    expect(matchCommand(press('End'), 'list')).toBe('lastTask')
  })

  it('Alt+Shift+Y volta a hoje e as cinco teclas do menu nativo ficam só na ajuda (E104)', () => {
    expect(matchCommand(press('Y', { alt: true, shift: true }), 'view')).toBe('calendarToday')
    for (const [id, key] of [['print', 'p'], ['zoomIn', '='], ['zoomOut', '-'], ['zoomReset', '0'], ['keepOnTop', 'f11']]) {
      expect(COMMANDS.find((command) => command.id === id)).toMatchObject({
        scope: 'help', group: 'general', bindings: [{ key, ctrl: true }]
      })
      expect(matchCommand(press(key, { ctrl: true }), 'global')).toBeNull()
    }
  })

  it('sequências g e o, com tempo-limite (E41c)', () => {
    const keys = new KeySequence(() => now)
    let now = 0
    expect(keys.match(press('g'), 'global')).toBe('pending')
    now = 500
    expect(keys.match(press('i'), 'global')).toBe('goInbox')
    // After the time limit the second key is a key of its own again.
    expect(keys.match(press('g'), 'global')).toBe('pending')
    now = 500 + SEQUENCE_TIMEOUT_MS + 1
    expect(keys.match(press('u'), 'global')).toBeNull()
    // While a sequence waits, the task row does not take its second key.
    now = 10_000
    expect(keys.match(press('g'), 'global')).toBe('pending')
    expect(keys.match(press('t'), 'task')).toBeNull()
    expect(keys.match(press('t'), 'global')).toBe('goToday')
    expect(keys.match(press('o'), 'global')).toBe('pending')
    expect(keys.match(press('s'), 'global')).toBe('preferences')
    expect(keys.match(press('o'), 'global')).toBe('pending')
    expect(keys.match(press('p'), 'global')).toBe('goProductivity')
    expect(keys.match(press('g'), 'global')).toBe('pending')
    expect(keys.match(press('/'), 'global')).toBe('goSection')
    // A key that ends no sequence cancels it and is not taken.
    expect(keys.match(press('g'), 'global')).toBe('pending')
    expect(keys.match(press('q'), 'global')).toBeNull()
    expect(keys.match(press('q'), 'global')).toBe('quickAdd')
  })

  it('a ajuda mostra sequências e alternativas como no original', () => {
    expect(bindingKeys({ key: 'i', after: 'g' })).toEqual(['G', 'I'])
    expect(bindingKeys({ key: 'delete', shift: true })).toEqual(['Shift', 'Delete'])
  })

  it('todo comando com tecla aparece em um grupo da ajuda', () => {
    for (const command of COMMANDS) {
      if (command.bindings.length > 0) expect(HELP_GROUPS).toContain(command.group)
    }
  })

  it('casa teclas com e sem modificadores', () => {
    expect(matchCommand(press('Q'), 'global')).toBe('quickAdd')
    expect(matchCommand(press('Q', { shift: true }), 'global')).toBeNull()
    expect(matchCommand(press('k', { ctrl: true }), 'global')).toBe('search')
    expect(matchCommand(press('k', { meta: true }), 'global')).toBe('search')
    expect(matchCommand(press('?', { shift: true }), 'global')).toBe('help')
    expect(matchCommand(press('Z', { ctrl: true, shift: true }), 'global')).toBe('redo')
    expect(matchCommand(press('z', { ctrl: true }), 'global')).toBe('undo')
    expect(matchCommand(press('ArrowDown'), 'list')).toBe('nextTask')
    expect(matchCommand(press('Enter', { ctrl: true }), 'task')).toBe('completeTask')
    expect(matchCommand(press('Enter'), 'task')).toBe('openTask')
    expect(matchCommand(press(' '), 'task')).toBe('selectTask')
    expect(matchCommand(press('F10', { shift: true }), 'task')).toBe('taskMenu')
    expect(matchCommand(press('F10', { shift: true }), 'task')).toBe('taskMenu')
    expect(matchCommand(press('1'), 'task')).toBe('priority1')
  })

  it('mostra as teclas na ajuda', () => {
    expect(bindingKeys({ key: 'p', ctrl: true, shift: true })).toEqual(['Ctrl', 'Shift', 'P'])
    expect(bindingKeys({ key: ' ' })).toEqual(['Espaço'])
    expect(bindingKeys({ key: 'arrowdown' })).toEqual(['↓'])
  })

  it('cada comando tem rótulo e grupo', () => {
    for (const command of COMMANDS) {
      expect(command.label.startsWith('commands.')).toBe(true)
    }
  })
})

describe('navegação na lista (E15a)', () => {
  it('para nas pontas, Home/End vão ao começo e ao fim', () => {
    expect(nextRowIndex('nextTask', -1, 3)).toBe(0)
    expect(nextRowIndex('nextTask', 1, 3)).toBe(2)
    expect(nextRowIndex('nextTask', 2, 3)).toBe(2)
    expect(nextRowIndex('previousTask', 0, 3)).toBe(0)
    expect(nextRowIndex('firstTask', 2, 3)).toBe(0)
    expect(nextRowIndex('lastTask', 0, 3)).toBe(2)
    expect(nextRowIndex('nextTask', 0, 0)).toBe(-1)
  })
})
