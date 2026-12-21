import { expect, test } from '@playwright/test'
import type { DesktopApi } from '../src/shared/api'
import { closeApp, launchApp, type AppHandle } from './helpers'

// Control the 300 ms debounce so that two IPC writes can share exactly one
// refresh even on a busy runner. Build and install real native menus.
async function watchTray(h: AppHandle) {
  const handle = await h.app.evaluateHandle(({ Tray, Menu }) => {
    const original = globalThis.setTimeout
    let pending: (() => void) | undefined
    globalThis.setTimeout = ((callback: () => void, delay: number, ...args: unknown[]) => {
      if (delay !== 300) return original(callback, delay, ...args)
      const timer = original(() => { throw new Error('Atualização sem conferência') }, 60_000)
      pending = () => {
        clearTimeout(timer)
        callback()
      }
      return timer
    }) as typeof setTimeout
    const build = Menu.buildFromTemplate.bind(Menu)
    const install = Tray.prototype.setContextMenu
    let current: Electron.Menu | undefined
    let builds = 0
    let installed = 0
    let fail = false
    Menu.buildFromTemplate = template => {
      if (template[0]?.label === 'Abrir o ReaDo') builds++
      return build(template)
    }
    Tray.prototype.setContextMenu = function (menu) {
      if (fail) {
        fail = false
        throw new Error('Falha de instalação simulada')
      }
      install.call(this, menu)
      installed++
      current = menu ?? undefined
    }
    const checkbox = () => current?.items.find(item => item.type === 'checkbox' && item.label === 'Manter na bandeja')
    return {
      flush(reject: boolean) {
        if (!pending) throw new Error('Faltou agendar a atualização da bandeja')
        const run = pending
        pending = undefined
        fail = reject
        run()
        if (fail) throw new Error('A tentativa de instalar o menu não ocorreu')
        return { builds, installed, labels: current?.items.map(item => item.label), checked: checkbox()?.checked }
      },
      click(name: string) {
        const item = current?.items.find(entry => entry.label === name)
        if (!item) throw new Error('Item ausente')
        item.click()
        return item.checked
      }
    }
  })
  return {
    flush: (reject = false) => handle.evaluate((tray, reject) => tray.flush(reject), reject),
    click: (name: string) => handle.evaluate((tray, name) => tray.click(name), name)
  }
}

async function create(h: AppHandle, content: string, dueDate: string | null = '2025-01-10') {
  return h.page.evaluate(async input => {
    const result = await (window as unknown as { rea: DesktopApi }).rea.tasks.create(input)
    if (!result.ok) throw new Error(result.error)
    return result.data.id
  }, { content, dueDate })
}

test('E165b: poupar menus idênticos e abrir a nova tarefa mesmo com o mesmo título', async () => {
  const h = await launchApp()
  try {
    const tray = await watchTray(h)
    const name = 'Conferir contrato'
    const first = await create(h, name)
    const one = await tray.flush()
    expect(one.labels).toContain(name)
    expect(one).toMatchObject({ builds: 1, installed: 1 })
    await create(h, 'Sem vencimento', null)
    expect(await tray.flush()).toEqual(one)

    await h.page.evaluate(async id => {
      const result = await (window as unknown as { rea: DesktopApi }).rea.tasks.delete(id)
      if (!result.ok) throw new Error(result.error)
    }, first)
    const second = await create(h, name)
    expect(second).not.toBe(first)
    const two = await tray.flush()
    expect(two.labels).toEqual(one.labels)
    expect(two).toMatchObject({ builds: 2, installed: 2 })
    // Direct IPC writes bypassed this renderer's task store. Read the
    // current list before observing native navigation in that same window.
    await h.page.reload()
    await h.page.getByRole('button', { name: /^Entrada/ }).first().click()
    await expect(h.page.locator('[data-task-id="' + second + '"]').getByText(name, { exact: true })).toBeVisible()
    await h.page.evaluate(() => {
      const api = (window as unknown as { rea: DesktopApi }).rea
      api.onNavigate(target => { (window as Window & { __target?: unknown }).__target = target })
    })
    await tray.click(name)
    await expect.poll(() => h.page.evaluate(() => (window as Window & { __target?: unknown }).__target))
      .toEqual({ type: 'task', id: second })
    const dialog = h.page.getByRole('dialog', { name: 'Detalhes da tarefa' })
    await expect(dialog).toBeVisible()
    await expect(dialog.locator('[data-detail-task-id]')).toHaveAttribute('data-detail-task-id', second)
  } finally {
    await closeApp(h)
  }
})

test('E165b: conferir o total além da décima tarefa e repetir uma instalação que falhou', async () => {
  const h = await launchApp()
  try {
    const tray = await watchTray(h)
    const ids = new Map<string, string>()
    for (let i = 1; i <= 11; i++) ids.set('Entrega ' + i, await create(h, 'Entrega ' + i))
    const first = await tray.flush()
    expect(first.labels?.filter(t => t.startsWith('Entrega '))).toHaveLength(10)
    expect(first.labels).toContain('Ver todas (11)')
    const extra = await create(h, 'Outra', '2025-01-11')
    expect(await tray.flush(true)).toMatchObject({ builds: 2, installed: 1, labels: first.labels })
    await create(h, 'Nova edição', null)
    const after = await tray.flush()
    expect(after).toMatchObject({ builds: 3, installed: 2 })
    expect(after.labels).toEqual(first.labels?.map(text => text === 'Ver todas (11)' ? 'Ver todas (12)' : text))

    const visible = first.labels!.filter(label => ids.has(label))
    const hidden = [...ids.keys()].filter(name => !visible.includes(name))
    expect(hidden).toHaveLength(1)
    await h.page.evaluate(async ids => {
      for (const id of ids) {
        const result = await (window as unknown as { rea: DesktopApi }).rea.tasks.delete(id)
        if (!result.ok) throw new Error(result.error)
      }
    }, [extra, ids.get(visible[0])!])
    const ten = await tray.flush()
    expect(ten).toMatchObject({ builds: 4, installed: 3 })
    expect(ten.labels?.filter(label => label.startsWith('Entrega '))).toEqual([...visible.slice(1), hidden[0]])
    expect(ten.labels?.some(label => label.startsWith('Ver todas'))).toBe(false)
  } finally {
    await closeApp(h)
  }
})

test('E165b: reverter a opção nas Configurações antes de atualizar o checkbox da bandeja', async () => {
  const h = await launchApp()
  try {
    const tray = await watchTray(h)
    await create(h, 'Observar a preferência')
    expect((await tray.flush()).checked).toBe(true)
    expect(await tray.click('Manter na bandeja')).toBe(false)
    const values = await h.page.evaluate(async () => {
      const api = (window as unknown as { rea: DesktopApi }).rea
      const before = await api.bootstrap()
      const after = await api.settings.update({ patch: { stayInTray: true } })
      if (!before.ok || !after.ok) throw new Error('Preferências indisponíveis')
      return [before.data.settings.stayInTray, after.data.stayInTray]
    })
    expect(values).toEqual([false, true])
    expect(await tray.flush()).toMatchObject({ installed: 2, checked: true })
  } finally {
    await closeApp(h)
  }
})
