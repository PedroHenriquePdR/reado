import { _electron as electron, expect, type ElectronApplication, type Page } from '@playwright/test'
import { execFileSync } from 'node:child_process'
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

export async function closeApp(handle: AppHandle): Promise<void> {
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
  rmSync(handle.profile, { recursive: true, force: true })
}

export function runTodoistImport(profile: string, fixture: string): void {
  execFileSync(packagedExecutable(), [...appArgs(profile), `--import-todoist=${fixturePath(fixture)}`], {
    env: appEnv(),
    timeout: 60_000,
    stdio: 'pipe'
  })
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
