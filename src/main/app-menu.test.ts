import { createTranslator } from '@shared/i18n'
import { describe, expect, it, vi } from 'vitest'
import { buildAppMenuTemplate, nextZoomLevel, type AppMenuActions } from './app-menu'

const actions = (): AppMenuActions => ({
  back: vi.fn(),
  forward: vi.fn(),
  zoom: vi.fn(),
  toggleOnTop: vi.fn(),
  preferences: vi.fn(),
  shortcuts: vi.fn(),
  logs: vi.fn(),
  print: vi.fn()
})

type Item = { label?: string; role?: string; accelerator?: string; type?: string; checked?: boolean; submenu?: Item[] }
const find = (items: Item[], label: string): Item | undefined => items.find((item) => item.label === label)

/** Plan E51a: the original's menu on Linux and Windows too. */
describe('menu da aplicação (E51a)', () => {
  const t = createTranslator('pt-BR')

  it('Linux e Windows: Arquivo, Editar, Exibir, Janela e Ajuda, como no original', () => {
    const menu = buildAppMenuTemplate({ platform: 'linux', t, alwaysOnTop: false, appName: 'ReaDo', actions: actions() }) as Item[]
    expect(menu.map((item) => item.label)).toEqual(['Arquivo', 'Editar', 'Exibir', 'Janela', 'Ajuda'])
    const view = find(menu, 'Exibir')?.submenu ?? []
    expect(find(view, 'Voltar')?.accelerator).toBe('Alt+Left')
    expect(find(view, 'Avançar')?.accelerator).toBe('Alt+Right')
    expect(find(view, 'Tamanho original')?.accelerator).toBe('CmdOrCtrl+0')
    expect(find(view, 'Aumentar zoom')?.accelerator).toBe('CmdOrCtrl+=')
    expect(find(view, 'Diminuir zoom')?.accelerator).toBe('CmdOrCtrl+-')
    expect(view.some((item) => item.role === 'togglefullscreen')).toBe(true)
    const edit = find(menu, 'Editar')?.submenu ?? []
    expect(edit.map((item) => item.role).filter(Boolean)).toEqual(['cut', 'copy', 'paste', 'pasteAndMatchStyle', 'selectAll'])
    const file = find(menu, 'Arquivo')?.submenu ?? []
    expect(find(file, 'Imprimir…')?.accelerator).toBe('CmdOrCtrl+P')
  })

  it('Janela: manter no topo com Ctrl+F11, marcado conforme o estado', () => {
    const menu = buildAppMenuTemplate({ platform: 'win32', t, alwaysOnTop: true, appName: 'ReaDo', actions: actions() }) as Item[]
    const onTop = find(find(menu, 'Janela')?.submenu ?? [], 'Manter no topo')
    expect(onTop).toMatchObject({ type: 'checkbox', checked: true, accelerator: 'Ctrl+F11' })
  })

  it('macOS: o menu do app vem primeiro, com Preferências em Cmd+,', () => {
    const menu = buildAppMenuTemplate({ platform: 'darwin', t, alwaysOnTop: false, appName: 'ReaDo', actions: actions() }) as Item[]
    expect(menu[0].label).toBe('ReaDo')
    expect(find(menu[0].submenu ?? [], 'Configurações…')?.accelerator).toBe('Cmd+,')
    expect(find(find(menu, 'Exibir')?.submenu ?? [], 'Voltar')?.accelerator).toBe('Cmd+[')
  })

  it('em inglês, pelo catálogo', () => {
    const menu = buildAppMenuTemplate({ platform: 'linux', t: createTranslator('en'), alwaysOnTop: false, appName: 'ReaDo', actions: actions() }) as Item[]
    expect(menu.map((item) => item.label)).toEqual(['File', 'Edit', 'View', 'Window', 'Help'])
  })
})

describe('zoom (E51b)', () => {
  it('meio nível por passo, entre -3 e 5; 0 é o tamanho original', () => {
    expect(nextZoomLevel(0, 'in')).toBe(0.5)
    expect(nextZoomLevel(0, 'out')).toBe(-0.5)
    expect(nextZoomLevel(2.5, 'reset')).toBe(0)
    expect(nextZoomLevel(5, 'in')).toBe(5)
    expect(nextZoomLevel(-3, 'out')).toBe(-3)
  })
})
