import { expect, test, type Locator, type Page } from '@playwright/test'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { DesktopApi } from '../src/shared/api'
import { BackupBuilder } from '../src/shared/testing/backup-builder'
import { closeApp, createProfile, launchApp, pickUpOnBoard, runBackupImport, setLayout, todayInAppZone } from './helpers'

async function setup(layout: 'Painel' | 'Tabela', today = false) {
  const profile = createProfile()
  const file = join(profile, 'teclado.json')
  const fields = { project_id: 'p', section_id: 's', due_date: todayInAppZone() }
  writeFileSync(file, new BackupBuilder()
    .project('p', 'Projeto teclas')
    .section('s', 'p', 'Seção única')
    .task('a', 'Primeiro item', { ...fields, child_order: 1 })
    .task('b', 'Segundo item', { ...fields, child_order: 2 })
    .task('c', 'Terceiro item', { ...fields, child_order: 3 })
    .task('sub', 'Subtarefa visível', { ...fields, parent_id: 'b' })
    .toJSON())
  runBackupImport(profile, file)
  const handle = await launchApp(profile)
  const { page } = handle
  await page.getByRole('complementary').getByRole('button', { name: today ? /^Hoje/ : /^Projeto teclas/ }).first().click()
  await setLayout(page, layout)
  const item = (name: string): Locator => layout === 'Painel'
    ? page.getByRole('article', { name, exact: true })
    : page.locator('[data-table-task]').getByRole('button', { name, exact: true })
  return { ...handle, item }
}

async function saved(page: Page, id: string) {
  return page.evaluate(async (taskId) => {
    const { rea } = window as unknown as { rea: DesktopApi }
    const snapshot = await rea.bootstrap()
    if (!snapshot.ok) throw new Error(snapshot.error)
    return snapshot.data.tasks.find((task) => task.id === taskId)
  }, id)
}

const first = 'Primeiro item'
const second = 'Segundo item'
const last = 'Terceiro item'

for (const layout of ['Painel', 'Tabela'] as const) {
  test(`E113: datas, menus e retorno de foco em ${layout}`, async () => {
    const h = await setup(layout)
    try {
      const { page, item } = h
      const target = item(first)
      await target.focus()
      for (const [key, role, name] of [
        ['d', 'dialog', 'Escolher o prazo'], ['t', 'dialog', 'Escolher data'],
        ['.', 'menu', 'Ações da tarefa'], ['v', 'dialog', 'Mover tarefa'],
        ['Delete', 'alertdialog', 'Excluir tarefa?'], ['y', 'menu', 'Prioridade']
      ] as const) {
        await page.keyboard.press(key)
        const layer = page.getByRole(role, { name, exact: true })
        await expect(layer).toBeVisible()
        await page.keyboard.press('Escape')
        await expect(layer).toBeHidden()
        await expect(target).toBeFocused()
      }
      await page.keyboard.press('Shift+t')
      await expect.poll(async () => (await saved(page, 'a'))?.dueDate).toBeNull()
      expect((await saved(page, 'b'))?.dueDate).toBe(todayInAppZone())
    } finally {
      await closeApp(h)
    }
  })

  test(`E113: prioridade, comentário, teclado e desfazer em ${layout}`, async () => {
    const h = await setup(layout)
    try {
      const { page, item, app } = h
      const target = item(second)
      await target.press('1')
      await expect.poll(async () => (await saved(page, 'b'))?.priority).toBe(1)
      expect((await saved(page, 'a'))?.priority).toBe(4)
      await target.press('Control+Shift+c')
      await expect.poll(() => app.evaluate(({ clipboard }) => clipboard.readText())).toBe('reado://task/b')
      await target.press('Shift+e')
      await expect(page.getByText('Subtarefa visível', { exact: true })).toBeHidden()
      await target.press('Shift+e')
      await expect(page.getByText('Subtarefa visível', { exact: true })).toBeVisible()
      await target.press('c')
      const panel = page.getByRole('dialog', { name: 'Detalhes da tarefa' })
      await expect(panel.getByRole('textbox', { name: 'Adicionar comentário' })).toBeFocused()
      await page.keyboard.press('Escape')
      await page.keyboard.press('Escape')
      await expect(panel).toBeHidden()
      await item(last).press('Control+Enter')
      await expect(item(last)).toBeHidden()
      await expect(panel).toBeHidden()
      await page.keyboard.press('z')
      await expect(item(last)).toBeVisible()
    } finally {
      await closeApp(h)
    }
  })

  test(`E113: a paleta usa a tarefa em foco sem reabrir um diálogo antigo em ${layout}`, async () => {
    const h = await setup(layout)
    try {
      const { page, item } = h
      await item(first).press('Control+Shift+p')
      const palette = page.getByRole('dialog', { name: 'Paleta de comandos' })
      await palette.getByRole('textbox').fill('Escolher o prazo')
      await expect(palette.getByText(/Escolher o prazo/).first()).toBeVisible()
      await page.keyboard.press('Enter')
      const deadline = page.getByRole('dialog', { name: 'Escolher o prazo' })
      await expect(deadline).toBeVisible()
      await expect(deadline.getByRole('textbox').first()).toBeFocused()
      await page.keyboard.press('Escape')
      await expect(deadline).toBeHidden()
      await setLayout(page, 'Lista')
      await expect(page.locator('[data-task-id="a"]')).toBeVisible()
      await expect(deadline).toBeHidden()
      await setLayout(page, layout)
      await expect(item(first)).toBeVisible()
      await expect(deadline).toBeHidden()
    } finally {
      await closeApp(h)
    }
  })
}

test('E113: quadro de Hoje distingue tarefa, controle, atalho de navegação e arrasto', async () => {
  const h = await setup('Painel', true)
  try {
    const { item, page } = h
    const card = item(first)
    await card.press('y')
    await page.getByRole('menuitem', { name: /Prioridade 2/ }).click()
    await expect.poll(async () => (await saved(page, 'a'))?.priority).toBe(2)
    await card.press('g')
    await page.keyboard.press('t')
    await expect(page.getByRole('heading', { level: 1, name: 'Hoje' })).toBeVisible()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await pickUpOnBoard(page, card)
    await expect(page.locator('[data-board-overlay]')).toBeVisible()
    await page.keyboard.press('1')
    await page.keyboard.press('Escape')
    await expect(page.locator('[data-board-overlay]')).toBeHidden()
    expect((await saved(page, 'a'))?.priority).toBe(2)
    await card.getByRole('button').first().press('Enter')
    await expect(card).toBeHidden()
    await expect(page.getByRole('dialog')).toHaveCount(0)
  } finally {
    await closeApp(h)
  }
})

test('E113: as sequências O funcionam no cartão, na tabela e com a lateral fechada', async () => {
  const h = await setup('Painel')
  try {
    const { item, page } = h
    await item(first).press('o')
    await page.keyboard.press('t')
    const dialog = page.getByRole('dialog', { name: 'Configurações' })
    await expect(dialog.getByRole('button', { name: 'Escuro', exact: true })).toBeVisible()
    const search = dialog.getByRole('textbox', { name: 'Buscar' })
    await expect(search).toBeFocused()
    await search.pressSequentially('oh')
    await expect(search).toHaveValue('oh')
    await expect(page.getByRole('menu')).toHaveCount(0)
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await setLayout(page, 'Tabela')
    const side = page.getByRole('complementary')
    for (const [key, name] of [['h', 'Ajuda e recursos'], ['u', 'ReaDo']]) {
      await page.keyboard.press('m')
      await expect(side).toBeHidden()
      await page.locator('[data-table-task="a"] [data-task-title]').press('o')
      await page.keyboard.press(key)
      const menu = page.getByRole('menu', { name, exact: true })
      await expect(menu.getByRole('menuitem').first()).toBeFocused()
      await page.keyboard.press('Escape')
      await expect(side.getByRole('button', { name, exact: true })).toBeFocused()
    }
  } finally {
    await closeApp(h)
  }
})

test('E113: setas, J e K, início e fim percorrem as linhas visíveis da tabela', async () => {
  const h = await setup('Tabela')
  try {
    const { item, page } = h
    await item(first).press('j')
    await expect(item(second)).toBeFocused()
    await page.keyboard.press('ArrowDown')
    await expect(item('Subtarefa visível')).toBeFocused()
    await page.keyboard.press('k')
    await expect(item(second)).toBeFocused()
    await page.keyboard.press('End')
    await expect(item(last)).toBeFocused()
    await page.keyboard.press('Home')
    await expect(item(first)).toBeFocused()
    await page.keyboard.press('Control+ArrowDown')
    await expect(page.getByRole('textbox', { name: 'Conteúdo da tarefa' })).toHaveValue(second)
  } finally {
    await closeApp(h)
  }
})

test('E113: subtarefas no detalhe mantêm as suas teclas e não alteram a tarefa de trás', async () => {
  const h = await setup('Tabela')
  try {
    const { item, page } = h
    await item(second).click()
    const panel = page.getByRole('dialog', { name: 'Detalhes da tarefa' })
    const child = panel.locator('[data-task-id="sub"] [data-row-focus]')
    await child.press('2')
    await expect.poll(async () => (await saved(page, 'sub'))?.priority).toBe(2)
    expect((await saved(page, 'b'))?.priority).toBe(4)
    await child.press('Shift+F10')
    await expect(page.getByRole('menu', { name: 'Ações da tarefa' })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(panel).toBeVisible()
  } finally {
    await closeApp(h)
  }
})

test('E113: Shift+E recolhe as subtarefas do cartão de Hoje', async () => {
  const h = await setup('Painel', true)
  try {
    const card = h.item(second)
    const child = card.getByText('Subtarefa visível', { exact: true })
    await expect(child).toBeVisible()
    await card.press('Shift+e')
    await expect(child).toBeHidden()
    await card.press('Shift+e')
    await expect(child).toBeVisible()
  } finally {
    await closeApp(h)
  }
})

test('E113: salvar o prazo no cartão mantém o alvo do próximo atalho', async () => {
  const h = await setup('Painel')
  try {
    const { item, page } = h
    await item(second).press('d')
    const deadline = page.getByRole('dialog', { name: 'Escolher o prazo' })
    const field = deadline.getByRole('textbox').first()
    await field.fill('amanhã')
    await field.press('Enter')
    await expect(deadline).toBeHidden()
    await expect.poll(async () => (await saved(page, 'b'))?.deadline).toBeTruthy()
    await expect(item(second)).toBeFocused()
    await page.keyboard.press('Shift+d')
    await expect.poll(async () => (await saved(page, 'b'))?.deadline).toBeNull()
  } finally {
    await closeApp(h)
  }
})

test('E113: mudar o idioma não repete o pedido do menu', async () => {
  const h = await launchApp(undefined, { env: { READO_LANGUAGE: '' } })
  try {
    const { page } = h
    await page.keyboard.press('o')
    await page.keyboard.press('u')
    await expect(page.getByRole('menu', { name: 'ReaDo' })).toBeVisible()
    await page.keyboard.press('Escape')
    await page.keyboard.press('Control+,')
    await page.getByRole('combobox', { name: 'Idioma' }).selectOption('en')
    await expect(page.getByRole('combobox', { name: 'Language' })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.getByRole('menu')).toHaveCount(0)
  } finally {
    await closeApp(h)
  }
})

test('E113: Shift+G alcança o cartão 51 em coluna recolhida e recuar mantém a subtarefa em foco', async () => {
  const profile = createProfile()
  const file = join(profile, 'coluna.json')
  const backup = new BackupBuilder().project('p', 'Quadro longo', { view_style: 'board' }).section('s', 'p', 'Coluna longa')
  for (let i = 1; i <= 51; i++) {
    backup.task('c' + i, 'Cartão ' + i, {
      project_id: 'p', section_id: 's', child_order: i, due_date: i === 51 ? todayInAppZone() : null
    })
  }
  writeFileSync(file, backup.toJSON())
  runBackupImport(profile, file)
  const h = await launchApp(profile)
  try {
    const { page } = h
    const side = page.getByRole('complementary')
    await side.getByRole('button', { name: /^Quadro longo/ }).click()
    await expect(page.getByRole('article')).toHaveCount(50)
    await page.getByRole('button', { name: 'Recolher a coluna Coluna longa' }).click()
    await expect(page.getByRole('article')).toHaveCount(0)
    await side.getByRole('button', { name: /^Hoje/ }).click()
    await page.locator('[data-task-id="c51"] [data-row-focus]').press('Shift+g')
    const card = page.getByRole('article', { name: 'Cartão 51' })
    await expect(card).toBeFocused()
    await page.keyboard.press('Control+]')
    await expect(page.getByRole('button', { name: 'Cartão 51', exact: true })).toBeFocused()
    expect((await saved(page, 'c51'))?.parentId).toBe('c50')
    await page.keyboard.press('Control+[')
    await expect(card).toBeFocused()
    expect((await saved(page, 'c51'))?.parentId).toBeNull()
  } finally {
    await closeApp(h)
  }
})

test('E113: Ctrl+↑ e a janela de prazo respeitam a camada que está em foco', async () => {
  const h = await setup('Tabela')
  try {
    const { item, page } = h
    await item(second).click()
    const panel = page.getByRole('dialog', { name: 'Detalhes da tarefa' })
    const child = panel.locator('[data-task-id="sub"] [data-row-focus]')
    await child.press('Control+ArrowUp')
    await expect(panel.getByRole('textbox', { name: 'Conteúdo da tarefa' })).toHaveValue(second)
    await child.press('d')
    const deadline = page.getByRole('dialog', { name: 'Escolher o prazo' })
    await expect(deadline).toBeVisible()
    // A non-modal popover permits focus outside. While open, it still owns shortcuts.
    await child.focus()
    await page.keyboard.press('1')
    await page.keyboard.press('Escape')
    await expect(deadline).toBeHidden()
    expect((await saved(page, 'sub'))?.priority).toBe(4)
    await expect(panel).toBeVisible()
  } finally {
    await closeApp(h)
  }
})

test('E113: fechar o modal de exclusão da paleta devolve o foco à tarefa', async () => {
  const h = await setup('Painel')
  try {
    const { item, page } = h
    await item(second).press('Control+Shift+p')
    const palette = page.getByRole('dialog', { name: 'Paleta de comandos' })
    await palette.getByRole('textbox').fill('Excluir a tarefa')
    await page.keyboard.press('Enter')
    const confirm = page.getByRole('alertdialog', { name: 'Excluir tarefa?' })
    await expect(confirm).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(confirm).toBeHidden()
    await expect(item(second)).toBeFocused()
  } finally {
    await closeApp(h)
  }
})

for (const layout of ['Painel', 'Tabela'] as const) {
  test(`E113: recuo em ${layout} expande o pai recolhido e mantém o foco mesmo no terceiro nível`, async () => {
    const h = await setup(layout, true)
    try {
      const { item, page } = h
      await item(second).press('Shift+e')
      await expect(page.getByText('Subtarefa visível', { exact: true })).toBeHidden()
      await item(last).press('Control+]')
      const child = page.getByRole('button', { name: last, exact: true })
      await expect(child).toBeFocused()
      expect((await saved(page, 'c'))?.parentId).toBe('b')
      await page.keyboard.press('Control+]')
      await expect.poll(async () => (await saved(page, 'c'))?.parentId).toBe('sub')
      const nested = layout === 'Painel'
        ? page.getByRole('dialog', { name: 'Detalhes da tarefa' }).locator('[data-task-id="c"] [data-row-focus]')
        : child
      await expect(nested).toBeFocused()
      await page.keyboard.press('Control+[')
      await expect.poll(async () => (await saved(page, 'c'))?.parentId).toBe('b')
    } finally {
      await closeApp(h)
    }
  })
}

test('E113: Tab alcança a subtarefa e o progresso inclui as concluídas no Painel de Hoje', async () => {
  const h = await setup('Painel', true)
  try {
    const { item, page } = h
    const card = item(second)
    const complete = card.getByRole('button', { name: /Concluir.*Subtarefa visível/ })
    await complete.focus()
    await page.keyboard.press('Tab')
    await expect(card.getByRole('button', { name: 'Subtarefa visível', exact: true })).toBeFocused()
    await page.keyboard.press('Control+Enter')
    await expect(complete).toBeHidden()
    await expect(card.getByRole('button', { name: /1 de 1 subtarefas/ })).toBeVisible()
  } finally {
    await closeApp(h)
  }
})

test('E113: Enter imediatamente após escrever na paleta executa o comando filtrado', async () => {
  const h = await setup('Tabela')
  try {
    const { page, item } = h
    await item(first).press('Control+Shift+p')
    const input = page.getByRole('dialog', { name: 'Paleta de comandos' }).getByRole('textbox')
    await expect(input).toBeFocused()
    // Deliver Enter after React's input update but before the next deferred render.
    await input.evaluate(async (field) => {
      document.execCommand('insertText', false, 'Mover para')
      await Promise.resolve()
      field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
    })
    await expect(page.getByRole('dialog', { name: 'Mover tarefa' })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(item(first)).toBeFocused()
  } finally {
    await closeApp(h)
  }
})
