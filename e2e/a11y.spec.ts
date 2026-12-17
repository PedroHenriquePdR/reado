import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { IPC } from '../src/shared/ipc'
import { addTask, closeApp, createProject, hold, launchApp, openProductivity, setLayout } from './helpers'

/**
 * Automated accessibility check (plan E37f): no serious or critical axe
 * violation on the main screens, in the light and the dark theme.
 */

async function seriousViolations(page: Page): Promise<string[]> {
  // The resting state: the pointer off the list. Hovered rows put the date
  // colors (the original's) on a darker background, below 4.5:1 (see PLANO).
  await page.mouse.move(0, 0)
  // Legacy mode: Electron cannot open the blank page axe uses otherwise.
  const results = await new AxeBuilder({ page })
    .setLegacyMode(true)
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  return results.violations
    .filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
    .map(
      (violation) =>
        `${violation.id} (${violation.impact}): ${violation.nodes
          .slice(0, 4)
          .map((node) => node.target.join(' '))
          .join(' | ')}`
    )
}

/** Through the sidebar button, as a person would (the store applies it). */
async function setTheme(page: Page, theme: 'light' | 'dark'): Promise<void> {
  const current = await page.evaluate(() => document.documentElement.dataset.theme)
  if (current !== theme) {
    // E66: the theme is in the top button's menu.
    await page.getByRole('complementary').getByRole('button', { name: /ReaDo/ }).first().click()
    await page.getByRole('menuitem', { name: theme === 'dark' ? 'Usar tema escuro' : 'Usar tema claro' }).click()
  }
  await page.waitForFunction((value) => document.documentElement.dataset.theme === value, theme)
}

test.describe('acessibilidade (axe)', () => {
  for (const theme of ['light', 'dark'] as const) {
    test(`telas principais sem violações graves — tema ${theme === 'light' ? 'claro' : 'escuro'}`, async () => {
      const handle = await launchApp()
      try {
        const { page } = handle
        // With priority, label and date, so the row shows every kind of chip.
        await page.keyboard.press('q')
        const quickAdd = page.getByRole('dialog', { name: 'Adicionar tarefa' })
        await expect(quickAdd).toBeVisible()
        await quickAdd
          .getByRole('textbox', { name: 'Adicionar tarefa' })
          .fill('Tarefa para o axe p2 @casa amanhã')
        await quickAdd.getByRole('button', { name: 'Adicionar tarefa' }).click()
        await expect(quickAdd).toBeHidden()
        await expect(page.getByText('Tarefa para o axe', { exact: true })).toBeVisible()
        await addTask(page, 'Outra tarefa sem data')
        await setTheme(page, theme)
        const found: Record<string, string[]> = {}

        found['lista'] = await seriousViolations(page)

        await page.getByText('Tarefa para o axe', { exact: true }).click()
        await expect(page.getByRole('dialog', { name: 'Detalhes da tarefa' })).toBeVisible()
        found['painel'] = await seriousViolations(page)
        const panel = page.getByRole('dialog', { name: 'Detalhes da tarefa' })
        await panel.getByRole('button', { name: 'Comentar', exact: true }).click()
        await expect(panel.getByRole('textbox', { name: 'Adicionar comentário' })).toBeFocused()
        found['comentar'] = await seriousViolations(page)
        await page.keyboard.press('Escape')
        await page.keyboard.press('Escape')
        await page.getByRole('main').getByRole('button', { name: 'Comentários', exact: true }).click()
        const thread = page.getByRole('dialog', { name: 'Comentários de Entrada' })
        await expect(thread.getByRole('textbox', { name: 'Comentário do projeto' })).toBeFocused()
        found['conversa'] = await seriousViolations(page)
        await thread.getByRole('tab', { name: 'Atividade' }).click()
        found['atividade da Entrada'] = await seriousViolations(page)
        await page.keyboard.press('Escape')
        await page.getByRole('button', { name: 'Modelos', exact: true }).click()
        await expect(page.getByRole('dialog', { name: 'Modelos' })).toBeVisible()
        found['modelos'] = await seriousViolations(page)
        await page.keyboard.press('Escape')

        await page.getByRole('complementary').getByRole('button', { name: /ReaDo/ }).first().click()
        await page.getByRole('menuitem', { name: 'Configurações' }).click()
        await expect(page.getByRole('dialog', { name: 'Configurações' })).toBeVisible()
        found['preferências'] = await seriousViolations(page)
        await page.keyboard.press('Escape')

        await page.keyboard.press('q')
        await expect(page.getByRole('dialog', { name: 'Adicionar tarefa' })).toBeVisible()
        found['adicionar'] = await seriousViolations(page)
        const title = page.getByRole('dialog', { name: 'Adicionar tarefa' }).getByRole('textbox', { name: 'Adicionar tarefa' })
        await title.fill('Conferir barra hoje')
        found['barra da adição rápida'] = await seriousViolations(page)
        await title.fill('')
        await page.keyboard.press('Escape')

        await openProductivity(page)
        found['produtividade'] = await seriousViolations(page)
        // E69: Productivity is a modal over the view, as the original.
        await page.keyboard.press('Escape')
        // The helper went through Relatórios; back to the Inbox.
        await page.getByRole('navigation').getByRole('button', { name: /^Entrada/ }).click()

        // The board (E34a): columns as regions, the flag with a label.
        await createProject(page, 'Quadro')
        await page.keyboard.press('q')
        await expect(quickAdd).toBeVisible()
        await quickAdd.getByRole('textbox', { name: 'Adicionar tarefa' }).fill('Cartão do axe p1 @casa amanhã #Quadro')
        await quickAdd.getByRole('button', { name: 'Adicionar tarefa' }).click()
        await expect(quickAdd).toBeHidden()
        await page.getByRole('complementary').getByRole('button', { name: /^Quadro/ }).click()
        await setLayout(page, 'Painel')
        await expect(page.getByRole('region', { name: '(Nenhuma seção)' })).toBeVisible()
        await expect(page.getByRole('img', { name: 'Prioridade 1' })).toBeVisible()
        found['quadro'] = await seriousViolations(page)

        // Screens of v0.7.0 (the release's accessibility pass).
        await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
        await page.keyboard.press('?')
        await expect(page.getByRole('dialog', { name: 'Atalhos de teclado' })).toBeVisible()
        found['ajuda'] = await seriousViolations(page)
        await page.keyboard.press('Escape')

        await page.keyboard.press('Control+k')
        const find = page.getByRole('dialog', { name: 'Buscar' })
        await find.getByRole('combobox').fill('axe')
        await expect(find.getByText('Tarefas', { exact: true })).toBeVisible()
        found['quick find'] = await seriousViolations(page)
        await page.keyboard.press('Escape')

        await page.getByRole('button', { name: /^Mostrar(: \d+)?$/ }).click()
        await expect(page.getByRole('dialog', { name: 'Opções de visão' })).toBeVisible()
        found['mostrar'] = await seriousViolations(page)
        const display = page.getByRole('dialog', { name: 'Opções de visão' })
        for (const name of ['Classificar', 'Prioridade', 'Etiqueta']) {
          await display.getByRole('combobox', { name, exact: true }).click()
          await expect(display.getByRole('listbox', { name, exact: true })).toBeVisible()
          found['mostrar ' + name] = await seriousViolations(page)
          await page.keyboard.press('Escape')
          await expect(display).toBeVisible()
        }
        await page.keyboard.press('Escape')

        await page.keyboard.press('g')
        await page.keyboard.press('p')
        await expect(page.getByRole('dialog', { name: 'Abrir um projeto…' })).toBeVisible()
        found['abrir projeto'] = await seriousViolations(page)
        await page.keyboard.press('Escape')

        await page.keyboard.press('g')
        await page.keyboard.press('u')
        await page.getByRole('main').getByRole('button', { name: /^\p{Lu}\p{Ll}+ \d{4}$/u }).click()
        await expect(page.getByRole('dialog', { name: 'Ir para um dia' })).toBeVisible()
        found['minicalendário de Em breve'] = await seriousViolations(page)
        await page.keyboard.press('Escape')
        await setLayout(page, 'Calendário')
        await page.getByRole('button', { name: 'Semana', exact: true }).click()
        // On a Sunday "amanhã" falls outside the week shown: a task for today
        // keeps a chip in a day cell whatever the weekday (E57, fix).
        await page.keyboard.press('q')
        const todayAdd = page.getByRole('dialog', { name: 'Adicionar tarefa' })
        await todayAdd.getByRole('textbox', { name: 'Adicionar tarefa' }).fill('Chip do calendário hoje')
        await todayAdd.getByRole('button', { name: 'Adicionar tarefa' }).click()
        await expect(todayAdd).toBeHidden()
        const chip = page.getByRole('gridcell').getByRole('button', { name: 'Chip do calendário', exact: true })
        await expect(chip).toBeVisible()
        await expect(chip).toHaveAccessibleDescription(/Enter para abrir.*Esc cancela/)
        found['calendário semanal'] = await seriousViolations(page)
        await page.getByRole('button', { name: 'Mês', exact: true }).click()
        await expect(page.locator('[data-month-scroll]')).toBeVisible()
        found['calendário mensal'] = await seriousViolations(page)

        await page.keyboard.press('g')
        await page.keyboard.press('c')
        await expect(page.getByRole('heading', { level: 1, name: 'Concluídas' })).toBeVisible()
        found['concluídas'] = await seriousViolations(page)
        const reports = page.getByRole('main')
        await reports.getByRole('button', { name: 'Projeto: Todos os projetos' }).click()
        await expect(page.getByRole('combobox', { name: 'Buscar projeto' })).toBeFocused()
        found['filtro de projetos'] = await seriousViolations(page)
        await page.keyboard.press('Escape')
        await reports.getByRole('button', { name: 'Data: Qualquer data' }).click()
        await expect(page.getByRole('dialog', { name: 'Filtrar por data' })).toBeVisible()
        found['período'] = await seriousViolations(page)
        await page.keyboard.press('Escape')
        await page.getByRole('button', { name: 'Projetos arquivados' }).click()
        await expect(reports.getByRole('searchbox')).toBeVisible()
        found['arquivo'] = await seriousViolations(page)

        // v0.8.0: the Activity view (E25e), with its action filter open.
        await page.getByRole('complementary').getByRole('button', { name: /^Quadro/ }).click()
        await page.getByRole('button', { name: 'Ações do projeto' }).click()
        await page.getByRole('menuitem', { name: 'Visualizar atividade' }).click()
        await expect(page.getByRole('heading', { level: 1, name: /^Relatórios/ })).toBeVisible()
        await page.getByRole('button', { name: 'Todas as ações' }).click()
        await expect(page.getByRole('dialog', { name: 'Filtrar por ação' })).toBeVisible()
        found['atividade'] = await seriousViolations(page)
        await page.keyboard.press('Escape')

        // v0.8.0: Productivity as the original's (E26), the CSV export
        // dialog (E49) and the project menu opened from the sidebar.
        await openProductivity(page)
        await page.getByRole('tab', { name: 'Karma' }).click()
        found['produtividade (karma)'] = await seriousViolations(page)
        // E69: Productivity is a modal over the view, as the original.
        await page.keyboard.press('Escape')

        const quadro = page.getByRole('complementary').getByRole('button', { name: /^Quadro/ })
        await quadro.hover()
        await page.getByRole('button', { name: 'Mais ações de Quadro' }).click()
        await expect(page.getByRole('menu', { name: 'Ações do projeto' })).toBeVisible()
        found['menu do projeto (barra lateral)'] = await seriousViolations(page)
        await page.getByRole('menuitem', { name: 'Importar e exportar' }).click()
        await page.getByRole('menuitem', { name: 'Exportar para CSV' }).click()
        await expect(page.getByRole('alertdialog', { name: 'Exportar como CSV' })).toBeVisible()
        found['exportar CSV'] = await seriousViolations(page)
        await page.keyboard.press('Escape')

        // v0.9.0: the preferences in two panes (E50), every section, and the
        // shortcut recorder while recording (E27a).
        await page.getByRole('complementary').getByRole('button', { name: /ReaDo/ }).first().click()
        await page.getByRole('menuitem', { name: 'Configurações' }).click()
        const preferences = page.getByRole('dialog', { name: 'Configurações' })
        const sections = preferences.getByRole('navigation', { name: 'Seções das preferências' })
        for (const section of ['Geral', 'Desktop', 'Tema', 'Barra lateral', 'Adição rápida', 'Produtividade', 'Lembretes', 'Notificações', 'Backups', 'Atualizações']) {
          await sections.getByRole('button', { name: section, exact: true }).click()
          found[`preferências: ${section}`] = await seriousViolations(page)
        }
        const search = sections.getByRole('combobox', { name: 'Buscar' })
        await search.fill('a')
        await expect(sections.getByRole('listbox')).toBeVisible()
        found['sugestões das preferências'] = await seriousViolations(page)
        await search.press('Escape')
        await expect(sections.getByRole('listbox')).toHaveCount(0)
        await sections.getByRole('button', { name: 'Desktop', exact: true }).click()
        await preferences.getByRole('button', { name: /^Mostrar \/ ocultar o ReaDo/ }).click()
        found['gravador de atalho'] = await seriousViolations(page)
        await page.keyboard.press('Escape')
        await page.keyboard.press('Escape')

        expect(found).toEqual({
          lista: [],
          painel: [],
          comentar: [],
          conversa: [],
          'atividade da Entrada': [],
          modelos: [],
          preferências: [],
          adicionar: [],
          'barra da adição rápida': [],
          produtividade: [],
          quadro: [],
          ajuda: [],
          'quick find': [],
          mostrar: [],
          'mostrar Classificar': [],
          'mostrar Prioridade': [],
          'mostrar Etiqueta': [],
          'abrir projeto': [],
          'minicalendário de Em breve': [],
          'calendário semanal': [],
          'calendário mensal': [],
          concluídas: [],
          'filtro de projetos': [],
          período: [],
          arquivo: [],
          atividade: [],
          'produtividade (karma)': [],
          'menu do projeto (barra lateral)': [],
          'exportar CSV': [],
          'preferências: Geral': [],
          'preferências: Desktop': [],
          'preferências: Tema': [],
          'preferências: Barra lateral': [],
          'preferências: Adição rápida': [],
          'preferências: Produtividade': [],
          'preferências: Lembretes': [],
          'preferências: Notificações': [],
          'preferências: Backups': [],
          'preferências: Atualizações': [],
          'sugestões das preferências': [],
          'gravador de atalho': []
        })
      } finally {
        await closeApp(handle)
      }
    })
  }
})

for (const theme of ['light', 'dark'] as const) {
  test('E154: contraste e acesso às ações da janela global em ' + theme, async () => {
    const h = await launchApp()
    try {
      await setTheme(h.page, theme)
      const pending = h.app.waitForEvent('window')
      await h.app.evaluate(({ app }) => {
        app.emit('second-instance', {} as never, ['reado', 'reado://quick-add'], process.cwd(), {})
      })
      const page = await pending
      const field = page.getByRole('textbox', { name: 'Adicionar tarefa' })
      await expect(field).toBeFocused()
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
      const empty = await seriousViolations(page)
      await field.fill('Revisar amanhã @Equipe #Projeto !30ma p2')
      await field.press('End')
      await field.press('ArrowDown')
      const desc = page.getByRole('textbox', { name: 'Descrição', exact: true })
      await expect(desc).toBeFocused()
      for (const line of ['Anotações', 'Segunda', 'Terceira', 'Quarta', 'Quinta', 'Sexta']) {
        await page.keyboard.insertText(line)
        await page.keyboard.press('Shift+Enter')
      }
      await expect(page.getByLabel('Prioridade 2', { exact: true })).toBeVisible()
      const withChips = await seriousViolations(page)
      expect({ empty, withChips }).toEqual({ empty: [], withChips: [] })
      const bar = page.getByText('ReaDo', { exact: true }).locator('..')
      await expect(bar).toHaveCSS('background-color', theme === 'light' ? 'rgb(255, 255, 255)' : 'rgb(40, 40, 40)')
      const send = page.getByRole('button', { name: 'Adicionar tarefa', exact: true })
      expect(await send.evaluate(button => {
        const rect = button.getBoundingClientRect()
        return button.contains(document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2))
      })).toBe(true)
      const gate = await hold(h, page, IPC.taskCreate)
      await send.click()
      await gate.request()
      const message = 'Não foi possível salvar a tarefa. ' + 'Detalhes da gravação. '.repeat(15).trim()
      await gate.reply({ ok: false, error: message })
      const warning = page.getByRole('alert')
      await expect(warning).toHaveText(message)
      await expect(warning).toBeInViewport({ ratio: 0.99 })
      await expect(desc).toBeInViewport({ ratio: 0.99 })
      await expect(send).toBeInViewport({ ratio: 0.99 })
      expect(await warning.evaluate(el => el.scrollHeight > el.clientHeight)).toBe(true)
      await desc.focus()
      await page.keyboard.press('Tab')
      await expect(warning).toBeFocused()
      await page.keyboard.press('End')
      await expect.poll(() => warning.evaluate(el => el.scrollTop + el.clientHeight >= el.scrollHeight - 1)).toBe(true)
      await page.keyboard.press('Tab')
      await expect(page.getByRole('button', { name: /^Manter .+ no título$/ })).toBeFocused()
      await page.keyboard.press('Tab')
      await expect(page.getByRole('button', { name: 'Cancelar', exact: true })).toBeFocused()
      expect(await seriousViolations(page)).toEqual([])
    } finally {
      await closeApp(h)
    }
  })
}
