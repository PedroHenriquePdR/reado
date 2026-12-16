import { expect, test, type Locator, type Page } from '@playwright/test'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { DesktopApi } from '../src/shared/api'
import { EVENTS, IPC } from '../src/shared/ipc'
import { BackupBuilder } from '../src/shared/testing/backup-builder'
import { closeApp, createProfile, launchApp, openPreferences, openProductivity, runBackupImport, runCliStatus, showExtraControls, pickUpOnBoard, setLayout, type AppHandle } from './helpers'

function fixture(): string {
  const profile = createProfile()
  const file = join(profile, 'interacoes.json')
  writeFileSync(file, new BackupBuilder()
    .setting('language', 'pt-BR')
    .project('p', 'Interações')
    .task('x', 'Primeira', { child_order: 1 })
    .task('y', 'Segunda', { child_order: 2 })
    .toJSON())
  runBackupImport(profile, file)
  return profile
}

const button = (root: Page | Locator, name: string) => root.getByRole('button', { name, exact: true })
const dialog = (page: Page, name: string) => page.getByRole('dialog', { name, exact: true })
const item = (page: Page, id = 'x') => page.locator('main [data-task-id="' + id + '"] [data-row-focus]')
const q = (page: Page) => dialog(page, 'Adicionar tarefa')
const title = (root: Page | Locator) => root.getByRole('textbox', { name: 'Adicionar tarefa', exact: true })
const details = (page: Page) => dialog(page, 'Detalhes da tarefa')
const find = (page: Page) => dialog(page, 'Buscar')
const side = (page: Page) => page.getByRole('complementary')
const openSide = (page: Page) => button(page, 'Abrir a barra lateral')
const closeSide = (page: Page) => button(page, 'Fechar a barra lateral')
const box = (l: Locator) => l.evaluate(el => {
  const { x, y, width, height } = el.getBoundingClientRect()
  return [x, y, width, height].map(Math.round)
})

// Inspect actual keyframes. No screenshots of the reference or wall-clock thresholds.
interface EffectInfo {
  width: number
  height: number
  duration: number
  from: string
  to: string
  opacity: string
  easing: string
}

type Traced = Window & { motionLog?: EffectInfo[] }

const traceMotion = async (page: Page) => {
  await page.evaluate(() => {
    const state = window as Traced
    state.motionLog = []
    const seen = new WeakSet<Animation>()
    const record = () => {
      for (const anim of document.getAnimations()) {
        const effect = anim.effect
        if (seen.has(anim) || !(effect instanceof KeyframeEffect) || !effect.target) continue
        seen.add(anim)
        const timing = effect.getTiming()
        const frames = effect.getKeyframes()
        const first = frames[0]
        const last = frames.at(-1)
        if (!first || !last || !timing.duration || Number(timing.duration) < 1) continue
        const el = effect.target as HTMLElement
        state.motionLog!.push({
          width: el.offsetWidth, height: el.offsetHeight, duration: Number(timing.duration),
          from: String(first.transform ?? ''), to: String(last.transform ?? ''),
          opacity: String(first.opacity ?? '') + '>' + String(last.opacity ?? ''),
          easing: first.easing === 'linear' ? timing.easing ?? '' : first.easing
        })
      }
    }
    window.addEventListener('animationstart', record, true)
    window.addEventListener('transitionrun', record, true)
    const frame = () => {
      record()
      requestAnimationFrame(frame)
    }
    frame()
  })
}

const effects = (page: Page) => page.evaluate(() => (window as Traced).motionLog ?? [])
const nextPaint = (page: Page) => page.evaluate(() => new Promise<void>(resolve => {
  requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
}))

for (const modal of ['Adição rápida', 'Busca']) {
  test('E121: entrada, saída e foco na ' + modal, async () => {
    const h = await launchApp(fixture())
    try {
      const { page } = h
      await page.setViewportSize({ width: 1440, height: 900 })
      await traceMotion(page)
      const quick = modal === 'Adição rápida'
      const layer = quick ? q(page) : find(page)
      const field = quick ? title(layer) : layer.getByRole('combobox')
      await item(page).focus()
      await page.keyboard.press(quick ? 'q' : 'Control+k')
      await expect(field).toBeFocused()
      const zoom = 'cubic-bezier(0.165, 0.84, 0.44, 1)'
      await expect.poll(() => effects(page), { timeout: 1400 }).toContainEqual(expect.objectContaining({
        width: 1440, height: 900, duration: 100, from: 'scale(0.6)', to: 'scale(1)', opacity: '0>1', easing: zoom
      }))
      await page.keyboard.press('Escape')
      await expect(layer).toHaveCount(0)
      await expect(item(page)).toBeFocused()
      await expect.poll(() => effects(page), { timeout: 1400 }).toContainEqual(expect.objectContaining({
        duration: 200, from: 'scale(1)', to: 'scale(0.6)', opacity: '1>0', easing: zoom
      }))
      await expect(page.locator('#root')).not.toHaveAttribute('inert', '')
      await page.mouse.click(...await item(page).evaluate(el => {
        const b = el.getBoundingClientRect()
        return [b.x + 55, b.y + 8] as [number, number]
      }))
      await expect(details(page)).toBeVisible()
    } finally {
      await closeApp(h)
    }
  })
}

test('E121: o detalhe e o menu são imediatos, Configurações aparece sem escala', async () => {
  const h = await launchApp(fixture())
  try {
    const { page } = h
    await traceMotion(page)
    await item(page).click({ button: 'right' })
    await expect(page.getByRole('menu', { name: 'Ações da tarefa' })).toBeVisible()
    await nextPaint(page)
    await page.keyboard.press('Escape')
    await item(page).click()
    await expect(details(page)).toBeVisible()
    await nextPaint(page)
    expect((await effects(page)).filter(x => x.opacity === '0>1' || x.from.includes('scale'))).toEqual([])
    await button(details(page), 'Fechar detalhes').click()
    const prefs = await openPreferences(page, 'Geral')
    await expect(prefs).toBeVisible()
    await expect.poll(() => effects(page), { timeout: 1800 }).toContainEqual(expect.objectContaining({
      duration: 200, opacity: '0>1', from: '', to: '', easing: 'cubic-bezier(0.4, 0, 0.2, 1)'
    }))
    expect((await effects(page)).some(x => x.from.includes('scale'))).toBe(false)
  } finally {
    await closeApp(h)
  }
})

for (const theme of ['light', 'dark'] as const) {
  test('E121: foco e ponteiro na barra de ações e na lateral em ' + theme, async () => {
    const h = await launchApp(fixture())
    try {
      const { page } = h
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'no-preference' })
      const add = side(page).getByRole('button', { name: /^Adicionar tarefa/ })
      await expect(add).toHaveCSS('transition-duration', '0.3s, 0.3s', { timeout: 1200 })
      await expect(add).toHaveCSS('transition-property', 'color, background-color')
      await add.hover()
      const bg = theme === 'light' ? 'rgba(0, 0, 0, 0.04)' : 'rgba(255, 255, 255, 0.1)'
      await expect(add).toHaveCSS('background-color', bg)
      await add.click()
      const field = title(q(page))
      await expect(field).toBeFocused()
      const submit = button(q(page), 'Adicionar tarefa')
      await expect(submit).toBeDisabled()
      await field.fill('Comandos disponíveis')
      await field.press('Tab')
      const plus = button(q(page), 'Ações da tarefa')
      await expect(plus).toBeFocused()
      const outer = theme === 'light' ? '220, 234, 255' : '42, 76, 128'
      await expect(plus).toHaveCSS('box-shadow', 'rgb(31, 96, 194) 0px 0px 0px 1px, rgb(' + outer + ') 0px 0px 0px 4px')
      await expect(plus).toHaveCSS('transition-duration', '0.3s, 0.3s')
      await submit.hover()
      await expect(submit).toHaveCSS('background-color', theme === 'light' ? 'rgb(195, 57, 44)' : 'rgb(227, 101, 100)')
      await expect(submit).toBeEnabled()
      await submit.click()
      await expect(q(page)).toHaveCount(0)
      await expect(page.getByText('Comandos disponíveis', { exact: true })).toBeVisible()
    } finally {
      await closeApp(h)
    }
  })
}

test('E121: lateral entra e sai em 300 ms sem reter o teclado nem mudar a preferência', async () => {
  const h = await launchApp(fixture())
  try {
    const { page } = h
    await page.setViewportSize({ width: 751, height: 600 })
    const menu = side(page)
    await expect(menu).toBeVisible()
    await expect(menu).toHaveCSS('transition-property', /margin-left/, { timeout: 1250 })
    await expect(menu).toHaveCSS('transition-duration', /^0\.3s/)
    await page.setViewportSize({ width: 750, height: 600 })
    await expect(menu).toHaveCount(0)
    await openSide(page).click()
    await expect(closeSide(page)).toBeFocused()
    await expect.poll(() => box(menu)).toEqual([0, 0, 280, 600])
    await page.keyboard.press('Escape')
    await expect(closeSide(page)).toBeFocused()
    await page.keyboard.press('m')
    await expect(openSide(page)).toBeFocused()
    await page.keyboard.press('m')
    await page.keyboard.press('m')
    await expect(menu).toHaveCount(0)
    await expect(openSide(page)).toBeFocused()
    await page.keyboard.press('m')
    await expect(closeSide(page)).toBeFocused()
    await page.setViewportSize({ width: 751, height: 600 })
    await expect.poll(() => box(menu)).toEqual([0, 0, 280, 600])
    await expect(page.getByRole('main')).not.toHaveAttribute('inert', '')
  } finally {
    await closeApp(h)
  }
})

test('E121: movimento reduzido conserva o foco sem deslocamento nem espera', async () => {
  const h = await launchApp(fixture())
  try {
    const { page } = h
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await traceMotion(page)
    await page.setViewportSize({ width: 680, height: 480 })
    await openSide(page).click()
    await expect(closeSide(page)).toBeFocused()
    expect(await box(side(page))).toEqual([0, 0, 280, 480])
    await page.keyboard.press('Escape')
    await expect(closeSide(page)).toBeFocused()
    await page.keyboard.press('m')
    await expect(openSide(page)).toBeFocused()
    for (const key of ['q', 'Control+k']) {
      await page.keyboard.press(key)
      const modal = key === 'q' ? q(page) : find(page)
      await expect(modal).toBeVisible()
      await nextPaint(page)
      await page.keyboard.press('Escape')
      await expect(modal).toHaveCount(0)
    }
    await nextPaint(page)
    expect(await effects(page)).toEqual([])
  } finally {
    await closeApp(h)
  }
})

test('E121: Esc seguido de tecla de atalho não leva a seleção nem fecha a nova caixa', async () => {
  const h = await launchApp(fixture())
  try {
    const { page } = h
    await page.keyboard.press('q')
    await expect(title(q(page))).toBeFocused()
    for (const key of ['q', 'Control+k', 'Control+k', 'q']) {
      await page.keyboard.press('Escape')
      await page.keyboard.press(key)
      const field = key === 'q' ? title(q(page)) : find(page).getByRole('combobox')
      await expect(field).toBeFocused({ timeout: 1550 })
      await expect(page.getByRole('dialog')).toHaveCount(1)
    }
    await title(q(page)).press('ArrowDown')
    await expect(q(page).getByRole('textbox', { name: 'Descrição' })).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(q(page)).toHaveCount(0)
    await page.keyboard.press('Control+k')
    const field = find(page).getByRole('combobox')
    await field.fill('Ir para Em breve')
    await field.press('Enter')
    await expect(page.getByRole('heading', { name: 'Em breve', level: 1 })).toBeVisible()
    await expect(page.getByRole('dialog')).toHaveCount(0)
  } finally {
    await closeApp(h)
  }
})

test('E121: abrir ações de Q no primeiro quadro posiciona o menu na âncora final', async () => {
  const h = await launchApp(fixture())
  try {
    const { page } = h
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.keyboard.press('q')
    const add = button(q(page), 'Ações da tarefa')
    await add.evaluate(el => (el as HTMLElement).click())
    const menu = page.getByRole('menu')
    await expect(menu).toBeVisible()
    await expect.poll(() => box(q(page))).toEqual([430, 117, 580, 66])
    const [x, y, , height] = await box(add)
    expect((await box(menu)).slice(0, 2)).toEqual([x, y + height + 4])
    await page.keyboard.press('Escape')
    await expect(add).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(q(page)).toHaveCount(0)
  } finally {
    await closeApp(h)
  }
})

// Hold only this synthetic window's first request. A real handler handles
// the retry or creates the record whose success reaches the old composer.
async function hold(h: AppHandle, page: Page, channel: string) {
  const win = await h.app.browserWindow(page)
  const latch = await win.evaluateHandle((target, name) => {
    const ipc = target.webContents.ipc
    let count = 0
    let send!: (data: unknown) => void
    const reply = new Promise(resolve => { send = resolve })
    let input: unknown
    ipc.handle(name, (_: unknown, payload: unknown) => {
      if (!count) input = payload
      count += 1
      return reply
    })
    let released = false
    const release = () => {
      if (!released) ipc.removeHandler(name)
      released = true
    }
    return {
      count: () => count,
      input: () => input,
      release,
      reply: (value: unknown) => {
        release()
        send(value)
      }
    }
  }, channel)
  const count = () => latch.evaluate(gate => gate.count())
  return {
    count,
    input: () => latch.evaluate(gate => gate.input()),
    release: () => latch.evaluate(gate => { gate.release() }),
    request: () => expect.poll(count, { timeout: 1900 }).toBe(1),
    reply: (data: unknown = { ok: false, error: 'Resposta de demonstração' }) =>
      latch.evaluate((gate, value) => gate.reply(value), data)
  }
}

const snapshot = (page: Page) => page.evaluate(async () => {
  const state = await (window as unknown as { rea: DesktopApi }).rea.bootstrap()
  if (!state.ok) throw new Error(state.error)
  return state.data.tasks.map(task => task.content)
})

test('E122: a barra devolve o foco a Mais ações se a prioridade em lote falhar', async () => {
  const h = await launchApp(fixture())
  try {
    const { page } = h
    const gate = await hold(h, page, IPC.taskBulk)
    await item(page).press('x')
    const bar = page.getByRole('toolbar', { name: 'Ações em lote' })
    const more = button(bar, 'Mais ações')
    const choose = async () => {
      await more.click()
      await page.getByRole('menuitem', { name: 'Prioridade 2' }).click()
    }
    await choose()
    await gate.request()
    await expect(more).toBeDisabled()
    await gate.reply()
    await expect(more).toBeEnabled()
    await expect(more).toBeFocused({ timeout: 1900 })
    await expect(bar).toContainText('1 selecionada')
    await choose()
    await expect(bar).toBeHidden()
    await expect(item(page)).toBeFocused()
    await expect(item(page).locator('..').getByRole('img', { name: 'Prioridade 2' })).toHaveCount(1)
  } finally {
    await closeApp(h)
  }
})

test('E122: falha de exclusão devolve o foco ao botão sem perder a seleção', async () => {
  const h = await launchApp(fixture())
  try {
    const { page } = h
    const gate = await hold(h, page, IPC.taskBulk)
    await item(page).press('x')
    const bar = page.getByRole('toolbar', { name: 'Ações em lote' })
    const remove = button(bar, 'Excluir')
    await remove.click()
    await button(page.getByRole('alertdialog'), 'Excluir').click()
    await gate.request()
    await expect(remove).toBeDisabled()
    await expect(page.getByRole('alertdialog')).toBeHidden()
    // A slow reply arrives after the dialog tried to focus the disabled trigger.
    await nextPaint(page)
    await gate.reply()
    await expect(remove).toBeEnabled()
    await expect(remove).toBeFocused({ timeout: 1800 })
    await expect(bar).toContainText('1 selecionada')
    expect(await snapshot(page)).toEqual(['Primeira', 'Segunda'])
    await page.keyboard.press('Escape')
    await expect(item(page)).toBeFocused()
  } finally {
    await closeApp(h)
  }
})

test('E122: depois de excluir o lote o foco vai para a tarefa vizinha ou para a visão vazia', async () => {
  const h = await launchApp(fixture())
  try {
    const { page } = h
    const remove = async (id: string) => {
      await item(page, id).press('x')
      const bar = page.getByRole('toolbar', { name: 'Ações em lote' })
      await button(bar, 'Excluir').click()
      await button(page.getByRole('alertdialog'), 'Excluir').click()
      await expect(item(page, id)).toHaveCount(0)
      await expect(bar).toBeHidden()
      await expect(button(page, 'Selecionar tarefa')).toHaveCount(0)
    }
    await remove('x')
    await expect(item(page, 'y')).toBeFocused({ timeout: 1900 })
    expect(await snapshot(page)).toEqual(['Segunda'])
    await remove('y')
    await expect(page.getByRole('main')).toBeFocused({ timeout: 1900 })
    expect(await snapshot(page)).toEqual([])
  } finally {
    await closeApp(h)
  }
})

for (const after of ['trocar a seleção', 'esvaziar a próxima seleção', 'desmarcar a última tarefa']) {
  test('E122: a resposta do primeiro lote não encerra o modo após ' + after, async () => {
    const h = await launchApp(fixture())
    try {
      const { page } = h
      const gate = await hold(h, page, IPC.taskBulk)
      const bar = page.getByRole('toolbar', { name: 'Ações em lote' })
      const more = button(bar, 'Mais ações')
      await item(page).press('x')
      await more.click()
      // The first operation leaves the task at its existing priority.
      await page.getByRole('menuitem', { name: 'Prioridade 4' }).click()
      await gate.request()
      await expect(more).toBeDisabled()
      const same = after === 'desmarcar a última tarefa'
      const empty = after !== 'trocar a seleção'
      const next = item(page, same ? 'x' : 'y')
      if (!same) {
        await page.keyboard.press('Escape')
        await expect(bar).toBeHidden()
        await next.press('x')
        await expect(bar).toContainText('1 selecionada')
      }
      const unchecked = button(page, 'Selecionar tarefa')
      if (empty) {
        if (same) await button(page, 'Desmarcar tarefa').click()
        else await next.press('x')
        await expect(unchecked).toHaveCount(2)
        await expect(bar).toBeHidden()
      }
      await gate.reply({ ok: true, data: { count: 1, tasks: [], removedIds: [] } })
      await expect(page.getByText('1 tarefa atualizada', { exact: true })).toBeVisible()
      if (empty) {
        await expect(unchecked).toHaveCount(2, { timeout: 1900 })
        await expect(bar).toBeHidden()
      } else {
        await expect(button(next.locator('..'), 'Desmarcar tarefa')).toBeVisible({ timeout: 1900 })
        await expect(bar).toContainText('1 selecionada')
      }
      await expect(next).toBeFocused()
    } finally {
      await closeApp(h)
    }
  })
}

const globalAdd = async (h: AppHandle) => {
  const opened = h.app.waitForEvent('window')
  runCliStatus(h.profile, ['reado://quick-add'])
  const page = await opened
  await expect(title(page)).toBeFocused()
  return page
}

for (const bulk of [false, true]) {
  test('E121: janela global espera a gravação ' + (bulk ? 'do lote' : 'simples') + ' e recupera o foco no erro', async () => {
    const h = await launchApp(fixture())
    try {
      const page = await globalAdd(h)
      const field = title(page)
      const gate = await hold(h, page, bulk ? IPC.taskCreateMany : IPC.taskCreate)
      const submit = button(page, 'Adicionar tarefa')
      await field.fill('Conferir revisão')
      const send = async () => {
        if (!bulk) return field.press('Enter')
        await h.app.evaluate(({ clipboard }) => clipboard.writeText('Livro A\nLivro B'))
        await field.press('Control+v')
        await button(page, 'Uma por linha').click()
      }
      await send()
      await gate.request()
      await expect(page.locator('form')).toHaveAttribute('aria-busy', 'true', { timeout: 1500 })
      await expect(page.locator('form')).toHaveAttribute('inert', '')
      await expect(page.locator('button[type="submit"]')).toBeDisabled()
      await page.keyboard.press('Enter')
      await page.keyboard.type('extra')
      await page.keyboard.press('Escape')
      const win = await h.app.browserWindow(page)
      expect(await win.evaluate(target => target.isVisible())).toBe(true)
      expect(await gate.count()).toBe(1)
      await gate.reply()
      await expect(field).toBeFocused()
      await expect(field).toHaveText('Conferir revisão')
      await expect(submit).toBeEnabled()
      await send()
      await expect.poll(() => win.evaluate(target => target.isVisible())).toBe(false)
      const tasks = await snapshot(h.page)
      if (bulk) {
        expect(tasks.filter(text => /Livro [AB]/.test(text))).toHaveLength(2)
      } else expect(tasks.filter(text => text === 'Conferir revisão')).toHaveLength(1)
    } finally {
      await closeApp(h)
    }
  })
}

test('E121: Q bloqueia o segundo Enter, permite repetir após falha e não duplica a tarefa', async () => {
  const h = await launchApp(fixture())
  try {
    const { page } = h
    const gate = await hold(h, page, IPC.taskCreate)
    await page.keyboard.press('q')
    const dialog = q(page)
    const field = title(dialog)
    const form = dialog.locator('form')
    const submit = form.locator('button[type="submit"]')
    await field.fill('Apenas uma')
    await field.evaluate(el => {
      for (let i = 0; i < 2; i++) {
        el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true }))
      }
    })
    await gate.request()
    await expect(form).toHaveAttribute('aria-busy', 'true')
    await expect(form).toHaveJSProperty('inert', true)
    await expect(submit).toBeDisabled()
    await page.keyboard.press('Escape')
    await expect(dialog).toBeVisible()
    await expect(page.getByRole('alertdialog')).toHaveCount(0)
    expect(await gate.count()).toBe(1)
    await gate.reply()
    // Chromium can still report the old focus while the form is inert.
    // Wait for the renderer to consume the error before checking focus.
    await expect(form).toHaveAttribute('aria-busy', 'false')
    await expect(form).toHaveJSProperty('inert', false)
    await expect(submit).toBeEnabled()
    await expect(field).toBeFocused()
    await expect(field).toHaveText('Apenas uma')
    await page.keyboard.press('Enter')
    await expect(dialog).toHaveCount(0)
    expect((await snapshot(page)).filter(t => t === 'Apenas uma')).toHaveLength(1)
  } finally {
    await closeApp(h)
  }
})

test('E121: arquivo recebido pelo sistema durante a gravação de Q inicia outra adição', async () => {
  const h = await launchApp(fixture())
  try {
    const { page } = h
    const gate = await hold(h, page, IPC.taskCreate)
    await page.keyboard.press('q')
    const field = title(q(page))
    await field.fill('Primeiro envio')
    await field.press('Enter')
    await gate.request()
    const file = join(h.profile, 'depois.txt')
    writeFileSync(file, 'Arquivo sintético enviado enquanto se grava')
    await h.app.evaluate(({ app }, path) => {
      Reflect.apply(app.emit, app, ['open-file', { preventDefault() {} }, path])
    }, file)
    await gate.release()
    const saved = await page.evaluate(async () =>
      (window as unknown as { rea: DesktopApi }).rea.tasks.create({ content: 'Primeiro envio' }))
    expect(saved.ok).toBe(true)
    await gate.reply(saved)
    await expect(field).toBeFocused({ timeout: 2100 })
    await expect(field).toHaveText('')
    await expect(q(page).getByText('depois.txt')).toBeVisible()
    await field.fill('Segundo envio')
    await field.press('Enter')
    await expect(q(page)).toHaveCount(0)
    const result = await page.evaluate(async () => {
      const api = (window as unknown as { rea: DesktopApi }).rea
      const state = await api.bootstrap()
      if (!state.ok) throw new Error(state.error)
      const next = state.data.tasks.find(t => t.content === 'Segundo envio')
      if (!next) throw new Error('Segunda tarefa ausente')
      const notes = await api.comments.list(next.id)
      if (!notes.ok) throw new Error(notes.error)
      return notes.data.flatMap(note => note.attachments.map(a => a.fileName))
    })
    expect(result).toEqual(['depois.txt'])
  } finally {
    await closeApp(h)
  }
})

async function comment(h: AppHandle, project: boolean) {
  const { page } = h
  if (project) {
    await side(page).getByRole('button', { name: /^Interações/ }).first().click()
    await button(page.getByRole('main'), 'Comentários').click()
  } else {
    await item(page).click()
    await button(details(page), 'Comentar').click()
  }
  const root = project ? dialog(page, 'Comentários de Interações') : details(page)
  const field = root.getByRole('textbox', { name: project ? 'Comentário do projeto' : 'Adicionar comentário' })
  await expect(field).toBeVisible()
  return { root, field }
}

for (const project of [false, true]) {
  const target = project ? 'projeto' : 'item da lista'

  test('E121: envio de comentário no ' + target + ' aguarda o resultado e preserva o texto no erro', async () => {
    const h = await launchApp(fixture())
    try {
      const { page } = h
      const gate = await hold(h, page, IPC.commentsCreate)
      const { root, field } = await comment(h, project)
      const post = button(root, 'Comentar')
      await field.fill('Primeira versão')
      await field.press('Control+Enter')
      await gate.request()
      await expect(root.locator('[aria-busy="true"][inert]')).toHaveCount(1, { timeout: 1350 })
      await page.keyboard.press('Control+Enter')
      await page.keyboard.type('Texto indevido')
      expect(await gate.count()).toBe(1)
      await gate.reply()
      await expect(field).toBeFocused()
      await expect(field).toHaveText('Primeira versão')
      await post.click()
      await expect(root.getByText('Primeira versão', { exact: true })).toHaveCount(1)
      await expect(root.locator(project ? 'li' : 'article').filter({ hasText: 'Primeira versão' })).toHaveCount(1)
    } finally {
      await closeApp(h)
    }
  })

  test('E121: comentário do ' + target + ' obedece ao botão Atualizar desabilitado também por teclado', async () => {
    const h = await launchApp(fixture())
    try {
      const { page } = h
      const { root, field } = await comment(h, project)
      await field.fill('Versão inicial')
      await button(root, 'Comentar').click()
      await root.locator(project ? 'li' : 'article').filter({ hasText: 'Versão inicial' }).first().hover()
      await button(root, 'Mais ações do comentário').click()
      await page.getByRole('menuitem', { name: 'Editar comentário' }).click()
      const edit = root.getByRole('textbox', { name: 'Texto do comentário' })
      const gate = await hold(h, page, IPC.commentsUpdate)
      await edit.fill('')
      const save = button(root, 'Atualizar')
      await expect(save).toBeDisabled()
      await edit.press('Control+Enter')
      await nextPaint(page)
      expect(await gate.count()).toBe(0)
      await edit.fill('Versão revista')
      await edit.press('Control+Enter')
      await gate.request()
      await expect(root.locator('[aria-busy="true"][inert]')).toHaveCount(1, { timeout: 1400 })
      await page.keyboard.press('Control+Enter')
      expect(await gate.count()).toBe(1)
      await gate.reply()
      await expect(edit).toBeFocused()
      await expect(edit).toHaveText('Versão revista')
      await save.click()
      await expect(edit).toHaveCount(0)
      await expect(root.getByText('Versão revista', { exact: true })).toBeVisible()
    } finally {
      await closeApp(h)
    }
  })
}

test('E121: resposta de comentário da primeira tarefa não modifica a segunda', async () => {
  const h = await launchApp(fixture())
  try {
    const { page } = h
    const gate = await hold(h, page, IPC.commentsCreate)
    const { root, field } = await comment(h, false)
    await field.fill('Comentário A')
    await field.press('Enter')
    await gate.request()
    await button(root, 'Próxima tarefa').click()
    await expect(root.getByRole('textbox', { name: 'Conteúdo da tarefa' })).toHaveText('Segunda')
    if (!await field.isVisible()) await button(root, 'Comentar').click()
    await field.fill('Rascunho B')
    await gate.release()
    const result = await page.evaluate(async () =>
      (window as unknown as { rea: DesktopApi }).rea.comments.create({ taskId: 'x', content: 'Comentário A' }))
    expect(result.ok).toBe(true)
    await gate.reply(result)
    await nextPaint(page)
    await expect(field).toBeVisible()
    await expect(field).toHaveText('Rascunho B')
    await expect(root.getByText('Comentário A')).toHaveCount(0)
    await field.press('Enter')
    await expect(root.locator('article').filter({ hasText: 'Rascunho B' })).toHaveCount(1)
    const texts = await page.evaluate(async () => Promise.all(['x', 'y'].map(async id => {
      const notes = await (window as unknown as { rea: DesktopApi }).rea.comments.list(id)
      if (!notes.ok) throw new Error(notes.error)
      return notes.data.map(note => note.content)
    })))
    expect(texts).toEqual([['Comentário A'], ['Rascunho B']])
  } finally {
    await closeApp(h)
  }
})

test('E121: uma perda de foco antiga não esconde a janela global já reaberta', async () => {
  const h = await launchApp(fixture())
  try {
    const page = await globalAdd(h)
    const field = title(page)
    await field.fill('A recuperar')
    const win = await h.app.browserWindow(page)
    // Emulate a blur that returns immediately. The 150 ms timer from the
    // original event must observe the current focus, not just the old event.
    const visible = await win.evaluate(async target => {
      Reflect.apply(target.emit, target, ['blur'])
      target.show()
      target.focus()
      await new Promise(resolve => setTimeout(resolve, 250))
      return [target.isVisible(), target.isFocused()]
    })
    expect(visible).toEqual([true, true])
    await expect(field).toHaveText('A recuperar')
  } finally {
    await closeApp(h)
  }
})

async function holdCapture(page: Page) {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.evaluate(() => {
    Object.defineProperty(document, 'startViewTransition', {
      configurable: true,
      value: (commit: () => void) => {
        let finish!: () => void
        const finished = new Promise<void>(resolve => { finish = resolve })
        const complete = () => {
          commit()
          finish()
        }
        document.addEventListener('test-release', complete, { once: true })
        return { finished, ready: Promise.resolve(), skipTransition: finish }
      }
    })
  })
}

test('E121: arquivo recebido durante a saída de Q sobrevive à captura atrasada', async () => {
  const h = await launchApp(fixture())
  try {
    const { page } = h
    await holdCapture(page)
    await page.keyboard.press('q')
    const field = title(q(page))
    await expect(field).toBeFocused()
    await page.keyboard.press('Escape')
    const file = join(h.profile, 'nova-entrada.txt')
    writeFileSync(file, 'A chegada deve iniciar outra adição')
    await h.app.evaluate(({ app }, path) => {
      Reflect.apply(app.emit, app, ['open-file', { preventDefault() {} }, path])
    }, file)
    await expect(page.getByText('nova-entrada.txt', { exact: true })).toBeVisible()
    await page.evaluate(() => document.dispatchEvent(new Event('test-release')))
    await nextPaint(page)
    await expect(field).toBeFocused({ timeout: 1600 })
    await expect(q(page).getByText('nova-entrada.txt', { exact: true })).toBeVisible()
  } finally {
    await closeApp(h)
  }
})

for (const context of ['janela global', 'edição na lista', 'criação na lista'] as const) {
  test('E121: as teclas enquanto se grava não desfazem ações em ' + context, async () => {
    const h = await launchApp(fixture())
    try {
      await h.page.evaluate(async () => {
        const saved = await (window as unknown as { rea: DesktopApi }).rea.tasks.create({ content: 'Manter no histórico' })
        if (!saved.ok) throw new Error(saved.error)
      })
      const page = context === 'janela global' ? await globalAdd(h) : h.page
      const edit = context === 'edição na lista'
      const gate = await hold(h, page, edit ? IPC.taskUpdate : IPC.taskCreate)
      const history = await hold(h, page, IPC.historyUndo)
      if (edit) await item(page).press('Control+e')
      if (context === 'criação na lista') await page.keyboard.press('a')
      const field = context === 'janela global' ? title(page) :
        page.locator('main [contenteditable="true"]').first()
      await field.fill('Envio em andamento')
      await field.press('Enter')
      await gate.request()
      await expect(page.locator('form[aria-busy="true"]')).toHaveCount(1)
      await nextPaint(page)
      await page.keyboard.press('z')
      await page.keyboard.press('Control+z')
      await nextPaint(page)
      expect(await history.count()).toBe(0)
      await gate.reply()
      await expect(field).toBeFocused()
      await expect(field).toHaveText('Envio em andamento')
    } finally {
      await closeApp(h)
    }
  })
}

test('E121: a janela global recebe foco na segunda abertura após um envio', async () => {
  const h = await launchApp(fixture())
  try {
    const page = await globalAdd(h)
    const win = await h.app.browserWindow(page)
    const field = title(page)
    await field.fill('Primeira adição global')
    await field.press('Enter')
    await expect.poll(() => win.evaluate(target => target.isVisible())).toBe(false)
    runCliStatus(h.profile, ['reado://quick-add'])
    await expect.poll(() => win.evaluate(target => target.isVisible())).toBe(true)
    await expect(field).toBeFocused({ timeout: 1650 })
    await page.keyboard.type('Segunda')
    await expect(field).toHaveText('Segunda')
  } finally {
    await closeApp(h)
  }
})

for (const project of [true, false]) {
  test('E121: falha após tentativa de fechar o comentário de ' + (project ? 'projeto' : 'tarefa'), async () => {
    const h = await launchApp(fixture())
    try {
      const { page } = h
      const { root, field } = await comment(h, project)
      const gate = await hold(h, page, IPC.commentsCreate)
      await field.fill('Manter esta edição')
      await field.press('Enter')
      await gate.request()
      if (project) await page.mouse.click(14, 120)
      else await page.keyboard.press('Escape')
      await expect(root).toBeVisible({ timeout: 1250 })
      // An inert editor can still report its old focus until the next layout.
      // Find it by the draft even while Chromium hides its role (E137b).
      const form = root.locator('[aria-busy]').filter({ hasText: 'Manter esta edição' })
      await expect(form).toHaveAttribute('aria-busy', 'true')
      await expect(form).toHaveJSProperty('inert', true)
      expect(await gate.count()).toBe(1)
      await gate.reply()
      await expect(form).toHaveAttribute('aria-busy', 'false')
      await expect(form).toHaveJSProperty('inert', false)
      await expect(button(form, 'Comentar')).toBeEnabled()
      await expect(field).toBeFocused()
      await expect(field).toHaveText('Manter esta edição')
      await page.keyboard.press('Enter')
      await expect(root.locator(project ? 'li' : 'article').filter({ hasText: 'Manter esta edição' })).toHaveCount(1)
      await expect(field).toBeFocused({ timeout: 1350 })
      await page.keyboard.type('Novo')
      await expect(field).toHaveText('Novo')
      const stored = await page.evaluate(async project => {
        const { comments } = (window as unknown as { rea: DesktopApi }).rea
        const result = await (project ? comments.listForProject('p') : comments.list('x'))
        if (!result.ok) throw new Error(result.error)
        return result.data.map(note => note.content)
      }, project)
      expect(stored).toEqual(['Manter esta edição'])
    } finally {
      await closeApp(h)
    }
  })
}

test('E121: uma falha tardia devolve o comentário à tarefa de origem para nova tentativa', async () => {
  const h = await launchApp(fixture())
  try {
    const { page } = h
    const { root, field } = await comment(h, false)
    const gate = await hold(h, page, IPC.commentsCreate)
    await field.fill('Tentativa A')
    await field.press('Enter')
    await gate.request()
    await button(root, 'Próxima tarefa').click()
    const task = root.getByRole('textbox', { name: 'Conteúdo da tarefa' })
    await expect(task).toHaveText('Segunda')
    if (!await field.isVisible()) await button(root, 'Comentar').click()
    await field.fill('Texto de B')
    await gate.reply()
    await expect(page.getByText('Resposta de demonstração', { exact: true })).toBeVisible({ timeout: 1650 })
    await expect(field).toHaveText('Texto de B')
    await field.press('Enter')
    await expect(root.locator('article').filter({ hasText: 'Texto de B' })).toHaveCount(1)
    await button(root, 'Fechar detalhes').click()
    await item(page).click()
    await expect(task).toHaveText('Primeira')
    await expect(button(root, 'Comentar')).toBeEnabled()
    await expect(field).toHaveText('Tentativa A')
    await field.press('Enter')
    await expect(root.locator('article').filter({ hasText: 'Tentativa A' })).toHaveCount(1)
    await expect(root).not.toContainText('Texto de B')
  } finally {
    await closeApp(h)
  }
})

test('E121: cancelar o comentário durante a preparação não anexa a imagem ao próximo', async () => {
  const h = await launchApp(fixture())
  try {
    const { page } = h
    const { root, field } = await comment(h, false)
    const gate = await hold(h, page, IPC.attachmentsStageImage)
    await field.evaluate(el => {
      const data = new DataTransfer()
      data.items.add(new File(['teste'], 'comentario.png', { type: 'image/png' }))
      el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }))
    })
    await gate.request()
    await button(root, 'Cancelar').click()
    await button(root, 'Comentar').click()
    await field.fill('Comentário sem imagem')
    await gate.reply({ ok: true, data: { name: 'comentario.png', mimeType: 'image/png', size: 5 } })
    await nextPaint(page)
    await expect(root.getByText('comentario.png')).toHaveCount(0, { timeout: 1350 })
    await expect(field).toHaveText('Comentário sem imagem')
    await field.press('Enter')
    await expect(root.locator('article')).toHaveCount(1)
  } finally {
    await closeApp(h)
  }
})

test('E121: voltar à tarefa durante o envio retoma a mesma tentativa', async () => {
  const h = await launchApp(fixture())
  try {
    const { page } = h
    const { root, field } = await comment(h, false)
    const gate = await hold(h, page, IPC.commentsCreate)
    await field.fill('Ida e volta')
    await field.press('Enter')
    await gate.request()
    const task = root.getByRole('textbox', { name: 'Conteúdo da tarefa' })
    await button(root, 'Próxima tarefa').click()
    await expect(task).toHaveText('Segunda')
    await button(root, 'Tarefa anterior').click()
    await expect(task).toHaveText('Primeira')
    await expect(root.locator('[aria-busy="true"][inert]')).toHaveCount(1)
    await expect(root.locator('[inert] [contenteditable="true"]')).toHaveText('Ida e volta')
    await page.keyboard.press('Control+Enter')
    expect(await gate.count()).toBe(1)
    await gate.reply()
    await expect(root.locator('[aria-busy="true"][inert]')).toHaveCount(0)
    await expect(button(root, 'Comentar')).toBeEnabled()
    await expect(field).toHaveText('Ida e volta')
    await field.press('Enter')
    await expect(root.locator('article').filter({ hasText: 'Ida e volta' })).toHaveCount(1)
    await expect(field).toHaveText('')
    await button(root, 'Próxima tarefa').click()
    await expect(task).toHaveText('Segunda')
    await button(root, 'Tarefa anterior').click()
    await expect(root.locator('article').filter({ hasText: 'Ida e volta' })).toHaveCount(1)
    await expect(root.locator('[aria-busy="true"][inert]')).toHaveCount(0)
  } finally {
    await closeApp(h)
  }
})

test('E121: fechar sem captura ou com erro devolve o foco e não bloqueia a próxima tecla', async () => {
  const h = await launchApp(fixture())
  try {
    const { page } = h
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    for (const fails of [false, true]) {
      await page.evaluate(throws => {
        Object.defineProperty(document, 'startViewTransition', {
          configurable: true,
          value: throws ? () => { throw new Error('Captura indisponível') } : undefined
        })
      }, fails)
      await item(page).focus()
      await page.keyboard.press('q')
      await expect(title(q(page))).toBeFocused()
      await page.keyboard.press('Escape')
      await expect(item(page)).toBeFocused()
      await page.keyboard.press('Control+k')
      await expect(find(page).getByRole('combobox')).toBeFocused()
      await page.keyboard.press('Escape')
      await expect(item(page)).toBeFocused()
      await expect(page.getByRole('dialog')).toHaveCount(0)
    }
  } finally {
    await closeApp(h)
  }
})

test('E121: resposta de criação na lista respeita o foco já movido a outra tarefa', async () => {
  const h = await launchApp(fixture())
  try {
    const { page } = h
    const gate = await hold(h, page, IPC.taskCreate)
    await page.keyboard.press('a')
    const field = page.locator('main [contenteditable="true"]').first()
    await field.fill('Outra posição')
    await field.press('Enter')
    await gate.request()
    const row = item(page, 'y')
    await row.focus()
    await expect(row).toBeFocused()
    await gate.reply()
    await expect(page.locator('form[aria-busy="true"]')).toHaveCount(0)
    await nextPaint(page)
    await expect(row).toBeFocused({ timeout: 1250 })
    await expect(field).toHaveText('Outra posição')
  } finally {
    await closeApp(h)
  }
})

test('E121: o primeiro clique na lista funciona mesmo com a captura de saída pendente', async () => {
  const h = await launchApp(fixture())
  try {
    const { page } = h
    const [x, y] = await box(item(page))
    await holdCapture(page)
    await page.keyboard.press('q')
    await expect(title(q(page))).toBeFocused()
    await page.keyboard.press('Escape')
    await page.mouse.click(x + 55, y + 8)
    await page.evaluate(() => document.dispatchEvent(new Event('test-release')))
    await expect(details(page)).toBeVisible({ timeout: 1600 })
    await expect(details(page).getByRole('textbox', { name: 'Conteúdo da tarefa' })).toHaveText('Primeira')
    await expect(q(page)).toHaveCount(0)
  } finally {
    await closeApp(h)
  }
})

test('E121: Esc no mesmo evento que Atualizar não descarta a correção em curso', async () => {
  const h = await launchApp(fixture())
  try {
    const { page } = h
    const { root, field } = await comment(h, false)
    await field.fill('Para editar')
    await field.press('Enter')
    await root.locator('article').filter({ hasText: 'Para editar' }).hover()
    await button(root, 'Mais ações do comentário').click()
    await page.getByRole('menuitem', { name: 'Editar comentário' }).click()
    const edit = root.getByRole('textbox', { name: 'Texto do comentário' })
    const gate = await hold(h, page, IPC.commentsUpdate)
    await edit.fill('Correção pendente')
    await edit.evaluate(el => {
      for (const key of ['Enter', 'Escape']) el.dispatchEvent(new KeyboardEvent('keydown', {
        key, code: key, ctrlKey: key === 'Enter', bubbles: true, cancelable: true
      }))
    })
    await gate.request()
    await gate.reply()
    await expect(button(root, 'Atualizar')).toBeEnabled()
    await expect(edit).toHaveText('Correção pendente', { timeout: 1550 })
    await edit.press('Control+Enter')
    await expect(root.locator('article').filter({ hasText: 'Correção pendente' })).toHaveCount(1)
  } finally {
    await closeApp(h)
  }
})

test('E121: duas imagens coladas durante a preparação conservam a ordem', async () => {
  const h = await launchApp(fixture())
  try {
    const { page } = h
    const { root, field } = await comment(h, false)
    const paste = (name: string) => field.evaluate((el, name) => {
      const data = new DataTransfer()
      data.items.add(new File(['teste'], name, { type: 'image/png' }))
      el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }))
    }, name)
    const gate = await hold(h, page, IPC.attachmentsStageImage)
    await paste('inicial.png')
    await gate.request()
    await paste('outra.png')
    await nextPaint(page)
    expect(await gate.count()).toBe(1)
    await gate.release()
    const second = await hold(h, page, IPC.attachmentsStageImage)
    await gate.reply({ ok: true, data: { name: 'inicial.png', mimeType: 'image/png', size: 5 } })
    await second.request()
    await second.reply({ ok: true, data: { name: 'outra.png', mimeType: 'image/png', size: 5 } })
    await expect(root.getByText(/^(inicial|outra)\.png$/)).toHaveText(['inicial.png', 'outra.png'])
    await expect(button(root, 'Comentar')).toBeEnabled()
    await button(root, 'Cancelar').click()
    await expect(root.getByText(/^(inicial|outra)\.png$/)).toHaveCount(0)
  } finally {
    await closeApp(h)
  }
})

test('E121: lista atrasada ao voltar à tarefa não apaga a nova resposta', async () => {
  const h = await launchApp(fixture())
  try {
    const { page } = h
    const { root, field } = await comment(h, false)
    const gate = await hold(h, page, IPC.commentsCreate)
    await field.fill('Confirmação durante a leitura')
    await field.press('Enter')
    await gate.request()
    await button(root, 'Próxima tarefa').click()
    const task = root.getByRole('textbox', { name: 'Conteúdo da tarefa' })
    await expect(task).toHaveText('Segunda')
    await nextPaint(page)
    const listing = await hold(h, page, IPC.commentsList)
    await button(root, 'Tarefa anterior').click()
    await expect(task).toHaveText('Primeira')
    await listing.request()
    await gate.release()
    const result = await page.evaluate(async () =>
      (window as unknown as { rea: DesktopApi }).rea.comments.create({ taskId: 'x', content: 'Confirmação durante a leitura' }))
    expect(result.ok).toBe(true)
    await gate.reply(result)
    await expect(root.locator('[aria-busy="true"][inert]')).toHaveCount(0)
    await listing.reply({ ok: true, data: [] })
    await nextPaint(page)
    await expect(root.locator('article').filter({ hasText: 'Confirmação durante a leitura' })).toHaveCount(1, { timeout: 1850 })
  } finally {
    await closeApp(h)
  }
})

test('E121: releitura atrasada do projeto conserva comentários antigos e novos', async () => {
  const h = await launchApp(fixture())
  try {
    const { page } = h
    const first = await page.evaluate(async () =>
      (window as unknown as { rea: DesktopApi }).rea.comments.create({ projectId: 'p', content: 'Já gravado' }))
    expect(first.ok).toBe(true)
    const listing = await hold(h, page, IPC.commentsListForProject)
    const { root, field } = await comment(h, true)
    await listing.request()
    await field.fill('Nova resposta')
    await field.press('Enter')
    await expect(field).toHaveText('')
    await listing.reply({ ok: true, data: first.ok ? [first.data] : [] })
    await nextPaint(page)
    await expect(root.locator('li').filter({ hasText: 'Já gravado' })).toHaveCount(1)
    await expect(root.locator('li').filter({ hasText: 'Nova resposta' })).toHaveCount(1, { timeout: 1700 })
  } finally {
    await closeApp(h)
  }
})

for (const rejected of [false, true]) {
  test('E121: imagens com ' + (rejected ? 'falha entre duas válidas' : 'mesmo nome e tamanho') + ' chegam na ordem ao envio', async () => {
    const h = await launchApp(fixture())
    try {
      const { page } = h
      const { root, field } = await comment(h, false)
      const win = await h.app.browserWindow(page)
      const sent = await win.evaluateHandle((target, options) => {
        const ipc = target.webContents.ipc
        const tokens: string[] = []
        let number = 0
        ipc.handle(options.stage, () => {
          number++
          if (options.rejected && number === 2) throw new Error('Imagem inválida')
          return {
            ok: true,
            data: {
              token: 'entrada-' + number, name: options.rejected ? number + '.png' : 'imagem-colada.png',
              mimeType: 'image/png', size: 8
            }
          }
        })
        ipc.handle(options.create, (_event: unknown, input: { attachments: { token: string }[] }) => {
          tokens.push(...input.attachments.map(file => file.token))
          return { ok: false, error: 'Interrupção de demonstração' }
        })
        return { tokens: () => tokens }
      }, { rejected, stage: IPC.attachmentsStageImage, create: IPC.commentsCreate })
      await field.evaluate((el, count) => {
        const data = new DataTransfer()
        for (let i = 1; i <= count; i++) {
          data.items.add(new File(['cartão' + i], 'imagem.png', { type: 'image/png' }))
        }
        el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }))
      }, rejected ? 3 : 2)
      await expect(root.getByText(/^(1|3|imagem-colada)\.png$/)).toHaveCount(2, { timeout: 1600 })
      await button(root, 'Comentar').click()
      await expect.poll(() => sent.evaluate(info => info.tokens())).toEqual(['entrada-1', rejected ? 'entrada-3' : 'entrada-2'])
    } finally {
      await closeApp(h)
    }
  })
}

for (const key of ['Escape', 'Enter']) {
  test('E121b: ' + key + ' no momento em que a tarefa aparece não age sobre o título anterior', async () => {
    const profile = createProfile()
    const file = join(profile, 'gravar.json')
    writeFileSync(file, new BackupBuilder().setting('language', 'pt-BR').project('p', 'Projeto da linha')
      .section('s', 'p', 'Amostras').toJSON())
    runBackupImport(profile, file)
    const h = await launchApp(profile)
    try {
      const { page } = h
      await side(page).getByRole('button', { name: /^Projeto da linha/ }).first().click()
      const section = page.locator('[data-group]').filter({ hasText: 'Amostras' })
      await section.getByRole('button', { name: 'Adicionar tarefa' }).click({ timeout: 2400 })
      const field = page.getByRole('textbox', { name: 'Nova tarefa' })
      await field.fill('Linha confirmada')
      await field.evaluate((el, key) => {
        const observer = new MutationObserver(() => {
          if (!Array.from(document.querySelectorAll('main [data-task-id]')).some(item =>
            item.textContent?.includes('Linha confirmada'))) return
          observer.disconnect()
          // The store has exposed the row. Let the IPC continuation finish
          // in the same turn, before the next paint of the empty composer.
          void (async () => {
            for (let turn = 0; turn < 3; turn++) await Promise.resolve()
            const form = el.closest('form')
            document.documentElement.dataset.beforeReset = form?.ariaBusy + '/' + el.textContent
            el.dispatchEvent(new KeyboardEvent('keydown', {
              key, code: key,
              bubbles: true, cancelable: true
            }))
          })()
        })
        observer.observe(document.body, { childList: true, subtree: true })
      }, key)
      await field.press('Enter')
      await expect(page.locator('html')).toHaveAttribute('data-before-reset', 'true/Linha confirmada', { timeout: 2000 })
      await nextPaint(page)
      expect((await snapshot(page)).filter(title => title === 'Linha confirmada')).toHaveLength(1)
      await expect(page.locator('main [data-task-id]').filter({ hasText: 'Linha confirmada' })).toHaveCount(1)
      await expect(page.getByRole('alertdialog')).toHaveCount(0, { timeout: 1400 })
      await expect(page.locator('#root')).not.toHaveAttribute('inert', '')
      await expect(field).toHaveText('')
      await field.press('Escape')
      await expect(field).toHaveCount(0)
      const actions = button(section, 'Ações da seção')
      await actions.click()
      await expect(page.getByRole('menuitem', { name: 'Excluir seção' })).toBeVisible()
      await page.keyboard.press('Escape')
      await section.getByRole('button', { name: 'Adicionar tarefa' }).click({ timeout: 2400 })
      await field.fill('Outro rascunho')
      await field.press('Escape')
      await expect(page.getByRole('alertdialog', { name: 'Descartar a tarefa?' })).toBeVisible()
    } finally {
      await closeApp(h)
    }
  })
}

test('E124: excluir aguarda a resposta sem desviar o foco após uma recusa ou mudança de linha', async () => {
  const profile = createProfile()
  const file = join(profile, 'filtros.json')
  writeFileSync(file, new BackupBuilder().setting('language', 'pt-BR')
    .filter('a', 'Próximo', 'p1').filter('b', 'Depois', 'p2').toJSON())
  runBackupImport(profile, file)
  const h = await launchApp(profile)
  try {
    const { page } = h
    await button(side(page), 'Filtros e Etiquetas').click()
    const main = page.getByRole('main')
    const now = button(main, 'Próximo')
    const next = button(main, 'Depois')
    for (const reject of [true, false]) {
      const gate = await hold(h, page, IPC.filterDelete)
      await now.press('Shift+F10')
      await page.getByRole('menuitem').last().click()
      await gate.request()
      await expect(now).toBeFocused()
      if (reject) {
        await gate.reply()
        await expect(page.getByText('Resposta de demonstração', { exact: true })).toBeVisible()
        await expect(now).toBeFocused()
      } else {
        await next.focus()
        await gate.release()
        const result = await page.evaluate(() => (window as unknown as { rea: DesktopApi }).rea.filters.delete('a'))
        expect(result.ok).toBe(true)
        await gate.reply(result)
        await expect(now).toHaveCount(0)
        await expect(next).toBeFocused()
      }
    }
  } finally {
    await closeApp(h)
  }
})

test('E125: o filtro aguarda a gravação e restaura o foco se a chamada falha', async () => {
  const h = await launchApp(fixture())
  try {
    const { page } = h
    await button(side(page), 'Filtros e Etiquetas').click()
    await button(page.getByRole('main'), 'Adicionar filtro').click()
    const form = dialog(page, 'Novo filtro')
    const field = form.getByRole('textbox', { name: 'Nome' })
    await field.fill('Acompanhar')
    await form.getByRole('textbox', { name: 'Consulta' }).fill('hoje')
    const gate = await hold(h, page, IPC.filterCreate)
    await field.press('Enter')
    await gate.request()
    await expect(button(form, 'Criar filtro')).toHaveCount(0)
    await expect(button(form, 'Cancelar')).toBeDisabled()
    await page.keyboard.press('Enter')
    await page.keyboard.press('Escape')
    await page.mouse.click(4, 4)
    await expect(form).toBeVisible()
    expect(await gate.count()).toBe(1)
    await gate.reply()
    await expect(button(form, 'Criar filtro')).toBeEnabled()
    await expect(field).toBeFocused()
    await expect(field).toHaveValue('Acompanhar')
    await page.keyboard.press('Enter')
    await expect(form).toBeHidden()
    await expect(button(page.getByRole('main'), 'Acompanhar')).toHaveCount(1)
  } finally {
    await closeApp(h)
  }
})

test('E125: a janela com notificação atrasada não sobrescreve uma etiqueta', async () => {
  const profile = createProfile()
  const file = join(profile, 'etiquetas.json')
  writeFileSync(file, new BackupBuilder().setting('language', 'pt-BR').label('l', 'Leitura').toJSON())
  runBackupImport(profile, file)
  const h = await launchApp(profile)
  try {
    const { page, app } = h
    const opened = app.waitForEvent('window')
    await page.keyboard.press('Control+Shift+N')
    const other = await opened
    await expect(other.getByRole('main')).toBeVisible()
    await page.bringToFront()
    await button(side(page), 'Filtros e Etiquetas').click()
    const main = page.getByRole('main')
    await button(main, 'Leitura').click()
    const edit = async () => {
      await button(main, 'Ações da etiqueta').click()
      await page.getByRole('menuitem', { name: 'Editar etiqueta' }).click()
    }
    await edit()
    const form = dialog(page, 'Editar etiqueta')
    const field = form.getByRole('textbox', { name: 'Nome' })
    await field.fill('Rascunho')
    const old = await page.evaluate(() => (window as unknown as { rea: DesktopApi }).rea.bootstrap())
    const gate = await hold(h, page, IPC.bootstrap)
    await other.evaluate(async () => {
      const api = (window as unknown as { rea: DesktopApi }).rea
      const saved = await api.labels.update({ id: 'l', name: 'Outra janela' })
      if (!saved.ok) throw new Error(saved.error)
    })
    await gate.request()
    await gate.release()
    await expect(button(form, 'Salvar')).toBeEnabled()
    await button(form, 'Salvar').click()
    await expect(form.getByRole('alert')).toBeVisible()
    await gate.reply(old)
    await expect(field).toHaveValue('Rascunho')
    await expect(button(form, 'Salvar')).toBeDisabled()
    await page.keyboard.press('Escape')
    await expect(main.getByRole('heading', { level: 1 })).toHaveText('Outra janela')
    await edit()
    await field.fill('Cópia do nome')
    await other.evaluate(async () => {
      const result = await (window as unknown as { rea: DesktopApi }).rea.labels.delete('l')
      if (!result.ok) throw new Error(result.error)
    })
    await expect(form.getByRole('alert')).toBeVisible()
    await expect(field).toHaveValue('Cópia do nome')
    await expect(button(form, 'Salvar')).toBeDisabled()
    await page.keyboard.press('Escape')
    await expect(form).toBeHidden()
    await expect(main).toBeFocused({ timeout: 2500 })
  } finally {
    await closeApp(h)
  }
})

test('E127: uma paleta recusada mantém a cor gravada e o aviso acessível', async () => {
  const h = await launchApp(fixture())
  try {
    const { page } = h
    const prefs = await openPreferences(page, 'Tema')
    await page.setViewportSize({ width: 680, height: 480 })
    const chosen = prefs.getByRole('radio', { name: 'ReaDo' })
    const other = prefs.getByRole('radio', { name: 'Tangerina' })
    const gate = await hold(h, page, IPC.settingsUpdate)
    await other.click()
    await gate.request()
    await expect(chosen).toBeChecked()
    await expect(other).not.toBeChecked()
    await gate.reply()
    const warning = page.getByRole('alert').filter({ hasText: 'Resposta de demonstração' })
    await expect(warning).toBeVisible()
    await expect.poll(() => warning.evaluate(el => {
      const r = el.getBoundingClientRect()
      return el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))
    })).toBe(true)
    await expect(chosen).toBeChecked()
    await expect(other).toBeFocused()
    await page.keyboard.press('Space')
    await expect(other).toBeChecked()
    await expect(page.locator('html')).toHaveAttribute('data-palette', 'tangerine')
  } finally {
    await closeApp(h)
  }
})

test('E127: a janela global oculta recebe o tema e preserva o rascunho sem uma janela extra', async () => {
  const h = await launchApp(fixture())
  try {
    const global = await globalAdd(h)
    const field = title(global)
    await field.fill('Preparar sessão')
    await field.press('End')
    await field.press('ArrowDown')
    const notes = global.getByRole('textbox', { name: 'Descrição', exact: true })
    await notes.fill('Manter enquanto a janela estiver oculta')
    const submit = button(global, 'Adicionar tarefa')
    const color = () => submit.evaluate(el => getComputedStyle(el).backgroundColor)
    await button(global, 'Cancelar').click()
    const win = await h.app.browserWindow(global)
    await expect.poll(() => win.evaluate(target => target.isVisible())).toBe(false)
    const prefs = await openPreferences(h.page, 'Tema')
    await prefs.getByRole('radio', { name: 'Escuro', exact: true }).click()
    await expect(global.locator('html')).toHaveAttribute('data-theme', 'dark')
    await expect.poll(color).toBe('rgb(207, 65, 52)')
    await prefs.getByRole('radio', { name: 'Mirtilo' }).click()
    await expect(global.locator('html')).toHaveAttribute('data-palette', 'blueberry')
    await expect.poll(color).toBe('rgb(41, 119, 183)')
    runCliStatus(h.profile, ['reado://quick-add'])
    await expect.poll(() => win.evaluate(target => target.isVisible())).toBe(true)
    await expect(field).toHaveText('Preparar sessão')
    await expect(notes).toHaveText('Manter enquanto a janela estiver oculta')
    await expect(submit).toBeEnabled()
    const loaded = await global.evaluate(async () => {
      const result = await (window as unknown as { rea: DesktopApi }).rea.bootstrap()
      if (!result.ok) throw new Error(result.error)
      return result.data.settings.themePalette
    })
    expect(loaded).toBe('blueberry')
    expect(await snapshot(h.page)).not.toContain('Preparar sessão')
  } finally {
    await closeApp(h)
  }
})

const batchBar = (page: Page) => page.getByRole('toolbar', { name: 'Ações em lote' })
const duplicateSelection = async (page: Page) => {
  await button(batchBar(page), 'Mais ações').click()
  const command = page.getByRole('menuitem', { name: 'Duplicar', exact: true })
  await expect(command).toBeVisible()
  return command.click()
}

test('E129: Duplicar grava duas raízes na ordem de projeto e desfaz e refaz em um passo', async () => {
  const h = await launchApp(fixture())
  try {
    const { page } = h
    await showExtraControls(page)
    await item(page, 'y').press('x')
    await item(page).press('x')
    const bar = batchBar(page)
    await expect(bar).toContainText('2 selecionadas')
    await button(bar, 'Mais ações').press('Enter')
    const command = page.getByRole('menuitem', { name: 'Duplicar', exact: true })
    await expect(command).toBeVisible()
    await page.keyboard.press('d')
    await expect(command).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(bar).toBeHidden()
    await expect(item(page)).toBeFocused()
    const rows = page.locator('main [data-task-id] [data-row-focus]')
    const copied = [/Primeira/, /Primeira/, /Segunda/, /Segunda/]
    await expect(rows).toHaveText(copied)
    const notice = page.getByRole('status').filter({ hasText: '2 tarefas duplicadas' })
    await notice.getByRole('button', { name: /^Desfazer:/ }).click()
    await expect(rows).toHaveText([/Primeira/, /Segunda/])
    expect(await snapshot(page)).toEqual(['Primeira', 'Segunda'])
    await button(page, 'Refazer').click()
    await expect(rows).toHaveText(copied)
    expect(await snapshot(page)).toEqual(['Primeira', 'Primeira', 'Segunda', 'Segunda'])
  } finally {
    await closeApp(h)
  }
})

test('E129: a recusa conserva a seleção e a nova tentativa só duplica uma vez na barra compacta', async () => {
  const h = await launchApp(fixture())
  try {
    const { page } = h
    await page.setViewportSize({ width: 680, height: 480 })
    const gate = await hold(h, page, IPC.taskBulk)
    await item(page).press('x')
    const bar = batchBar(page)
    const more = button(bar, 'Mais ações')
    await duplicateSelection(page)
    await gate.request()
    await expect(more).toBeDisabled()
    await page.keyboard.press('Enter')
    await page.keyboard.press('Space')
    expect(await gate.count()).toBe(1)
    await gate.reply()
    await expect(more).toBeEnabled()
    await expect(more).toBeFocused()
    await expect(bar).toContainText('1 selecionada')
    await expect(page.getByRole('alert').filter({ hasText: 'Resposta de demonstração' })).toBeVisible()
    expect(await snapshot(page)).toEqual(['Primeira', 'Segunda'])
    await duplicateSelection(page)
    await expect(bar).toBeHidden()
    await expect(item(page)).toBeFocused()
    await expect(page.getByText('1 tarefa duplicada', { exact: true })).toBeVisible()
    expect(await snapshot(page)).toEqual(['Primeira', 'Primeira', 'Segunda'])
  } finally {
    await closeApp(h)
  }
})

test('E129: a resposta atrasada não dispensa uma nova seleção igual nem desfaz uma gravação posterior', async () => {
  const h = await launchApp(fixture())
  try {
    const { page } = h
    const gate = await hold(h, page, IPC.taskBulk)
    await item(page).press('x')
    await duplicateSelection(page)
    await gate.request()
    await gate.release()
    // Perform the intercepted action and a second real write before delivery.
    const reply = await page.evaluate(async () => {
      const api = (window as unknown as { rea: DesktopApi }).rea
      const first = await api.tasks.bulk({ action: 'duplicate', ids: ['x'] })
      if (!first.ok) throw new Error(first.error)
      const next = await api.tasks.create({ content: 'Outra gravação' })
      if (!next.ok) throw new Error(next.error)
      return first
    })
    await page.keyboard.press('Escape')
    const bar = batchBar(page)
    await expect(bar).toBeHidden()
    await item(page).press('x')
    await expect(bar).toContainText('1 selecionada')
    await gate.reply(reply)
    const notice = page.getByRole('status').filter({ hasText: '1 tarefa duplicada' })
    await expect(notice).toBeVisible()
    await expect(bar).toContainText('1 selecionada')
    await expect(item(page)).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(bar).toBeHidden()
    await notice.getByRole('button', { name: /^Desfazer:/ }).click()
    await expect(page.getByText(/^Outra alteração veio depois/)).toBeVisible()
    const tasks = await snapshot(page)
    expect(tasks).toContain('Outra gravação')
    expect(tasks.filter(name => name === 'Primeira')).toHaveLength(2)
  } finally {
    await closeApp(h)
  }
})

test('E129: uma resposta anterior ao desfazer não ressuscita a cópia na lista', async () => {
  const h = await launchApp(fixture())
  try {
    const { page } = h
    const gate = await hold(h, page, IPC.taskBulk)
    await item(page).press('x')
    await duplicateSelection(page)
    await gate.request()
    await gate.release()
    const reply = await page.evaluate(async () => {
      const result = await (window as unknown as { rea: DesktopApi }).rea.tasks.bulk({ action: 'duplicate', ids: ['x'] })
      if (!result.ok) throw new Error(result.error)
      return result
    })
    expect(await snapshot(page)).toEqual(['Primeira', 'Primeira', 'Segunda'])
    await page.keyboard.press('Escape')
    await page.keyboard.press('Control+z')
    await expect.poll(() => snapshot(page)).toEqual(['Primeira', 'Segunda'])
    await expect(page.getByText(/Duplicar tarefa/, { exact: false }).first()).toBeVisible()
    await gate.reply(reply)
    await expect(page.getByRole('status').filter({ hasText: '1 tarefa duplicada' })).toBeVisible()
    await expect(batchBar(page)).toBeHidden()
    const list = page.locator('main [data-task-id] [data-row-focus]')
    await expect(list).toHaveText([/Primeira/, /Segunda/])
    expect(await snapshot(page)).toEqual(['Primeira', 'Segunda'])
  } finally {
    await closeApp(h)
  }
})

test('E129: Arquivar devolve as linhas removidas e um desfazer funcional pelo mesmo menu', async () => {
  const h = await launchApp(fixture())
  try {
    const { page } = h
    await item(page).press('x')
    await button(batchBar(page), 'Mais ações').click()
    await page.getByRole('menuitem', { name: 'Arquivar', exact: true }).click()
    await expect.poll(() => snapshot(page)).toEqual(['Segunda'])
    await expect(item(page)).toHaveCount(0)
    await expect(item(page, 'y')).toBeFocused()
    await expect(batchBar(page)).toBeHidden()
    await expect(page.getByRole('alert')).toHaveCount(0)
    const notice = page.getByRole('status').filter({ hasText: '1 tarefa arquivada' })
    await notice.getByRole('button', { name: /^Desfazer:/ }).click()
    await expect(item(page)).toBeVisible()
    expect(await snapshot(page)).toEqual(['Primeira', 'Segunda'])
  } finally {
    await closeApp(h)
  }
})

test('E129: uma posição antiga não apaga a edição da tarefa vizinha enquanto a resposta de Duplicar está retida', async () => {
  const profile = createProfile()
  const file = join(profile, 'empate.json')
  writeFileSync(file, new BackupBuilder().setting('language', 'pt-BR')
    .task('x', 'Primeira', { child_order: 1, created_at: '2026-01-01T10:00:00.000Z' })
    .task('y', 'Segunda', { child_order: 1, created_at: '2026-01-02T10:00:00.000Z' })
    .toJSON())
  runBackupImport(profile, file)
  const h = await launchApp(profile)
  try {
    const { page } = h
    const gate = await hold(h, page, IPC.taskBulk)
    await item(page).press('x')
    await duplicateSelection(page)
    await gate.request()
    await gate.release()
    const reply = await page.evaluate(async () => {
      const response = await (window as unknown as { rea: DesktopApi }).rea.tasks.bulk({ action: 'duplicate', ids: ['x'] })
      if (!response.ok) throw new Error(response.error)
      return response
    })
    expect(reply.data.tasks.find(t => t.id === 'y')).toMatchObject({ childOrder: 3, content: 'Segunda' })
    await page.keyboard.press('Escape')
    await expect(batchBar(page)).toBeHidden()
    await item(page, 'y').press('Control+e')
    const editor = page.locator('main [contenteditable="true"]').first()
    await editor.fill('Segunda revisada')
    await editor.press('Enter')
    await expect(item(page, 'y')).toContainText('Segunda revisada')
    await gate.reply(reply)
    await expect(page.getByRole('status').filter({ hasText: '1 tarefa duplicada' })).toBeVisible()
    const saved = await snapshot(page)
    expect(saved).toEqual(['Primeira', 'Primeira', 'Segunda revisada'])
    await expect(page.locator('main [data-task-id] [data-row-focus]')).toHaveText(saved, { timeout: 1800 })
  } finally {
    await closeApp(h)
  }
})

test('E129: o aviso de Arquivar fica ligado à gravação original e não há ação para um lote inalterado', async () => {
  const h = await launchApp(fixture())
  try {
    const { page } = h
    const gate = await hold(h, page, IPC.taskBulk)
    await item(page).press('x')
    await button(batchBar(page), 'Mais ações').click()
    await page.getByRole('menuitem', { name: 'Arquivar', exact: true }).click()
    await gate.request()
    await gate.release()
    const { reply, steps } = await page.evaluate(async () => {
      const api = (window as unknown as { rea: DesktopApi }).rea
      const archive = () => api.tasks.bulk({ action: 'archive', ids: ['x'] })
      const first = await archive()
      const status = await api.history.status()
      const next = await api.tasks.create({ content: 'Escrita posterior' })
      const empty = await archive()
      if (!first.ok || !status.ok || !next.ok || !empty.ok) throw new Error('Falha na preparação')
      return { reply: first, steps: [status.data.undoSeq, empty.data.count, empty.data.undoSeq] }
    })
    await gate.reply(reply)
    const notice = page.getByRole('status').filter({ hasText: '1 tarefa arquivada' })
    await notice.getByRole('button', { name: /^Desfazer:/ }).click()
    await expect(page.getByText(/^Outra alteração veio depois/)).toBeVisible({ timeout: 1800 })
    expect(await snapshot(page)).toEqual(['Segunda', 'Escrita posterior'])
    expect(reply.data.undoSeq).toEqual(steps[0])
    expect(steps.slice(1)).toEqual([0, null])
  } finally {
    await closeApp(h)
  }
})

async function openDragBoard(fill = 0) {
  const profile = createProfile()
  const data = new BackupBuilder().setting('language', 'pt-BR').project('p', 'Painel local')
    .project('other', 'Segundo painel').section('other-section', 'other', 'Outra seção')
    .section('a', 'p', 'Seção A', { section_order: 1 })
    .section('b', 'p', 'Seção B', { section_order: 2 })
    .section('c', 'p', 'Seção C', { section_order: 3 })
  for (const [i, id] of ['A1', 'A2', 'C1', 'C2', 'C3'].entries()) {
    data.task(id, id, { project_id: 'p', section_id: id[0].toLowerCase(), child_order: i + 1 })
  }
  data.task('child', 'Filha', { project_id: 'p', section_id: 'a', child_order: 1, parent_id: 'A1' })
  for (let i = 1; i <= fill; i++) {
    data.task('B' + i, 'B' + i, { project_id: 'p', section_id: 'b', child_order: i })
  }
  const file = join(profile, 'painel.json')
  writeFileSync(file, data.toJSON())
  runBackupImport(profile, file)
  const h = await launchApp(profile)
  try {
    const { page } = h
    await page.setViewportSize({ width: 1440, height: 900 })
    await side(page).getByRole('button', { name: /^Painel local/ }).click()
    await setLayout(page, 'Painel')
    const card = (name: string) => page.getByRole('article', { name, exact: true })
    const column = (name: string) => page.getByRole('region', { name: 'Seção ' + name, exact: true })
    const overlay = page.locator('[data-board-overlay]')
    await expect(card('A1')).toBeVisible()
    const state = () => page.evaluate(async () => {
      const api = (window as unknown as { rea: DesktopApi }).rea
      const result = await api.bootstrap()
      const history = await api.history.status()
      if (!result.ok || !history.ok) throw new Error('Leitura do painel recusada')
      return {
        tasks: result.data.tasks.map(t => [t.id, t.parentId, t.sectionId, t.childOrder, t.dayOrder]),
        history: history.data
      }
    })
    const point = async (locator: Locator) => {
      const [x, y, w, h] = await box(locator)
      return [x + w / 2, y + h / 2] as const
    }
    const drag = async (name: string, x: number, y: number) => {
      await page.mouse.move(...await point(card(name)))
      await page.mouse.down()
      await page.mouse.move(x, y, { steps: 20 })
      await expect(overlay).toHaveCount(1)
    }
    return { h, page, card, column, overlay, state, point, drag }
  } catch (error) {
    await closeApp(h)
    throw error
  }
}

for (const where of ['no cabeçalho', 'entre colunas', 'na lateral', 'em Adicionar seção'] as const) {
  test('E130: soltar ' + where + ' não escolhe uma coluna próxima', async () => {
    const { h, page, column, overlay, state, point, drag } = await openDragBoard()
    try {
      await page.evaluate(async () => {
        const api = (window as unknown as { rea: DesktopApi }).rea
        const res = await api.tasks.create({ content: 'Reserva para refazer' })
        if (!res.ok) throw new Error(res.error)
        const undo = await api.history.undo()
        if (!undo.ok) throw new Error(undo.error)
      })
      const initial = await state()
      expect(initial.history.canRedo).toBe(true)
      if (where === 'em Adicionar seção') await page.setViewportSize({ width: 1920, height: 900 })
      const [x, y] = await box(column('B'))
      const [toX, toY] =
        where === 'no cabeçalho' ? await point(page.locator('main h1')) :
        where === 'na lateral' ? [105, y + 50] :
        where === 'em Adicionar seção' ? await point(button(page.locator('[data-board]'), 'Adicionar seção')) :
        [x - 4, y + 64]
      expect(await page.evaluate(([x, y]) =>
        !!document.elementFromPoint(x, y)?.closest('[data-board-column]'), [toX, toY])).toBe(false)
      await drag('A1', ...await point(column('B')))
      await expect(column('B')).toHaveClass(/columnDragOver/)
      await page.mouse.move(toX, toY, { steps: 8 })
      await expect.soft(page.locator('[data-board-column][class*="columnDragOver"]')).toHaveCount(0, { timeout: 1400 })
      await page.mouse.up()
      await expect(overlay).toHaveCount(0)
      expect(await state()).toEqual(initial)
    } finally {
      await closeApp(h)
    }
  })
}

test('E130: área livre sob a coluna vazia ainda aceita o cartão e sua subtarefa', async () => {
  const { h, page, card, column, overlay, state, drag } = await openDragBoard()
  try {
    const initial = await state()
    const [x, y, width, height] = await box(column('B'))
    const target = [x + width / 2, y + height + 220]
    expect(await page.evaluate(([x, y]) =>
      !!document.elementFromPoint(x, y)?.closest('[data-board]'), target)).toBe(true)
    await drag('A1', target[0], target[1])
    await expect(column('B')).toHaveClass(/columnDragOver/)
    await page.mouse.up()
    await expect(overlay).toHaveCount(0)
    await expect(column('B').getByRole('article', { name: 'A1' })).toBeVisible()
    expect((await state()).tasks).toContainEqual(['child', 'A1', 'b', 1, null])
    await card('A1').press('Control+z')
    await expect(column('A').getByRole('article')).toHaveCount(2)
    expect((await state()).tasks).toEqual(initial.tasks)
  } finally {
    await closeApp(h)
  }
})

test('E130: soltar pelo teclado na coluna vazia mantém o foco para o próximo comando', async () => {
  const { h, page, card, column, state } = await openDragBoard()
  try {
    await button(column('C'), 'Recolher a coluna Seção C').click()
    await pickUpOnBoard(page, card('A1'))
    await page.keyboard.press('ArrowRight')
    await expect(page.locator('[aria-live]').filter({ hasText: 'A1 está sobre Seção B' })).toBeAttached()
    await page.keyboard.press('Space')
    await expect(column('B').getByRole('article', { name: 'A1' })).toBeVisible()
    await expect(card('A1')).toBeFocused({ timeout: 1900 })
    await expect(button(column('C'), 'Expandir a coluna Seção C')).toBeVisible()
    expect((await state()).tasks).toContainEqual(['child', 'A1', 'b', 1, null])
    await page.keyboard.press('Shift+F10')
    const menu = page.getByRole('menu', { name: 'Ações da tarefa' })
    await expect(menu).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(card('A1')).toBeFocused()
    await page.keyboard.press('x')
    await expect(batchBar(page)).toContainText('1 selecionada')
    await page.keyboard.press(',')
    await expect(batchBar(page).getByRole('button', { name: 'Data', exact: true })).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(card('A1')).toBeFocused()
  } finally {
    await closeApp(h)
  }
})

test('E130: Esc devolve o cartão após passar por uma coluna vazia e outra ocupada', async () => {
  const { h, page, card, overlay, state } = await openDragBoard()
  try {
    const initial = await state()
    await pickUpOnBoard(page, card('A1'))
    for (const destination of ['Seção B', 'C1']) {
      await page.keyboard.press('ArrowRight')
      await expect(page.locator('[aria-live]').filter({ hasText: 'A1 está sobre ' + destination })).toBeAttached()
    }
    await page.keyboard.press('Escape')
    await expect(overlay).toHaveCount(0)
    await expect(card('A1')).toBeFocused()
    expect(await state()).toEqual(initial)
  } finally {
    await closeApp(h)
  }
})

test('E130: a resposta de mover não rouba o foco de um menu aberto em outro cartão', async () => {
  const { h, page, card, column } = await openDragBoard()
  try {
    const pending = await hold(h, page, IPC.taskMove)
    await pickUpOnBoard(page, card('A1'))
    await page.keyboard.press('ArrowRight')
    await expect(column('B')).toHaveClass(/columnDragOver/)
    await page.keyboard.press('Space')
    await pending.request()
    await pending.release()
    const response = await page.evaluate(() =>
      (window as unknown as { rea: DesktopApi }).rea.tasks.move({
        ids: ['A1'], projectId: 'p', sectionId: 'b', parentId: null
      }))
    expect(response.ok).toBe(true)
    await card('A2').press('Shift+F10')
    const menu = page.getByRole('menu', { name: 'Ações da tarefa' })
    await expect(menu).toBeVisible()
    const active = menu.getByRole('menuitem').first()
    await expect(active).toBeFocused()
    await pending.reply(response)
    await expect(column('B').getByRole('article', { name: 'A1' })).toBeVisible()
    await expect(active).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(card('A2')).toBeFocused()
  } finally {
    await closeApp(h)
  }
})

test('E130: recusar a mudança devolve o foco ao cartão e preserva o histórico', async () => {
  const { h, page, card, column, state } = await openDragBoard()
  try {
    const pending = await hold(h, page, IPC.taskMove)
    const initial = await state()
    await pickUpOnBoard(page, card('A1'))
    await page.keyboard.press('ArrowRight')
    await expect(column('B')).toHaveClass(/columnDragOver/)
    await page.keyboard.press('Enter')
    await pending.request()
    await pending.reply()
    await expect(page.getByRole('alert').filter({ hasText: 'Resposta de demonstração' })).toBeVisible()
    await expect(card('A1')).toBeFocused()
    expect(await state()).toEqual(initial)
  } finally {
    await closeApp(h)
  }
})

test('E130: o foco revela o 51º cartão no destino e mantém a terceira coluna recolhida', async () => {
  const { h, page, card, column, state } = await openDragBoard(50)
  try {
    for (const name of ['C', 'B']) {
      await button(column(name), 'Recolher a coluna Seção ' + name).click()
      await expect(column(name).getByRole('article')).toHaveCount(0)
    }
    await pickUpOnBoard(page, card('A1'))
    await page.keyboard.press('ArrowRight')
    await expect(column('B')).toHaveClass(/columnDragOver/)
    await page.keyboard.press('Space')
    await expect.poll(async () => (await state()).tasks).toContainEqual(['A1', null, 'b', 51, null])
    await expect(card('A1')).toBeFocused({ timeout: 2000 })
    await expect(card('A1')).toBeInViewport({ ratio: 0.9 })
    await expect(column('B').getByRole('article')).toHaveCount(51)
    await expect(button(column('C'), 'Expandir a coluna Seção C')).toBeVisible()
  } finally {
    await closeApp(h)
  }
})

for (const covered of [true, false]) {
  test('E130: cartão recortado pelo topo, ponto ' + (covered ? 'encoberto' : 'visível'), async () => {
    const { h, page, column, card, state, drag } = await openDragBoard(26)
    try {
      const board = page.locator('main [data-board]')
      await page.setViewportSize({ width: 1160, height: 650 })
      await board.evaluate(el => { el.scrollLeft = 170 })
      const coords = await card('B1').evaluate(el => {
        const scroll = el.parentElement!.closest('section')!
        const viewport = [...scroll.querySelectorAll('div')].find(div =>
          div.contains(el) && getComputedStyle(div).overflowY === 'auto')!
        viewport.scrollTop = 22
        const card = el.getBoundingClientRect()
        return [card.x + card.width / 2, viewport.getBoundingClientRect().top]
      })
      const [x, top] = coords
      const y = top + (covered ? -12 : 16)
      expect(await page.evaluate(([x, y]) =>
        document.elementFromPoint(x, y)?.closest('[data-board-card]')?.getAttribute('data-task-focus') ?? null, [x, y]))
        .toBe(covered ? null : 'B1')
      await drag('A1', x, y)
      await expect(column('B')).toHaveClass(/columnDragOver/)
      await page.mouse.up()
      await expect(column('B').getByRole('article', { name: 'A1' })).toBeVisible()
      const ids = (await state()).tasks.filter(item => item[2] === 'b' && !item[1]).map(item => item[0])
      expect(ids).toHaveLength(27)
      expect(ids.indexOf('A1')).toBe(covered ? 26 : 0)
    } finally {
      await closeApp(h)
    }
  })
}

test('E130: soltar abaixo do último cartão da própria coluna muda só a ordem do projeto', async () => {
  const { h, page, column, state, drag, overlay } = await openDragBoard()
  try {
    const initial = await state()
    const [x, y, width, height] = await box(column('A'))
    await drag('A1', x + width / 2, y + height + 45)
    await expect(column('A')).toHaveClass(/columnDragOver/)
    await page.mouse.up()
    await expect(overlay).toHaveCount(0)
    await expect(column('A').getByRole('article')).toContainText(['A2', 'A1'], { timeout: 1900 })
    const { tasks } = await state()
    expect(tasks).toContainEqual(['A1', null, 'a', 3, null])
    expect(tasks).toContainEqual(['child', 'A1', 'a', 1, null])
    await page.keyboard.press('Control+z')
    await expect.poll(async () => (await state()).tasks).toEqual(initial.tasks)
  } finally {
    await closeApp(h)
  }
})

test('E130: cada seta alcança a coluna vizinha mesmo após duas colunas recolhidas', async () => {
  const { h, page, card, column, state } = await openDragBoard(2)
  try {
    for (const name of ['C', 'B']) {
      await button(column(name), 'Recolher a coluna Seção ' + name).click()
      await expect(button(column(name), 'Expandir a coluna Seção ' + name)).toBeVisible()
    }
    const initial = await state()
    await pickUpOnBoard(page, card('A1'))
    for (const [direction, destination] of [
      ['ArrowRight', 'Seção B'], ['ArrowRight', 'Seção C'], ['ArrowLeft', 'Seção B'], ['ArrowLeft', 'A1']
    ]) {
      await page.keyboard.press(direction)
      const live = page.locator('[aria-live]').filter({ hasText: 'A1 está sobre' })
      await expect(live).toHaveText('A1 está sobre ' + destination + '.', { timeout: 1700 })
    }
    await page.keyboard.press('Escape')
    await expect(card('A1')).toBeFocused()
    expect(await state()).toEqual(initial)
  } finally {
    await closeApp(h)
  }
})

test('E130: uma seta vertical não pula um cartão alto nem o troca por sua coluna', async () => {
  const { h, page, card, column, state } = await openDragBoard()
  try {
    const initial = await state()
    await pickUpOnBoard(page, card('A2'))
    await page.keyboard.press('ArrowUp')
    const live = page.locator('[aria-live]').filter({ hasText: 'A2 está sobre' })
    await expect(live).toContainText('A2 está sobre A1', { timeout: 1700 })
    await page.keyboard.press('Space')
    await expect(column('A').getByRole('article')).toContainText(['A2', 'A1'])
    await expect(card('A2')).toBeFocused()
    await page.keyboard.press('Control+z')
    await expect.poll(async () => (await state()).tasks).toEqual(initial.tasks)
  } finally {
    await closeApp(h)
  }
})

test('E130: trocar de projeto durante o arraste cancela o cartão antes de soltar', async () => {
  const { h, page, card, state, overlay } = await openDragBoard()
  try {
    const another = side(page).getByRole('button', { name: /^Segundo painel/ })
    await another.click()
    await setLayout(page, 'Painel')
    await side(page).getByRole('button', { name: /^Painel local/ }).click()
    await expect(card('A1')).toBeVisible()
    const initial = await state()
    await pickUpOnBoard(page, card('A1'))
    await page.keyboard.press('ArrowLeft')
    await expect(page.locator('[data-board-column]').first()).toHaveClass(/columnDragOver/)
    await another.click()
    await expect(page.getByRole('region', { name: 'Outra seção' })).toBeVisible()
    await expect.soft(overlay).toHaveCount(0, { timeout: 1200 })
    await page.getByRole('heading', { level: 1, name: 'Segundo painel' }).click()
    await page.keyboard.press('Space')
    await page.keyboard.press('q')
    await expect(q(page)).toBeVisible({ timeout: 2000 })
    await page.keyboard.press('Escape')
    const owners = await page.evaluate(async () => {
      const result = await (window as unknown as { rea: DesktopApi }).rea.bootstrap()
      if (!result.ok) throw new Error(result.error)
      return result.data.tasks.filter(t => ['A1', 'child'].includes(t.id)).map(t => t.projectId)
    })
    expect(owners).toEqual(['p', 'p'])
    expect(await state()).toEqual(initial)
  } finally {
    await closeApp(h)
  }
})

async function releaseWithoutPaint(target: Locator) {
  // Both events reach the sensor before the next frame.
  await target.evaluate(el => {
    const { x, y, width, height } = el.getBoundingClientRect()
    for (const type of ['pointermove', 'pointerup']) {
      el.dispatchEvent(new PointerEvent(type, {
        pointerId: 1, pointerType: 'mouse', bubbles: true, isPrimary: true, buttons: type === 'pointermove' ? 1 : 0,
        clientX: x + width / 2, clientY: y + height / 2
      }))
    }
  })
}

test('E130: soltar fora no mesmo instante do último movimento não usa o destino anterior', async () => {
  const { h, page, drag, point, column, state, overlay } = await openDragBoard()
  try {
    const initial = await state()
    await drag('A1', ...await point(column('B')))
    await expect(column('B')).toHaveClass(/columnDragOver/)
    await releaseWithoutPaint(page.locator('main h1'))
    await expect(overlay).toHaveCount(0)
    await page.mouse.up()
    expect(await state()).toEqual(initial)
    await expect(page.locator('[aria-live]').filter({ hasText: 'A1 solto' }))
      .toHaveText('A1 solto.', { timeout: 1800 })
  } finally {
    await closeApp(h)
  }
})

test('E130: soltar na barra horizontal do quadro não grava uma mudança de seção', async () => {
  const { h, page, drag, column, state, overlay } = await openDragBoard()
  try {
    await page.setViewportSize({ width: 1110, height: 640 })
    const board = page.locator('main [data-board]')
    const y = await board.evaluate(el => {
      el.scrollLeft = 190
      return el.getBoundingClientRect().top + el.clientHeight + 2
    })
    const [x, , width] = await box(column('B'))
    const point = x + width / 2
    expect(await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.hasAttribute('data-board'), [point, y])).toBe(true)
    const initial = await state()
    await drag('A1', point, y)
    await expect.soft(column('B')).not.toHaveClass(/columnDragOver/, { timeout: 1300 })
    await page.mouse.up()
    await expect(overlay).toHaveCount(0)
    expect(await state()).toEqual(initial)
  } finally {
    await closeApp(h)
  }
})

test('E130: ir até uma coluna vazia e voltar preserva a posição da segunda linha', async () => {
  const { h, page, card, state } = await openDragBoard()
  try {
    const initial = await state()
    await pickUpOnBoard(page, card('A2'))
    await page.keyboard.press('ArrowRight')
    const live = page.locator('[aria-live]').filter({ hasText: 'A2 está sobre' })
    await expect(live).toContainText('Seção B')
    await page.keyboard.press('ArrowLeft')
    await expect.soft(live).toHaveText('A2 está sobre A2.', { timeout: 1500 })
    await page.keyboard.press('Space')
    await expect(page.locator('[data-board-overlay]')).toHaveCount(0)
    expect(await state()).toEqual(initial)
    await expect(card('A2')).toBeFocused()
  } finally {
    await closeApp(h)
  }
})

test('E130: a posição e o anúncio da soltura rápida valem para o último cartão apontado', async () => {
  const { h, page, drag, point, column, card, state, overlay } = await openDragBoard()
  try {
    await page.setViewportSize({ width: 1920, height: 900 })
    await drag('A1', ...await point(column('B')))
    await expect(column('B')).toHaveClass(/columnDragOver/)
    await releaseWithoutPaint(card('C1'))
    await expect(overlay).toHaveCount(0)
    await page.mouse.up()
    await expect(column('C').getByRole('article')).toContainText(['A1', 'C1', 'C2', 'C3'])
    expect((await state()).tasks).toContainEqual(['child', 'A1', 'c', 1, null])
    await expect(page.locator('[aria-live]').filter({ hasText: 'A1 solto' }))
      .toHaveText('A1 solto sobre C1.', { timeout: 1800 })
  } finally {
    await closeApp(h)
  }
})

test('E130: soltar na barra vertical de uma coluna também preserva a seção e o histórico', async () => {
  const { h, page, drag, column, state, overlay } = await openDragBoard(26)
  try {
    await page.setViewportSize({ width: 1920, height: 650 })
    const thumb = await column('B').locator('[data-board-cards]').evaluate(el => {
      const rect = el.getBoundingClientRect()
      const x = rect.left + el.clientLeft + el.clientWidth + 2
      const y = rect.top + rect.height / 2
      return { x, y, scrolls: el.scrollHeight > el.clientHeight, hit: document.elementFromPoint(x, y) === el }
    })
    expect(thumb).toMatchObject({ scrolls: true, hit: true })
    const initial = await state()
    await drag('A1', thumb.x, thumb.y)
    await nextPaint(page)
    expect(await column('B').locator('[data-board-cards]').evaluate((el, { x, y }) =>
      document.elementFromPoint(x, y) === el, thumb)).toBe(true)
    await expect.soft(column('B')).not.toHaveClass(/columnDragOver/, { timeout: 1200 })
    await page.mouse.up()
    await expect(overlay).toHaveCount(0)
    expect(await state()).toEqual(initial)
  } finally {
    await closeApp(h)
  }
})

for (const scheme of ['light', 'dark'] as const) {
  test('E131: linha final da busca, opção ativa e acesso às concluídas em ' + scheme, async () => {
    const h = await launchApp(fixture())
    try {
      const { page } = h
      await page.setViewportSize({ width: 1440, height: 900 })
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' })
      await page.keyboard.press('Control+k')
      const panel = find(page)
      const input = panel.getByRole('combobox')
      const items = panel.getByRole('option')
      await input.fill('hoje')
      await expect(items).toHaveCount(2)
      await expect.poll(() => box(panel), { timeout: 1700 }).toEqual([395, 202, 650, scheme === 'light' ? 171 : 173])
      const last = items.last()
      await expect(last).toHaveAccessibleName('Buscar nas concluídas')
      await expect(panel.getByRole('group', { name: 'Ações' })).toBeAttached()
      expect((await box(last))[1]).toBe((await box(items.first()))[1] + 42)
      await expect(input).not.toHaveAttribute('aria-activedescendant')
      await input.press('ArrowDown')
      await input.press('ArrowDown')
      await expect(last).toHaveAttribute('aria-selected', 'true')
      await expect(input).toHaveAttribute('aria-activedescendant', (await last.getAttribute('id'))!)
      await input.press('Enter')
      await expect(items).toHaveCount(0)
      await expect(panel.getByRole('status')).toContainText('Nenhum resultado')
      await expect(input).toBeFocused()
      await button(panel, 'Limpar a busca').click()
      await input.fill('Primeira')
      await expect(items.first()).toHaveAccessibleName(/Primeira/)
      await input.press('Enter')
      await expect(details(page)).toBeVisible()
    } finally {
      await closeApp(h)
    }
  })
}

test('E131: prefixos localizados usam o mesmo mecanismo do filtro e o erro mantém a edição', async () => {
  const h = await launchApp(fixture())
  try {
    const { page } = h
    await page.keyboard.press('Control+k')
    const panel = find(page)
    const input = panel.getByRole('combobox')
    const save = panel.getByRole('option', { name: /Salvar como filtro/ })
    const taskOption = panel.getByRole('group', { name: 'Tarefas', exact: true }).getByRole('option')
    for (const [query, task] of [['buscar: Primeira', 'Primeira'], ['SEARCH: segunda', 'Segunda']]) {
      await input.fill(query)
      await expect(taskOption).toHaveAccessibleName(new RegExp(task), { timeout: 1800 })
      await expect(save).toBeVisible()
    }
    await input.fill('(hoje &')
    await expect(input).toHaveAttribute('aria-invalid', 'true')
    await expect(panel.getByRole('status')).toContainText(/incompleta|Parêntese/)
    await expect(save).toHaveCount(0)
    await input.press('Enter')
    await expect(input).toHaveAttribute('aria-invalid', 'true', { timeout: 1500 })
    await input.fill('buscar: ' + 'a'.repeat(1017))
    await expect(panel.getByRole('status')).toContainText('1024')
    await expect(save).toHaveCount(0)
    await input.press('Enter')
    await expect(input).toHaveAttribute('aria-invalid', 'true')
    await input.fill('q: Primeira')
    await expect(input).not.toHaveAttribute('aria-invalid', 'true')
    await expect(taskOption).toHaveAccessibleName(/Primeira/)
    await input.press('Enter')
    await expect(details(page)).toBeVisible()
  } finally {
    await closeApp(h)
  }
})

const searchFilters = (page: Page) => page.evaluate(async () => {
  const state = await (window as unknown as { rea: DesktopApi }).rea.bootstrap()
  if (!state.ok) throw new Error(state.error)
  return state.data.filters.map(({ name, query }) => ({ name, query }))
})

test('E131: salvar uma consulta no limite preserva os 1024 caracteres sem dividir o nome', async () => {
  const h = await launchApp(fixture())
  try {
    const { page } = h
    await page.keyboard.press('Control+k')
    const panel = find(page)
    const name = 'buscar: ' + 'a'.repeat(191)
    const query = (name + '🗂️').padEnd(1019, 'b') + ' & p1'
    await panel.getByRole('combobox').fill(query)
    await panel.getByRole('option', { name: /Salvar como filtro/ }).click()
    await expect.poll(() => searchFilters(page), { timeout: 1900 }).toEqual([{ name, query }])
    await expect(panel).toHaveCount(0)
    await expect(page.getByRole('heading', { name, exact: true, level: 1 })).toBeVisible()
    await page.keyboard.press('Control+z')
    await expect.poll(() => searchFilters(page)).toEqual([])
  } finally {
    await closeApp(h)
  }
})

test('E131: o envio pendente não se repete e uma recusa preserva a consulta e o foco', async () => {
  const h = await launchApp(fixture())
  try {
    const { page } = h
    const gate = await hold(h, page, IPC.filterCreate)
    await page.keyboard.press('Control+k')
    const panel = find(page)
    const input = panel.getByRole('combobox')
    const save = panel.getByRole('option', { name: /Salvar como filtro/ })
    const query = '#Interações & p1'
    await input.fill(query)
    await save.click()
    await gate.request()
    await expect(input).toHaveJSProperty('readOnly', true, { timeout: 1800 })
    await input.press('Enter')
    await save.click()
    expect(await gate.count()).toBe(1)
    await gate.reply()
    await expect(input).toBeEditable()
    await expect(input).toHaveValue(query)
    await expect(input).toBeFocused()
    expect(await searchFilters(page)).toEqual([])
    await save.click()
    await expect(panel).toHaveCount(0)
    expect(await searchFilters(page)).toEqual([{ name: query, query }])
  } finally {
    await closeApp(h)
  }
})

test('E131: a resposta de uma busca fechada não navega sobre a nova', async () => {
  const h = await launchApp(fixture())
  try {
    const { page } = h
    const gate = await hold(h, page, IPC.filterCreate)
    const panel = find(page)
    const input = panel.getByRole('combobox')
    const query = '#Interações & p2'
    await page.keyboard.press('Control+k')
    await input.fill(query)
    await panel.getByRole('option', { name: /Salvar como filtro/ }).click()
    await gate.request()
    if (await input.isVisible()) await input.press('Escape')
    await expect(panel).toHaveCount(0)
    await page.keyboard.press('Control+k')
    await input.fill('Segunda')
    await gate.release()
    const created = await page.evaluate(async text =>
      (window as unknown as { rea: DesktopApi }).rea.filters.create({ name: text, query: text }), query)
    expect(created.ok).toBe(true)
    await gate.reply(created)
    await nextPaint(page)
    await expect(input).toHaveValue('Segunda')
    await expect(input).toBeFocused()
    await expect(page.getByRole('heading', { level: 1, name: query })).toHaveCount(0)
    await input.press('Escape')
    await button(side(page), 'Filtros e Etiquetas').click()
    await expect(page.getByRole('main').getByRole('button', { name: query, exact: true })).toHaveCount(1)
  } finally {
    await closeApp(h)
  }
})

test('E131: busca destaca o título sem separar a letra do acento', async () => {
  const profile = createProfile()
  const file = join(profile, 'acentos.json')
  const text = 'Comprar cafe\u0301 e leite'
  writeFileSync(file, new BackupBuilder().setting('language', 'pt-BR').task('t', text).toJSON())
  runBackupImport(profile, file)
  const h = await launchApp(profile)
  try {
    const { page } = h
    await page.keyboard.press('Control+k')
    const panel = find(page)
    await panel.getByRole('combobox').fill('CAFE')
    const option = panel.getByRole('option').first()
    await expect(option).toContainText(text)
    await expect(option.locator('strong')).toHaveText('cafe\u0301', { timeout: 1500 })
    await expect(option).toContainText(text)
  } finally {
    await closeApp(h)
  }
})

test('E131: a leitura de comentários aceita só texto livre dentro do limite', async () => {
  const h = await launchApp(fixture())
  try {
    const { page } = h
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.keyboard.press('Control+k')
    const input = find(page).getByRole('combobox')
    await expect(input).toBeFocused()
    const probe = await hold(h, page, IPC.searchComments)
    await page.clock.install()
    for (const query of ['#Interações & p2', 'q: teste', 'b'.repeat(201)]) {
      await input.fill(query)
      await page.clock.runFor(320)
      expect(await probe.count()).toBe(0)
    }
    await input.fill('a'.repeat(200))
    await page.clock.runFor(320)
    await probe.request()
    await probe.reply({ ok: true, data: [] })
    const completed = await hold(h, page, IPC.searchComments)
    await find(page).getByRole('option', { name: 'Buscar nas concluídas' }).click()
    await input.fill('Conferência')
    await page.clock.runFor(320)
    expect(await completed.count()).toBe(0)
    await completed.reply({ ok: true, data: [] })
  } finally {
    await closeApp(h)
  }
})

test('E131: uma leitura tardia da outra janela mantém a busca salva e o filtro acessível', async () => {
  const h = await launchApp(fixture())
  try {
    const { page, app } = h
    const opened = app.waitForEvent('window')
    await page.keyboard.press('Control+Shift+N')
    const other = await opened
    await expect(other.getByRole('main')).toBeVisible()
    await page.bringToFront()
    const old = await page.evaluate(() => (window as unknown as { rea: DesktopApi }).rea.bootstrap())
    const gate = await hold(h, page, IPC.bootstrap)
    await other.evaluate(async () => {
      const result = await (window as unknown as { rea: DesktopApi }).rea.tasks.create({ content: 'Outra janela' })
      if (!result.ok) throw new Error(result.error)
    })
    await gate.request()
    await gate.release()
    const query = '#Interações & p1'
    await page.keyboard.press('Control+k')
    await find(page).getByRole('combobox').fill(query)
    await find(page).getByRole('option', { name: /Salvar como filtro/ }).click()
    const heading = page.getByRole('heading', { name: query, level: 1, exact: true })
    await expect(heading).toBeVisible()
    await gate.reply(old)
    await nextPaint(page)
    await expect(heading).toBeVisible({ timeout: 1500 })
    await button(side(page), 'Filtros e Etiquetas').click()
    await expect(button(page.getByRole('main'), query)).toHaveCount(1)
    expect(await searchFilters(page)).toEqual([{ query, name: query }])
  } finally {
    await closeApp(h)
  }
})

for (const failures of [0, 1, 2]) {
  test('E131: a criação desfeita não reaparece com falhas de leitura (' + failures + ')', async () => {
    const h = await launchApp(fixture())
    try {
      const { page } = h
      const gate = await hold(h, page, IPC.filterCreate)
      const query = '#Interações & p1'
      await page.keyboard.press('Control+k')
      const input = find(page).getByRole('combobox')
      await input.fill(query)
      await find(page).getByRole('option', { name: /Salvar como filtro/ }).click()
      await gate.request()
      await gate.release()
      const created = await page.evaluate(async text => {
        const api = (window as unknown as { rea: DesktopApi }).rea
        const result = await api.filters.create({ name: text, query: text })
        if (!result.ok) throw new Error(result.error)
        const undone = await api.history.undo()
        if (!undone.ok || !undone.data.performed) throw new Error('Falhou ao desfazer')
        return result
      }, query)
      const first = failures > 0 ? await hold(h, page, IPC.bootstrap) : null
      await gate.reply(created)
      if (first) {
        await first.request()
        await first.release()
        const second = failures > 1 ? await hold(h, page, IPC.bootstrap) : null
        await first.reply()
        if (second) {
          await second.request()
          await second.reply()
        }
      }
      if (failures < 2) {
        await expect(input).toBeEditable({ timeout: 1800 })
        await expect(input).toBeFocused()
        await expect(input).toHaveValue(query)
        await input.press('Escape')
      }
      await expect(find(page)).toHaveCount(0)
      await expect(page.getByRole('heading', { name: query, exact: true, level: 1 })).toHaveCount(0)
      await button(side(page), 'Filtros e Etiquetas').click()
      await expect(button(page.getByRole('main'), query)).toHaveCount(0)
      expect(await searchFilters(page)).toEqual([])
    } finally {
      await closeApp(h)
    }
  })
}

test('E131: um pedido por link substitui a busca pendente mesmo sem Escape', async () => {
  const profile = fixture()
  const h = await launchApp(profile)
  try {
    const { page } = h
    const gate = await hold(h, page, IPC.filterCreate)
    const query = '#Interações & p1'
    const input = find(page).getByRole('combobox')
    await page.keyboard.press('Control+k')
    await input.fill(query)
    await find(page).getByRole('option', { name: /Salvar como filtro/ }).click()
    await gate.request()
    runCliStatus(profile, ['reado://search?query=Segunda'])
    await expect(input).toHaveValue('Segunda', { timeout: 2600 })
    await gate.release()
    const created = await page.evaluate(async text =>
      (window as unknown as { rea: DesktopApi }).rea.filters.create({ name: text, query: text }), query)
    expect(created.ok).toBe(true)
    await gate.reply(created)
    await nextPaint(page)
    await expect(input).toHaveValue('Segunda')
    await expect(input).toBeFocused()
    await expect(input).toBeEditable()
    await expect(find(page).getByRole('group', { name: 'Tarefas', exact: true })).toContainText('Segunda')
    await input.press('Escape')
    await expect(find(page)).toHaveCount(0)
    await button(side(page), 'Filtros e Etiquetas').click()
    await expect(button(page.getByRole('main'), query)).toHaveCount(1)
  } finally {
    await closeApp(h)
  }
})

test('E131: Enter no mesmo quadro não troca uma consulta inválida nem grava sem seleção', async () => {
  const h = await launchApp(fixture())
  try {
    const { page } = h
    await page.keyboard.press('Control+k')
    const panel = find(page)
    const input = panel.getByRole('combobox')
    const query = '#Interações & p1'
    await input.fill('Primeira')
    await expect(panel.getByRole('group', { name: 'Tarefas', exact: true })).toBeVisible()
    await input.evaluate(field => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(field, '(hoje &')
      field.dispatchEvent(new Event('input', { bubbles: true }))
      // Simulate the Enter following the change before the deferred list catches up.
      queueMicrotask(() => field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })))
    })
    await nextPaint(page)
    await expect(input).toHaveAttribute('aria-invalid', 'true', { timeout: 1600 })
    await input.fill('q:')
    await expect(input).not.toHaveAttribute('aria-invalid', 'true')
    const save = panel.getByRole('option', { name: /Salvar como filtro/ })
    await expect(save).toHaveCount(0)
    await input.fill(query)
    await expect(save).toBeVisible()
    await input.press('Enter')
    await nextPaint(page)
    await expect(input).toBeEditable()
    expect(await searchFilters(page)).toEqual([])
    await input.press('ArrowDown')
    await expect(save).toHaveAttribute('aria-selected', 'true')
    await input.press('Enter')
    await expect(panel).toHaveCount(0)
    expect(await searchFilters(page)).toEqual([{ query, name: query }])
  } finally {
    await closeApp(h)
  }
})

test('E131: a busca destaca o emoji com a variação de tom inteira', async () => {
  const profile = createProfile()
  const file = join(profile, 'emoji.json')
  writeFileSync(file, new BackupBuilder().setting('language', 'pt-BR').task('t', 'Aprovar 👍🏽').toJSON())
  runBackupImport(profile, file)
  const h = await launchApp(profile)
  try {
    const { page } = h
    await page.keyboard.press('Control+k')
    await find(page).getByRole('combobox').fill('👍')
    const option = find(page).getByRole('group', { name: 'Tarefas', exact: true }).getByRole('option')
    await expect(option.locator('strong')).toHaveText('👍🏽', { timeout: 1500 })
  } finally {
    await closeApp(h)
  }
})

test('E131: duas leituras recusadas não autorizam navegar pela lista anterior ao desfazer', async () => {
  const h = await launchApp(fixture())
  try {
    const { page } = h
    await button(side(page), 'Filtros e Etiquetas').click()
    const title = page.getByRole('heading', { name: 'Filtros e Etiquetas', level: 1, exact: true })
    await expect(title).toBeVisible()
    const gate = await hold(h, page, IPC.filterCreate)
    const query = '#Interações & p1'
    const main = page.locator('main')
    const refresh = () => page.evaluate(async () => {
      const saved = await (window as unknown as { rea: DesktopApi }).rea.settings.update({ patch: { timeFormat: '24' } })
      if (!saved.ok) throw new Error(saved.error)
    })
    await page.keyboard.press('Control+k')
    const input = find(page).getByRole('combobox')
    await input.fill(query)
    await find(page).getByRole('option', { name: /Salvar como filtro/ }).click()
    await gate.request()
    await gate.release()
    const created = await page.evaluate(async text =>
      (window as unknown as { rea: DesktopApi }).rea.filters.create({ name: text, query: text }), query)
    expect(created.ok).toBe(true)
    await refresh()
    await expect(main.getByText(query, { exact: true }).first()).toBeAttached()
    await page.evaluate(async () => {
      const undone = await (window as unknown as { rea: DesktopApi }).rea.history.undo()
      if (!undone.ok || !undone.data.performed || undone.data.action !== 'filter.create') throw new Error('Falhou ao desfazer o filtro')
    })
    const first = await hold(h, page, IPC.bootstrap)
    await gate.reply(created)
    await first.request()
    await first.release()
    const second = await hold(h, page, IPC.bootstrap)
    await first.reply()
    await second.request()
    await second.reply()
    await expect(find(page)).toHaveCount(0)
    await expect(title).toBeVisible({ timeout: 1800 })
    await refresh()
    await expect(button(main, query)).toHaveCount(0)
    await expect(title).toBeVisible()
    expect(await searchFilters(page)).toEqual([])
  } finally {
    await closeApp(h)
  }
})

test('E132: as estatísticas do perfil não substituem as conclusões mais recentes da outra janela', async () => {
  const h = await launchApp(fixture())
  try {
    const { page, app } = h
    const opened = app.waitForEvent('window')
    await page.keyboard.press('Control+Shift+N')
    const other = await opened
    await expect(other.getByRole('main')).toBeVisible()
    await page.bringToFront()
    const old = await page.evaluate(() => (window as unknown as { rea: DesktopApi }).rea.productivity.stats())
    const gate = await hold(h, page, IPC.productivityStats)
    await side(page).getByRole('button', { name: /ReaDo/ }).first().click()
    await gate.request()
    await gate.release()
    await page.keyboard.press('Escape')
    await other.evaluate(async () => {
      const result = await (window as unknown as { rea: DesktopApi }).rea.tasks.toggle({ id: 'x', completed: true })
      if (!result.ok) throw new Error(result.error)
    })
    await expect(item(page)).toHaveCount(0)
    await openProductivity(page)
    const first = dialog(page, 'Produtividade').locator('[data-bar] b').first()
    await expect(first).toHaveText('1')
    await gate.reply(old)
    await nextPaint(page)
    await expect(first).toHaveText('1', { timeout: 1800 })
    await other.evaluate(async () => {
      const result = await (window as unknown as { rea: DesktopApi }).rea.history.undo()
      if (!result.ok || !result.data.performed) throw new Error('Falhou ao desfazer')
    })
    await expect(first).toHaveText('0')
  } finally {
    await closeApp(h)
  }
})

test('E132: a comemoração tardia nunca desfaz a tarefa de outra janela', async () => {
  const h = await launchApp(fixture())
  try {
    const { page, app } = h
    const opened = app.waitForEvent('window')
    await page.keyboard.press('Control+Shift+N')
    const other = await opened
    await expect(other.getByRole('main')).toBeVisible()
    await page.bringToFront()
    const gate = await hold(h, page, IPC.productivityStats)
    await page.locator('main [data-task-id="x"]').getByRole('button', { name: 'Concluir tarefa' }).click()
    await gate.request()
    await gate.release()
    const stats = await page.evaluate(() => (window as unknown as { rea: DesktopApi }).rea.productivity.stats())
    await other.evaluate(async () => {
      const result = await (window as unknown as { rea: DesktopApi }).rea.tasks.create({ content: 'Mais recente' })
      if (!result.ok) throw new Error(result.error)
    })
    await expect(page.getByText('Mais recente', { exact: true })).toBeVisible()
    await gate.reply(stats)
    const notice = page.getByRole('status').filter({ hasText: 'Tarefa concluída' })
    await notice.getByRole('button', { name: /^Desfazer:/ }).click()
    await expect.poll(() => snapshot(page), { timeout: 1700 }).toContain('Mais recente')
    await expect(page.getByText(/^Outra alteração veio depois/)).toBeVisible({ timeout: 1700 })
    await expect(item(page)).toHaveCount(0)
    const unchanged = await page.evaluate(() => (window as unknown as { rea: DesktopApi }).rea.tasks.toggle({ id: 'x', completed: true }))
    expect(unchanged).toMatchObject({ ok: true, data: { undoSeq: null } })
    expect(await snapshot(page)).toContain('Mais recente')
  } finally {
    await closeApp(h)
  }
})

test('E133: mover para a própria Entrada não oferece desfazer a criação anterior', async () => {
  const h = await launchApp(fixture())
  try {
    const { page } = h
    await page.keyboard.press('q')
    await title(q(page)).fill('Fica na Entrada')
    await page.keyboard.press('Enter')
    await expect(q(page)).toBeHidden()
    const created = page.locator('main [data-row-focus]').filter({ hasText: 'Fica na Entrada' })
    await expect(created).toHaveCount(1)
    const history = () => page.evaluate(async () => {
      const result = await (window as unknown as { rea: DesktopApi }).rea.history.status()
      if (!result.ok) throw new Error(result.error)
      return result.data
    })
    const before = await history()
    expect(before.canUndo).toBe(true)
    await created.press('x')
    await button(batchBar(page), 'Mover para…').click()
    const move = dialog(page, 'Mover tarefas')
    await expect(move.getByRole('combobox')).toHaveValue('')
    await button(move, 'Mover').click()
    await expect(batchBar(page)).toBeHidden()
    expect(await history()).toEqual(before)
    // A retrying absence check would also pass after the toast timed out.
    await page.evaluate(() => new Promise<void>(resolve =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
    ))
    expect(await page.getByRole('status').filter({ hasText: 'tarefas atualizadas' }).count()).toBe(0)
    await expect(created).toBeVisible()
    await page.keyboard.press('Control+z')
    await expect(created).toHaveCount(0)
    await page.keyboard.press('Control+Shift+z')
    await expect(created).toHaveCount(1)
  } finally {
    await closeApp(h)
  }
})

for (const action of ['move', 'complete'] as const) {
  test('E133: resposta tardia do lote preserva a gravação seguinte em ' + action, async () => {
    const h = await launchApp(fixture())
    try {
      const { page } = h
      const gate = await hold(h, page, IPC.taskBulk)
      await item(page).press('x')
      if (action === 'move') {
        await button(batchBar(page), 'Mover para…').click()
        const move = dialog(page, 'Mover tarefas')
        await move.getByRole('combobox').selectOption('p')
        await button(move, 'Mover').click()
      } else {
        await button(batchBar(page), 'Mais ações').click()
        await page.getByRole('menuitem', { name: 'Concluir', exact: true }).click()
      }
      await gate.request()
      await gate.release()
      const { reply, seq, repeat } = await page.evaluate(async action => {
        const api = (window as unknown as { rea: DesktopApi }).rea
        const write = () => api.tasks.bulk(action === 'move'
          ? { action, ids: ['x'], projectId: 'p', sectionId: null }
          : { action, ids: ['x'], completed: true })
        const reply = await write()
        const status = await api.history.status()
        const next = await api.tasks.create({ content: 'Outra gravação' })
        const same = await write()
        if (!reply.ok || !status.ok || !next.ok || !same.ok) throw new Error('Preparação do lote falhou')
        return { reply, seq: status.data.undoSeq, repeat: same.data.undoSeq }
      }, action)
      await gate.reply(reply)
      const notice = page.getByRole('status').filter({ hasText: '1 tarefa atualizada' })
      await notice.getByRole('button', { name: /^Desfazer:/ }).click()
      expect(await snapshot(page)).toContain('Outra gravação')
      await expect(page.getByText(/^Outra alteração veio depois/)).toBeVisible()
      expect(seq).not.toBeNull()
      expect(reply.data.undoSeq).toBe(seq)
      expect(repeat).toBeNull()
    } finally {
      await closeApp(h)
    }
  })
}

test('E134: a bandeja mantém o fechamento normal e libera a saída da atualização', async () => {
  const h = await launchApp()
  try {
    // Only exercise the notification. No download or installer is invoked.
    const main = await h.app.browserWindow(h.page)
    await main.evaluate(win => win.close())
    await expect.poll(() => main.evaluate(win => [win.isDestroyed(), win.isVisible()])).toEqual([false, false])
    await main.evaluate(win => win.show())
    await expect.poll(() => main.evaluate(win => win.isVisible())).toBe(true)
    await h.app.evaluate(({ autoUpdater }) => autoUpdater.emit('before-quit-for-update'))
    await main.evaluate(win => win.close())
    await expect.poll(() => h.page.isClosed(), { timeout: 2500 }).toBe(true)
  } finally {
    await closeApp(h)
  }
})

test('E134: as duas janelas acompanham o download e aguardam um único pedido de instalação', async () => {
  const h = await launchApp(fixture())
  try {
    const { page, app } = h
    // Use the provider already loaded by the packaged main process. Never
    // allow network requests or a real installation in this scenario.
    await app.evaluate(({ app }) => {
      const req = process.getBuiltinModule('module').createRequire(app.getAppPath() + '/out/main/index.js')
      const updater = req('electron-updater').autoUpdater
      if (updater.autoInstallOnAppQuit !== false || !updater.listenerCount('download-progress')) {
        throw new Error('O atualizador do aplicativo não está pronto')
      }
      const info = { version: '0.99.0' }
      updater.checkForUpdates = async () => {
        updater.emit('update-available', info)
        return { isUpdateAvailable: true, updateInfo: info }
      }
      updater.downloadUpdate = async () => {
        updater.emit('update-downloaded', info)
        return ['exemplo']
      }
      updater.quitAndInstall = () => { updater.emit('error', new Error('Demonstração local')) }
    })

    const opened = app.waitForEvent('window')
    await item(page).click({ button: 'right' })
    await page.getByRole('menuitem', { name: 'Abrir em nova janela' }).click()
    const other = await opened
    await expect(dialog(other, 'Detalhes da tarefa')).toBeVisible()
    await other.keyboard.press('Escape')
    const first = await openPreferences(page, 'Atualizações')
    const second = await openPreferences(other, 'Atualizações')
    await button(first, 'Verificar agora').click()
    await button(first, 'Baixar atualização').click()
    await expect(button(first, 'Instalar e reiniciar')).toBeVisible()
    await expect(button(second, 'Instalar e reiniciar')).toBeVisible()
    for (const settings of [first, second]) await expect(button(settings, 'Verificar agora')).toBeDisabled()
    await button(second, 'Instalar e reiniciar').click()
    for (const settings of [first, second]) {
      await expect(settings.getByRole('status')).toContainText('Não foi possível instalar a atualização')
      await expect(settings).not.toContainText('Demonstração local')
      await expect(button(settings, 'Instalar e reiniciar')).toHaveCount(0)
      await expect(button(settings, 'Verificar agora')).toBeEnabled()
    }
  } finally {
    await closeApp(h)
  }
})

test('E134: respostas antigas não substituem a notificação de um pacote pronto', async () => {
  const h = await launchApp(fixture())
  try {
    const { page, app } = h
    const initial = await hold(h, page, IPC.updatesStatus)
    const check = await hold(h, page, IPC.updatesCheck)
    // The profile menu also reads the running version. Open settings directly.
    await page.keyboard.press('Control+,')
    const settings = dialog(page, 'Configurações')
    await button(settings.getByRole('navigation'), 'Atualizações').click()
    await initial.request()
    await button(settings, 'Verificar agora').click()
    await check.request()
    const main = await app.browserWindow(page)
    const ready = {
      state: 'downloaded', currentVersion: '0.1.0', availableVersion: '0.2.0',
      percent: 100, message: 'Pacote de teste pronto.'
    }
    await main.evaluate((target, input) => {
      target.webContents.send(input.event, input.status)
    }, { event: EVENTS.updateStatus, status: ready })
    const install = button(settings, 'Instalar e reiniciar')
    await expect(install).toBeVisible()
    const old = { ok: true, data: { ...ready, state: 'idle', percent: null, message: null } }
    await initial.reply(old)
    await check.reply(old)
    // Another round trip to main and two paint cycles let both handlers run.
    await page.evaluate(async () => {
      const { rea } = window as unknown as { rea: DesktopApi }
      await rea.updates.status()
      await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
    })
    await expect(install).toBeVisible()
    await expect(button(settings, 'Verificar agora')).toBeDisabled()
  } finally {
    await closeApp(h)
  }
})

test('E134: uma falha de verificação não expõe a mensagem interna na interface nem no log', async () => {
  const h = await launchApp(fixture())
  try {
    const { page, app } = h
    const marker = 'origem-sintetica-do-provedor'
    await app.evaluate(({ app }, text) => {
      const req = process.getBuiltinModule('module').createRequire(app.getAppPath() + '/out/main/index.js')
      const updater = req('electron-updater').autoUpdater
      if (updater.autoInstallOnAppQuit !== false || !updater.listenerCount('download-progress')) {
        throw new Error('O atualizador do aplicativo não está pronto')
      }
      updater.checkForUpdates = async () => {
        const error = new Error(text)
        updater.emit('error', error)
        throw error
      }
    }, marker)
    const settings = await openPreferences(page, 'Atualizações')
    await button(settings, 'Verificar agora').click()
    const log = () => readFileSync(join(h.profile, 'logs', 'main.log'), 'utf8')
    await expect.poll(() => log().includes(marker) || log().includes('[updates] checkFailed')).toBe(true)
    expect(log().includes(marker)).toBe(false)
    await expect(settings.getByRole('status')).toContainText('Não foi possível verificar atualizações')
    await expect(settings).not.toContainText(marker)
    await expect(button(settings, 'Verificar agora')).toBeEnabled()
  } finally {
    await closeApp(h)
  }
})

test('E135: do Q à busca, às cópias e à reabertura do pacote sem rede', async () => {
  const profile = fixture()
  let h = await launchApp(profile)
  try {
    const expected = JSON.parse(readFileSync('package.json', 'utf8')).version
    const version = await h.app.evaluate(({ app }) => [app.isPackaged, app.getVersion()])
    expect(version).toEqual([true, expected])
    const { page } = h
    await page.context().setOffline(true)
    await expect.poll(() => page.evaluate(() => navigator.onLine)).toBe(false)
    await page.keyboard.press('q')
    const name = 'Conferência offline'
    await title(q(page)).fill(name)
    await page.keyboard.press('Enter')
    await expect(q(page)).toHaveCount(0)
    const task = page.locator('main [data-task-id]').filter({ hasText: name })
    await expect(task).toHaveCount(1)
    await page.keyboard.press('Control+k')
    const field = find(page).getByRole('combobox')
    await field.fill('conferencia offline')
    await expect(find(page).getByRole('option').filter({ hasText: name })).toHaveCount(1)
    await field.press('Enter')
    await expect(details(page)).toBeVisible()
    await expect(details(page)).toContainText(name)
    await page.keyboard.press('Escape')
    await expect(details(page)).toBeHidden()
    await task.locator('[data-row-focus]').press('x')
    await item(page).press('x')
    await expect(batchBar(page)).toContainText('2 selecionadas')
    await duplicateSelection(page)
    await expect(batchBar(page)).toBeHidden()
    const copied = ['Primeira', 'Primeira', 'Segunda', name, name].sort()
    await expect.poll(async () => (await snapshot(page)).sort()).toEqual(copied)
    await page.keyboard.press('Control+z')
    await expect.poll(async () => (await snapshot(page)).sort()).toEqual(['Primeira', 'Segunda', name].sort())
    await page.keyboard.press('Control+Shift+z')
    await expect.poll(async () => (await snapshot(page)).sort()).toEqual(copied)
    const rows = (source: Page) => source.evaluate(async () => {
      const result = await (window as unknown as { rea: DesktopApi }).rea.bootstrap()
      if (!result.ok) throw new Error(result.error)
      return result.data.tasks.map(({ id, content, parentId, childOrder }) => ({ id, content, parentId, childOrder }))
    })
    const saved = await rows(page)
    expect(new Set(saved.map(task => task.id)).size).toBe(5)
    await closeApp(h, true)
    h = await launchApp(profile)
    await h.page.context().setOffline(true)
    await h.page.reload()
    await expect(h.page.locator('main')).toBeVisible()
    expect(await h.page.evaluate(() => navigator.onLine)).toBe(false)
    expect(await rows(h.page)).toEqual(saved)
    // A reload starts on Today. The undated copies are in the Inbox.
    await expect(h.page.getByRole('main').getByRole('heading', { level: 1 })).toContainText('Hoje')
    await side(h.page).getByRole('button', { name: /^Entrada/ }).click()
    await expect(h.page.locator('main [data-task-id]').filter({ hasText: name })).toHaveCount(2)
    await h.page.keyboard.press('Control+z')
    await expect.poll(async () => (await snapshot(h.page)).sort()).toEqual(['Primeira', 'Segunda', name].sort())
  } finally {
    await closeApp(h)
  }
})

test('E139: mensagem iniciada enquanto se salva o título participa da confirmação de saída', async () => {
  const h = await launchApp(fixture())
  try {
    const { page } = h
    const panel = details(page)
    await item(page).click()
    const gate = await hold(h, page, IPC.taskUpdate)
    const title = panel.getByRole('textbox', { name: 'Conteúdo da tarefa' })
    await title.fill('Primeira revista')
    await button(panel, 'Próxima tarefa').click()
    await gate.request()
    await button(panel, 'Comentar').click()
    const field = panel.getByRole('textbox', { name: 'Adicionar comentário' })
    await field.fill('Nova mensagem em edição')
    await gate.release()
    const reply = await page.evaluate(async () => {
      const api = (window as unknown as { rea: DesktopApi }).rea
      return api.tasks.update({ id: 'x', content: 'Primeira revista' })
    })
    expect(reply.ok).toBe(true)
    await gate.reply(reply)
    const alert = page.getByRole('alertdialog', { name: 'Descartar o comentário?' })
    await expect(alert).toBeVisible({ timeout: 1900 })
    await button(alert, 'Cancelar').click()
    await expect(title).toHaveText('Primeira revista')
    await expect(field).toBeFocused()
    await expect(field).toHaveText('Nova mensagem em edição')
    await page.keyboard.press('Enter')
    await expect(panel.locator('article').filter({ hasText: 'Nova mensagem em edição' })).toHaveCount(1)
    expect(await gate.count()).toBe(1)
    await button(panel, 'Próxima tarefa').click()
    await expect(title).toHaveText('Segunda')
    await expect(panel).not.toContainText('Nova mensagem em edição')
  } finally {
    await closeApp(h)
  }
})

test('E139: confirmar o primeiro rascunho enquanto se salva o título não descarta a mensagem seguinte', async () => {
  const h = await launchApp(fixture())
  try {
    const { page } = h
    const panel = details(page)
    await item(page).click()
    const gate = await hold(h, page, IPC.taskUpdate)
    const title = panel.getByRole('textbox', { name: 'Conteúdo da tarefa' })
    await title.fill('Título alterado')
    await button(panel, 'Comentar').click()
    await gate.request()
    const field = panel.getByRole('textbox', { name: 'Adicionar comentário' })
    await field.fill('Tentativa anterior')
    await button(panel, 'Próxima tarefa').click()
    const alert = page.getByRole('alertdialog', { name: 'Descartar o comentário?' })
    await button(alert, 'Descartar').click()
    await expect(alert).toHaveCount(0)
    await field.fill('Mensagem durante a espera')
    await gate.release()
    const reply = await page.evaluate(async () => (window as unknown as { rea: DesktopApi }).rea.tasks.update({
      id: 'x', content: 'Título alterado'
    }))
    expect(reply.ok).toBe(true)
    await gate.reply(reply)
    await expect(alert).toBeVisible({ timeout: 1750 })
    await page.keyboard.press('Escape')
    await expect(field).toBeFocused()
    await expect(field).toHaveText('Mensagem durante a espera')
    await expect(title).toHaveText('Título alterado')
    expect(await gate.count()).toBe(1)
  } finally {
    await closeApp(h)
  }
})

test('E139: durante o salvamento do título Esc não simula cancelar o que já foi enviado', async () => {
  const h = await launchApp(fixture())
  try {
    const { page } = h
    const panel = details(page)
    await item(page).click()
    const gate = await hold(h, page, IPC.taskUpdate)
    const title = panel.getByRole('textbox', { name: 'Conteúdo da tarefa' })
    await title.fill('Mudança enviada')
    await title.press('Enter')
    await gate.request()
    await page.keyboard.press('Escape')
    await expect(title).toHaveText('Mudança enviada', { timeout: 1500 })
    await expect(button(panel, 'Cancelar')).toBeDisabled()
    await expect(button(panel, 'Salvar')).toBeDisabled()
    await title.press('End')
    await page.keyboard.insertText(' antes da resposta')
    await gate.reply()
    await expect(button(panel, 'Cancelar')).toBeEnabled()
    await expect(title).toBeFocused()
    await expect(title).toHaveText('Mudança enviada antes da resposta')
    expect(await gate.count()).toBe(1)
    await button(panel, 'Cancelar').click()
    await expect(title).toHaveText('Primeira')
  } finally {
    await closeApp(h)
  }
})

for (const action of ['clique', 'teclado', 'continuar a edição', 'voltar ao editor', 'comentar', 'falha'] as const) {
  test('E139b: foco após Salvar com resposta pendente e ' + action, async () => {
    const h = await launchApp(fixture())
    try {
      const { page } = h
      const panel = details(page)
      await item(page).click()
      const gate = await hold(h, page, IPC.taskUpdate)
      const title = panel.getByRole('textbox', { name: 'Conteúdo da tarefa' })
      const note = panel.getByRole('textbox', { name: 'Descrição da tarefa' })
      const confirm = button(panel, 'Salvar')
      const comment = panel.getByRole('textbox', { name: 'Adicionar comentário' })
      await title.fill('Texto revisto')
      await title.press('Tab')
      await note.fill('Descrição pronta')
      if (action === 'teclado') await confirm.press('Space')
      else await confirm.click()
      await gate.request()
      await expect(confirm).toBeDisabled()
      // Wait past the frame in which disabling the focused button can
      // trigger a blur without relatedTarget before the reply arrives.
      await page.evaluate(() => new Promise<void>(resolve => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
      }))
      await expect(confirm).toBeFocused({ timeout: 1300 })
      await page.keyboard.press('Space')
      const continuing = action === 'continuar a edição' || action === 'voltar ao editor'
      if (continuing) {
        if (action === 'voltar ao editor') await button(panel, 'Comentar').focus()
        await note.fill('Ainda escrevendo')
      } else if (action === 'comentar') {
        await button(panel, 'Comentar').click()
        await comment.fill('Novo comentário')
      }
      expect(await gate.count()).toBe(1)
      if (action === 'falha') {
        await gate.reply()
        await expect(confirm).toBeEnabled()
        await expect(title).toBeFocused()
        await expect(note).toHaveText('Descrição pronta')
        expect(await snapshot(page)).toEqual(['Primeira', 'Segunda'])
        await confirm.click()
      } else {
        const patch = await gate.input()
        expect(patch).toMatchObject({
          id: 'x', content: 'Texto revisto', description: 'Descrição pronta',
          expected: { content: 'Primeira', description: '' }
        })
        await gate.release()
        const response = await page.evaluate(data => {
          const api = (window as unknown as { rea: DesktopApi }).rea
          return api.tasks.update(data as Parameters<DesktopApi['tasks']['update']>[0])
        }, patch)
        expect(response.ok).toBe(true)
        await gate.reply(response)
      }
      if (continuing) {
        await expect(confirm).toBeEnabled()
        await expect(note).toBeFocused()
        await expect(note).toHaveText('Ainda escrevendo')
        const saved = await page.evaluate(async () => {
          const state = await (window as unknown as { rea: DesktopApi }).rea.bootstrap()
          if (!state.ok) throw new Error(state.error)
          return state.data.tasks.find(task => task.id === 'x')?.description
        })
        expect(saved).toBe('Descrição pronta')
        await button(panel, 'Cancelar').click()
      } else if (action === 'comentar') {
        await expect(confirm).toHaveCount(0)
        await expect(comment).toBeFocused()
        await expect(comment).toHaveText('Novo comentário')
        await comment.press('Control+a')
        await comment.press('Backspace')
        await comment.press('Escape')
      } else {
        await expect(confirm).toHaveCount(0)
        await expect(title).toBeFocused({ timeout: 1800 })
      }
      await expect(title).toHaveText('Texto revisto')
      await expect(panel.getByText('Descrição pronta', { exact: true })).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(panel).toHaveCount(0)
      await page.keyboard.press('z')
      await expect.poll(() => snapshot(page)).toEqual(['Primeira', 'Segunda'])
      expect(await gate.count()).toBe(1)
    } finally {
      await closeApp(h)
    }
  })
}

for (const before of [false, true]) {
  test('E139b: nova descrição digitada ' + (before ? 'antes' : 'depois') + ' do pedido de navegação', async () => {
    const h = await launchApp(fixture())
    try {
      const { page } = h
      await item(page).click()
      const panel = details(page)
      const title = panel.getByRole('textbox', { name: 'Conteúdo da tarefa' })
      const note = panel.getByRole('textbox', { name: 'Descrição da tarefa' })
      const save = button(panel, 'Salvar')
      const gate = await hold(h, page, IPC.taskUpdate)
      await title.fill('Primeira edição')
      await save.click()
      await gate.request()
      if (before) await note.fill('Edição seguinte')
      await button(panel, 'Próxima tarefa').click()
      if (!before) await note.fill('Edição seguinte')
      await expect(save).toBeDisabled()
      await gate.release()
      const reply = await page.evaluate(() => (window as unknown as { rea: DesktopApi }).rea.tasks.update({
        id: 'x', content: 'Primeira edição'
      }))
      expect(reply.ok).toBe(true)
      await gate.reply(reply)
      if (before) {
        await expect(title).toHaveText('Segunda', { timeout: 2000 })
      } else {
        await expect(save).toBeEnabled({ timeout: 2000 })
        await expect(note).toBeFocused({ timeout: 1200 })
        await expect(note).toHaveText('Edição seguinte')
        await expect(title).toHaveText('Primeira edição')
      }
      const task = await page.evaluate(async () => {
        const state = await (window as unknown as { rea: DesktopApi }).rea.bootstrap()
        if (!state.ok) throw new Error(state.error)
        return state.data.tasks.find(task => task.id === 'x')
      })
      expect(task).toMatchObject({ content: 'Primeira edição', description: before ? 'Edição seguinte' : '' })
    } finally {
      await closeApp(h)
    }
  })
}

for (const field of ['Descrição da tarefa', 'Adicionar comentário']) {
  test('E139b: erro tardio de Salvar não interrompe o campo ' + field, async () => {
    const h = await launchApp(fixture())
    try {
      const { page } = h
      await item(page).click()
      const panel = details(page)
      const title = panel.getByRole('textbox', { name: 'Conteúdo da tarefa' })
      const gate = await hold(h, page, IPC.taskUpdate)
      await title.fill('Pendente')
      await button(panel, 'Salvar').click()
      await gate.request()
      if (field === 'Adicionar comentário') await button(panel, 'Comentar').click()
      const current = panel.getByRole('textbox', { name: field })
      await current.fill('Outro')
      await current.press('End')
      await gate.reply()
      await expect(button(panel, 'Salvar')).toBeEnabled()
      await expect(current).toBeFocused({ timeout: 1300 })
      await page.keyboard.insertText(' texto')
      await expect(current).toHaveText('Outro texto')
      await expect(title).toHaveText('Pendente')
      expect(await snapshot(page)).toEqual(['Primeira', 'Segunda'])
    } finally {
      await closeApp(h)
    }
  })
}

test('E139b: a validação pendente de um título apagado não desvia a digitação no comentário', async () => {
  const h = await launchApp(fixture())
  try {
    const { page } = h
    await item(page).click()
    const panel = details(page)
    const title = panel.getByRole('textbox', { name: 'Conteúdo da tarefa' })
    const comment = panel.getByRole('textbox', { name: 'Adicionar comentário' })
    const gate = await hold(h, page, IPC.taskUpdate)
    await title.fill('Enviado')
    await button(panel, 'Salvar').click()
    await gate.request()
    await title.fill('')
    await button(panel, 'Comentar').click()
    await comment.fill('Começo')
    await comment.press('End')
    await gate.release()
    const reply = await page.evaluate(() => (window as unknown as { rea: DesktopApi }).rea.tasks.update({
      id: 'x', content: 'Enviado'
    }))
    expect(reply.ok).toBe(true)
    await gate.reply(reply)
    await expect(button(panel, 'Salvar')).not.toHaveAttribute('aria-disabled', 'true')
    await expect(comment).toBeFocused({ timeout: 1100 })
    await page.keyboard.insertText(' de texto')
    await expect(comment).toHaveText('Começo de texto')
    await expect(title).toHaveText('')
    await expect(button(panel, 'Salvar')).toBeDisabled()
    expect(await snapshot(page)).toEqual(['Enviado', 'Segunda'])
  } finally {
    await closeApp(h)
  }
})
