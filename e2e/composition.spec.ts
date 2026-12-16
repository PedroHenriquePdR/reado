import { expect, test, type Locator, type Page } from '@playwright/test'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { DesktopApi } from '../src/shared/api'
import { BackupBuilder } from '../src/shared/testing/backup-builder'
import { closeApp, createProfile, launchApp, renderedFonts, runBackupImport, runCliStatus, todayInAppZone } from './helpers'

const button = (root: Locator | Page, name: string) => root.getByRole('button', { name, exact: true })
const box = (root: Locator | Page, name: string) => root.getByRole('textbox', { name, exact: true })
const quick = (page: Page) => page.getByRole('dialog', { name: 'Adicionar tarefa' })
const inline = (page: Page) => page.locator('main [data-inline-composer]')
const add = (page: Page) => button(page.getByRole('main'), 'Adicionar tarefa')
const row = (page: Page) => page.locator('main [data-task-id="a"] [data-row-focus]')

function sample(note = '') {
  const profile = createProfile()
  const file = join(profile, 'edicao.json')
  writeFileSync(file, new BackupBuilder().setting('language', 'pt-BR')
    .project('p', 'Projeto de teste')
    .task('a', 'Tarefa inicial', { child_order: 1, description: note }).task('b', 'Outra tarefa', { child_order: 2 }).toJSON())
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
  const location = mode === 'Q' ? 'no Q' : 'na lista'
  test('E138: Uma tarefa só substitui a seleção ' + location + ' e conserva o cursor e o histórico local', async () => {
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
      // The editor can still show the same text as the newly saved row.
      const saved = page.locator('main [data-task-id] [data-row-focus]')
        .getByText('Prefixo duas linhas! final', { exact: true })
      await expect(saved).toBeVisible()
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

const titleFonts = ['', 'Noto Sans', 'DejaVu Sans', 'Liberation Sans']
const titleCases = (['light', 'dark'] as const).flatMap(theme => titleFonts.map(font => ({ theme, font })))
for (const { theme, font } of titleCases) {
  const prefix = font ? 'E139b: ' + font + ', ' : 'E138: '
  test(prefix + 'o título extenso no Q rola em 200 px e não disputa largura com o contador em ' + theme, async () => {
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
      if (font) await field.evaluate((el, family) => { el.style.fontFamily = family }, font)
      await page.keyboard.insertText(sampleText)
      const counter = form.locator('[data-limit-counter]')
      await expect(counter).toHaveText('1808/2000')
      // Each runner may substitute a missing family. Record the renderer's
      // actual choice so an unavailable face is never counted as tested.
      const faces = await renderedFonts(page, field)
      expect(faces.length).toBeGreaterThan(0)
      test.info().annotations.push({ type: 'Fonte efetiva', description: faces.join(', ') })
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
      // Ctrl+Home may scroll away the font's leading. Check the glyph
      // and the caret just after it, including the selection offset.
      await expect.poll(() => field.evaluate(el => {
        const selection = window.getSelection()
        if (!selection?.rangeCount || !selection.isCollapsed || !el.contains(selection.anchorNode)) return false
        const caret = selection.getRangeAt(0)
        const first = document.createRange()
        first.selectNodeContents(el)
        first.setEnd(caret.endContainer, caret.endOffset)
        const box = el.getBoundingClientRect()
        const visible = (r: DOMRect) => r.height > 0 && r.top >= box.top - 0.5 && r.bottom <= box.bottom + 0.5 &&
          r.left >= box.left - 0.5 && r.right <= box.right + 0.5
        const glyph = first.getBoundingClientRect()
        return first.toString() === 'X' && glyph.width > 0 && visible(glyph) && visible(caret.getBoundingClientRect())
      })).toBe(true)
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

const details = (page: Page) => page.getByRole('dialog', { name: 'Detalhes da tarefa' })
const content = (panel: Locator) => box(panel, 'Conteúdo da tarefa')
const description = (panel: Locator) => box(panel, 'Descrição da tarefa')
const comment = (panel: Locator) => box(panel, 'Adicionar comentário')
const discardComment = (page: Page) => page.getByRole('alertdialog', { name: 'Descartar o comentário?' })
const state = (page: Page) => page.evaluate(async () => {
  const api = (window as unknown as { rea: DesktopApi }).rea
  const [all, history] = await Promise.all([api.bootstrap(), api.history.status()])
  if (!all.ok || !history.ok) throw new Error('Falha na leitura da base')
  const task = all.data.tasks.find(t => t.id === 'a')
  return { title: task?.content, note: task?.description, history: history.data }
})

async function rect(control: Locator) {
  return control.evaluate(e => {
    const { x, width, height } = e.getBoundingClientRect()
    return [x - e.closest('[role=dialog]')!.getBoundingClientRect().x, width, height].map(Math.round)
  })
}

for (const scheme of ['light', 'dark'] as const) {
  test('E139: o campo de comentário acompanha a largura dos detalhes em ' + scheme, async () => {
    const h = await sample()
    try {
      const { page } = h
      await page.setViewportSize({ width: 1440, height: 900 })
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' })
      await row(page).press('Enter')
      const panel = details(page)
      const pill = button(panel, 'Comentar')
      await expect(pill).toBeVisible()
      expect.soft(await rect(pill)).toEqual([86, 502, 30])
      expect.soft(await pill.evaluate(el => [getComputedStyle(el).fontSize, getComputedStyle(el).lineHeight]))
        .toEqual(['14px', '30px'])
      await pill.click()
      const field = comment(panel)
      const form = field.locator('..')
      await expect(field).toBeFocused()
      const style = await form.evaluate(el => {
        const s = getComputedStyle(el)
        return [s.padding, s.borderRadius, s.borderTopWidth, s.borderTopColor, s.backgroundColor]
      })
      expect.soft(style).toEqual(scheme === 'dark'
        ? ['16px', '10px', '1px', 'rgb(112, 112, 112)', 'rgb(31, 31, 31)']
        : ['16px', '10px', '1px', 'rgb(184, 184, 184)', 'rgb(255, 255, 255)'])
      await expect(field).toHaveCSS('font-size', '14px')
      await expect(field).toHaveCSS('line-height', '21px')
      await field.fill('Continuar a leitura')
      for (const [width, height, x, w] of [[600, 480, 16, 504], [680, 480, 16, 584],
        [751, 550, 48, 363], [1024, 768, 48, 540], [1440, 900, 48, 540], [1920, 1080, 48, 540]]) {
        await page.setViewportSize({ width, height })
        await expect.poll(() => rect(form), { timeout: 1500 }).toEqual([x, w, 132])
        expect(await rect(field)).toEqual([x + 17, w - 34, 50])
        for (const name of ['Cancelar', 'Comentar']) {
          await expect(button(form, name)).toHaveCSS('height', '32px')
          await expect(button(form, name)).toBeInViewport({ ratio: 1 })
        }
        await expect(field).toBeFocused()
        await expect(field).toHaveText('Continuar a leitura')
      }
      await button(form, 'Cancelar').click()
      await expect(pill).toBeFocused()
    } finally {
      await closeApp(h)
    }
  })
}

for (const key of ['Escape', 'Cancelar', 'Salvar'] as const) {
  test('E139: Tab mantém título e descrição juntos até ' + key, async () => {
    const h = await sample()
    try {
      const { page } = h
      const before = await state(page)
      await row(page).press('Enter')
      const panel = details(page)
      const title = content(panel)
      const note = description(panel)
      await expect(note).toHaveCSS('line-height', '21px')
      await title.fill('Um título revisto')
      await page.keyboard.press('Tab')
      await expect(note).toBeFocused()
      await expect.soft(note).toHaveCSS('line-height', '23px', { timeout: 1200 })
      await note.fill('Revisão completa')
      await page.keyboard.press('Control+a')
      await page.keyboard.press('Control+b')
      await expect(note.locator('strong')).toHaveText('Revisão completa')
      await page.keyboard.press('Tab')
      await expect(button(panel, 'Cancelar')).toBeFocused({ timeout: 1500 })
      await page.keyboard.press('Tab')
      await expect(button(panel, 'Salvar')).toBeFocused()
      await page.keyboard.press('Shift+Tab')
      await page.keyboard.press('Shift+Tab')
      await expect(note).toBeFocused()
      expect(await state(page)).toEqual(before)
      if (key === 'Escape') await page.keyboard.press('Escape')
      else await button(panel, key).click()
      await expect(button(panel, 'Salvar')).toHaveCount(0)
      await expect(title).toBeFocused()
      if (key === 'Salvar') {
        await expect(title).toHaveText('Um título revisto')
        await expect(panel.getByText('Revisão completa', { exact: true })).toBeVisible()
        expect(await state(page)).toMatchObject({ title: 'Um título revisto', note: '**Revisão completa**' })
      } else {
        await expect(title).toHaveText('Tarefa inicial')
        await expect(note).toHaveText('')
        expect(await state(page)).toEqual(before)
      }
      await page.keyboard.press('Escape')
      await expect(panel).toHaveCount(0)
      await expect(row(page)).toBeFocused()
      if (key === 'Salvar') {
        await page.keyboard.press('z')
        await expect.poll(() => state(page)).toMatchObject({ title: before.title, note: before.note })
      }
    } finally {
      await closeApp(h)
    }
  })
}

test('E139: Tab no título alcança uma descrição existente e a troca de tarefa salva o conjunto', async () => {
  const h = await sample('Já existe')
  try {
    const { page } = h
    await expect(page.locator('main [data-task-id="a"]')).toContainText('Já existe')
    await row(page).press('Enter')
    const panel = details(page)
    await expect(button(panel, 'Editar descrição')).toHaveCount(1)
    await content(panel).fill('Obra de referência')
    await page.keyboard.press('Tab')
    await expect(description(panel)).toBeFocused({ timeout: 1600 })
    await expect(description(panel)).toHaveText('Já existe')
    await description(panel).fill('Texto revisto')
    await button(panel, 'Próxima tarefa').click()
    await expect(content(panel)).toHaveText('Outra tarefa')
    await expect(button(panel, 'Salvar')).toHaveCount(0)
    expect(await state(page)).toMatchObject({ title: 'Obra de referência', note: 'Texto revisto' })
    await button(panel, 'Tarefa anterior').click()
    await expect(content(panel)).toHaveText('Obra de referência')
    await expect(panel.getByText('Texto revisto')).toBeVisible()
  } finally {
    await closeApp(h)
  }
})

for (const via of ['Próxima tarefa', 'Fechar detalhes', 'Escape'] as const) {
  test('E139: ' + via + ' pede confirmação antes de perder o texto ou os anexos', async () => {
    const h = await sample()
    try {
      const { page, app } = h
      const panel = details(page)
      const field = comment(panel)
      const alert = discardComment(page)
      await row(page).press('c')
      await expect(field).toBeFocused()
      const withText = via !== 'Fechar detalhes'
      const withFile = via !== 'Escape'
      if (withFile) {
        const file = join(h.profile, 'registro-e139.txt')
        writeFileSync(file, 'Registro sintético')
        await app.evaluate(({ dialog }, path) => {
          dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [path] })
        }, file)
        await button(panel, 'Anexar arquivo').click()
        await expect(panel.getByText('registro-e139.txt')).toBeVisible()
      }
      if (withText) await field.fill('Rascunho não enviado')
      const go = () => via === 'Escape' ? field.press('Escape') : button(panel, via).click()
      await go()
      await expect(alert).toBeVisible({ timeout: 1600 })
      await button(alert, 'Cancelar').click()
      await expect(field).toBeFocused()
      if (withText) await expect(field).toHaveText('Rascunho não enviado')
      if (withFile) await expect(panel.getByText('registro-e139.txt')).toBeVisible()
      await expect(content(panel)).toHaveText('Tarefa inicial')
      await go()
      await button(alert, 'Descartar').click()
      if (via === 'Próxima tarefa') {
        await expect(content(panel)).toHaveText('Outra tarefa')
        await expect(panel).not.toContainText('Rascunho não enviado')
        await expect(panel).not.toContainText('registro-e139.txt')
        await button(panel, 'Tarefa anterior').click()
        await expect(content(panel)).toHaveText('Tarefa inicial')
      } else if (via === 'Fechar detalhes') {
        await expect(panel).toHaveCount(0)
        await row(page).press('Enter')
      } else await expect(button(panel, 'Comentar')).toBeFocused()
      await expect(field).toHaveCount(0)
      await button(panel, 'Comentar').click()
      await expect(field).toHaveText('')
      await expect(panel).not.toContainText('registro-e139.txt')
      await expect(panel.locator('article')).toHaveCount(0)
    } finally {
      await closeApp(h)
    }
  })
}

test('E139: editar um comentário e sair por outra tarefa conserva o rascunho se desistir', async () => {
  const h = await sample()
  try {
    const { page } = h
    await row(page).press('c')
    const panel = details(page)
    const field = comment(panel)
    await field.fill('Trecho publicado')
    await field.press('Enter')
    const saved = panel.locator('article').filter({ hasText: 'Trecho publicado' })
    await expect(saved).toHaveCount(1)
    await expect(field).toHaveText('')
    await button(saved, 'Mais ações do comentário').click()
    await page.getByRole('menuitem', { name: 'Editar comentário' }).click()
    const edit = box(panel, 'Texto do comentário')
    await edit.fill('Trecho a revisar')
    await button(panel, 'Próxima tarefa').click()
    await expect(discardComment(page)).toBeVisible({ timeout: 1600 })
    await page.keyboard.press('Escape')
    await expect(edit).toBeFocused()
    await expect(edit).toHaveText('Trecho a revisar')
    await edit.press('Control+Enter')
    await expect(edit).toHaveCount(0)
    await button(panel, 'Próxima tarefa').click()
    await expect(content(panel)).toHaveText('Outra tarefa')
    await button(panel, 'Tarefa anterior').click()
    await expect(panel.locator('article')).toContainText('Trecho a revisar')
  } finally {
    await closeApp(h)
  }
})

test('E139: sair dos comentários do projeto por Esc ou pelo fundo protege a mensagem', async () => {
  const h = await sample()
  try {
    const { page } = h
    await page.getByRole('complementary').getByRole('button', { name: /^Projeto de teste/ }).first().click()
    await button(page.getByRole('main'), 'Comentários').click()
    const panel = page.getByRole('dialog', { name: 'Comentários de Projeto de teste' })
    const field = box(panel, 'Comentário do projeto')
    await field.fill('Rascunho do projeto')
    await page.keyboard.press('Escape')
    const alert = discardComment(page)
    await expect(alert).toBeVisible({ timeout: 1600 })
    await button(alert, 'Cancelar').click()
    await expect(field).toBeFocused()
    await expect(field).toHaveText('Rascunho do projeto')
    await page.mouse.click(14, 120)
    await button(alert, 'Descartar').click()
    await expect(panel).toHaveCount(0)
    await button(page.getByRole('main'), 'Comentários').click()
    await expect(field).toHaveText('')
    await expect(panel).not.toContainText('Rascunho do projeto')
  } finally {
    await closeApp(h)
  }
})

test('E139: remover a tarefa em outra janela não leva junto o comentário em edição', async () => {
  const h = await sample()
  try {
    const { page, app } = h
    const opened = app.waitForEvent('window')
    await page.keyboard.press('Control+Shift+N')
    const other = await opened
    await expect(row(other)).toBeVisible()
    await page.bringToFront()
    await row(page).press('c')
    const field = comment(details(page))
    await field.fill('Comentário independente')
    await field.press('Control+a')
    await field.press('Control+b')
    await expect(field.locator('strong')).toHaveText('Comentário independente')
    await other.evaluate(async () => {
      const api = (window as unknown as { rea: DesktopApi }).rea
      const reply = await api.tasks.delete('a')
      if (!reply.ok) throw new Error(reply.error)
    })
    await expect(row(page)).toHaveCount(0)
    const recovery = page.getByRole('dialog', { name: 'Recuperar rascunho' })
    await expect(recovery).toBeVisible({ timeout: 1800 })
    await expect(recovery.getByRole('textbox')).toHaveValue('**Comentário independente**')
    await button(recovery, 'Copiar texto').click()
    await expect.poll(() => app.evaluate(({ clipboard }) => clipboard.readText())).toBe('**Comentário independente**')
    await button(recovery, 'Descartar').click()
    await button(page.getByRole('alertdialog'), 'Descartar').click()
    await expect(recovery).toHaveCount(0)
    await expect(row(page)).toHaveCount(0)
    await expect(page.locator('main [data-task-id="b"]')).toHaveCount(1)
  } finally {
    await closeApp(h)
  }
})

test('E139: desfazer a remoção externa recupera o comentário com o mesmo arquivo na mesma tarefa', async () => {
  const h = await sample()
  try {
    const { page, app } = h
    const opened = app.waitForEvent('window')
    await page.keyboard.press('Control+Shift+N')
    const other = await opened
    await expect(row(other)).toBeVisible()
    await page.bringToFront()
    await row(page).press('c')
    const panel = details(page)
    const field = comment(panel)
    const path = join(h.profile, 'ensaio-externo.txt')
    writeFileSync(path, 'Texto do arquivo restaurado.')
    await app.evaluate(({ dialog }, path) => {
      dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [path] })
    }, path)
    await button(panel, 'Anexar arquivo').click()
    await expect(panel.getByText('ensaio-externo.txt')).toBeVisible()
    await field.fill('Manter com o arquivo')
    await other.evaluate(async () => {
      const api = (window as unknown as { rea: DesktopApi }).rea
      const reply = await api.tasks.delete('a')
      if (!reply.ok) throw new Error(reply.error)
    })
    const recovery = page.getByRole('dialog', { name: 'Recuperar rascunho' })
    await expect(recovery).toBeVisible({ timeout: 1800 })
    await expect(recovery.getByRole('textbox')).toHaveValue('Manter com o arquivo')
    await expect(recovery).toContainText('ensaio-externo.txt')
    await other.evaluate(async () => {
      const api = (window as unknown as { rea: DesktopApi }).rea
      const reply = await api.history.undo()
      if (!reply.ok) throw new Error(reply.error)
    })
    await expect(recovery).toHaveCount(0)
    await expect(field).toHaveText('Manter com o arquivo')
    await expect(panel.getByText('ensaio-externo.txt')).toBeVisible()
    await field.press('Enter')
    await expect(panel.locator('article')).toHaveCount(1)
    await panel.getByRole('button', { name: /^ensaio-externo\.txt / }).click()
    await expect(page.getByRole('dialog', { name: 'ensaio-externo.txt' })).toContainText('Texto do arquivo restaurado.')
  } finally {
    await closeApp(h)
  }
})

test('E139: a saída da barra de formatação nos detalhes não antecipa o envio', async () => {
  const h = await sample()
  try {
    const { page } = h
    const before = await state(page)
    await row(page).press('Enter')
    const panel = details(page)
    const title = content(panel)
    const note = description(panel)
    await title.fill('Revisão do título')
    await title.press('Tab')
    await note.fill('Texto da descrição')
    await note.press('Control+a')
    const tools = page.getByRole('toolbar', { name: 'Formatação' })
    await expect(tools).toBeVisible()
    await note.press('Alt+F10')
    await expect(button(tools, 'Negrito')).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(note.locator('strong')).toHaveText('Texto da descrição')
    expect(await state(page)).toEqual(before)
    await note.press('Control+k')
    const link = page.getByRole('dialog', { name: 'Adicionar link' })
    await expect(link).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(note).toBeFocused()
    expect(await state(page)).toEqual(before)
    await button(panel, 'Cancelar').click()
    await expect(title).toBeFocused()
    await expect(title).toHaveText(before.title!)
    await expect(note).toHaveText('')
    expect(await state(page)).toEqual(before)
  } finally {
    await closeApp(h)
  }
})

test('E139: ao comentar uma subtarefa o rascunho do pai nunca vai para a filha', async () => {
  const profile = createProfile()
  const file = join(profile, 'subtarefas.json')
  writeFileSync(file, new BackupBuilder().setting('language', 'pt-BR')
    .task('a', 'Tarefa inicial')
    .task('filha', 'Etapa de teste', { parent_id: 'a' }).toJSON())
  runBackupImport(profile, file)
  const h = await launchApp(profile)
  try {
    const { page } = h
    await page.setViewportSize({ width: 680, height: 480 })
    await row(page).press('c')
    const panel = details(page)
    const field = comment(panel)
    await field.fill('Texto da tarefa principal')
    const sub = panel.locator('[data-task-id="filha"] [data-row-focus]')
    await sub.press('c')
    const alert = discardComment(page)
    await expect(alert).toBeVisible({ timeout: 1700 })
    await page.keyboard.press('Escape')
    await expect(field).toBeFocused()
    await expect(field).toHaveText('Texto da tarefa principal')
    await sub.press('c')
    await button(alert, 'Descartar').click()
    await expect(content(panel)).toHaveText('Etapa de teste')
    await expect(field).toBeFocused()
    await expect(field).toHaveText('')
    await field.fill('Comentário da etapa')
    await field.press('Enter')
    await expect(panel.locator('article')).toContainText('Comentário da etapa')
    await button(panel, 'Tarefa anterior').click()
    await expect(content(panel)).toHaveText('Tarefa inicial')
    await expect(panel.locator('article')).toHaveCount(0)
    await expect(panel).not.toContainText('Texto da tarefa principal')
  } finally {
    await closeApp(h)
  }
})

test('E139: sair do título clicando em Adicionar subtarefa salva sem deslocar o alvo', async () => {
  const h = await sample()
  try {
    const { page } = h
    await row(page).press('Enter')
    const panel = details(page)
    await content(panel).fill('Texto corrigido')
    await expect(button(panel, 'Salvar')).toBeVisible({ timeout: 1500 })
    const trigger = button(panel, 'Adicionar subtarefa')
    await trigger.click({ delay: 135 })
    const form = panel.locator('[data-inline-composer]')
    await expect(box(form, 'Nova tarefa')).toBeFocused({ timeout: 2200 })
    await expect(button(panel, 'Salvar')).toHaveCount(0)
    await expect.poll(() => state(page)).toMatchObject({ title: 'Texto corrigido' })
    await page.keyboard.insertText('Etapa editável')
    await page.keyboard.press('Enter')
    await expect(form).toHaveCount(0)
    await expect(panel.locator('[data-task-id]')).toContainText('Etapa editável')
  } finally {
    await closeApp(h)
  }
})

test('E139: excluir a tarefa pelo painel com uma mensagem pendente permite voltar ao comentário', async () => {
  const h = await sample()
  try {
    const { page } = h
    await row(page).press('c')
    const panel = details(page)
    const field = comment(panel)
    await field.fill('Uma observação em andamento')
    await button(panel, 'Mais ações').click()
    await page.getByRole('menuitem', { name: 'Excluir tarefa' }).click()
    await button(page.getByRole('alertdialog', { name: 'Excluir tarefa?' }), 'Excluir').click()
    const alert = discardComment(page)
    await expect(alert).toBeVisible({ timeout: 1700 })
    await button(alert, 'Cancelar').click()
    await expect(field).toBeFocused()
    await expect(field).toHaveText('Uma observação em andamento')
    expect(await state(page)).toMatchObject({ title: 'Tarefa inicial' })
    await field.press('Enter')
    await expect(panel.locator('article')).toContainText('Uma observação em andamento')
  } finally {
    await closeApp(h)
  }
})

for (const scope of ['projeto', 'tarefa'] as const) {
  test('E139: trocar o comentário em edição preserva o novo rascunho de ' + scope, async () => {
    const h = await sample()
    try {
      const { page } = h
      const project = scope === 'projeto'
      await page.evaluate(async project => {
        const api = (window as unknown as { rea: DesktopApi }).rea
        for (const content of ['Comentário publicado', 'Segunda publicação']) {
          const reply = await api.comments.create({ ...(project ? { projectId: 'p' } : { taskId: 'a' }), content })
          if (!reply.ok) throw new Error(reply.error)
        }
      }, project)
      if (project) {
        await page.getByRole('complementary').getByRole('button', { name: /^Projeto de teste/ }).first().click()
        await button(page.getByRole('main'), 'Comentários').click()
      } else await row(page).press('c')
      const panel = project ? page.getByRole('dialog', { name: 'Comentários de Projeto de teste' }) : details(page)
      const message = project ? box(panel, 'Comentário do projeto') : comment(panel)
      await message.fill('Mensagem nova')
      const existing = box(panel, 'Texto do comentário')
      const edit = async (text: string) => {
        const item = panel.locator(project ? 'li' : 'article').filter({ hasText: text })
        await item.hover()
        await button(item, 'Mais ações do comentário').click()
        await page.getByRole('menuitem', { name: 'Editar comentário' }).click()
      }
      await edit('Comentário publicado')
      await existing.fill('Primeira revisão')
      await edit('Segunda publicação')
      const alert = discardComment(page)
      await expect(alert).toBeVisible({ timeout: 1750 })
      await page.keyboard.press('Escape')
      await expect(existing).toBeFocused()
      await expect(existing).toHaveText('Primeira revisão')
      await edit('Segunda publicação')
      await button(alert, 'Descartar').click()
      await expect(existing).toHaveText('Segunda publicação')
      await expect(message).toHaveText('Mensagem nova')
      await existing.fill('Outra revisão')
      await page.mouse.click(10, 150)
      const both = page.getByRole('alertdialog', { name: 'Descartar os comentários?' })
      await expect(both).toBeVisible()
      await button(both, 'Cancelar').click()
      await expect(existing).toBeFocused()
      await expect(existing).toHaveText('Outra revisão')
      await expect(message).toHaveText('Mensagem nova')
      await existing.press('Control+Enter')
      await expect(existing).toHaveCount(0)
      await expect(panel.getByText('Outra revisão', { exact: true })).toBeVisible()
      await expect(panel.getByText('Comentário publicado', { exact: true })).toBeVisible()
      await message.press('Enter')
      await expect(message).toHaveText('')
      await expect(panel.getByText('Mensagem nova', { exact: true })).toBeVisible()
    } finally {
      await closeApp(h)
    }
  })
}

test('E139: um título em branco impede gravar só a descrição ou sair da tarefa', async () => {
  const h = await sample()
  try {
    const { page } = h
    const before = await state(page)
    await row(page).press('Enter')
    const panel = details(page)
    const title = content(panel)
    const note = description(panel)
    await title.fill('')
    await title.press('Tab')
    await note.fill('Texto que depende do novo título')
    await expect(button(panel, 'Salvar')).toBeDisabled()
    await note.press('Shift+Tab')
    await page.keyboard.press('Enter')
    await expect(button(panel, 'Salvar')).toBeDisabled({ timeout: 1450 })
    await button(panel, 'Próxima tarefa').click()
    await expect(title).toBeFocused({ timeout: 1400 })
    await expect(title).toHaveText('')
    await expect(note).toHaveText('Texto que depende do novo título')
    await expect(button(panel, 'Salvar')).toBeDisabled()
    expect(await state(page)).toEqual(before)
    await title.fill('Agora com título')
    await title.press('Enter')
    await expect(button(panel, 'Salvar')).toHaveCount(0)
    expect(await state(page)).toMatchObject({ title: 'Agora com título', note: 'Texto que depende do novo título' })
  } finally {
    await closeApp(h)
  }
})

test('E139: excedente formatado pode ser desfeito por campo antes de salvar os detalhes', async () => {
  const h = await sample()
  try {
    const { page } = h
    const before = await state(page)
    await row(page).press('Enter')
    const panel = details(page)
    const title = content(panel)
    const note = description(panel)
    await note.fill('Texto anterior ')
    await title.press('Control+a')
    const prefix = 'A'.repeat(1998)
    await paste(title, prefix + '**final**')
    await expect(title).toHaveText(prefix)
    await expect(note.locator('strong')).toHaveText('final')
    await title.press('Control+z')
    await expect(title).toHaveText('Tarefa inicial', { timeout: 1600 })
    await title.press('Control+y')
    await expect(title).toHaveText(prefix)
    await note.press('Control+z')
    await expect(note).toHaveJSProperty('textContent', 'Texto anterior ')
    await note.press('Control+y')
    await expect(note.locator('strong')).toHaveText('final')
    expect(await state(page)).toEqual(before)
    await button(panel, 'Cancelar').click()
    await expect(title).toHaveText('Tarefa inicial')
    await note.press('Control+z')
    await expect(note).toHaveText('')
    expect(await state(page)).toEqual(before)
  } finally {
    await closeApp(h)
  }
})

test('E139: o histórico local de comentário não atravessa a troca de pai para filha', async () => {
  const profile = createProfile()
  const file = join(profile, 'subtarefas.json')
  writeFileSync(file, new BackupBuilder().setting('language', 'pt-BR')
    .task('a', 'Tarefa inicial')
    .task('filha', 'Etapa de teste', { parent_id: 'a' }).toJSON())
  runBackupImport(profile, file)
  const h = await launchApp(profile)
  try {
    const { page } = h
    await row(page).press('c')
    const panel = details(page)
    const field = comment(panel)
    await expect(field).toBeFocused()
    await page.keyboard.insertText('Exclusivo do pai')
    await field.press('Control+z')
    await expect(field).toHaveText('')
    await panel.locator('[data-task-id="filha"] [data-row-focus]').press('c')
    await expect(content(panel)).toHaveText('Etapa de teste')
    await expect(field).toBeFocused()
    await field.press('Control+y')
    await expect(field).toHaveText('', { timeout: 1500 })
    await field.press('Control+z')
    await expect(field).toHaveText('')
  } finally {
    await closeApp(h)
  }
})

test('E139: navegar por link protege o comentário do projeto e permite cancelar', async () => {
  const h = await sample()
  try {
    const { page } = h
    await page.getByRole('complementary').getByRole('button', { name: /^Projeto de teste/ }).first().click()
    await button(page.getByRole('main'), 'Comentários').click()
    const panel = page.getByRole('dialog', { name: 'Comentários de Projeto de teste' })
    const field = box(panel, 'Comentário do projeto')
    await field.fill('Texto ainda sem publicar')
    const go = () => runCliStatus(h.profile, ['reado://activity'])
    go()
    const alert = discardComment(page)
    await expect(alert).toBeVisible({ timeout: 2500 })
    await button(alert, 'Cancelar').click()
    await expect(field).toBeFocused()
    await expect(field).toHaveText('Texto ainda sem publicar')
    go()
    await button(alert, 'Descartar').click()
    await expect(panel).toHaveCount(0)
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Relatórios')
  } finally {
    await closeApp(h)
  }
})

test('E139: subtarefa nova fica recuperável quando o pai some em outra janela', async () => {
  const h = await sample()
  try {
    const { page, app } = h
    const opened = app.waitForEvent('window')
    await page.keyboard.press('Control+Shift+N')
    const other = await opened
    await expect(row(other)).toBeVisible()
    await page.bringToFront()
    await row(page).press('Enter')
    const panel = details(page)
    await button(panel, 'Adicionar subtarefa').click()
    const form = panel.locator('[data-inline-composer]')
    const title = box(form, 'Nova tarefa')
    await title.fill('Passo ainda em preparo')
    await title.press('End')
    await title.press('ArrowDown')
    await box(form, 'Descrição').fill('Detalhes do passo')
    const path = join(h.profile, 'roteiro.txt')
    writeFileSync(path, 'Conteúdo de ensaio')
    await app.evaluate(({ dialog }, path) => {
      dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [path] })
    }, path)
    await button(form, 'Anexo').click()
    await expect(form).toContainText('roteiro.txt')
    await other.evaluate(async () => {
      const removed = await (window as unknown as { rea: DesktopApi }).rea.tasks.delete('a')
      if (!removed.ok) throw new Error(removed.error)
    })
    const recovery = page.getByRole('dialog', { name: 'Recuperar rascunho' })
    await expect(recovery).toBeVisible({ timeout: 1800 })
    await expect(recovery.getByRole('textbox')).toHaveValue('Passo ainda em preparo\n\nDetalhes do passo')
    await expect(recovery).toContainText('roteiro.txt')
    await button(recovery, 'Copiar texto').click()
    await expect.poll(() => app.evaluate(({ clipboard }) => clipboard.readText())).toBe('Passo ainda em preparo\n\nDetalhes do passo')
    await other.evaluate(async () => {
      const undone = await (window as unknown as { rea: DesktopApi }).rea.history.undo()
      if (!undone.ok) throw new Error(undone.error)
    })
    await expect(recovery).toHaveCount(0)
    await expect(title).toHaveText('Passo ainda em preparo')
    await expect(box(form, 'Descrição')).toHaveText('Detalhes do passo')
    await expect(form).toContainText('roteiro.txt')
    await title.press('Enter')
    await expect(form).toHaveCount(0)
    await expect(panel.locator('[data-task-id]')).toContainText('Passo ainda em preparo')
  } finally {
    await closeApp(h)
  }
})

for (const context of ['projeto', 'tarefa'] as const) {
  test('E139: comentário removido por outra janela conserva o texto em edição de ' + context, async () => {
    const h = await sample()
    try {
      const { page, app } = h
      const project = context === 'projeto'
      const id = await page.evaluate(async project => {
        const reply = await (window as unknown as { rea: DesktopApi }).rea.comments.create({
          ...(project ? { projectId: 'p' } : { taskId: 'a' }), content: 'Comentário publicado'
        })
        if (!reply.ok) throw new Error(reply.error)
        return reply.data.id
      }, project)
      const opened = app.waitForEvent('window')
      await page.keyboard.press('Control+Shift+N')
      const other = await opened
      await expect(row(other)).toBeVisible()
      await page.bringToFront()
      if (project) {
        await page.getByRole('complementary').getByRole('button', { name: /^Projeto de teste/ }).first().click()
        await button(page.getByRole('main'), 'Comentários').click()
      } else await row(page).press('Enter')
      const panel = project ? page.getByRole('dialog', { name: 'Comentários de Projeto de teste' }) : details(page)
      await panel.locator(project ? 'li' : 'article').first().hover()
      await button(panel, 'Mais ações do comentário').click()
      await page.getByRole('menuitem', { name: 'Editar comentário' }).click()
      const edit = box(panel, 'Texto do comentário')
      await edit.fill('Versão ainda em edição')
      await other.evaluate(async id => {
        const removed = await (window as unknown as { rea: DesktopApi }).rea.comments.delete(id)
        if (!removed.ok) throw new Error(removed.error)
      }, id)
      const recovery = page.getByRole('dialog', { name: 'Recuperar rascunho' })
      await expect(recovery).toBeVisible({ timeout: 2000 })
      await expect(recovery.getByRole('textbox')).toHaveValue('Versão ainda em edição')
      await button(recovery, 'Copiar texto').click()
      await expect.poll(() => app.evaluate(({ clipboard }) => clipboard.readText())).toBe('Versão ainda em edição')
      await other.evaluate(async () => {
        const undone = await (window as unknown as { rea: DesktopApi }).rea.history.undo()
        if (!undone.ok) throw new Error(undone.error)
      })
      await expect(recovery).toHaveCount(0)
      await expect(edit).toHaveText('Versão ainda em edição')
      await edit.press('Control+Enter')
      await expect(panel.getByText('Versão ainda em edição', { exact: true })).toBeVisible()
    } finally {
      await closeApp(h)
    }
  })
}

for (const action of ['Uma tarefa só', 'Uma por linha', 'Copiar texto'] as const) {
  test('E139: recuperar a subtarefa durante a colagem e usar ' + action, async () => {
    const h = await sample()
    try {
      const { page, app } = h
      const opened = app.waitForEvent('window')
      await page.keyboard.press('Control+Shift+N')
      const other = await opened
      await expect(row(other)).toBeVisible()
      await page.bringToFront()
      await row(page).press('Enter')
      const panel = details(page)
      await button(panel, 'Adicionar subtarefa').click()
      const form = panel.locator('[data-inline-composer]')
      const title = box(form, 'Nova tarefa')
      const initial = 'Trecho inicial'
      const longText = 'm'.repeat(24983) + '🎻' + 'm'.repeat(21)
      await title.fill(initial)
      if (action === 'Copiar texto') {
        await title.press('End')
        await title.press('ArrowDown')
        await paste(box(form, 'Descrição'), longText)
        await expect(box(form, 'Descrição')).toHaveText(longText)
      } else {
        await select(title, 'inicial')
        await paste(title, 'parte A\nparte B')
        await expect(page.getByRole('alertdialog')).toBeVisible()
      }
      await other.evaluate(async () => {
        const removed = await (window as unknown as { rea: DesktopApi }).rea.tasks.delete('a')
        if (!removed.ok) throw new Error(removed.error)
      })
      const recovery = page.getByRole('dialog', { name: 'Recuperar rascunho' })
      await expect(recovery).toBeVisible()
      if (action === 'Copiar texto') {
        const copy = button(recovery, 'Copiar texto')
        await expect(copy).toHaveCount(2, { timeout: 1500 })
        const parts: string[] = []
        for (const index of [0, 1]) {
          await copy.nth(index).click()
          const value = await recovery.getByRole('textbox').nth(index).inputValue()
          expect(value.length).toBeLessThanOrEqual(25000)
          await expect.poll(() => app.evaluate(({ clipboard }) => clipboard.readText())).toBe(value)
          parts.push(value)
        }
        expect(parts.join('')).toBe(initial + '\n\n' + longText)
      }
      await other.evaluate(async () => {
        const undone = await (window as unknown as { rea: DesktopApi }).rea.history.undo()
        if (!undone.ok) throw new Error(undone.error)
      })
      await expect(recovery).toHaveCount(0)
      if (action === 'Copiar texto') {
        await expect(box(form, 'Descrição')).toHaveText(longText)
        await box(form, 'Descrição').press('Control+z')
        await expect(box(form, 'Descrição')).toHaveText('')
      } else {
        const alert = page.getByRole('alertdialog')
        await button(alert, action).click()
        if (action === 'Uma tarefa só') {
          await expect(title).toHaveText('Trecho parte A parte B', { timeout: 1900 })
          await title.press('Control+z')
          await expect(title).toHaveText(initial)
        } else {
          await expect(form).toHaveCount(0, { timeout: 2200 })
          const children = panel.locator('[data-task-id] [data-row-focus]')
          await expect(children).toHaveText(['parte A', 'parte B'])
        }
      }
    } finally {
      await closeApp(h)
    }
  })
}
