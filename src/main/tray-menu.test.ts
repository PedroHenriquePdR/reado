import { describe, expect, it, vi } from 'vitest'
import { buildTrayTemplate, priorityDotBitmap, trayTaskTitle, trayMenuState, type TrayActions, type TrayInput } from './tray-menu'

type Item = { label?: string; type?: string; enabled?: boolean; checked?: boolean; submenu?: Item[]; icon?: unknown }

const input = (over: Partial<TrayInput> = {}): TrayInput => ({
  language: 'pt-BR',
  overdue: [],
  today: [],
  sidebarHidden: [],
  favorites: [],
  stayInTray: true,
  ...over
})

const actions = (): TrayActions => ({
  open: vi.fn(),
  quickAdd: vi.fn(),
  openTask: vi.fn(),
  navigate: vi.fn(),
  openFavorite: vi.fn(),
  preferences: vi.fn(),
  toggleStayInTray: vi.fn(),
  quit: vi.fn()
})

const template = (data: TrayInput, handlers = actions()) =>
  buildTrayTemplate(trayMenuState(data), handlers, priority => `icon-${priority}`)

/** Plan E51g: the original's tray menu. */
describe('menu da bandeja (E51g)', () => {
  it('sem tarefas: abrir, adicionar, navegação, favoritos, preferências, manter na bandeja e sair', () => {
    const menu = template(input()) as Item[]
    expect(menu.map((item) => item.label ?? item.type)).toEqual([
      'Abrir o ReaDo',
      'Adicionar tarefa',
      'separator',
      'Entrada',
      'Hoje',
      'Em breve',
      'Concluídas',
      'separator',
      'Favoritos',
      'separator',
      'Configurações',
      'Manter na bandeja',
      'separator',
      'Sair'
    ])
    expect(menu.find((item) => item.label === 'Favoritos')?.submenu).toEqual([{ label: 'Nenhum favorito', enabled: false }])
    expect(menu.find((item) => item.label === 'Manter na bandeja')).toMatchObject({ type: 'checkbox', checked: true })
  })

  it('tarefas atrasadas e de hoje, com título (desabilitado) e ícone pela prioridade', () => {
    const menu = template(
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
    const handlers = actions()
    const menu = template(input({ today, sidebarHidden: ['upcoming', 'inbox'] }), handlers) as Item[]
    const labels = menu.map((item) => item.label)
    expect(labels.filter((label) => label?.startsWith('Tarefa '))).toHaveLength(10)
    expect(labels).toContain('Ver todas (13)')
    const more = menu.find(item => item.label === 'Ver todas (13)') as { click: () => void }
    more.click()
    expect(handlers.navigate).toHaveBeenCalledExactlyOnceWith('today')
    expect(labels).not.toContain('Em breve')
    expect(labels).not.toContain('Entrada')
  })

  it('título cortado em 50 caracteres numa fronteira de palavra, como no original', () => {
    expect(trayTaskTitle('Curto')).toBe('Curto')
    const long = 'Revisar a proposta comercial do cliente antes da reunião de sexta'
    const cut = trayTaskTitle(long)
    expect(cut.length).toBeLessThanOrEqual(50)
    expect(cut).toBe('Revisar a proposta comercial do cliente antes da…')
  })
})

describe('dados visíveis da bandeja (E165b)', () => {
  const tasks = Array.from({ length: 24 }, (_, i) => ({
    id: String(i), content: 'Entrega ' + i, priority: 2, description: 'Não pertence ao menu'
  }))

  it('mantém os IDs e o total, sem manter tarefas excedentes ou outros campos', () => {
    const data = input({ overdue: tasks.slice(0, 8), today: tasks.slice(8) })
    const model = trayMenuState(data)
    expect(model.total).toBe(24)
    expect(model.overdue).toHaveLength(8)
    expect(model.today).toEqual([
      { id: '8', title: 'Entrega 8', priority: 2 },
      { id: '9', title: 'Entrega 9', priority: 2 }
    ])
    expect(JSON.stringify(model)).not.toContain('Não pertence ao menu')
    expect(trayMenuState(input({ overdue: tasks, today: tasks }))).toMatchObject({ total: 48, today: [] })
    const changed = tasks.map((task, i) => i < 10 ? task : { ...task, id: 'outro-' + i, content: 'Fora' })
    expect(trayMenuState(input({ overdue: changed.slice(0, 8), today: changed.slice(8) }))).toEqual(model)
    expect(trayMenuState(input({ overdue: tasks.slice(0, 9), today: tasks.slice(9) }))).not.toEqual(model)
  })

  it('usa os comandos corretos mesmo com títulos iguais e mantém a ordem dos favoritos', () => {
    const handlers = actions()
    const data = input({
      today: [{ id: '1', content: 'Igual', priority: 3 }, { id: '2', content: 'Igual', priority: 1 }],
      favorites: [
        { kind: 'label', id: 'l', name: 'Igual' },
        { kind: 'filter', id: 'f', name: 'Igual' },
        ...Array.from({ length: 9 }, (_, i) => ({ kind: 'project' as const, id: 'p' + i, name: 'Grupo ' + i }))
      ]
    })
    const items = template(data, handlers)
    const click = (item: unknown) => (item as { click: () => void }).click()
    const tasks = items.filter(item => item.label === 'Igual')
    expect(tasks.map(t => t.icon)).toEqual(['icon-3', 'icon-1'])
    tasks.forEach(click)
    expect(handlers.openTask).toHaveBeenNthCalledWith(1, '1')
    expect(handlers.openTask).toHaveBeenNthCalledWith(2, '2')
    const favorites = items.find(item => item.label === 'Favoritos')?.submenu as Item[]
    expect(favorites).toHaveLength(11)
    favorites.forEach(click)
    expect(handlers.openFavorite).toHaveBeenNthCalledWith(1, 'label', 'l')
    expect(handlers.openFavorite).toHaveBeenNthCalledWith(2, 'filter', 'f')
    expect(handlers.openFavorite).toHaveBeenNthCalledWith(11, 'project', 'p8')
  })

  it('distingue o idioma, as vistas, os atalhos efetivos, a identidade, a cor e as ações', () => {
    const base = input({ today: [tasks[0]], favorites: [{ kind: 'project', id: 'p', name: 'Cliente' }] })
    const model = trayMenuState(base)
    const variants: Partial<TrayInput>[] = [
      { language: 'en' }, { sidebarHidden: ['inbox'] }, { showAppAccelerator: 'Ctrl+Shift+X' },
      { quickAddAccelerator: 'Ctrl+Shift+A' }, { stayInTray: false },
      { today: [{ ...tasks[0], priority: 3 }] }, { today: [{ ...tasks[0], id: 'outro' }] },
      { favorites: [{ kind: 'filter', id: 'p', name: 'Cliente' }] },
      { favorites: [{ kind: 'project', id: 'outro', name: 'Cliente' }] },
      { favorites: [{ kind: 'project', id: 'p', name: 'Outro' }] }
    ]
    for (const patch of variants) expect(trayMenuState({ ...base, ...patch })).not.toEqual(model)
    const english = template({ ...base, language: 'en' })
    expect(english.map(item => item.label)).toContain('Today')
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
