import { createTranslator } from '@shared/i18n'
import { describe, expect, it, vi } from 'vitest'
import { buildTrayTemplate, priorityDotBitmap, trayTaskTitle, type TrayInput } from './tray-menu'

type Item = { label?: string; type?: string; enabled?: boolean; checked?: boolean; submenu?: Item[]; icon?: unknown }

const input = (over: Partial<TrayInput> = {}): TrayInput => ({
  t: createTranslator('pt-BR'),
  version: '0.9.0',
  overdue: [],
  today: [],
  sidebarHidden: [],
  favorites: [],
  stayInTray: true,
  actions: {
    open: vi.fn(),
    quickAdd: vi.fn(),
    openTask: vi.fn(),
    navigate: vi.fn(),
    openFavorite: vi.fn(),
    preferences: vi.fn(),
    toggleStayInTray: vi.fn(),
    quit: vi.fn()
  },
  icon: (priority) => `icon-${priority}`,
  ...over
})

/** Plan E51g: the original's tray menu. */
describe('menu da bandeja (E51g)', () => {
  it('sem tarefas: abrir, adicionar, navegação, favoritos, preferências, manter na bandeja e sair', () => {
    const menu = buildTrayTemplate(input()) as Item[]
    expect(menu.map((item) => item.label ?? item.type)).toEqual([
      'Abrir o ReaDo',
      'Adicionar tarefa',
      'separator',
      'Caixa de entrada',
      'Hoje',
      'Em breve',
      'Concluídas',
      'separator',
      'Favoritos',
      'separator',
      'Preferências',
      'Manter na bandeja',
      'separator',
      'Sair'
    ])
    expect(menu.find((item) => item.label === 'Favoritos')?.submenu).toEqual([{ label: 'Nenhum favorito', enabled: false }])
    expect(menu.find((item) => item.label === 'Manter na bandeja')).toMatchObject({ type: 'checkbox', checked: true })
  })

  it('tarefas atrasadas e de hoje, com título (desabilitado) e ícone pela prioridade', () => {
    const menu = buildTrayTemplate(
      input({
        overdue: [{ id: 'a', content: 'Atrasada', priority: 2 }],
        today: [{ id: 'b', content: 'Para hoje', priority: 1 }]
      })
    ) as Item[]
    const labels = menu.map((item) => item.label ?? item.type)
    expect(labels.slice(2, 8)).toEqual(['separator', 'Atrasadas', 'Atrasada', 'Hoje', 'Para hoje', 'separator'])
    expect(menu[3]).toMatchObject({ enabled: false })
    expect(menu[4]).toMatchObject({ icon: 'icon-2' })
  })

  it('no máximo 10 tarefas, e "Ver todas" leva a Hoje; visões escondidas na barra lateral saem', () => {
    const today = Array.from({ length: 13 }, (_, index) => ({ id: `t${index}`, content: `Tarefa ${index}`, priority: 4 as const }))
    const menu = buildTrayTemplate(input({ today, sidebarHidden: ['upcoming', 'inbox'] })) as Item[]
    const labels = menu.map((item) => item.label)
    expect(labels.filter((label) => label?.startsWith('Tarefa '))).toHaveLength(10)
    expect(labels).toContain('Ver todas (13)')
    expect(labels).not.toContain('Em breve')
    expect(labels).not.toContain('Caixa de entrada')
  })

  it('título cortado em 50 caracteres numa fronteira de palavra, como no original', () => {
    expect(trayTaskTitle('Curto')).toBe('Curto')
    const long = 'Revisar a proposta comercial do cliente antes da reunião de sexta'
    const cut = trayTaskTitle(long)
    expect(cut.length).toBeLessThanOrEqual(50)
    expect(cut).toBe('Revisar a proposta comercial do cliente antes da…')
  })
})

describe('ícone da prioridade (E51g)', () => {
  it('um disco colorido no meio e transparente nos cantos (BGRA)', () => {
    const bitmap = priorityDotBitmap(16, [209, 69, 59])
    expect(bitmap.length).toBe(16 * 16 * 4)
    const at = (x: number, y: number) => Array.from(bitmap.subarray((y * 16 + x) * 4, (y * 16 + x) * 4 + 4))
    expect(at(8, 8)).toEqual([59, 69, 209, 255])
    expect(at(0, 0)[3]).toBe(0)
  })
})
