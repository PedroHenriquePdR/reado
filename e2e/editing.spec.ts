import { expect, test, type Locator, type Page } from '@playwright/test'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { DesktopApi } from '../src/shared/api'
import { BackupBuilder } from '../src/shared/testing/backup-builder'
import { closeApp, createProfile, launchApp, runBackupImport, setLayout, todayInAppZone } from './helpers'

function sample(note?: string): string {
  const profile = createProfile()
  const file = join(profile, 'tarefas.json')
  const data = new BackupBuilder()
    .setting('language', 'pt-BR')
    .project('project', 'Oficina')
    .label('a', 'revisar')
    .label('b', 'ideias')
    .label('c', 'Café')
    .task('x', 'Primeira', { child_order: 1 })
    .task('y', '* Conferir amanhã às 16h p1 #Oficina @ideias', {
      description: note ?? 'Linha um\nLinha dois',
      child_order: 2,
      day_order: 12,
      priority: 2,
      due_date: '2040-07-03',
      due_datetime: '2040-07-03T12:15:00.000Z',
      due_local_time: '09:15',
      due_timezone: 'America/Sao_Paulo',
      due_string: 'todo dia',
      duration_amount: 45,
      duration_unit: 'minute',
      deadline: '2040-09-01',
      is_recurring: 1,
      recurrence: 'FREQ=DAILY'
    })
    .taskLabel('y', 'a')
    .reminder('time', 'y', '2040-07-03T12:00:00.000Z', { relative_minutes: 15 })
    .task('sub', 'Etapa', { parent_id: 'y' })
    .task('z', 'Última', { child_order: 3 })
  writeFileSync(file, data.toJSON())
  runBackupImport(profile, file)
  return profile
}

const row = (page: Page, id: string) => page.locator('main [data-task-id="' + id + '"]')
const item = (page: Page, id: string) => row(page, id).locator('[data-row-focus]')
const form = (page: Page) => page.getByRole('form', { name: 'Editar tarefa' })
const title = (page: Page) => form(page).getByRole('textbox', { name: 'Conteúdo da tarefa' })
const description = (page: Page) => form(page).getByRole('textbox', { name: 'Descrição da tarefa' })
const details = (page: Page) => page.getByRole('dialog', { name: 'Detalhes da tarefa' })
const button = (scope: Page | Locator, name: string) => scope.getByRole('button', { name, exact: true })
const fieldText = (field: Locator) => field.evaluate(el =>
  el instanceof HTMLTextAreaElement || el instanceof HTMLInputElement ? el.value : (el as HTMLElement).innerText)
const rect = (l: Locator) => l.evaluate(el => {
  const { x, y, width, height } = el.getBoundingClientRect()
  return [x, y, width, height].map(Math.round)
})
const edit = async (page: Page, id: string) => {
  await item(page, id).press('Control+e')
  await expect(title(page)).toBeFocused({ timeout: 1700 })
}
const snapshot = (page: Page, id = 'y') => page.evaluate(async (taskId) => {
  const api = (window as unknown as { rea: DesktopApi }).rea
  const [state, reminders, history] = await Promise.all([
    api.bootstrap(), api.reminders.list(taskId), api.history.status()
  ])
  if (!state.ok || !reminders.ok || !history.ok) throw new Error('Falha ao ler a amostra')
  const task = state.data.tasks.find(t => t.id === taskId)
  if (!task) throw new Error('Tarefa ausente')
  return { task, others: state.data.tasks.filter(t => t.id !== taskId), reminders: reminders.data, history: history.data }
}, id)

for (const colorScheme of ['light', 'dark'] as const) {
  test('E120: lápis, teclado e menu editam na própria linha em ' + colorScheme, async () => {
    const h = await launchApp(sample())
    try {
      const { page } = h
      await page.setViewportSize({ width: 1440, height: 900 })
      await page.emulateMedia({ colorScheme })
      const before = await snapshot(page, 'x')
      const x = row(page, 'x')
      const [left, top] = await rect(x)
      await x.hover()
      await button(x, 'Editar tarefa').click()
      const editor = form(page)
      await expect(editor).toBeVisible({ timeout: 1700 })
      await expect(title(page)).toBeFocused()
      await expect(details(page)).toHaveCount(0)
      expect(await rect(editor)).toEqual([left, top, 800, 89])
      expect(await rect(title(page))).toEqual([left + 13, top + 13, 774, 23])
      await expect(title(page)).toHaveCSS('font-size', '16px')
      await expect(title(page)).toHaveCSS('line-height', '23px')
      await expect(editor).toHaveCSS('border-radius', '12px')
      await expect(editor).toHaveCSS('background-color', colorScheme === 'dark' ? 'rgb(40, 40, 40)' : 'rgb(255, 255, 255)')
      await expect(editor).toHaveCSS('border-top-color', colorScheme === 'dark' ? 'rgb(112, 112, 112)' : 'rgb(184, 184, 184)')
      expect(await rect(button(editor, 'Mais ações'))).toEqual([left + 13, top + 46, 28, 28])
      expect(await rect(button(editor, 'Cancelar'))).toEqual([left + 715, top + 44, 32, 32])
      expect(await rect(button(editor, 'Salvar alterações'))).toEqual([left + 755, top + 44, 32, 32])
      await page.keyboard.type(' etapa')
      expect(await fieldText(title(page))).toBe('Primeira etapa')
      await page.keyboard.press('Escape')
      const confirm = page.getByRole('alertdialog')
      await button(confirm, 'Cancelar').click()
      await expect(title(page)).toBeFocused()
      expect(await fieldText(title(page))).toBe('Primeira etapa')
      await button(editor, 'Cancelar').click()
      await button(confirm, 'Descartar').click()
      await expect(item(page, 'x')).toBeFocused()
      expect(await snapshot(page, 'x')).toEqual(before)

      await item(page, 'x').click({ button: 'right' })
      await page.getByRole('menuitem', { name: /^Editar\b/ }).click()
      await expect(title(page)).toBeFocused()
      await expect(details(page)).toHaveCount(0)
      await button(editor, 'Salvar alterações').click()
      await expect(item(page, 'x')).toBeFocused()
      expect(await snapshot(page, 'x')).toEqual(before)

      await edit(page, 'x')
      await page.keyboard.press('Escape')
      await expect(item(page, 'x')).toBeFocused()
      await page.keyboard.press('Enter')
      await expect(details(page)).toBeVisible()
    } finally {
      await closeApp(h)
    }
  })
}

test('E120: uma gravação preserva os dados da série, da filha e do lembrete e um desfazer restaura', async () => {
  const h = await launchApp(sample())
  try {
    const { page } = h
    const before = await snapshot(page)
    expect(before.reminders).toHaveLength(1)
    await edit(page, 'y')
    expect(await fieldText(title(page))).toBe(before.task.content)
    expect(await fieldText(description(page))).toBe(before.task.description)
    const name = before.task.content + ' a cada 3 dias'
    const note = 'Notas alteradas\nSem perda'
    await title(page).fill(name)
    await description(page).fill(note)
    await button(form(page), 'Salvar alterações').click()
    await expect(item(page, 'y')).toBeFocused()
    const after = await snapshot(page)
    expect(after.task).toEqual({ ...before.task, updatedAt: after.task.updatedAt, content: name, description: note })
    expect(after.history.undoSeq).not.toEqual(before.history.undoSeq)
    expect(after.others).toEqual(before.others)
    expect(after.reminders).toEqual(before.reminders)
    await page.keyboard.press('Control+z')
    await expect.poll(async () => (await snapshot(page)).task).toEqual({ ...before.task, updatedAt: expect.any(String) })
    const undone = await snapshot(page)
    expect(undone.others).toEqual(before.others)
    expect(undone.reminders).toEqual(before.reminders)
    expect(undone.history.undoSeq).toEqual(before.history.undoSeq)
  } finally {
    await closeApp(h)
  }
})

test('E120: navegar, trocar de editor e editar a vizinha preservam o rascunho até decidir', async () => {
  const h = await launchApp(sample())
  try {
    const { page } = h
    await item(page, 'x').press('Control+ArrowDown')
    await expect(title(page)).toBeFocused({ timeout: 1700 })
    expect(await fieldText(title(page))).toMatch(/^\* Conferir/)
    await title(page).fill('Não perder')
    const confirm = page.getByRole('alertdialog')
    await page.getByRole('navigation').getByRole('button', { name: /^Hoje/ }).click()
    await button(confirm, 'Cancelar').click()
    expect(await fieldText(title(page))).toBe('Não perder')
    await row(page, 'z').hover()
    await button(row(page, 'z'), 'Editar tarefa').click()
    await button(confirm, 'Descartar').click()
    await expect(title(page)).toBeFocused()
    expect(await fieldText(title(page))).toBe('Última')
    await page.keyboard.press('Escape')
    await expect(item(page, 'z')).toBeFocused()
    await page.keyboard.press('Control+ArrowUp')
    expect(await fieldText(title(page))).toBe('Etapa')
    await page.keyboard.press('Escape')
    await expect(item(page, 'sub')).toBeFocused()
  } finally {
    await closeApp(h)
  }
})

test('E120: descrição, salvar com Enter e saída pelo teclado', async () => {
  const h = await launchApp(sample())
  try {
    const { page } = h
    await edit(page, 'x')
    const editor = form(page)
    await expect(description(page)).toHaveCount(0)
    await button(editor, 'Mais ações').click()
    await page.getByRole('menuitem', { name: /^Descrição/ }).click()
    await expect(description(page)).toBeFocused()
    await expect.poll(async () => (await rect(editor))[3]).toBe(114)
    await description(page).fill('Nota antes de salvar')
    await description(page).press('Home')
    await page.keyboard.press('ArrowUp')
    await expect(title(page)).toBeFocused()
    await title(page).fill('  ')
    await expect(button(editor, 'Salvar alterações')).toBeDisabled()
    await title(page).fill('Trabalho de hoje')
    await page.keyboard.press('Enter')
    await expect(item(page, 'x')).toBeFocused()
    const after = await snapshot(page, 'x')
    expect(after.task.content).toBe('Trabalho de hoje')
    expect(after.task.description).toBe('Nota antes de salvar')
    expect(after.task.dueDate).toBeNull()
  } finally {
    await closeApp(h)
  }
})

test('E120: cancelar é inócuo e salvar as propriedades e o destino da família cria um só passo', async () => {
  const h = await launchApp(sample())
  try {
    const { page } = h
    const before = await snapshot(page)
    const editor = form(page)
    const choose = async () => {
      await edit(page, 'y')
      await button(editor, 'Projeto').click()
      await page.getByRole('option', { name: /Oficina/ }).click()
      await button(editor, 'Prioridade').click()
      await page.getByRole('option', { name: 'Prioridade 1' }).click()
      await button(editor, 'Data').click()
      await page.getByRole('dialog', { name: 'Escolher data' }).getByRole('button', { name: /^Amanhã/ }).click()
      await button(editor, 'Prazo').click()
      await page.getByRole('dialog').getByRole('button', { name: /^Amanhã/ }).click()
      await button(editor, 'Etiquetas').click()
      await page.getByRole('option', { name: 'revisar' }).click()
      await page.getByRole('option', { name: 'ideias' }).click()
      await page.keyboard.press('Escape')
      await button(editor, 'Lembretes').click()
      await button(page, 'Remover lembrete').click()
      await page.getByRole('tab', { name: 'Antes da tarefa' }).click()
      await button(page, 'Adicionar lembrete').click()
      await page.keyboard.press('Escape')
      expect(await snapshot(page)).toEqual(before)
    }
    await choose()
    await button(editor, 'Cancelar').click()
    await button(page.getByRole('alertdialog'), 'Descartar').click()
    expect(await snapshot(page)).toEqual(before)
    await choose()
    await button(editor, 'Salvar alterações').click()
    await expect(editor).toHaveCount(0)
    await expect(row(page, 'sub')).toHaveCount(0)
    const result = await snapshot(page)
    expect(result.task).toMatchObject({
      projectId: 'project', priority: 1, labelIds: ['b'], dayOrder: null, recurrence: 'FREQ=DAILY',
      durationAmount: 45, deadline: result.task.dueDate
    })
    expect(result.task.dueDate).toBeTruthy()
    expect(result.task.dueDate).not.toBe(before.task.dueDate)
    expect(result.others.find(t => t.id === 'sub')).toMatchObject({ projectId: 'project', parentId: 'y' })
    expect(result.reminders).toMatchObject([{ relativeMinutes: 30 }])
    await page.getByRole('complementary').getByRole('button', { name: /^Oficina/ }).first().click()
    await expect(row(page, 'y')).toBeVisible()
    await expect(row(page, 'sub')).toBeVisible()
    await page.keyboard.press('Control+z')
    await expect(row(page, 'y')).toHaveCount(0)
    const undone = await snapshot(page)
    expect(undone.task).toEqual({ ...before.task, updatedAt: expect.any(String) })
    expect(undone.others.find(t => t.id === 'sub')).toMatchObject({ projectId: null, parentId: 'y' })
    expect(undone.reminders).toEqual(before.reminders)
    expect(undone.history.undoSeq).toBe(before.history.undoSeq)
  } finally {
    await closeApp(h)
  }
})

test('E120: outra janela pode mudar outro campo, mas um conflito mantém o rascunho', async () => {
  const h = await launchApp(sample())
  try {
    const { page, app } = h
    const opened = app.waitForEvent('window')
    await page.keyboard.press('Control+Shift+N')
    const other = await opened
    await expect(item(other, 'x')).toBeVisible()
    await page.bringToFront()
    const outside = (values: { content?: string; description?: string }) => other.evaluate(async data => {
      const api = (window as unknown as { rea: DesktopApi }).rea
      const updated = await api.tasks.update({ id: 'x', ...data })
      if (!updated.ok) throw new Error(updated.error)
    }, values)
    await edit(page, 'x')
    await title(page).fill('Alterada na linha')
    await outside({ description: 'Descrição externa' })
    await page.keyboard.press('Enter')
    await expect(item(page, 'x')).toBeFocused()
    expect((await snapshot(page, 'x')).task).toMatchObject({
      content: 'Alterada na linha', description: 'Descrição externa'
    })
    await edit(page, 'x')
    await title(page).fill('Rascunho não salvo')
    await outside({ content: 'Outra janela' })
    const before = await snapshot(page, 'x')
    await page.keyboard.press('Enter')
    await expect(page.getByText(/^A tarefa mudou durante a edição/)).toBeVisible()
    await expect(title(page)).toBeFocused()
    expect(await fieldText(title(page))).toBe('Rascunho não salvo')
    expect(await snapshot(page, 'x')).toEqual(before)
    await page.keyboard.press('Escape')
    await button(page.getByRole('alertdialog'), 'Descartar').click()
    await expect(item(page, 'x')).toContainText('Outra janela')
  } finally {
    await closeApp(h)
  }
})

test('E120: recolher a tarefa mãe e redimensionar não perdem a edição da filha', async () => {
  const h = await launchApp(sample())
  try {
    const { page } = h
    await edit(page, 'sub')
    await title(page).fill('Sobrevive à troca')
    await row(page, 'y').hover()
    await button(row(page, 'y'), 'Recolher subtarefas').click()
    await expect(page.getByText(/^A tarefa saiu da lista/)).toBeVisible()
    expect(await fieldText(title(page))).toBe('Sobrevive à troca')
    await page.setViewportSize({ width: 600, height: 480 })
    await button(row(page, 'y'), 'Expandir subtarefas').click()
    await expect(row(page, 'sub').getByRole('form')).toBeVisible()
    expect(await fieldText(title(page))).toBe('Sobrevive à troca')
    await button(form(page), 'Salvar alterações').click()
    await expect(item(page, 'sub')).toBeFocused()
    await edit(page, 'x')
    expect((await rect(form(page))).slice(2)).toEqual([473, 89])
    await page.keyboard.press('Escape')
  } finally {
    await closeApp(h)
  }
})

test('E120: trocar o idioma nas configurações preserva a edição aberta', async () => {
  const h = await launchApp(sample(), { env: { READO_LANGUAGE: '' } })
  try {
    const { page } = h
    await edit(page, 'x')
    await title(page).fill('Trabalho em curso')
    await button(form(page), 'Prioridade').click()
    await page.getByRole('option', { name: 'Prioridade 1' }).click()
    await page.getByRole('complementary').getByRole('button', { name: /ReaDo/ }).first().click()
    await page.getByRole('menuitem', { name: /Configurações/ }).click()
    await page.getByRole('combobox', { name: 'Idioma' }).selectOption('en')
    await expect(page.getByRole('combobox', { name: 'Language' })).toHaveValue('en')
    await page.keyboard.press('Escape')
    const editor = page.getByRole('form', { name: 'Edit task' })
    await expect(editor).toBeVisible({ timeout: 2000 })
    expect(await fieldText(editor.getByRole('textbox').first())).toBe('Trabalho em curso')
    await button(editor, 'Save changes').click()
    await expect(item(page, 'x')).toBeFocused()
    expect((await snapshot(page, 'x')).task).toMatchObject({ content: 'Trabalho em curso', priority: 1 })
  } finally {
    await closeApp(h)
  }
})

test('E120: um aviso retirado em outra janela não bloqueia o salvamento', async () => {
  const h = await launchApp(sample())
  try {
    const { page, app } = h
    const opened = app.waitForEvent('window')
    await page.keyboard.press('Control+Shift+N')
    const other = await opened
    await expect(item(other, 'y')).toBeVisible()
    await page.bringToFront()
    await edit(page, 'y')
    await title(page).fill('Alterada na lista')
    await button(form(page), 'Lembretes').click()
    await button(page, 'Remover lembrete').click()
    await page.getByRole('tab', { name: 'Antes da tarefa' }).click()
    await button(page, 'Adicionar lembrete').click()
    await page.keyboard.press('Escape')
    await other.evaluate(async () => {
      const { rea } = window as unknown as { rea: DesktopApi }
      const r = await rea.reminders.delete('time')
      if (!r.ok) throw new Error(r.error)
      const add = await rea.reminders.create({ taskId: 'y', relativeMinutes: 60 })
      if (!add.ok) throw new Error(add.error)
    })
    await expect(button(form(page), 'Lembretes')).toHaveAccessibleDescription(/1 hora antes/, { timeout: 3000 })
    await button(form(page), 'Salvar alterações').click()
    await expect(item(page, 'y')).toBeFocused()
    const after = await snapshot(page)
    expect(after.task.content).toBe('Alterada na lista')
    expect(after.reminders.map(r => r.relativeMinutes)).toEqual([60, 30])
    await page.keyboard.press('Control+z')
    await expect.poll(async () => (await snapshot(page)).reminders.map(r => r.relativeMinutes)).toEqual([60])
  } finally {
    await closeApp(h)
  }
})

test('E120: a hora prevista de um lembrete absoluto reflete o novo dia antes de salvar', async () => {
  const h = await launchApp(sample())
  try {
    const { page } = h
    await page.evaluate(async () => {
      const { rea } = window as unknown as { rea: DesktopApi }
      const add = await rea.reminders.create({ taskId: 'y', remindAt: '2040-07-03T12:00:00Z' })
      if (!add.ok) throw new Error(add.error)
    })
    await edit(page, 'y')
    const reminders = button(form(page), 'Lembretes')
    await expect(reminders).toHaveAccessibleDescription(/jul/i)
    const before = await reminders.getAttribute('title')
    await button(form(page), 'Data').click()
    await page.getByRole('dialog', { name: 'Escolher data' }).getByRole('button', { name: /^Amanhã/ }).click()
    await expect(reminders).not.toHaveAttribute('title', before!, { timeout: 1700 })
    const preview = await reminders.getAttribute('title')
    await button(form(page), 'Salvar alterações').click()
    await expect(item(page, 'y')).toBeFocused()
    await edit(page, 'y')
    await expect(reminders).toHaveAttribute('title', preview!)
  } finally {
    await closeApp(h)
  }
})

test('E120: a busca reconhece a etiqueta sem acento e não cria duplicatas', async () => {
  const h = await launchApp(sample())
  try {
    const { page } = h
    await edit(page, 'x')
    await button(form(page), 'Mais ações').click()
    await page.getByRole('menuitem', { name: /^Etiquetas/ }).click()
    const input = page.getByRole('combobox', { name: 'Adicionar etiqueta' })
    await input.fill('cafe')
    const found = page.getByRole('option', { name: 'Café' })
    await expect(found).toBeVisible({ timeout: 1600 })
    await expect(page.getByRole('option', { name: /Criar a etiqueta/ })).toHaveCount(0)
    await input.press('Enter')
    await expect(found).toHaveAttribute('aria-selected', 'true')
    await input.fill('Vistoria')
    await input.press('Enter')
    await expect(page.getByRole('option', { name: 'Vistoria' })).toHaveAttribute('aria-selected', 'true')
    await page.keyboard.press('Escape')
    await button(form(page), 'Salvar alterações').click()
    await expect(item(page, 'x')).toBeFocused()
    await expect(item(page, 'x')).toContainText('Vistoria')
    const { task } = await snapshot(page, 'x')
    expect(task.labelIds).toHaveLength(2)
    expect(task.labelIds).toContain('c')
  } finally {
    await closeApp(h)
  }
})

test('E120: o foco tem destino após mover a única tarefa', async () => {
  const h = await launchApp(sample())
  try {
    const { page } = h
    const move = async (place: RegExp) => {
      await edit(page, 'x')
      await button(form(page), 'Projeto').click()
      await page.getByRole('option', { name: place }).click()
      await button(form(page), 'Salvar alterações').click()
      await expect(row(page, 'x')).toHaveCount(0)
    }
    await move(/Oficina/)
    await page.getByRole('complementary').getByRole('button', { name: /^Oficina/ }).first().click()
    await move(/Entrada/)
    await expect(page.getByRole('main')).toBeFocused({ timeout: 1500 })
  } finally {
    await closeApp(h)
  }
})

const selectAll = async (field: Locator) => {
  await field.focus()
  await field.press('Control+a')
}
const toolbar = (page: Page) => page.getByRole('toolbar', { name: 'Formatação' })
const linkBox = (page: Page) => page.getByRole('dialog', { name: 'Adicionar link' })
const waitForTools = async (page: Page) => expect(toolbar(page)).toBeVisible({ timeout: 1800 })

for (const colorScheme of ['light', 'dark'] as const) {
  test('E120: formatação visual no título e na descrição em ' + colorScheme, async () => {
    const h = await launchApp(sample())
    try {
      const { page } = h
      await page.emulateMedia({ colorScheme })
      await edit(page, 'x')
      const field = title(page)
      await selectAll(field)
      await waitForTools(page)
      const tools = toolbar(page)
      expect((await rect(tools)).slice(2)).toEqual([196, 36])
      await expect(tools.getByRole('button')).toHaveCount(5)
      await expect(tools).toHaveCSS('background-color', colorScheme === 'light' ? 'rgb(40, 40, 40)' : 'rgb(64, 64, 64)')
      await expect(tools).toHaveCSS('border-radius', '6px')
      const bold = button(tools, 'Negrito')
      await expect(bold).toHaveAttribute('aria-pressed', 'false')
      expect((await rect(bold)).slice(2)).toEqual([24, 24])
      await bold.click()
      await expect(field.locator('strong')).toHaveText('Primeira')
      await expect(bold).toHaveAttribute('aria-pressed', 'true')
      await expect(field).toBeFocused()
      await page.keyboard.press('Control+i')
      await expect(field.locator('strong em')).toHaveText('Primeira')
      await page.keyboard.press('Control+z')
      await expect(field.locator('em')).toHaveCount(0)
      await expect(field.locator('strong')).toHaveText('Primeira')
      await expect(item(page, 'y')).toBeVisible()
      await page.keyboard.press('Control+y')
      await expect(field.locator('strong em')).toHaveText('Primeira')
      await page.keyboard.press('ArrowRight')
      await expect(tools).toBeHidden()
      await page.keyboard.press('ArrowDown')
      const note = description(page)
      await expect(note).toBeFocused()
      await note.fill('Instruções')
      await selectAll(note)
      await waitForTools(page)
      expect((await rect(tools)).slice(2)).toEqual([336, 36])
      await expect(tools.getByRole('button')).toHaveCount(10)
      await button(tools, 'Título 1').click()
      await expect(note.locator('[data-line="h1"]')).toHaveCSS('font-size', '18.9px')
      await page.keyboard.press('Control+Alt+2')
      await expect(note.locator('[data-line="h2"]')).toHaveCSS('font-size', '16.8px')
      await page.keyboard.press('Control+Shift+8')
      await expect(note.locator('[data-line="bullet"]')).toHaveCSS('padding-left', '28px')
      await page.keyboard.press('Control+Shift+7')
      await expect(note.locator('[data-line="ordered"]')).toHaveCount(1)
      await button(tools, 'Citação').click()
      await expect(note.locator('[data-line="quote"]')).toHaveCSS('padding-left', '16px')
      await button(form(page), 'Salvar alterações').click()
      await expect(item(page, 'x').locator('strong em')).toHaveText('Primeira')
      const after = await snapshot(page, 'x')
      expect(after.task).toMatchObject({ content: '**_Primeira_**', description: '> Instruções' })
      await edit(page, 'x')
      await expect(title(page).locator('strong em')).toHaveText('Primeira')
      await expect(description(page).locator('[data-line="quote"]')).toHaveText('Instruções')
      await page.keyboard.press('Escape')
      expect(await snapshot(page, 'x')).toEqual(after)
    } finally {
      await closeApp(h)
    }
  })
}

test('E120: link no detalhe não grava ao abrir, rejeita endereços indevidos e devolve o foco', async () => {
  const h = await launchApp(sample())
  try {
    const { page } = h
    const before = await snapshot(page, 'x')
    await item(page, 'x').click()
    const panel = details(page)
    const note = panel.getByRole('textbox', { name: 'Descrição da tarefa' })
    await expect(button(panel, 'Fechar detalhes')).toBeFocused()
    await note.fill('Meu guia')
    await expect(note).toBeFocused({ timeout: 1700 })
    await selectAll(note)
    await page.keyboard.press('Control+k')
    const dialog = linkBox(page)
    await expect(dialog).toBeVisible({ timeout: 1700 })
    expect((await rect(dialog)).slice(2)).toEqual([300, 227])
    const address = dialog.getByRole('textbox', { name: 'Link', exact: true })
    await expect(address).toBeFocused()
    await expect(dialog.getByRole('textbox', { name: 'Texto' })).toHaveValue('Meu guia')
    expect((await rect(address)).slice(2)).toEqual([268, 32])
    await address.fill('javascript:alert(1)')
    await expect(button(dialog, 'Aplicar')).toBeDisabled()
    expect(await snapshot(page, 'x')).toEqual(before)
    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
    await expect(note).toBeFocused()
    expect(await fieldText(note)).toBe('Meu guia')
    await waitForTools(page)
    await button(toolbar(page), 'Adicionar link').click()
    await address.fill('https://example.org/guia')
    await button(dialog, 'Aplicar').click()
    await expect(note).toBeFocused()
    await expect(note.locator('[data-mark="link"]')).toHaveText('Meu guia')
    expect(await snapshot(page, 'x')).toEqual(before)
    await panel.getByRole('textbox', { name: 'Conteúdo da tarefa' }).focus()
    expect(await snapshot(page, 'x')).toEqual(before)
    await button(panel, 'Salvar').click()
    await expect(panel.getByRole('link', { name: 'Meu guia' })).toHaveAttribute('href', 'https://example.org/guia')
    await expect.poll(async () => (await snapshot(page, 'x')).task.description).toBe('[Meu guia](https://example.org/guia)')
  } finally {
    await closeApp(h)
  }
})

test('E120: teclado no Q, barra por Alt+F10, lista no texto longo e desfazer local', async () => {
  const h = await launchApp(sample())
  try {
    const { page } = h
    await page.keyboard.press('q')
    const dialog = page.getByRole('dialog', { name: 'Adicionar tarefa' })
    const field = dialog.getByRole('textbox', { name: 'Adicionar tarefa' })
    await field.fill('Tarefa pronta')
    await selectAll(field)
    await waitForTools(page)
    await page.keyboard.press('Alt+F10')
    await expect(button(toolbar(page), 'Negrito')).toBeFocused()
    await page.keyboard.press('ArrowRight')
    await expect(button(toolbar(page), 'Itálico')).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(field).toBeFocused()
    await expect(field.locator('em')).toHaveText('Tarefa pronta')
    await page.keyboard.press('Control+z')
    await expect(field.locator('em')).toHaveCount(0)
    await selectAll(field)
    await page.keyboard.press('Control+Shift+x')
    await expect(field.locator('s')).toHaveText('Tarefa pronta')
    await page.keyboard.press('End')
    await page.keyboard.press('ArrowDown')
    const note = dialog.getByRole('textbox', { name: 'Descrição' })
    await note.fill('Um\nDois')
    await selectAll(note)
    await page.keyboard.press('Control+Shift+7')
    await expect(note.locator('[data-line="ordered"]')).toHaveCount(2)
    await page.keyboard.press('Enter')
    await expect(dialog).toHaveCount(0)
    const added = page.locator('main [data-row-focus]').filter({ hasText: 'Tarefa pronta' })
    await expect(added.locator('s')).toHaveText('Tarefa pronta')
    await added.click()
    await expect(details(page).locator('ol li')).toHaveText(['Um', 'Dois'])
  } finally {
    await closeApp(h)
  }
})

test('E120: a formatação de comentário não chega aos atalhos da tarefa, HTML externo fica inerte', async () => {
  const h = await launchApp(sample())
  try {
    const { page, app } = h
    const requests: string[] = []
    await page.route(/^(https?|ftp):/, route => {
      requests.push(route.request().resourceType())
      return route.abort()
    })
    await item(page, 'x').click()
    await button(details(page), 'Comentar').click()
    const field = details(page).getByRole('textbox', { name: 'Adicionar comentário' })
    await field.focus()
    await app.evaluate(({ clipboard, ClipboardItem }) => clipboard.write([new ClipboardItem({
      'text/plain': new Blob(['Trecho local'], { type: 'text/plain' }),
      'text/html': new Blob(['<img src="https://example.org/local.png"><b>HTML externo</b>'], { type: 'text/html' })
    })]))
    await page.keyboard.press('Control+v')
    await expect.poll(() => fieldText(field)).toBe('Trecho local')
    await selectAll(field)
    await page.keyboard.press('Control+e')
    await expect(field.locator('code')).toHaveText('Trecho local', { timeout: 1700 })
    await expect(field.locator('img,b')).toHaveCount(0)
    await expect(form(page)).toHaveCount(0)
    await button(details(page), 'Comentar').click()
    await expect(details(page).locator('code')).toHaveText('Trecho local')
    expect(requests).toEqual([])
    const comments = await page.evaluate(async () => (window as unknown as { rea: DesktopApi }).rea.comments.list('x'))
    if (!comments.ok) throw new Error(comments.error)
    expect(comments.data[0].content).toBe('`Trecho local`')
  } finally {
    await closeApp(h)
  }
})

test('E120: a Adição rápida quebra o título e converte Markdown enquanto se escreve', async () => {
  const h = await launchApp(sample())
  try {
    const { page } = h
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.keyboard.press('q')
    const dialog = page.getByRole('dialog', { name: 'Adicionar tarefa' })
    const field = dialog.getByRole('textbox', { name: 'Adicionar tarefa' })
    await field.fill('Exemplo para medir '.repeat(6))
    await expect.poll(async () => (await rect(dialog)).slice(2), { timeout: 1800 }).toEqual([580, 120])
    expect((await rect(field)).slice(2)).toEqual([546, 46])
    await field.fill('')
    await field.pressSequentially('**Palavra** e _item_ ~~trecho~~ `nota`')
    await expect(field.locator('strong')).toHaveText('Palavra', { timeout: 1600 })
    await expect(field.locator('strong')).toHaveCSS('font-weight', '700')
    await expect(field.locator('em')).toHaveText('item')
    await expect(field.locator('s')).toHaveText('trecho')
    await expect(field.locator('code')).toHaveText('nota')
    await selectAll(field)
    await waitForTools(page)
    await page.keyboard.press('Tab')
    await expect(button(dialog, 'Ações da tarefa')).toBeFocused()
    await field.press('End')
    await page.keyboard.press('ArrowDown')
    const note = dialog.getByRole('textbox', { name: 'Descrição' })
    await note.pressSequentially('# Título')
    await expect(note.locator('[data-line="h1"]')).toHaveText('Título')
    await page.keyboard.press('Shift+Enter')
    await page.keyboard.type('**Texto**')
    await expect(note.locator('strong')).toHaveCSS('font-weight', '600')
    await page.keyboard.press('Enter')
    await expect(dialog).toHaveCount(0)
    const created = (await snapshot(page)).others.find(t => t.content.includes('Palavra'))
    expect(created).toMatchObject({
      content: '**Palavra** e _item_ ~~trecho~~ `nota`',
      description: '# Título\n**Texto**'
    })
  } finally {
    await closeApp(h)
  }
})

test('E120: editar no meio da descrição mantém as demais linhas e conserva o prefixo do nome', async () => {
  const text = [
    'Veja _aqui_ e *ali*', '', '3) item', '8. outro', '  + marcador', '  ', '>sem espaço',
    '![foto](https://example.org/i.png)', 'https://example.org', '```ts', '  _não_  **formatar**', '```', ''
  ].join('\n')
  const h = await launchApp(sample(text))
  try {
    const { page } = h
    await edit(page, 'y')
    const name = (await snapshot(page)).task.content
    await selectAll(title(page))
    await page.keyboard.press('Control+b')
    await expect(title(page).locator('strong')).toHaveText(name.slice(2))
    const note = description(page)
    await note.locator('[data-line="ordered"]').first().click()
    await page.keyboard.press('Home')
    await page.keyboard.type('novo ')
    await button(form(page), 'Salvar alterações').click()
    await expect(item(page, 'y')).toBeFocused()
    const result = await snapshot(page)
    expect(result.task.description).toBe(text.replace('3) item', '3) novo item'))
    expect(result.task.content).toBe('* **' + name.slice(2) + '**')
    await expect(row(page, 'y').getByRole('button', { name: 'Concluir tarefa' })).toHaveCount(0)
  } finally {
    await closeApp(h)
  }
})

test('E120: a lista exibe o estilo da descrição sem mostrar seus marcadores', async () => {
  const h = await launchApp(sample('## **Instruções** para _hoje_\nMais texto'))
  try {
    const { page } = h
    const task = item(page, 'y')
    await expect(task.locator('strong')).toHaveText('Instruções', { timeout: 2100 })
    await expect(task.locator('em')).toHaveText('hoje')
    await expect(task).not.toContainText('##')
    await expect(task).not.toContainText('**')
  } finally {
    await closeApp(h)
  }
})

test('E120: comentário do projeto mantém o formato, o link e a edição ao cancelar com Esc', async () => {
  const h = await launchApp(sample())
  try {
    const { page } = h
    await page.getByRole('complementary').getByRole('button', { name: /^Oficina/ }).first().click()
    await button(page.getByRole('main'), 'Comentários').click()
    const dialog = page.getByRole('dialog', { name: 'Comentários de Oficina' })
    const note = dialog.getByRole('textbox', { name: 'Comentário do projeto' })
    await note.fill('Plano do dia')
    await selectAll(note)
    await page.keyboard.press('Control+b')
    await expect(note.locator('strong')).toHaveText('Plano do dia', { timeout: 2000 })
    await page.keyboard.press('Control+k')
    await linkBox(page).getByRole('textbox', { name: 'Link', exact: true }).fill('https://example.org/plano')
    await page.keyboard.press('Enter')
    await expect(note).toBeFocused()
    await button(dialog, 'Comentar').click()
    const link = dialog.getByRole('link', { name: 'Plano do dia' })
    await expect(link.locator('strong')).toHaveText('Plano do dia')
    const editComment = async () => {
      await dialog.locator('li').first().hover()
      await button(dialog, 'Mais ações do comentário').click()
      await page.getByRole('menuitem', { name: 'Editar comentário' }).click()
      return dialog.getByRole('textbox', { name: 'Texto do comentário' })
    }
    const field = await editComment()
    await selectAll(field)
    await page.keyboard.press('Control+i')
    await page.keyboard.press('Escape')
    await expect(field).toHaveCount(0)
    await expect(link.locator('em')).toHaveCount(0)
    await editComment()
    await selectAll(field)
    await page.keyboard.press('Control+Shift+x')
    await page.keyboard.press('Control+Enter')
    await expect(link.locator('s')).toHaveText('Plano do dia')
    await expect(link).toHaveAttribute('href', 'https://example.org/plano')
  } finally {
    await closeApp(h)
  }
})

test('E120: Q aceita título com comandos literais formatados e reconhece os externos', async () => {
  const h = await launchApp(sample())
  try {
    const { page } = h
    await page.keyboard.press('q')
    const dialog = page.getByRole('dialog', { name: 'Adicionar tarefa' })
    const field = dialog.getByRole('textbox', { name: 'Adicionar tarefa' })
    await field.fill('Ver hoje p1 #Oficina')
    await selectAll(field)
    await page.keyboard.press('Control+b')
    await expect(field.locator('strong')).toHaveText('Ver hoje p1 #Oficina')
    await page.keyboard.press('End')
    await expect(page.getByRole('listbox')).toHaveCount(0)
    await field.pressSequentially(' p2')
    await field.press('Enter')
    await expect(dialog).toHaveCount(0)
    const created = (await snapshot(page)).others.find(t => t.content.includes('Ver '))
    expect(created).toMatchObject({ content: '**Ver hoje p1 #Oficina**', priority: 2, dueDate: null, projectId: null })
  } finally {
    await closeApp(h)
  }
})

test('E120: recortar e colar mantém destino, marcas, blocos e uma quebra por linha', async () => {
  const raw = '# **Manual**\n[Leia aqui](https://example.org/guia)'
  const h = await launchApp(sample(raw))
  try {
    const { page, app } = h
    await edit(page, 'y')
    const field = description(page)
    await selectAll(field)
    await field.press('Control+x')
    await expect.poll(() => fieldText(field)).toMatch(/^\s*$/)
    expect(await app.evaluate(({ clipboard }) => clipboard.readText())).toBe(raw)
    await field.press('Control+v')
    await expect(field.locator('[data-mark="link"]')).toHaveText('Leia aqui', { timeout: 1750 })
    await expect(field.locator('[data-line="h1"] strong')).toHaveText('Manual')
    await field.press('End')
    await page.keyboard.insertText(' e mais')
    await button(form(page), 'Salvar alterações').click()
    await expect.poll(async () => (await snapshot(page)).task.description).toBe(raw + ' e mais')
  } finally {
    await closeApp(h)
  }
})

test('E120: colar sinal no meio de uma linha mantém todos os caracteres', async () => {
  const h = await launchApp(sample('Valor X'))
  try {
    const { page, app } = h
    await edit(page, 'y')
    const field = description(page)
    await field.focus()
    await field.press('End')
    await field.press('Shift+ArrowLeft')
    await app.evaluate(({ clipboard }) => clipboard.writeText('- 5'))
    await field.press('Control+v')
    await expect.poll(() => fieldText(field), { timeout: 1500 }).toBe('Valor - 5')
    await app.evaluate(({ clipboard }) => clipboard.writeText(' > 3\n## Medição'))
    await field.press('Control+v')
    await expect(field.locator('[data-line="h2"]')).toHaveText('Medição')
    await button(form(page), 'Salvar alterações').click()
    await expect.poll(async () => (await snapshot(page)).task.description).toBe('Valor - 5 > 3\n## Medição')
  } finally {
    await closeApp(h)
  }
})

test('E120: Enter em remover link e dois Esc após o menu da barra devolvem o foco', async () => {
  const h = await launchApp(sample('[Leia](https://example.org)'))
  try {
    const { page } = h
    await edit(page, 'y')
    const field = description(page)
    await selectAll(field)
    await field.press('Control+k')
    const unlink = button(linkBox(page), 'Remover link')
    await unlink.focus()
    await page.keyboard.press('Enter')
    await expect(field.locator('[data-mark="link"]')).toHaveCount(0, { timeout: 1650 })
    await expect(field).toHaveText('Leia')
    await field.press('Control+z')
    await expect(field.locator('[data-mark="link"]')).toHaveText('Leia')
    await selectAll(field)
    await waitForTools(page)
    await field.press('Alt+F10')
    await page.keyboard.press('End')
    await expect(button(toolbar(page), 'Adicionar link')).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(linkBox(page)).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(field).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(form(page)).toHaveCount(0, { timeout: 1800 })
    await expect(item(page, 'y')).toBeFocused()
  } finally {
    await closeApp(h)
  }
})

test('E120: colar um nome longo no detalhe preserva o título e o excedente na mesma gravação', async () => {
  const h = await launchApp(sample())
  try {
    const { page, app } = h
    await item(page, 'x').click()
    const field = details(page).getByRole('textbox', { name: 'Conteúdo da tarefa' })
    const main = 'A'.repeat(2000)
    const extra = 'Excedente'
    await selectAll(field)
    await app.evaluate(({ clipboard }, raw) => clipboard.writeText(raw), main + extra)
    await field.press('Control+v')
    await expect(details(page).getByRole('textbox', { name: 'Descrição da tarefa' })).toHaveText(extra, { timeout: 2000 })
    expect((await snapshot(page, 'x')).task.content).toBe('Primeira')
    expect((await snapshot(page, 'x')).task.description).toBe('')
    await button(details(page), 'Salvar').click()
    await expect.poll(async () => (await snapshot(page, 'x')).task.description, { timeout: 2400 }).toBe(extra)
    await expect(field).toBeFocused()
    const saved = await snapshot(page, 'x')
    expect(saved.task.content.length).toBe(2000)
    expect(saved.task.content).toBe(main)
    await expect(field).toHaveText(main)
    await field.press('Enter')
    await button(details(page), 'Fechar detalhes').click()
    await page.keyboard.press('Control+z')
    await expect.poll(async () => (await snapshot(page, 'x')).task.content).toBe('Primeira')
    expect((await snapshot(page, 'x')).task.description).toBe('')
  } finally {
    await closeApp(h)
  }
})

test('E120: a conversão do último marcador mantém o destino de um link já reconhecido', async () => {
  const h = await launchApp(sample(''))
  try {
    const { page } = h
    await edit(page, 'x')
    const raw = '**[guia](https://example.org)**'
    await selectAll(title(page))
    await title(page).pressSequentially(raw)
    await expect(title(page).locator('strong')).toHaveText('guia', { timeout: 1550 })
    await expect(title(page).locator('[data-mark="link"]')).toHaveText('guia', { timeout: 1550 })
    await title(page).press('Enter')
    await expect.poll(async () => (await snapshot(page, 'x')).task.content).toBe(raw)
  } finally {
    await closeApp(h)
  }
})

test('E120: arrastar a seleção na descrição move uma cópia mantendo o formato', async () => {
  const h = await launchApp(sample('**Guia** para ler'))
  try {
    const { page } = h
    await edit(page, 'y')
    const field = description(page)
    await field.focus()
    await field.press('Home')
    for (let i = 0; i < 4; i++) await field.press('Shift+ArrowRight')
    await waitForTools(page)
    expect(await page.evaluate(() => window.getSelection()?.toString())).toBe('Guia')
    const [x, y, w, h1] = await rect(field.locator('strong'))
    const end = await rect(field)
    await page.mouse.move(x + w / 2, y + h1 / 2)
    await page.mouse.down()
    await page.mouse.move(x + 30 + w, y + h1 / 2, { steps: 6 })
    await page.mouse.move(end[0] + end[2] - 20, y + h1 / 2, { steps: 12 })
    await page.mouse.up()
    await expect.poll(() => fieldText(field), { timeout: 1850 }).toBe(' para lerGuia')
    await expect(field.locator('strong')).toHaveText('Guia')
    await button(form(page), 'Salvar alterações').click()
    await expect.poll(async () => (await snapshot(page)).task.description).toBe(' para ler**Guia**')
  } finally {
    await closeApp(h)
  }
})

for (const layout of ['Painel', 'Calendário'] as const) {
  test('E120: formato dos textos da tarefa no ' + layout, async () => {
    const profile = createProfile()
    const path = join(profile, 'exemplo.json')
    writeFileSync(path, new BackupBuilder()
      .setting('language', 'pt-BR')
      .project('pr', 'Exemplos')
      .task('item', 'Meu **guia**', {
        project_id: 'pr', due_date: todayInAppZone(), description: '- _Resumo_ da tarefa\nMais aqui'
      }).toJSON())
    runBackupImport(profile, path)
    const h = await launchApp(profile)
    try {
      const { page } = h
      await page.getByRole('complementary').getByRole('button', { name: /^Exemplos/ }).first().click()
      await setLayout(page, layout)
      const main = page.getByRole('main')
      await expect(main.locator('strong').filter({ hasText: 'guia' })).toBeVisible({ timeout: 2000 })
      if (layout === 'Painel') {
        await expect(main.getByRole('article').locator('em')).toHaveText('Resumo', { timeout: 1850 })
        await expect(main.getByRole('article')).not.toContainText('Mais aqui')
      }
    } finally {
      await closeApp(h)
    }
  })
}

for (const key of ['content', 'description'] as const) {
  test('E120: no detalhe a mudança em outra janela conserva as duas versões de ' + key, async () => {
    const h = await launchApp(sample())
    try {
      const { page, app } = h
      const opened = app.waitForEvent('window')
      await page.keyboard.press('Control+Shift+N')
      const other = await opened
      await expect(item(other, 'x')).toBeVisible()
      await page.bringToFront()
      await item(page, 'x').click()
      const panel = details(page)
      const name = key === 'content' ? 'Conteúdo da tarefa' : 'Descrição da tarefa'
      const field = panel.getByRole('textbox', { name })
      await field.fill('Rascunho do detalhe')
      await selectAll(field)
      await field.press('Control+b')
      await other.evaluate(async fieldName => {
        const api = (window as unknown as { rea: DesktopApi }).rea
        const saved = await api.tasks.update({ id: 'x', [fieldName]: 'Versão externa' })
        if (!saved.ok) throw new Error(saved.error)
      }, key)
      await expect(row(page, 'x')).toContainText('Versão externa')
      await expect(field.locator('strong')).toHaveText('Rascunho do detalhe')
      const before = await snapshot(page, 'x')
      if (key === 'content') await field.press('Enter')
      else await page.mouse.click(16, 253)
      await expect(page.getByText(/^A tarefa mudou durante a edição/)).toBeVisible({ timeout: 1800 })
      await expect(field).toBeFocused()
      await expect(field.locator('strong')).toHaveText('Rascunho do detalhe')
      expect(await snapshot(page, 'x')).toEqual(before)
      await field.press('Escape')
      await expect(panel).toContainText('Versão externa')
      await button(panel, 'Fechar detalhes').click()
      await expect(panel).toHaveCount(0)
      expect(await snapshot(page, 'x')).toEqual(before)
    } finally {
      await closeApp(h)
    }
  })
}

test('E120: remoção em outra janela mantém uma cópia local do rascunho do detalhe', async () => {
  const h = await launchApp(sample())
  try {
    const { page, app } = h
    const opened = app.waitForEvent('window')
    await page.keyboard.press('Control+Shift+N')
    const other = await opened
    await expect(item(other, 'x')).toBeVisible()
    await page.bringToFront()
    await item(page, 'x').click()
    const field = details(page).getByRole('textbox', { name: 'Descrição da tarefa' })
    await field.fill('Trecho ainda não salvo')
    await selectAll(field)
    await field.press('Control+b')
    await other.evaluate(async () => {
      const api = (window as unknown as { rea: DesktopApi }).rea
      const removed = await api.tasks.delete('x')
      if (!removed.ok) throw new Error(removed.error)
    })
    await expect(row(page, 'x')).toHaveCount(0)
    const recovery = page.getByRole('dialog', { name: 'Recuperar rascunho' })
    await expect(recovery).toBeVisible({ timeout: 1800 })
    const raw = 'Primeira\n\n**Trecho ainda não salvo**'
    await expect(recovery.getByRole('textbox')).toHaveValue(raw)
    await page.keyboard.press('Escape')
    await button(page.getByRole('alertdialog'), 'Cancelar').click()
    await button(recovery, 'Copiar texto').click()
    await expect.poll(() => app.evaluate(({ clipboard }) => clipboard.readText())).toBe(raw)
    await button(recovery, 'Descartar').click()
    await button(page.getByRole('alertdialog'), 'Descartar').click()
    await expect(recovery).toHaveCount(0)
    expect((await snapshot(page)).others.some(item => item.id === 'x')).toBe(false)
  } finally {
    await closeApp(h)
  }
})

for (const clock of ['09:00', '11:00']) {
  test('E132: ao editar em linha, o limite usa a hora nova no lugar de ' + clock, async () => {
    const profile = createProfile()
    const file = join(profile, 'editar-hora.json')
    const day = '2026-12-03'
    const rule = 'FREQ=HOURLY;UNTIL=20261204T100000Z'
    writeFileSync(file, new BackupBuilder().setting('language', 'pt-BR')
      .task('y', 'Ver a hora', {
        is_recurring: 1, recurrence: rule, due_date: day,
        due_local_time: clock + ':00.000', due_datetime: day + 'T' + clock + ':00-03:00'
      }).toJSON())
    runBackupImport(profile, file)
    const h = await launchApp(profile)
    try {
      const { page } = h
      await edit(page, 'y')
      const date = button(form(page), 'Data')
      const picker = page.getByRole('dialog', { name: 'Escolher data' })
      const hour = picker.getByRole('button', { name: 'Hora', exact: true })
      const time = picker.getByRole('combobox', { name: 'Hora', exact: true })
      const last = picker.locator('[data-day="2026-12-04"]')
      const later = clock === '09:00'
      await date.click()
      await hour.click()
      await time.fill(later ? '11:00' : '09:00')
      await time.press('Enter')
      await expect(picker).toBeHidden()
      await date.click()
      await hour.click()
      await expect(time).toHaveValue(later ? '11:00' : '09:00')
      await last.click()
      if (later) {
        await expect(picker.getByText('Essa data fica depois do fim da repetição')).toBeVisible({ timeout: 1600 })
        await expect(time).toHaveValue('11:00')
        await time.fill('10:00')
        await last.click()
      }
      await expect(picker).toBeHidden({ timeout: 1600 })
      expect((await snapshot(page)).task.dueDate).toBe(day)
      await button(form(page), 'Salvar alterações').click()
      await expect(form(page)).toBeHidden()
      const stored = (await snapshot(page)).task
      expect(stored).toMatchObject({
        dueDate: '2026-12-04', dueDatetime: later ? '2026-12-04T13:00:00.000Z' : '2026-12-04T12:00:00.000Z', recurrence: rule
      })
    } finally {
      await closeApp(h)
    }
  })
}
