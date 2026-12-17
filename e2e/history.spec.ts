import { expect, test, type Locator, type Page } from '@playwright/test'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { DesktopApi } from '../src/shared/api'
import { IPC } from '../src/shared/ipc'
import { BackupBuilder } from '../src/shared/testing/backup-builder'
import { closeApp, createProfile, hold, launchApp, runBackupImport, type AppHandle } from './helpers'

const main = (page: Page) => page.getByRole('main')
const button = (root: Page | Locator, name: string) => root.getByRole('button', { name, exact: true })
const box = (locator: Locator) => locator.evaluate(n => {
  const { x, y, width, height } = n.getBoundingClientRect()
  return [x, y, width, height].map(Math.round)
})
const rows = (page: Page) => main(page).locator('[data-activity]')
const showMore = (page: Page) => button(main(page), 'Carregar mais')
const chooseProject = (page: Page) => main(page).getByRole('button', { name: /^Projeto: / })
const archive = (page: Page) => button(page, 'Projetos arquivados').click()
const completed = (page: Page) => main(page).getByRole('listitem').filter({ hasText: 'Você concluiu' })
const frame = (page: Page) => page.evaluate(() => new Promise<void>(resolve =>
  requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))

function sample(theme: 'light' | 'dark' = 'light') {
  return new BackupBuilder().setting('theme', theme).setting('language', 'pt-BR').setting('startOfWeek', 'sunday')
    .project('sul', 'Sul').project('norte', 'Norte').project('beta', 'Café', { parent_id: 'sul' })
    .project('alfa', 'Café', { parent_id: 'norte' }).task('a', 'Anotar')
}

async function open(data = sample()) {
  const profile = createProfile()
  const file = join(profile, 'historico.json')
  writeFileSync(file, data.toJSON())
  runBackupImport(profile, file)
  const handle = await launchApp(profile, { language: 'pt-BR' })
  const { page } = handle
  try {
    await page.setViewportSize({ width: 1440, height: 900 })
    return handle
  } catch (error) {
    await closeApp(handle)
    throw error
  }
}

async function go(page: Page, key: 'a' | 'c') {
  await page.keyboard.press('g')
  await page.keyboard.press(key)
  await expect(main(page).getByRole('heading', { level: 1, name: key === 'c' ? 'Concluídas' : /^Relatórios/ })).toBeVisible()
}

async function events(page: Page, count: number) {
  await page.evaluate(async count => {
    const api = (window as unknown as { rea: DesktopApi }).rea
    const r = await api.tasks.createMany(Array.from({ length: count }, (_, i) => ({
      content: 'Evento ' + String(i).padStart(3, '0'), projectId: i === 0 ? 'alfa' : null
    })))
    if (!r.ok) throw new Error(r.error)
  }, count)
}

async function another(h: AppHandle, target = 'inbox') {
  const pending = h.app.waitForEvent('window')
  await h.page.evaluate(async target => {
    const result = await (window as unknown as { rea: DesktopApi }).rea.desktop.openWindow(target)
    if (!result.ok) throw new Error(result.error)
  }, target)
  const page = await pending
  await expect(main(page).getByRole('heading', { level: 1 })).toBeVisible()
  return page
}

const focusDay = async (page: Page, day: string) => {
  const instant = await page.evaluate(key => new Date(key + 'T12:45:00').getTime(), day)
  await page.clock.setFixedTime(instant)
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
}

for (const theme of ['light', 'dark'] as const) {
  test('E152: relatórios, filtros e linhas nas duas larguras em ' + theme, async () => {
    const h = await open(sample(theme))
    try {
      const { page } = h
      await events(page, 16)
      await go(page, 'a')
      const list = rows(page)
      await expect(list).toHaveCount(16)
      expect((await box(main(page).locator('h1 button'))).slice(0, 2)).toEqual([484, 62])
      const download = button(main(page), 'Exportar')
      const label = download.locator('span')
      for (const family of ['', 'DejaVu Sans', 'Liberation Sans', 'monospace']) {
        await label.evaluate((el, family) => {
          el.style.fontFamily = family
          el.style.letterSpacing = family === 'monospace' ? '3px' : ''
        }, family)
        const [, y, width, height] = await box(download)
        const right = await download.evaluate(el => Math.round(el.getBoundingClientRect().right))
        const textWidth = await label.evaluate(el => el.getBoundingClientRect().width)
        // The right edge stays next to More. A wider system label may
        // expand the control past 105, with room for the icon and gap.
        expect([right, y, height]).toEqual([1381, 12, 32])
        expect(width).toBe(Math.round(Math.max(105, 24 + 6 + textWidth + 10)))
        expect((await box(download.locator('svg'))).slice(-2)).toEqual([24, 24])
      }
      await label.evaluate(el => {
        el.style.removeProperty('font-family')
        el.style.removeProperty('letter-spacing')
      })
      expect((await box(chooseProject(page))).slice(0, 2)).toEqual([453, 107])
      expect((await box(chooseProject(page)))[3]).toBe(28)
      expect((await box(main(page).locator('h2').first()))[3]).toBe(32)
      expect((await box(list.first())).slice(-2)).toEqual([800, 49])
      await button(main(page), 'Todas as ações').click()
      const actions = page.getByRole('dialog', { name: 'Filtrar por ação' })
      expect((await box(actions)).slice(-2)).toEqual([299, 376])
      await expect(actions.getByRole('textbox')).toBeFocused()
      await actions.getByRole('textbox').fill('inexistente')
      await expect(actions.getByRole('status')).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(button(main(page), 'Todas as ações')).toBeFocused()
      await page.setViewportSize({ width: 600, height: 480 })
      await expect.poll(async () => (await box(list.first())).slice(-2)).toEqual([473, 69])
      expect((await box(button(main(page), 'Exportar'))).slice(-2)).toEqual([32, 32])
      await list.last().scrollIntoViewIfNeeded()
      await expect(list.last()).toBeInViewport()
      expect(await main(page).evaluate(n => n.scrollWidth - n.clientWidth)).toBe(0)
    } finally {
      await closeApp(h)
    }
  })

  test('E152: busca e restauração no arquivo em ' + theme, async () => {
    const data = sample(theme)
    for (let i = 0; i < 32; i++) data.task('x' + i, 'Ação ' + i, { archived_at: '2031-06-30T15:00:00.000Z' })
    const h = await open(data)
    try {
      const { page } = h
      await archive(page)
      const find = main(page).getByRole('searchbox', { name: 'Buscar nos arquivados' })
      await expect(find).toBeVisible()
      expect((await box(find.locator('..')))).toEqual([453, 148, 800, 32])
      const item = main(page).getByText('Ação 31', { exact: true })
      await item.scrollIntoViewIfNeeded()
      expect((await box(item.locator('..'))).slice(-2)).toEqual([800, 52])
      await page.setViewportSize({ width: 600, height: 480 })
      await find.fill('sem resultado')
      await expect(main(page).getByRole('status')).toContainText('Nenhum resultado')
      await find.fill('acao 31')
      await expect(button(main(page), 'Restaurar')).toHaveCount(1)
      const restore = button(main(page), 'Restaurar')
      await restore.focus()
      await page.keyboard.press('Shift+F10')
      await expect(page.getByRole('menuitem', { name: 'Excluir' })).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(restore).toBeFocused({ timeout: 1400 })
      await page.keyboard.press('Shift+F10')
      await page.getByRole('menuitem', { name: 'Excluir' }).click()
      await expect(page.getByRole('alertdialog')).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(item).toBeVisible()
      await expect(restore).toBeFocused({ timeout: 1400 })
      await restore.click()
      await expect(item).toHaveCount(0)
      await expect(find).toBeFocused()
      await find.fill('')
      await expect(button(main(page), 'Restaurar')).toHaveCount(31)
    } finally {
      await closeApp(h)
    }
  })
}

test('E152: mais de 500 ocorrências empatadas, sem reabrir nem duplicar a última', async () => {
  const data = sample()
  for (let i = 0; i < 501; i++) {
    const id = 'c' + String(i).padStart(3, '0')
    data.completion(id, 'a', id, '2032-02-29T15:10:00.000Z', '2032-02-29', { is_recurring: 1 })
  }
  const h = await open(data)
  try {
    const { page } = h
    await go(page, 'c')
    const list = completed(page)
    await expect(list).toHaveCount(50)
    for (let i = 1; i <= 10; i++) {
      await showMore(page).click()
      await expect(list).toHaveCount(Math.min(50 * (i + 1), 501))
    }
    await expect(showMore(page)).toHaveCount(0)
    await expect(list.locator('button')).toHaveCount(0)
    await expect(list.first()).toContainText('c500')
    await expect(list.last()).toContainText('c000')
    expect(new Set(await list.allTextContents()).size).toBe(501)
  } finally {
    await closeApp(h)
  }
})

test('E152: Concluídas acompanha a meia-noite e filtra por um dia de fevereiro bissexto', async () => {
  const h = await open(sample()
    .completion('x', 'a', 'De ontem', '2032-02-29T15:00:00.000Z', '2032-02-29')
    .completion('y', 'a', 'De hoje', '2032-03-01T15:00:00.000Z', '2032-03-01'))
  try {
    const { page } = h
    await focusDay(page, '2032-02-29')
    await go(page, 'c')
    await button(main(page), 'Data: Qualquer data').click()
    const dates = page.getByRole('dialog', { name: 'Filtrar por data' })
    await dates.getByRole('radio', { name: 'Hoje', exact: true }).click()
    await expect(completed(page)).toHaveCount(1)
    await expect(completed(page)).toContainText('De ontem')
    await focusDay(page, '2032-03-01')
    await expect(completed(page)).toContainText('De hoje')
    await button(main(page), 'Data: Hoje').click()
    await dates.getByRole('radio', { name: 'Mês passado' }).click()
    await expect(completed(page)).toContainText('De ontem')
    await button(main(page), 'Data: Mês passado').click()
    await dates.locator('[data-day="2032-03-01"]').click()
    await expect(completed(page)).toContainText('De hoje')
    await expect(main(page).getByRole('button', { name: /^Data: / })).toBeFocused()
  } finally {
    await closeApp(h)
  }
})

test('E152: projetos homônimos no fim da lista, busca sem acento e foco', async () => {
  const data = sample().completion('x', 'a', 'No sul', '2032-02-29T13:00:00.000Z', '2032-02-29', { project_id: 'beta' })
    .completion('y', 'a', 'No norte', '2032-02-29T14:00:00.000Z', '2032-02-29', { project_id: 'alfa' })
  for (let i = 0; i < 32; i++) data.project('p' + i, 'Projeto ' + i)
  const h = await open(data)
  try {
    const { page } = h
    await go(page, 'c')
    await expect(completed(page)).toHaveCount(2)
    await chooseProject(page).click()
    const search = page.getByRole('combobox', { name: 'Buscar projeto' })
    const project = page.getByRole('dialog', { name: 'Projeto', exact: true })
    await expect(search).toBeFocused()
    expect((await box(project)).slice(-2)).toEqual([285, 331])
    await search.press('End')
    await expect(project.getByRole('option').last()).toBeInViewport()
    await search.fill('cafe')
    await expect(project.getByRole('option')).toHaveCount(2)
    await project.getByRole('option').filter({ hasText: 'Norte' }).click()
    await expect(completed(page)).toHaveCount(1)
    await expect(completed(page)).toContainText('No norte')
    await expect(chooseProject(page)).toBeFocused()
    await chooseProject(page).click()
    await search.fill('não há')
    await expect(project.getByRole('status')).toBeVisible()
    await search.press('Escape')
    await expect(chooseProject(page)).toBeFocused()
  } finally {
    await closeApp(h)
  }
})

async function projectOption(page: Page, name: string) {
  await chooseProject(page).click()
  await page.getByRole('option', { name, exact: true }).or(page.getByRole('menuitem', { name, exact: true })).click()
}

test('E152: abrir a atividade da Entrada em outra janela mantém o filtro', async () => {
  const h = await open()
  try {
    const { page } = h
    await events(page, 3)
    await go(page, 'a')
    await projectOption(page, 'Entrada')
    await expect(rows(page)).toHaveCount(2)
    const pending = h.app.waitForEvent('window')
    await page.keyboard.press('Control+Shift+N')
    const other = await pending
    await expect(chooseProject(other)).toHaveAccessibleName('Projeto: Entrada')
    await expect(rows(other)).toHaveCount(2)
    await expect(rows(other).filter({ hasText: 'Evento 000' })).toHaveCount(0)
  } finally {
    await closeApp(h)
  }
})

test('E152: dois cliques pedem uma página e uma resposta tardia não contamina o projeto atual', async () => {
  const h = await open()
  try {
    const { page } = h
    await events(page, 54)
    await go(page, 'a')
    await expect(rows(page)).toHaveCount(50)
    const gate = await hold(h, page, IPC.activityList)
    await showMore(page).evaluate(button => {
      for (let i = 0; i < 2; i++) (button as HTMLButtonElement).click()
    })
    await expect.poll(gate.count).toBeGreaterThan(0)
    await frame(page)
    const requested = await gate.count()
    await gate.release()
    await projectOption(page, 'Sul')
    await expect(rows(page)).toHaveCount(0)
    await gate.reply({ ok: true, data: { items: [{
      objectType: 'task', eventType: 'added', id: 1, objectId: 'x', taskId: 'x',
      title: 'Resposta anterior', projectId: 'alfa', eventDate: '2031-07-12T13:00:00.000Z'
    }], nextBefore: 1 } })
    await frame(page)
    await expect(rows(page)).toHaveCount(0)
    await expect(showMore(page)).toHaveCount(0)
    expect(requested).toBe(1)
    await expect(button(main(page), 'Exportar')).toBeDisabled()
  } finally {
    await closeApp(h)
  }
})

test('E152: a exportação espera o filtro e o erro permite tentar novamente sem exibir os dados anteriores', async () => {
  const h = await open()
  try {
    const { page } = h
    await events(page, 3)
    await go(page, 'a')
    await expect(rows(page)).toHaveCount(3)
    const gate = await hold(h, page, IPC.activityList)
    await projectOption(page, 'Entrada')
    await gate.request()
    await expect(button(main(page), 'Exportar')).toBeDisabled()
    await expect(rows(page)).toHaveCount(0)
    await gate.reply()
    await expect(button(main(page), 'Exportar')).toBeDisabled()
    await expect(rows(page)).toHaveCount(0)
    await button(main(page), 'Tentar novamente').click()
    await expect(rows(page)).toHaveCount(2)
    const content = await hold(h, page, IPC.activityExport)
    await button(main(page), 'Exportar').click()
    await content.request()
    const input = await content.input() as { markdown: string }
    expect(input.markdown).not.toContain('Evento 000')
    expect(input.markdown).toContain('Evento 001')
    await content.reply({ ok: true, data: { path: null } })
  } finally {
    await closeApp(h)
  }
})

test('E152: exportar inclui as páginas que ainda não foram abertas', async () => {
  const h = await open()
  try {
    const { page } = h
    await events(page, 111)
    await go(page, 'a')
    await expect(rows(page)).toHaveCount(50)
    const content = await hold(h, page, IPC.activityExport)
    await button(main(page), 'Exportar').click()
    await content.request()
    const input = await content.input() as { markdown: string }
    const names = input.markdown.match(/Evento \d{3}/g) ?? []
    expect(names).toHaveLength(111)
    expect(new Set(names).size).toBe(111)
    await content.reply({ ok: true, data: { path: null } })
    await expect(rows(page)).toHaveCount(50)
  } finally {
    await closeApp(h)
  }
})

test('E152: um filtro novo cancela a preparação do Markdown antes do diálogo', async () => {
  const h = await open()
  try {
    const { page } = h
    await events(page, 52)
    await go(page, 'a')
    await expect(rows(page)).toHaveCount(50)
    const gate = await hold(h, page, IPC.activityList)
    const save = await hold(h, page, IPC.activityExport)
    await button(main(page), 'Exportar').click()
    await gate.request()
    await gate.release()
    await projectOption(page, 'Entrada')
    await expect(chooseProject(page)).toHaveAccessibleName('Projeto: Entrada')
    await gate.reply({ ok: true, data: { items: [], nextBefore: null } })
    await frame(page)
    expect(await save.count()).toBe(0)
    await expect(button(main(page), 'Exportar')).toBeEnabled()
    await save.reply()
  } finally {
    await closeApp(h)
  }
})

test('E152: ao restaurar em outra janela a confirmação antiga some e uma nova exclusão atrasada é recusada', async () => {
  const stamp = '2032-02-29T14:19:00.000Z'
  const h = await open(sample().task('x', 'Recuperar', { archived_at: stamp }))
  try {
    const { page } = h
    const other = await another(h)
    await page.bringToFront()
    await archive(page)
    const item = main(page).getByText('Recuperar', { exact: true })
    await item.click({ button: 'right' })
    await page.getByRole('menuitem', { name: 'Excluir' }).click()
    const alert = page.getByRole('alertdialog')
    await expect(alert).toBeVisible()
    await other.evaluate(async () => {
      const result = await (window as unknown as { rea: DesktopApi }).rea.archive.restoreTasks({ ids: ['x'] })
      if (!result.ok) throw new Error(result.error)
    })
    await expect(item).toHaveCount(0)
    await expect(alert).toHaveCount(0)
    const refused = await page.evaluate(async stamp => {
      const api = (window as unknown as { rea: DesktopApi }).rea
      const reply = await api.tasks.delete('x', stamp)
      const result = await api.bootstrap()
      return [reply.ok, result.ok && result.data.tasks.some(item => item.id === 'x')]
    }, stamp)
    expect(refused).toEqual([false, true])
  } finally {
    await closeApp(h)
  }
})

test('E152: a resposta antiga do arquivo não oculta uma tarefa recém-arquivada', async () => {
  const h = await open()
  try {
    const { page } = h
    const other = await another(h)
    await page.bringToFront()
    const gate = await hold(h, page, IPC.archiveList)
    await archive(page)
    await gate.request()
    await gate.release()
    await other.evaluate(async () => {
      const result = await (window as unknown as { rea: DesktopApi }).rea.archive.archiveTasks({ ids: ['a'] })
      if (!result.ok) throw new Error(result.error)
    })
    const item = main(page).getByText('Anotar', { exact: true })
    await expect(item).toBeVisible()
    await gate.reply({ ok: true, data: { tasks: [], projects: [], sections: [] } })
    await frame(page)
    await expect(item).toBeVisible()
  } finally {
    await closeApp(h)
  }
})

test('E152: o Markdown usa o mesmo destino do chip e não inclui o texto de um comentário excluído', async () => {
  const h = await open()
  try {
    const { page } = h
    await page.evaluate(async () => {
      const api = (window as unknown as { rea: DesktopApi }).rea
      const result = await api.comments.create({ taskId: 'a', content: 'Nota sintética de revisão' })
      if (!result.ok) throw new Error(result.error)
      const deleted = await api.comments.delete(result.data.id)
      if (!deleted.ok) throw new Error(deleted.error)
    })
    await go(page, 'a')
    await expect(rows(page).filter({ hasText: 'Anotar' })).toHaveCount(2)
    const gate = await hold(h, page, IPC.activityExport)
    await button(main(page), 'Exportar').click()
    await gate.request()
    const input = await gate.input() as { markdown: string }
    expect(input.markdown).not.toContain('Nota sintética')
    expect(input.markdown.match(/“Anotar”/g)).toHaveLength(2)
    await gate.reply({ ok: true, data: { path: null } })
  } finally {
    await closeApp(h)
  }
})

test('E152: Desfazer na exclusão do arquivo continua vinculado àquela alteração', async () => {
  const date = '2032-02-29T14:19:00.000Z'
  const h = await open(sample().task('x', 'Decidir', { archived_at: date }))
  try {
    const { page } = h
    const other = await another(h)
    await page.bringToFront()
    await archive(page)
    await main(page).getByText('Decidir').click({ button: 'right' })
    await page.getByRole('menuitem', { name: 'Excluir' }).click()
    const gate = await hold(h, page, IPC.taskDelete)
    await button(page.getByRole('alertdialog'), 'Excluir').click()
    await gate.request()
    const token = await other.evaluate(async stamp => {
      const api = (window as unknown as { rea: DesktopApi }).rea
      const result = await api.tasks.delete('x', stamp)
      const history = await api.history.status()
      if (!history.ok || !result.ok || !history.data.undoSeq) throw new Error('Exclusão simulada sem histórico')
      const created = await api.tasks.create({ content: 'Outra janela' })
      if (!created.ok) throw new Error(created.error)
      return history.data.undoSeq
    }, date)
    await gate.reply({ ok: true, data: { id: 'x', removedIds: [], undoSeq: token } })
    await page.getByRole('button', { name: /^Desfazer: / }).click()
    await expect(page.getByRole('alert').or(page.getByRole('status').filter({ hasText: /Desfeito/i })).first()).toBeVisible()
    const tasks = await other.evaluate(async () => {
      const data = await (window as unknown as { rea: DesktopApi }).rea.bootstrap()
      return data.ok ? data.data.tasks.map(item => item.content) : []
    })
    expect(tasks).toContain('Outra janela')
    await expect(page.getByRole('alert')).toContainText('Outra alteração')
  } finally {
    await closeApp(h)
  }
})

test('E152: navegar pelos períodos em janela pequena, conservar a seleção no Esc e recusar o envio após um erro', async () => {
  const h = await open(sample('dark'))
  try {
    const { page } = h
    await events(page, 53)
    await go(page, 'a')
    await expect(rows(page)).toHaveCount(50)
    const gate = await hold(h, page, IPC.activityList)
    await showMore(page).click()
    await gate.request()
    await gate.reply()
    await expect(rows(page)).toHaveCount(50)
    await expect(button(main(page), 'Exportar')).toBeDisabled()
    await button(main(page), 'Tentar novamente').click()
    await expect(rows(page)).toHaveCount(53)
    await page.setViewportSize({ width: 600, height: 480 })
    const trigger = button(main(page), 'Data: Qualquer data')
    await trigger.click()
    const dates = page.getByRole('dialog', { name: 'Filtrar por data' })
    await expect(dates).toBeInViewport({ ratio: 1 })
    const first = dates.getByRole('radio').first()
    await expect(first).toBeFocused()
    await first.press('ArrowDown')
    await expect(dates.getByRole('radio', { name: 'Hoje', exact: true })).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(trigger).toBeFocused()
    await trigger.click()
    await dates.getByRole('radio', { name: 'Semana passada' }).click()
    await expect(rows(page)).toHaveCount(0)
    await button(main(page), 'Data: Semana passada').click()
    await expect(dates.getByRole('radio', { name: 'Semana passada' })).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(button(main(page), 'Data: Semana passada')).toBeFocused()
  } finally {
    await closeApp(h)
  }
})

test('E152: excluir a tarefa principal mantém a subtarefa que outra janela restaurou', async () => {
  const archived_at = '2032-02-29T14:19:00.000Z'
  const h = await open(sample()
    .task('x', 'Parte antiga', { archived_at })
    .task('y', 'Parte atual', { archived_at, parent_id: 'x' }))
  try {
    const { page } = h
    const other = await another(h)
    await page.bringToFront()
    await archive(page)
    const archivedParent = main(page).getByText('Parte antiga', { exact: true })
    await archivedParent.click({ button: 'right' })
    await page.getByRole('menuitem', { name: 'Excluir' }).click()
    const confirm = button(page.getByRole('alertdialog'), 'Excluir')
    await expect(confirm).toBeVisible()
    await other.bringToFront()
    await archive(other)
    const child = main(other).getByText('Parte atual', { exact: true })
    await child.click({ button: 'right' })
    await other.getByRole('menuitem', { name: 'Restaurar' }).click()
    await expect(child).toHaveCount(0)
    await page.bringToFront()
    await expect(main(page).getByText('Parte atual', { exact: true })).toHaveCount(0)
    const readChild = () => page.evaluate(async () => {
      const result = await (window as unknown as { rea: DesktopApi }).rea.bootstrap()
      if (!result.ok) throw new Error(result.error)
      return result.data.tasks.find(task => task.id === 'y')
    })
    expect((await readChild())?.content).toBe('Parte atual')
    await confirm.click()
    await expect(archivedParent).toHaveCount(0)
    expect(await readChild()).toMatchObject({ content: 'Parte atual', parentId: null })
    await expect(child).toHaveCount(0)
    await page.getByRole('button', { name: /^Desfazer: / }).click()
    await expect(archivedParent).toBeVisible()
    await expect(child).toHaveCount(0)
    await other.bringToFront()
    await other.getByRole('navigation').getByRole('button', { name: /^Entrada/ }).click()
    await expect(other.locator('[data-task-id="y"]')).toContainText('Parte atual')
  } finally {
    await closeApp(h)
  }
})

const archivedAt = '2032-02-29T14:19:00.000Z'

function sectionSample(archived = true) {
  const stamp = { archived_at: archived ? archivedAt : null }
  return sample().section('s', 'sul', 'Desenho', stamp)
    .task('x', 'Esboço', { project_id: 'sul', section_id: 's', ...stamp })
}

const openSouth = (page: Page) => page.getByRole('complementary').getByRole('button', { name: /^Sul/ }).click()

for (const action of ['restaurar seção', 'arquivar seção', 'arquivar tarefa']) {
  test('E152: aviso ao ' + action + ' nunca desfaz a criação de outra janela', async () => {
    const h = await open(sectionSample(action === 'restaurar seção'))
    try {
      const { page } = h
      const other = await another(h)
      await page.bringToFront()
      const gate = await hold(h, page, action === 'restaurar seção' ? IPC.archiveRestoreSection
        : action === 'arquivar seção' ? IPC.archiveSection : IPC.archiveTasks)
      if (action === 'restaurar seção') {
        await archive(page)
        await button(page, 'Desarquivar Desenho').click()
      } else if (action === 'arquivar seção') {
        await openSouth(page)
        await button(page, 'Ações da seção').click()
        await page.getByRole('menuitem', { name: 'Arquivar', exact: true }).click()
        await button(page.getByRole('alertdialog'), 'Arquivar').click()
      } else {
        await button(page, 'Mais ações da tarefa').click()
        await page.getByRole('menuitem', { name: 'Arquivar tarefa' }).click()
      }
      await gate.request()
      const result = await other.evaluate(async ({ action, archivedAt }) => {
        const api = (window as unknown as { rea: DesktopApi }).rea
        const response = action === 'restaurar seção' ? await api.archive.restoreSection('s', archivedAt)
          : action === 'arquivar seção' ? await api.archive.archiveSection('s')
          : await api.archive.archiveTasks({ ids: ['a'] })
        if (!response.ok) throw new Error(response.error)
        const created = await api.tasks.create({ content: 'Mantida' })
        if (!created.ok) throw new Error(created.error)
        return response
      }, { action, archivedAt })
      await gate.reply(result)
      await page.getByRole('button', { name: /^Desfazer: / }).click()
      await expect(page.getByRole('alert').or(page.getByRole('status').filter({ hasText: /Desfeito/i })).first()).toBeVisible()
      const found = await other.evaluate(async () => {
        const data = await (window as unknown as { rea: DesktopApi }).rea.bootstrap()
        return data.ok && data.data.tasks.some(task => task.content === 'Mantida')
      })
      expect(found).toBe(true)
      await expect(page.getByRole('alert')).toContainText('Outra alteração')
    } finally {
      await closeApp(h)
    }
  })
}

async function showSectionFooter(page: Page) {
  await openSouth(page)
  await page.getByRole('button', { name: /^Mostrar(: \d+)?$/ }).click()
  await page.getByRole('dialog', { name: 'Opções de visão' }).getByLabel('Tarefas concluídas').check()
  await page.keyboard.press('Escape')
  await button(page, '+1 seção arquivada').click()
  return button(page, 'Desarquivar Desenho')
}

test('E152: o rodapé do projeto acompanha a restauração da seção em outra janela', async () => {
  const h = await open(sectionSample())
  try {
    const other = await another(h)
    const { page } = h
    await page.bringToFront()
    const restore = await showSectionFooter(page)
    await expect(restore).toBeVisible()
    await other.evaluate(async () => {
      const result = await (window as unknown as { rea: DesktopApi }).rea.archive.restoreSection('s')
      if (!result.ok) throw new Error(result.error)
    })
    await expect(page.locator('[data-task-id=x]')).toBeVisible()
    await expect(restore).toHaveCount(0, { timeout: 1700 })
    await expect(button(page, '+1 seção arquivada')).toHaveCount(0)
  } finally {
    await closeApp(h)
  }
})

test('E152: restaurar pelo rodapé não alcança o segundo arquivamento da seção', async () => {
  const h = await open(sectionSample())
  try {
    const { page } = h
    const other = await another(h)
    await page.bringToFront()
    const restore = await showSectionFooter(page)
    const gate = await hold(h, page, IPC.archiveRestoreSection)
    await restore.click()
    await gate.request()
    const input = await gate.input() as { id: string; expectedArchivedAt?: string }
    const result = await other.evaluate(async data => {
      const api = (window as unknown as { rea: DesktopApi }).rea
      const first = await api.archive.restoreSection('s')
      const next = await api.archive.archiveSection('s')
      if (!first.ok || !next.ok) throw new Error('Falha ao arquivar novamente')
      return api.archive.restoreSection(data.id, data.expectedArchivedAt)
    }, input)
    await gate.reply(result)
    expect(result.ok).toBe(false)
    expect(input).toEqual({ id: 's', expectedArchivedAt: archivedAt })
    await expect(page.getByRole('alert')).toBeVisible()
    await expect(page.locator('[data-task-id=x]')).toHaveCount(0)
  } finally {
    await closeApp(h)
  }
})

for (const archived of [true, false]) {
  test('E152: a resposta de exclusão não oculta a tarefa já recuperada na ' + (archived ? 'restauração' : 'Entrada'), async () => {
    const h = await open(sample().task('x', 'Preservar', { archived_at: archived ? archivedAt : null }))
    try {
      const { page } = h
      const other = await another(h)
      await page.bringToFront()
      const row = page.locator('[data-task-id=x]')
      if (archived) {
        await archive(page)
        await main(page).getByText('Preservar').click({ button: 'right' })
        await page.getByRole('menuitem', { name: 'Excluir' }).click()
      } else {
        await row.locator('[data-row-focus]').press('Shift+Delete')
      }
      const gate = await hold(h, page, IPC.taskDelete)
      await button(page.getByRole('alertdialog'), 'Excluir').click()
      await gate.request()
      const result = await other.evaluate(async stamp => {
        const api = (window as unknown as { rea: DesktopApi }).rea
        const reply = await api.tasks.delete('x', stamp)
        if (!reply.ok) throw new Error(reply.error)
        const undone = await api.history.undo()
        if (!undone.ok || !undone.data.performed) throw new Error('Falha ao desfazer')
        if (stamp) {
          const restored = await api.archive.restoreTasks({ ids: ['x'], expectedArchivedAt: stamp })
          if (!restored.ok) throw new Error(restored.error)
        }
        return reply
      }, archived ? archivedAt : undefined)
      if (archived) await page.getByRole('navigation').getByRole('button', { name: /^Entrada/ }).click()
      await expect(row).toBeVisible()
      await frame(page)
      await gate.reply(result)
      await expect(page.getByRole('button', { name: /^Desfazer: / })).toBeVisible({ timeout: 2300 })
      await expect(row).toBeVisible({ timeout: 1600 })
      await expect(row).toContainText('Preservar')
    } finally {
      await closeApp(h)
    }
  })
}

for (const day of ['2032-xx-yy', '2032-02-31']) {
  test('E152: Concluídas mostra um dia legado inválido sem esconder as demais ocorrências ' + day, async () => {
    const h = await open(sample()
      .completion('x', 'a', 'Registro antigo', '2032-02-29T14:20:00.000Z', day)
      .completion('y', 'a', 'Registro atual', '2032-03-01T14:21:00.000Z', '2032-03-01'))
    try {
      const { page } = h
      await go(page, 'c')
      const group = main(page).getByRole('region', { name: 'Data inválida' })
      await expect(group).toContainText('Registro antigo', { timeout: 1600 })
      await expect(completed(page)).toHaveCount(2)
      await expect(completed(page).first()).toContainText('Registro atual')
      const original = await page.evaluate(async () => {
        const api = (window as unknown as { rea: DesktopApi }).rea
        const query = await api.productivity.completions({})
        return query.ok && query.data.find(record => record.id === 'x')?.completedDay
      })
      expect(original).toBe(day)
    } finally {
      await closeApp(h)
    }
  })
}

for (const malformed of [true, false]) {
  test('E152: paginação depois de um ' + (malformed ? 'instante ilegível' : 'identificador legado extenso'), async () => {
    const data = sample()
    const stamp = '2032-02-29T14:30:00.000Z'
    for (let i = 0; i < 49; i++) data.completion('z' + i, 'a', 'Mais recente ' + i, stamp, '2032-02-29')
    data.completion('m'.repeat(malformed ? 1 : 600), 'a', 'Limite', malformed ? '2032-02-28T---' : stamp, '2032-02-28')
    data.completion('a', 'a', 'Final', '2032-02-27T14:30:00.000Z', '2032-02-27')
    const h = await open(data)
    try {
      const { page } = h
      await go(page, 'c')
      await expect(completed(page)).toHaveCount(50, { timeout: 1800 })
      await expect(completed(page).last()).toContainText('Limite')
      if (malformed) await expect(completed(page).last()).toContainText('Data inválida')
      await showMore(page).click()
      await expect(completed(page)).toHaveCount(51, { timeout: 1500 })
      await expect(completed(page).last()).toContainText('Final')
      await expect(showMore(page)).toHaveCount(0)
    } finally {
      await closeApp(h)
    }
  })
}

test('E152: Concluídas recomeça ao perder o limite de uma página legada', async () => {
  const data = sample()
  for (let i = 0; i < 49; i++) {
    data.completion('z' + i, 'a', 'Registro ' + i, '2032-03-01T10:00:00.000Z', '2032-03-01')
  }
  data.completion('m', 'a', 'Registro legado', '2032-02-28T---', '2032-02-28')
  data.completion('a', 'a', 'Última', '2032-02-27T14:30:00.000Z', '2032-02-27')
  const h = await open(data)
  try {
    const { page } = h
    await go(page, 'c')
    await expect(completed(page)).toHaveCount(50)
    await projectOption(page, 'Entrada')
    await expect(completed(page)).toHaveCount(50)
    const gate = await hold(h, page, IPC.completionsList)
    await showMore(page).click()
    await gate.request()
    const payload = await gate.input() as { before: { legacyRow?: number } }
    expect(payload.before.legacyRow).toBeGreaterThan(0)
    await gate.release()
    const restart = await hold(h, page, IPC.completionsList)
    await gate.reply({ ok: false, code: 'report.staleCursor', error: 'Limite removido' })
    await restart.request()
    const input = await restart.input() as { before?: unknown; projectId?: string | null; limit: number }
    expect(input.before).toBeUndefined()
    expect(input.projectId).toBeNull()
    expect(input.limit).toBe(51)
    await restart.release()
    const firstPage = await page.evaluate(async () => {
      const api = (window as unknown as { rea: DesktopApi }).rea
      return api.productivity.completions({ projectId: null, limit: 51 })
    })
    await restart.reply(firstPage)
    await expect(showMore(page)).toBeEnabled({ timeout: 2300 })
    await showMore(page).click()
    await expect(completed(page)).toHaveCount(51)
    await expect(completed(page).last()).toContainText('Última')
  } finally {
    await closeApp(h)
  }
})
