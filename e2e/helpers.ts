import { _electron as electron, expect, type ElectronApplication, type Locator, type Page } from '@playwright/test'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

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

function appEnv(): Record<string, string> {
  const env: Record<string, string> = {}
  for (const [key, value] of Object.entries(process.env)) {
    if (value !== undefined) env[key] = value
  }
  env.ELECTRON_DISABLE_SECURITY_WARNINGS = 'true'
  env.TZ = process.env.TZ ?? 'America/Sao_Paulo'
  // Texts asserted by the suite are pt-BR regardless of the machine locale.
  env.READO_LANGUAGE = process.env.READO_LANGUAGE ?? 'pt-BR'
  return env
}

export async function launchApp(profile = createProfile()): Promise<AppHandle> {
  const app = await electron.launch({
    executablePath: packagedExecutable(),
    args: appArgs(profile),
    env: appEnv()
  })
  const page = await app.firstWindow()
  await page.waitForLoadState('domcontentloaded')
  await expect(
    page.getByRole('heading', { name: 'Caixa de entrada', exact: true })
  ).toBeVisible()
  return { app, page, profile }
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
  if (!keepProfile) rmSync(handle.profile, { recursive: true, force: true })
}

export function runTodoistImport(profile: string, fixture: string): void {
  execFileSync(packagedExecutable(), [...appArgs(profile), `--import-todoist=${fixturePath(fixture)}`], {
    env: appEnv(),
    timeout: 60_000,
    stdio: 'pipe'
  })
}

export function runBackupExport(profile: string, backupPath: string): void {
  execFileSync(packagedExecutable(), [...appArgs(profile), `--export-backup=${backupPath}`], {
    env: appEnv(),
    timeout: 120_000,
    stdio: 'pipe'
  })
}

/** Runs the packaged app with CLI arguments and returns its exit code. */
export function runCliStatus(profile: string, args: string[]): number {
  const result = spawnSync(packagedExecutable(), [...appArgs(profile), ...args], {
    env: appEnv(),
    timeout: 120_000,
    stdio: 'pipe'
  })
  return result.status ?? -1
}

export function runBackupImport(profile: string, backupPath: string): void {
  execFileSync(packagedExecutable(), [...appArgs(profile), `--import-backup=${backupPath}`], {
    env: appEnv(),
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
