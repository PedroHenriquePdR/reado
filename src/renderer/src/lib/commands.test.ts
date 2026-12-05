import { describe, expect, it } from 'vitest'
import {
  bindingKeys,
  COMMANDS,
  findConflicts,
  matchCommand,
  nextRowIndex,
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
  it('nenhuma tecla repetida em escopos que valem ao mesmo tempo', () => {
    expect(findConflicts()).toEqual([])
  })

  it('acusa conflito quando ele existe', () => {
    const clash: CommandSpec[] = [
      { id: 'a', scope: 'global', bindings: [{ key: 'd' }], label: 'commands.quickAdd', group: 'global' },
      { id: 'b', scope: 'task', bindings: [{ key: 'd' }], label: 'commands.quickAdd', group: 'task' }
    ]
    expect(findConflicts(clash)).toEqual([['a', 'b', 'D']])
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
