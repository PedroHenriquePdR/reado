import { expect, test, type Locator, type Page } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { DesktopApi } from '../src/shared/api'
import { EVENTS, IPC } from '../src/shared/ipc'
import { BackupBuilder } from '../src/shared/testing/backup-builder'
import { closeApp, createProfile, hold, launchApp, runBackupImport, type AppHandle } from './helpers'

const main = (page: Page) => page.getByRole('main')
const button = (root: Page | Locator, name: string) => root.getByRole('button', { name, exact: true })
const box = (locator: Locator) => locator.evaluate(n => {
  const { x, y, width, height } = n.getBoundingClientRect()
  return [x, y, width, height].map(Math.round)
})
const frame = (page: Page) => page.evaluate(() => new Promise<void>(resolve =>
  requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))

function sample(theme: 'light' | 'dark' = 'light') {
  return new BackupBuilder().setting('theme', theme).setting('language', 'pt-BR').setting('startOfWeek', 'sunday')
    .project('sul', 'Sul').project('norte', 'Norte').project('beta', 'Café', { parent_id: 'sul' })
    .project('alfa', 'Café', { parent_id: 'norte' }).task('a', 'Anotar').task('b', 'Revisar')
}

async function open(data = sample()) {
  const profile = createProfile()
  const file = join(profile, 'apoio.json')
  writeFileSync(file, data.toJSON())
  runBackupImport(profile, file)
  const handle = await launchApp(profile, { env: { READO_LANGUAGE: '' } })
  const { page } = handle
  try {
    await page.setViewportSize({ width: 1440, height: 900 })
    return handle
  } catch (error) {
    await closeApp(handle)
    throw error
  }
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

const comments = (page: Page) => page.getByRole('dialog', { name: 'Comentários de Entrada' })
const panel = (page: Page) => page.getByRole('dialog', { name: 'Detalhes da tarefa' })
const settings = (page: Page) => page.getByRole('dialog', { name: 'Configurações' })
const field = (dialog: Locator) => dialog.getByRole('textbox', { name: 'Comentário do projeto' })
const tab = (dialog: Locator, name: string) => dialog.getByRole('tab', { name, exact: true })
const editor = (dialog: Locator) => dialog.getByRole('textbox', { name: 'Texto do comentário' })

async function inbox(page: Page) {
  await page.getByRole('navigation').getByRole('button', { name: /^Entrada/ }).first().click()
  await expect(main(page).locator('[data-task-id="a"]').first()).toBeVisible()
}

async function thread(page: Page) {
  await inbox(page)
  await button(main(page), 'Comentários').click()
  const dialog = comments(page)
  await expect(field(dialog)).toBeFocused()
  return dialog
}

async function detail(page: Page) {
  await inbox(page)
  await main(page).getByText('Anotar', { exact: true }).first().click()
  await expect(panel(page)).toBeVisible()
  return panel(page)
}

async function publish(dialog: Locator, text: string) {
  await field(dialog).fill(text)
  await button(dialog, 'Comentar').click()
  await expect(field(dialog)).toHaveText('')
  await expect(dialog.getByRole('listitem').filter({ hasText: text })).toHaveCount(1)
}

async function menu(page: Page, dialog: Locator, action: string) {
  const more = button(dialog, 'Mais ações do comentário').first()
  await more.locator('..').hover()
  await more.click()
  await page.getByRole('menuitem', { name: action }).click()
}

for (const theme of ['light', 'dark'] as const) {
  test('E153: comentários em ' + theme + ', abas, rolagem, teclado e foco', async () => {
    const h = await open(sample(theme))
    try {
      const { page } = h
      const dialog = await thread(page)
      expect(await box(dialog)).toEqual([430, 32, 580, 836])
      const tabs = dialog.getByRole('tablist')
      const [x, y, width, height] = await box(tabs)
      expect([Math.round(x + width / 2), y, height]).toEqual([720, 97, 36])
      expect(await box(field(dialog).locator('..'))).toEqual([446, 720, 548, 132])
      expect((await box(field(dialog))).slice(2)).toEqual([514, 50])
      expect((await box(button(dialog, 'Anexar arquivo'))).slice(2)).toEqual([32, 32])
      await field(dialog).fill('Rascunho das abas')
      const first = tab(dialog, 'Comentários')
      const last = tab(dialog, 'Atividade')
      await first.focus()
      await page.keyboard.press('ArrowRight')
      await expect(last).toBeFocused()
      await expect(last).toHaveAttribute('aria-selected', 'true')
      await expect(field(dialog)).toHaveCount(0)
      await page.keyboard.press('Home')
      await expect(first).toBeFocused()
      await expect(field(dialog)).toHaveText('Rascunho das abas')
      await page.setViewportSize({ width: 600, height: 480 })
      expect(await box(dialog)).toEqual([32, 32, 536, 416])
      await expect(button(dialog, 'Comentar')).toBeInViewport()
      await publish(dialog, 'Relato')
      await page.keyboard.press('Escape')
      await expect(dialog).toHaveCount(0)
      await expect(button(main(page), 'Comentários')).toBeFocused()
    } finally {
      await closeApp(h)
    }
  })
}

test('E153: detalhes da tarefa e o compositor de comentários', async () => {
  const h = await open()
  try {
    const { page } = h
    const d = await detail(page)
    const write = button(d, 'Comentar')
    expect((await box(d)).slice(2)).toEqual([864, 772])
    expect((await box(write)).slice(2)).toEqual([502, 30])
    await write.click()
    const input = d.getByRole('textbox', { name: 'Adicionar comentário' })
    await expect(input).toBeFocused()
    expect((await box(input.locator('..'))).slice(2)).toEqual([540, 132])
    expect((await box(button(d, 'Anexar arquivo'))).slice(2)).toEqual([32, 32])
    await page.keyboard.press('Escape')
    await expect(write).toBeFocused()
  } finally {
    await closeApp(h)
  }
})

test('E153: histórico da Entrada recarrega, pagina e protege o texto', async () => {
  const h = await open()
  try {
    const { page } = h
    await page.evaluate(async () => {
      const api = (window as unknown as { rea: DesktopApi }).rea
      for (let i = 0; i < 56; i++) {
        const r = await api.comments.create({ projectId: null, content: 'Interno ' + i })
        if (!r.ok) throw new Error(r.error)
      }
    })
    const d = await thread(page)
    const rows = d.locator('[data-activity="comment:added"]')
    await tab(d, 'Atividade').click()
    await expect(rows).toHaveCount(50)
    expect((await box(rows.first()))[3]).toBe(49)
    await button(d, 'Carregar mais').click()
    await expect(rows).toHaveCount(56)
    await rows.last().scrollIntoViewIfNeeded()
    await expect(rows.last()).toBeInViewport()
    await tab(d, 'Comentários').click()
    await publish(d, 'Interno 56')
    await expect(d.getByText('Interno 56', { exact: true })).toBeInViewport()
    await tab(d, 'Atividade').click()
    await button(d, 'Carregar mais').click()
    await expect(rows).toHaveCount(57)
    await expect(d).not.toContainText('Interno')
  } finally {
    await closeApp(h)
  }
})

for (const project of [true, false]) {
  test('E153: a outra janela publicou e depois editou ' + (project ? 'na Entrada' : 'na tarefa'), async () => {
    const h = await open()
    try {
      const { page } = h
      const other = await another(h)
      const d = project ? await thread(page) : await detail(page)
      if (!project) await button(d, 'Atividade').click()
      const id = await other.evaluate(async project => {
        const api = (window as unknown as { rea: DesktopApi }).rea
        const target = project ? { projectId: null } : { taskId: 'a' }
        const result = await api.comments.create({ ...target, content: 'Compartilhado' })
        if (!result.ok) throw new Error(result.error)
        return result.data.id
      }, project)
      await expect(d.getByText('Compartilhado', { exact: true })).toBeVisible()
      if (!project) await expect(d.locator('[data-activity="comment:added"]')).toHaveCount(1)
      await menu(page, d, 'Editar comentário')
      await editor(d).fill('Meu rascunho')
      await other.evaluate(async id => {
        const api = (window as unknown as { rea: DesktopApi }).rea
        const result = await api.comments.update({ id, content: 'Mudança remota' })
        if (!result.ok) throw new Error(result.error)
      }, id)
      await button(d, 'Atualizar').click()
      await expect(editor(d)).toBeFocused()
      await expect(editor(d)).toHaveText('Meu rascunho')
      await expect(page.getByText(/Outra janela alterou o comentário/).first()).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(d.getByText('Mudança remota', { exact: true })).toBeVisible()
    } finally {
      await closeApp(h)
    }
  })
}

async function pick(h: AppHandle, dialog: Locator, names: string[]) {
  const paths = names.map(name => {
    const file = join(h.profile, name)
    writeFileSync(file, 'Leitura local de ' + name)
    return file
  })
  await h.app.evaluate(({ dialog }, filePaths) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths })
  }, paths)
  await button(dialog, 'Anexar arquivo').click()
}

test('E153: o editor do projeto conta os anexos em conjunto e exibe o último na janela compacta', async () => {
  const h = await open()
  try {
    const { page } = h
    const d = await thread(page)
    await page.setViewportSize({ width: 600, height: 480 })
    await pick(h, d, ['um.txt', 'dois.txt', 'tres.txt', 'quatro.txt'])
    await expect(button(d, 'Remover quatro.txt')).toBeVisible()
    await pick(h, d, ['cinco.txt', 'seis.txt'])
    await expect(button(d, 'Remover cinco.txt')).toBeVisible()
    await expect(d.getByRole('button', { name: /^Remover / })).toHaveCount(5)
    await expect(page.getByText(/Até 5 arquivos por comentário/).first()).toBeVisible()
    await publish(d, 'Cinco arquivos')
    await d.getByText('cinco.txt', { exact: true }).click()
    await expect(page.getByText('Leitura local de cinco.txt')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(d.getByText('cinco.txt', { exact: true })).toBeFocused()
  } finally {
    await closeApp(h)
  }
})

test('E153: anexo do projeto exige confirmação e reaparece ao desfazer', async () => {
  const h = await open()
  try {
    const { page } = h
    const d = await thread(page)
    await pick(h, d, ['conferir.txt'])
    await expect(button(d, 'Remover conferir.txt')).toBeVisible()
    await publish(d, 'Com anexo')
    const title = 'Excluir comentário com anexo?'
    await menu(page, d, 'Excluir comentário')
    await expect(page.getByText(title, { exact: true })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(d.getByText('conferir.txt')).toBeVisible()
    await menu(page, d, 'Excluir comentário')
    await button(page, 'Excluir').click()
    await expect(d.getByText('conferir.txt')).toHaveCount(0)
    await page.keyboard.press('Escape')
    await button(page, 'Desfazer: Comentário excluído').click()
    await button(main(page), 'Comentários').click()
    await expect(d.getByText('conferir.txt')).toBeVisible()
  } finally {
    await closeApp(h)
  }
})

test('E153: a prévia local pode ser repetida sem abrir o sistema', async () => {
  const h = await open()
  try {
    const { page } = h
    const d = await thread(page)
    await pick(h, d, ['detalhes.txt'])
    await expect(button(d, 'Remover detalhes.txt')).toBeVisible()
    await publish(d, 'Conferir')
    const preview = await hold(h, page, IPC.attachmentsPreview)
    const launch = await hold(h, page, IPC.attachmentsOpen)
    await d.getByText('detalhes.txt', { exact: true }).click()
    await preview.request()
    await preview.reply()
    await button(page, 'Tentar novamente').click()
    await expect(page.getByText('Leitura local de detalhes.txt')).toBeVisible()
    expect(await launch.count()).toBe(0)
    await launch.release()
  } finally {
    await closeApp(h)
  }
})

async function navigate(h: AppHandle, target: { type: 'task' | 'today'; id?: string }) {
  const win = await h.app.browserWindow(h.page)
  await win.evaluate((value, data) => value.webContents.send(data.event, data.target), { event: EVENTS.navigate, target })
}

test('E153: a navegação direta fecha o anexo anterior antes de trocar de tarefa', async () => {
  const h = await open(sample().comment('n', 'a', 'Consulta').attachment('f', 'n', 'texto.txt', 'Conteúdo reservado'))
  try {
    const d = await detail(h.page)
    await d.getByText('texto.txt', { exact: true }).click()
    await expect(h.page.getByText('Conteúdo reservado')).toBeVisible()
    await navigate(h, { type: 'task', id: 'b' })
    await expect(d.getByRole('textbox', { name: 'Conteúdo da tarefa' })).toHaveText('Revisar')
    await expect(h.page.getByText('Conteúdo reservado')).toHaveCount(0, { timeout: 1500 })
    await expect(h.page.getByText('texto.txt')).toHaveCount(0)
  } finally {
    await closeApp(h)
  }
})

test('E153: uma consulta de atividade recusada não deixa o histórico da tarefa anterior', async () => {
  const h = await open()
  try {
    const { page } = h
    const d = await detail(page)
    await page.evaluate(async () => {
      const api = (window as unknown as { rea: DesktopApi }).rea
      const result = await api.comments.create({ taskId: 'a', content: 'Comentário' })
      if (!result.ok) throw new Error(result.error)
    })
    await button(d, 'Atividade').click()
    const item = d.locator('[data-activity="comment:added"]')
    await expect(item).toHaveCount(1)
    const gate = await hold(h, page, IPC.activityList)
    await navigate(h, { type: 'task', id: 'b' })
    await expect.poll(gate.count).toBeGreaterThan(0)
    await expect(item).toHaveCount(0, { timeout: 1500 })
    await gate.reply()
    await button(d, 'Tentar novamente').click()
    await expect(d.getByText('Resposta de demonstração')).toHaveCount(0)
    await expect(item).toHaveCount(0)
  } finally {
    await closeApp(h)
  }
})

test('E153: uma preferência recusada volta ao valor confirmado e mantém o foco', async () => {
  const h = await open()
  try {
    const { page } = h
    await page.keyboard.press('Control+,')
    const dialog = settings(page)
    const start = dialog.getByRole('combobox', { name: 'Começo da semana' })
    await expect(start).toHaveValue('sunday')
    const gate = await hold(h, page, IPC.settingsUpdate)
    await start.focus()
    await start.selectOption('monday')
    await gate.request()
    await gate.reply()
    await expect(page.getByText('Resposta de demonstração')).toBeVisible()
    await expect(start).toHaveValue('sunday', { timeout: 1800 })
    await expect(start).toBeFocused()
    await start.selectOption('monday')
    await expect.poll(() => page.evaluate(async () => {
      const result = await (window as unknown as { rea: DesktopApi }).rea.bootstrap()
      return result.ok && result.data.settings.startOfWeek
    })).toBe('monday')
  } finally {
    await closeApp(h)
  }
})

test('E153: o idioma não reaplica a tela inicial de outra janela', async () => {
  const h = await open()
  try {
    const other = await another(h, 'activity')
    const title = main(other).getByRole('heading', { level: 1 })
    await expect(title).toContainText('Relatórios')
    await button(other, 'Projetos arquivados').click()
    await expect(title).toHaveText('Arquivados')
    await other.keyboard.press('Control+,')
    await settings(other).getByRole('combobox', { name: 'Idioma' }).selectOption('en')
    await expect(other.locator('html')).toHaveAttribute('lang', 'en')
    await other.keyboard.press('Escape')
    await frame(other)
    await expect(title).toHaveText('Archived', { timeout: 1800 })
    await other.keyboard.press('Alt+ArrowLeft')
    await expect(title).toContainText('Reports')
  } finally {
    await closeApp(h)
  }
})

for (const theme of ['light', 'dark'] as const) {
  test('E153: medidas de Configurações e foco na seção selecionada em ' + theme, async () => {
    const h = await open(sample(theme))
    try {
      const { page } = h
      await page.keyboard.press('Control+,')
      const d = settings(page)
      const nav = d.getByRole('navigation')
      const input = nav.getByRole('combobox', { name: 'Buscar' })
      const language = d.getByRole('combobox', { name: 'Idioma' })
      await expect(language).toBeVisible()
      expect(await box(d)).toEqual([190, 64, 1060, 772])
      expect(await box(nav)).toEqual([190, 64, 220, 772])
      expect(await box(button(nav, 'Geral'))).toEqual([202, 156, 196, 32])
      expect(await box(input.locator('..'))).toEqual([202, 112, 196, 32])
      expect(await box(language)).toEqual([426, 156, 400, 32])
      expect(await language.evaluate(el => [getComputedStyle(el).fontSize, getComputedStyle(el).lineHeight]))
        .toEqual(['14px', '21px'])
      await button(nav, 'Desktop').click()
      const panel = d.getByRole('region', { name: 'Desktop', exact: true })
      await expect(panel).toBeFocused()
      await page.setViewportSize({ width: 600, height: 480 })
      await expect(nav).toBeHidden()
      await expect(button(d, 'Abrir a barra lateral')).toBeFocused({ timeout: 1700 })
      expect(await box(d)).toEqual([32, 64, 536, 352])
      expect(await panel.evaluate(n => n.scrollWidth - n.clientWidth)).toBe(0)
      await button(d, 'Abrir a barra lateral').click()
      await expect(nav).toBeFocused()
      await page.keyboard.press('Escape')
      await expect(button(d, 'Abrir a barra lateral')).toBeFocused()
    } finally {
      await closeApp(h)
    }
  })
}

test('E153: mudanças rápidas em Configurações continuam na ordem em caso de recusa', async () => {
  const h = await open()
  try {
    const { page } = h
    await page.keyboard.press('Control+,')
    const dialog = settings(page)
    const start = dialog.getByRole('combobox', { name: 'Começo da semana' })
    const language = dialog.getByRole('combobox', { name: 'Idioma' })
    const gate = await hold(h, page, IPC.settingsUpdate)
    await start.selectOption('monday')
    await gate.request()
    await language.selectOption('en')
    await frame(page)
    expect(await gate.count()).toBe(1)
    await gate.reply()
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    await expect(page.getByRole('combobox', { name: 'Language' })).toHaveValue('en')
    await page.keyboard.press('Escape')
    const saved = await page.evaluate(async () => {
      const result = await (window as unknown as { rea: DesktopApi }).rea.bootstrap()
      if (!result.ok) throw new Error(result.error)
      return [result.data.settings.startOfWeek, result.data.settings.language]
    })
    expect(saved).toEqual(['sunday', 'en'])
  } finally {
    await closeApp(h)
  }
})

function library(count = 1, theme: 'light' | 'dark' = 'light') {
  const data = sample(theme)
  for (let i = 0; i < count; i++) {
    data.template('t' + i, 'Revisão ' + i, {
      layout: 'list', sections: [],
      unsectioned: [{ content: 'Reler o roteiro', description: '', priority: 3, labelNames: [], children: [] }]
    })
  }
  return data
}

const model = (page: Page) => page.getByRole('dialog', { name: 'Usar template' })
const quickTemplate = (page: Page) => page.getByRole('complementary').getByRole('button', { name: /^Revisão 0/ })

test('E153: a criação por modelo não pode ser repetida, excluída ou fechada durante a resposta', async () => {
  const h = await open(library())
  try {
    const { page } = h
    await quickTemplate(page).click()
    const form = model(page)
    const input = form.getByRole('textbox')
    await input.fill('Novo roteiro')
    const gate = await hold(h, page, IPC.templatesCreateProject)
    await input.press('Enter')
    await gate.request()
    await page.keyboard.press('Enter')
    await expect(input).toBeDisabled()
    await expect(button(form, 'Excluir template')).toBeDisabled({ timeout: 1500 })
    await page.keyboard.press('Escape')
    await expect(form).toBeVisible()
    expect(await gate.count()).toBe(1)
    await gate.reply()
    // Chromium can still report focus while the input is disabled.
    // Retry only after the failed request has unlocked this form.
    await expect(input).toBeEditable()
    await expect(input).toBeFocused()
    await expect(input).toHaveValue('Novo roteiro')
    await input.press('Enter')
    await expect(main(page).getByRole('heading', { name: 'Novo roteiro' })).toBeVisible()
    await expect(main(page).getByText('Reler o roteiro', { exact: true })).toHaveCount(1)
    const created = await page.evaluate(async () => {
      const result = await (window as unknown as { rea: DesktopApi }).rea.bootstrap()
      if (!result.ok) throw new Error(result.error)
      return result.data.projects.filter(project => project.name === 'Novo roteiro').length
    })
    expect(created).toBe(1)
    await page.keyboard.press('Alt+ArrowLeft')
    await expect(main(page).getByRole('heading', { level: 1 })).toHaveText('Entrada')
  } finally {
    await closeApp(h)
  }
})

test('E153: navegar durante a gravação do modelo preserva a nova tela', async () => {
  const h = await open(library())
  try {
    const { page } = h
    await quickTemplate(page).click()
    const gate = await hold(h, page, IPC.templatesCreateProject)
    await button(model(page), 'Criar projeto').click()
    await gate.request()
    const input = await gate.input() as Parameters<DesktopApi['templates']['createProject']>[0]
    await navigate(h, { type: 'today' })
    await expect(main(page).getByRole('heading', { level: 1 })).toContainText('Hoje')
    await gate.release()
    const result = await page.evaluate(args => (window as unknown as { rea: DesktopApi }).rea.templates.createProject(args), input)
    expect(result.ok).toBe(true)
    await gate.reply(result)
    await expect(model(page)).toHaveCount(0)
    await frame(page)
    await expect(main(page).getByRole('heading', { level: 1 })).toContainText('Hoje', { timeout: 1600 })
  } finally {
    await closeApp(h)
  }
})

test('E153: Meus modelos mostra o estado vazio, projetos locais e o acesso ao CSV', async () => {
  const h = await open()
  try {
    const { page } = h
    const trigger = button(page, 'Modelos')
    await trigger.click()
    const modal = page.getByRole('dialog', { name: 'Modelos', exact: true })
    await expect(modal.getByRole('heading', { name: 'Meus modelos' })).toBeVisible()
    await expect(modal.getByText('Você ainda não tem modelos')).toBeVisible()
    const picker = await hold(h, page, IPC.templatesImportCsv)
    await button(modal, 'Importar CSV como modelo').click()
    await picker.request()
    await picker.reply({ ok: true, data: null })
    await expect(modal).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(trigger).toBeFocused()
  } finally {
    await closeApp(h)
  }
})

for (const theme of ['light', 'dark'] as const) {
  test('E153: biblioteca de modelos, busca e retorno do foco em ' + theme, async () => {
    const h = await open(library(50, theme))
    try {
      const { page } = h
      await button(page, 'Modelos').click()
      const modal = page.getByRole('dialog', { name: 'Modelos', exact: true })
      const search = modal.getByRole('searchbox', { name: 'Buscar modelos' })
      await expect(search).toBeFocused()
      expect(await box(modal)).toEqual([190, 64, 1060, 772])
      const cards = modal.getByRole('button', { name: /^Revisão / })
      await expect(cards).toHaveCount(50)
      expect((await box(cards.first()))[3]).toBe(67)
      const start = await box(cards.first())
      const next = await box(cards.nth(1))
      expect(next[0] - (start[0] + start[2])).toBe(16)
      await cards.last().scrollIntoViewIfNeeded()
      await expect(cards.last()).toBeInViewport()
      await search.fill('inexistente')
      await expect(modal.getByRole('status')).toContainText('Nenhum resultado')
      await search.fill('revisao 48')
      await expect(cards).toHaveCount(1)
      await expect(cards).toBeInViewport()
      await cards.press('Enter')
      await expect(model(page).getByRole('textbox')).toHaveValue('Revisão 48')
      await page.keyboard.press('Escape')
      await expect(cards).toBeFocused()
      await page.setViewportSize({ width: 600, height: 480 })
      await expect.poll(() => box(modal)).toEqual([32, 64, 536, 352])
      await expect(search).toBeVisible()
      await search.fill('')
      await expect(cards).toHaveCount(50)
      const first = await box(cards.first())
      expect((await box(cards.nth(1)))[1]).toBeGreaterThan(first[1] + 66)
      await expect(cards.first()).toBeInViewport()
      await cards.first().click()
      await button(model(page), 'Criar projeto').click()
      await expect(modal).toHaveCount(0)
      await expect(main(page).getByText('Reler o roteiro', { exact: true })).toBeVisible()
    } finally {
      await closeApp(h)
    }
  })
}

for (const template of [false, true]) {
  test('E153: uma exclusão atrasada não desfaz a tarefa posterior ao remover ' + (template ? 'modelo' : 'comentário'), async () => {
    const h = await open(library().comment('c', 'a', 'Consulta'))
    try {
      const { page } = h
      const other = await another(h)
      const gate = await hold(h, page, template ? IPC.templatesDelete : IPC.commentsDelete)
      if (template) {
        await quickTemplate(page).click()
        await button(model(page), 'Excluir template').click()
        await button(page.getByRole('alertdialog'), 'Excluir template').click()
      } else {
        await menu(page, await detail(page), 'Excluir comentário')
      }
      await gate.request()
      const response = await other.evaluate(async template => {
        const api = (window as unknown as { rea: DesktopApi }).rea
        const removed = template ? await api.templates.delete('t0') : await api.comments.delete('c')
        if (!removed.ok) throw new Error(removed.error)
        const next = await api.tasks.create({ content: 'Posterior', projectId: null })
        if (!next.ok) throw new Error(next.error)
        return removed
      }, template)
      const saved = () => other.evaluate(async () => {
        const result = await (window as unknown as { rea: DesktopApi }).rea.bootstrap()
        if (!result.ok) throw new Error(result.error)
        return result.data.tasks.some(task => task.content === 'Posterior')
      })
      expect(await saved()).toBe(true)
      await gate.reply(response)
      const label = template ? 'Template excluído' : 'Comentário excluído'
      await button(page, 'Desfazer: ' + label).click()
      await expect(page.getByText(/^Outra alteração veio depois/)).toBeVisible({ timeout: 1900 })
      expect(await saved()).toBe(true)
    } finally {
      await closeApp(h)
    }
  })
}

test('E153: restaurar o arquivo em outra janela não reabre uma prévia encerrada', async () => {
  const h = await open(sample().comment('c', 'a', 'Consulta').attachment('a1', 'c', 'nota.txt', 'Nota reservada'))
  try {
    const other = await another(h)
    const d = await detail(h.page)
    const text = h.page.getByText('Nota reservada')
    await d.getByText('nota.txt', { exact: true }).click()
    await expect(text).toBeVisible()
    expect(await other.evaluate(async () => (await (window as unknown as { rea: DesktopApi }).rea.comments.delete('c')).ok)).toBe(true)
    await expect(text).toHaveCount(0, { timeout: 2100 })
    await expect(d.getByText('nota.txt', { exact: true })).toHaveCount(0)
    expect(await other.evaluate(async () => (await (window as unknown as { rea: DesktopApi }).rea.history.undo()).ok)).toBe(true)
    await expect(d.getByText('nota.txt', { exact: true })).toHaveCount(1)
    await frame(h.page)
    await expect(text).toHaveCount(0)
  } finally {
    await closeApp(h)
  }
})

test('E153: recusa de publicação na Entrada conserva o texto e o foco no editor', async () => {
  const h = await open()
  try {
    const { page } = h
    const d = await thread(page)
    const window = await h.app.browserWindow(page)
    await window.evaluate((target, name) => {
      target.webContents.ipc.handle(name, () => ({ ok: false, error: 'Publicação recusada' }))
    }, IPC.commentsCreate)
    await field(d).fill('Revisar a proposta')
    await button(d, 'Comentar').click()
    await expect(page.getByText('Publicação recusada')).toBeVisible()
    await expect(field(d)).toHaveText('Revisar a proposta')
    await expect(field(d)).toBeFocused()
  } finally {
    await closeApp(h)
  }
})

test('E153: a recusa atrasada da edição preserva o foco no próximo comentário', async () => {
  const h = await open()
  try {
    const { page } = h
    const d = await thread(page)
    await publish(d, 'Proposta inicial')
    await menu(page, d, 'Editar comentário')
    await editor(d).fill('Revisar a proposta')
    const gate = await hold(h, page, IPC.commentsUpdate)
    await button(d, 'Atualizar').click()
    await gate.request()
    await field(d).fill('Próxima etapa')
    await expect(field(d)).toBeFocused()
    await gate.reply()
    await expect(page.getByText('Resposta de demonstração')).toBeVisible()
    await expect(button(d, 'Atualizar')).toBeEnabled()
    await expect(editor(d)).toHaveText('Revisar a proposta')
    await expect(field(d)).toHaveText('Próxima etapa')
    await expect(field(d)).toBeFocused()
  } finally {
    await closeApp(h)
  }
})

test('E153: uma publicação atrasada não traz de volta o comentário excluído em outra janela', async () => {
  const h = await open()
  try {
    const { page } = h
    const other = await another(h)
    const d = await thread(page)
    const gate = await hold(h, page, IPC.commentsCreate)
    await field(d).fill('Rascunho local')
    await button(d, 'Comentar').click()
    await gate.request()
    const response = await other.evaluate(async () => {
      const api = (window as unknown as { rea: DesktopApi }).rea
      const posted = await api.comments.create({ projectId: null, content: 'Rascunho local' })
      if (!posted.ok) throw new Error(posted.error)
      const erased = await api.comments.delete(posted.data.id)
      if (!erased.ok) throw new Error(erased.error)
      const later = await api.comments.create({ projectId: null, content: 'Mais recente' })
      if (!later.ok) throw new Error(later.error)
      return posted
    })
    await expect(d.getByText('Mais recente', { exact: true })).toBeVisible()
    await gate.reply(response)
    await expect(field(d)).toHaveText('')
    await frame(page)
    await expect(d.getByText('Rascunho local', { exact: true })).toHaveCount(0, { timeout: 1400 })
    await expect(d.getByText('Mais recente', { exact: true })).toBeVisible()
  } finally {
    await closeApp(h)
  }
})

test('E153: a exclusão atrasada respeita Desfazer em outra janela na conversa da tarefa', async () => {
  const h = await open(sample().comment('c', 'a', 'Conferir registro'))
  try {
    const { page } = h
    const other = await another(h)
    const d = await detail(page)
    const gate = await hold(h, page, IPC.commentsDelete)
    await menu(page, d, 'Excluir comentário')
    await gate.request()
    const response = await other.evaluate(async () => {
      const api = (window as unknown as { rea: DesktopApi }).rea
      const removed = await api.comments.delete('c')
      if (!removed.ok) throw new Error(removed.error)
      const restored = await api.history.undo()
      if (!restored.ok) throw new Error(restored.error)
      const later = await api.comments.create({ taskId: 'a', content: 'Mais recente' })
      if (!later.ok) throw new Error(later.error)
      return removed
    })
    await expect(d.getByText('Mais recente', { exact: true })).toBeVisible()
    await expect(d.getByText('Conferir registro', { exact: true })).toBeVisible()
    await gate.reply(response)
    await expect(page.getByText('Comentário excluído', { exact: true }).first()).toBeVisible()
    await frame(page)
    await expect(d.getByText('Conferir registro', { exact: true })).toBeVisible({ timeout: 1400 })
    await expect(d.getByText('Mais recente', { exact: true })).toBeVisible()
  } finally {
    await closeApp(h)
  }
})

test('E153: a edição atrasada não substitui o texto mais recente de outra janela', async () => {
  const h = await open(sample().comment('c', 'a', 'Registro original'))
  try {
    const { page } = h
    const other = await another(h)
    const d = await detail(page)
    await menu(page, d, 'Editar comentário')
    await editor(d).fill('Minha edição')
    const gate = await hold(h, page, IPC.commentsUpdate)
    await button(d, 'Atualizar').click()
    await gate.request()
    const response = await other.evaluate(async () => {
      const api = (window as unknown as { rea: DesktopApi }).rea
      const initial = await api.comments.update({ id: 'c', content: 'Minha edição' })
      if (!initial.ok) throw new Error(initial.error)
      const latest = await api.comments.update({ id: 'c', content: 'Versão final' })
      if (!latest.ok) throw new Error(latest.error)
      const later = await api.comments.create({ taskId: 'a', content: 'Outra publicação' })
      if (!later.ok) throw new Error(later.error)
      return initial
    })
    await expect(d.getByText('Outra publicação', { exact: true })).toBeVisible()
    await gate.reply(response)
    await expect(editor(d)).toHaveCount(0)
    await expect(d.getByText('Versão final', { exact: true })).toBeVisible({ timeout: 1400 })
    await expect(d.getByText('Minha edição', { exact: true })).toHaveCount(0)
  } finally {
    await closeApp(h)
  }
})

test('E153: salvar um projeto como modelo não o duplica quando outra janela já atualizou a lista', async () => {
  const h = await open(sample().task('reler', 'Reler', { project_id: 'sul' }))
  try {
    const { page } = h
    const other = await another(h)
    const form = await saveModel(page)
    const gate = await hold(h, page, IPC.templatesCreateFromProject)
    await button(form, 'Salvar template').click()
    await gate.request()
    const input = await gate.input() as Parameters<DesktopApi['templates']['createFromProject']>[0]
    const response = await other.evaluate(async input => {
      const api = (window as unknown as { rea: DesktopApi }).rea
      const saved = await api.templates.createFromProject(input)
      if (!saved.ok) throw new Error(saved.error)
      return saved
    }, input)
    const link = page.getByRole('complementary').getByRole('button', { name: /^Roteiro 1/ })
    await expect(link).toHaveCount(1)
    await gate.reply(response)
    await expect(form).toHaveCount(0)
    await expect(page.getByText('Template “Roteiro” criado', { exact: true }).first()).toBeVisible()
    await expect(link).toHaveCount(1, { timeout: 1300 })
  } finally {
    await closeApp(h)
  }
})

test('E153: um modelo recuperado em outra janela continua na lista ao chegar a exclusão', async () => {
  const h = await open(library())
  try {
    const { page } = h
    const other = await another(h)
    const gate = await hold(h, page, IPC.templatesDelete)
    await quickTemplate(page).click()
    await button(model(page), 'Excluir template').click()
    await button(page.getByRole('alertdialog'), 'Excluir template').click()
    await gate.request()
    const response = await other.evaluate(async () => {
      const api = (window as unknown as { rea: DesktopApi }).rea
      const removed = await api.templates.delete('t0')
      if (!removed.ok) throw new Error(removed.error)
      return removed
    })
    await expect(quickTemplate(page)).toHaveCount(0)
    await other.evaluate(async () => {
      const restored = await (window as unknown as { rea: DesktopApi }).rea.history.undo()
      if (!restored.ok) throw new Error(restored.error)
    })
    await expect(quickTemplate(page)).toHaveCount(1)
    await gate.reply(response)
    await expect(page.getByText('Template excluído', { exact: true }).first()).toBeVisible()
    await expect(quickTemplate(page)).toHaveCount(1, { timeout: 1300 })
  } finally {
    await closeApp(h)
  }
})

async function selectCsv(h: AppHandle, csv: string | null = 'TYPE,CONTENT,PRIORITY,INDENT\ntask,Primeiro,4,1\ntask,Segundo,2,1\n') {
  const file = join(h.profile, 'Semana.csv')
  if (csv !== null) writeFileSync(file, csv)
  await h.app.evaluate(({ dialog }, path) => {
    dialog.showOpenDialog = async () => ({ canceled: !path, filePaths: path ? [path] : [] })
  }, csv === null ? null : file)
}

const weekTemplate = (page: Page) => page.getByRole('complementary').getByRole('button', { name: /^Semana 2/ })

test('E153: importar CSV como modelo atualiza as duas janelas e forma um único passo', async () => {
  const h = await open()
  try {
    const { page } = h
    const other = await another(h)
    await selectCsv(h)
    await button(page, 'Modelos').click()
    const modal = page.getByRole('dialog', { name: 'Modelos', exact: true })
    await button(modal, 'Importar CSV como modelo').click()
    const card = modal.getByRole('button', { name: /^Semana 2/ })
    await expect(card).toHaveCount(1, { timeout: 2500 })
    await expect(weekTemplate(other)).toHaveCount(1)
    await expect(modal.getByRole('searchbox')).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(weekTemplate(page)).toHaveCount(1)
    await button(page, 'Desfazer: Modelo “Semana” criado').click()
    await expect(weekTemplate(page)).toHaveCount(0)
    await expect(weekTemplate(other)).toHaveCount(0)
    const result = await other.evaluate(async () => {
      const api = (window as unknown as { rea: DesktopApi }).rea
      const status = await api.history.status()
      if (!status.ok) throw new Error(status.error)
      const again = await api.history.redo()
      if (!again.ok) throw new Error(again.error)
      const templates = await api.templates.list()
      if (!templates.ok) throw new Error(templates.error)
      return { before: status.data.undoSeq, names: templates.data.map(item => item.name) }
    })
    expect(result).toEqual({ before: null, names: ['Semana'] })
    await expect(weekTemplate(page)).toHaveCount(1)
  } finally {
    await closeApp(h)
  }
})

for (const cancelled of [true, false]) {
  test('E153: a importação de modelo ' + (cancelled ? 'cancelada' : 'com CSV inválido') + ' deixa intactos os modelos e o histórico', async () => {
    const h = await open(library())
    try {
      await selectCsv(h, cancelled ? null : 'Arquivo inválido')
      const result = await h.page.evaluate(async () => {
        const api = (window as unknown as { rea: DesktopApi }).rea
        const load = await api.templates.importCsv()
        const templates = await api.templates.list()
        const status = await api.history.status()
        if (!templates.ok || !status.ok) throw new Error('Consulta recusada')
        return { load, ids: templates.data.map(t => t.id), undo: status.data.undoSeq }
      })
      expect(result.ids).toEqual(['t0'])
      expect(result.undo).toBeNull()
      if (cancelled) expect(result.load).toEqual({ ok: true, data: null })
      else {
        expect(result.load.ok).toBe(false)
        if (!result.load.ok) expect(result.load.error).toMatch(/CSV|coluna/i)
      }
    } finally {
      await closeApp(h)
    }
  })
}

test('E153: Desfazer no aviso de importação do CSV respeita a escrita posterior de outra janela', async () => {
  const h = await open()
  try {
    const { page } = h
    const other = await another(h)
    await selectCsv(h)
    await button(page, 'Modelos').click()
    const modal = page.getByRole('dialog', { name: 'Modelos', exact: true })
    const gate = await hold(h, page, IPC.templatesImportCsv)
    await button(modal, 'Importar CSV como modelo').click()
    await gate.request()
    const response = await other.evaluate(async () => {
      const api = (window as unknown as { rea: DesktopApi }).rea
      const saved = await api.templates.importCsv()
      if (!saved.ok || !saved.data) throw new Error(saved.ok ? 'Arquivo não lido' : saved.error)
      const task = await api.tasks.create({ content: 'Verificar', projectId: null })
      if (!task.ok) throw new Error(task.error)
      return saved
    })
    await gate.reply(response)
    await expect(modal.getByRole('searchbox')).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(weekTemplate(page)).toHaveCount(1)
    await button(page, 'Desfazer: Modelo “Semana” criado').click()
    const saved = await other.evaluate(async () => {
      const result = await (window as unknown as { rea: DesktopApi }).rea.bootstrap()
      if (!result.ok) throw new Error(result.error)
      return result.data.tasks.some(task => task.content === 'Verificar')
    })
    expect(saved).toBe(true)
    await expect(page.getByText(/^Outra alteração veio depois/)).toBeVisible({ timeout: 1800 })
  } finally {
    await closeApp(h)
  }
})

async function saveModel(page: Page) {
  await button(page.getByRole('complementary'), 'Sul 1').click()
  await button(main(page), 'Ações do projeto').click()
  await page.getByRole('menuitem', { name: 'Salvar como modelo' }).click()
  const form = page.getByRole('dialog', { name: 'Salvar como template' })
  await form.getByRole('textbox').fill('Roteiro')
  return form
}

test('E153: o nome do modelo em edição sobrevive à renomeação do projeto em outra janela', async () => {
  const h = await open(sample().task('reler', 'Reler', { project_id: 'sul' }))
  try {
    const { page } = h
    const other = await another(h)
    const form = await saveModel(page)
    await other.evaluate(async () => {
      const result = await (window as unknown as { rea: DesktopApi }).rea.projects.update({ id: 'sul', name: 'Destino' })
      if (!result.ok) throw new Error(result.error)
    })
    await expect(main(page).getByRole('heading', { name: 'Destino', level: 1 })).toBeVisible()
    await frame(page)
    await expect(form.getByRole('textbox')).toHaveValue('Roteiro', { timeout: 1400 })
    await button(form, 'Salvar template').click()
    await expect(page.getByRole('complementary').getByRole('button', { name: /^Roteiro 1/ })).toHaveCount(1)
  } finally {
    await closeApp(h)
  }
})

test('E153: o envio do modelo é único, bloqueia Esc e devolve o foco ao recusar', async () => {
  const h = await open(sample().task('reler', 'Reler', { project_id: 'sul' }))
  try {
    const { page } = h
    const form = await saveModel(page)
    const gate = await hold(h, page, IPC.templatesCreateFromProject)
    await button(form, 'Salvar template').evaluate(node => {
      const dialog = (node as HTMLButtonElement).form!
      dialog.requestSubmit()
      dialog.requestSubmit()
    })
    await expect.poll(gate.count).toBeGreaterThan(0)
    await frame(page)
    const requests = await gate.count()
    await page.keyboard.press('Escape')
    const visible = await form.isVisible()
    await gate.reply()
    await expect(page.getByText('Resposta de demonstração').first()).toBeVisible()
    expect({ requests, visible }).toEqual({ requests: 1, visible: true })
    await expect(form.getByRole('textbox')).toHaveValue('Roteiro')
    await expect(form.getByRole('textbox')).toBeFocused({ timeout: 1400 })
    await page.keyboard.press('Escape')
    await expect(form).toHaveCount(0)
  } finally {
    await closeApp(h)
  }
})

for (const scenario of ['daysOff', 'sidebarHidden', 'quickAddBar', 'reorder'] as const) {
  test('E153: recusar uma opção da lista não a grava com a próxima em ' + scenario, async () => {
    const h = await open(sample().setting('daysOff', []))
    try {
      const { page } = h
      await page.keyboard.press('Control+,')
      const dialog = settings(page)
      const productivity = scenario === 'daysOff'
      const sidebar = scenario === 'sidebarHidden'
      const section = productivity ? 'Produtividade' : sidebar ? 'Barra lateral' : 'Adição rápida'
      await button(dialog.getByRole('navigation'), section).click()
      const option = (name: string) => dialog.getByRole('checkbox', { name, exact: true })
      const first = productivity ? option('Seg') : sidebar ? option('Relatórios') : scenario === 'reorder'
        ? button(dialog, 'Mover para mais ações – Data') : button(dialog, 'Mover para a barra – Lembretes')
      const second = productivity ? option('Ter') : sidebar ? option('Hoje') : scenario === 'reorder'
        ? button(dialog, 'Subir – Anexo') : button(dialog, 'Mover para a barra – Etiquetas')
      const gate = await hold(h, page, IPC.settingsUpdate)
      await first.click()
      await gate.request()
      if (productivity) {
        await page.keyboard.press('Escape')
        await page.keyboard.press('Control+,')
        await button(dialog.getByRole('navigation'), section).click()
        await expect(first).toBeChecked({ timeout: 1400 })
      }
      await second.click()
      expect(await gate.count()).toBe(1)
      await gate.reply()
      await expect(page.getByText('Resposta de demonstração').first()).toBeVisible()
      const key = scenario === 'reorder' ? 'quickAddBar' : scenario
      const saved = () => page.evaluate(async key => {
        const api = (window as unknown as { rea: DesktopApi }).rea
        const r = await api.bootstrap()
        if (!r.ok) throw new Error(r.error)
        return r.data.settings[key]
      }, key)
      const expected = productivity ? [2] : sidebar ? ['today'] : scenario === 'reorder'
        ? ['project', 'date', 'attachment', 'priority'] : ['project', 'date', 'priority', 'attachment', 'labels']
      await expect.poll(saved, { timeout: 2000 }).toEqual(expected)
      if (productivity) await expect(first).not.toBeChecked()
      else if (sidebar) await expect(first).toBeChecked()
      else await expect(first).toBeVisible()
    } finally {
      await closeApp(h)
    }
  })
}

test('E153: o comentário em exclusão bloqueia a edição e a recusa devolve o texto', async () => {
  const h = await open()
  try {
    const { page } = h
    const d = await thread(page)
    await publish(d, 'A conferir')
    await menu(page, d, 'Editar comentário')
    await expect(editor(d)).toHaveText('A conferir')
    const gate = await hold(h, page, IPC.commentsDelete)
    await menu(page, d, 'Excluir comentário')
    await gate.request()
    const blocked = await d.evaluate(root => {
      const edit = root.querySelector<HTMLElement>('[aria-label="Texto do comentário"]')
      return Boolean(edit?.closest('[inert]') || (edit && !edit.isContentEditable))
    })
    await field(d).fill('Outro rascunho')
    await gate.reply()
    await expect(page.getByText('Resposta de demonstração').first()).toBeVisible()
    expect(blocked).toBe(true)
    await expect(editor(d)).toHaveText('A conferir')
    await expect(field(d)).toHaveText('Outro rascunho')
    await expect(field(d)).toBeFocused()
    await editor(d).fill('Versão conferida')
    await button(d, 'Atualizar').click()
    await expect(d.getByText('Versão conferida', { exact: true })).toBeVisible()
  } finally {
    await closeApp(h)
  }
})

for (const project of [true, false]) {
  test('E153: excluir sem ver a edição remota protege o conteúdo ' + (project ? 'da Entrada' : 'da tarefa'), async () => {
    const h = await open()
    try {
      const { page } = h
      const other = await another(h)
      const id = await page.evaluate(async project => {
        const api = (window as unknown as { rea: DesktopApi }).rea
        const target = project ? { projectId: null } : { taskId: 'a' }
        const saved = await api.comments.create({ ...target, content: 'Primeira versão' })
        if (!saved.ok) throw new Error(saved.error)
        return saved.data.id
      }, project)
      const d = project ? await thread(page) : await detail(page)
      await menu(page, d, 'Editar comentário')
      await editor(d).fill('Rascunho para descartar')
      await other.evaluate(async ({ id, project }) => {
        const api = (window as unknown as { rea: DesktopApi }).rea
        const changed = await api.comments.update({ id, content: 'Versão guardada' })
        if (!changed.ok) throw new Error(changed.error)
        const target = project ? { projectId: null } : { taskId: 'a' }
        const next = await api.comments.create({ ...target, content: 'Leitura concluída' })
        if (!next.ok) throw new Error(next.error)
      }, { id, project })
      await expect(d.getByText('Leitura concluída', { exact: true })).toBeVisible()
      await expect(editor(d)).toHaveText('Rascunho para descartar')
      await menu(page, d, 'Excluir comentário')
      await button(page.getByRole('alertdialog'), 'Descartar').click()
      await expect(page.getByText(/Outra janela alterou o comentário|Comentário excluído/).first()).toBeVisible()
      const content = await other.evaluate(async ({ id, project }) => {
        const api = (window as unknown as { rea: DesktopApi }).rea
        const state = project ? await api.comments.listForProject(null) : await api.comments.list('a')
        if (!state.ok) throw new Error(state.error)
        return state.data.find(item => item.id === id)?.content
      }, { id, project })
      expect(content).toBe('Versão guardada')
      await expect(page.getByText(/Outra janela alterou o comentário/).first()).toBeVisible()
    } finally {
      await closeApp(h)
    }
  })
}

test('E153: uma leitura parcial da conversa oferece nova tentativa depois de publicar', async () => {
  const h = await open()
  try {
    const { page } = h
    await page.evaluate(async () => {
      const result = await (window as unknown as { rea: DesktopApi }).rea.comments.create({ projectId: null, content: 'Já publicado' })
      if (!result.ok) throw new Error(result.error)
    })
    const gate = await hold(h, page, IPC.commentsListForProject)
    const d = await thread(page)
    await gate.request()
    await gate.reply()
    const retry = button(d, 'Tentar novamente')
    await expect(retry).toBeVisible()
    await publish(d, 'Nova publicação')
    await expect(retry).toBeVisible({ timeout: 1500 })
    await retry.click()
    await expect(d.getByText('Já publicado', { exact: true })).toBeVisible()
    await expect(d.getByText('Nova publicação', { exact: true })).toHaveCount(1)
    await expect(retry).toHaveCount(0)
  } finally {
    await closeApp(h)
  }
})

test('E153: dois arquivos de mesmo nome e tamanho chegam ao comentário com os dois conteúdos', async () => {
  const h = await open()
  try {
    const { page } = h
    const d = await thread(page)
    const remove = d.getByRole('button', { name: 'Remover nota.txt', exact: true })
    for (const [index, text] of ['ABC', 'XYZ'].entries()) {
      const dir = join(h.profile, 'selecao-' + index)
      mkdirSync(dir)
      const path = join(dir, 'nota.txt')
      writeFileSync(path, text)
      await h.app.evaluate(({ dialog }, file) => {
        dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [file] })
      }, path)
      await button(d, 'Anexar arquivo').click()
      await expect(remove).toHaveCount(index + 1, { timeout: 1700 })
    }
    await publish(d, 'Notas distintas')
    const previews = d.getByText('nota.txt', { exact: true })
    await expect(previews).toHaveCount(2)
    for (const [index, text] of ['ABC', 'XYZ'].entries()) {
      await previews.nth(index).click()
      await expect(page.getByText(text, { exact: true })).toBeVisible()
      await page.keyboard.press('Escape')
    }
  } finally {
    await closeApp(h)
  }
})

for (const erase of [false, true]) {
  test('E153: a versão longa importada permite ' + (erase ? 'excluir o comentário' : 'reduzir o texto'), async () => {
    const h = await open(sample().comment('longo', 'a', 'x'.repeat(15_001)))
    try {
      const d = await detail(h.page)
      await menu(h.page, d, erase ? 'Excluir comentário' : 'Editar comentário')
      if (erase) {
        await expect(button(d, 'Mais ações do comentário')).toHaveCount(0, { timeout: 1600 })
      } else {
        await editor(d).fill('Resumo')
        await button(d, 'Atualizar').click()
        await expect(editor(d)).toHaveCount(0, { timeout: 1600 })
      }
      const saved = await h.page.evaluate(async () => {
        const state = await (window as unknown as { rea: DesktopApi }).rea.comments.list('a')
        if (!state.ok) throw new Error(state.error)
        return state.data.map(comment => comment.content.length)
      })
      expect(saved).toEqual(erase ? [] : [6])
    } finally {
      await closeApp(h)
    }
  })
}

test('E153: navegar para uma tarefa durante a criação por modelo mantém o detalhe', async () => {
  const h = await open(library())
  try {
    const { page } = h
    await quickTemplate(page).click()
    const gate = await hold(h, page, IPC.templatesCreateProject)
    await button(model(page), 'Criar projeto').click()
    await gate.request()
    const input = await gate.input() as Parameters<DesktopApi['templates']['createProject']>[0]
    await navigate(h, { type: 'task', id: 'b' })
    const title = panel(page).getByRole('textbox', { name: 'Conteúdo da tarefa' })
    await expect(title).toHaveText('Revisar')
    await gate.release()
    const result = await page.evaluate(args => (window as unknown as { rea: DesktopApi }).rea.templates.createProject(args), input)
    expect(result.ok).toBe(true)
    await gate.reply(result)
    await expect(model(page)).toHaveCount(0)
    await frame(page)
    await expect(title).toHaveText('Revisar', { timeout: 1700 })
  } finally {
    await closeApp(h)
  }
})

for (const sending of [false, true]) {
  test('E153: Voltar pelo histórico preserva o formulário de modelo ' + (sending ? 'em envio' : 'em edição'), async () => {
    const h = await open(sample().task('reler', 'Reler', { project_id: 'sul' }))
    try {
      const { page } = h
      await page.keyboard.press('g')
      await page.keyboard.press('c')
      const history = main(page).getByRole('heading', { name: 'Concluídas', level: 1 })
      await expect(history).toBeVisible()
      const form = await saveModel(page)
      const gate = sending ? await hold(h, page, IPC.templatesCreateFromProject) : null
      if (gate) {
        await button(form, 'Salvar template').click()
        await gate.request()
      }
      const win = await h.app.browserWindow(page)
      const back = () => win.evaluate((value, event) => value.webContents.send(event, 'back'), EVENTS.viewHistory)
      await back()
      await frame(page)
      if (gate) await gate.reply()
      await expect(form.getByRole('textbox')).toHaveValue('Roteiro', { timeout: 1700 })
      await expect(button(form, 'Cancelar')).toBeEnabled()
      await button(form, 'Cancelar').click()
      await back()
      await expect(history).toBeVisible()
    } finally {
      await closeApp(h)
    }
  })
}

test('E153: aguardar a gravação da pasta de backup inclusive ao reabrir o diálogo', async () => {
  const h = await open()
  try {
    const { page } = h
    await page.keyboard.press('Control+,')
    const d = settings(page)
    const gate = await hold(h, page, IPC.settingsUpdate)
    const picker = await hold(h, page, IPC.backupChooseFolder)
    const backup = await hold(h, page, IPC.backupRunNow)
    await d.getByRole('combobox', { name: 'Começo da semana' }).selectOption('monday')
    await gate.request()
    const backups = button(d.getByRole('navigation'), 'Backups')
    await backups.click()
    const run = button(d, 'Fazer backup agora')
    await button(d, 'Escolher').click()
    await picker.request()
    await picker.reply({ ok: true, data: { path: 'Pasta de demonstração' } })
    await expect(d.getByText('Pasta de demonstração', { exact: true })).toBeVisible()
    const blocked = await run.isDisabled()
    await run.evaluate(node => (node as HTMLButtonElement).click())
    await page.keyboard.press('Escape')
    await page.keyboard.press('Control+,')
    await backups.click()
    const after = await run.isDisabled()
    await run.evaluate(node => (node as HTMLButtonElement).click())
    await gate.release()
    const pending = await hold(h, page, IPC.settingsUpdate)
    await gate.reply()
    await pending.request()
    await pending.reply()
    await expect(d.getByText('Pasta de demonstração', { exact: true })).toHaveCount(0)
    const calls = await backup.count()
    await backup.reply()
    expect({ blocked, after, calls }).toEqual({ blocked: true, after: true, calls: 0 })
    await expect(run).toBeEnabled()
  } finally {
    await closeApp(h)
  }
})

test('E153: selecionar duas vezes o mesmo arquivo mantém uma única cópia na tarefa', async () => {
  const h = await open()
  try {
    const d = await detail(h.page)
    await button(d, 'Comentar').click()
    const same = d.getByRole('button', { name: 'Remover nota.txt', exact: true })
    const file = join(h.profile, 'nota.txt')
    writeFileSync(file, 'Nota')
    await h.app.evaluate(({ dialog }, path) => {
      dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [path] })
    }, file)
    const choices = await h.page.evaluate(async () => {
      const api = (window as unknown as { rea: DesktopApi }).rea
      const first = await api.attachments.pickFiles()
      const second = await api.attachments.pickFiles()
      if (!first.ok || !second.ok) throw new Error('Escolha recusada')
      return [first, second]
    })
    const latest = choices[1].data[0]
    expect(choices[0].data[0].token !== latest.token).toBe(true)
    for (const choice of choices) {
      const picker = await hold(h, h.page, IPC.attachmentsPickFiles)
      await button(d, 'Anexar arquivo').click()
      await picker.request()
      await picker.reply(choice)
      await frame(h.page)
      await expect(button(d, 'Anexar arquivo')).toBeEnabled()
      await expect(same).toHaveCount(1, { timeout: 1700 })
    }
    const gate = await hold(h, h.page, IPC.commentsCreate)
    await button(d, 'Comentar').click()
    await gate.request()
    const input = await gate.input() as Parameters<DesktopApi['comments']['create']>[0]
    expect(input.attachments?.length).toBe(1)
    expect(input.attachments?.[0].token === latest.token).toBe(true)
    await gate.release()
    const result = await h.page.evaluate(input =>
      (window as unknown as { rea: DesktopApi }).rea.comments.create(input), input)
    await gate.reply(result)
    await expect(same).toHaveCount(0)
    await expect(d.getByText('nota.txt', { exact: true })).toHaveCount(1)
    const stored = await h.page.evaluate(async () => {
      const list = await (window as unknown as { rea: DesktopApi }).rea.comments.list('a')
      if (!list.ok) throw new Error(list.error)
      return list.data.map(item => item.attachments.length)
    })
    expect(stored).toEqual([1])
  } finally {
    await closeApp(h)
  }
})

test('E153: o processo principal recusa um destino de backup diferente da pasta exibida', async () => {
  const h = await open()
  try {
    const result = await h.page.evaluate(async () => {
      const api = (window as unknown as { rea: DesktopApi }).rea
      const current = await api.bootstrap()
      if (!current.ok || current.data.settings.backupFolder) throw new Error('Perfil inesperado')
      return api.desktop.backupNow('Anterior')
    })
    expect(result).toMatchObject({ ok: false, code: 'backup.changedFolder' })
  } finally {
    await closeApp(h)
  }
})
