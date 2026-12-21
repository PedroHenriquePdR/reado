import { expect, test } from '@playwright/test'
import type { ApiResult, DesktopApi } from '../src/shared/api'
import { closeApp, launchApp } from './helpers'

for (const ms of ['001', '999']) {
  test('E167b: restaurar o projeto mantém o subprojeto separado no mesmo milissegundo .' + ms, async () => {
    const h = await launchApp(undefined, { env: { TZ: 'America/Sao_Paulo' } })
    try {
      const { page } = h
      // The writer lives in the main process. Freeze only its no-argument
      // Date constructor while archiving. Keep timers and the page clock live.
      const instant = '2032-03-01T02:59:59.' + ms + 'Z'
      const release = await h.app.evaluateHandle((_, time) => {
        const original = Date
        globalThis.Date = new Proxy(original, {
          construct: (ctor, args) => Reflect.construct(ctor, args.length ? args : [time])
        })
        return () => { globalThis.Date = original }
      }, instant)
      try {
        await page.evaluate(async () => {
          const api = (window as unknown as { rea: DesktopApi }).rea
          const value = <T>(result: ApiResult<T>) => {
            if (!result.ok) throw new Error(result.error)
            return result.data
          }
          const root = value(await api.projects.create({ name: 'Casa E167b' }))
          const sub = value(await api.projects.create({ name: 'Cozinha E167b', parentId: root.id }))
          const leaf = value(await api.projects.create({ name: 'Armários E167b', parentId: sub.id }))
          value(await api.archive.archiveProject(leaf.id))
          value(await api.archive.archiveProject(root.id))
        })
      } finally {
        await release.evaluate(restore => restore())
        await release.dispose()
      }
      const before = await page.evaluate(async () => {
        const archive = await (window as unknown as { rea: DesktopApi }).rea.archive.list()
        if (!archive.ok) throw new Error(archive.error)
        return archive.data.projects.map(({ id, name, archivedAt }) => ({
          id, name, archivedAt, date: new Date(archivedAt).toISOString()
        }))
      })
      expect(before.map(row => row.date)).toEqual([instant, instant, instant])
      const find = (name: string) => before.find(row => row.name === name)!
      const house = find('Casa E167b')
      const kitchen = find('Cozinha E167b')
      const cabinets = find('Armários E167b')
      expect(house.archivedAt).toBe(kitchen.archivedAt)
      await page.getByRole('button', { name: 'Projetos arquivados' }).click()
      const main = page.getByRole('main')
      const root = main.getByText('Casa E167b', { exact: true }).locator('..')
      await expect(root).toContainText(/29.*fev.*2032/)
      await root.getByRole('button', { name: 'Restaurar' }).click()
      await expect(main.getByText('Casa E167b', { exact: true })).toHaveCount(0)
      await expect(main.getByText('Cozinha E167b', { exact: true })).toHaveCount(0)
      const archived = await page.evaluate(async () => {
        const response = await (window as unknown as { rea: DesktopApi }).rea.archive.list()
        if (!response.ok) throw new Error(response.error)
        return response.data.projects.map(project => project.name)
      })
      expect(archived).toEqual(['Armários E167b'])
      await expect(main.getByText('Armários E167b', { exact: true })).toBeVisible()
      expect(cabinets.archivedAt).not.toBe(house.archivedAt)
      const projects = await page.evaluate(async () => {
        const response = await (window as unknown as { rea: DesktopApi }).rea.bootstrap()
        if (!response.ok) throw new Error(response.error)
        return response.data.projects
      })
      expect(projects.find(p => p.id === house.id)?.parentId).toBeNull()
      expect(projects.find(p => p.id === kitchen.id)?.parentId).toBe(house.id)
      expect(projects.some(p => p.id === cabinets.id)).toBe(false)
    } finally {
      await closeApp(h)
    }
  })
}

test('E167b: a ponte mantém a fração completa ao confirmar a restauração', async () => {
  const h = await launchApp()
  try {
    const result = await h.page.evaluate(async () => {
      const api = (window as unknown as { rea: DesktopApi }).rea
      const value = <T>(result: ApiResult<T>) => {
        if (!result.ok) throw new Error(result.error)
        return result.data
      }
      const { id } = value(await api.projects.create({ name: 'Confirmação E167b' }))
      value(await api.archive.archiveProject(id))
      const before = value(await api.archive.list()).projects
      const at = before[0].archivedAt
      const refused = await api.archive.restoreProject(id, new Date(at).toISOString())
      const after = value(await api.archive.list()).projects
      if (!refused.ok) value(await api.archive.restoreProject(id, at))
      const end = value(await api.archive.list()).projects
      return { refused, before, after, end }
    })
    expect(result.refused).toMatchObject({ ok: false, code: 'task.editConflict' })
    expect(result.before).toHaveLength(1)
    expect(result.after).toEqual(result.before)
    expect(result.end).toEqual([])
  } finally {
    await closeApp(h)
  }
})
