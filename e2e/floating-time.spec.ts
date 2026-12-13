import { expect, test, type Page } from '@playwright/test'
import { join } from 'node:path'
import type { DesktopApi } from '../src/shared/api'
import { closeApp, createProfile, launchApp, runBackupExport, runBackupImport } from './helpers'

async function schedule(page: Page) {
  return page.evaluate(async () => {
    const { rea } = window as unknown as { rea: DesktopApi }
    const created = await rea.tasks.create({
      content: 'Encontro semanal', dueDate: '2026-03-02',
      dueDatetime: new Date(2026, 2, 2, 9).toISOString(), recurrence: 'FREQ=WEEKLY;BYDAY=MO'
    })
    if (!created.ok) throw new Error(created.error)
    const relative = await rea.reminders.create({ taskId: created.data.id, relativeMinutes: 30 })
    if (!relative.ok) throw new Error(relative.error)
    const fixed = await rea.reminders.create({ taskId: created.data.id, remindAt: '2026-03-01T12:00:00.000Z' })
    if (!fixed.ok) throw new Error(fixed.error)
    return created.data
  })
}

async function readSchedule(page: Page, id: string) {
  return page.evaluate(async (taskId) => {
    const { rea } = window as unknown as { rea: DesktopApi }
    const snapshot = await rea.bootstrap()
    if (!snapshot.ok) throw new Error(snapshot.error)
    const task = snapshot.data.tasks.find((item) => item.id === taskId)
    const reminders = await rea.reminders.list(taskId)
    if (!reminders.ok) throw new Error(reminders.error)
    return {
      title: task?.content,
      day: task?.dueDate, iso: task?.dueDatetime,
      relative: reminders.data.find((item) => item.relativeMinutes === 30)?.remindAt,
      fixed: reminders.data.find((item) => item.relativeMinutes === null)?.remindAt
    }
  }, id)
}

test('E112: a mesma segunda às 9h em São Paulo, Tóquio e Nova York, com histórico', async () => {
  let handle = await launchApp(undefined, { env: { TZ: 'America/Sao_Paulo' } })
  try {
    const task = await schedule(handle.page)
    expect(task.dueDatetime).toBe('2026-03-02T12:00:00.000Z')
    await closeApp(handle, true)
    handle = await launchApp(handle.profile, { env: { TZ: 'Asia/Tokyo' } })
    expect(await readSchedule(handle.page, task.id)).toMatchObject({
      day: '2026-03-02', iso: '2026-03-02T00:00:00.000Z',
      relative: '2026-03-01T23:30:00.000Z', fixed: '2026-03-01T12:00:00.000Z'
    })
    await expect(handle.page.locator('[data-task-id="' + task.id + '"]')).toContainText('09:00')
    await handle.page.evaluate(async (id) => {
      const { rea } = window as unknown as { rea: DesktopApi }
      const result = await rea.tasks.update({ id, content: 'Encontro novo' })
      if (!result.ok) throw new Error(result.error)
    }, task.id)
    await closeApp(handle, true)
    handle = await launchApp(handle.profile, { env: { TZ: 'America/New_York' } })
    const due = {
      day: '2026-03-02', iso: '2026-03-02T14:00:00.000Z',
      relative: '2026-03-02T13:30:00.000Z', fixed: '2026-03-01T12:00:00.000Z'
    }
    expect(await readSchedule(handle.page, task.id)).toMatchObject({ ...due, title: 'Encontro novo' })
    for (const direction of ['undo', 'redo'] as const) {
      await handle.page.evaluate(async (action) => {
        const { rea } = window as unknown as { rea: DesktopApi }
        const result = await rea.history[action]()
        if (!result.ok) throw new Error(result.error)
      }, direction)
      expect(await readSchedule(handle.page, task.id)).toEqual({
        ...due, title: direction === 'undo' ? task.content : 'Encontro novo'
      })
    }
  } finally {
    await closeApp(handle)
  }
})

test('E112: o backup preserva a hora e o lembrete ao ser restaurado em outro fuso', async () => {
  const origin = await launchApp(undefined, { env: { TZ: 'America/Sao_Paulo' } })
  try {
    const task = await schedule(origin.page)
    await closeApp(origin, true)
    const path = join(origin.profile, 'copia.json')
    runBackupExport(origin.profile, path, 'America/Sao_Paulo')
    const destination = createProfile()
    runBackupImport(destination, path, 'Pacific/Kiritimati')
    const restored = await launchApp(destination, { env: { TZ: 'Pacific/Kiritimati' } })
    try {
      expect(await readSchedule(restored.page, task.id)).toMatchObject({
        day: '2026-03-02', iso: '2026-03-01T19:00:00.000Z',
        relative: '2026-03-01T18:30:00.000Z', fixed: '2026-03-01T12:00:00.000Z'
      })
      await expect(restored.page.locator('[data-task-id="' + task.id + '"]')).toContainText('09:00')
    } finally {
      await closeApp(restored)
    }
  } finally {
    await closeApp(origin)
  }
})

test('E112: com a janela aberta, a volta ao foco troca o fuso e preserva o rascunho', async () => {
  const handle = await launchApp(undefined, { env: { TZ: 'America/Sao_Paulo' } })
  const { app, page } = handle
  try {
    const task = await schedule(page)
    await page.reload()
    await page.getByRole('navigation').getByRole('button', { name: /^Entrada/ }).click()
    const row = page.locator('[data-task-id="' + task.id + '"]')
    await expect(row).toContainText('09:00')
    await page.keyboard.press('q')
    const editor = page.getByRole('dialog', { name: 'Adicionar tarefa' }).getByRole('textbox', { name: 'Adicionar tarefa' })
    await editor.fill('Esboço em andamento')
    const cdp = await page.context().newCDPSession(page)
    await app.evaluate(() => { process.env.TZ = 'Asia/Tokyo' })
    await cdp.send('Emulation.setTimezoneOverride', { timezoneId: 'Asia/Tokyo' })
    await page.evaluate(() => window.dispatchEvent(new Event('focus')))
    expect((await readSchedule(page, task.id)).iso).toBe('2026-03-02T00:00:00.000Z')
    await expect(editor).toHaveJSProperty('textContent', 'Esboço em andamento')
    // Change a second task to make the refresh observable even if the time looks identical.
    await page.evaluate(async () => {
      const { rea } = window as unknown as { rea: DesktopApi }
      await rea.tasks.create({ content: 'Chegou em Tóquio', dueDatetime: new Date(2026, 2, 2, 11).toISOString() })
    })
    await app.evaluate(() => { process.env.TZ = 'America/New_York' })
    await cdp.send('Emulation.setTimezoneOverride', { timezoneId: 'America/New_York' })
    await page.evaluate(() => window.dispatchEvent(new Event('focus')))
    await expect(page.locator('[data-task-id]').filter({ hasText: 'Chegou em Tóquio' })).toContainText('11:00')
    await expect(row).toContainText('09:00')
    await expect(editor).toHaveJSProperty('textContent', 'Esboço em andamento')
  } finally {
    await closeApp(handle)
  }
})
