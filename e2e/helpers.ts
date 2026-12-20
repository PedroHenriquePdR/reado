import { _electron as electron, expect, type ElectronApplication, type Locator, type Page } from '@playwright/test'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdtempSync } from 'node:fs'
import { rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

// Query Chromium's actual glyph provider instead of trusting font-family.
// Compare with an independent sample so Linux runners without Noto Sans
// and platforms with their own system UI face use the intended fallback.
export async function renderedFonts(page: Page, item: Locator): Promise<string[]> {
  await item.evaluate(el => el.setAttribute('data-font-sample', ''))
  const cdp = await page.context().newCDPSession(page)
  try {
    await cdp.send('DOM.enable')
    await cdp.send('CSS.enable')
    const { root } = await cdp.send('DOM.getDocument', { depth: 0 })
    const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: '[data-font-sample]' })
    const { fonts } = await cdp.send('CSS.getPlatformFontsForNode', { nodeId })
    return fonts.filter(font => font.glyphCount > 0).map(font => font.familyName + '/' + font.postScriptName)
  } finally {
    await cdp.detach()
    await item.evaluate(el => el.removeAttribute('data-font-sample'))
  }
}

/** Date calculations use the same time zone as appEnv. */
export const APP_TIME_ZONE = process.env.TZ ?? 'America/Sao_Paulo'

/** Today (YYYY-MM-DD) in the app's time zone. */
export function todayInAppZone(timeZone = APP_TIME_ZONE): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone }).format(new Date())
}

/** A day (YYYY-MM-DD) `offset` days from today in the app's time zone. */
export function dayInAppZone(offset: number): string {
  const date = new Date(`${todayInAppZone()}T12:00:00Z`)
  date.setUTCDate(date.getUTCDate() + offset)
  return date.toISOString().slice(0, 10)
}

export interface AppHandle {
  app: ElectronApplication
  page: Page
  profile: string
}

export function packagedExecutable(): string {
  return (
    process.env.REA_E2E_EXECUTABLE ??
    path.resolve(process.cwd(), 'release/linux-unpacked/rea-todoist')
  )
}

export function fixturePath(name: string): string {
  return path.resolve(process.cwd(), 'fixtures', name)
}

export function createProfile(): string {
  return mkdtempSync(path.join(tmpdir(), 'reado-e2e-'))
}

function appArgs(profile: string): string[] {
  const args = [`--user-data-dir=${profile}`]
  if (process.platform === 'linux') args.unshift('--no-sandbox', '--disable-dev-shm-usage')
  return args
}

function appEnv(language?: string): Record<string, string> {
  const env: Record<string, string> = {}
  for (const [key, value] of Object.entries(process.env)) {
    if (value !== undefined) env[key] = value
  }
  env.ELECTRON_DISABLE_SECURITY_WARNINGS = 'true'
  env.TZ = APP_TIME_ZONE
  // Texts asserted by the suite are pt-BR regardless of the machine locale.
  env.READO_LANGUAGE = language ?? process.env.READO_LANGUAGE ?? 'pt-BR'
  return env
}

/**
 * Texts the app shows once it is ready, per interface language: the main
 * navigation and its Inbox entry (already in the partial English catalog;
 * the view heading is not yet, plan E27c2).
 */
const MAIN_NAVIGATION: Record<string, string> = { 'pt-BR': 'Navegação principal', en: 'Main navigation' }
const INBOX_TITLE: Record<string, string> = { 'pt-BR': 'Entrada', en: 'Inbox' }

export interface LaunchOptions {
  /** Interface language (READO_LANGUAGE); default pt-BR, the suite's language. */
  language?: 'pt-BR' | 'en'
  /** More command-line arguments, such as a file to open (plan E19b). */
  extraArgs?: string[]
  /** Stay on the start page (Today since E50c) instead of the Inbox. */
  keepStartPage?: boolean
  /** More environment, such as XDG_CONFIG_HOME in the profile (plan E51f). */
  env?: Record<string, string>
}

export async function launchApp(
  profile = createProfile(),
  { language = 'pt-BR', extraArgs = [], keepStartPage = false, env = {} }: LaunchOptions = {}
): Promise<AppHandle> {
  const app = await electron.launch({
    executablePath: packagedExecutable(),
    args: [...appArgs(profile), ...extraArgs],
    env: { ...appEnv(language), ...env }
  })
  try {
    const page = await app.firstWindow()
    await page.waitForLoadState('domcontentloaded')
    await expect(page.locator('html')).toHaveAttribute('lang', language)
    const inbox = page
      .getByRole('navigation', { name: MAIN_NAVIGATION[language] })
      .getByRole('button', { name: new RegExp(`^${INBOX_TITLE[language]}`) })
    const showSidebar = page.getByRole('button', { name: language === 'pt-BR' ? 'Abrir a barra lateral' : 'Open the sidebar' })
    await expect(inbox.or(showSidebar).first()).toBeVisible()
    // The app opens on Today (the original's start page, E50c); the suite
    // starts from the Inbox, as a person who clicks it.
    if (!keepStartPage) {
      if (await showSidebar.isVisible()) await showSidebar.click()
      await inbox.click()
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
    }
    return { app, page, profile }
  } catch (error) {
    // The caller never gets a handle to close: close here, or the app keeps
    // running and disturbs the next tests.
    await app.close().catch(() => undefined)
    throw error
  }
}

export async function closeApp(
  handle: AppHandle,
  keepProfile = false
): Promise<void> {
  try {
    await handle.app.evaluate(({ app }) => app.exit(0))
  } catch {
    // The app may already be closed.
  }
  try {
    await handle.app.close()
  } catch {
    // The app may already be closed.
  }
  // Chromium may flush a last cache entry after the process exits. The
  // async form retries traversal of the same profile on ENOTEMPTY.
  if (!keepProfile) await rm(handle.profile, { recursive: true, force: true, maxRetries: 3 })
}

export function runTodoistImport(profile: string, fixture: string): void {
  execFileSync(packagedExecutable(), [...appArgs(profile), `--import-todoist=${fixturePath(fixture)}`], {
    env: appEnv(),
    timeout: 60_000,
    stdio: 'pipe'
  })
}

export function runBackupExport(profile: string, backupPath: string, zone = APP_TIME_ZONE): void {
  execFileSync(packagedExecutable(), [...appArgs(profile), `--export-backup=${backupPath}`], {
    env: { ...appEnv(), TZ: zone },
    timeout: 120_000,
    stdio: 'pipe'
  })
}

/** Runs the packaged app with CLI arguments and returns its exit code. */
export function runCliStatus(profile: string, args: string[], timeout = 120_000): number {
  return runCliReport(profile, args, timeout).status
}

export function runCliReport(profile: string, args: string[], timeout = 120_000) {
  const result = spawnSync(packagedExecutable(), [...appArgs(profile), ...args], {
    env: appEnv(),
    timeout,
    encoding: 'utf8',
    stdio: 'pipe'
  })
  return {
    status: result.error ? -1 : result.status ?? -1,
    stdout: result.stdout ?? '',
    stderr: result.stderr ?? ''
  }
}

export function runBackupImport(profile: string, backupPath: string, zone = APP_TIME_ZONE): void {
  execFileSync(packagedExecutable(), [...appArgs(profile), `--import-backup=${backupPath}`], {
    env: { ...appEnv(), TZ: zone },
    timeout: 120_000,
    stdio: 'pipe'
  })
}

export function runBackupImportExpectFailure(
  profile: string,
  backupPath: string
): number {
  const result = spawnSync(
    packagedExecutable(),
    [...appArgs(profile), `--import-backup=${backupPath}`],
    {
      env: appEnv(),
      timeout: 120_000,
      stdio: 'pipe'
    }
  )
  return result.status ?? -1
}

export function runBackupMerge(profile: string, backupPath: string): void {
  execFileSync(
    packagedExecutable(),
    [...appArgs(profile), `--merge-backup=${backupPath}`],
    {
      env: appEnv(),
      timeout: 120_000,
      stdio: 'pipe'
    }
  )
}

export async function pickUpOnBoard(page: AppHandle['page'], target: Locator): Promise<void> {
  // An outstanding resize cancels the keyboard sensor. Finish the
  // viewport change before picking up a card.
  await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => resolve())))
  await target.focus()
  await page.keyboard.press('Shift+Space')
  // Dnd-kit attaches the sensor's keydown on the next turn, after the initial announcement.
  await page.evaluate(() => new Promise<void>((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
  }))
}

export async function addTask(page: Page, content: string): Promise<void> {
  await page.keyboard.press('q')
  const dialog = page.getByRole('dialog', { name: 'Adicionar tarefa' })
  await expect(dialog).toBeVisible()
  await dialog.getByRole('textbox', { name: 'Adicionar tarefa' }).fill(content)
  await dialog.getByRole('button', { name: 'Adicionar tarefa' }).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByText(content, { exact: true })).toBeVisible()
}

export async function createProject(page: Page, name: string): Promise<void> {
  await page.getByRole('button', { name: 'Adicionar projeto', exact: true }).click()
  const input = page.getByPlaceholder('Nome do projeto')
  await input.fill(name)
  await input.press('Enter')
  await expect(page.getByText(name, { exact: true })).toBeVisible()
  // The form closes only after the store has the project: until then a key
  // press would still type into it.
  await expect(input).toBeHidden()
}

export async function createLabel(page: Page, name: string): Promise<void> {
  const sidebar = page.getByRole('complementary')
  await sidebar.getByRole('button', { name: 'Adicionar etiqueta', exact: true }).click()
  const input = page.getByPlaceholder('Nome da etiqueta')
  await input.fill(name)
  await input.press('Enter')
  await expect(page.getByText(name, { exact: true })).toBeVisible()
  await expect(input).toBeHidden()
}

export async function dragTo(
  page: Page,
  handle: Locator,
  target: Locator
): Promise<void> {
  const source = await handle.boundingBox()
  const destination = await target.boundingBox()
  if (!source || !destination) throw new Error('Elemento de drag sem posição')

  await page.mouse.move(source.x + source.width / 2, source.y + source.height / 2)
  await page.waitForTimeout(80)
  await page.mouse.down()
  await page.mouse.move(
    source.x + source.width / 2,
    source.y + source.height / 2 + 30,
    { steps: 8 }
  )
  await page.waitForTimeout(100)
  await page.mouse.move(
    destination.x + destination.width / 2,
    destination.y + destination.height / 2,
    { steps: 25 }
  )
  await page.waitForTimeout(150)
  await page.mouse.up()
  await page.waitForTimeout(350)
}

/** The row of the (first) task whose text contains `content`. */
export function taskRow(page: Page, content: string): Locator {
  return page.locator('[data-task-id]').filter({ hasText: content }).first()
}

/** Opens the details panel of a task by clicking its title; returns the panel. */
export async function openPanel(page: Page, content: string): Promise<Locator> {
  await page.getByText(content, { exact: true }).first().click()
  const panel = page.getByRole('dialog', { name: 'Detalhes da tarefa' })
  await expect(panel).toBeVisible()
  return panel
}

/** Opens the task menu with a right click on the row; returns the menu. */
export async function openTaskMenu(page: Page, content: string): Promise<Locator> {
  await taskRow(page, content).locator('[data-row-focus]').click({ button: 'right' })
  const menu = page.getByRole('menu', { name: 'Ações da tarefa' })
  await expect(menu).toBeVisible()
  return menu
}

/** Task menu › the date row › `option` (e.g. /^Amanhã/), as the original (E64). */
export async function schedule(page: Page, content: string, option: string | RegExp): Promise<void> {
  const menu = await openTaskMenu(page, content)
  await menu.getByRole('menuitem', { name: option }).click()
  await expect(menu).toBeHidden()
}

/**
 * Waits for a toast with `message`; `kind` is its role: 'status' for
 * information, 'alert' for errors. Returns the toast.
 */
export async function expectToast(
  page: Page,
  message: string | RegExp,
  kind: 'status' | 'alert' = 'status'
): Promise<Locator> {
  const toast = page.getByRole(kind).filter({ hasText: message })
  await expect(toast).toBeVisible()
  return toast
}

export async function chooseDisplayOption(box: Locator, name: string, option: string): Promise<void> {
  await box.getByRole('combobox', { name, exact: true }).click()
  await box.getByRole('listbox', { name, exact: true }).getByRole('option', { name: option, exact: true }).click()
}

/** Picks the layout or calendar period in the "Mostrar" popover. */
export async function setLayout(page: Page, name: 'Lista' | 'Painel' | 'Calendário' | 'Tabela' | 'Semana'): Promise<void> {
  await page.getByRole('button', { name: /^Mostrar(: \d+)?$/ }).click()
  const box = page.getByRole('dialog', { name: 'Opções de visão' })
  await box.getByRole('radio', { name, exact: true }).click()
  await page.keyboard.press('Escape')
  await expect(box).toBeHidden()
}

/**
 * Opens the Preferences on a section (plan E50: the original's two panes,
 * applied at once, no Save). Returns the dialog.
 */
export async function openPreferences(page: Page, section?: string): Promise<Locator> {
  // E66: settings live in the top button's menu, as the original.
  await page.getByRole('complementary').getByRole('button', { name: /ReaDo/ }).first().click()
  await page.getByRole('menuitem', { name: 'Configurações' }).click()
  const preferences = page.getByRole('dialog', { name: 'Configurações' })
  await expect(preferences).toBeVisible()
  if (section) {
    await preferences
      .getByRole('navigation', { name: 'Seções das preferências' })
      .getByRole('button', { name: section, exact: true })
      .click()
  }
  return preferences
}

/**
 * Productivity, out of the fixed views since plan E52: Relatórios, then its
 * title menu, then Produtividade.
 */
export async function openProductivity(page: Page): Promise<void> {
  await page.getByRole('navigation', { name: 'Navegação principal' }).getByRole('button', { name: /^Relatórios/ }).click()
  await page.getByRole('heading', { level: 1 }).getByRole('button').first().click()
  await page.getByRole('menuitem', { name: 'Produtividade' }).click()
}

/**
 * Turns on the sidebar's "Filtros e etiquetas" group, off by default as in
 * the original (plan E79), for tests that use it.
 */
export async function showSidebarFiltersLabels(page: Page): Promise<void> {
  const preferences = await openPreferences(page, 'Barra lateral')
  const toggle = preferences.getByRole('button', { name: 'Filtros e etiquetas na barra lateral' })
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.press('Escape')
  await expect(preferences).toBeHidden()
  await expect(page.getByRole('complementary').getByRole('button', { name: 'Adicionar etiqueta', exact: true })).toBeVisible()
}

/**
 * Turns on "Botões extras do ReaDo" (undo/redo, select and "Adicionar tarefa"
 * at the top, "Adiar" on overdue), off by default as in the original (plan E89).
 */
export async function showExtraControls(page: Page): Promise<void> {
  const preferences = await openPreferences(page, 'Geral')
  const toggle = preferences.getByRole('button', { name: 'Botões extras do ReaDo' })
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.press('Escape')
  await expect(preferences).toBeHidden()
}

// Hold only this synthetic window's first request. A real handler handles
// the retry or creates the record whose success reaches the old composer.
export async function hold(h: AppHandle, page: Page, channel: string) {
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

export async function releaseWithoutPaint(target: Locator) {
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
