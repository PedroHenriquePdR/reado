import { expect, test, type Locator, type Page } from '@playwright/test'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { BackupBuilder } from '../src/shared/testing/backup-builder'
import { addTask, closeApp, createProfile, launchApp, openPreferences, renderedFonts, runBackupImport, setLayout, showExtraControls, todayInAppZone, type AppHandle } from './helpers'

// Only synthetic profiles. The reference consists of measurements, never account pixels.
const wide = { width: 1440, height: 900 }
const small = { width: 680, height: 480 }

async function sample(scheme: 'light' | 'dark' = 'light', timeFormat: '12' | '24' = '24') {
  const profile = createProfile()
  const file = join(profile, 'amostra.json')
  const data = new BackupBuilder().setting('language', 'pt-BR').setting('timeFormat', timeFormat)
    .project('p', 'Oficina')
    .section('s', 'p', 'Andamento')
  const date = todayInAppZone()
  const group = { project_id: 'p', section_id: 's', due_date: date }
  for (let i = 1; i <= 16; i++) data.task('a' + i, 'Planejamento local ' + i, { ...group, child_order: i })
  for (let depth = 1; depth <= 4; depth++) {
    data.task('d' + depth, 'Subtarefa em profundidade ' + depth + ' com uma descrição extensa para não caber na coluna', {
      ...group, parent_id: depth === 1 ? 'a2' : 'd' + (depth - 1)
    })
  }
  for (let i = 1; i <= 12; i++) data.task('b' + i, 'Atividade ' + i, { child_order: i, due_date: date })
  writeFileSync(file, data.toJSON())
  runBackupImport(profile, file)
  const h = await launchApp(profile)
  await h.page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' })
  await h.page.setViewportSize(wide)
  return h
}

// Electron can deliver the resize event a frame after the viewport changes.
// Wait for the actual sidebar layout, including under an open dialog.
async function resizeView(page: Page, size: { width: number; height: number }): Promise<void> {
  await page.setViewportSize(size)
  const left = size.width > 750 ? 280 : 0
  const region = page.locator('main[data-region="view"]')
  await expect.poll(async () => {
    const [x, , width] = await box(region)
    return [x, width]
  }).toEqual([left, size.width - left])
}

const side = (page: Page, name: RegExp) => page.getByRole('complementary').getByRole('button', { name }).first()
const task = (page: Page, id: string) => page.locator('[data-task-focus="' + id + '"], [data-task-id="' + id + '"] [data-row-focus]')
const button = (root: Locator | Page, name: string) => root.getByRole('button', { name, exact: true })
const toolbar = (page: Page) => page.getByRole('toolbar', { name: 'Ações em lote' })
const box = (item: Locator) => item.evaluate((el) => {
  const { x, y, width, height } = el.getBoundingClientRect()
  return [x, y, width, height].map(Math.round)
})

// A node can be in the viewport, enabled and focused yet covered by a sticky
// header, another row's button or the toolbar. Check pointer delivery too.
const reachable = (item: Locator) => item.evaluate((el) => {
  const { x, y, width, height } = el.getBoundingClientRect()
  return width > 0 && height > 0 && el.contains(document.elementFromPoint(x + width / 2, y + height / 2))
})

for (const width of [751, 680]) {
  for (const layout of ['Tabela', 'Painel'] as const) {
    test(`E122: os seletores de tarefa e subtarefa em ${layout} recebem o clique a ${width} px`, async () => {
      const h = await sample()
      try {
        const { page } = h
        await side(page, /^Oficina/).click()
        await setLayout(page, layout)
        await resizeView(page, { width, height: 480 })
        const first = task(page, 'a1')
        await first.press('x')
        const bar = toolbar(page)
        await expect(bar).toContainText('1 selecionada')
        const selected = button(page, 'Desmarcar tarefa')
        const second = button(page, 'Selecionar tarefa').first()
        expect(await reachable(selected)).toBe(true)
        const inside = (control: Locator) => control.evaluate(el => {
          const row = el.closest('li, tr, article')!.getBoundingClientRect()
          const bounds = el.getBoundingClientRect()
          return bounds.left >= row.left && bounds.top >= row.top && bounds.right <= row.right && bounds.bottom <= row.bottom
        })
        expect(await inside(selected)).toBe(true)
        expect(await inside(second)).toBe(true)
        expect(await reachable(second)).toBe(true)
        await second.click()
        await expect(bar).toContainText('2 selecionadas')
        await expect(task(page, 'a2')).toBeFocused()
        const child = task(page, 'd1')
        const childBox = button(child.locator(layout === 'Tabela' ? 'xpath=ancestor::tr' : 'xpath=ancestor::li[1]'), 'Selecionar tarefa')
        await child.evaluate(el => el.scrollIntoView({ block: 'center', inline: 'nearest' }))
        expect(await reachable(childBox)).toBe(true)
        expect(await inside(childBox)).toBe(true)
        await childBox.click()
        await expect(child).toBeFocused()
        await expect(bar).toContainText('3 selecionadas')
        await expect(page.getByRole('dialog')).toHaveCount(0)
        await page.keyboard.press('Escape')
        await expect(bar).toBeHidden()
        await expect(child).toBeFocused()
      } finally {
        await closeApp(h)
      }
    })
  }
}

test('E122: a Tabela reserva o título e a data até o quarto nível a 751 px', async () => {
  const h = await sample()
  try {
    const { page } = h
    await side(page, /^Oficina/).click()
    await setLayout(page, 'Tabela')
    await resizeView(page, { width: 751, height: 480 })
    for (const selecting of [false, true]) {
      if (selecting) await task(page, 'a1').press('x')
      let previous = (await box(task(page, 'a2')))[0]
      for (let i = 1; i <= 4; i++) {
        const title = task(page, 'd' + i)
        const row = page.locator('[data-table-task="d' + i + '"]')
        const [dateX] = await box(row.getByRole('cell').nth(1))
        const [x, , w] = await box(title)
        expect.soft(x, 'recuo no nível ' + i).toBeGreaterThan(previous)
        previous = x
        expect.soft(w, 'largura do título ' + i).toBeGreaterThanOrEqual(72)
        expect(x + w).toBeLessThanOrEqual(dateX)
        await title.evaluate(el => el.scrollIntoView({ block: 'center' }))
        expect.soft(await reachable(title)).toBe(true)
        if (i < 4) {
          const [toggleX, , toggleW] = await box(row.locator('[aria-expanded]'))
          expect.soft(toggleX + toggleW).toBeLessThanOrEqual(dateX)
        }
      }
    }
  } finally {
    await closeApp(h)
  }
})

for (const direction of ['cima', 'baixo']) {
  test('E122: Em breve deixa a tarefa sob foco visível ao navegar para ' + direction, async () => {
    const h = await sample()
    try {
      const { page } = h
      await side(page, /^Em breve/).click()
      await resizeView(page, small)
      const rows = page.locator('main [data-row-focus]')
      const days = page.getByRole('grid', { name: 'Dias da semana' })
      await rows.first().focus()
      for (let i = 0; i < 11; i++) await page.keyboard.press('ArrowDown')
      await expect(rows.nth(11)).toBeFocused()
      for (let i = 0; i < 9; i++) await page.keyboard.press('ArrowUp')
      const up = direction === 'cima'
      if (!up) {
        for (let i = 0; i < 8; i++) await page.keyboard.press('Shift+ArrowDown')
        await expect(toolbar(page)).toBeVisible()
      }
      const focused = rows.nth(up ? 2 : 10)
      await expect(focused).toBeFocused()
      await expect.poll(() => reachable(focused), { timeout: 2000 }).toBe(true)
      const [, y, , height] = await box(focused.locator('..'))
      const [, stripTop, , stripHeight] = await box(days)
      expect(y).toBeGreaterThanOrEqual(stripTop + stripHeight + 33)
      if (!up) expect(y + height).toBeLessThanOrEqual((await box(toolbar(page)))[1])
      await page.keyboard.press('Control+Home')
      await expect(rows.first()).toBeFocused()
      await expect.poll(() => reachable(rows.first())).toBe(true)
    } finally {
      await closeApp(h)
    }
  })
}

test('E122: a faixa dos sete dias e o cabeçalho acompanham a rolagem em Em breve', async () => {
  const h = await sample()
  try {
    const { page } = h
    await side(page, /^Em breve/).click()
    const days = page.getByRole('grid', { name: 'Dias da semana' })
    const nav = page.getByRole('group', { name: 'Navegar pelas semanas' })
    const today = page.locator('[data-group=today] > div').first()
    await expect(days.getByRole('button')).toHaveCount(7)
    expect(await box(days)).toEqual([453, 151, 800, 29])
    expect(await box(nav)).toEqual([1144, 107, 105, 32])
    expect(await box(today)).toEqual([437, 208, 832, 33])
    await resizeView(page, small)
    const first = days.getByRole('button').first()
    expect(await box(first)).toEqual([56, 151, 79, 28])
    await expect(first).toHaveCSS('border-radius', '6px')
    await expect(first).toHaveCSS('letter-spacing', '-0.15px')
    await page.locator('main [data-row-focus]').nth(8).evaluate(el => el.scrollIntoView({ block: 'start' }))
    await expect.poll(() => box(days)).toEqual([56, 56, 553, 29])
    await expect.poll(() => box(today)).toEqual([40, 85, 585, 33])
    const next = button(nav, 'Próxima semana')
    await expect.poll(() => reachable(next)).toBe(true)
    expect((await box(nav))[1]).toBeLessThan(56)
    await next.click()
    await expect(button(nav, 'Semana anterior')).toBeEnabled()
    await button(nav, 'Hoje').click()
    await expect.poll(() => reachable(page.locator('main [data-row-focus]').first())).toBe(true)
  } finally {
    await closeApp(h)
  }
})

for (const size of [wide, { width: 751, height: 480 }, small]) {
  test('E122: a barra de seleção segue a área útil e a vírgula foca Data a ' + size.width + ' px', async () => {
    const h = await sample()
    try {
      const { page } = h
      await resizeView(page, size)
      const item = task(page, 'b1')
      await item.press('x')
      const bar = toolbar(page)
      const [x, y, width, height] = await box(bar)
      const offset = size.width > 750 ? 280 : 0
      // The icon row, gaps and padding take 215px. A different system font
      // can widen the count beyond the 134px measured with Noto Sans.
      const clear = button(bar, 'Sair da seleção')
      const countWidth = (await box(clear))[2]
      expect(countWidth).toBeGreaterThanOrEqual(134)
      const expectedWidth = size.width === 1440 ? 650 : Math.max(350, 215 + countWidth)
      expect([y, width, height]).toEqual([size.height - 68, expectedWidth, 56])
      expect(width).toBeLessThanOrEqual(size.width - offset - 24)
      expect(Math.abs(x * 2 + width - size.width - offset)).toBeLessThanOrEqual(1)
      await expect(bar).toHaveCSS('background-color', 'rgb(40, 40, 40)')
      await expect(bar).toHaveCSS('border-radius', '10px')
      const names = ['Sair da seleção', 'Data', 'Mover para…', 'Etiquetas', 'Excluir', 'Mais ações']
      await expect(bar.getByRole('button')).toHaveCount(names.length)
      for (const [i, name] of names.entries()) {
        const action = button(bar, name)
        await expect(bar.getByRole('button').nth(i)).toHaveAccessibleName(name)
        expect((await box(action))[3]).toBe(32)
        expect(await reachable(action), name).toBe(true)
      }
      await page.keyboard.press(',')
      await expect(button(bar, 'Data')).toBeFocused()
      await page.keyboard.press('Escape')
      await expect(item).toBeFocused()
      await expect(bar).toBeHidden()
    } finally {
      await closeApp(h)
    }
  })
}

// Sample the final compositor output. Electron decodes Chromium's PNG in
// memory. Only small opaque RGB patches cross back, with no golden files.
type Patch = [x: number, y: number, width?: number, height?: number]
async function pixels(h: AppHandle, ...patches: Patch[]) {
  await h.page.evaluate(async () => {
    await document.fonts.ready
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  })
  const png = await h.page.screenshot({ scale: 'css', animations: 'disabled' })
  return h.app.evaluate(({ nativeImage }, { source, areas }) => {
    const image = nativeImage.createFromDataURL(source)
    const { width, height } = image.getSize()
    const bitmap = image.toBitmap()
    return areas.map(([x, y, w = 1, h = 1]) => {
      if (![x, y, w, h].every(Number.isInteger) || w <= 0 || h <= 0 || x < 0 || y < 0 || x + w > width || y + h > height) {
        throw new Error('Amostra inválida ou fora da janela')
      }
      const rgb: number[][] = []
      for (let row = y; row < y + h; row++) {
        for (let col = x; col < x + w; col++) {
          const pos = (row * width + col) * 4
          rgb.push([bitmap[pos + 2], bitmap[pos + 1], bitmap[pos]])
        }
      }
      return rgb
    })
  }, { source: 'data:image/png;base64,' + png.toString('base64'), areas: patches })
}

// Allow one level for channel rounding in translucent fills.
function color(actual: number[], expected: number[]): boolean {
  return actual.length === 3 && actual.every((channel, i) => Math.abs(channel - expected[i]) <= 1)
}

function solid(patch: number[][], expected: number[]): void {
  expect(patch.length, 'Amostra vazia').toBeGreaterThan(0)
  expect(patch.find(pixel => !color(pixel, expected)), 'cor esperada ' + expected.join(',')).toBeUndefined()
}

for (const scheme of ['light', 'dark'] as const) {
  const dark = scheme === 'dark'
  const base = dark ? [31, 31, 31] : [255, 255, 255]
  const selected = dark ? [42, 53, 67] : [233, 239, 249]
  const focus = dark ? [90, 155, 232] : [31, 96, 194]

  test('E122: cores pintadas da linha, do foco e da seleção em ' + scheme, async () => {
    const h = await sample(scheme)
    try {
      const { page } = h
      const one = task(page, 'b1')
      const two = task(page, 'b2')
      await two.press('ArrowUp')
      await expect(one).toBeFocused()
      const [x, y, width, height] = await box(one.locator('..'))
      const surface: Patch = [x + 250, y + 5, 5, 3]
      const left: Patch = [x - 8, y + 20, 1, 5]
      const right: Patch = [x + width + 7, y + 20, 1, 5]
      const [fill, ring, end, outside] = await pixels(h, surface, left, right, [x - 9, y + 20])
      solid(fill, dark ? [62, 62, 62] : [250, 250, 250])
      solid(ring, focus)
      solid(end, focus)
      solid(outside, base)
      await one.press('x')
      await expect(toolbar(page)).toBeVisible()
      const [active, border, corner, bar] = await pixels(h, surface, left, [x - 8, y], [543, 853, 3, 3])
      solid(active, selected)
      solid(border, focus)
      solid(corner, base)
      solid(bar, [40, 40, 40])
      await page.keyboard.press('ArrowDown')
      await expect(two).toBeFocused()
      const [unfocused, next] = await pixels(h, left, [x - 8, y + height + 20])
      solid(unfocused, selected)
      solid(next, focus)
      await resizeView(page, small)
      await expect(one).toBeInViewport()
      const [sx, sy] = await box(one.locator('..'))
      const [barX] = await box(toolbar(page))
      const [background, strip] = await pixels(h, [sx - 7, sy + 20], [barX + 4, 430])
      solid(background, selected)
      solid(strip, [40, 40, 40])
      await page.keyboard.press('Escape')
      await expect(toolbar(page)).toBeHidden()
      await expect(two).toBeFocused()
    } finally {
      await closeApp(h)
    }
  })

  test('E122: o Painel mantém borda, espaçamento, texto e sombra em ' + scheme, async () => {
    const h = await sample(scheme)
    try {
      const { page } = h
      await setLayout(page, 'Painel')
      const card = task(page, 'b1')
      const title = button(card, 'Atividade 1')
      const [x, y, w, height] = await box(card)
      expect([x, y, w]).toEqual([321, 190, 260])
      expect((await box(title)).slice(0, 3)).toEqual([x + 39, y + 11, 182])
      expect((await box(task(page, 'b2')))[1]).toBe(y + height + 10)
      await expect(card).toHaveCSS('border-radius', '12px')
      await expect(title).toHaveCSS('line-height', '19px')
      const [face, edge] = await pixels(h, [x + 4, y + 20, 3, 3], [x, y + 20, 1, 3])
      solid(face, dark ? [38, 38, 38] : base)
      solid(edge, dark ? [61, 61, 61] : [224, 224, 224])
      await card.hover()
      await expect(card).toHaveCSS('border-top-color', dark ? 'rgb(102, 102, 102)' : 'rgba(0, 0, 0, 0.2)')
      expect(await card.evaluate(el => getComputedStyle(el).boxShadow)).toContain(dark ? '0px 10px 20px' : '0px 2px 8px')
      await page.mouse.move(4, 4)
      await task(page, 'b2').press('ArrowUp')
      await card.press('x')
      await expect(toolbar(page)).toBeVisible()
      const [highlight, marker] = await pixels(h, [x + 6, y + 25], [x, y + 25])
      solid(highlight, selected)
      solid(marker, focus)
      await resizeView(page, small)
      await expect.poll(async () => (await box(card)).slice(0, 3)).toEqual([41, 190, 260])
      for (let i = 0; i < 11; i++) await page.keyboard.press('ArrowDown')
      const last = task(page, 'b12')
      await expect(last).toBeFocused()
      await expect.poll(() => reachable(last)).toBe(true)
      const [, top, , lastHeight] = await box(last)
      expect(top + lastHeight).toBeLessThanOrEqual((await box(toolbar(page)))[1])
    } finally {
      await closeApp(h)
    }
  })

  test('E122: dimensões, contraste e ícones pintados do Q em ' + scheme, async () => {
    const h = await sample(scheme)
    try {
      const { page } = h
      await page.keyboard.press('q')
      const dialog = page.getByRole('dialog', { name: 'Adicionar tarefa' })
      const field = dialog.getByRole('textbox', { name: 'Adicionar tarefa' })
      const plus = button(dialog, 'Ações da tarefa')
      const submit = button(dialog, 'Adicionar tarefa')
      await expect(field).toBeFocused()
      expect(await box(dialog)).toEqual([430, 117, 580, 66])
      expect(await box(field)).toEqual([483, 139, 430, 23])
      expect(await box(plus)).toEqual([447, 136, 28, 28])
      await expect(submit).toBeDisabled()
      const [icon, tile, disabled] = await pixels(h, [454, 143, 14, 14], [451, 143, 2, 3], [967, 140])
      await expect(plus).toHaveCSS('color', dark ? 'rgb(228, 228, 228)' : 'rgb(68, 68, 68)')
      solid(tile, dark ? [70, 70, 70] : [245, 245, 245])
      // The plus has a thin stroke, so even the center can be antialiased.
      expect(icon.filter(([r]) => dark ? r > 145 : r < 160).length).toBeGreaterThan(9)
      const red = dark ? [208, 67, 72] : [211, 51, 34]
      solid(disabled, red)
      await expect(field).toHaveCSS('letter-spacing', dark ? '0.091px' : 'normal')
      await plus.hover()
      const [hovered] = await pixels(h, [451, 143, 2, 3])
      solid(hovered, dark ? [91, 91, 91] : [237, 237, 237])
      await plus.click()
      const menu = page.getByRole('menu')
      await expect(menu).toBeVisible()
      expect((await box(menu))[2]).toBe(282)
      await page.keyboard.press('Escape')
      await expect(plus).toBeFocused()
      await field.fill('Material de estudo')
      await expect(submit).toBeEnabled()
      expect(await box(dialog)).toEqual([430, 117, 580, 97])
      expect(await box(field)).toEqual([447, 134, 546, 23])
      expect(await box(submit)).toEqual([961, 165, 32, 32])
      const [enabled, arrow] = await pixels(h, [967, 171], [969, 173, 16, 16])
      solid(enabled, red)
      expect(arrow.filter(c => color(c, [255, 255, 255])).length).toBeGreaterThan(6)
      await resizeView(page, small)
      await expect.poll(() => box(dialog)).toEqual([50, 62, 580, 97])
      await field.fill('')
      await expect(submit).toBeDisabled()
      expect(await box(dialog)).toEqual([50, 62, 580, 66])
      await field.press('Escape')
      await expect(dialog).toBeHidden()
    } finally {
      await closeApp(h)
    }
  })

  test('E122: fundos da busca, dos detalhes e das configurações em ' + scheme, async () => {
    const h = await sample(scheme)
    try {
      const { page } = h
      const check = async (dialog: Locator, expected: number[], size: typeof wide, dim = true): Promise<void> => {
        await expect.poll(() => box(dialog)).toEqual(expected)
        const [x, y, w] = expected
        const [surface, overlay] = await pixels(h, [x + w - 8, y + 20], [size.width - 30, 3])
        solid(surface, base)
        solid(overlay, !dim ? base : dark ? [19, 19, 19] : [153, 153, 153])
      }
      await page.keyboard.press('Control+k')
      const search = page.getByRole('dialog', { name: 'Buscar' })
      await check(search, [395, 202, 650, dark ? 452 : 450], wide, false)
      await resizeView(page, small)
      await check(search, [32, 93, 616, 355], small, false)
      await page.keyboard.press('Escape')
      await expect(search).toBeHidden()
      await task(page, 'b1').click()
      const detail = page.getByRole('dialog', { name: 'Detalhes da tarefa' })
      await check(detail, [32, 64, 616, 352], small)
      await resizeView(page, wide)
      await check(detail, [288, 64, 864, 772], wide)
      await page.keyboard.press('Escape')
      await expect(detail).toBeHidden()
      const prefs = await openPreferences(page)
      await check(prefs, [190, 64, 1060, 772], wide)
      await resizeView(page, small)
      await check(prefs, [32, 64, 616, 352], small)
    } finally {
      await closeApp(h)
    }
  })
}

test('E122: o sistema desenha os três pesos da fonte também no tema escuro', async () => {
  const h = await sample()
  try {
    const { page } = h
    const items: [Locator, number][] = [
      [task(page, 'b1').getByText('Atividade 1', { exact: true }), 400],
      [side(page, /^Adicionar tarefa/), 600],
      [page.getByRole('heading', { name: 'Entrada', level: 1 }).getByText('Entrada', { exact: true }), 700]
    ]
    for (const scheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme: scheme })
      await expect(page.locator('html')).toHaveAttribute('data-theme', scheme)
      for (const [item, weight] of items) {
        await expect(item).toHaveCSS('font-weight', String(weight))
        await item.evaluate(async (el, w) => {
          const ref = document.createElement('span')
          ref.id = 'font-reference'
          ref.textContent = el.textContent
          ref.style.cssText = 'position:fixed;top:0;left:0;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","Noto Sans",system-ui,sans-serif'
          ref.style.fontWeight = String(w)
          document.body.append(ref)
          await document.fonts.ready
        }, weight)
        const reference = page.locator('#font-reference')
        const expected = await renderedFonts(page, reference)
        expect(expected.length).toBeGreaterThan(0)
        expect(await renderedFonts(page, item)).toEqual(expected)
        // A different face must change the measured glyph provider.
        await reference.evaluate(el => { el.style.fontFamily = 'monospace' })
        expect(await renderedFonts(page, reference)).not.toEqual(expected)
        await reference.evaluate(el => el.remove())
      }
      await expect(items[0][0]).toHaveCSS('letter-spacing', scheme === 'dark' ? '0.091px' : 'normal')
    }
  } finally {
    await closeApp(h)
  }
})

test('E122: a captura percebe um ícone oculto na mesma caixa e um desvio de três pixels', async () => {
  const h = await sample()
  try {
    const { page } = h
    await page.keyboard.press('q')
    const plus = button(page.getByRole('dialog'), 'Ações da tarefa')
    const rect = await box(plus)
    const ink = async () => (await pixels(h, [454, 143, 14, 14]))[0].filter(([r]) => r < 160).length
    expect(await ink()).toBeGreaterThan(9)
    await plus.locator('svg').evaluate(el => { el.style.visibility = 'hidden' })
    expect(await box(plus)).toEqual(rect)
    expect(await ink()).toBe(0)
    await plus.evaluate(el => { el.style.transform = 'translateX(3px)' })
    expect((await box(plus))[0] - rect[0]).toBe(3)
    const [edge] = await pixels(h, [448, 150])
    solid(edge, [255, 255, 255])
  } finally {
    await closeApp(h)
  }
})

test('E122: os sete dias e as 24 horas do calendário coincidem em duas larguras', async () => {
  const h = await sample()
  try {
    const { page } = h
    await side(page, /^Em breve/).click()
    await setLayout(page, 'Calendário')
    const days = page.locator('[data-day]')
    const hours = page.locator('[data-hour-day]')
    await expect(days).toHaveCount(7)
    await expect(hours).toHaveCount(7)
    for (const size of [wide, small]) {
      await resizeView(page, size)
      for (let i = 0; i < 7; i++) {
        const [dayX, , dayWidth] = await box(days.nth(i))
        const [x, , width, height] = await box(hours.nth(i))
        expect(Math.abs(dayX - x)).toBeLessThanOrEqual(1)
        expect(Math.abs(dayWidth - width)).toBeLessThanOrEqual(1)
        expect(height).toBe(24 * 68)
        expect(await days.nth(i).getAttribute('data-day')).toBe(await hours.nth(i).getAttribute('data-hour-day'))
      }
      const grid = page.locator('[data-time-grid]')
      await grid.evaluate(el => {
        el.scrollIntoView({ block: 'end' })
        el.scrollTop = 9 * 68
      })
      // Leave the first appointment in place. Click a different day after resizing.
      const column = hours.nth(size === wide ? 1 : 4)
      const [x, y, width] = await box(column)
      await page.mouse.click(x + width / 2, y + 10 * 68 + 17)
      const dialog = page.getByRole('dialog', { name: 'Adicionar tarefa' })
      const field = dialog.getByRole('textbox', { name: 'Adicionar tarefa' })
      await field.fill('Revisão na semana ' + size.width)
      await expect(dialog).toContainText('10:15')
      await field.press('Enter')
      await expect(dialog).toBeHidden()
      await expect(column).toContainText('10:15')
    }
  } finally {
    await closeApp(h)
  }
})

test('E122: os diálogos da barra compacta devolvem o foco sem perder o lote', async () => {
  const h = await sample()
  try {
    const { page } = h
    await resizeView(page, small)
    const bar = toolbar(page)
    const first = task(page, 'b1')
    await first.press('x')
    const second = task(page, 'b2')
    await button(second.locator('..'), 'Selecionar tarefa').click()
    await expect(second).toBeFocused()
    await expect(bar).toContainText('2 selecionadas')
    for (const label of ['Data', 'Mover para…', 'Etiquetas', 'Excluir']) {
      const action = button(bar, label)
      await action.click()
      const dialog = page.getByRole(label === 'Excluir' ? 'alertdialog' : 'dialog')
      await expect(dialog).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(dialog).toBeHidden()
      await expect(action).toBeFocused()
      await expect(bar).toContainText('2 selecionadas')
    }
    await button(bar, 'Sair da seleção').click()
    await expect(bar).toBeHidden()
    await expect(second).toBeFocused()
    await expect(first).toBeVisible()
  } finally {
    await closeApp(h)
  }
})

test('E122: mês e navegação mantêm foco e espaço com os botões extras a 751 px', async () => {
  const h = await sample()
  try {
    const { page } = h
    await showExtraControls(page)
    await side(page, /^Em breve/).click()
    await resizeView(page, { width: 751, height: 480 })
    const main = page.getByRole('main')
    const next = button(main, 'Próxima semana')
    await next.focus()
    const first = main.locator('[data-row-focus]').first()
    await main.locator('[data-row-focus]').nth(9).evaluate(el => el.scrollIntoView({ block: 'start' }))
    const month = main.getByRole('button', { name: /^\p{Lu}\p{Ll}+ \d{4}$/u })
    await expect.poll(async () => (await box(month))[1], { timeout: 2300 }).toBeLessThan(56)
    await expect(next).toBeFocused()
    const title = main.locator('header').getByText('Em breve', { exact: true })
    expect(await title.evaluate(el => el.clientWidth >= el.scrollWidth && el.clientWidth > 0)).toBe(true)
    const controls = [
      main.getByRole('button', { name: /^Carga do dia/ }),
      month, next, button(main, 'Hoje'), main.getByRole('button', { name: /^Mostrar(: \d+)?$/ }),
      button(main, 'Selecionar tarefas'), main.locator('header').getByRole('button', { name: 'Adicionar tarefa' })
    ]
    for (const control of controls) {
      expect(await reachable(control)).toBe(true)
      const [, y, width, height] = await box(control)
      expect(width).toBeGreaterThan(15)
      expect(y).toBeGreaterThanOrEqual(0)
      expect(y + height).toBeLessThanOrEqual(56)
    }
    await month.click()
    await expect(page.getByRole('dialog', { name: 'Ir para um dia' })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(month).toBeFocused()
    await button(main, 'Hoje').click()
    await expect.poll(() => reachable(first)).toBe(true)
  } finally {
    await closeApp(h)
  }
})

for (const scheme of ['light', 'dark'] as const) {
  test('E122: o fundo das ações ao passar o ponteiro acompanha a seleção em ' + scheme, async () => {
    const h = await sample(scheme)
    try {
      const { page } = h
      const first = task(page, 'b1')
      await first.press('x')
      await first.hover()
      const edit = button(first.locator('..'), 'Editar tarefa')
      const [x, y, width] = await box(edit)
      const [gap] = await pixels(h, [x + width + 2, y + 9, 3, 5])
      solid(gap, scheme === 'dark' ? [42, 53, 67] : [233, 239, 249])
      await page.keyboard.press('Escape')
      await first.click({ button: 'right' })
      const menu = page.getByRole('menu', { name: 'Ações da tarefa' })
      await expect(menu).toHaveCSS('border-radius', '12px')
      expect((await box(menu))[2]).toBe(286)
      await page.keyboard.press('Escape')
      await resizeView(page, small)
      await first.click({ button: 'right' })
      await expect(menu).toBeInViewport({ ratio: 1 })
      await page.keyboard.press('End')
      const remove = menu.getByRole('menuitem', { name: 'Excluir tarefa' })
      await expect(remove).toBeFocused()
      await expect.poll(() => reachable(remove)).toBe(true)
      await page.keyboard.press('Escape')
      await expect(menu).toBeHidden()
    } finally {
      await closeApp(h)
    }
  })
}

for (const size of [small, wide]) {
  test('E122: Prazo e Mais ações compartilham o botão sem empilhar duas janelas a ' + size.width + ' px', async () => {
    const h = await sample()
    try {
      const { page } = h
      await resizeView(page, size)
      const first = task(page, 'b1')
      await first.press('x')
      const more = button(toolbar(page), 'Mais ações')
      const menu = page.getByRole('menu', { name: 'Ações em lote' })
      const picker = page.getByRole('dialog', { name: 'Escolher o prazo' })
      await more.click()
      await menu.getByRole('menuitem', { name: 'Prazo' }).click()
      await expect(picker).toBeVisible()
      await expect(menu).toBeHidden()
      expect(await reachable(more)).toBe(true)
      await more.click()
      await expect(menu).toBeVisible()
      await expect(picker).toBeHidden({ timeout: 1600 })
      await page.keyboard.press('Escape')
      await expect(more).toBeFocused()
      await page.keyboard.press('Escape')
      await expect(first).toBeFocused()
    } finally {
      await closeApp(h)
    }
  })
}

test('E122: contagem larga e fontes de sistema cabem nos limites da barra', async () => {
  const h = await sample()
  try {
    const { page } = h
    const first = task(page, 'b1')
    const bar = toolbar(page)
    await page.evaluate(() => { document.body.style.fontFamily = '"DejaVu Sans", sans-serif' })
    await first.press('Control+a')
    await expect(bar).toContainText('12 selecionadas')
    for (const width of [1031, 1030, 751, 750, 600, 1440]) {
      await resizeView(page, { width, height: 480 })
      const offset = width > 750 ? 280 : 0
      const [x, y, w, height] = await box(bar)
      expect(y + height).toBe(468)
      expect(Math.abs(2 * x + w - width - offset)).toBeLessThanOrEqual(1)
      expect(w).toBeLessThanOrEqual(width - offset - 24)
      expect(await bar.evaluate(el => [el, ...Array.from(el.querySelectorAll('button'))]
        .every(node => node.scrollWidth <= node.clientWidth + 1))).toBe(true)
      for (const action of await bar.getByRole('button').all()) expect(await reachable(action)).toBe(true)
      const data = button(bar, 'Data')
      expect((await box(data))[2] > 32).toBe(width - offset > 750)
    }
  } finally {
    await closeApp(h)
  }
})

test('E122: títulos fixos protegem as duas margens de Em breve contra cliques na linha anterior', async () => {
  const h = await sample()
  try {
    const { page } = h
    await side(page, /^Em breve/).click()
    await resizeView(page, small)
    const parent = task(page, 'a2')
    await parent.press('x')
    const row = parent.locator('..')
    const selection = button(row, 'Desmarcar tarefa')
    const more = button(row, 'Mais ações da tarefa')
    const days = page.getByRole('grid', { name: 'Dias da semana' })
    const heading = page.locator('[data-group=today] > div').first()
    const [, y, , height] = await box(selection)
    // Slide the left checkbox and the right context button behind the heading.
    await days.locator('../..').evaluate((el, dy) => { el.scrollTop += dy }, y + height / 2 - 101)
    await expect.poll(() => box(heading)).toEqual([40, 85, 585, 33])
    expect((await box(selection))[1]).toBe(92)
    expect(await reachable(selection)).toBe(false)
    const [mx, my, mw, mh] = await box(more)
    await page.mouse.click(mx + mw / 2, my + mh / 2)
    await expect(page.getByRole('menu')).toHaveCount(0)
    await expect(toolbar(page)).toContainText('1 selecionada')
  } finally {
    await closeApp(h)
  }
})

test('E122: os sete dias, as tarefas e a faixa Sem data cabem em 751 px', async () => {
  const h = await sample()
  try {
    const { page } = h
    await side(page, /^Em breve/).click()
    await setLayout(page, 'Calendário')
    await resizeView(page, { width: 751, height: 480 })
    const month = button(page, 'Mês')
    const week = button(page, 'Semana')
    const noDate = page.getByRole('region', { name: 'Sem data' })
    const today = page.locator('[data-day][aria-current="date"]')
    const header = today.locator(':scope > div').first()
    const chip = today.locator('[data-calendar-task]').first()
    const fits = (item: Locator) => item.evaluate(el => el.scrollWidth <= el.clientWidth + 1)
    const checkHeaders = async (monthly = false) => {
      const headers = page.getByRole('columnheader')
      await expect(headers).toHaveCount(7)
      expect.soft(await headers.evaluateAll(items => items.every(el => el.scrollWidth <= el.clientWidth + 1))).toBe(true)
      expect.soft(await fits((monthly ? button(page, 'Sem data') : week).locator('..'))).toBe(true)
      expect.soft(await fits(noDate)).toBe(true)
      expect.soft(await fits(page.locator('[data-calendar-scroll]'))).toBe(true)
      expect.soft((await box(today))[2]).toBeGreaterThanOrEqual(38)
      expect.soft((await box(chip))[2]).toBeGreaterThanOrEqual(32)
      const size = (await box(header.locator('div').first())).slice(2)
      if (monthly) {
        expect.soft(size[1]).toBe(21)
        expect.soft(size[0]).toBeLessThan((await box(header))[2])
      } else expect.soft(size).toEqual([20, 20])
      await chip.scrollIntoViewIfNeeded()
      expect.soft(await reachable(chip)).toBe(true)
    }
    await checkHeaders()
    const plus = header.getByRole('button')
    await plus.hover()
    expect.soft((await box(plus))[2]).toBe(18)
    await month.click()
    await button(page, 'Sem data').click()
    await checkHeaders(true)
    await setLayout(page, 'Semana')
    await expect(page.locator('[data-time-grid]')).toHaveCount(1)
  } finally {
    await closeApp(h)
  }
})

// Text in the DOM can be fully or partially clipped. Read the painted part
// by comparing each character with its clipping ancestors up to the button.
async function visibleTime(chip: Locator) {
  return chip.evaluate(el => {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
    const range = document.createRange()
    let painted = ''
    for (let text = walker.nextNode(); text; text = walker.nextNode()) {
      const content = text.textContent ?? ''
      if (!content.includes(':')) continue
      for (let i = 0; i < content.length; i++) {
        range.setStart(text, i)
        range.setEnd(text, i + 1)
        const box = range.getBoundingClientRect()
        let visible = box.height > 0 && box.width > 0
        for (let node = text.parentElement; node && visible; node = node.parentElement) {
          const style = getComputedStyle(node)
          if (style.visibility !== 'visible' || style.opacity === '0') visible = false
          if (node === el || style.overflow !== 'visible') {
            const clip = node.getBoundingClientRect()
            if (box.left < clip.left - 1 || box.right > clip.right + 1 ||
                box.top + box.height / 2 < clip.top || box.top + box.height / 2 > clip.bottom) visible = false
          }
          if (node === el) break
        }
        if (visible) painted += content[i]
      }
    }
    return painted
  })
}

test('E122: um compromisso com duração não encobre o horário do dia vizinho a 751 px', async () => {
  const h = await sample()
  try {
    const { page } = h
    await side(page, /^Em breve/).click()
    await setLayout(page, 'Calendário')
    await resizeView(page, { width: 751, height: 480 })
    const grid = page.locator('[data-time-grid]')
    await grid.evaluate(el => {
      el.scrollIntoView({ block: 'end' })
      el.scrollTop = 9 * 68
    })
    const columns = page.locator('[data-hour-day]')
    const column = columns.nth(3)
    const [x, y, width] = await box(column)
    await page.mouse.click(x + width / 2, y + 10 * 68 + 17)
    const dialog = page.getByRole('dialog', { name: 'Adicionar tarefa' })
    const title = dialog.getByRole('textbox', { name: 'Adicionar tarefa' })
    await title.fill('Encontro semanal for 45min')
    await title.press('Enter')
    await expect(dialog).toBeHidden()
    const chip = column.locator('[data-calendar-task]')
    await expect(chip).toContainText('10:15–11:00')
    await expect(chip).toHaveAttribute('title', 'Encontro semanal · 10:15–11:00')
    await expect(chip).toHaveAccessibleName(/Encontro semanal 10:15\s*–11:00/)
    expect.soft(await visibleTime(chip)).toMatch(/^10:15(–11:00)?$/)
    const label = chip.getByText('Encontro semanal', { exact: true })
    expect.soft((await box(label))[2]).toBeGreaterThanOrEqual(24)
    expect.soft(await chip.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true)
    expect.soft(await reachable(chip)).toBe(true)
    const next = columns.nth(4)
    const [nx, ny, nw] = await box(next)
    await page.mouse.click(nx + nw / 2, ny + 10 * 68 + 24)
    await expect(dialog).toBeVisible({ timeout: 1800 })
    await title.fill('Outra tarefa')
    await expect(dialog).toContainText('10:15')
    await title.fill('')
    await page.keyboard.press('Escape')
  } finally {
    await closeApp(h)
  }
})

test('E122: o relógio de 12 horas não esconde o título com duração e prioridade alta', async () => {
  const h = await sample('dark', '12')
  try {
    const { page } = h
    await page.evaluate(() => { document.body.style.fontFamily = '"DejaVu Sans", sans-serif' })
    await side(page, /^Em breve/).click()
    await setLayout(page, 'Calendário')
    const grid = page.locator('[data-time-grid]')
    await grid.evaluate(el => {
      el.scrollIntoView({ block: 'end' })
      el.scrollTop = 9 * 68
    })
    const column = page.locator('[data-hour-day]').nth(3)
    const [x, y, w] = await box(column)
    await page.mouse.click(x + w / 2, y + 10 * 68 + 17)
    const dialog = page.getByRole('dialog', { name: 'Adicionar tarefa' })
    const title = dialog.getByRole('textbox', { name: 'Adicionar tarefa' })
    await title.fill('Reunião de projeto p1 for 45min')
    await title.press('Enter')
    await expect(dialog).toBeHidden()
    const chip = column.locator('[data-calendar-task]')
    await expect(chip).toHaveAttribute('title', 'Reunião de projeto · 10:15 AM–11:00 AM')
    await expect(chip).toHaveAccessibleName(/Reunião de projeto 10:15 AM\s*–11:00 AM/)
    const label = chip.getByText('Reunião de projeto', { exact: true })
    for (const width of [751, 600, 680, 1380, 1381, 1440]) {
      await resizeView(page, { width, height: 480 })
      expect.soft((await box(label))[2], 'título a ' + width).toBeGreaterThanOrEqual(24)
      expect.soft(await chip.evaluate(el => el.scrollWidth <= el.clientWidth + 1), 'caixa a ' + width).toBe(true)
      const visible = await visibleTime(chip)
      if (width >= 1380) expect.soft(visible, 'intervalo a ' + width).toBe('10:15 AM–11:00 AM')
      else expect.soft(visible, 'horário a ' + width).toMatch(/^10:15 AM(–11:00 AM)?$/)
    }
  } finally {
    await closeApp(h)
  }
})

test('E122: a faixa Sem data troca tarefas com a grade de horas sem cortar a prévia', async () => {
  const h = await sample('light', '12')
  try {
    const { page } = h
    await page.evaluate(() => { document.body.style.fontFamily = '"DejaVu Sans", sans-serif' })
    await addTask(page, 'Compromisso avulso')
    await side(page, /^Em breve/).click()
    await setLayout(page, 'Calendário')
    await resizeView(page, { width: 751, height: 480 })
    await button(page, 'Próxima semana').click()
    const noDate = page.getByRole('region', { name: 'Sem data' })
    const chip = page.locator('[data-calendar-task]').filter({ hasText: 'Compromisso avulso' })
    await expect(noDate).toContainText('Compromisso avulso')
    const column = page.locator('[data-hour-day]').nth(2)
    const grid = page.locator('[data-time-grid]')
    await grid.evaluate(el => { el.scrollTop = 9 * 68 })
    const hour = grid.getByText('10:00 AM', { exact: true })
    expect.soft((await box(hour))[3]).toBe(20)
    const [cx, cy, cw] = await box(column)
    const [sx, sy, sw, sh] = await box(noDate)
    expect(sy + sh).toBeLessThanOrEqual((await box(grid))[1])
    const drag = async (x: number, y: number) => {
      expect(await reachable(chip)).toBe(true)
      const [left, top, width, height] = await box(chip)
      await page.mouse.move(left + width / 2, top + height / 2)
      await page.mouse.down()
      await page.mouse.move(x, y, { steps: 14 })
      await expect(chip).toHaveAttribute('aria-pressed', 'true')
    }
    await drag(cx + cw / 2, cy + 10 * 68 + 17)
    const preview = column.locator('[data-drop-time]')
    await expect(preview).toHaveText('10:15 AM', { timeout: 2200 })
    expect(await preview.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
    await page.mouse.up()
    await expect(column).toContainText('Compromisso avulso')
    await expect(chip).toContainText('10:15 AM')
    await drag(sx + sw / 2, sy + sh / 2)
    await page.mouse.up()
    await expect(noDate).toContainText('Compromisso avulso')
    await expect(chip).not.toContainText('10:15 AM')
  } finally {
    await closeApp(h)
  }
})

// A 24 px SVG can still paint a tiny or oversized glyph. Measure the ink
// in the compositor output, allowing a pixel for antialiasing at the edge.
type Glyph = [name: string, area: Locator, width: number, height: number, left?: number]
async function checkGlyphs(h: AppHandle, glyphs: Glyph[]) {
  const patches: Patch[] = []
  for (const [, area, , , left] of glyphs) {
    const [x, y, w, size] = await box(area)
    patches.push([Math.round(x + (left ?? w / 2 - 12)), Math.round(y + size / 2 - 12), 24, 24])
  }
  const regions = await pixels(h, ...patches)
  for (const [index, patch] of regions.entries()) {
    const [name, , width, height] = glyphs[index]
    if (name === 'Adicionar') {
      // The disk alone has the right bounds even if the plus disappears.
      const white = (x: number, y: number) => patch[24 * y + x].every(channel => channel > 128)
      for (const i of [8, 15]) {
        expect.soft(white(11, i) || white(12, i), 'traço vertical').toBe(true)
        expect.soft(white(i, 11) || white(i, 12), 'traço horizontal').toBe(true)
      }
    }
    const background = patch[0]
    const ink = patch.flatMap((pixel, k) => pixel.some((channel, i) =>
      Math.abs(channel - background[i]) >= 32) ? [k] : [])
    expect.soft(ink.length, name).toBeGreaterThan(12)
    if (!ink.length) continue
    const xs = ink.map(k => k % 24)
    const ys = ink.map(k => Math.floor(k / 24))
    const extent = (values: number[]) => Math.max(...values) - Math.min(...values) + 1
    const offset = (values: number[]) => (Math.max(...values) + Math.min(...values) - 23) / 2
    const label = name + ' (' + extent(xs) + ' × ' + extent(ys) + ')'
    expect.soft(Math.abs(extent(xs) - width), label).toBeLessThanOrEqual(1)
    expect.soft(Math.abs(extent(ys) - height), label).toBeLessThanOrEqual(1)
    expect.soft(Math.abs(offset(xs)), label).toBeLessThanOrEqual(1)
    expect.soft(Math.abs(offset(ys)), label).toBeLessThanOrEqual(1)
  }
}

for (const scheme of ['light', 'dark'] as const) {
  test('E128: tamanho do desenho e contraste na navegação em ' + scheme, async () => {
    const h = await sample(scheme)
    try {
      const { page } = h
      const icon = (name: RegExp) => side(page, name).locator('svg').first()
      const main = page.getByRole('main')
      const heading = main.getByRole('heading', { level: 1 })
      const show = main.getByRole('button', { name: /^Mostrar(: \d+)?$/ })
      await page.mouse.move(710, 580)
      await checkGlyphs(h, [
        ['Recolher', side(page, /^Fechar a barra lateral/), 17, 15],
        ['Adicionar', side(page, /^Adicionar tarefa/), 17, 17, 5],
        ['Buscar', side(page, /^Buscar/), 17, 17, 5],
        ['Entrada', side(page, /^Entrada/), 16, 16, 5],
        ['Hoje', side(page, /^Hoje/), 16, 16, 5],
        ['Em breve', side(page, /^Em breve/), 16, 16, 5],
        ['Filtros', side(page, /^Filtros e Etiquetas/), 15, 15, 5],
        ['Mostrar', show.locator('svg').first(), 16, 16],
        ['Título', heading.locator('svg').first(), 16, 16]
      ])
      await side(page, /^Hoje/).click()
      await page.mouse.move(700, 48)
      const accent = scheme === 'dark' ? 'rgb(222, 76, 74)' : 'rgb(220, 76, 62)'
      await expect.soft(icon(/^Hoje/)).toHaveCSS('color', accent, { timeout: 1200 })
      await expect.soft(heading.locator('svg').first()).toHaveCSS('color', accent, { timeout: 1200 })
      await checkGlyphs(h, [['Título de Hoje', heading.locator('svg').first(), 16, 16]])
    } finally {
      await closeApp(h)
    }
  })

  test('E128: ações da linha, Adição rápida e Busca em ' + scheme, async () => {
    const h = await sample(scheme)
    try {
      const { page } = h
      const row = page.locator('main [data-task-id="b1"]')
      await row.getByText('Atividade 1', { exact: true }).hover()
      await checkGlyphs(h, [
        ['Mover', row.locator('[data-drag-handle]'), 9, 14],
        ['Editar', button(row, 'Editar tarefa'), 16, 16],
        ['Agendar', button(row, 'Agendar'), 16, 16],
        ['Comentários', button(row, 'Comentários da tarefa'), 18, 17],
        ['Mais', button(row, 'Mais ações da tarefa'), 17, 5]
      ])
      await button(row, 'Mais ações da tarefa').click()
      const menu = page.getByRole('menu', { name: 'Ações da tarefa' })
      const menuEdit = menu.getByRole('menuitem', { name: /^Editar/ })
      await expect(menuEdit).toBeFocused()
      await checkGlyphs(h, [['Editar no menu', menuEdit, 16, 16, 6]])
      await page.keyboard.press('Escape')
      await expect(menu).toHaveCount(0)
      await page.mouse.move(653, 550)
      await page.keyboard.press('q')
      const dialog = page.getByRole('dialog')
      const cancel = button(dialog, 'Cancelar')
      await expect.poll(() => box(dialog)).toEqual([430, 117, 580, 66])
      await checkGlyphs(h, [
        ['Cancelar', cancel, 13, 13],
        ['Enviar', button(dialog, 'Adicionar tarefa'), 12, 14]
      ])
      await expect.soft(cancel).toHaveCSS('color', scheme === 'dark' ? 'rgb(209, 209, 209)' : 'rgb(128, 128, 128)', { timeout: 1200 })
      await page.keyboard.press('Escape')
      await expect(dialog).toBeHidden()
      await page.keyboard.press('Control+k')
      const magnifier = dialog.locator('svg').first()
      await expect.poll(() => box(dialog)).toEqual([395, 202, 650, scheme === 'dark' ? 452 : 450])
      await checkGlyphs(h, [['Lupa', magnifier, 17, 17]])
      await expect.soft(magnifier).toHaveCSS('color', scheme === 'dark' ? 'rgb(255, 255, 255)' : 'rgb(32, 32, 32)', { timeout: 1200 })
      await page.keyboard.press('Escape')
      await expect(dialog).toBeHidden()
    } finally {
      await closeApp(h)
    }
  })
}

// Compare the visible surface with opaque patches. Text is drawn a second
// time with the system font of this runner, including its hinting rules.
function outline(patch: number[][], width: number, base: number[]) {
  if (width <= 0 || !patch.length || patch.length % width) throw new Error('Recorte inválido')
  const delta = (a: number[], b: number[]) => Math.max(...a.map((v, i) => Math.abs(v - b[i])))
  let count = 0, edges = 0, sharp = 0, left = width, right = -1, top = patch.length / width, bottom = -1
  patch.forEach((pixel, index) => {
    const x = index % width
    const y = Math.floor(index / width)
    if (delta(pixel, base) > 32) {
      count++
      left = Math.min(left, x)
      right = Math.max(right, x)
      top = Math.min(top, y)
      bottom = Math.max(bottom, y)
    }
    const difference = Math.max(x ? delta(pixel, patch[index - 1]) : 0, y ? delta(pixel, patch[index - width]) : 0)
    if (difference > 32) edges++
    if (difference > 96) sharp++
  })
  return { count, edges, sharp, bounds: [left, top, right, bottom] }
}

test('E154: um recorte vazio não comprova a cor do controle', async () => {
  expect(() => solid([], [255, 255, 255])).toThrow()
  const h = await sample()
  try {
    for (const area of [[0, 0, 0, 3], [10, 5, 1, -1], [1.5, 1, 1, 1]] satisfies Patch[]) {
      await expect(pixels(h, area)).rejects.toThrow(/Amostra/)
    }
  } finally {
    await closeApp(h)
  }
})

for (const scheme of ['light', 'dark'] as const) {
  test('E154: pixels da superfície, contornos e texto do Q em ' + scheme, async () => {
    const h = await sample(scheme)
    try {
      const { page } = h
      await page.mouse.move(1200, 82)
      await page.keyboard.press('q')
      const dark = scheme === 'dark'
      const dialog = page.getByRole('dialog', { name: 'Adicionar tarefa' })
      const field = dialog.getByRole('textbox', { name: 'Adicionar tarefa' })
      await expect(field).toBeFocused()
      expect(await box(dialog)).toEqual([430, 117, 580, 66])
      const face = dark ? [40, 40, 40] : [255, 255, 255]
      const tile = dark ? [70, 70, 70] : [245, 245, 245]
      const red = dark ? [208, 67, 72] : [211, 51, 34]
      const [body, border, plus, cancel, send, placeholder] = await pixels(h,
        [478, 120, 500, 10], [460, 117, 500], [452, 141, 18, 18],
        [921, 134, 32, 32], [961, 134, 32, 32], [483, 139, 430, 23])
      solid(body, face)
      solid(border, dark ? [61, 61, 61] : [229, 229, 229])
      const cross = outline(plus, 18, tile)
      expect(cross.bounds).toEqual([4, 4, 13, 13])
      expect(Math.abs(cross.count - 36)).toBeLessThanOrEqual(4)
      expect(Math.abs(cross.sharp - (dark ? 20 : 25))).toBeLessThanOrEqual(10)
      const x = outline(cancel, 32, face)
      expect(Math.abs(x.count - (dark ? 68 : 64))).toBeLessThanOrEqual(10)
      expect(Math.abs(x.edges - (dark ? 102 : 95))).toBeLessThanOrEqual(14)
      const submit = button(dialog, 'Adicionar tarefa')
      await expect(submit).toBeDisabled()
      await expect(field).toHaveAttribute('aria-placeholder', 'Nome da tarefa')
      await expect(field).toHaveAccessibleDescription(/amanhã/)
      await field.evaluate((el, dark) => {
        // Keep a transparent composited layer, like the editable field.
        // Opaque text on Linux can use a different subpixel rasterizer.
        el.style.opacity = '0'
        const reference = document.createElement('span')
        reference.id = 'system-label'
        reference.style.cssText = 'position:fixed;z-index:9999;left:483px;top:138.5px;transform:translateZ(0);width:430px;height:23px;' +
          'font:400 16px/23px -apple-system,BlinkMacSystemFont,"Segoe UI","Noto Sans",system-ui,sans-serif;' +
          'color:var(--text-faint);letter-spacing:' + (dark ? '0.091px' : 'normal')
        reference.textContent = 'Nome da tarefa'
        document.body.append(reference)
      }, dark)
      const [sameText] = await pixels(h, [483, 139, 430, 23])
      const wanted = outline(sameText, 430, face)
      expect(wanted.count).toBeGreaterThan(100)
      expect(outline(placeholder, 430, face)).toEqual(wanted)
      await field.evaluate(el => {
        document.getElementById('system-label')?.remove()
        el.style.opacity = ''
      })
      // The reference only shows the send arrow once the title is present.
      // ReaDo keeps this same action disabled when the field is empty (E138).
      await field.fill('Planejar')
      await expect(submit).toBeEnabled()
      await expect.poll(() => box(submit)).toEqual([961, 165, 32, 32])
      const [enabled, center] = await pixels(h, [961, 165, 32, 32], [965, 169, 24, 24])
      const arrow = outline(center, 24, red)
      expect(arrow.bounds).toEqual([6, 5, 17, 18])
      expect(Math.abs(arrow.count - 56)).toBeLessThanOrEqual(5)
      expect(Math.abs(arrow.edges - (dark ? 72 : 73))).toBeLessThanOrEqual(8)
      expect(Math.abs(arrow.sharp - (dark ? 55 : 56))).toBeLessThanOrEqual(10)
      for (const patch of [send, enabled]) {
        expect(Math.abs(patch.filter(c => color(c, red)).length - 871)).toBeLessThanOrEqual(10)
        expect(Math.abs(outline(patch, 32, red).count - (dark ? 129 : 132))).toBeLessThanOrEqual(8)
      }
      const glyph = submit.locator('svg')
      await glyph.evaluate(el => { el.style.visibility = 'hidden' })
      const [empty] = await pixels(h, [961, 165, 32, 32])
      expect(outline(empty, 32, red).count).toBeLessThan(90)
    } finally {
      await closeApp(h)
    }
  })

  test('E154: abertura do Q, foco no campo e redução de movimento em ' + scheme, async () => {
    const h = await sample(scheme)
    try {
      const { page } = h
      await page.emulateMedia({ reducedMotion: 'no-preference' })
      const add = side(page, /^Adicionar tarefa/)
      await expect(add).toHaveCSS('transition-duration', '0.3s, 0.3s')
      const heading = page.getByRole('heading', { level: 1 }).getByText('Entrada', { exact: true })
      for (const item of [heading, add]) expect((await renderedFonts(page, item)).length).toBeGreaterThan(0)
      await page.evaluate(() => {
        // Observe the compositor's animation as soon as React commits it.
        const observer = new MutationObserver(() => {
          const layer = document.querySelector('[data-motion="zoom"]')
          if (!layer) return
          observer.disconnect()
          for (const a of layer.getAnimations()) {
            a.pause()
            a.currentTime = 0
          }
        })
        observer.observe(document.body, { childList: true, subtree: true })
      })
      await page.keyboard.press('q')
      const dialog = page.getByRole('dialog', { name: 'Adicionar tarefa' })
      const field = dialog.getByRole('textbox', { name: 'Adicionar tarefa' })
      await expect(field).toBeFocused()
      await expect(field).toHaveCSS('transition-duration', '0.3s, 0.3s', { timeout: 1550 })
      const positions = await dialog.evaluate(el => {
        const animation = el.parentElement!.getAnimations().find(a => a.playState === 'paused')
        if (!animation) throw new Error('Abertura sem animação')
        return [0, 20, 45, 70].map(ms => {
          animation.currentTime = ms
          return Math.round(el.getBoundingClientRect().y)
        })
      })
      expect(positions[0]).toBe(250)
      expect(positions[0]).toBeGreaterThan(positions[1])
      expect(positions[1]).toBeGreaterThan(positions[2])
      expect(positions[2]).toBeGreaterThanOrEqual(positions[3])
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await expect(field).toHaveCSS('transition-duration', '0s')
      await expect.poll(() => box(dialog)).toEqual([430, 117, 580, 66])
      expect(await dialog.evaluate(el => el.parentElement!.getAnimations().length)).toBe(0)
      await expect(field).toBeFocused()
    } finally {
      await closeApp(h)
    }
  })
}
