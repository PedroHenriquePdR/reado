import { expect, test, type Locator, type Page } from '@playwright/test'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { DesktopApi } from '../src/shared/api'
import { BackupBuilder } from '../src/shared/testing/backup-builder'
import { closeApp, createProfile, launchApp, runBackupImport, runCliStatus, todayInAppZone } from './helpers'

const button = (root: Locator | Page, name: string) => root.getByRole('button', { name, exact: true })
const box = (root: Locator | Page, name: string) => root.getByRole('textbox', { name, exact: true })
const quick = (page: Page) => page.getByRole('dialog', { name: 'Adicionar tarefa' })
const inline = (page: Page) => page.locator('main [data-inline-composer]')
const add = (page: Page) => button(page.getByRole('main'), 'Adicionar tarefa')
const row = (page: Page) => page.locator('main [data-task-id="a"] [data-row-focus]')

function sample() {
  const profile = createProfile()
  const file = join(profile, 'edicao.json')
  writeFileSync(file, new BackupBuilder().setting('language', 'pt-BR')
    .project('p', 'Projeto de teste')
    .task('a', 'Tarefa inicial', { child_order: 1 }).task('b', 'Outra tarefa', { child_order: 2 }).toJSON())
  runBackupImport(profile, file)
  return launchApp(profile, { env: { READO_LANGUAGE: '' } })
}

async function select(field: Locator, text: string) {
  await field.evaluate((el, value) => {
    const nodes = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
    for (let node = nodes.nextNode(); node; node = nodes.nextNode()) {
      const start = node.textContent?.indexOf(value) ?? -1
      if (start < 0) continue
      const range = document.createRange()
      range.setStart(node, start)
      range.setEnd(node, start + value.length)
      const selection = window.getSelection()!
      selection.removeAllRanges()
      selection.addRange(range)
      return
    }
    throw new Error('Trecho não encontrado')
  }, text)
  await expect.poll(() => field.evaluate(() => window.getSelection()?.toString())).toBe(text)
}

async function paste(field: Locator, value: string) {
  await field.evaluate((el, text) => {
    const data = new DataTransfer()
    data.setData('text/plain', text)
    el.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: data }))
  }, value)
}

test('E138: Tab no Q vazio alcança o envio, sem criar uma tarefa sem título', async () => {
  const h = await sample()
  try {
    const { page } = h
    await row(page).focus()
    await page.keyboard.press('q')
    const form = quick(page)
    const field = box(form, 'Adicionar tarefa')
    const submit = button(form, 'Adicionar tarefa')
    const plus = button(form, 'Ações da tarefa')
    await expect(field).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(button(form, 'Cancelar')).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(submit).toBeFocused({ timeout: 1500 })
    await expect(submit).toBeDisabled()
    await page.keyboard.press('Enter')
    await page.keyboard.press('Space')
    await submit.evaluate(el => (el as HTMLElement).click())
    await expect(form).toBeVisible()
    await expect(submit).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(plus).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(field).toBeFocused()
    await page.keyboard.press('Shift+Tab')
    await expect(plus).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(row(page)).toBeFocused()
    await expect(page.locator('main [data-task-id]')).toHaveCount(2)
  } finally {
    await closeApp(h)
  }
})

for (const action of ['clique', 'A'] as const) {
  test('E138: ao cancelar a inclusão por ' + action + ' o botão da lista recebe o foco', async () => {
    const h = await sample()
    try {
      const { page } = h
      await page.setViewportSize({ width: 600, height: 480 })
      if (action === 'clique') await add(page).click()
      else await page.keyboard.press('a')
      const field = box(inline(page), 'Nova tarefa')
      await expect(field).toBeFocused()
      await page.keyboard.press('Escape')
      await expect(inline(page)).toHaveCount(0)
      await expect(add(page)).toBeFocused({ timeout: 1500 })
      await page.keyboard.press('Enter')
      await expect(field).toBeFocused()
      await field.fill('Amostra para descartar')
      await button(inline(page), 'Cancelar').click()
      const discard = page.getByRole('alertdialog')
      await expect(discard).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(field).toBeFocused()
      await expect(field).toHaveText('Amostra para descartar')
      await page.keyboard.press('Escape')
      await button(discard, 'Descartar').click()
      await expect(add(page)).toBeFocused()
      await expect(page.locator('main [data-task-id]')).toHaveCount(2)
    } finally {
      await closeApp(h)
    }
  })
}

for (const mode of ['Q', 'lista'] as const) {
  test('E138: Uma tarefa só substitui a seleção no ' + mode + ' e conserva o cursor e o histórico local', async () => {
    const h = await sample()
    try {
      const { page } = h
      if (mode === 'Q') await page.keyboard.press('q')
      else await add(page).click()
      const field = mode === 'Q' ? box(quick(page), 'Adicionar tarefa') : box(inline(page), 'Nova tarefa')
      await expect(field).toBeFocused()
      await field.fill('Prefixo texto final')
      await select(field, 'texto')
      await paste(field, 'duas\nlinhas')
      const alert = page.getByRole('alertdialog', { name: 'Adicionar 2 tarefas?' })
      await expect(alert).toBeVisible()
      await button(alert, 'Uma tarefa só').click()
      await expect(field).toBeFocused()
      await expect(field).toHaveText('Prefixo duas linhas final', { timeout: 1500 })
      await page.keyboard.press('Control+z')
      await expect(field).toHaveText('Prefixo texto final')
      await page.keyboard.press('Control+Shift+z')
      await expect(field).toHaveText('Prefixo duas linhas final')
      await page.keyboard.insertText('!')
      await expect(field).toHaveText('Prefixo duas linhas! final')
      await page.keyboard.press('Enter')
      await expect(page.getByRole('main').getByText('Prefixo duas linhas! final', { exact: true })).toBeVisible()
      await expect(page.locator('main [data-task-id]')).toHaveCount(3)
      if (mode === 'lista') {
        await expect(field).toBeFocused()
        await expect(field).toHaveText('')
      } else {
        await expect(quick(page)).toHaveCount(0)
      }
    } finally {
      await closeApp(h)
    }
  })
}

test('E138: cancelar a colagem preserva a seleção, as marcas e o destino do próximo caractere', async () => {
  const h = await sample()
  try {
    const { page } = h
    await page.keyboard.press('q')
    const field = box(quick(page), 'Adicionar tarefa')
    await field.fill('Ler um livro')
    await select(field, 'um')
    await page.keyboard.press('Control+b')
    await expect(field.locator('strong')).toHaveText('um')
    await select(field, 'um')
    await paste(field, 'dois\noutros')
    await expect(page.getByRole('alertdialog')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(field).toBeFocused()
    await expect(field.locator('strong')).toHaveText('um')
    await expect.poll(() => field.evaluate(() => getSelection()?.toString()), { timeout: 1300 }).toBe('um')
    await page.keyboard.insertText('o')
    await expect(field).toHaveText('Ler o livro')
    await expect(field.locator('strong')).toHaveText('o')
  } finally {
    await closeApp(h)
  }
})

test('E138: unir linhas longas leva o excedente inteiro à descrição sem dividir o emoji', async () => {
  const h = await sample()
  try {
    const { page } = h
    await page.keyboard.press('q')
    const form = quick(page)
    const field = box(form, 'Adicionar tarefa')
    const start = 'b'.repeat(1999)
    await paste(field, start + '👩‍🔬\nfinal')
    await button(page.getByRole('alertdialog'), 'Uma tarefa só').click()
    await expect(field).toHaveText(start, { timeout: 1700 })
    const description = box(form, 'Descrição')
    await expect(description).toHaveText('👩‍🔬 final')
    await description.press('Control+z')
    await expect(description).toHaveText('', { timeout: 1600 })
    await expect(field).toHaveText(start)
    await description.press('Control+y')
    await expect(description).toHaveText('👩‍🔬 final')
    await expect(form.locator('[data-limit-counter]')).toHaveText('1999/2000')
    await button(form, 'Adicionar tarefa').click()
    const last = page.locator('main [data-task-id]').filter({ hasText: start })
    await expect(last).toContainText('👩‍🔬 final')
  } finally {
    await closeApp(h)
  }
})

for (const theme of ['light', 'dark'] as const) {
  test('E138: o título extenso no Q rola em 200 px e não disputa largura com o contador em ' + theme, async () => {
    const h = await sample()
    try {
      const { page } = h
      await page.setViewportSize({ width: 1440, height: 900 })
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' })
      await page.keyboard.press('q')
      const form = quick(page)
      const field = box(form, 'Adicionar tarefa')
      const text = 'Uma linha de ensaio com espaço para o cursor e a seleção do texto. '.repeat(3).trim()
      const sampleText = Array.from({ length: 9 }, () => text).join(' ')
      expect(sampleText).toHaveLength(1808)
      await expect(field).toBeFocused()
      await page.keyboard.insertText(sampleText)
      const counter = form.locator('[data-limit-counter]')
      await expect(counter).toHaveText('1808/2000')
      for (const [width, height] of [[1440, 900], [600, 480], [751, 550], [680, 480], [1024, 768], [1920, 1080]]) {
        await page.setViewportSize({ width, height })
        await expect(field).toHaveCSS('height', '200px', { timeout: 1600 })
        const w = Math.min(width - 64, 580)
        await expect(field).toHaveCSS('width', (w - 34) + 'px')
        await expect(form).toHaveCSS('height', '298px')
        await expect(counter).toHaveCSS('height', '24px')
        await expect.poll(() => field.evaluate(e => {
          const box = e.getBoundingClientRect()
          const selection = window.getSelection()
          if (!selection || !selection.rangeCount || !selection.isCollapsed || !e.contains(selection.anchorNode)) return false
          const cursor = selection.getRangeAt(0).getBoundingClientRect()
          return cursor.height > 0 && cursor.top >= box.top - 1 && cursor.bottom <= box.bottom + 1
        })).toBe(true)
        await expect(button(form, 'Adicionar tarefa')).toBeInViewport({ ratio: 1 })
        await expect(field).toHaveText(sampleText)
      }
      await page.keyboard.press('Control+Home')
      await page.keyboard.insertText('X')
      await expect(field).toHaveText('X' + sampleText)
      await expect.poll(() => field.evaluate(el => el.scrollTop)).toBe(0)
      await page.keyboard.press('Escape')
      await page.keyboard.press('Escape')
      await expect(field).toBeFocused()
      await expect(field).toHaveText('X' + sampleText)
    } finally {
      await closeApp(h)
    }
  })
}

for (const theme of ['light', 'dark'] as const) {
  test('E138: inclusão na lista com rolagem e dois atalhos em ' + theme, async () => {
    const profile = createProfile()
    const file = join(profile, 'lista.json')
    const data = new BackupBuilder().setting('language', 'pt-BR').setting('quickAddBar', ['project', 'date'])
    const today = todayInAppZone()
    for (let i = 0; i < 32; i++) data.task('t' + i, 'Linha ' + i, { due_date: today })
    writeFileSync(file, data.toJSON())
    runBackupImport(profile, file)
    const h = await launchApp(profile)
    try {
      const { page } = h
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' })
      await page.getByRole('complementary').getByRole('button', { name: /^Hoje/ }).click()
      await add(page).click()
      const form = inline(page)
      const field = box(form, 'Nova tarefa')
      const send = button(form, 'Adicionar tarefa')
      await expect(field).toBeFocused()
      const tone = (n: number) => 'rgb(' + [n, n, n].join(', ') + ')'
      await expect.soft(form).toHaveCSS('border-top-color', tone(theme === 'dark' ? 112 : 184), { timeout: 1200 })
      await expect.soft(form).toHaveCSS('background-color', tone(theme === 'dark' ? 40 : 255), { timeout: 1200 })
      await expect(field).toHaveCSS('font-size', '16px')
      await expect(field).toHaveCSS('line-height', '23px')
      await expect(send).toHaveCSS('width', '32px')
      await expect(send).toHaveCSS('height', '32px')
      for (const [width, height, expected] of [[600, 480, 473], [680, 480, 553], [751, 550, 344],
        [1024, 768, 617], [1440, 900, 800], [1920, 1080, 800]]) {
        await page.setViewportSize({ width, height })
        await expect(form).toHaveCSS('width', expected + 'px')
        await expect(field).toHaveCSS('width', (expected - 26) + 'px')
        await expect(form).toHaveCSS('height', '89px')
        await expect(form.getByRole('group', { name: 'Barra' }).getByRole('button', { name: /^(Data|Projeto)$/ })).toHaveCount(2)
      }
    } finally {
      await closeApp(h)
    }
  })
}

test('E138: a janela global insere no cursor e mantém o trecho ao ocultar e reabrir', async () => {
  const h = await sample()
  try {
    const opened = h.app.waitForEvent('window')
    runCliStatus(h.profile, ['reado://quick-add'])
    const page = await opened
    const win = await h.app.browserWindow(page)
    const field = box(page, 'Adicionar tarefa')
    await expect(field).toBeFocused()
    await field.fill('Ler extra')
    await field.press('End')
    for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowLeft')
    await h.app.evaluate(({ clipboard }) => clipboard.writeText('**capítulo**\nseguinte'))
    await page.keyboard.press('Control+v')
    await button(page.getByRole('alertdialog'), 'Uma tarefa só').click()
    await expect(field).toBeFocused()
    await expect(field).toHaveText('Ler capítulo seguinteextra', { timeout: 1600 })
    await expect(field.locator('strong')).toHaveText('capítulo')
    await page.keyboard.insertText(' ')
    await expect(field).toHaveText('Ler capítulo seguinte extra')
    await button(page, 'Cancelar').click()
    await expect.poll(() => win.evaluate(w => w.isVisible())).toBe(false)
    runCliStatus(h.profile, ['reado://quick-add'])
    await expect.poll(() => win.evaluate(w => w.isVisible())).toBe(true)
    await expect(field).toBeFocused()
    await expect(field).toHaveText('Ler capítulo seguinte extra')
    await expect(field.locator('strong')).toHaveText('capítulo')
    await page.keyboard.press('Enter')
    await expect.poll(() => win.evaluate(w => w.isVisible())).toBe(false)
    await expect(h.page.locator('main [data-task-id]').filter({ hasText: 'Ler capítulo seguinte extra' })).toHaveCount(1)
  } finally {
    await closeApp(h)
  }
})

test('E138: o anexo continua no Q ao cancelar a colagem e ao inserir sobre a seleção', async () => {
  const h = await sample()
  try {
    const { page, app } = h
    const file = join(h.profile, 'ensaio-e138.txt')
    writeFileSync(file, 'Texto do ensaio de colagem.')
    await app.evaluate(({ dialog }, path) => {
      dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [path] })
    }, file)
    await page.keyboard.press('q')
    const form = quick(page)
    const field = box(form, 'Adicionar tarefa')
    await field.fill('Visitar região central')
    await button(form, 'Anexo').click()
    const files = form.getByRole('list', { name: 'Anexos da nova tarefa' })
    await expect(files.getByRole('listitem')).toHaveCount(1)
    await field.focus()
    await select(field, 'região')
    await app.evaluate(({ clipboard }) => clipboard.writeText('a\npraça'))
    await page.keyboard.press('Control+v')
    const alert = page.getByRole('alertdialog', { name: 'Colar como uma tarefa?' })
    await expect(button(alert, 'Uma por linha')).toHaveCount(0)
    await button(alert, 'Cancelar').click()
    await expect(field).toBeFocused()
    await expect(files).toContainText('ensaio-e138.txt')
    await expect(field).toHaveText('Visitar região central')
    await page.keyboard.press('Control+v')
    await button(alert, 'Uma tarefa só').click()
    await expect(field).toBeFocused()
    await expect(field).toHaveText('Visitar a praça central', { timeout: 1600 })
    await page.keyboard.press('Enter')
    await expect(form).toHaveCount(0)
    await expect(page.locator('main [data-task-id]')).toHaveCount(3)
    await page.getByText('Visitar a praça central', { exact: true }).click()
    await page.getByRole('dialog', { name: 'Detalhes da tarefa' }).getByRole('button', { name: /^ensaio-e138\.txt / }).click()
    await expect(page.getByRole('dialog', { name: 'ensaio-e138.txt' })).toContainText('Texto do ensaio de colagem.')
  } finally {
    await closeApp(h)
  }
})

test('E138: digitar depois da colagem não mistura os dois passos do histórico do campo', async () => {
  const h = await sample()
  try {
    const { page } = h
    const history = () => page.evaluate(() => (window as unknown as { rea: DesktopApi }).rea.history.status())
    await page.evaluate(async () => {
      const result = await (window as unknown as { rea: DesktopApi }).rea.tasks.update({ id: 'b', priority: 1 })
      if (!result.ok) throw new Error(result.error)
    })
    const before = await history()
    if (!before.ok || before.data.undoSeq === null) throw new Error('O histórico precisa de uma ação anterior')
    await page.keyboard.press('q')
    const field = box(quick(page), 'Adicionar tarefa')
    await expect(field).toBeFocused()
    await page.keyboard.insertText('Tema ')
    await page.keyboard.press('Control+b')
    await paste(field, 'um\ndois')
    await button(page.getByRole('alertdialog'), 'Uma tarefa só').click()
    await expect(field).toBeFocused()
    await expect(field.locator('strong')).toHaveText('um dois', { timeout: 1700 })
    await page.keyboard.insertText('!')
    await page.keyboard.press('Control+z')
    await expect(field).toHaveText('Tema um dois')
    expect(await history()).toEqual(before)
    await expect(field.locator('strong')).toHaveText('um dois')
    await page.keyboard.press('Control+z')
    await expect(field).toHaveJSProperty('textContent', 'Tema ')
    await page.keyboard.press('Control+y')
    await page.keyboard.press('Control+y')
    await expect(field).toHaveText('Tema um dois!')
    expect(await history()).toEqual(before)
  } finally {
    await closeApp(h)
  }
})

test('E138: se o excedente não cabe na descrição, a colagem preserva os dois campos', async () => {
  const h = await sample()
  try {
    const { page } = h
    await page.keyboard.press('q')
    const form = quick(page)
    const title = box(form, 'Adicionar tarefa')
    const note = box(form, 'Descrição')
    await title.fill('Plano inicial')
    await title.press('End')
    await title.press('ArrowDown')
    const original = 'n'.repeat(19999)
    await note.fill(original)
    await title.focus()
    await select(title, 'inicial')
    await paste(title, 'a'.repeat(1999) + '\nfim')
    await button(page.getByRole('alertdialog'), 'Uma tarefa só').click()
    await expect(page.getByText('A alteração passaria do limite de 20000 caracteres.')).toBeVisible({ timeout: 1600 })
    await expect(title).toBeFocused()
    await expect(title).toHaveText('Plano inicial')
    await expect(note).toHaveText(original)
    await page.keyboard.insertText('revisado')
    await expect(title).toHaveText('Plano revisado')
  } finally {
    await closeApp(h)
  }
})

test('E138: ao passar do limite, a colagem pode ser desfeita em cada campo', async () => {
  const h = await sample()
  try {
    const { page } = h
    await page.keyboard.press('q')
    const form = quick(page)
    const field = box(form, 'Adicionar tarefa')
    await field.fill('Trecho anterior')
    await field.press('End')
    await field.press('ArrowDown')
    const note = box(form, 'Descrição')
    await expect(note).toBeFocused()
    await page.keyboard.insertText('Registro ')
    await field.press('Control+a')
    const start = 'A'.repeat(1999)
    await paste(field, start + '👩‍🔬\nfinal')
    await button(page.getByRole('alertdialog'), 'Uma tarefa só').click()
    await expect(field).toHaveText(start)
    await expect(note).toHaveText('Registro 👩‍🔬 final')
    await field.press('Control+z')
    await expect(field).toHaveText('Trecho anterior', { timeout: 1650 })
    await field.press('Control+y')
    await expect(field).toHaveText(start)
    await note.press('Control+z')
    await expect(note).toHaveJSProperty('textContent', 'Registro ')
    await note.press('Control+z')
    await expect(note).toHaveText('')
    await note.press('Control+y')
    await note.press('Control+y')
    await expect(note).toHaveText('Registro 👩‍🔬 final')
  } finally {
    await closeApp(h)
  }
})

for (const fragment of ['**a p1 texto**', '[ver p1 aqui](https://example.org/teste)']) {
  test('E138: no limite, uma marca completa vai para a descrição e p1 fica no texto ' + fragment[0], async () => {
    const h = await sample()
    try {
      const { page } = h
      await page.keyboard.press('q')
      const form = quick(page)
      const field = box(form, 'Adicionar tarefa')
      const start = 'x'.repeat(1989)
      await expect(field).toBeFocused()
      await paste(field, start + ' ' + fragment + '\nfim')
      await button(page.getByRole('alertdialog'), 'Uma tarefa só').click()
      await expect(box(form, 'Descrição')).toContainText('p1', { timeout: 1600 })
      await button(form, 'Adicionar tarefa').click()
      await expect(form).toHaveCount(0)
      const stored = await page.evaluate(async () => {
        const snapshot = await (window as unknown as { rea: DesktopApi }).rea.bootstrap()
        if (!snapshot.ok) throw new Error(snapshot.error)
        return snapshot.data.tasks.find(task => task.content.length > 1900)
      })
      expect(stored).toMatchObject({ content: start, description: fragment + ' fim', priority: 4 })
    } finally {
      await closeApp(h)
    }
  })
}

for (const choice of ['One task', 'One per line', 'Cancel']) {
  test('E138: mudar o idioma em outra janela conserva a colagem até escolher ' + choice, async () => {
    const h = await sample()
    try {
      const { page, app } = h
      const opened = app.waitForEvent('window')
      await page.keyboard.press('Control+Shift+N')
      const other = await opened
      await expect(row(other)).toBeVisible()
      await page.bringToFront()
      await page.keyboard.press('q')
      const field = box(quick(page), 'Adicionar tarefa')
      await field.fill('Ver ponto adiante')
      await select(field, 'ponto')
      await paste(field, 'Alfa\nBeta')
      const alert = page.getByRole('alertdialog')
      await expect(button(alert, 'Uma tarefa só')).toBeVisible()
      await other.evaluate(async () => {
        const api = (window as unknown as { rea: DesktopApi }).rea
        const result = await api.settings.update({ patch: { language: 'en' } })
        if (!result.ok) throw new Error(result.error)
      })
      await expect(button(alert, choice)).toBeVisible({ timeout: 2000 })
      await button(alert, choice).click()
      await expect(alert).toHaveCount(0)
      if (choice === 'One per line') {
        await expect(page.locator('main [data-task-id]')).toHaveCount(4, { timeout: 1900 })
        await expect(page.getByText('Alfa', { exact: true })).toBeVisible()
        await expect(page.getByText('Beta', { exact: true })).toBeVisible()
      } else {
        const current = box(page, 'Add task')
        await expect(current).toBeFocused()
        if (choice === 'Cancel') {
          await page.keyboard.insertText('item')
          await expect(current).toHaveText('Ver item adiante', { timeout: 1600 })
        } else {
          await expect(current).toHaveText('Ver Alfa Beta adiante', { timeout: 1600 })
          await current.press('Control+z')
          await expect(current).toHaveText('Ver ponto adiante')
        }
      }
    } finally {
      await closeApp(h)
    }
  })
}

test('E138: Uma por linha conserva a descrição já escrita e informa que ela vai para todas', async () => {
  const h = await sample()
  try {
    const { page } = h
    await page.keyboard.press('q')
    const form = quick(page)
    const title = box(form, 'Adicionar tarefa')
    await title.fill('Título inicial')
    await title.press('End')
    await title.press('ArrowDown')
    await box(form, 'Descrição').fill('Referência em comum')
    await title.focus()
    await paste(title, 'Primeira etapa\nSegunda etapa')
    const alert = page.getByRole('alertdialog')
    await expect.soft(alert).toContainText('A descrição será incluída em todas as tarefas.', { timeout: 1200 })
    await button(alert, 'Uma por linha').click()
    await expect(form).toHaveCount(0)
    await expect(page.locator('main [data-task-id]')).toHaveCount(4)
    const withDescription = page.locator('main [data-task-id]').filter({ hasText: 'Referência em comum' })
    await expect(withDescription).toHaveCount(2, { timeout: 1650 })
    await page.keyboard.press('Control+z')
    await expect(page.locator('main [data-task-id]')).toHaveCount(2)
  } finally {
    await closeApp(h)
  }
})

test('E138: a troca de idioma reconstrói os rótulos e preserva o rascunho da lista', async () => {
  const h = await sample()
  try {
    const { page, app } = h
    const opened = app.waitForEvent('window')
    await page.keyboard.press('Control+Shift+N')
    const other = await opened
    await expect(row(other)).toBeVisible()
    await page.bringToFront()
    await add(page).click()
    const form = inline(page)
    const field = box(form, 'Nova tarefa')
    await field.fill('Manter rascunho')
    await field.press('Control+a')
    await page.keyboard.press('Control+b')
    await expect(field.locator('strong')).toHaveText('Manter rascunho')
    await other.evaluate(async () => {
      const api = (window as unknown as { rea: DesktopApi }).rea
      const reply = await api.settings.update({ patch: { language: 'en' } })
      if (!reply.ok) throw new Error(reply.error)
    })
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    await expect(page.getByRole('main').getByRole('heading', { name: 'Inbox', exact: true })).toBeVisible()
    const current = form.getByRole('textbox').first()
    await expect(current.locator('strong')).toHaveText('Manter rascunho', { timeout: 1600 })
    await expect(current).toBeFocused()
    await page.keyboard.press('Control+z')
    await expect(current.locator('strong')).toHaveCount(0)
    await expect(current).toHaveText('Manter rascunho')
    await button(form, 'Add task').click()
    await expect(page.locator('main [data-task-id]').filter({ hasText: 'Manter rascunho' })).toHaveCount(1)
  } finally {
    await closeApp(h)
  }
})

test('E138: colar ao fim de um título cheio mantém o histórico anterior do título', async () => {
  const h = await sample()
  try {
    const { page } = h
    await page.keyboard.press('q')
    const form = quick(page)
    const field = box(form, 'Adicionar tarefa')
    await expect(field).toBeFocused()
    const original = 'x'.repeat(2000)
    await page.keyboard.insertText(original)
    await expect(field).toHaveText(original)
    await paste(field, 'extra')
    const description = box(form, 'Descrição')
    await expect(description).toHaveText('extra')
    await field.press('Control+z')
    await expect(field).toHaveText('', { timeout: 1650 })
    await expect(description).toHaveText('extra')
    await field.press('Control+y')
    await expect(field).toHaveText(original)
  } finally {
    await closeApp(h)
  }
})

test('E138: ao deslocar o sufixo para a descrição, o cursor segue a inserção no meio', async () => {
  const h = await sample()
  try {
    const { page } = h
    await page.keyboard.press('q')
    const form = quick(page)
    const field = box(form, 'Adicionar tarefa')
    await field.fill('Ler ' + 'x'.repeat(1995))
    await field.press('Control+End')
    await field.press('ArrowDown')
    const desc = box(form, 'Descrição')
    await expect(desc).toBeFocused()
    await field.press('Control+Home')
    for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowRight')
    await paste(field, 'Alfa\nBeta')
    await button(page.getByRole('alertdialog'), 'Uma tarefa só').click()
    await expect(field).toBeFocused()
    await expect(field).toHaveText('Ler Alfa Beta' + 'x'.repeat(1987))
    await expect(desc).toHaveText('xxxxxxxx')
    await page.keyboard.press('Backspace')
    await expect(field).toHaveText('Ler Alfa Bet' + 'x'.repeat(1987), { timeout: 1650 })
  } finally {
    await closeApp(h)
  }
})
