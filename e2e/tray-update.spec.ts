import { expect, test } from '@playwright/test'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { BackupBuilder } from '../src/shared/testing/backup-builder'
import type { DesktopApi } from '../src/shared/api'
import { closeApp, createProfile, launchApp, runBackupImport, type AppHandle } from './helpers'

// Control the 300 ms debounce so that two IPC writes can share exactly one
// refresh even on a busy runner. Build and install real native menus.
async function watchTray(h: AppHandle) {
  const handle = await h.app.evaluateHandle(({ Tray, Menu }) => {
    // Inspector evaluation can interrupt a synchronous SQLite query. Dispatch
    // the timer and clicks from the main loop, like real Electron events.
    const nextTurn = () => new Promise<void>(resolve => setImmediate(resolve))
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
    const simulated = new Error('Falha de instalação simulada')
    let fail = false
    Menu.buildFromTemplate = template => {
      if (['Abrir o ReaDo', 'Open ReaDo'].includes(template[0]?.label ?? '') && template.some(item => item.submenu)) builds++
      return build(template)
    }
    Tray.prototype.setContextMenu = function (menu) {
      if (fail) {
        fail = false
        throw simulated
      }
      install.call(this, menu)
      installed++
      current = menu ?? undefined
    }
    // Never keep earlier menus alive just to compare their identities.
    const ids = new WeakMap<object, number>()
    let lastId = 0
    function identity(item: object) {
      if (!ids.has(item)) ids.set(item, ++lastId)
      return ids.get(item)!
    }
    function favorites() {
      const parent = current?.items.find(item => item.submenu)
      const child = parent?.submenu
      if (!current || !parent || !child || parent.menu !== current || child.items.some(item => item.menu !== child)) {
        throw new Error('Vínculo incorreto no menu de favoritos')
      }
      return { root: identity(current), parent: identity(parent), child: identity(child), title: parent.label,
        names: child.items.map(item => item.label), enabled: child.items.map(item => item.enabled) }
    }
    return {
      async flush(reject: boolean) {
        await nextTurn()
        if (!pending) throw new Error('Faltou agendar a atualização da bandeja')
        const run = pending
        pending = undefined
        // A failed refresh normally logs and keeps the last menu. A test
        // for an unchanged menu must not mistake that for success.
        const warn = console.warn
        const warnings: unknown[][] = []
        console.warn = (...args) => {
          if (!reject || !args.includes(simulated)) warnings.push(args)
          warn(...args)
        }
        fail = reject
        try {
          run()
        } finally {
          console.warn = warn
        }
        if (warnings.length) {
          const error = warnings[0].find(arg => arg instanceof Error)
          throw error ?? new Error('Aviso inesperado ao atualizar a bandeja')
        }
        if (fail) throw new Error('A tentativa de instalar o menu não ocorreu')
        return {
          builds, installed, labels: current?.items.map(item => item.label),
          checked: current?.items.find(item => item.type === 'checkbox')?.checked,
          ...favorites()
        }
      },
      async clickFavorite(index: number) {
        await nextTurn()
        const item = current?.items.find(entry => entry.submenu)?.submenu?.items[index]
        if (!item?.enabled) throw new Error('Favorito ausente ou desabilitado')
        item.click()
      },
      async click(name: string) {
        await nextTurn()
        const item = current?.items.find(entry => entry.label === name)
        if (!item) throw new Error('Item ausente')
        item.click()
        return item.checked
      }
    }
  })
  return {
    flush: (reject = false) => handle.evaluate((tray, reject) => tray.flush(reject), reject),
    clickFavorite: (index: number) => handle.evaluate((tray, index) => tray.clickFavorite(index), index),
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
    const before = await tray.flush()
    expect(before.checked).toBe(true)
    expect(await tray.click('Manter na bandeja')).toBe(false)
    const values = await h.page.evaluate(async () => {
      const api = (window as unknown as { rea: DesktopApi }).rea
      const before = await api.bootstrap()
      const after = await api.settings.update({ patch: { stayInTray: true } })
      if (!before.ok || !after.ok) throw new Error('Preferências indisponíveis')
      return [before.data.settings.stayInTray, after.data.stayInTray]
    })
    expect(values).toEqual([false, true])
    const after = await tray.flush()
    expect(after).toMatchObject({ installed: 2, checked: true })
    if (process.platform === 'linux') expect(after.child).toBe(before.child)
  } finally {
    await closeApp(h)
  }
})

function favoritesProfile(backup: BackupBuilder) {
  const profile = createProfile()
  const file = join(profile, 'favoritos.json')
  writeFileSync(file, backup.setting('language', 'pt-BR').toJSON(), 'utf8')
  runBackupImport(profile, file)
  return profile
}

test('E165c: preservar o submenu de favoritos entre tarefas e traduzir a opção vazia', async () => {
  const h = await launchApp(favoritesProfile(new BackupBuilder()), { env: { READO_LANGUAGE: '' } })
  try {
    const tray = await watchTray(h)
    await create(h, 'Um')
    const first = await tray.flush()
    expect(first).toMatchObject({ title: 'Favoritos', names: ['Nenhum favorito'], enabled: [false] })
    await create(h, 'Dois')
    expect(await tray.flush(true)).toEqual({ ...first, builds: 2 })
    await create(h, 'Fora do menu', null)
    const next = await tray.flush()
    expect(next).toMatchObject({ builds: 3, installed: 2, names: first.names, enabled: [false] })
    expect(next.labels).toContain('Dois')
    expect(next.root).not.toBe(first.root)
    expect(next.parent).not.toBe(first.parent)
    if (process.platform === 'linux') expect(next.child).toBe(first.child)

    const language = await h.page.evaluate(async () => {
      const result = await (window as unknown as { rea: DesktopApi }).rea.settings.update({ patch: { language: 'en' } })
      if (!result.ok) throw new Error(result.error)
      return result.data.language
    })
    expect(language).toBe('en')
    const english = await tray.flush()
    expect(english).toMatchObject({
      builds: 4, installed: 3, title: 'Favorites', names: ['No favorites'], enabled: [false]
    })
    expect(english.child).not.toBe(next.child)
    await create(h, 'Three')
    const last = await tray.flush()
    expect(last.labels).toContain('Three')
    if (process.platform === 'linux') expect(last.child).toBe(english.child)
  } finally {
    await closeApp(h)
  }
})

test('E165c: manter o destino dos favoritos após falha, troca de ID, nome e ordem', async () => {
  const name = 'Abrir o ReaDo'
  const backup = new BackupBuilder()
    .project('p1', name, { is_favorite: 1 })
    .project('p2', name)
    .project('p3', 'Viagem', { is_favorite: 1 })
    .label('l', 'rua', { is_favorite: 1 })
    .filter('f', 'Consulta', 'p1', { is_favorite: 1 })
  const h = await launchApp(favoritesProfile(backup))
  try {
    const tray = await watchTray(h)
    await h.page.evaluate(() => {
      const api = (window as unknown as { rea: DesktopApi }).rea
      api.onNavigate(target => { (window as Window & { __target?: unknown }).__target = target })
    })
    async function check(index: number, type: string, id: string) {
      await h.page.evaluate(() => { delete (window as Window & { __target?: unknown }).__target })
      await tray.clickFavorite(index)
      await expect.poll(() => h.page.evaluate(() => (window as Window & { __target?: unknown }).__target))
        .toEqual({ type, id })
    }
    async function swap(previous: string, next: string) {
      await h.page.evaluate(async ([previous, next]) => {
        const api = (window as unknown as { rea: DesktopApi }).rea
        for (const id of [previous, next]) {
          const result = await api.projects.update({ id, isFavorite: id === next })
          if (!result.ok) throw new Error(result.error)
        }
      }, [previous, next])
    }
    await create(h, 'Uma tarefa')
    const first = await tray.flush()
    expect(first).toMatchObject({ builds: 1, names: [name, 'Viagem', '@rua', 'Consulta'] })
    await swap('p1', 'p2')
    expect(await tray.flush(true)).toEqual({ ...first, builds: 2 })
    await check(0, 'project', 'p1')
    await swap('p2', 'p1')
    await create(h, 'Outra tarefa')
    const restored = await tray.flush()
    expect(restored.labels).toContain('Outra tarefa')
    if (process.platform === 'linux') expect(restored.child).toBe(first.child)
    await check(0, 'project', 'p1')

    await swap('p1', 'p2')
    const changed = await tray.flush()
    expect(changed.names).toEqual(first.names)
    expect(changed.child).not.toBe(restored.child)
    await check(0, 'project', 'p2')
    await h.page.evaluate(async () => {
      const result = await (window as unknown as { rea: DesktopApi }).rea.projects.update({ id: 'p2', name: 'Casa' })
      if (!result.ok) throw new Error(result.error)
    })
    const renamed = await tray.flush()
    expect(renamed.names).toEqual(['Casa', 'Viagem', '@rua', 'Consulta'])
    await h.page.evaluate(async () => {
      const result = await (window as unknown as { rea: DesktopApi }).rea.projects.reorder({
        items: [{ id: 'p3', childOrder: 2 }, { id: 'p2', childOrder: 3 }]
      })
      if (!result.ok) throw new Error(result.error)
    })
    const reordered = await tray.flush()
    expect(reordered.names).toEqual(['Viagem', 'Casa', '@rua', 'Consulta'])
    await check(0, 'project', 'p3')
    await check(1, 'project', 'p2')
    await check(2, 'label', 'l')
    await check(3, 'filter', 'f')
  } finally {
    await closeApp(h)
  }
})
